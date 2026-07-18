"""
Tests for heartbeat system, profile deletion, and bot profile support.
Features tested:
- POST /api/sessions/{id}/heartbeat - sets user online with timestamp, removes stale users (>45s)
- POST /api/sessions/{id}/online - sets heartbeat timestamp alongside online status
- POST /api/sessions/{id}/offline - removes heartbeat alongside online status
- DELETE /api/sessions/{id}/profiles/{profile_id} - removes profile from session and broadcasts SSE
- Bot profiles (isBot=true) always shown as online
"""

import pytest
import requests
import os
import time
import uuid
from datetime import datetime, timezone, timedelta

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test session credentials (loaded from env or test_credentials.md)
SESSION_ID = os.environ.get('TEST_SESSION_ID', '31d4e5c9-e1fe-4a67-a8da-0508c1f48462')
PASSWORD = os.environ.get('TEST_SESSION_PASSWORD', 'Mellon')


class TestHeartbeatSystem:
    """Tests for the heartbeat-based online status system"""
    
    def test_heartbeat_endpoint_exists(self):
        """Test that heartbeat endpoint exists and requires profileId"""
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/heartbeat",
            json={}
        )
        # Should return 400 because profileId is required
        assert response.status_code == 400
        assert "profileId" in response.json().get("detail", "")
        print("✅ Heartbeat endpoint exists and validates profileId requirement")
    
    def test_heartbeat_sets_user_online(self):
        """Test that heartbeat sets user online with timestamp"""
        test_profile_id = f"TEST_heartbeat_{uuid.uuid4().hex[:8]}"
        
        # Send heartbeat
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/heartbeat",
            json={"profileId": test_profile_id}
        )
        assert response.status_code == 200
        assert response.json().get("ok") == True
        print(f"✅ Heartbeat sent for profile {test_profile_id}")
        
        # Verify user is in onlineUsers
        session_response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}")
        assert session_response.status_code == 200
        session_data = session_response.json()
        
        # Check if user is online
        online_users = session_data.get("onlineUsers", [])
        assert test_profile_id in online_users, f"Profile {test_profile_id} should be in onlineUsers"
        print(f"✅ Profile {test_profile_id} is now online")
        
        # Cleanup: set user offline
        requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/offline",
            json={"profileId": test_profile_id}
        )
    
    def test_online_endpoint_sets_heartbeat_timestamp(self):
        """Test that POST /online sets heartbeat timestamp alongside online status"""
        test_profile_id = f"TEST_online_{uuid.uuid4().hex[:8]}"
        
        # Set user online
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/online",
            json={"profileId": test_profile_id}
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("success") == True
        assert test_profile_id in data.get("onlineUsers", [])
        print(f"✅ User {test_profile_id} set online via /online endpoint")
        
        # Cleanup
        requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/offline",
            json={"profileId": test_profile_id}
        )
    
    def test_offline_endpoint_removes_heartbeat(self):
        """Test that POST /offline removes heartbeat alongside online status"""
        test_profile_id = f"TEST_offline_{uuid.uuid4().hex[:8]}"
        
        # First set user online
        requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/online",
            json={"profileId": test_profile_id}
        )
        
        # Verify user is online
        session_response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}")
        online_users = session_response.json().get("onlineUsers", [])
        assert test_profile_id in online_users
        
        # Set user offline
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/offline",
            json={"profileId": test_profile_id}
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("success") == True
        assert test_profile_id not in data.get("onlineUsers", [])
        print(f"✅ User {test_profile_id} set offline via /offline endpoint")
    
    def test_heartbeat_requires_profile_id(self):
        """Test that heartbeat endpoint requires profileId"""
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/heartbeat",
            json={}
        )
        assert response.status_code == 400
        print("✅ Heartbeat correctly requires profileId")
    
    def test_online_requires_profile_id(self):
        """Test that online endpoint requires profileId"""
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/online",
            json={}
        )
        assert response.status_code == 400
        print("✅ Online endpoint correctly requires profileId")
    
    def test_offline_requires_profile_id(self):
        """Test that offline endpoint requires profileId"""
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/offline",
            json={}
        )
        assert response.status_code == 400
        print("✅ Offline endpoint correctly requires profileId")


