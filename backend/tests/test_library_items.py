# Bibliothek: Besondere Gegenstände CRUD + auto wiki entry "(Besonderer Gegenstand)"
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
URL = f"{BASE_URL}/api/sessions/{SID}/library/items"
WIKI = f"{BASE_URL}/api/sessions/{SID}/library/wiki"
SUFFIX = " (Besonderer Gegenstand)"
items, wikis = [], []


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    for i in items:
        requests.delete(f"{URL}/{i}")
    for w in wikis:
        requests.delete(f"{WIKI}/{w}")


def _create(name, **kw):
    r = requests.post(URL, json={"name": name, **kw})
    assert r.status_code == 200, r.text
    d = r.json()
    items.append(d["id"])
    wikis.append(d["wikiEntryId"])
    return d


def _wiki(eid):
    return next((e for e in requests.get(WIKI).json()["entries"] if e["id"] == eid), None)


def test_create_and_wiki_entry():
    s = uuid.uuid4().hex[:5]
    d = _create(f"  TEST_Stich{s}  ", fundort="Trollhöhle", bezugsperson="Bilbo",
                eigenschaften=["Leuchtet blau", " ", "Elbenklinge"], traeger="Umbra")
    assert d["name"] == f"TEST_Stich{s}"
    assert d["eigenschaften"] == ["Leuchtet blau", "Elbenklinge"]
    assert d["fundort"] == "Trollhöhle" and d["traeger"] == "Umbra" and d["bezugsperson"] == "Bilbo"
    assert "_id" not in d
    w = _wiki(d["wikiEntryId"])
    assert w and w["name"] == f"TEST_Stich{s}{SUFFIX}"
    assert w["content"] == "" and w["publicContent"] == "" and w.get("kind") == "wiki"
    got = next(i for i in requests.get(URL).json()["items"] if i["id"] == d["id"])
    assert got["eigenschaften"] == ["Leuchtet blau", "Elbenklinge"]


def test_list_sorted():
    s = uuid.uuid4().hex[:5]
    _create(f"TEST_zz{s}")
    _create(f"TEST_Aa{s}")
    names = [i["name"] for i in requests.get(URL).json()["items"]]
    assert names == sorted(names, key=str.lower)


def test_update_rename_cascades_wiki_and_links():
    s = uuid.uuid4().hex[:5]
    d = _create(f"TEST_Alt{s}", eigenschaften=["a"])
    old_wiki = f"TEST_Alt{s}{SUFFIX}"
    r = requests.post(WIKI, json={"name": f"TEST_Ref{s}", "content": f"Siehe _[Klinge/[{old_wiki}]] hier",
                                  "publicContent": f"_[x/[{old_wiki}]]"})
    ref = r.json()
    wikis.append(ref["id"])
    # manual text on item wiki entry should survive rename
    requests.put(f"{WIKI}/{d['wikiEntryId']}", json={"name": old_wiki, "content": "Manueller Text"})
    u = requests.put(f"{URL}/{d['id']}", json={"name": f"TEST_Neu{s}", "eigenschaften": ["a", "b"], "traeger": "Cirion"})
    assert u.status_code == 200, u.text
    assert u.json()["name"] == f"TEST_Neu{s}" and u.json()["eigenschaften"] == ["a", "b"] and u.json()["traeger"] == "Cirion"
    w = _wiki(d["wikiEntryId"])
    assert w["name"] == f"TEST_Neu{s}{SUFFIX}" and w["content"] == "Manueller Text"
    rr = _wiki(ref["id"])
    assert rr["content"] == f"Siehe _[Klinge/[TEST_Neu{s}{SUFFIX}]] hier"
    assert rr["publicContent"] == f"_[x/[TEST_Neu{s}{SUFFIX}]]"


def test_delete_keeps_wiki():
    d = _create(f"TEST_Del{uuid.uuid4().hex[:5]}")
    r = requests.delete(f"{URL}/{d['id']}")
    assert r.status_code == 200
    assert all(i["id"] != d["id"] for i in requests.get(URL).json()["items"])
    assert _wiki(d["wikiEntryId"]) is not None
    assert requests.delete(f"{URL}/{d['id']}").status_code == 404


@pytest.mark.parametrize("payload", [{"name": ""}, {"name": "   "}, {"name": "TEST_x", "eigenschaften": "kein"}])
def test_validation_422(payload):
    assert requests.post(URL, json=payload).status_code == 422


def test_update_validation_and_404():
    assert requests.put(f"{URL}/nope-{uuid.uuid4()}", json={"name": "TEST_x"}).status_code == 404
    d = _create(f"TEST_V{uuid.uuid4().hex[:5]}")
    assert requests.put(f"{URL}/{d['id']}", json={"name": ""}).status_code == 422
    assert requests.put(f"{URL}/{d['id']}", json={"name": "TEST_v", "eigenschaften": {"a": 1}}).status_code == 422


def test_unknown_session_404():
    r = requests.post(f"{BASE_URL}/api/sessions/nope-{uuid.uuid4()}/library/items", json={"name": "TEST_x"})
    assert r.status_code == 404
