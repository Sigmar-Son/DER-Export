# Patron (Gönner) wiki-kind + Bibliothek Dateien (object storage) + patron portrait endpoints
import io
import os
import struct
import zlib
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
S = f"{BASE_URL}/api/sessions/{SID}"


def make_png(w=4, h=5, rgb=(200, 120, 30)):
    raw = b"".join(b"\x00" + bytes(rgb) * w for _ in range(h))
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b"")


created_entries, created_files = [], []


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    before = requests.get(f"{S}/patron").json()
    yield
    requests.put(f"{S}/patron/fields", json={"activePatronId": None})
    for eid in created_entries:
        requests.delete(f"{S}/library/wiki/{eid}")
    for fid in created_files:
        requests.delete(f"{S}/library/files/{fid}")
    requests.put(f"{S}/patron/fields", json={"fellowship": before.get("fellowship", "")})


# Patron kind separation
class TestPatronKind:
    def test_create_patron_and_separation(self):
        r = requests.post(f"{S}/library/wiki", json={"kind": "patron", "name": "TEST_Patron_Galadriel", "content": "DM", "publicContent": "Pub", "ability": "Spiegel: 1x pro Sitzung Vision"})
        assert r.status_code == 200
        e = r.json(); created_entries.append(e["id"])
        assert e["kind"] == "patron" and e["ability"].startswith("Spiegel")
        w = requests.post(f"{S}/library/wiki", json={"name": "TEST_Wiki_Bruchtal", "content": "x"}).json()
        created_entries.append(w["id"])
        assert w["kind"] == "wiki"
        pats = [x["id"] for x in requests.get(f"{S}/library/wiki?kind=patron").json()["entries"]]
        wikis = [x["id"] for x in requests.get(f"{S}/library/wiki").json()["entries"]]
        assert e["id"] in pats and e["id"] not in wikis
        assert w["id"] in wikis and w["id"] not in pats

    def test_set_active_patron(self):
        pid = created_entries[0]
        r = requests.put(f"{S}/patron/fields", json={"activePatronId": pid})
        assert r.status_code == 200
        p = requests.get(f"{S}/patron").json()
        assert p["activePatron"]["name"] == "TEST_Patron_Galadriel"
        assert "Spiegel" in p["activePatron"]["ability"]

    def test_update_active_patron_reflects(self):
        pid = created_entries[0]
        r = requests.put(f"{S}/library/wiki/{pid}", json={"name": "TEST_Patron_Galadriel2", "ability": "Neue Fähigkeit"})
        assert r.status_code == 200
        p = requests.get(f"{S}/patron").json()
        assert p["activePatron"]["name"] == "TEST_Patron_Galadriel2"
        assert p["activePatron"]["ability"] == "Neue Fähigkeit"
        assert r.json()["kind"] == "patron"

    def test_unknown_patron_404(self):
        assert requests.put(f"{S}/patron/fields", json={"activePatronId": "nope-123"}).status_code == 404

    def test_wiki_entry_cannot_be_patron(self):
        assert requests.put(f"{S}/patron/fields", json={"activePatronId": created_entries[1]}).status_code == 404

    def test_clear_patron(self):
        assert requests.put(f"{S}/patron/fields", json={"activePatronId": None}).status_code == 200
        assert requests.get(f"{S}/patron").json()["activePatron"] is None

    def test_empty_fields_400(self):
        assert requests.put(f"{S}/patron/fields", json={}).status_code == 400


# Library files + patron image upload
class TestFiles:
    def test_upload_library_file_and_content(self):
        png = make_png()
        r = requests.post(f"{S}/library/files", files={"file": ("TEST_upload.png", png, "image/png")})
        assert r.status_code == 200, r.text
        f = r.json(); created_files.append(f["id"])
        assert f["source"] == "upload" and "storagePath" not in f and f["contentType"] == "image/png"
        lst = requests.get(f"{S}/library/files").json()["files"]
        assert any(x["id"] == f["id"] for x in lst)
        c = requests.get(f"{S}/library/files/{f['id']}/content")
        assert c.status_code == 200 and c.headers["content-type"].startswith("image/png")
        assert c.content == png

    def test_non_image_400(self):
        r = requests.post(f"{S}/library/files", files={"file": ("x.txt", b"hello", "text/plain")})
        assert r.status_code == 400
        r2 = requests.post(f"{S}/patron", files={"file": ("x.pdf", b"%PDF", "application/pdf")})
        assert r2.status_code == 400

    def test_patron_upload_sets_portrait_and_listed(self):
        r = requests.post(f"{S}/patron", files={"file": ("TEST_portrait.png", make_png(rgb=(10, 200, 10)), "image/png")})
        assert r.status_code == 200, r.text
        d = r.json(); fid = d["file"]["id"]; created_files.append(fid)
        assert d["file"]["source"] == "patron"
        p = requests.get(f"{S}/patron").json()
        assert p["portraitUrl"] == f"/api/sessions/{SID}/library/files/{fid}/content"
        assert requests.get(f"{BASE_URL}{p['portraitUrl']}").status_code == 200
        assert any(x["id"] == fid and x["source"] == "patron" for x in requests.get(f"{S}/library/files").json()["files"])

    def test_delete_portrait_file_clears_portrait(self):
        fid = created_files[-1]
        assert requests.delete(f"{S}/library/files/{fid}").status_code == 200
        assert requests.get(f"{S}/patron").json()["portraitUrl"] is None
        assert requests.get(f"{S}/library/files/{fid}/content").status_code == 404
        assert all(x["id"] != fid for x in requests.get(f"{S}/library/files").json()["files"])
        assert requests.delete(f"{S}/library/files/{fid}").status_code == 404

    def test_delete_regular_file(self):
        fid = created_files[0]
        assert requests.delete(f"{S}/library/files/{fid}").status_code == 200
        assert requests.get(f"{S}/library/files/{fid}/content").status_code == 404

    def test_upload_unknown_session_404(self):
        r = requests.post(f"{BASE_URL}/api/sessions/nonexistent-xyz/library/files", files={"file": ("a.png", make_png(), "image/png")})
        assert r.status_code == 404

    def test_fellowship_field(self):
        assert requests.put(f"{S}/patron/fields", json={"fellowship": "7"}).status_code == 200
        assert requests.get(f"{S}/patron").json()["fellowship"] == "7"
