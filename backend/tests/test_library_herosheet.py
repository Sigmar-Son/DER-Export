# Bibliothek > Heldenbogen (kind=hero) API tests: categories, culture tag, filtering, separation from Wikipedia
import os
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL').rstrip('/')
SID = "31d4e5c9-e1fe-4a67-a8da-0508c1f48462"
WIKI = f"{BASE_URL}/api/sessions/{SID}/library/wiki"
created = []


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    for eid in created:
        requests.delete(f"{WIKI}/{eid}")


def _create(payload):
    r = requests.post(WIKI, json=payload)
    if r.status_code == 200:
        created.append(r.json()["id"])
    return r


class TestHeroSheet:
    def test_create_requires_valid_category(self):
        r = _create({"kind": "hero", "name": "TEST_NoCat"})
        assert r.status_code == 422
        r = _create({"kind": "hero", "name": "TEST_BadCat", "category": "foo"})
        assert r.status_code == 422

    def test_create_vorteil_default_culture(self):
        r = _create({"kind": "hero", "category": "vorteile", "name": "TEST_AllgAPI"})
        assert r.status_code == 200
        d = r.json()
        assert d["kind"] == "hero" and d["category"] == "vorteile" and d["culture"] == "allgemein"

    def test_create_vorteil_with_culture_and_get_filters(self):
        r = _create({"kind": "hero", "category": "vorteile", "name": "TEST_HobbitAPI", "culture": "hobbit-auenland",
                     "content": "dm", "publicContent": "pub"})
        assert r.status_code == 200
        eid = r.json()["id"]
        r2 = _create({"kind": "hero", "category": "makel", "name": "TEST_MakelAPI"})
        assert r2.status_code == 200
        lst = requests.get(WIKI, params={"kind": "hero", "category": "vorteile"}).json()["entries"]
        ids = [e["id"] for e in lst]
        assert eid in ids
        assert r2.json()["id"] not in ids
        assert all(e["category"] == "vorteile" for e in lst)
        e = next(x for x in lst if x["id"] == eid)
        assert e["culture"] == "hobbit-auenland" and e["publicContent"] == "pub"
        assert "_id" not in e

    def test_hero_not_in_wikipedia_or_patron(self):
        r = _create({"kind": "hero", "category": "merkmale", "name": "TEST_MerkmalAPI"})
        eid = r.json()["id"]
        for kind in ("wiki", "patron"):
            ids = [e["id"] for e in requests.get(WIKI, params={"kind": kind}).json()["entries"]]
            assert eid not in ids
        ids = [e["id"] for e in requests.get(WIKI, params={"kind": "hero"}).json()["entries"]]
        assert eid in ids

    def test_update_culture_persists(self):
        r = _create({"kind": "hero", "category": "vorteile", "name": "TEST_UpdAPI", "culture": "zwerg-durin"})
        eid = r.json()["id"]
        u = requests.put(f"{WIKI}/{eid}", json={"name": "TEST_UpdAPI", "culture": "rohirrim"})
        assert u.status_code == 200 and u.json()["culture"] == "rohirrim" and u.json()["category"] == "vorteile"
        # update without culture keeps it
        u2 = requests.put(f"{WIKI}/{eid}", json={"name": "TEST_UpdAPI2", "content": "x"})
        assert u2.json()["culture"] == "rohirrim" and u2.json()["name"] == "TEST_UpdAPI2"

    def test_delete(self):
        r = requests.post(WIKI, json={"kind": "hero", "category": "wunden", "name": "TEST_DelAPI"})
        eid = r.json()["id"]
        assert requests.delete(f"{WIKI}/{eid}").status_code == 200
        ids = [e["id"] for e in requests.get(WIKI, params={"kind": "hero"}).json()["entries"]]
        assert eid not in ids
        assert requests.delete(f"{WIKI}/{eid}").status_code == 404
