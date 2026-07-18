"""
Test Music Player Feature - Zwerg Radio
Tests the PUT /api/sessions/{session_id}/music endpoint and SSE broadcasting
"""
import pytest
import requests
import os
import time
import threading
import json

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test session from credentials (loaded from env or test_credentials.md)
TEST_SESSION_ID = os.environ.get('TEST_SESSION_ID', '31d4e5c9-e1fe-4a67-a8da-0508c1f48462')
TEST_SESSION_PASSWORD = os.environ.get('TEST_SESSION_PASSWORD', 'Mellon')


class TestMusicEndpoint:
    """Tests for PUT /api/sessions/{session_id}/music endpoint"""
    
    def test_music_endpoint_returns_ok(self):
        """PUT /api/sessions/{session_id}/music should return {ok: true}"""
        response = requests.put(
            f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/music",
            json={
                "videoId": "TEST_video123",
                "isPlaying": True,
                "currentTime": 30,
                "videoTitle": "TEST Track Title",
                "url": "https://youtube.com/watch?v=TEST_video123"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("ok") == True
    
    def test_music_endpoint_with_null_video_id(self):
        """PUT /api/sessions/{session_id}/music with null videoId (stop music)"""
        response = requests.put(
            f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/music",
            json={
                "videoId": None,
                "isPlaying": False,
                "currentTime": 0,
                "videoTitle": "",
                "url": ""
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("ok") == True
    
    def test_music_endpoint_with_pause_state(self):
        """PUT /api/sessions/{session_id}/music with isPlaying=false (pause)"""
        response = requests.put(
            f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/music",
            json={
                "videoId": "TEST_pausedVideo",
                "isPlaying": False,
                "currentTime": 45.5,
                "videoTitle": "TEST Paused Track",
                "url": "https://youtube.com/watch?v=TEST_pausedVideo"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("ok") == True
    
    def test_music_endpoint_with_seek_time(self):
        """PUT /api/sessions/{session_id}/music with specific currentTime (seek)"""
        response = requests.put(
            f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/music",
            json={
                "videoId": "TEST_seekVideo",
                "isPlaying": True,
                "currentTime": 120.75,
                "videoTitle": "TEST Seek Track",
                "url": "https://youtube.com/watch?v=TEST_seekVideo"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get("ok") == True
    
    def test_music_endpoint_invalid_session(self):
        """PUT /api/sessions/{invalid_id}/music should return 200 (broadcasts to empty room)"""
        # Note: The endpoint doesn't validate session existence, it just broadcasts
        response = requests.put(
            f"{BASE_URL}/api/sessions/invalid-session-id-12345/music",
            json={
                "videoId": "TEST_invalid",
                "isPlaying": True,
                "currentTime": 0,
                "videoTitle": "TEST Invalid",
                "url": ""
            }
        )
        # The endpoint broadcasts to SSE, doesn't validate session
        assert response.status_code == 200


class TestSSEMusicBroadcast:
    """Tests for SSE music_state event broadcasting"""
    
    def test_sse_endpoint_accessible(self):
        """SSE endpoint should be accessible"""
        # Just check the endpoint exists and starts streaming
        response = requests.get(
            f"{BASE_URL}/api/sse/session/{TEST_SESSION_ID}",
            stream=True,
            timeout=5
        )
        assert response.status_code == 200
        assert 'text/event-stream' in response.headers.get('Content-Type', '')
        response.close()
    
    def test_sse_receives_music_state_event(self):
        """SSE should receive music_state event when DM updates music"""
        received_events = []
        stop_flag = threading.Event()
        
        def listen_sse():
            try:
                response = requests.get(
                    f"{BASE_URL}/api/sse/session/{TEST_SESSION_ID}",
                    stream=True,
                    timeout=10
                )
                for line in response.iter_lines(decode_unicode=True):
                    if stop_flag.is_set():
                        break
                    if line and line.startswith('data:'):
                        try:
                            data = json.loads(line[5:].strip())
                            received_events.append(data)
                            if data.get('type') == 'music_state':
                                stop_flag.set()
                        except json.JSONDecodeError:
                            pass
                response.close()
            except Exception:
                pass
        
        # Start SSE listener in background
        listener = threading.Thread(target=listen_sse)
        listener.start()
        
        # Wait a bit for connection to establish
        time.sleep(0.5)
        
        # Send music state update
        unique_title = f"TEST_SSE_Track_{int(time.time())}"
        requests.put(
            f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/music",
            json={
                "videoId": "TEST_sse_video",
                "isPlaying": True,
                "currentTime": 10,
                "videoTitle": unique_title,
                "url": "https://youtube.com/watch?v=TEST_sse_video"
            }
        )
        
        # Wait for event or timeout
        stop_flag.wait(timeout=5)
        listener.join(timeout=2)
        
        # Check if we received the music_state event
        music_events = [e for e in received_events if e.get('type') == 'music_state']
        assert len(music_events) > 0, "Should receive at least one music_state event"
        
        # Verify event data structure
        event = music_events[-1]
        assert event.get('type') == 'music_state'
        assert 'data' in event
        data = event['data']
        assert 'videoId' in data
        assert 'isPlaying' in data
        assert 'currentTime' in data
        assert 'videoTitle' in data


class TestSessionExists:
    """Verify test session exists and is accessible"""
    
    def test_session_exists(self):
        """Test session should exist"""
        response = requests.get(f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}")
        assert response.status_code == 200
        data = response.json()
        assert data.get('id') == TEST_SESSION_ID
        assert data.get('partyName') == "Bilbos Bluthunde"
    
    def test_session_password_verification(self):
        """Session password should be verifiable"""
        response = requests.post(
            f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/verify-password",
            json={"password": TEST_SESSION_PASSWORD}
        )
        assert response.status_code == 200
        data = response.json()
        assert data.get('valid') == True


# Cleanup: Reset music state after tests
@pytest.fixture(scope="module", autouse=True)
def cleanup_music_state():
    yield
    # Reset music state to null after all tests
    requests.put(
        f"{BASE_URL}/api/sessions/{TEST_SESSION_ID}/music",
        json={
            "videoId": None,
            "isPlaying": False,
            "currentTime": 0,
            "videoTitle": "",
            "url": ""
        }
    )
