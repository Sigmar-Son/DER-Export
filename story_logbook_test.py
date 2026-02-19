#!/usr/bin/env python3
"""
Story and Logbook Endpoint Tests
Tests the specific endpoints requested in the German review
"""

import requests
import json
import time
from datetime import datetime

# Use the external URL from frontend/.env
BACKEND_URL = "https://dm-battle-grid.preview.emergentagent.com/api"

def test_story_endpoints():
    """Test Story endpoints as requested"""
    print("=" * 60)
    print("TESTING STORY ENDPOINTS")
    print("=" * 60)
    
    test_session_id = "story-test-session-" + str(int(time.time()))
    
    # 1) GET /api/story/{sessionId} -> Expected: 200, returns StoryResponse (possibly empty with pages=[])
    print(f"\n1) Testing GET /api/story/{test_session_id}")
    try:
        response = requests.get(f"{BACKEND_URL}/story/{test_session_id}", timeout=15)
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"   Response: Story with {len(data.get('pages', []))} pages")
            print(f"   Fields: {list(data.keys())}")
        else:
            print(f"   Error Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")
    
    # 2) POST /api/story/{sessionId}/pages (Body: {title, content}, Query: dm_name) -> Expected: 200, new page with id
    print(f"\n2) Testing POST /api/story/{test_session_id}/pages")
    try:
        page_data = {
            "title": "Die Reise beginnt",
            "content": "Die Gefährten versammeln sich in Bruchtal und bereiten sich auf ihre gefährliche Reise vor."
        }
        params = {"dm_name": "Gandalf der Graue"}
        
        response = requests.post(
            f"{BACKEND_URL}/story/{test_session_id}/pages",
            json=page_data,
            params=params,
            timeout=15
        )
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            page_id = data.get('id')
            print(f"   Response: Page created with ID {page_id}")
            print(f"   Title: {data.get('title')}")
            print(f"   Page Number: {data.get('page_number')}")
        else:
            print(f"   Error Response: {response.text}")
            return None
        
        # Store page_id for next tests
        return page_id
        
    except Exception as e:
        print(f"   Exception: {str(e)}")
        return None

def test_story_update_delete(test_session_id, page_id):
    """Test Story update and delete endpoints"""
    
    # 3) PUT /api/story/{sessionId}/pages/{pageId} (Body: {title?, content?}) -> Expected: 200, updated page
    print(f"\n3) Testing PUT /api/story/{test_session_id}/pages/{page_id}")
    try:
        update_data = {
            "title": "Die Reise beginnt - Überarbeitet",
            "content": "Die Gefährten versammeln sich in Bruchtal. Elrond gibt ihnen seinen Segen für die gefährliche Reise nach Mordor."
        }
        
        response = requests.put(
            f"{BACKEND_URL}/story/{test_session_id}/pages/{page_id}",
            json=update_data,
            timeout=15
        )
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"   Response: Page updated")
            print(f"   New Title: {data.get('title')}")
        else:
            print(f"   Error Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")
    
    # 4) DELETE /api/story/{sessionId}/pages/{pageId} -> Expected: 200
    print(f"\n4) Testing DELETE /api/story/{test_session_id}/pages/{page_id}")
    try:
        response = requests.delete(
            f"{BACKEND_URL}/story/{test_session_id}/pages/{page_id}",
            timeout=15
        )
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"   Response: {data.get('message', 'Page deleted')}")
        else:
            print(f"   Error Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")

def test_logbook_endpoints():
    """Test Logbook endpoints as requested"""
    print("\n" + "=" * 60)
    print("TESTING LOGBOOK ENDPOINTS")
    print("=" * 60)
    
    test_session_id = "logbook-test-session-" + str(int(time.time()))
    
    # 1) GET /api/logbook/{sessionId}/entries -> Expected: 200, Array
    print(f"\n1) Testing GET /api/logbook/{test_session_id}/entries")
    try:
        response = requests.get(f"{BACKEND_URL}/logbook/{test_session_id}/entries", timeout=15)
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"   Response: Array with {len(data)} entries")
            if data:
                print(f"   First entry fields: {list(data[0].keys())}")
        else:
            print(f"   Error Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")
    
    # 2) POST /api/logbook/{sessionId}/entries (Body: {content, authorName, authorRole, clientTimestamp}) -> Expected: 200, entry
    print(f"\n2) Testing POST /api/logbook/{test_session_id}/entries")
    try:
        entry_data = {
            "content": "Die Gefährten haben Bruchtal verlassen und sind auf dem Weg zum Nebelgebirge.",
            "authorName": "Gandalf",
            "authorRole": "dm",
            "clientTimestamp": datetime.now().isoformat() + "Z"
        }
        
        response = requests.post(
            f"{BACKEND_URL}/logbook/{test_session_id}/entries",
            json=entry_data,
            timeout=15
        )
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            entry_id = data.get('id')
            print(f"   Response: Entry created with ID {entry_id}")
            print(f"   Author: {data.get('authorName')} ({data.get('authorRole')})")
            print(f"   Content: {data.get('content')[:50]}...")
        else:
            print(f"   Error Response: {response.text}")
            return None
        
        return entry_id
        
    except Exception as e:
        print(f"   Exception: {str(e)}")
        return None

def test_logbook_update(entry_id):
    """Test Logbook update endpoint"""
    
    # 3) PUT /api/logbook/entries/{entryId} -> Expected: 200, updatedAt set
    print(f"\n3) Testing PUT /api/logbook/entries/{entry_id}")
    try:
        update_data = {
            "content": "Die Gefährten haben Bruchtal verlassen und sind auf dem Weg zum Nebelgebirge. Der Weg ist beschwerlich, aber sie sind entschlossen.",
            "clientTimestamp": datetime.now().isoformat() + "Z"
        }
        
        response = requests.put(
            f"{BACKEND_URL}/logbook/entries/{entry_id}",
            json=update_data,
            timeout=15
        )
        print(f"   Status: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            print(f"   Response: Entry updated")
            print(f"   UpdatedAt: {data.get('updatedAt')}")
            print(f"   New Content: {data.get('content')[:50]}...")
        else:
            print(f"   Error Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")

def main():
    """Run all tests"""
    print("🎲 Story and Logbook Endpoint Tests")
    print("Testing endpoints as requested in German review")
    
    # Test basic connectivity
    print("\nTesting API connectivity...")
    try:
        response = requests.get(f"{BACKEND_URL}/", timeout=10)
        print(f"API Status: {response.status_code}")
        if response.status_code != 200:
            print("⚠️  API connectivity issues detected, but continuing with tests...")
    except Exception as e:
        print(f"⚠️  API connectivity error: {str(e)}")
        print("Continuing with tests anyway...")
    
    # Test Story endpoints
    test_session_id = "story-test-session-" + str(int(time.time()))
    page_id = test_story_endpoints()
    if page_id:
        test_story_update_delete(test_session_id, page_id)
    
    # Test Logbook endpoints
    entry_id = test_logbook_endpoints()
    if entry_id:
        test_logbook_update(entry_id)
    
    print("\n" + "=" * 60)
    print("TESTING COMPLETE")
    print("=" * 60)
    print("Documented HTTP status codes and responses as requested.")
    print("Check output above for any 4xx/5xx errors and their responses.")

if __name__ == "__main__":
    main()