# Bibliothek (DM-Katalog) CRUD tests: /api/sessions/{sid}/library
import os
import uuid
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
URL = f"{BASE_URL}/api/sessions/{SID}/library"

created = []


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    for eid in created:
        requests.delete(f"{URL}/{eid}")


def _create(**kw):
    body = {"category": "wunden", "name": f"TEST_{uuid.uuid4().hex[:6]}", "description": "desc"}
    body.update(kw)
    r = requests.post(URL, json=body)
    if r.status_code == 200:
        created.append(r.json()["id"])
    return r


# List
def test_list_contains_seed():
    r = requests.get(URL)
    assert r.status_code == 200
    entries = r.json()["entries"]
    assert any(e["name"] == "Elbenblut" and e["category"] == "vorteile" for e in entries)
    assert all("_id" not in e for e in entries)


# Create -> GET
def test_create_and_persist():
    r = _create(name="  TEST_Alpha  ", description="  Beschreibung  ")
    assert r.status_code == 200
    e = r.json()
    assert e["name"] == "TEST_Alpha" and e["description"] == "Beschreibung"
    assert e["category"] == "wunden" and e["sessionId"] == SID and "_id" not in e
    assert any(x["id"] == e["id"] for x in requests.get(URL).json()["entries"])


def test_truncation():
    e = _create(name="TEST_" + "x" * 200, description="y" * 3000).json()
    assert len(e["name"]) == 120 and len(e["description"]) == 2000


def test_null_description():
    r = _create(description=None)
    assert r.status_code == 200 and r.json()["description"] == ""


# Validation
@pytest.mark.parametrize("body", [
    {"category": "bogus", "name": "TEST_x"},
    {"name": "TEST_x"},
    {"category": "makel", "name": "   "},
    {"category": "makel"},
])
def test_create_invalid_422(body):
    r = requests.post(URL, json=body)
    if r.status_code == 200:
        created.append(r.json()["id"])
    assert r.status_code == 422


def test_create_unknown_session_404():
    r = requests.post(f"{BASE_URL}/api/sessions/nonexistent-{uuid.uuid4()}/library", json={"category": "makel", "name": "TEST_x"})
    assert r.status_code == 404


# Update -> GET
def test_update_and_persist():
    e = _create().json()
    r = requests.put(f"{URL}/{e['id']}", json={"category": "makel", "name": "TEST_Updated", "description": "neu"})
    assert r.status_code == 200
    u = r.json()
    assert u["name"] == "TEST_Updated" and u["category"] == "makel" and u["description"] == "neu"
    assert u["createdAt"] == e["createdAt"] and "_id" not in u
    got = [x for x in requests.get(URL).json()["entries"] if x["id"] == e["id"]][0]
    assert got["name"] == "TEST_Updated"


def test_update_invalid_and_unknown():
    e = _create().json()
    assert requests.put(f"{URL}/{e['id']}", json={"category": "makel", "name": ""}).status_code == 422
    assert requests.put(f"{URL}/{e['id']}", json={"category": "xx", "name": "a"}).status_code == 422
    assert requests.put(f"{URL}/{uuid.uuid4()}", json={"category": "makel", "name": "TEST_a"}).status_code == 404


# Delete -> GET
def test_delete_and_verify():
    e = _create().json()
    assert requests.delete(f"{URL}/{e['id']}").status_code == 200
    assert all(x["id"] != e["id"] for x in requests.get(URL).json()["entries"])
    assert requests.delete(f"{URL}/{e['id']}").status_code == 404


# Session isolation
def test_other_session_cannot_modify():
    e = _create().json()
    other = f"{BASE_URL}/api/sessions/49207105-eb01-4680-9682-83b57a906ebb/library/{e['id']}"
    assert requests.delete(other).status_code == 404
    assert requests.put(other, json={"category": "makel", "name": "TEST_hack"}).status_code == 404
