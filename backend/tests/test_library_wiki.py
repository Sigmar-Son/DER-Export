# Bibliothek: Wikipedia CRUD tests (/api/sessions/{sid}/library/wiki)
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
URL = f"{BASE_URL}/api/sessions/{SID}/library/wiki"

created = []


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    for eid in created:
        requests.delete(f"{URL}/{eid}")


def _create(name, content=""):
    r = requests.post(URL, json={"name": name, "content": content})
    assert r.status_code == 200, r.text
    e = r.json()
    created.append(e["id"])
    return e


def test_list_shape():
    r = requests.get(URL)
    assert r.status_code == 200
    assert isinstance(r.json()["entries"], list)
    assert all("_id" not in e for e in r.json()["entries"])


def test_create_and_get():
    e = _create("  TEST_Zwerg  ", "Ein Zwerg\nzweite Zeile")
    assert e["name"] == "TEST_Zwerg"
    assert e["content"] == "Ein Zwerg\nzweite Zeile"
    assert e["sessionId"] == SID and "_id" not in e
    entries = requests.get(URL).json()["entries"]
    assert any(x["id"] == e["id"] and x["name"] == "TEST_Zwerg" for x in entries)


def test_sorted_case_insensitive():
    _create("TEST_banane")
    _create("TEST_Apfel")
    _create("TEST_cello")
    names = [x["name"] for x in requests.get(URL).json()["entries"] if x["name"].startswith("TEST_")]
    assert names == sorted(names, key=str.lower)


def test_empty_name_422():
    for body in [{"name": ""}, {"name": "   "}, {}, {"content": "x"}]:
        r = requests.post(URL, json=body)
        assert r.status_code == 422, body


def test_update_and_persist():
    e = _create("TEST_Orig", "a")
    r = requests.put(f"{URL}/{e['id']}", json={"name": "TEST_Neu", "content": "b"})
    assert r.status_code == 200
    assert r.json()["name"] == "TEST_Neu" and r.json()["content"] == "b"
    assert "_id" not in r.json()
    got = [x for x in requests.get(URL).json()["entries"] if x["id"] == e["id"]][0]
    assert got["name"] == "TEST_Neu" and got["content"] == "b"
    assert got["createdAt"] == e["createdAt"]


def test_update_empty_name_422():
    e = _create("TEST_X")
    assert requests.put(f"{URL}/{e['id']}", json={"name": ""}).status_code == 422


def test_unknown_id_404():
    fake = str(uuid.uuid4())
    assert requests.put(f"{URL}/{fake}", json={"name": "TEST_a"}).status_code == 404
    assert requests.delete(f"{URL}/{fake}").status_code == 404


def test_delete():
    r = requests.post(URL, json={"name": "TEST_Del"})
    eid = r.json()["id"]
    assert requests.delete(f"{URL}/{eid}").status_code == 200
    assert all(x["id"] != eid for x in requests.get(URL).json()["entries"])
    assert requests.delete(f"{URL}/{eid}").status_code == 404


def test_unknown_session_post_404_and_isolation():
    other = f"{BASE_URL}/api/sessions/{uuid.uuid4()}/library/wiki"
    assert requests.post(other, json={"name": "TEST_x"}).status_code == 404
    assert requests.get(other).json()["entries"] == []


def test_name_truncated_150():
    e = _create("TEST_" + "a" * 300)
    assert len(e["name"]) == 150


# Veröffentlichung: DM content vs publicContent variants
def test_public_content_create_update_independent():
    r = requests.post(URL, json={"name": "TEST_Var", "content": "geheim", "publicContent": "offen"})
    assert r.status_code == 200
    e = r.json()
    created.append(e["id"])
    assert e["content"] == "geheim" and e["publicContent"] == "offen"
    r = requests.put(f"{URL}/{e['id']}", json={"name": "TEST_Var", "content": "geheim2", "publicContent": "offen"})
    assert r.json()["content"] == "geheim2" and r.json()["publicContent"] == "offen"
    got = [x for x in requests.get(URL).json()["entries"] if x["id"] == e["id"]][0]
    assert got["content"] == "geheim2" and got["publicContent"] == "offen"


def test_public_content_default_empty():
    e = _create("TEST_NoPub", "x")
    assert e["publicContent"] == ""


def test_link_syntax_stored_verbatim():
    txt = "Siehe _[Zum Fluss/[TEST_Var]] und _[a/[b]"
    e = _create("TEST_Link", txt)
    got = [x for x in requests.get(URL).json()["entries"] if x["id"] == e["id"]][0]
    assert got["content"] == txt
