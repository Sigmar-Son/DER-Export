# Bibliothek > Dateien: naming (function + seq), rename, delete across upload/patron/rules sources
import io
import os
import struct
import zlib
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
FILES = f"{BASE_URL}/api/sessions/{SID}/library/files"


def png_bytes(color=(200, 50, 50)):
    raw = b''.join(b'\x00' + bytes(color) * 4 for _ in range(4))
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 4, 4, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')


def list_files():
    r = requests.get(FILES)
    assert r.status_code == 200
    return r.json()["files"]


def upload(name="TEST_a.png"):
    r = requests.post(FILES, files={"file": (name, png_bytes(), "image/png")})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.fixture(scope="module")
def state():
    s = {"uploads": [], "rulebook": None, "patron": None}
    yield s
    for fid in s["uploads"]:
        requests.delete(f"{FILES}/{fid}")
    if s["rulebook"]:
        requests.delete(f"{BASE_URL}/api/wiki/documents/{s['rulebook']}")


class TestLibraryFiles:
    def test_list_structure_and_rules_present(self):
        files = list_files()
        rules = [f for f in files if f["source"] == "rules"]
        assert len(rules) >= 1
        for f in files:
            for k in ("id", "url", "displayName", "source", "seq"):
                assert k in f
        reisen = [f for f in rules if f.get("context") == "Reisen"]
        assert reisen and all(f["displayName"].startswith("Regelwiki-Bild") for f in reisen)
        # sorted by source then seq
        order = {"patron": 0, "upload": 1, "rules": 2}
        keys = [(order.get(f["source"], 9), f["seq"] or 0) for f in files]
        assert keys == sorted(keys)

    def test_upload_sequential_numbering_no_reuse(self, state):
        a = upload()
        state["uploads"].append(a["id"])
        assert a["displayName"] == f"Bibliothek-Upload {a['seq']}"
        requests.delete(f"{FILES}/{a['id']}")
        b = upload()
        state["uploads"].append(b["id"])
        assert b["seq"] == a["seq"] + 1, "number reused after delete"
        assert b["displayName"] == f"Bibliothek-Upload {a['seq'] + 1}"
        ids = [f["id"] for f in list_files()]
        assert b["id"] in ids and a["id"] not in ids

    def test_patron_upload_naming(self, state):
        r = requests.post(f"{BASE_URL}/api/sessions/{SID}/patron", files={"file": ("TEST_p.png", png_bytes(), "image/png")})
        assert r.status_code == 200
        f = r.json()["file"]
        state["uploads"].append(f["id"])
        state["patron"] = f["id"]
        assert f["source"] == "patron"
        assert f["displayName"] == f"Gönner-Porträt {f['seq']}"
        listed = {x["id"]: x for x in list_files()}
        assert listed[f["id"]]["displayName"] == f["displayName"]
        # delete patron file unsets portrait
        d = requests.delete(f"{FILES}/{f['id']}")
        assert d.status_code == 200
        assert requests.get(f"{BASE_URL}/api/sessions/{SID}/patron").json()["portraitUrl"] is None

    def test_rename_upload_persists(self, state):
        f = upload()
        state["uploads"].append(f["id"])
        r = requests.put(f"{FILES}/{f['id']}", json={"displayName": "TEST_Karte  "})
        assert r.status_code == 200 and r.json()["displayName"] == "TEST_Karte"
        listed = {x["id"]: x for x in list_files()}
        assert listed[f["id"]]["displayName"] == "TEST_Karte"

    def test_rename_validation(self, state):
        f = upload()
        state["uploads"].append(f["id"])
        assert requests.put(f"{FILES}/{f['id']}", json={"displayName": "   "}).status_code == 422
        assert requests.put(f"{FILES}/{f['id']}", json={}).status_code == 422
        assert requests.put(f"{FILES}/nonexistent-id", json={"displayName": "x"}).status_code == 404
        assert requests.delete(f"{FILES}/nonexistent-id").status_code == 404

    def test_rulebook_page_rename_and_delete(self, state):
        r = requests.post(f"{BASE_URL}/api/wiki/rulebooks", data={"title": "TEST_Regel"},
                          files=[("files", ("TEST_1.png", png_bytes(), "image/png")), ("files", ("TEST_2.png", png_bytes((0, 90, 0)), "image/png"))])
        assert r.status_code == 200, r.text
        doc = r.json()
        state["rulebook"] = doc["id"]
        page_ids = [p["id"] for p in doc["pages"]]
        files = list_files()
        mine = sorted([f for f in files if f["id"] in page_ids], key=lambda f: f["seq"])
        assert len(mine) == 2
        assert all(f["context"] == "TEST_Regel" and f["source"] == "rules" for f in mine)
        assert mine[0]["displayName"] == f"Regelwiki-Bild {mine[0]['seq']}"
        assert mine[1]["seq"] == mine[0]["seq"] + 1
        # rename
        assert requests.put(f"{FILES}/{mine[0]['id']}", json={"displayName": "TEST_Seite"}).status_code == 200
        assert {x["id"]: x for x in list_files()}[mine[0]["id"]]["displayName"] == "TEST_Seite"
        # delete page -> removed from rulebook
        assert requests.delete(f"{FILES}/{mine[1]['id']}").status_code == 200
        docs = requests.get(f"{BASE_URL}/api/wiki/documents").json()
        d = next(x for x in docs if x["id"] == doc["id"])
        assert [p["id"] for p in d["pages"]] == [mine[0]["id"]]
        assert mine[1]["id"] not in [x["id"] for x in list_files()]
        # Reisen untouched
        reisen = next(x for x in docs if x["title"] == "Reisen")
        assert len(reisen["pages"]) == 7