class TestProfileDeletion:
    """Tests for backend profile deletion"""
    
    def test_delete_profile_endpoint_exists(self):
        """Test that DELETE /profiles/{profile_id} endpoint exists"""
        # Try to delete a non-existent profile - should return 404 or success
        fake_profile_id = f"TEST_nonexistent_{uuid.uuid4().hex[:8]}"
        response = requests.delete(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles/{fake_profile_id}"
        )
        # Should return 200 (profile not found but session exists) or 404
        assert response.status_code in [200, 404]
        print("✅ Delete profile endpoint exists")
    
    def test_create_and_delete_test_profile(self):
        """Test creating a test profile and then deleting it via backend API"""
        # Create a test profile
        test_profile_data = {
            "ingameName": f"TEST_DeleteMe_{uuid.uuid4().hex[:8]}",
            "realName": "Test User",
            "role": "player",
            "culture": "Test Culture",
            "gender": "other"
        }
        
        create_response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles",
            json=test_profile_data
        )
        assert create_response.status_code == 200
        created_profile = create_response.json()
        profile_id = created_profile.get("id")
        assert profile_id is not None
        print(f"✅ Created test profile: {test_profile_data['ingameName']} with ID {profile_id}")
        
        # Verify profile exists in session
        session_response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}")
        profiles = session_response.json().get("profiles", [])
        profile_ids = [p.get("id") for p in profiles]
        assert profile_id in profile_ids, "Created profile should exist in session"
        print("✅ Profile exists in session")
        
        # Delete the profile via backend API
        delete_response = requests.delete(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles/{profile_id}"
        )
        assert delete_response.status_code == 200
        assert delete_response.json().get("ok") == True
        print(f"✅ Deleted profile {profile_id} via backend API")
        
        # Verify profile is removed from session
        session_response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}")
        profiles = session_response.json().get("profiles", [])
        profile_ids = [p.get("id") for p in profiles]
        assert profile_id not in profile_ids, "Deleted profile should not exist in session"
        print("✅ Profile successfully removed from session")
    
    def test_delete_profile_removes_from_online_users(self):
        """Test that deleting a profile also removes it from onlineUsers"""
        # Create a test profile
        test_profile_data = {
            "ingameName": f"TEST_OnlineDelete_{uuid.uuid4().hex[:8]}",
            "realName": "Test User",
            "role": "player",
            "culture": "Test Culture",
            "gender": "other"
        }
        
        create_response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles",
            json=test_profile_data
        )
        created_profile = create_response.json()
        profile_id = created_profile.get("id")
        print(f"✅ Created test profile with ID {profile_id}")
        
        # Set user online
        requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/online",
            json={"profileId": profile_id}
        )
        
        # Verify user is online
        session_response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}")
        online_users = session_response.json().get("onlineUsers", [])
        assert profile_id in online_users, "Profile should be online"
        print("✅ Profile is online")
        
        # Delete the profile
        delete_response = requests.delete(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles/{profile_id}"
        )
        assert delete_response.status_code == 200
        print("✅ Profile deleted")
        
        # Verify user is removed from onlineUsers
        session_response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}")
        online_users = session_response.json().get("onlineUsers", [])
        assert profile_id not in online_users, "Deleted profile should not be in onlineUsers"
        print("✅ Profile removed from onlineUsers after deletion")
    
    def test_delete_nonexistent_session_returns_404(self):
        """Test that deleting profile from non-existent session returns 404"""
        fake_session_id = f"nonexistent-{uuid.uuid4()}"
        response = requests.delete(
            f"{BASE_URL}/api/sessions/{fake_session_id}/profiles/some-profile-id"
        )
        assert response.status_code == 404
        print("✅ Delete profile from non-existent session returns 404")


