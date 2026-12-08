# Regression: Regelwiki images in object storage (OOM fix) - documents projection, image streaming,
# rulebook upload/merge/delete, library files listing, export without image bytes, import re-upload.
import os
import io
import time
import base64
import struct
import zlib
import uuid
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
REISEN_ID = "3be5076c-2883-4df6-b652-3dd8ec0fc386"


def _png(r, g, b, w=8, h=8):
    raw = b"".join(b"\x00" + bytes([r, g, b]) * w for _ in range(h))
    def chunk(t, d):
        c = struct.pack(">I", len(d)) + t + d
        return c + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + \
        chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


PNG_A, PNG_B, PNG_C = _png(255, 0, 0), _png(0, 255, 0), _png(0, 0, 255)


def _mongo():
    env = {}
    for line in open("/app/backend/.env"):
        if "=" in line:
            k, v = line.strip().split("=", 1)
            env[k] = v.strip('"')
    return MongoClient(env["MONGO_URL"])[env["DB_NAME"]]


@pytest.fixture(scope="module")
def created():
    ids = {"docs": [], "sessions": []}
    yield ids
    for d in ids["docs"]:
        requests.delete(f"{BASE_URL}/api/wiki/documents/{d}")
    for s in ids["sessions"]:
        requests.delete(f"{BASE_URL}/api/sessions/{s}", json={"password": "TEST_pw"})


def _upload(title, blobs):
    files = [("files", (f"p{i}.png", io.BytesIO(b), "image/png")) for i, b in enumerate(blobs)]
    return requests.post(f"{BASE_URL}/api/wiki/rulebooks", data={"title": title}, files=files, timeout=120)


# --- documents listing (memory sanity) ---
def test_documents_fast_small_no_image_data():
    times, sizes = [], []
    for _ in range(20):
        t = time.time()
        r = requests.get(f"{BASE_URL}/api/wiki/documents", timeout=30)
        times.append(time.time() - t)
        sizes.append(len(r.content))
        assert r.status_code == 200
        assert "image_data" not in r.text
    print(f"docs list: max {max(times):.3f}s avg {sum(times)/20:.3f}s size {max(sizes)}B")
    assert max(sizes) < 20000
    assert max(times) < 3
    docs = r.json()
    reisen = next(d for d in docs if d["id"] == REISEN_ID)
    assert len(reisen["pages"]) == 7


def test_db_has_no_base64_left():
    db = _mongo()
    n = db.wiki_documents.count_documents({"pages.image_data": {"$exists": True}})
    missing = db.wiki_documents.count_documents({"pages": {"$elemMatch": {"storage_path": {"$exists": False}}}})
    assert n == 0 and missing == 0


# --- image streaming ---
def test_reisen_images_stream():
    docs = requests.get(f"{BASE_URL}/api/wiki/documents").json()
    reisen = next(d for d in docs if d["id"] == REISEN_ID)
    for p in reisen["pages"]:
        r = requests.get(f"{BASE_URL}/api/wiki/images/{p['file_path']}", timeout=60)
        assert r.status_code == 200
        assert r.headers["content-type"].startswith("image/jpeg")
        assert r.content[:2] == b"\xff\xd8"
        assert len(r.content) > 10000


def test_image_unknown_404():
    r = requests.get(f"{BASE_URL}/api/wiki/images/TEST_nope.jpg")
    assert r.status_code == 404


