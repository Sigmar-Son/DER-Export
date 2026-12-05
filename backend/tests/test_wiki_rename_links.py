# Bibliothek Wikipedia: rename propagates links (_rename_wiki_links) in content + publicContent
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


def _create(name, content="", public=""):
    r = requests.post(URL, json={"name": name, "content": content, "publicContent": public})
    assert r.status_code == 200, r.text
    created.append(r.json()["id"])
    return r.json()


def _get(eid):
    return next(e for e in requests.get(URL).json()["entries"] if e["id"] == eid)


def test_rename_updates_links_both_variants():
    s = uuid.uuid4().hex[:6]
    old, new = f"TEST_Alt{s}", f"TEST_Neu{s}"
    a = _create(old, "A-Text")
    content = f"Siehe _[Hier/[{old}]] und _[x/[{old}] und _[klein/[{old.lower()}]] und _[sp/[ {old} ]]. {old} als Klartext."
    public = f"Oeffentlich _[Ort/[{old}]] - {old} plain"
    b = _create(f"TEST_B{s}", content, public)
    other = _create(f"TEST_C{s}", f"_[andere/[{old}X]] _[y/[TEST_Fremd]]")
    r = requests.put(f"{URL}/{a['id']}", json={"name": new, "content": "A-Text", "publicContent": ""})
    assert r.status_code == 200 and r.json()["name"] == new
    bb = _get(b["id"])
    assert bb["content"] == f"Siehe _[Hier/[{new}]] und _[x/[{new}] und _[klein/[{new}]] und _[sp/[{new}]]. {old} als Klartext.", bb["content"]
    assert bb["publicContent"] == f"Oeffentlich _[Ort/[{new}]] - {old} plain"
    # entry linking to a different (prefix-similar) name untouched
    assert _get(other["id"])["content"] == f"_[andere/[{old}X]] _[y/[TEST_Fremd]]"


def test_rename_without_name_change_no_side_effects():
    s = uuid.uuid4().hex[:6]
    a = _create(f"TEST_Same{s}")
    b = _create(f"TEST_Ref{s}", f"_[l/[TEST_Same{s}]]")
    r = requests.put(f"{URL}/{a['id']}", json={"name": f"TEST_Same{s}", "content": "neu"})
    assert r.status_code == 200
    assert _get(b["id"])["content"] == f"_[l/[TEST_Same{s}]]"
    assert _get(a["id"])["content"] == "neu"


def test_rename_regex_special_chars():
    s = uuid.uuid4().hex[:6]
    old = f"TEST_(Minas)+.{s}"
    a = _create(old)
    b = _create(f"TEST_Rx{s}", f"_[mt/[{old}]] _[z/[TEST_MinasX{s}]]")
    assert requests.put(f"{URL}/{a['id']}", json={"name": f"TEST_Tirith\\1{s}"}).status_code == 200
    assert _get(b["id"])["content"] == f"_[mt/[TEST_Tirith\\1{s}]] _[z/[TEST_MinasX{s}]]"


def test_rename_scoped_to_session():
    # other session's entries must not be touched: only verify our session entries; PUT 404 for wrong session
    r = requests.put(f"{BASE_URL}/api/sessions/nonexistent-sid/library/wiki/xyz", json={"name": "TEST_x"})
    assert r.status_code == 404


def test_put_missing_name_422():
    a = _create(f"TEST_NoName{uuid.uuid4().hex[:6]}")
    assert requests.put(f"{URL}/{a['id']}", json={"content": "x"}).status_code == 422
