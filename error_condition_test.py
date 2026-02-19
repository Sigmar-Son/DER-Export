#!/usr/bin/env python3
"""
Error Condition Tests for Story and Logbook Endpoints
Tests error scenarios and edge cases
"""

import requests
import json
import time

BACKEND_URL = "https://dm-battle-grid.preview.emergentagent.com/api"

def test_story_error_conditions():
    """Test Story endpoint error conditions"""
    print("=" * 60)
    print("TESTING STORY ERROR CONDITIONS")
    print("=" * 60)
    
    # Test invalid page ID for update
    print("\n1) Testing PUT with invalid page ID")
    try:
        response = requests.put(
            f"{BACKEND_URL}/story/test-session/pages/invalid-page-id",
            json={"title": "Test"},
            timeout=10
        )
        print(f"   Status: {response.status_code}")
        print(f"   Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")
    
    # Test invalid page ID for delete
    print("\n2) Testing DELETE with invalid page ID")
    try:
        response = requests.delete(
            f"{BACKEND_URL}/story/test-session/pages/invalid-page-id",
            timeout=10
        )
        print(f"   Status: {response.status_code}")
        print(f"   Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")
    
    # Test missing required fields in POST
    print("\n3) Testing POST with missing title")
    try:
        response = requests.post(
            f"{BACKEND_URL}/story/test-session/pages",
            json={"content": "Test content"},
            params={"dm_name": "Test DM"},
            timeout=10
        )
        print(f"   Status: {response.status_code}")
        print(f"   Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")

def test_logbook_error_conditions():
    """Test Logbook endpoint error conditions"""
    print("\n" + "=" * 60)
    print("TESTING LOGBOOK ERROR CONDITIONS")
    print("=" * 60)
    
    # Test invalid entry ID for update
    print("\n1) Testing PUT with invalid entry ID")
    try:
        response = requests.put(
            f"{BACKEND_URL}/logbook/entries/invalid-entry-id",
            json={"content": "Updated content"},
            timeout=10
        )
        print(f"   Status: {response.status_code}")
        print(f"   Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")
    
    # Test missing required fields in POST
    print("\n2) Testing POST with missing required fields")
    try:
        response = requests.post(
            f"{BACKEND_URL}/logbook/test-session/entries",
            json={"content": "Test content"},  # Missing authorName and authorRole
            timeout=10
        )
        print(f"   Status: {response.status_code}")
        print(f"   Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")
    
    # Test empty content
    print("\n3) Testing POST with empty content")
    try:
        response = requests.post(
            f"{BACKEND_URL}/logbook/test-session/entries",
            json={
                "content": "",
                "authorName": "Test Author",
                "authorRole": "dm"
            },
            timeout=10
        )
        print(f"   Status: {response.status_code}")
        print(f"   Response: {response.text}")
    except Exception as e:
        print(f"   Exception: {str(e)}")

def test_endpoint_stability():
    """Test endpoint stability with multiple rapid requests"""
    print("\n" + "=" * 60)
    print("TESTING ENDPOINT STABILITY")
    print("=" * 60)
    
    test_session_id = f"stability-test-{int(time.time())}"
    
    print(f"\n1) Testing rapid GET requests to story endpoint")
    success_count = 0
    for i in range(5):
        try:
            response = requests.get(f"{BACKEND_URL}/story/{test_session_id}", timeout=5)
            if response.status_code == 200:
                success_count += 1
            print(f"   Request {i+1}: Status {response.status_code}")
        except Exception as e:
            print(f"   Request {i+1}: Exception {str(e)}")
    print(f"   Success rate: {success_count}/5")
    
    print(f"\n2) Testing rapid GET requests to logbook endpoint")
    success_count = 0
    for i in range(5):
        try:
            response = requests.get(f"{BACKEND_URL}/logbook/{test_session_id}/entries", timeout=5)
            if response.status_code == 200:
                success_count += 1
            print(f"   Request {i+1}: Status {response.status_code}")
        except Exception as e:
            print(f"   Request {i+1}: Exception {str(e)}")
    print(f"   Success rate: {success_count}/5")

def main():
    """Run all error condition tests"""
    print("🔍 Error Condition and Stability Tests")
    print("Testing edge cases and error scenarios")
    
    test_story_error_conditions()
    test_logbook_error_conditions()
    test_endpoint_stability()
    
    print("\n" + "=" * 60)
    print("ERROR CONDITION TESTING COMPLETE")
    print("=" * 60)

if __name__ == "__main__":
    main()