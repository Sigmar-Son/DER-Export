# Character traits (Wesenszüge) API: GET/PUT /api/sessions/{sid}/traits/{profileId}
import os
import uuid
import requests
import pytest

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
CATS = ["merkmale", "vorteile", "belohnungen", "wunden", "makel"]
TEST_PID = f"TEST_profile_{uuid.uuid4().hex[:8]}"


def url(pid=TEST_PID, sid=SID):
    return f"{BASE_URL}/api/sessions/{sid}/traits/{pid}"


class TestTraits:
    def test_get_empty_returns_all_categories(self):
        r = requests.get(url())
        assert r.status_code == 200
        t = r.json()["traits"]
        assert list(t.keys()) == CATS
        assert all(t[c] == [] for c in CATS)

    def test_put_strips_blank_and_persists(self):
        payload = {"traits": {"merkmale": ["TEST_Mut", "  ", "", "  TEST_Weise  "],
                              "wunden": ["TEST_Narbe"], "unknown": ["x"]}}
        r = requests.put(url(), json=payload)
        assert r.status_code == 200
        t = r.json()["traits"]
        assert t["merkmale"] == ["TEST_Mut", "TEST_Weise"]
        assert t["wunden"] == ["TEST_Narbe"]
        assert "unknown" not in t
        g = requests.get(url()).json()["traits"]
        assert g["merkmale"] == ["TEST_Mut", "TEST_Weise"]
        assert g["vorteile"] == [] and g["makel"] == []

    def test_put_truncates_120(self):
        r = requests.put(url(), json={"traits": {"makel": ["a" * 200]}})
        assert r.status_code == 200
        assert len(r.json()["traits"]["makel"][0]) == 120
        g = requests.get(url()).json()["traits"]
        assert g["merkmale"] == []  # full overwrite

    def test_put_invalid_shapes(self):
        # non-list category / non-dict traits -> report behaviour
        r1 = requests.put(url(), json={"traits": {"merkmale": "TEST_string"}})
        r2 = requests.put(url(), json={"traits": ["x"]})
        print("non-list cat:", r1.status_code, r1.text[:200])
        print("list traits:", r2.status_code, r2.text[:200])
        assert r1.status_code < 500 and r2.status_code < 500

    def test_unknown_session(self):
        r = requests.get(url(sid="TEST_nonexistent"))
        print("unknown session GET:", r.status_code, r.text[:200])
        assert r.status_code in (200, 404)


# Hero name: PUT /api/sessions/{sid}/traits/{pid}/name ; GET returns heroName
class TestHeroName:
    def test_name_put_trim_persist(self):
        r = requests.put(url() + "/name", json={"heroName": "  TEST_Aragorn  "})
        assert r.status_code == 200 and r.json()["heroName"] == "TEST_Aragorn"
        g = requests.get(url()).json()
        assert g["heroName"] == "TEST_Aragorn"

    def test_name_truncate_80_and_keeps_traits(self):
        requests.put(url(), json={"traits": {"vorteile": ["TEST_V"]}})
        r = requests.put(url() + "/name", json={"heroName": "b" * 100})
        assert len(r.json()["heroName"]) == 80
        g = requests.get(url()).json()
        assert g["traits"]["vorteile"] == ["TEST_V"] and len(g["heroName"]) == 80
        # traits save keeps name
        requests.put(url(), json={"traits": {"makel": ["TEST_M"]}})
        assert requests.get(url()).json()["heroName"] == "b" * 80

    def test_name_unknown_session_404(self):
        r = requests.put(url(sid="TEST_nonexistent") + "/name", json={"heroName": "x"})
        assert r.status_code == 404

    def test_name_clear_and_missing_key(self):
        r = requests.put(url() + "/name", json={})
        assert r.status_code == 200 and r.json()["heroName"] == ""
        r = requests.put(url() + "/name", json={"heroName": None})
        print("None name:", r.status_code, r.text[:100])

    def test_get_without_doc_has_empty_name(self):
        g = requests.get(url(pid="TEST_never_" + uuid.uuid4().hex[:6])).json()
        assert g["heroName"] == ""