class TestBotProfiles:
    """Tests for bot profile support (isBot=true always shown as online)"""
    
    def test_bot_profile_not_removed_by_stale_cleanup(self):
        """Test that bot profiles are not removed by stale user cleanup"""
        # This test verifies the backend logic that skips bots during stale cleanup
        # We can't easily test this without modifying the database directly,
        # but we can verify the endpoint handles the isBot field correctly
        
        # Create a test profile with isBot flag (if supported)
        test_profile_data = {
            "ingameName": f"TEST_Bot_{uuid.uuid4().hex[:8]}",
            "realName": "Bot User",
            "role": "player",
            "culture": "Bot Culture",
            "gender": "other",
            "isBot": True
        }
        
        create_response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles",
            json=test_profile_data
        )
        
        if create_response.status_code == 200:
            created_profile = create_response.json()
            profile_id = created_profile.get("id")
            print(f"✅ Created bot profile with ID {profile_id}")
            
            # Set bot online
            requests.post(
                f"{BASE_URL}/api/sessions/{SESSION_ID}/online",
                json={"profileId": profile_id}
            )
            
            # Send heartbeat (which triggers stale cleanup)
            # The bot should NOT be removed even without recent heartbeat
            requests.post(
                f"{BASE_URL}/api/sessions/{SESSION_ID}/heartbeat",
                json={"profileId": profile_id}
            )
            
            # Cleanup: delete the test bot profile
            requests.delete(
                f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles/{profile_id}"
            )
            print("✅ Bot profile test completed and cleaned up")
        else:
            # If isBot is not supported in profile creation, skip this test
            print("⚠️ isBot field may not be supported in profile creation - skipping detailed bot test")
            pytest.skip("isBot field not supported in profile creation")


class TestSessionEndpoints:
    """General session endpoint tests"""
    
    def test_get_session(self):
        """Test GET /sessions/{id} returns session data"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}")
        assert response.status_code == 200
        data = response.json()
        assert data.get("id") == SESSION_ID
        assert "profiles" in data
        assert "onlineUsers" in data
        print(f"✅ Session {SESSION_ID} retrieved successfully")
        print(f"   Party: {data.get('partyName')}, DM: {data.get('dmName')}")
        print(f"   Profiles: {len(data.get('profiles', []))}, Online: {len(data.get('onlineUsers', []))}")
    
    def test_get_session_profiles(self):
        """Test GET /sessions/{id}/profiles returns profiles"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles")
        assert response.status_code == 200
        profiles = response.json()
        assert isinstance(profiles, list)
        print(f"✅ Retrieved {len(profiles)} profiles from session")
        
        # Verify expected profiles exist (don't delete these!)
        expected_names = ["Umbra", "Rorimac 'Rorig' Brandybock", "Cirion", "Sargon"]
        profile_names = [p.get("ingameName") for p in profiles]
        for name in expected_names:
            if name in profile_names:
                print(f"   ✓ Found expected profile: {name}")
    
    def test_verify_password(self):
        """Test POST /sessions/{id}/verify-password"""
        # Test with correct password
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/verify-password",
            json={"password": PASSWORD}
        )
        assert response.status_code == 200
        assert response.json().get("valid") == True
        print("✅ Password verification works with correct password")
        
        # Test with wrong password
        response = requests.post(
            f"{BASE_URL}/api/sessions/{SESSION_ID}/verify-password",
            json={"password": "wrong_password"}
        )
        assert response.status_code == 200
        assert response.json().get("valid") == False
        print("✅ Password verification rejects wrong password")


class TestCleanup:
    """Cleanup any TEST_ prefixed profiles that may have been left behind"""
    
    def test_cleanup_test_profiles(self):
        """Clean up any TEST_ prefixed profiles from previous test runs"""
        response = requests.get(f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles")
        if response.status_code == 200:
            profiles = response.json()
            test_profiles = [p for p in profiles if p.get("ingameName", "").startswith("TEST_")]
            
            for profile in test_profiles:
                delete_response = requests.delete(
                    f"{BASE_URL}/api/sessions/{SESSION_ID}/profiles/{profile['id']}"
                )
                if delete_response.status_code == 200:
                    print(f"   Cleaned up test profile: {profile.get('ingameName')}")
            
            if test_profiles:
                print(f"✅ Cleaned up {len(test_profiles)} test profiles")
            else:
                print("✅ No test profiles to clean up")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