# --- rulebook upload / merge / delete ---
def test_upload_merge_delete(created):
    r1 = _upload("TEST_Rulebook_A", [PNG_A, PNG_B])
    assert r1.status_code == 200, r1.text
    a = r1.json(); created["docs"].append(a["id"])
    assert len(a["pages"]) == 2
    for p, blob in zip(sorted(a["pages"], key=lambda x: x["order"]), [PNG_A, PNG_B]):
        img = requests.get(f"{BASE_URL}/api/wiki/images/{p['file_path']}")
        assert img.status_code == 200 and img.headers["content-type"] == "image/png"
        assert img.content == blob
    r2 = _upload("TEST_Rulebook_B", [PNG_C])
    assert r2.status_code == 200
    b = r2.json(); created["docs"].append(b["id"])
    m = requests.post(f"{BASE_URL}/api/wiki/documents/{a['id']}/pages", json={"sourceDocId": b["id"]})
    assert m.status_code == 200 and m.json()["totalPages"] == 3
    docs = requests.get(f"{BASE_URL}/api/wiki/documents").json()
    assert not any(d["id"] == b["id"] for d in docs)
    merged = next(d for d in docs if d["id"] == a["id"])
    assert len(merged["pages"]) == 3
    blobs = {PNG_A, PNG_B, PNG_C}
    got = {requests.get(f"{BASE_URL}/api/wiki/images/{p['file_path']}").content for p in merged["pages"]}
    assert got == blobs
    # library files listing contains them with sizes
    files = requests.get(f"{BASE_URL}/api/sessions/{SID}/library/files").json()["files"]
    rule = [f for f in files if f["source"] == "rules" and f["context"] == "TEST_Rulebook_A"]
    assert len(rule) == 3
    assert sorted(f["size"] for f in rule) == sorted(len(x) for x in blobs)
    # delete
    d = requests.delete(f"{BASE_URL}/api/wiki/documents/{a['id']}")
    assert d.status_code == 200
    docs = requests.get(f"{BASE_URL}/api/wiki/documents").json()
    assert not any(x["id"] == a["id"] for x in docs)
    assert requests.get(f"{BASE_URL}/api/wiki/images/{merged['pages'][0]['file_path']}").status_code == 404


def test_upload_no_valid_images_is_400():
    files = [("files", ("x.txt", io.BytesIO(b"hello"), "text/plain"))]
    r = requests.post(f"{BASE_URL}/api/wiki/rulebooks", data={"title": "TEST_bad"}, files=files)
    assert r.status_code == 400, f"got {r.status_code}: {r.text}"


# --- library files ---
def test_library_files_rules_sizes_and_uploads_stream():
    files = requests.get(f"{BASE_URL}/api/sessions/{SID}/library/files").json()["files"]
    rules = [f for f in files if f["source"] == "rules" and f["context"] == "Reisen"]
    assert len(rules) == 7
    for f in rules:
        assert f["size"] > 10000
        assert f["url"].startswith("/api/wiki/images/")
    others = [f for f in files if f["source"] != "rules"]
    for f in others:
        r = requests.get(f"{BASE_URL}{f['url']}", timeout=60)
        assert r.status_code == 200, f
        assert len(r.content) > 0


# --- export ---
def test_export_small_no_image_data():
    r = requests.get(f"{BASE_URL}/api/sessions/{SID}/export", timeout=60)
    assert r.status_code == 200
    print(f"export size {len(r.content)}B")
    assert "image_data" not in r.text
    data = r.json()
    reisen = next(d for d in data["wikiDocuments"] if d["id"] == REISEN_ID)
    assert all(p.get("storage_path") for p in reisen["pages"])
    assert len(r.content) < 5_000_000


# --- import (into a TEST session only, merge mode) with legacy base64 page ---
def test_import_legacy_base64_into_test_session(created):
    s = requests.post(f"{BASE_URL}/api/sessions/", json={"partyName": "TEST_ImportParty", "dmName": "TEST_DM", "password": "TEST_pw"})
    assert s.status_code == 200, s.text
    tsid = s.json()["id"]; created["sessions"].append(tsid)
    doc_id = str(uuid.uuid4()); page_id = str(uuid.uuid4())
    fp = f"{doc_id}_{page_id}.png"
    created["docs"].append(doc_id)
    payload = {"meta": {"version": 1}, "session": {}, "wikiDocuments": [{
        "id": doc_id, "title": "TEST_ImportedRulebook", "file_type": "image_gallery", "created_at": "2026-01-01T00:00:00+00:00",
        "pages": [{"id": page_id, "file_path": fp, "order": 0, "content_type": "image/png",
                   "image_data": base64.b64encode(PNG_A).decode()}]}]}
    r = requests.post(f"{BASE_URL}/api/sessions/{tsid}/import?mode=merge", json=payload, timeout=120)
    assert r.status_code == 200, r.text
    db = _mongo()
    stored = db.wiki_documents.find_one({"id": doc_id})
    assert "image_data" not in stored["pages"][0]
    assert stored["pages"][0].get("storage_path")
    img = requests.get(f"{BASE_URL}/api/wiki/images/{fp}")
    assert img.status_code == 200 and img.content == PNG_A
    docs = requests.get(f"{BASE_URL}/api/wiki/documents")
    assert docs.status_code == 200
    reisen = next(d for d in docs.json() if d["id"] == REISEN_ID)
    assert len(reisen["pages"]) == 7
