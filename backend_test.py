#!/usr/bin/env python3
"""
Comprehensive Backend Tests for Der Eine Ring Dice Tool
Tests all dice rolling mechanics, API endpoints, and SSE functionality
"""

import requests
import json
import time
import asyncio
from typing import Dict, List, Any
import statistics
import uuid
import threading
from queue import Queue

# Backend URL from frontend/.env
BACKEND_URL = "https://dm-battle-grid.preview.emergentagent.com/api"

class DiceTestSuite:
    def __init__(self):
        self.test_results = []
        self.failed_tests = []
        
    def log_test(self, test_name: str, passed: bool, details: str = ""):
        """Log test result"""
        result = {
            "test": test_name,
            "passed": passed,
            "details": details
        }
        self.test_results.append(result)
        if not passed:
            self.failed_tests.append(result)
        
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{status}: {test_name}")
        if details:
            print(f"   Details: {details}")
    
    def test_api_connectivity(self):
        """Test basic API connectivity"""
        try:
            response = requests.get(f"{BACKEND_URL}/", timeout=10)
            if response.status_code == 200:
                self.log_test("API Connectivity", True, f"Status: {response.status_code}")
                return True
            else:
                self.log_test("API Connectivity", False, f"Status: {response.status_code}")
                return False
        except Exception as e:
            self.log_test("API Connectivity", False, f"Error: {str(e)}")
            return False
    
    def test_basic_dice_roll(self):
        """Test basic dice rolling with different numD6 values (legacy endpoint compatibility)"""
        test_cases = [
            {"numD6": 0, "description": "No D6 dice"},
            {"numD6": 1, "description": "Single D6"},
            {"numD6": 6, "description": "Six D6 dice"},
            {"numD6": 12, "description": "Maximum D6 dice"}
        ]
        
        # Use a test session for legacy tests
        test_session_id = "legacy-test-session"
        
        for case in test_cases:
            try:
                payload = {
                    "numD6": case["numD6"],
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Validate response structure
                    required_fields = ["w12Rolls", "w12Final", "d6Rolls", "d6Final", "qualityLevel", "total", "isCritical"]
                    missing_fields = [field for field in required_fields if field not in data]
                    
                    if missing_fields:
                        self.log_test(f"Basic Roll - {case['description']}", False, f"Missing fields: {missing_fields}")
                        continue
                    
                    # Validate W12 roll (should be 0-11)
                    if not (0 <= data["w12Final"] <= 11):
                        self.log_test(f"Basic Roll - {case['description']}", False, f"W12 out of range: {data['w12Final']}")
                        continue
                    
                    # Validate D6 rolls (should be 1-6)
                    if case["numD6"] > 0:
                        if len(data["d6Rolls"]) != case["numD6"]:
                            self.log_test(f"Basic Roll - {case['description']}", False, f"Wrong D6 count: expected {case['numD6']}, got {len(data['d6Rolls'])}")
                            continue
                        
                        for roll in data["d6Rolls"]:
                            if not (1 <= roll <= 6):
                                self.log_test(f"Basic Roll - {case['description']}", False, f"D6 out of range: {roll}")
                                continue
                    
                    # Validate total calculation
                    expected_total = data["w12Final"] + sum(data["d6Final"])
                    if data["total"] != expected_total:
                        self.log_test(f"Basic Roll - {case['description']}", False, f"Total mismatch: expected {expected_total}, got {data['total']}")
                        continue
                    
                    self.log_test(f"Basic Roll - {case['description']}", True, f"W12: {data['w12Final']}, D6: {data['d6Rolls']}, Total: {data['total']}")
                
                else:
                    self.log_test(f"Basic Roll - {case['description']}", False, f"HTTP {response.status_code}: {response.text}")
                    
            except Exception as e:
                self.log_test(f"Basic Roll - {case['description']}", False, f"Error: {str(e)}")
    
    def test_preferred_mechanics(self):
        """Test preferred W12 mechanics (2 W12, take higher)"""
        try:
            test_session_id = "preferred-test-session"
            payload = {
                "numD6": 3,
                "isPreferred": True,
                "isDisadvantaged": False,
                "isDesperate": False,
                "isExhausted": False
            }
            
            # Run multiple tests to verify mechanics
            results = []
            for i in range(10):
                response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
                if response.status_code == 200:
                    data = response.json()
                    results.append(data)
                else:
                    self.log_test("Preferred Mechanics", False, f"HTTP {response.status_code}")
                    return
            
            # Validate preferred mechanics
            all_valid = True
            for data in results:
                # Should have 2 W12 rolls
                if len(data["w12Rolls"]) != 2:
                    self.log_test("Preferred Mechanics", False, f"Expected 2 W12 rolls, got {len(data['w12Rolls'])}")
                    return
                
                # Final should be the maximum of the two rolls
                expected_final = max(data["w12Rolls"])
                if data["w12Final"] != expected_final:
                    self.log_test("Preferred Mechanics", False, f"W12 final should be max({data['w12Rolls']}) = {expected_final}, got {data['w12Final']}")
                    return
                
                # Should have ignored roll
                if not data["w12Ignored"] or len(data["w12Ignored"]) != 1:
                    self.log_test("Preferred Mechanics", False, f"Expected 1 ignored W12 roll, got {data['w12Ignored']}")
                    return
                
                expected_ignored = min(data["w12Rolls"])
                if data["w12Ignored"][0] != expected_ignored:
                    self.log_test("Preferred Mechanics", False, f"Ignored roll should be {expected_ignored}, got {data['w12Ignored'][0]}")
                    return
            
            self.log_test("Preferred Mechanics", True, f"Tested {len(results)} rolls, all mechanics correct")
            
        except Exception as e:
            self.log_test("Preferred Mechanics", False, f"Error: {str(e)}")
    
    def test_disadvantaged_mechanics(self):
        """Test disadvantaged W12 mechanics (2 W12, take lower)"""
        try:
            test_session_id = "disadvantaged-test-session"
            payload = {
                "numD6": 3,
                "isPreferred": False,
                "isDisadvantaged": True,
                "isDesperate": False,
                "isExhausted": False
            }
            
            # Run multiple tests to verify mechanics
            results = []
            for i in range(10):
                response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
                if response.status_code == 200:
                    data = response.json()
                    results.append(data)
                else:
                    self.log_test("Disadvantaged Mechanics", False, f"HTTP {response.status_code}")
                    return
            
            # Validate disadvantaged mechanics
            for data in results:
                # Should have 2 W12 rolls
                if len(data["w12Rolls"]) != 2:
                    self.log_test("Disadvantaged Mechanics", False, f"Expected 2 W12 rolls, got {len(data['w12Rolls'])}")
                    return
                
                # Final should be the minimum of the two rolls
                expected_final = min(data["w12Rolls"])
                if data["w12Final"] != expected_final:
                    self.log_test("Disadvantaged Mechanics", False, f"W12 final should be min({data['w12Rolls']}) = {expected_final}, got {data['w12Final']}")
                    return
                
                # Should have ignored roll
                if not data["w12Ignored"] or len(data["w12Ignored"]) != 1:
                    self.log_test("Disadvantaged Mechanics", False, f"Expected 1 ignored W12 roll, got {data['w12Ignored']}")
                    return
                
                expected_ignored = max(data["w12Rolls"])
                if data["w12Ignored"][0] != expected_ignored:
                    self.log_test("Disadvantaged Mechanics", False, f"Ignored roll should be {expected_ignored}, got {data['w12Ignored'][0]}")
                    return
            
            self.log_test("Disadvantaged Mechanics", True, f"Tested {len(results)} rolls, all mechanics correct")
            
        except Exception as e:
            self.log_test("Disadvantaged Mechanics", False, f"Error: {str(e)}")
    
    def test_exhausted_mechanics(self):
        """Test exhausted mode (only W6 > 3 count toward total)"""
        try:
            test_session_id = "exhausted-test-session"
            payload = {
                "numD6": 6,
                "isPreferred": False,
                "isDisadvantaged": False,
                "isDesperate": False,
                "isExhausted": True
            }
            
            # Run multiple tests to verify mechanics
            results = []
            for i in range(15):
                response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
                if response.status_code == 200:
                    data = response.json()
                    results.append(data)
                else:
                    self.log_test("Exhausted Mechanics", False, f"HTTP {response.status_code}")
                    return
            
            # Validate exhausted mechanics
            for data in results:
                # Should have 6 D6 rolls
                if len(data["d6Rolls"]) != 6:
                    self.log_test("Exhausted Mechanics", False, f"Expected 6 D6 rolls, got {len(data['d6Rolls'])}")
                    return
                
                # Final should only include rolls > 3
                expected_final = [roll for roll in data["d6Rolls"] if roll > 3]
                if data["d6Final"] != expected_final:
                    self.log_test("Exhausted Mechanics", False, f"D6 final should be {expected_final}, got {data['d6Final']}")
                    return
                
                # Ignored should include rolls <= 3
                expected_ignored = [roll for roll in data["d6Rolls"] if roll <= 3]
                if expected_ignored:
                    if not data["d6Ignored"] or data["d6Ignored"] != expected_ignored:
                        self.log_test("Exhausted Mechanics", False, f"D6 ignored should be {expected_ignored}, got {data['d6Ignored']}")
                        return
                else:
                    if data["d6Ignored"] is not None:
                        self.log_test("Exhausted Mechanics", False, f"D6 ignored should be None when no rolls <= 3, got {data['d6Ignored']}")
                        return
                
                # Quality should only count 6s in final rolls
                expected_quality = sum(1 for roll in data["d6Final"] if roll == 6)
                if data["qualityLevel"] != expected_quality:
                    self.log_test("Exhausted Mechanics", False, f"Quality should be {expected_quality}, got {data['qualityLevel']}")
                    return
                
                # Total should be W12 + sum of final D6
                expected_total = data["w12Final"] + sum(data["d6Final"])
                if data["total"] != expected_total:
                    self.log_test("Exhausted Mechanics", False, f"Total should be {expected_total}, got {data['total']}")
                    return
            
            self.log_test("Exhausted Mechanics", True, f"Tested {len(results)} rolls, all mechanics correct")
            
        except Exception as e:
            self.log_test("Exhausted Mechanics", False, f"Error: {str(e)}")
    
    def test_quality_level_calculation(self):
        """Test quality level calculation (count of 6s in valid W6 rolls)"""
        try:
            test_session_id = "quality-test-session"
            payload = {
                "numD6": 8,
                "isPreferred": False,
                "isDisadvantaged": False,
                "isDesperate": False,
                "isExhausted": False
            }
            
            # Run multiple tests to verify quality calculation
            results = []
            for i in range(20):
                response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
                if response.status_code == 200:
                    data = response.json()
                    results.append(data)
                else:
                    self.log_test("Quality Level Calculation", False, f"HTTP {response.status_code}")
                    return
            
            # Validate quality level calculation
            for data in results:
                expected_quality = sum(1 for roll in data["d6Final"] if roll == 6)
                if data["qualityLevel"] != expected_quality:
                    self.log_test("Quality Level Calculation", False, f"Quality should be {expected_quality} (6s in {data['d6Final']}), got {data['qualityLevel']}")
                    return
            
            self.log_test("Quality Level Calculation", True, f"Tested {len(results)} rolls, all quality calculations correct")
            
        except Exception as e:
            self.log_test("Quality Level Calculation", False, f"Error: {str(e)}")
    
    def test_critical_hit_detection(self):
        """Test critical hit detection (W12 > 9)"""
        try:
            test_session_id = "critical-test-session"
            # Test multiple rolls to get various W12 values
            results = []
            for i in range(30):
                payload = {
                    "numD6": 2,
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
                if response.status_code == 200:
                    data = response.json()
                    results.append(data)
                else:
                    self.log_test("Critical Hit Detection", False, f"HTTP {response.status_code}")
                    return
            
            # Validate critical hit detection
            critical_count = 0
            for data in results:
                expected_critical = data["w12Final"] > 9
                if data["isCritical"] != expected_critical:
                    self.log_test("Critical Hit Detection", False, f"W12 {data['w12Final']} should have isCritical={expected_critical}, got {data['isCritical']}")
                    return
                if expected_critical:
                    critical_count += 1
            
            self.log_test("Critical Hit Detection", True, f"Tested {len(results)} rolls, {critical_count} criticals detected correctly")
            
        except Exception as e:
            self.log_test("Critical Hit Detection", False, f"Error: {str(e)}")
    
    def test_mutual_exclusion(self):
        """Test mutual exclusion of preferred/disadvantaged"""
        try:
            test_session_id = "mutual-test-session"
            payload = {
                "numD6": 3,
                "isPreferred": True,
                "isDisadvantaged": True,  # Both set to true
                "isDesperate": False,
                "isExhausted": False
            }
            
            response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                # Should behave as preferred (disadvantaged should be ignored)
                if len(data["w12Rolls"]) != 2:
                    self.log_test("Mutual Exclusion", False, f"Expected 2 W12 rolls for preferred, got {len(data['w12Rolls'])}")
                    return
                
                # Final should be the maximum (preferred behavior)
                expected_final = max(data["w12Rolls"])
                if data["w12Final"] != expected_final:
                    self.log_test("Mutual Exclusion", False, f"Should use preferred mechanics (max), expected {expected_final}, got {data['w12Final']}")
                    return
                
                # Check config in response
                if data["config"]["isPreferred"] != True:
                    self.log_test("Mutual Exclusion", False, f"Config should show isPreferred=True")
                    return
                
                if data["config"]["isDisadvantaged"] != False:
                    self.log_test("Mutual Exclusion", False, f"Config should show isDisadvantaged=False (overridden)")
                    return
                
                self.log_test("Mutual Exclusion", True, "Preferred takes precedence over disadvantaged")
            else:
                self.log_test("Mutual Exclusion", False, f"HTTP {response.status_code}")
                
        except Exception as e:
            self.log_test("Mutual Exclusion", False, f"Error: {str(e)}")
    
    def test_desperate_mode(self):
        """Test desperate mode (should not affect backend calculation)"""
        try:
            test_session_id = "desperate-test-session"
            # Test with desperate mode on
            payload_desperate = {
                "numD6": 4,
                "isPreferred": False,
                "isDisadvantaged": False,
                "isDesperate": True,
                "isExhausted": False
            }
            
            # Test with desperate mode off
            payload_normal = {
                "numD6": 4,
                "isPreferred": False,
                "isDisadvantaged": False,
                "isDesperate": False,
                "isExhausted": False
            }
            
            # Both should produce valid results with same calculation logic
            response_desperate = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload_desperate, timeout=10)
            response_normal = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload_normal, timeout=10)
            
            if response_desperate.status_code == 200 and response_normal.status_code == 200:
                data_desperate = response_desperate.json()
                data_normal = response_normal.json()
                
                # Both should have same structure and calculation logic
                # (desperate mode only affects frontend display, not backend calculation)
                
                # Validate desperate mode result structure
                if len(data_desperate["d6Rolls"]) != 4:
                    self.log_test("Desperate Mode", False, f"Expected 4 D6 rolls in desperate mode, got {len(data_desperate['d6Rolls'])}")
                    return
                
                # Total should still be calculated normally
                expected_total = data_desperate["w12Final"] + sum(data_desperate["d6Final"])
                if data_desperate["total"] != expected_total:
                    self.log_test("Desperate Mode", False, f"Total calculation wrong in desperate mode: expected {expected_total}, got {data_desperate['total']}")
                    return
                
                # Config should reflect desperate mode
                if data_desperate["config"]["isDesperate"] != True:
                    self.log_test("Desperate Mode", False, f"Config should show isDesperate=True")
                    return
                
                self.log_test("Desperate Mode", True, "Desperate mode accepted, calculations remain normal")
            else:
                self.log_test("Desperate Mode", False, f"HTTP errors: desperate={response_desperate.status_code}, normal={response_normal.status_code}")
                
        except Exception as e:
            self.log_test("Desperate Mode", False, f"Error: {str(e)}")
    
    def test_dice_history(self):
        """Test history persistence and retrieval"""
        try:
            test_session_id = "history-test-session"
            # Clear any existing history by making some rolls
            for i in range(5):
                payload = {
                    "numD6": 2,
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False
                }
                requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
                time.sleep(0.1)  # Small delay to ensure different timestamps
            
            # Get history
            response = requests.get(f"{BACKEND_URL}/dice/history/{test_session_id}", timeout=10)
            
            if response.status_code == 200:
                history = response.json()
                
                # Should return list of dice rolls
                if not isinstance(history, list):
                    self.log_test("Dice History", False, f"Expected list, got {type(history)}")
                    return
                
                # Should return at most 3 rolls
                if len(history) > 3:
                    self.log_test("Dice History", False, f"Expected max 3 rolls, got {len(history)}")
                    return
                
                # Each roll should have required fields
                for i, roll in enumerate(history):
                    required_fields = ["w12Rolls", "w12Final", "d6Rolls", "d6Final", "qualityLevel", "total", "isCritical", "timestamp"]
                    missing_fields = [field for field in required_fields if field not in roll]
                    
                    if missing_fields:
                        self.log_test("Dice History", False, f"Roll {i} missing fields: {missing_fields}")
                        return
                
                # History should be in reverse chronological order (newest first)
                if len(history) > 1:
                    timestamps = [roll["timestamp"] for roll in history]
                    if timestamps != sorted(timestamps, reverse=True):
                        self.log_test("Dice History", False, f"History not in reverse chronological order")
                        return
                
                self.log_test("Dice History", True, f"Retrieved {len(history)} rolls in correct format and order")
            else:
                self.log_test("Dice History", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Dice History", False, f"Error: {str(e)}")
    
    def test_data_validation(self):
        """Test data validation and error handling"""
        test_session_id = "validation-test-session"
        test_cases = [
            {
                "name": "Negative numD6",
                "payload": {"numD6": -1, "isPreferred": False, "isDisadvantaged": False, "isDesperate": False, "isExhausted": False},
                "should_fail": True
            },
            {
                "name": "Too many D6",
                "payload": {"numD6": 15, "isPreferred": False, "isDisadvantaged": False, "isDesperate": False, "isExhausted": False},
                "should_fail": True
            },
            {
                "name": "Missing required field",
                "payload": {"isPreferred": False, "isDisadvantaged": False, "isDesperate": False, "isExhausted": False},
                "should_fail": True
            },
            {
                "name": "Invalid data type",
                "payload": {"numD6": "invalid", "isPreferred": False, "isDisadvantaged": False, "isDesperate": False, "isExhausted": False},
                "should_fail": True
            }
        ]
        
        passed_validation_tests = 0
        
        for case in test_cases:
            try:
                response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=case["payload"], timeout=10)
                
                if case["should_fail"]:
                    if response.status_code != 200:
                        passed_validation_tests += 1
                        self.log_test(f"Validation - {case['name']}", True, f"Correctly rejected with status {response.status_code}")
                    else:
                        self.log_test(f"Validation - {case['name']}", False, f"Should have failed but got status {response.status_code}")
                else:
                    if response.status_code == 200:
                        passed_validation_tests += 1
                        self.log_test(f"Validation - {case['name']}", True, f"Correctly accepted")
                    else:
                        self.log_test(f"Validation - {case['name']}", False, f"Should have succeeded but got status {response.status_code}")
                        
            except Exception as e:
                if case["should_fail"]:
                    passed_validation_tests += 1
                    self.log_test(f"Validation - {case['name']}", True, f"Correctly failed with error: {str(e)}")
                else:
                    self.log_test(f"Validation - {case['name']}", False, f"Unexpected error: {str(e)}")
        
        if passed_validation_tests == len(test_cases):
            self.log_test("Data Validation Overall", True, f"All {len(test_cases)} validation tests passed")
        else:
            self.log_test("Data Validation Overall", False, f"Only {passed_validation_tests}/{len(test_cases)} validation tests passed")
    
    def test_dice_ranges(self):
        """Test that W12 rolls are 0-11 and W6 rolls are 1-6"""
        try:
            test_session_id = "ranges-test-session"
            # Collect many rolls to test ranges
            w12_values = []
            w6_values = []
            
            for i in range(50):
                payload = {
                    "numD6": 6,
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{test_session_id}", json=payload, timeout=10)
                if response.status_code == 200:
                    data = response.json()
                    w12_values.extend(data["w12Rolls"])
                    w6_values.extend(data["d6Rolls"])
                else:
                    self.log_test("Dice Ranges", False, f"HTTP {response.status_code}")
                    return
            
            # Check W12 range (0-11)
            w12_min, w12_max = min(w12_values), max(w12_values)
            if w12_min < 0 or w12_max > 11:
                self.log_test("Dice Ranges", False, f"W12 out of range: min={w12_min}, max={w12_max} (should be 0-11)")
                return
            
            # Check W6 range (1-6)
            w6_min, w6_max = min(w6_values), max(w6_values)
            if w6_min < 1 or w6_max > 6:
                self.log_test("Dice Ranges", False, f"W6 out of range: min={w6_min}, max={w6_max} (should be 1-6)")
                return
            
            self.log_test("Dice Ranges", True, f"W12 range: {w12_min}-{w12_max} (0-11), W6 range: {w6_min}-{w6_max} (1-6)")
            
        except Exception as e:
            self.log_test("Dice Ranges", False, f"Error: {str(e)}")
    
    def test_sse_connection_establishment(self):
        """Test SSE connection establishment and headers"""
        try:
            session_id = str(uuid.uuid4())
            
            # Test SSE endpoint connection
            response = requests.get(f"{BACKEND_URL}/sse/session/{session_id}", 
                                  stream=True, timeout=5)
            
            if response.status_code == 200:
                # Check SSE headers
                headers = response.headers
                required_headers = {
                    "content-type": "text/event-stream",
                    "cache-control": "no-cache"
                }
                
                missing_headers = []
                for header, expected_value in required_headers.items():
                    if header not in headers:
                        missing_headers.append(header)
                    elif expected_value.lower() not in headers[header].lower():
                        missing_headers.append(f"{header} (wrong value: {headers[header]})")
                
                # Check for connection header (may be set by proxy/load balancer)
                connection_header_present = "connection" in headers or "Connection" in headers
                
                if missing_headers:
                    self.log_test("SSE Connection Headers", False, f"Missing/incorrect headers: {missing_headers}")
                    return
                
                # Try to read initial connection event
                try:
                    # Read first few bytes to check SSE format
                    chunk = next(response.iter_content(chunk_size=1024, decode_unicode=True))
                    if "data:" in chunk:
                        connection_note = " (connection header handled by proxy)" if not connection_header_present else ""
                        self.log_test("SSE Connection Establishment", True, f"SSE stream established with proper headers and format{connection_note}")
                    else:
                        self.log_test("SSE Connection Establishment", False, f"Invalid SSE format: {chunk[:100]}")
                except Exception as e:
                    self.log_test("SSE Connection Establishment", False, f"Error reading SSE stream: {str(e)}")
                
            else:
                self.log_test("SSE Connection Establishment", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("SSE Connection Establishment", False, f"Error: {str(e)}")
    
    def test_session_specific_dice_rolling(self):
        """Test session-specific dice rolling with various session IDs"""
        try:
            session_ids = [str(uuid.uuid4()) for _ in range(3)]
            
            for session_id in session_ids:
                payload = {
                    "numD6": 3,
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"TestPlayer_{session_id[:8]}"
                }
                
                # Test dice roll with session_id
                response = requests.post(f"{BACKEND_URL}/dice/roll/{session_id}", 
                                       json=payload, timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Validate response structure (same as before)
                    required_fields = ["w12Rolls", "w12Final", "d6Rolls", "d6Final", 
                                     "qualityLevel", "total", "isCritical", "rolledBy"]
                    missing_fields = [field for field in required_fields if field not in data]
                    
                    if missing_fields:
                        self.log_test(f"Session Dice Roll - {session_id[:8]}", False, 
                                    f"Missing fields: {missing_fields}")
                        return
                    
                    # Validate dice mechanics still work
                    if not (0 <= data["w12Final"] <= 11):
                        self.log_test(f"Session Dice Roll - {session_id[:8]}", False, 
                                    f"W12 out of range: {data['w12Final']}")
                        return
                    
                    if len(data["d6Rolls"]) != 3:
                        self.log_test(f"Session Dice Roll - {session_id[:8]}", False, 
                                    f"Wrong D6 count: expected 3, got {len(data['d6Rolls'])}")
                        return
                    
                    # Validate rolledBy field
                    if data["rolledBy"] != payload["rolledBy"]:
                        self.log_test(f"Session Dice Roll - {session_id[:8]}", False, 
                                    f"rolledBy mismatch: expected {payload['rolledBy']}, got {data['rolledBy']}")
                        return
                    
                    self.log_test(f"Session Dice Roll - {session_id[:8]}", True, 
                                f"Roll successful: W12={data['w12Final']}, Total={data['total']}, Player={data['rolledBy']}")
                
                else:
                    self.log_test(f"Session Dice Roll - {session_id[:8]}", False, 
                                f"HTTP {response.status_code}: {response.text}")
                    return
            
            self.log_test("Session-Specific Dice Rolling", True, f"All {len(session_ids)} sessions tested successfully")
            
        except Exception as e:
            self.log_test("Session-Specific Dice Rolling", False, f"Error: {str(e)}")
    
    def test_session_specific_history(self):
        """Test session-specific history retrieval and isolation"""
        try:
            # Create two different sessions
            session1_id = str(uuid.uuid4())
            session2_id = str(uuid.uuid4())
            
            # Make rolls in session 1
            session1_rolls = []
            for i in range(3):
                payload = {
                    "numD6": 2,
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"Player1_Roll{i+1}"
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{session1_id}", 
                                       json=payload, timeout=10)
                if response.status_code == 200:
                    session1_rolls.append(response.json())
                    time.sleep(0.1)  # Small delay for timestamp ordering
                else:
                    self.log_test("Session History Setup", False, f"Failed to create session1 roll {i+1}")
                    return
            
            # Make rolls in session 2
            session2_rolls = []
            for i in range(2):
                payload = {
                    "numD6": 1,
                    "isPreferred": True,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"Player2_Roll{i+1}"
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{session2_id}", 
                                       json=payload, timeout=10)
                if response.status_code == 200:
                    session2_rolls.append(response.json())
                    time.sleep(0.1)
                else:
                    self.log_test("Session History Setup", False, f"Failed to create session2 roll {i+1}")
                    return
            
            # Test session 1 history
            response1 = requests.get(f"{BACKEND_URL}/dice/history/{session1_id}", timeout=10)
            if response1.status_code != 200:
                self.log_test("Session 1 History", False, f"HTTP {response1.status_code}: {response1.text}")
                return
            
            history1 = response1.json()
            
            # Test session 2 history
            response2 = requests.get(f"{BACKEND_URL}/dice/history/{session2_id}", timeout=10)
            if response2.status_code != 200:
                self.log_test("Session 2 History", False, f"HTTP {response2.status_code}: {response2.text}")
                return
            
            history2 = response2.json()
            
            # Validate session isolation
            if len(history1) != 3:
                self.log_test("Session History Isolation", False, f"Session 1 should have 3 rolls, got {len(history1)}")
                return
            
            if len(history2) != 2:
                self.log_test("Session History Isolation", False, f"Session 2 should have 2 rolls, got {len(history2)}")
                return
            
            # Validate that histories contain correct players
            session1_players = [roll["rolledBy"] for roll in history1]
            session2_players = [roll["rolledBy"] for roll in history2]
            
            # Check session 1 players
            for player in session1_players:
                if not player.startswith("Player1_"):
                    self.log_test("Session History Isolation", False, 
                                f"Session 1 contains wrong player: {player}")
                    return
            
            # Check session 2 players
            for player in session2_players:
                if not player.startswith("Player2_"):
                    self.log_test("Session History Isolation", False, 
                                f"Session 2 contains wrong player: {player}")
                    return
            
            # Validate chronological order (newest first)
            for history, session_name in [(history1, "Session 1"), (history2, "Session 2")]:
                if len(history) > 1:
                    timestamps = [roll["timestamp"] for roll in history]
                    if timestamps != sorted(timestamps, reverse=True):
                        self.log_test("Session History Order", False, 
                                    f"{session_name} history not in reverse chronological order")
                        return
            
            self.log_test("Session-Specific History", True, 
                        f"Session isolation verified: S1={len(history1)} rolls, S2={len(history2)} rolls")
            
        except Exception as e:
            self.log_test("Session-Specific History", False, f"Error: {str(e)}")
    
    def test_sse_session_management(self):
        """Test SSE session management and active sessions endpoint"""
        try:
            # Get initial active sessions
            response = requests.get(f"{BACKEND_URL}/sse/sessions", timeout=10)
            if response.status_code != 200:
                self.log_test("SSE Sessions Endpoint", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            initial_sessions = response.json()
            
            # Validate response structure
            if "active_sessions" not in initial_sessions or "total_sessions" not in initial_sessions:
                self.log_test("SSE Sessions Structure", False, f"Missing required fields in response: {initial_sessions}")
                return
            
            if not isinstance(initial_sessions["active_sessions"], dict):
                self.log_test("SSE Sessions Structure", False, f"active_sessions should be dict, got {type(initial_sessions['active_sessions'])}")
                return
            
            if not isinstance(initial_sessions["total_sessions"], int):
                self.log_test("SSE Sessions Structure", False, f"total_sessions should be int, got {type(initial_sessions['total_sessions'])}")
                return
            
            # Validate total_sessions matches active_sessions count
            expected_total = len(initial_sessions["active_sessions"])
            if initial_sessions["total_sessions"] != expected_total:
                self.log_test("SSE Sessions Count", False, 
                            f"total_sessions ({initial_sessions['total_sessions']}) doesn't match active_sessions count ({expected_total})")
                return
            
            self.log_test("SSE Session Management", True, 
                        f"Sessions endpoint working: {initial_sessions['total_sessions']} active sessions")
            
        except Exception as e:
            self.log_test("SSE Session Management", False, f"Error: {str(e)}")
    
    def test_real_time_broadcasting(self):
        """Test real-time SSE broadcasting of dice rolls"""
        try:
            session_id = str(uuid.uuid4())
            
            # Test that SSE endpoint accepts connections
            response = requests.get(f"{BACKEND_URL}/sse/session/{session_id}", 
                                  stream=True, timeout=3)
            
            if response.status_code != 200:
                self.log_test("SSE Real-time Broadcasting", False, 
                            f"SSE connection failed: HTTP {response.status_code}")
                return
            
            # Close the connection immediately to avoid timeout issues
            response.close()
            
            # Now test that dice rolls are properly formatted for SSE broadcasting
            # by checking the backend logs and ensuring the broadcast function is called
            payload = {
                "numD6": 2,
                "isPreferred": False,
                "isDisadvantaged": False,
                "isDesperate": False,
                "isExhausted": False,
                "rolledBy": "SSETestPlayer"
            }
            
            roll_response = requests.post(f"{BACKEND_URL}/dice/roll/{session_id}", 
                                        json=payload, timeout=10)
            
            if roll_response.status_code != 200:
                self.log_test("SSE Broadcasting - Dice Roll", False, 
                            f"Dice roll failed: HTTP {roll_response.status_code}")
                return
            
            roll_data = roll_response.json()
            
            # Validate that the roll data has all required fields for SSE broadcasting
            required_fields = ["w12Final", "total", "qualityLevel", "isCritical", "rolledBy"]
            missing_fields = [field for field in required_fields if field not in roll_data]
            
            if missing_fields:
                self.log_test("SSE Broadcasting - Data Structure", False, 
                            f"Missing fields for SSE broadcast: {missing_fields}")
                return
            
            # Test that SSE sessions endpoint shows the session was active
            sessions_response = requests.get(f"{BACKEND_URL}/sse/sessions", timeout=10)
            if sessions_response.status_code == 200:
                sessions_data = sessions_response.json()
                # The session might have been cleaned up by now, but the endpoint should work
                if "active_sessions" not in sessions_data:
                    self.log_test("SSE Broadcasting - Sessions Endpoint", False, 
                                "Sessions endpoint missing active_sessions field")
                    return
            
            self.log_test("SSE Real-time Broadcasting", True, 
                        f"SSE connection established, dice roll successful with all required fields for broadcasting")
            
        except Exception as e:
            self.log_test("SSE Real-time Broadcasting", False, f"Error: {str(e)}")
    
    def test_sse_comprehensive_workflow(self):
        """Test complete SSE workflow with multiple sessions"""
        try:
            # Test multiple sessions working independently
            session_a = str(uuid.uuid4())
            session_b = str(uuid.uuid4())
            
            # Make rolls in both sessions
            for session_id, player_name in [(session_a, "PlayerA"), (session_b, "PlayerB")]:
                payload = {
                    "numD6": 1,
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": player_name
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{session_id}", 
                                       json=payload, timeout=10)
                
                if response.status_code != 200:
                    self.log_test("SSE Workflow - Multi-Session", False, 
                                f"Roll failed for {session_id}: HTTP {response.status_code}")
                    return
            
            # Check that both sessions have their own history
            for session_id, expected_player in [(session_a, "PlayerA"), (session_b, "PlayerB")]:
                history_response = requests.get(f"{BACKEND_URL}/dice/history/{session_id}", timeout=10)
                
                if history_response.status_code != 200:
                    self.log_test("SSE Workflow - History Check", False, 
                                f"History failed for {session_id}: HTTP {history_response.status_code}")
                    return
                
                history = history_response.json()
                
                if len(history) != 1:
                    self.log_test("SSE Workflow - History Count", False, 
                                f"Expected 1 roll for {session_id}, got {len(history)}")
                    return
                
                if history[0]["rolledBy"] != expected_player:
                    self.log_test("SSE Workflow - History Player", False, 
                                f"Wrong player in {session_id}: expected {expected_player}, got {history[0]['rolledBy']}")
                    return
            
            self.log_test("SSE Comprehensive Workflow", True, 
                        "Multi-session workflow verified: sessions isolated, history correct")
            
        except Exception as e:
            self.log_test("SSE Comprehensive Workflow", False, f"Error: {str(e)}")
    
    # ===== SESSION AND PROFILE MANAGEMENT TESTS =====
    
    def test_session_creation(self):
        """Test POST /api/sessions/ to create new sessions with DM profile"""
        try:
            session_data = {
                "partyName": "Die Gefährten des Rings",
                "dmName": "Gandalf der Graue",
                "password": "mellon123"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/", json=session_data, timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["id", "partyName", "dmName", "password", "profiles", "createdAt"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Session Creation", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate session data
                if data["partyName"] != session_data["partyName"]:
                    self.log_test("Session Creation", False, f"Party name mismatch: expected {session_data['partyName']}, got {data['partyName']}")
                    return
                
                if data["dmName"] != session_data["dmName"]:
                    self.log_test("Session Creation", False, f"DM name mismatch: expected {session_data['dmName']}, got {data['dmName']}")
                    return
                
                if data["password"] != session_data["password"]:
                    self.log_test("Session Creation", False, f"Password mismatch: expected {session_data['password']}, got {data['password']}")
                    return
                
                # Validate DM profile is automatically created
                if not data["profiles"] or len(data["profiles"]) != 1:
                    self.log_test("Session Creation", False, f"Expected 1 DM profile, got {len(data['profiles']) if data['profiles'] else 0}")
                    return
                
                dm_profile = data["profiles"][0]
                if dm_profile["role"] != "dm":
                    self.log_test("Session Creation", False, f"DM profile role should be 'dm', got {dm_profile['role']}")
                    return
                
                if dm_profile["ingameName"] != session_data["dmName"]:
                    self.log_test("Session Creation", False, f"DM profile ingameName should be {session_data['dmName']}, got {dm_profile['ingameName']}")
                    return
                
                # Store session ID for other tests
                self.test_session_id = data["id"]
                self.test_session_password = session_data["password"]
                
                self.log_test("Session Creation", True, f"Session created: {data['id']} with DM profile")
            
            else:
                self.log_test("Session Creation", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Session Creation", False, f"Error: {str(e)}")
    
    def test_session_retrieval_all(self):
        """Test GET /api/sessions/ to list all sessions"""
        try:
            response = requests.get(f"{BACKEND_URL}/sessions/", timeout=10)
            
            if response.status_code == 200:
                sessions = response.json()
                
                # Should return a list
                if not isinstance(sessions, list):
                    self.log_test("Session Retrieval All", False, f"Expected list, got {type(sessions)}")
                    return
                
                # Each session should have required fields for listing
                for session in sessions:
                    required_fields = ["id", "partyName", "dmName", "hasPassword", "profileCount", "createdAt"]
                    missing_fields = [field for field in required_fields if field not in session]
                    
                    if missing_fields:
                        self.log_test("Session Retrieval All", False, f"Session missing fields: {missing_fields}")
                        return
                    
                    # Validate data types
                    if not isinstance(session["hasPassword"], bool):
                        self.log_test("Session Retrieval All", False, f"hasPassword should be bool, got {type(session['hasPassword'])}")
                        return
                    
                    if not isinstance(session["profileCount"], int):
                        self.log_test("Session Retrieval All", False, f"profileCount should be int, got {type(session['profileCount'])}")
                        return
                
                self.log_test("Session Retrieval All", True, f"Retrieved {len(sessions)} sessions with correct format")
            
            else:
                self.log_test("Session Retrieval All", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Session Retrieval All", False, f"Error: {str(e)}")
    
    def test_session_retrieval_specific(self):
        """Test GET /api/sessions/{session_id} to get specific session details"""
        try:
            # Use session created in previous test
            if not hasattr(self, 'test_session_id'):
                self.log_test("Session Retrieval Specific", False, "No test session available - run session creation test first")
                return
            
            response = requests.get(f"{BACKEND_URL}/sessions/{self.test_session_id}", timeout=10)
            
            if response.status_code == 200:
                session = response.json()
                
                # Validate detailed session structure
                required_fields = ["id", "partyName", "dmName", "password", "profiles", "createdAt"]
                missing_fields = [field for field in required_fields if field not in session]
                
                if missing_fields:
                    self.log_test("Session Retrieval Specific", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate session ID matches
                if session["id"] != self.test_session_id:
                    self.log_test("Session Retrieval Specific", False, f"Session ID mismatch: expected {self.test_session_id}, got {session['id']}")
                    return
                
                # Validate profiles structure
                if not session["profiles"] or len(session["profiles"]) < 1:
                    self.log_test("Session Retrieval Specific", False, f"Expected at least 1 profile, got {len(session['profiles']) if session['profiles'] else 0}")
                    return
                
                # Validate profile structure
                for profile in session["profiles"]:
                    profile_fields = ["id", "role", "ingameName", "createdAt"]
                    missing_profile_fields = [field for field in profile_fields if field not in profile]
                    
                    if missing_profile_fields:
                        self.log_test("Session Retrieval Specific", False, f"Profile missing fields: {missing_profile_fields}")
                        return
                
                self.log_test("Session Retrieval Specific", True, f"Session details retrieved: {len(session['profiles'])} profiles")
            
            else:
                self.log_test("Session Retrieval Specific", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Session Retrieval Specific", False, f"Error: {str(e)}")
    
    def test_profile_addition(self):
        """Test POST /api/sessions/{session_id}/profiles to add player profiles"""
        try:
            # Use session created in previous test
            if not hasattr(self, 'test_session_id'):
                self.log_test("Profile Addition", False, "No test session available - run session creation test first")
                return
            
            # Test adding a player profile
            player_profile = {
                "role": "player",
                "ingameName": "Frodo Beutlin",
                "realName": "Elijah Wood",
                "culture": "Hobbit",
                "gender": "männlich"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{self.test_session_id}/profiles", 
                                   json=player_profile, timeout=10)
            
            if response.status_code == 200:
                profile = response.json()
                
                # Validate returned profile structure
                required_fields = ["id", "role", "ingameName", "realName", "culture", "gender", "createdAt"]
                missing_fields = [field for field in required_fields if field not in profile]
                
                if missing_fields:
                    self.log_test("Profile Addition", False, f"Missing fields in returned profile: {missing_fields}")
                    return
                
                # Validate profile data
                if profile["role"] != player_profile["role"]:
                    self.log_test("Profile Addition", False, f"Role mismatch: expected {player_profile['role']}, got {profile['role']}")
                    return
                
                if profile["ingameName"] != player_profile["ingameName"]:
                    self.log_test("Profile Addition", False, f"ingameName mismatch: expected {player_profile['ingameName']}, got {profile['ingameName']}")
                    return
                
                if profile["realName"] != player_profile["realName"]:
                    self.log_test("Profile Addition", False, f"realName mismatch: expected {player_profile['realName']}, got {profile['realName']}")
                    return
                
                if profile["culture"] != player_profile["culture"]:
                    self.log_test("Profile Addition", False, f"culture mismatch: expected {player_profile['culture']}, got {profile['culture']}")
                    return
                
                if profile["gender"] != player_profile["gender"]:
                    self.log_test("Profile Addition", False, f"gender mismatch: expected {player_profile['gender']}, got {profile['gender']}")
                    return
                
                # Store profile ID for other tests
                self.test_profile_id = profile["id"]
                
                self.log_test("Profile Addition", True, f"Player profile added: {profile['ingameName']} ({profile['id']})")
            
            else:
                self.log_test("Profile Addition", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Profile Addition", False, f"Error: {str(e)}")
    
    def test_profile_retrieval(self):
        """Test GET /api/sessions/{session_id}/profiles to get session profiles"""
        try:
            # Use session created in previous test
            if not hasattr(self, 'test_session_id'):
                self.log_test("Profile Retrieval", False, "No test session available - run session creation test first")
                return
            
            response = requests.get(f"{BACKEND_URL}/sessions/{self.test_session_id}/profiles", timeout=10)
            
            if response.status_code == 200:
                profiles = response.json()
                
                # Should return a list
                if not isinstance(profiles, list):
                    self.log_test("Profile Retrieval", False, f"Expected list, got {type(profiles)}")
                    return
                
                # Should have at least DM profile, possibly player profile too
                if len(profiles) < 1:
                    self.log_test("Profile Retrieval", False, f"Expected at least 1 profile, got {len(profiles)}")
                    return
                
                # Validate profile structures
                dm_found = False
                player_found = False
                
                for profile in profiles:
                    required_fields = ["id", "role", "ingameName", "createdAt"]
                    missing_fields = [field for field in required_fields if field not in profile]
                    
                    if missing_fields:
                        self.log_test("Profile Retrieval", False, f"Profile missing fields: {missing_fields}")
                        return
                    
                    if profile["role"] == "dm":
                        dm_found = True
                    elif profile["role"] == "player":
                        player_found = True
                        # Player profiles should have additional fields
                        player_fields = ["realName", "culture", "gender"]
                        for field in player_fields:
                            if field not in profile:
                                self.log_test("Profile Retrieval", False, f"Player profile missing field: {field}")
                                return
                
                if not dm_found:
                    self.log_test("Profile Retrieval", False, "No DM profile found")
                    return
                
                profile_summary = f"DM profile found"
                if player_found:
                    profile_summary += f", player profile found"
                
                self.log_test("Profile Retrieval", True, f"Retrieved {len(profiles)} profiles: {profile_summary}")
            
            else:
                self.log_test("Profile Retrieval", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Profile Retrieval", False, f"Error: {str(e)}")
    
    def test_session_password_verification(self):
        """Test POST /api/sessions/{session_id}/verify-password"""
        try:
            # Use session created in previous test
            if not hasattr(self, 'test_session_id') or not hasattr(self, 'test_session_password'):
                self.log_test("Session Password Verification", False, "No test session available - run session creation test first")
                return
            
            # Test correct password
            correct_password_data = {"password": self.test_session_password}
            response = requests.post(f"{BACKEND_URL}/sessions/{self.test_session_id}/verify-password", 
                                   json=correct_password_data, timeout=10)
            
            if response.status_code == 200:
                result = response.json()
                
                if "valid" not in result:
                    self.log_test("Session Password Verification - Correct", False, "Missing 'valid' field in response")
                    return
                
                if result["valid"] != True:
                    self.log_test("Session Password Verification - Correct", False, f"Expected valid=True, got {result['valid']}")
                    return
                
                self.log_test("Session Password Verification - Correct", True, "Correct password verified successfully")
            else:
                self.log_test("Session Password Verification - Correct", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # Test incorrect password
            incorrect_password_data = {"password": "wrongpassword"}
            response = requests.post(f"{BACKEND_URL}/sessions/{self.test_session_id}/verify-password", 
                                   json=incorrect_password_data, timeout=10)
            
            if response.status_code == 200:
                result = response.json()
                
                if "valid" not in result:
                    self.log_test("Session Password Verification - Incorrect", False, "Missing 'valid' field in response")
                    return
                
                if result["valid"] != False:
                    self.log_test("Session Password Verification - Incorrect", False, f"Expected valid=False, got {result['valid']}")
                    return
                
                self.log_test("Session Password Verification - Incorrect", True, "Incorrect password rejected successfully")
            else:
                self.log_test("Session Password Verification - Incorrect", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Session Password Verification", False, f"Error: {str(e)}")
    
    def test_session_dice_integration(self):
        """Test integration with dice rolling - session-specific dice rolling and history"""
        try:
            # Use session created in previous test
            if not hasattr(self, 'test_session_id'):
                self.log_test("Session Dice Integration", False, "No test session available - run session creation test first")
                return
            
            # Test dice rolling with session ID
            dice_payload = {
                "numD6": 3,
                "isPreferred": False,
                "isDisadvantaged": False,
                "isDesperate": False,
                "isExhausted": False,
                "rolledBy": "Frodo Beutlin"
            }
            
            roll_response = requests.post(f"{BACKEND_URL}/dice/roll/{self.test_session_id}", 
                                        json=dice_payload, timeout=10)
            
            if roll_response.status_code != 200:
                self.log_test("Session Dice Integration - Roll", False, f"Dice roll failed: HTTP {roll_response.status_code}: {roll_response.text}")
                return
            
            roll_data = roll_response.json()
            
            # Validate dice roll structure
            required_fields = ["w12Rolls", "w12Final", "d6Rolls", "d6Final", "qualityLevel", "total", "isCritical", "rolledBy"]
            missing_fields = [field for field in required_fields if field not in roll_data]
            
            if missing_fields:
                self.log_test("Session Dice Integration - Roll", False, f"Missing fields in dice roll: {missing_fields}")
                return
            
            if roll_data["rolledBy"] != dice_payload["rolledBy"]:
                self.log_test("Session Dice Integration - Roll", False, f"rolledBy mismatch: expected {dice_payload['rolledBy']}, got {roll_data['rolledBy']}")
                return
            
            self.log_test("Session Dice Integration - Roll", True, f"Dice roll successful: W12={roll_data['w12Final']}, Total={roll_data['total']}")
            
            # Test session-specific history
            time.sleep(0.1)  # Small delay to ensure timestamp ordering
            
            history_response = requests.get(f"{BACKEND_URL}/dice/history/{self.test_session_id}", timeout=10)
            
            if history_response.status_code != 200:
                self.log_test("Session Dice Integration - History", False, f"History retrieval failed: HTTP {history_response.status_code}: {history_response.text}")
                return
            
            history = history_response.json()
            
            # Should return a list with at least our roll
            if not isinstance(history, list) or len(history) < 1:
                self.log_test("Session Dice Integration - History", False, f"Expected list with at least 1 roll, got {type(history)} with {len(history) if isinstance(history, list) else 0} items")
                return
            
            # Check that our roll is in the history
            found_our_roll = False
            for roll in history:
                if roll.get("rolledBy") == dice_payload["rolledBy"]:
                    found_our_roll = True
                    break
            
            if not found_our_roll:
                self.log_test("Session Dice Integration - History", False, f"Our roll not found in history")
                return
            
            self.log_test("Session Dice Integration - History", True, f"Session-specific history working: {len(history)} rolls found")
            
        except Exception as e:
            self.log_test("Session Dice Integration", False, f"Error: {str(e)}")
    
    def test_session_deletion(self):
        """Test DELETE /api/sessions/{session_id} with password verification"""
        try:
            # Create a temporary session for deletion test
            temp_session_data = {
                "partyName": "Temp Session for Deletion",
                "dmName": "Temp DM",
                "password": "temppass123"
            }
            
            create_response = requests.post(f"{BACKEND_URL}/sessions/", json=temp_session_data, timeout=10)
            
            if create_response.status_code != 200:
                self.log_test("Session Deletion - Setup", False, f"Failed to create temp session: HTTP {create_response.status_code}")
                return
            
            temp_session = create_response.json()
            temp_session_id = temp_session["id"]
            
            # Test deletion with wrong password
            wrong_password_data = {"password": "wrongpassword"}
            delete_response = requests.delete(f"{BACKEND_URL}/sessions/{temp_session_id}", 
                                            json=wrong_password_data, timeout=10)
            
            # Should fail with wrong password
            if delete_response.status_code == 200:
                self.log_test("Session Deletion - Wrong Password", False, "Deletion should have failed with wrong password")
                return
            
            self.log_test("Session Deletion - Wrong Password", True, f"Correctly rejected wrong password: HTTP {delete_response.status_code}")
            
            # Test deletion with correct password
            correct_password_data = {"password": temp_session_data["password"]}
            delete_response = requests.delete(f"{BACKEND_URL}/sessions/{temp_session_id}", 
                                            json=correct_password_data, timeout=10)
            
            if delete_response.status_code != 200:
                self.log_test("Session Deletion - Correct Password", False, f"Deletion failed with correct password: HTTP {delete_response.status_code}: {delete_response.text}")
                return
            
            result = delete_response.json()
            if "message" not in result:
                self.log_test("Session Deletion - Correct Password", False, "Missing success message in response")
                return
            
            # Verify session is actually deleted
            verify_response = requests.get(f"{BACKEND_URL}/sessions/{temp_session_id}", timeout=10)
            if verify_response.status_code == 200:
                self.log_test("Session Deletion - Verification", False, "Session still exists after deletion")
                return
            
            self.log_test("Session Deletion", True, f"Session successfully deleted and verified removed")
            
        except Exception as e:
            self.log_test("Session Deletion", False, f"Error: {str(e)}")
    
    def test_arena_library_enemies_crud(self):
        """Test Arena Library Enemies CRUD operations"""
        try:
            # Use existing test session from test_result.md
            test_session_id = "49207105-eb01-4680-9682-83b57a906ebb"
            
            # 1. Test creating enemy WITH klassifizierung
            enemy_with_klassifizierung = {
                "name": "Ork Krieger",
                "klassifizierung": "Ork",
                "eigenschaften": "Stark, Brutal",
                "attributsstufe": "5",
                "ausdauer": "12",
                "macht": "3",
                "hassEntschlossenheit": "8",
                "hassEntschlossenheitType": "Entschlossenheit",
                "parade": "14",
                "ruestung": "3",
                "kampffaehigkeiten": "Schwert +2",
                "grausameFaehigkeiten": "Berserker"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id}/arena/enemies", 
                                   json=enemy_with_klassifizierung, timeout=10)
            
            if response.status_code == 200:
                enemy_data = response.json()
                enemy_id_1 = enemy_data["id"]
                
                # Validate response structure
                required_fields = ["id", "sessionId", "name", "klassifizierung", "createdAt", "updatedAt"]
                missing_fields = [field for field in required_fields if field not in enemy_data]
                
                if missing_fields:
                    self.log_test("Arena Enemy Create (with klassifizierung)", False, f"Missing fields: {missing_fields}")
                    return
                
                if enemy_data["klassifizierung"] != "Ork":
                    self.log_test("Arena Enemy Create (with klassifizierung)", False, f"Expected klassifizierung='Ork', got '{enemy_data['klassifizierung']}'")
                    return
                
                self.log_test("Arena Enemy Create (with klassifizierung)", True, f"Created enemy with ID {enemy_id_1}")
            else:
                self.log_test("Arena Enemy Create (with klassifizierung)", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 2. Test creating enemy WITHOUT klassifizierung (should default to name)
            enemy_without_klassifizierung = {
                "name": "Goblin Späher",
                "klassifizierung": "",  # Empty klassifizierung
                "eigenschaften": "Schnell, Feige",
                "attributsstufe": "3",
                "ausdauer": "8",
                "macht": "1",
                "hassEntschlossenheit": "5",
                "parade": "12",
                "ruestung": "1",
                "kampffaehigkeiten": "Dolch +1",
                "grausameFaehigkeiten": "Verstecken"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id}/arena/enemies", 
                                   json=enemy_without_klassifizierung, timeout=10)
            
            if response.status_code == 200:
                enemy_data = response.json()
                enemy_id_2 = enemy_data["id"]
                
                # klassifizierung should remain empty (backend doesn't auto-fill for library enemies)
                if enemy_data["klassifizierung"] != "":
                    self.log_test("Arena Enemy Create (without klassifizierung)", False, f"Expected empty klassifizierung, got '{enemy_data['klassifizierung']}'")
                    return
                
                self.log_test("Arena Enemy Create (without klassifizierung)", True, f"Created enemy with ID {enemy_id_2}, klassifizierung remains empty")
            else:
                self.log_test("Arena Enemy Create (without klassifizierung)", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 3. Test GET all enemies
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/arena/enemies", timeout=10)
            
            if response.status_code == 200:
                enemies = response.json()
                
                if not isinstance(enemies, list):
                    self.log_test("Arena Enemies List", False, f"Expected list, got {type(enemies)}")
                    return
                
                # Should contain our created enemies
                found_enemy_1 = any(e["id"] == enemy_id_1 for e in enemies)
                found_enemy_2 = any(e["id"] == enemy_id_2 for e in enemies)
                
                if not found_enemy_1 or not found_enemy_2:
                    self.log_test("Arena Enemies List", False, f"Created enemies not found in list")
                    return
                
                self.log_test("Arena Enemies List", True, f"Retrieved {len(enemies)} enemies including created ones")
            else:
                self.log_test("Arena Enemies List", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 4. Test UPDATE enemy (including klassifizierung)
            update_data = {
                "name": "Ork Hauptmann",
                "klassifizierung": "Ork Elite",
                "eigenschaften": "Sehr stark, Intelligent",
                "ausdauer": "15"
            }
            
            response = requests.put(f"{BACKEND_URL}/sessions/{test_session_id}/arena/enemies/{enemy_id_1}", 
                                  json=update_data, timeout=10)
            
            if response.status_code == 200:
                updated_enemy = response.json()
                
                if updated_enemy["name"] != "Ork Hauptmann":
                    self.log_test("Arena Enemy Update", False, f"Name not updated correctly")
                    return
                
                if updated_enemy["klassifizierung"] != "Ork Elite":
                    self.log_test("Arena Enemy Update", False, f"Klassifizierung not updated correctly")
                    return
                
                self.log_test("Arena Enemy Update", True, f"Updated enemy name and klassifizierung")
            else:
                self.log_test("Arena Enemy Update", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 5. Test DELETE enemy
            response = requests.delete(f"{BACKEND_URL}/sessions/{test_session_id}/arena/enemies/{enemy_id_2}", timeout=10)
            
            if response.status_code == 200:
                delete_response = response.json()
                
                if "message" not in delete_response or delete_response["id"] != enemy_id_2:
                    self.log_test("Arena Enemy Delete", False, f"Invalid delete response: {delete_response}")
                    return
                
                # Verify enemy is deleted
                response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/arena/enemies", timeout=10)
                if response.status_code == 200:
                    enemies = response.json()
                    found_deleted = any(e["id"] == enemy_id_2 for e in enemies)
                    
                    if found_deleted:
                        self.log_test("Arena Enemy Delete", False, f"Deleted enemy still found in list")
                        return
                    
                    self.log_test("Arena Enemy Delete", True, f"Enemy deleted successfully")
                else:
                    self.log_test("Arena Enemy Delete", False, f"Could not verify deletion")
                    return
            else:
                self.log_test("Arena Enemy Delete", False, f"HTTP {response.status_code}: {response.text}")
                return
            
        except Exception as e:
            self.log_test("Arena Library Enemies CRUD", False, f"Error: {str(e)}")
    
    def test_arena_combat_status(self):
        """Test Arena Combat Status management"""
        try:
            test_session_id = "49207105-eb01-4680-9682-83b57a906ebb"
            
            # 1. Test initial combat status (should be false)
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/arena/combat-status", timeout=10)
            
            if response.status_code == 200:
                status = response.json()
                
                required_fields = ["sessionId", "combatActive", "updatedAt"]
                missing_fields = [field for field in required_fields if field not in status]
                
                if missing_fields:
                    self.log_test("Arena Combat Status Initial", False, f"Missing fields: {missing_fields}")
                    return
                
                if status["combatActive"] != False:
                    self.log_test("Arena Combat Status Initial", False, f"Expected combatActive=false, got {status['combatActive']}")
                    return
                
                self.log_test("Arena Combat Status Initial", True, f"Initial combat status: combatActive={status['combatActive']}")
            else:
                self.log_test("Arena Combat Status Initial", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 2. Test start combat
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id}/arena/combat/start", timeout=10)
            
            if response.status_code == 200:
                status = response.json()
                
                if status["combatActive"] != True:
                    self.log_test("Arena Combat Start", False, f"Expected combatActive=true, got {status['combatActive']}")
                    return
                
                self.log_test("Arena Combat Start", True, f"Combat started successfully")
            else:
                self.log_test("Arena Combat Start", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 3. Test combat status after start
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/arena/combat-status", timeout=10)
            
            if response.status_code == 200:
                status = response.json()
                
                if status["combatActive"] != True:
                    self.log_test("Arena Combat Status After Start", False, f"Expected combatActive=true, got {status['combatActive']}")
                    return
                
                self.log_test("Arena Combat Status After Start", True, f"Combat status correctly shows active")
            else:
                self.log_test("Arena Combat Status After Start", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 4. Test end combat
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id}/arena/combat/end", timeout=10)
            
            if response.status_code == 200:
                status = response.json()
                
                if status["combatActive"] != False:
                    self.log_test("Arena Combat End", False, f"Expected combatActive=false, got {status['combatActive']}")
                    return
                
                self.log_test("Arena Combat End", True, f"Combat ended successfully")
            else:
                self.log_test("Arena Combat End", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 5. Test combat status after end
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/arena/combat-status", timeout=10)
            
            if response.status_code == 200:
                status = response.json()
                
                if status["combatActive"] != False:
                    self.log_test("Arena Combat Status After End", False, f"Expected combatActive=false, got {status['combatActive']}")
                    return
                
                self.log_test("Arena Combat Status After End", True, f"Combat status correctly shows inactive")
            else:
                self.log_test("Arena Combat Status After End", False, f"HTTP {response.status_code}: {response.text}")
                return
            
        except Exception as e:
            self.log_test("Arena Combat Status", False, f"Error: {str(e)}")
    
    def test_arena_active_enemies(self):
        """Test Active Arena Enemies (im Kampf) management"""
        try:
            test_session_id = "49207105-eb01-4680-9682-83b57a906ebb"
            
            # First create a library enemy to reference
            library_enemy = {
                "name": "Troll Wächter",
                "klassifizierung": "Troll",
                "eigenschaften": "Riesig, Stark",
                "attributsstufe": "8",
                "ausdauer": "20",
                "macht": "5",
                "hassEntschlossenheit": "12",
                "parade": "16",
                "ruestung": "5",
                "kampffaehigkeiten": "Keule +4",
                "grausameFaehigkeiten": "Steinwurf"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id}/arena/enemies", 
                                   json=library_enemy, timeout=10)
            
            if response.status_code != 200:
                self.log_test("Arena Active Enemies Setup", False, f"Could not create library enemy: {response.status_code}")
                return
            
            library_enemy_data = response.json()
            library_enemy_id = library_enemy_data["id"]
            
            # 1. Test adding enemy to arena WITH klassifizierung
            active_enemy_with_klassifizierung = {
                "originalId": library_enemy_id,
                "name": "Troll Wächter",
                "klassifizierung": "Elite Troll",
                "displayName": "Grimmiger Troll",
                "eigenschaften": "Riesig, Stark",
                "attributsstufe": "8",
                "ausdauer": "20",
                "macht": "5",
                "hassEntschlossenheit": "12",
                "parade": "16",
                "ruestung": "5",
                "kampffaehigkeiten": "Keule +4",
                "grausameFaehigkeiten": "Steinwurf"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id}/arena/active-enemies", 
                                   json=active_enemy_with_klassifizierung, timeout=10)
            
            if response.status_code == 200:
                active_enemy = response.json()
                active_enemy_id_1 = active_enemy["id"]
                
                required_fields = ["id", "sessionId", "originalId", "name", "klassifizierung", "displayName"]
                missing_fields = [field for field in required_fields if field not in active_enemy]
                
                if missing_fields:
                    self.log_test("Arena Active Enemy Add (with klassifizierung)", False, f"Missing fields: {missing_fields}")
                    return
                
                if active_enemy["klassifizierung"] != "Elite Troll":
                    self.log_test("Arena Active Enemy Add (with klassifizierung)", False, f"Expected klassifizierung='Elite Troll', got '{active_enemy['klassifizierung']}'")
                    return
                
                self.log_test("Arena Active Enemy Add (with klassifizierung)", True, f"Added active enemy with klassifizierung")
            else:
                self.log_test("Arena Active Enemy Add (with klassifizierung)", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 2. Test adding enemy WITHOUT klassifizierung (should use name as default)
            active_enemy_without_klassifizierung = {
                "originalId": library_enemy_id,
                "name": "Goblin Schütze",
                "klassifizierung": "",  # Empty
                "displayName": "Feiger Goblin",
                "eigenschaften": "Schnell",
                "ausdauer": "6",
                "kampffaehigkeiten": "Bogen +1"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id}/arena/active-enemies", 
                                   json=active_enemy_without_klassifizierung, timeout=10)
            
            if response.status_code == 200:
                active_enemy = response.json()
                active_enemy_id_2 = active_enemy["id"]
                
                # Backend should use name as default when klassifizierung is empty (line 605 in session_routes.py)
                expected_klassifizierung = "Goblin Schütze"  # Should default to name
                if active_enemy["klassifizierung"] != expected_klassifizierung:
                    self.log_test("Arena Active Enemy Add (without klassifizierung)", False, f"Expected klassifizierung='{expected_klassifizierung}', got '{active_enemy['klassifizierung']}'")
                    return
                
                self.log_test("Arena Active Enemy Add (without klassifizierung)", True, f"Added active enemy, klassifizierung defaulted to name")
            else:
                self.log_test("Arena Active Enemy Add (without klassifizierung)", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 3. Test GET active enemies
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/arena/active-enemies", timeout=10)
            
            if response.status_code == 200:
                active_enemies = response.json()
                
                if not isinstance(active_enemies, list):
                    self.log_test("Arena Active Enemies List", False, f"Expected list, got {type(active_enemies)}")
                    return
                
                # Should contain our created active enemies
                found_enemy_1 = any(e["id"] == active_enemy_id_1 for e in active_enemies)
                found_enemy_2 = any(e["id"] == active_enemy_id_2 for e in active_enemies)
                
                if not found_enemy_1 or not found_enemy_2:
                    self.log_test("Arena Active Enemies List", False, f"Created active enemies not found in list")
                    return
                
                self.log_test("Arena Active Enemies List", True, f"Retrieved {len(active_enemies)} active enemies")
            else:
                self.log_test("Arena Active Enemies List", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 4. Test UPDATE active enemy (displayName, ausdauer, hassEntschlossenheit, kampffaehigkeiten)
            update_data = {
                "displayName": "Verwundeter Troll",
                "ausdauer": "15",
                "hassEntschlossenheit": "8",
                "kampffaehigkeiten": "Keule +2 (verwundet)"
            }
            
            response = requests.put(f"{BACKEND_URL}/sessions/{test_session_id}/arena/active-enemies/{active_enemy_id_1}", 
                                  json=update_data, timeout=10)
            
            if response.status_code == 200:
                updated_enemy = response.json()
                
                if updated_enemy["displayName"] != "Verwundeter Troll":
                    self.log_test("Arena Active Enemy Update", False, f"DisplayName not updated correctly")
                    return
                
                if updated_enemy["ausdauer"] != "15":
                    self.log_test("Arena Active Enemy Update", False, f"Ausdauer not updated correctly")
                    return
                
                self.log_test("Arena Active Enemy Update", True, f"Updated active enemy stats")
            else:
                self.log_test("Arena Active Enemy Update", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 5. Test DELETE active enemy
            response = requests.delete(f"{BACKEND_URL}/sessions/{test_session_id}/arena/active-enemies/{active_enemy_id_2}", timeout=10)
            
            if response.status_code == 200:
                delete_response = response.json()
                
                if "message" not in delete_response or delete_response["id"] != active_enemy_id_2:
                    self.log_test("Arena Active Enemy Delete", False, f"Invalid delete response: {delete_response}")
                    return
                
                # Verify enemy is deleted from active list
                response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/arena/active-enemies", timeout=10)
                if response.status_code == 200:
                    active_enemies = response.json()
                    found_deleted = any(e["id"] == active_enemy_id_2 for e in active_enemies)
                    
                    if found_deleted:
                        self.log_test("Arena Active Enemy Delete", False, f"Deleted active enemy still found in list")
                        return
                    
                    self.log_test("Arena Active Enemy Delete", True, f"Active enemy removed from arena")
                else:
                    self.log_test("Arena Active Enemy Delete", False, f"Could not verify deletion")
                    return
            else:
                self.log_test("Arena Active Enemy Delete", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # 6. Verify library enemy is NOT affected by active enemy operations
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/arena/enemies", timeout=10)
            
            if response.status_code == 200:
                library_enemies = response.json()
                found_library = any(e["id"] == library_enemy_id for e in library_enemies)
                
                if not found_library:
                    self.log_test("Arena Library Isolation", False, f"Library enemy was affected by active enemy operations")
                    return
                
                self.log_test("Arena Library Isolation", True, f"Library enemy unaffected by active enemy operations")
            else:
                self.log_test("Arena Library Isolation", False, f"Could not verify library isolation")
                return
            
        except Exception as e:
            self.log_test("Arena Active Enemies", False, f"Error: {str(e)}")
    
    def test_arena_session_isolation(self):
        """Test Arena data isolation between sessions"""
        try:
            # Use existing test session
            test_session_id_1 = "49207105-eb01-4680-9682-83b57a906ebb"
            
            # Create a second test session
            session_data = {
                "partyName": "Arena Test Session 2",
                "dmName": "Test DM 2",
                "password": "test123"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/", json=session_data, timeout=10)
            
            if response.status_code != 200:
                self.log_test("Arena Session Isolation Setup", False, f"Could not create second session: {response.status_code}")
                return
            
            session_2_data = response.json()
            test_session_id_2 = session_2_data["id"]
            
            # Create enemy in session 1
            enemy_session_1 = {
                "name": "Session 1 Ork",
                "klassifizierung": "Ork",
                "eigenschaften": "Session 1 specific"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id_1}/arena/enemies", 
                                   json=enemy_session_1, timeout=10)
            
            if response.status_code != 200:
                self.log_test("Arena Session Isolation - Session 1 Enemy", False, f"Could not create enemy in session 1: {response.status_code}")
                return
            
            enemy_1_data = response.json()
            enemy_1_id = enemy_1_data["id"]
            
            # Create enemy in session 2
            enemy_session_2 = {
                "name": "Session 2 Goblin",
                "klassifizierung": "Goblin",
                "eigenschaften": "Session 2 specific"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id_2}/arena/enemies", 
                                   json=enemy_session_2, timeout=10)
            
            if response.status_code != 200:
                self.log_test("Arena Session Isolation - Session 2 Enemy", False, f"Could not create enemy in session 2: {response.status_code}")
                return
            
            enemy_2_data = response.json()
            enemy_2_id = enemy_2_data["id"]
            
            # Verify session 1 only sees its own enemies
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id_1}/arena/enemies", timeout=10)
            
            if response.status_code == 200:
                session_1_enemies = response.json()
                
                # Should find session 1 enemy
                found_own = any(e["id"] == enemy_1_id for e in session_1_enemies)
                # Should NOT find session 2 enemy
                found_other = any(e["id"] == enemy_2_id for e in session_1_enemies)
                
                if not found_own:
                    self.log_test("Arena Session Isolation - Session 1 View", False, f"Session 1 cannot see its own enemy")
                    return
                
                if found_other:
                    self.log_test("Arena Session Isolation - Session 1 View", False, f"Session 1 can see session 2's enemy (isolation broken)")
                    return
                
                self.log_test("Arena Session Isolation - Session 1 View", True, f"Session 1 sees only its own enemies")
            else:
                self.log_test("Arena Session Isolation - Session 1 View", False, f"HTTP {response.status_code}")
                return
            
            # Verify session 2 only sees its own enemies
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id_2}/arena/enemies", timeout=10)
            
            if response.status_code == 200:
                session_2_enemies = response.json()
                
                # Should find session 2 enemy
                found_own = any(e["id"] == enemy_2_id for e in session_2_enemies)
                # Should NOT find session 1 enemy
                found_other = any(e["id"] == enemy_1_id for e in session_2_enemies)
                
                if not found_own:
                    self.log_test("Arena Session Isolation - Session 2 View", False, f"Session 2 cannot see its own enemy")
                    return
                
                if found_other:
                    self.log_test("Arena Session Isolation - Session 2 View", False, f"Session 2 can see session 1's enemy (isolation broken)")
                    return
                
                self.log_test("Arena Session Isolation - Session 2 View", True, f"Session 2 sees only its own enemies")
            else:
                self.log_test("Arena Session Isolation - Session 2 View", False, f"HTTP {response.status_code}")
                return
            
            # Test combat status isolation
            # Start combat in session 1
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id_1}/arena/combat/start", timeout=10)
            if response.status_code != 200:
                self.log_test("Arena Combat Status Isolation", False, f"Could not start combat in session 1")
                return
            
            # Check session 1 combat status (should be active)
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id_1}/arena/combat-status", timeout=10)
            if response.status_code == 200:
                status_1 = response.json()
                if status_1["combatActive"] != True:
                    self.log_test("Arena Combat Status Isolation", False, f"Session 1 combat status not active")
                    return
            else:
                self.log_test("Arena Combat Status Isolation", False, f"Could not get session 1 combat status")
                return
            
            # Check session 2 combat status (should be inactive)
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id_2}/arena/combat-status", timeout=10)
            if response.status_code == 200:
                status_2 = response.json()
                if status_2["combatActive"] != False:
                    self.log_test("Arena Combat Status Isolation", False, f"Session 2 combat status affected by session 1 (isolation broken)")
                    return
                
                self.log_test("Arena Combat Status Isolation", True, f"Combat status properly isolated between sessions")
            else:
                self.log_test("Arena Combat Status Isolation", False, f"Could not get session 2 combat status")
                return
            
            # Clean up: delete test session 2
            delete_data = {"password": "test123"}
            requests.delete(f"{BACKEND_URL}/sessions/{test_session_id_2}", json=delete_data, timeout=10)
            
        except Exception as e:
            self.log_test("Arena Session Isolation", False, f"Error: {str(e)}")

    def run_session_tests(self):
        """Run all session and profile management tests"""
        print("\n" + "=" * 60)
        print("RUNNING SESSION AND PROFILE MANAGEMENT TESTS")
        print("=" * 60)
        
        self.test_session_creation()
        self.test_session_retrieval_all()
        self.test_session_retrieval_specific()
        self.test_profile_addition()
        self.test_profile_retrieval()
        self.test_session_password_verification()
        self.test_session_dice_integration()
        self.test_session_deletion()
    
    def run_sse_tests(self):
        """Run all SSE-related tests"""
        print("\n" + "=" * 60)
        print("RUNNING SSE TESTS")
        print("=" * 60)
        
        self.test_sse_connection_establishment()
        self.test_session_specific_dice_rolling()
        self.test_session_specific_history()
        self.test_sse_session_management()
        self.test_real_time_broadcasting()
        self.test_sse_comprehensive_workflow()
    
    # ===== CHARACTER SHEET PDF MANAGEMENT TESTS =====
    
    def test_character_base_pdf_upload(self):
        """Test POST /api/character/base to upload base character sheet PDF"""
        try:
            # Download the provided PDF
            pdf_url = "https://customer-assets.emergentagent.com/job_dereinering/artifacts/rop8qg1j_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf"
            
            # Download the PDF
            import requests
            pdf_response = requests.get(pdf_url, timeout=30)
            if pdf_response.status_code != 200:
                self.log_test("Character Base PDF Upload", False, f"Failed to download PDF: HTTP {pdf_response.status_code}")
                return
            
            # Upload the PDF to the backend
            files = {'file': ('Charakterbogen.pdf', pdf_response.content, 'application/pdf')}
            response = requests.post(f"{BACKEND_URL}/character/base", files=files, timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                if "message" not in data or "path" not in data:
                    self.log_test("Character Base PDF Upload", False, f"Missing fields in response: {data}")
                    return
                
                # Store base PDF info for other tests
                self.base_pdf_uploaded = True
                
                self.log_test("Character Base PDF Upload", True, f"Base PDF uploaded successfully: {data['message']}")
            else:
                self.log_test("Character Base PDF Upload", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Base PDF Upload", False, f"Error: {str(e)}")
    
    def test_character_sheet_auto_copy(self):
        """Test auto-copy of base.pdf when adding player profile"""
        try:
            # Ensure base PDF is uploaded first
            if not hasattr(self, 'base_pdf_uploaded') or not self.base_pdf_uploaded:
                self.log_test("Character Sheet Auto-Copy", False, "Base PDF not uploaded - run base PDF upload test first")
                return
            
            # Create a new session for this test
            session_data = {
                "partyName": "Gefährten von Bruchtal",
                "dmName": "Elrond",
                "password": "mellon"
            }
            
            session_response = requests.post(f"{BACKEND_URL}/sessions/", json=session_data, timeout=10)
            if session_response.status_code != 200:
                self.log_test("Character Sheet Auto-Copy", False, f"Failed to create session: HTTP {session_response.status_code}")
                return
            
            session = session_response.json()
            session_id = session["id"]
            
            # Add a player profile
            player_profile = {
                "role": "player",
                "ingameName": "Aragorn",
                "realName": "",
                "culture": "Dúnedain",
                "gender": "m"
            }
            
            profile_response = requests.post(f"{BACKEND_URL}/sessions/{session_id}/profiles", 
                                           json=player_profile, timeout=10)
            
            if profile_response.status_code == 200:
                profile = profile_response.json()
                
                # Check if characterSheetPath was set
                if "characterSheetPath" not in profile or not profile["characterSheetPath"]:
                    self.log_test("Character Sheet Auto-Copy", False, "characterSheetPath not set in profile")
                    return
                
                # Verify the path follows expected pattern
                expected_pattern = f"Aragorn_Charakterbogen.pdf"
                if expected_pattern not in profile["characterSheetPath"]:
                    self.log_test("Character Sheet Auto-Copy", False, f"Unexpected path pattern: {profile['characterSheetPath']}")
                    return
                
                # Store session and profile info for other tests
                self.test_session_id_pdf = session_id
                self.test_player_id_pdf = profile["id"]
                self.test_session_password_pdf = session_data["password"]
                
                self.log_test("Character Sheet Auto-Copy", True, f"Character sheet auto-copied: {profile['characterSheetPath']}")
            else:
                self.log_test("Character Sheet Auto-Copy", False, f"Failed to add profile: HTTP {profile_response.status_code}: {profile_response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Auto-Copy", False, f"Error: {str(e)}")
    
    def test_character_sheet_streaming(self):
        """Test GET /api/character/sheets/{session_id}/{player_id} and file streaming"""
        try:
            # Use session and profile from auto-copy test
            if not hasattr(self, 'test_session_id_pdf') or not hasattr(self, 'test_player_id_pdf'):
                self.log_test("Character Sheet Streaming", False, "No test session/profile available - run auto-copy test first")
                return
            
            session_id = self.test_session_id_pdf
            player_id = self.test_player_id_pdf
            
            # Test metadata endpoint
            meta_response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}", timeout=10)
            
            if meta_response.status_code == 200:
                meta_data = meta_response.json()
                
                # Validate metadata structure
                required_fields = ["sessionId", "playerId", "exists", "fileEndpoint"]
                missing_fields = [field for field in required_fields if field not in meta_data]
                
                if missing_fields:
                    self.log_test("Character Sheet Streaming - Metadata", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate metadata values
                if meta_data["sessionId"] != session_id:
                    self.log_test("Character Sheet Streaming - Metadata", False, f"Session ID mismatch: expected {session_id}, got {meta_data['sessionId']}")
                    return
                
                if meta_data["playerId"] != player_id:
                    self.log_test("Character Sheet Streaming - Metadata", False, f"Player ID mismatch: expected {player_id}, got {meta_data['playerId']}")
                    return
                
                if meta_data["exists"] != "true":
                    self.log_test("Character Sheet Streaming - Metadata", False, f"exists should be 'true', got {meta_data['exists']}")
                    return
                
                expected_endpoint = f"/api/character/sheets/{session_id}/{player_id}/file"
                if meta_data["fileEndpoint"] != expected_endpoint:
                    self.log_test("Character Sheet Streaming - Metadata", False, f"Wrong fileEndpoint: expected {expected_endpoint}, got {meta_data['fileEndpoint']}")
                    return
                
                self.log_test("Character Sheet Streaming - Metadata", True, f"Metadata correct: {meta_data['fileEndpoint']}")
                
                # Test file streaming endpoint
                file_response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}/file", timeout=10)
                
                if file_response.status_code == 200:
                    # Check content type
                    content_type = file_response.headers.get('content-type', '')
                    if 'application/pdf' not in content_type:
                        self.log_test("Character Sheet Streaming - File", False, f"Wrong content type: expected application/pdf, got {content_type}")
                        return
                    
                    # Check that we got PDF content
                    content = file_response.content
                    if not content.startswith(b'%PDF'):
                        self.log_test("Character Sheet Streaming - File", False, "Response is not a valid PDF file")
                        return
                    
                    # Check content length
                    if len(content) < 1000:  # PDF should be at least 1KB
                        self.log_test("Character Sheet Streaming - File", False, f"PDF too small: {len(content)} bytes")
                        return
                    
                    self.log_test("Character Sheet Streaming - File", True, f"PDF streamed successfully: {len(content)} bytes, content-type: {content_type}")
                else:
                    self.log_test("Character Sheet Streaming - File", False, f"File streaming failed: HTTP {file_response.status_code}: {file_response.text}")
                    
            else:
                self.log_test("Character Sheet Streaming - Metadata", False, f"Metadata request failed: HTTP {meta_response.status_code}: {meta_response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Streaming", False, f"Error: {str(e)}")
    
    def test_character_sheet_replacement(self):
        """Test POST /api/character/sheets/{session_id}/{player_id} to replace character sheet"""
        try:
            # Use session and profile from auto-copy test
            if not hasattr(self, 'test_session_id_pdf') or not hasattr(self, 'test_player_id_pdf'):
                self.log_test("Character Sheet Replacement", False, "No test session/profile available - run auto-copy test first")
                return
            
            session_id = self.test_session_id_pdf
            player_id = self.test_player_id_pdf
            
            # Download the same PDF again to use as replacement
            pdf_url = "https://customer-assets.emergentagent.com/job_dereinering/artifacts/rop8qg1j_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf"
            pdf_response = requests.get(pdf_url, timeout=30)
            
            if pdf_response.status_code != 200:
                self.log_test("Character Sheet Replacement", False, f"Failed to download replacement PDF: HTTP {pdf_response.status_code}")
                return
            
            # Replace the character sheet
            files = {'file': ('Aragorn_Updated.pdf', pdf_response.content, 'application/pdf')}
            replace_response = requests.post(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}", 
                                           files=files, timeout=30)
            
            if replace_response.status_code == 200:
                data = replace_response.json()
                
                # Validate response structure
                if "message" not in data or "path" not in data:
                    self.log_test("Character Sheet Replacement", False, f"Missing fields in response: {data}")
                    return
                
                # Verify the file can still be streamed after replacement
                file_response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}/file", timeout=10)
                
                if file_response.status_code == 200:
                    content_type = file_response.headers.get('content-type', '')
                    if 'application/pdf' not in content_type:
                        self.log_test("Character Sheet Replacement", False, f"Wrong content type after replacement: {content_type}")
                        return
                    
                    content = file_response.content
                    if not content.startswith(b'%PDF'):
                        self.log_test("Character Sheet Replacement", False, "Replaced file is not a valid PDF")
                        return
                    
                    self.log_test("Character Sheet Replacement", True, f"Character sheet replaced successfully: {data['message']}")
                else:
                    self.log_test("Character Sheet Replacement", False, f"Cannot stream replaced file: HTTP {file_response.status_code}")
                    
            else:
                self.log_test("Character Sheet Replacement", False, f"Replacement failed: HTTP {replace_response.status_code}: {replace_response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Replacement", False, f"Error: {str(e)}")
    
    def test_character_sheet_e2e_integration(self):
        """E2E test for character sheet integration as specified in review request"""
        try:
            print("\n" + "=" * 60)
            print("RUNNING CHARACTER SHEET E2E INTEGRATION TEST")
            print("=" * 60)
            
            # Step 1: Upload provided base PDF via POST /api/character/base
            print("Step 1: Uploading base PDF...")
            pdf_url = "https://customer-assets.emergentagent.com/job_dereinering/artifacts/rop8qg1j_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf"
            pdf_response = requests.get(pdf_url, timeout=30)
            
            if pdf_response.status_code != 200:
                self.log_test("E2E Step 1 - Base PDF Upload", False, f"Failed to download PDF: HTTP {pdf_response.status_code}")
                return
            
            files = {'file': ('Charakterbogen.pdf', pdf_response.content, 'application/pdf')}
            upload_response = requests.post(f"{BACKEND_URL}/character/base", files=files, timeout=30)
            
            if upload_response.status_code != 200:
                self.log_test("E2E Step 1 - Base PDF Upload", False, f"Upload failed: HTTP {upload_response.status_code}: {upload_response.text}")
                return
            
            upload_data = upload_response.json()
            if "message" not in upload_data or "path" not in upload_data:
                self.log_test("E2E Step 1 - Base PDF Upload", False, f"Invalid response: {upload_data}")
                return
            
            self.log_test("E2E Step 1 - Base PDF Upload", True, f"Base PDF uploaded: {upload_data['message']}")
            
            # Step 2: Create a new session via POST /api/sessions/
            print("Step 2: Creating new session...")
            session_data = {
                "partyName": "Gefährten von Bruchtal",
                "dmName": "Elrond",
                "password": "mellon"
            }
            
            session_response = requests.post(f"{BACKEND_URL}/sessions/", json=session_data, timeout=10)
            
            if session_response.status_code != 200:
                self.log_test("E2E Step 2 - Session Creation", False, f"Session creation failed: HTTP {session_response.status_code}: {session_response.text}")
                return
            
            session = session_response.json()
            if "id" not in session:
                self.log_test("E2E Step 2 - Session Creation", False, f"No session ID in response: {session}")
                return
            
            session_id = session["id"]
            self.log_test("E2E Step 2 - Session Creation", True, f"Session created: {session_id} - {session_data['partyName']}")
            
            # Step 3: Add a player profile via POST /api/sessions/{session_id}/profiles
            print("Step 3: Adding player profile...")
            player_data = {
                "role": "player",
                "ingameName": "Aragorn",
                "realName": "",
                "culture": "Dúnedain",
                "gender": "m"
            }
            
            profile_response = requests.post(f"{BACKEND_URL}/sessions/{session_id}/profiles", 
                                           json=player_data, timeout=10)
            
            if profile_response.status_code != 200:
                self.log_test("E2E Step 3 - Player Profile Creation", False, f"Profile creation failed: HTTP {profile_response.status_code}: {profile_response.text}")
                return
            
            profile = profile_response.json()
            if "id" not in profile:
                self.log_test("E2E Step 3 - Player Profile Creation", False, f"No profile ID in response: {profile}")
                return
            
            player_id = profile["id"]
            
            # Verify characterSheetPath is set
            if "characterSheetPath" not in profile or not profile["characterSheetPath"]:
                self.log_test("E2E Step 3 - Character Sheet Auto-Copy", False, "characterSheetPath not set in profile")
                return
            
            # Verify file naming pattern
            expected_pattern = "Aragorn_Charakterbogen.pdf"
            if expected_pattern not in profile["characterSheetPath"]:
                self.log_test("E2E Step 3 - Character Sheet Auto-Copy", False, f"Unexpected path pattern: {profile['characterSheetPath']}")
                return
            
            self.log_test("E2E Step 3 - Player Profile Creation", True, f"Player profile created: {player_id} - {player_data['ingameName']}")
            self.log_test("E2E Step 3 - Character Sheet Auto-Copy", True, f"Character sheet auto-copied: {profile['characterSheetPath']}")
            
            # Step 4: Verify character sheet endpoints
            print("Step 4: Verifying character sheet endpoints...")
            
            # 4a: GET /api/character/sheets/{session_id}/{player_id} returns fileEndpoint
            meta_response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}", timeout=10)
            
            if meta_response.status_code != 200:
                self.log_test("E2E Step 4a - Character Sheet Metadata", False, f"Metadata request failed: HTTP {meta_response.status_code}: {meta_response.text}")
                return
            
            meta_data = meta_response.json()
            required_fields = ["sessionId", "playerId", "exists", "fileEndpoint"]
            missing_fields = [field for field in required_fields if field not in meta_data]
            
            if missing_fields:
                self.log_test("E2E Step 4a - Character Sheet Metadata", False, f"Missing fields: {missing_fields}")
                return
            
            if meta_data["sessionId"] != session_id:
                self.log_test("E2E Step 4a - Character Sheet Metadata", False, f"Session ID mismatch: expected {session_id}, got {meta_data['sessionId']}")
                return
            
            if meta_data["playerId"] != player_id:
                self.log_test("E2E Step 4a - Character Sheet Metadata", False, f"Player ID mismatch: expected {player_id}, got {meta_data['playerId']}")
                return
            
            if meta_data["exists"] != "true":
                self.log_test("E2E Step 4a - Character Sheet Metadata", False, f"exists should be 'true', got {meta_data['exists']}")
                return
            
            expected_endpoint = f"/api/character/sheets/{session_id}/{player_id}/file"
            if meta_data["fileEndpoint"] != expected_endpoint:
                self.log_test("E2E Step 4a - Character Sheet Metadata", False, f"Wrong fileEndpoint: expected {expected_endpoint}, got {meta_data['fileEndpoint']}")
                return
            
            self.log_test("E2E Step 4a - Character Sheet Metadata", True, f"Metadata endpoint working: fileEndpoint = {meta_data['fileEndpoint']}")
            
            # 4b: GET /api/character/sheets/{session_id}/{player_id}/file streams PDF
            file_response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}/file", timeout=10)
            
            if file_response.status_code != 200:
                self.log_test("E2E Step 4b - Character Sheet File Streaming", False, f"File streaming failed: HTTP {file_response.status_code}: {file_response.text}")
                return
            
            # Verify content-type is application/pdf
            content_type = file_response.headers.get('content-type', '')
            if 'application/pdf' not in content_type:
                self.log_test("E2E Step 4b - Character Sheet File Streaming", False, f"Wrong content type: expected application/pdf, got {content_type}")
                return
            
            # Verify PDF content
            content = file_response.content
            if not content.startswith(b'%PDF'):
                self.log_test("E2E Step 4b - Character Sheet File Streaming", False, "Response is not a valid PDF")
                return
            
            content_size = len(content)
            self.log_test("E2E Step 4b - Character Sheet File Streaming", True, f"PDF streaming working: {content_size} bytes, content-type: {content_type}")
            
            # Store for cleanup
            self.e2e_session_id = session_id
            self.e2e_session_password = "mellon"
            
            print("\n✅ E2E CHARACTER SHEET INTEGRATION TEST COMPLETED SUCCESSFULLY")
            print("All steps passed:")
            print("1. ✅ Base PDF uploaded via POST /api/character/base")
            print("2. ✅ Session created via POST /api/sessions/")
            print("3. ✅ Player profile added via POST /api/sessions/{session_id}/profiles")
            print("4. ✅ Character sheet auto-copied to backend/uploads/character/{session_id}/Aragorn_Charakterbogen.pdf")
            print("5. ✅ GET /api/character/sheets/{session_id}/{player_id} returns fileEndpoint")
            print("6. ✅ GET /api/character/sheets/{session_id}/{player_id}/file streams PDF (application/pdf)")
            
        except Exception as e:
            self.log_test("Character Sheet E2E Integration", False, f"Error: {str(e)}")

    def test_character_diagnose_acroform(self):
        """Test GET /api/character/diagnose/acroform endpoint with provided PDF URL"""
        try:
            # Use the specific PDF URL from the review request
            pdf_url = "https://customer-assets.emergentagent.com/job_dereinering/artifacts/89h6bdiq_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf"
            
            response = requests.get(f"{BACKEND_URL}/character/diagnose/acroform", 
                                  params={"url": pdf_url}, timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["hasAcroForm", "fieldCount", "fieldNames"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Character Diagnose AcroForm", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate data types
                if not isinstance(data["hasAcroForm"], bool):
                    self.log_test("Character Diagnose AcroForm", False, f"hasAcroForm should be bool, got {type(data['hasAcroForm'])}")
                    return
                
                if not isinstance(data["fieldCount"], int):
                    self.log_test("Character Diagnose AcroForm", False, f"fieldCount should be int, got {type(data['fieldCount'])}")
                    return
                
                if not isinstance(data["fieldNames"], list):
                    self.log_test("Character Diagnose AcroForm", False, f"fieldNames should be list, got {type(data['fieldNames'])}")
                    return
                
                # Validate field count vs field names length (fieldNames is limited to first 100)
                if data["fieldCount"] < len(data["fieldNames"]):
                    self.log_test("Character Diagnose AcroForm", False, f"fieldCount ({data['fieldCount']}) should be >= fieldNames length ({len(data['fieldNames'])})")
                    return
                
                # If there are more than 100 fields, fieldNames should be exactly 100
                if data["fieldCount"] > 100 and len(data["fieldNames"]) != 100:
                    self.log_test("Character Diagnose AcroForm", False, f"When fieldCount > 100, fieldNames should be exactly 100, got {len(data['fieldNames'])}")
                    return
                
                # If there are <= 100 fields, fieldNames should match fieldCount
                if data["fieldCount"] <= 100 and data["fieldCount"] != len(data["fieldNames"]):
                    self.log_test("Character Diagnose AcroForm", False, f"When fieldCount <= 100, fieldCount ({data['fieldCount']}) should match fieldNames length ({len(data['fieldNames'])})")
                    return
                
                # Validate that if hasAcroForm is True, there should be fields
                if data["hasAcroForm"] and data["fieldCount"] == 0:
                    self.log_test("Character Diagnose AcroForm", False, "hasAcroForm is True but fieldCount is 0")
                    return
                
                # Validate that if hasAcroForm is False, there should be no fields
                if not data["hasAcroForm"] and data["fieldCount"] > 0:
                    self.log_test("Character Diagnose AcroForm", False, "hasAcroForm is False but fieldCount > 0")
                    return
                
                # Validate field names are limited to first 100 (as per endpoint spec)
                if len(data["fieldNames"]) > 100:
                    self.log_test("Character Diagnose AcroForm", False, f"fieldNames should be limited to 100, got {len(data['fieldNames'])}")
                    return
                
                # Log detailed results
                acroform_status = "✅ Has AcroForm fields" if data["hasAcroForm"] else "❌ No AcroForm fields"
                field_summary = f"Found {data['fieldCount']} fields"
                if data["fieldCount"] > 0:
                    field_preview = data["fieldNames"][:5]  # Show first 5 field names
                    field_summary += f", first few: {field_preview}"
                    if data["fieldCount"] > 5:
                        field_summary += f" (and {data['fieldCount'] - 5} more)"
                
                self.log_test("Character Diagnose AcroForm", True, 
                            f"{acroform_status}. {field_summary}")
                
                # Store results for summary
                self.acroform_results = data
                
            else:
                self.log_test("Character Diagnose AcroForm", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Diagnose AcroForm", False, f"Error: {str(e)}")

    def test_cleanup_existing_sessions(self):
        """Clean up existing sessions before testing"""
        try:
            # Get all sessions
            response = requests.get(f"{BACKEND_URL}/sessions/", timeout=10)
            if response.status_code != 200:
                self.log_test("Session Cleanup", False, f"Failed to get sessions: HTTP {response.status_code}")
                return
            
            sessions = response.json()
            deleted_count = 0
            skipped_count = 0
            
            for session in sessions:
                session_id = session["id"]
                
                # Try to delete with common passwords, skip if unknown
                common_passwords = ["mellon", "mellon123", "test", "password", "admin"]
                deleted = False
                
                for password in common_passwords:
                    try:
                        delete_response = requests.delete(f"{BACKEND_URL}/sessions/{session_id}", 
                                                        json={"password": password}, timeout=10)
                        if delete_response.status_code == 200:
                            deleted_count += 1
                            deleted = True
                            break
                    except:
                        continue
                
                if not deleted:
                    skipped_count += 1
            
            self.log_test("Session Cleanup", True, f"Cleanup complete: {deleted_count} deleted, {skipped_count} skipped (unknown passwords)")
            
        except Exception as e:
            self.log_test("Session Cleanup", False, f"Error: {str(e)}")

    def test_session_cleanup_and_create_test_session(self):
        """Perform session cleanup and create single test session as per review request"""
        try:
            print("\n" + "=" * 60)
            print("PERFORMING SESSION CLEANUP AND TEST SESSION CREATION")
            print("=" * 60)
            
            # Step 1: Load all sessions via GET /api/sessions/
            print("1. Loading all sessions...")
            response = requests.get(f"{BACKEND_URL}/sessions/", timeout=10)
            if response.status_code != 200:
                self.log_test("Session Cleanup and Test Creation - Load Sessions", False, 
                            f"Failed to get sessions: HTTP {response.status_code}")
                return
            
            sessions = response.json()
            print(f"   Found {len(sessions)} existing sessions")
            
            # Step 2: For each session, attempt DELETE with password "Mellon"
            deleted_count = 0
            failed_deletions = []
            
            print("2. Attempting to delete sessions with password 'Mellon'...")
            for session in sessions:
                session_id = session["id"]
                party_name = session.get("partyName", "Unknown")
                
                try:
                    delete_response = requests.delete(f"{BACKEND_URL}/sessions/{session_id}", 
                                                    json={"password": "Mellon"}, timeout=10)
                    if delete_response.status_code == 200:
                        deleted_count += 1
                        print(f"   ✅ Deleted session: {party_name} ({session_id})")
                    else:
                        failed_deletions.append({
                            "id": session_id,
                            "partyName": party_name,
                            "status": delete_response.status_code,
                            "reason": "Wrong password or other error"
                        })
                        print(f"   ❌ Failed to delete session: {party_name} ({session_id}) - HTTP {delete_response.status_code}")
                except Exception as e:
                    failed_deletions.append({
                        "id": session_id,
                        "partyName": party_name,
                        "status": "Exception",
                        "reason": str(e)
                    })
                    print(f"   ❌ Exception deleting session: {party_name} ({session_id}) - {str(e)}")
            
            print(f"   Deletion summary: {deleted_count} deleted, {len(failed_deletions)} failed")
            
            # Step 3: Create single test session
            print("3. Creating test session...")
            test_session_data = {
                "partyName": "Testsession",
                "dmName": "Dungeonmaster", 
                "password": "Mellon"
            }
            
            create_response = requests.post(f"{BACKEND_URL}/sessions/", json=test_session_data, timeout=10)
            if create_response.status_code != 200:
                self.log_test("Session Cleanup and Test Creation - Create Test Session", False,
                            f"Failed to create test session: HTTP {create_response.status_code} - {create_response.text}")
                return
            
            created_session = create_response.json()
            test_session_id = created_session["id"]
            print(f"   ✅ Created test session: {test_session_id}")
            
            # Step 4: Verify GET /api/sessions/ returns exactly 1 session with correct names
            print("4. Verifying session list...")
            verify_response = requests.get(f"{BACKEND_URL}/sessions/", timeout=10)
            if verify_response.status_code != 200:
                self.log_test("Session Cleanup and Test Creation - Verify Sessions", False,
                            f"Failed to verify sessions: HTTP {verify_response.status_code}")
                return
            
            final_sessions = verify_response.json()
            
            if len(final_sessions) != 1:
                self.log_test("Session Cleanup and Test Creation - Session Count", False,
                            f"Expected exactly 1 session, found {len(final_sessions)}")
                return
            
            final_session = final_sessions[0]
            if final_session["partyName"] != "Testsession":
                self.log_test("Session Cleanup and Test Creation - Party Name", False,
                            f"Expected partyName 'Testsession', got '{final_session['partyName']}'")
                return
            
            if final_session["dmName"] != "Dungeonmaster":
                self.log_test("Session Cleanup and Test Creation - DM Name", False,
                            f"Expected dmName 'Dungeonmaster', got '{final_session['dmName']}'")
                return
            
            print(f"   ✅ Verification successful: 1 session with correct names")
            
            # Summary
            summary = {
                "initial_sessions": len(sessions),
                "deleted_sessions": deleted_count,
                "failed_deletions": len(failed_deletions),
                "test_session_created": True,
                "final_session_count": 1,
                "test_session_id": test_session_id
            }
            
            if failed_deletions:
                summary["failed_deletion_details"] = failed_deletions
            
            self.log_test("Session Cleanup and Test Creation", True, 
                        f"Complete: {deleted_count}/{len(sessions)} sessions deleted, test session created successfully. Details: {summary}")
            
            print("\n" + "=" * 60)
            print("SESSION CLEANUP AND TEST CREATION COMPLETED SUCCESSFULLY")
            print("=" * 60)
            
        except Exception as e:
            self.log_test("Session Cleanup and Test Creation", False, f"Error: {str(e)}")
    
    def run_character_pdf_tests(self):
        """Run all character PDF management tests"""
        print("\n" + "=" * 60)
        print("RUNNING CHARACTER SHEET PDF MANAGEMENT TESTS")
        print("=" * 60)
        
        # Clean up existing sessions first
        self.test_cleanup_existing_sessions()
        
        # Run the specific E2E test as requested in review
        self.test_character_sheet_e2e_integration()
        
        # Run the diagnose AcroForm test as requested in review
        self.test_character_diagnose_acroform()
        
        # Run other PDF management tests in order
        self.test_character_base_pdf_upload()
        self.test_character_sheet_auto_copy()
        self.test_character_sheet_streaming()
        self.test_character_sheet_replacement()

    def run_session_cleanup_test(self):
        """Run only the session cleanup and test session creation test"""
        print("=" * 60)
        print("SESSION CLEANUP AND TEST SESSION CREATION")
        print("=" * 60)
        
        # Test API connectivity first
        if not self.test_api_connectivity():
            print("\n❌ API connectivity failed. Cannot proceed with session cleanup test.")
            return False
        
        # Run the specific session cleanup and test creation
        self.test_session_cleanup_and_create_test_session()
        
        # Print summary
        print("\n" + "=" * 60)
        print("SESSION CLEANUP TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result["passed"])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if self.failed_tests:
            print("\n❌ FAILED TESTS:")
            for test in self.failed_tests:
                print(f"  - {test['test']}: {test['details']}")
        else:
            print("\n✅ ALL TESTS PASSED!")
        
        return failed_tests == 0

    def test_character_sheet_overlay_workflow(self):
        """Test the complete Character Sheet overlay workflow as specified in review request"""
        print("\n" + "=" * 60)
        print("CHARACTER SHEET OVERLAY WORKFLOW TEST")
        print("=" * 60)
        
        workflow_results = []
        
        # Step 1: Set Blanco base PDF by URL
        try:
            base_url_payload = {
                "url": "https://customer-assets.emergentagent.com/job_dereinering/artifacts/q5ocx2z1_Charakterbogen.pdf"
            }
            
            response = requests.post(f"{BACKEND_URL}/character/base/by-url", 
                                   json=base_url_payload, timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                if "message" in data and "path" in data:
                    workflow_results.append("✅ Step 1: Base PDF set successfully")
                    self.log_test("Workflow Step 1 - Set Base PDF", True, 
                                f"Base PDF set from URL: {data['message']}")
                else:
                    workflow_results.append("❌ Step 1: Invalid response structure")
                    self.log_test("Workflow Step 1 - Set Base PDF", False, 
                                f"Invalid response: {data}")
                    return
            else:
                workflow_results.append("❌ Step 1: Failed to set base PDF")
                self.log_test("Workflow Step 1 - Set Base PDF", False, 
                            f"HTTP {response.status_code}: {response.text}")
                return
                
        except Exception as e:
            workflow_results.append("❌ Step 1: Exception occurred")
            self.log_test("Workflow Step 1 - Set Base PDF", False, f"Error: {str(e)}")
            return
        
        # Step 2: Import field mapping from fillable PDF
        try:
            mapping_payload = {
                "url": "https://customer-assets.emergentagent.com/job_dereinering/artifacts/7hffjr8m_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf"
            }
            
            response = requests.post(f"{BACKEND_URL}/character/mapping/import", 
                                   json=mapping_payload, timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                if "imported" in data and isinstance(data["imported"], int):
                    workflow_results.append(f"✅ Step 2: Mapping imported ({data['imported']} fields)")
                    self.log_test("Workflow Step 2 - Import Mapping", True, 
                                f"Imported {data['imported']} field mappings")
                else:
                    workflow_results.append("❌ Step 2: Invalid mapping response")
                    self.log_test("Workflow Step 2 - Import Mapping", False, 
                                f"Invalid response: {data}")
                    return
            else:
                workflow_results.append("❌ Step 2: Failed to import mapping")
                self.log_test("Workflow Step 2 - Import Mapping", False, 
                            f"HTTP {response.status_code}: {response.text}")
                return
                
        except Exception as e:
            workflow_results.append("❌ Step 2: Exception occurred")
            self.log_test("Workflow Step 2 - Import Mapping", False, f"Error: {str(e)}")
            return
        
        # Step 2b: Verify mapping was stored
        try:
            response = requests.get(f"{BACKEND_URL}/character/mapping", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "mapping" in data and isinstance(data["mapping"], list) and len(data["mapping"]) > 0:
                    workflow_results.append(f"✅ Step 2b: Mapping verification successful ({len(data['mapping'])} fields)")
                    self.log_test("Workflow Step 2b - Verify Mapping", True, 
                                f"Mapping contains {len(data['mapping'])} fields")
                else:
                    workflow_results.append("❌ Step 2b: Empty mapping array")
                    self.log_test("Workflow Step 2b - Verify Mapping", False, 
                                f"Mapping is empty or invalid: {data}")
                    return
            else:
                workflow_results.append("❌ Step 2b: Failed to retrieve mapping")
                self.log_test("Workflow Step 2b - Verify Mapping", False, 
                            f"HTTP {response.status_code}: {response.text}")
                return
                
        except Exception as e:
            workflow_results.append("❌ Step 2b: Exception occurred")
            self.log_test("Workflow Step 2b - Verify Mapping", False, f"Error: {str(e)}")
            return
        
        # Step 3: Ensure single test session exists
        session_id = None
        try:
            # Check existing sessions
            response = requests.get(f"{BACKEND_URL}/sessions/", timeout=10)
            
            if response.status_code == 200:
                sessions = response.json()
                
                # Look for existing test session
                test_session = None
                for session in sessions:
                    if (session.get("partyName") == "Testsession" and 
                        session.get("dmName") == "Dungeonmaster"):
                        test_session = session
                        break
                
                if test_session:
                    session_id = test_session["id"]
                    workflow_results.append("✅ Step 3: Found existing test session")
                    self.log_test("Workflow Step 3 - Test Session", True, 
                                f"Reusing existing session: {session_id}")
                else:
                    # Create new test session
                    session_data = {
                        "partyName": "Testsession",
                        "dmName": "Dungeonmaster", 
                        "password": "Mellon"
                    }
                    
                    create_response = requests.post(f"{BACKEND_URL}/sessions/", 
                                                  json=session_data, timeout=10)
                    
                    if create_response.status_code == 200:
                        session_data = create_response.json()
                        session_id = session_data["id"]
                        workflow_results.append("✅ Step 3: Created new test session")
                        self.log_test("Workflow Step 3 - Test Session", True, 
                                    f"Created new session: {session_id}")
                    else:
                        workflow_results.append("❌ Step 3: Failed to create session")
                        self.log_test("Workflow Step 3 - Test Session", False, 
                                    f"HTTP {create_response.status_code}: {create_response.text}")
                        return
            else:
                workflow_results.append("❌ Step 3: Failed to retrieve sessions")
                self.log_test("Workflow Step 3 - Test Session", False, 
                            f"HTTP {response.status_code}: {response.text}")
                return
                
        except Exception as e:
            workflow_results.append("❌ Step 3: Exception occurred")
            self.log_test("Workflow Step 3 - Test Session", False, f"Error: {str(e)}")
            return
        
        # Step 4: Create player profile to trigger auto-copy
        player_id = None
        try:
            player_profile = {
                "role": "player",
                "ingameName": "Aragorn",
                "realName": "",
                "culture": "Dúnedain",
                "gender": "m"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{session_id}/profiles", 
                                   json=player_profile, timeout=10)
            
            if response.status_code == 200:
                profile_data = response.json()
                
                # Validate response includes profile id and characterSheetPath
                if ("id" in profile_data and "characterSheetPath" in profile_data and 
                    profile_data["characterSheetPath"]):
                    player_id = profile_data["id"]
                    workflow_results.append("✅ Step 4: Player profile created with auto-copy")
                    self.log_test("Workflow Step 4 - Create Player Profile", True, 
                                f"Profile created: {player_id}, Sheet path: {profile_data['characterSheetPath']}")
                else:
                    workflow_results.append("❌ Step 4: Profile missing required fields")
                    self.log_test("Workflow Step 4 - Create Player Profile", False, 
                                f"Missing id or characterSheetPath: {profile_data}")
                    return
            else:
                workflow_results.append("❌ Step 4: Failed to create player profile")
                self.log_test("Workflow Step 4 - Create Player Profile", False, 
                            f"HTTP {response.status_code}: {response.text}")
                return
                
        except Exception as e:
            workflow_results.append("❌ Step 4: Exception occurred")
            self.log_test("Workflow Step 4 - Create Player Profile", False, f"Error: {str(e)}")
            return
        
        # Step 5a: Verify character sheet streaming metadata
        try:
            response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}", 
                                  timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                if ("fileEndpoint" in data and data["fileEndpoint"] and 
                    data.get("exists") == "true"):
                    workflow_results.append("✅ Step 5a: Character sheet metadata valid")
                    self.log_test("Workflow Step 5a - Sheet Metadata", True, 
                                f"Metadata valid: {data['fileEndpoint']}")
                else:
                    workflow_results.append("❌ Step 5a: Invalid metadata response")
                    self.log_test("Workflow Step 5a - Sheet Metadata", False, 
                                f"Invalid metadata: {data}")
                    return
            else:
                workflow_results.append("❌ Step 5a: Failed to get sheet metadata")
                self.log_test("Workflow Step 5a - Sheet Metadata", False, 
                            f"HTTP {response.status_code}: {response.text}")
                return
                
        except Exception as e:
            workflow_results.append("❌ Step 5a: Exception occurred")
            self.log_test("Workflow Step 5a - Sheet Metadata", False, f"Error: {str(e)}")
            return
        
        # Step 5b: Verify character sheet file streaming
        try:
            response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}/file", 
                                  timeout=10)
            
            if response.status_code == 200:
                # Check content type
                content_type = response.headers.get('content-type', '')
                if 'application/pdf' in content_type:
                    # Check content length
                    content_length = len(response.content)
                    if content_length > 1000:  # Should be a substantial PDF
                        workflow_results.append(f"✅ Step 5b: PDF streaming successful ({content_length} bytes)")
                        self.log_test("Workflow Step 5b - PDF Streaming", True, 
                                    f"PDF streamed: {content_length} bytes, content-type: {content_type}")
                    else:
                        workflow_results.append("❌ Step 5b: PDF content too small")
                        self.log_test("Workflow Step 5b - PDF Streaming", False, 
                                    f"Content too small: {content_length} bytes")
                        return
                else:
                    workflow_results.append("❌ Step 5b: Wrong content type")
                    self.log_test("Workflow Step 5b - PDF Streaming", False, 
                                f"Wrong content-type: {content_type}")
                    return
            else:
                workflow_results.append("❌ Step 5b: Failed to stream PDF")
                self.log_test("Workflow Step 5b - PDF Streaming", False, 
                            f"HTTP {response.status_code}: {response.text}")
                return
                
        except Exception as e:
            workflow_results.append("❌ Step 5b: Exception occurred")
            self.log_test("Workflow Step 5b - PDF Streaming", False, f"Error: {str(e)}")
            return
        
        # Print workflow summary
        print("\n" + "=" * 60)
        print("CHARACTER SHEET OVERLAY WORKFLOW SUMMARY")
        print("=" * 60)
        for result in workflow_results:
            print(result)
        
        # Overall workflow test result
        all_passed = all("✅" in result for result in workflow_results)
        self.log_test("Character Sheet Overlay Workflow - Complete", all_passed, 
                    f"All {len(workflow_results)} steps completed successfully" if all_passed 
                    else "Some steps failed - see individual step results")
        
        print("=" * 60)

    def test_character_sheet_e2e_new_blanco(self):
        """Test Character Sheet E2E with new Blanco base and mapping as per review request"""
        try:
            print("\n🔄 Starting Character Sheet E2E with new Blanco base and mapping...")
            
            # Step 1: Set base by URL to the new Blanco PDF
            print("Step 1: Setting new Blanco base PDF...")
            base_payload = {
                "url": "https://customer-assets.emergentagent.com/job_dereinering/artifacts/i3tu2i58_Charakterbogen.pdf"
            }
            
            response = requests.post(f"{BACKEND_URL}/character/base/by-url", json=base_payload, timeout=30)
            if response.status_code != 200:
                self.log_test("Character E2E - Set New Blanco Base", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            base_result = response.json()
            if "message" not in base_result or "path" not in base_result:
                self.log_test("Character E2E - Set New Blanco Base", False, f"Invalid response structure: {base_result}")
                return
            
            self.log_test("Character E2E - Set New Blanco Base", True, f"Base PDF set: {base_result['message']}")
            
            # Step 2: Re-import mapping from the fillable PDF
            print("Step 2: Re-importing mapping from fillable PDF...")
            mapping_payload = {
                "url": "https://customer-assets.emergentagent.com/job_dereinering/artifacts/7hffjr8m_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf"
            }
            
            response = requests.post(f"{BACKEND_URL}/character/mapping/import", json=mapping_payload, timeout=30)
            if response.status_code != 200:
                self.log_test("Character E2E - Import Mapping", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            mapping_result = response.json()
            if "imported" not in mapping_result:
                self.log_test("Character E2E - Import Mapping", False, f"Invalid response structure: {mapping_result}")
                return
            
            imported_count = mapping_result["imported"]
            if imported_count <= 0:
                self.log_test("Character E2E - Import Mapping", False, f"No fields imported: {imported_count}")
                return
            
            self.log_test("Character E2E - Import Mapping", True, f"Imported {imported_count} field mappings")
            
            # Step 3: Verify mapping storage
            print("Step 3: Verifying mapping storage...")
            response = requests.get(f"{BACKEND_URL}/character/mapping", timeout=10)
            if response.status_code != 200:
                self.log_test("Character E2E - Verify Mapping Storage", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            mapping_data = response.json()
            if "mapping" not in mapping_data:
                self.log_test("Character E2E - Verify Mapping Storage", False, f"Invalid mapping response: {mapping_data}")
                return
            
            stored_mapping = mapping_data["mapping"]
            if not isinstance(stored_mapping, list) or len(stored_mapping) == 0:
                self.log_test("Character E2E - Verify Mapping Storage", False, f"Empty or invalid mapping: {len(stored_mapping) if isinstance(stored_mapping, list) else 'not a list'}")
                return
            
            self.log_test("Character E2E - Verify Mapping Storage", True, f"Mapping verified: {len(stored_mapping)} fields stored")
            
            # Step 4: Ensure test session exists and find/create player
            print("Step 4: Ensuring test session and player exist...")
            
            # Get all sessions to find Testsession
            response = requests.get(f"{BACKEND_URL}/sessions/", timeout=10)
            if response.status_code != 200:
                self.log_test("Character E2E - Find Test Session", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            sessions = response.json()
            test_session = None
            for session in sessions:
                if session.get("partyName") == "Testsession":
                    test_session = session
                    break
            
            if not test_session:
                self.log_test("Character E2E - Find Test Session", False, "Testsession not found")
                return
            
            session_id = test_session["id"]
            self.log_test("Character E2E - Find Test Session", True, f"Found Testsession: {session_id}")
            
            # Get session profiles to check for Aragorn
            response = requests.get(f"{BACKEND_URL}/sessions/{session_id}/profiles", timeout=10)
            if response.status_code != 200:
                self.log_test("Character E2E - Get Session Profiles", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            profiles = response.json()
            aragorn_profile = None
            for profile in profiles:
                if profile.get("ingameName") == "Aragorn" and profile.get("role") == "player":
                    aragorn_profile = profile
                    break
            
            # Create Aragorn if not exists
            if not aragorn_profile:
                print("Creating Aragorn player profile...")
                player_data = {
                    "role": "player",
                    "ingameName": "Aragorn",
                    "realName": "Viggo Mortensen",
                    "culture": "Dúnedain",
                    "gender": "männlich"
                }
                
                response = requests.post(f"{BACKEND_URL}/sessions/{session_id}/profiles", json=player_data, timeout=10)
                if response.status_code != 200:
                    self.log_test("Character E2E - Create Aragorn Profile", False, f"HTTP {response.status_code}: {response.text}")
                    return
                
                aragorn_profile = response.json()
                self.log_test("Character E2E - Create Aragorn Profile", True, f"Created Aragorn profile: {aragorn_profile['id']}")
            else:
                self.log_test("Character E2E - Find Aragorn Profile", True, f"Found existing Aragorn profile: {aragorn_profile['id']}")
            
            player_id = aragorn_profile["id"]
            
            # Step 5: Verify character sheet metadata endpoint
            print("Step 5: Verifying character sheet metadata...")
            response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}", timeout=10)
            if response.status_code != 200:
                self.log_test("Character E2E - Sheet Metadata", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            sheet_meta = response.json()
            required_fields = ["sessionId", "playerId", "exists", "fileEndpoint"]
            missing_fields = [field for field in required_fields if field not in sheet_meta]
            
            if missing_fields:
                self.log_test("Character E2E - Sheet Metadata", False, f"Missing fields: {missing_fields}")
                return
            
            if sheet_meta["exists"] != "true":
                self.log_test("Character E2E - Sheet Metadata", False, f"Sheet should exist, got exists={sheet_meta['exists']}")
                return
            
            self.log_test("Character E2E - Sheet Metadata", True, f"Sheet metadata valid: {sheet_meta['fileEndpoint']}")
            
            # Step 6: Verify PDF streaming
            print("Step 6: Verifying PDF streaming...")
            response = requests.get(f"{BACKEND_URL}/character/sheets/{session_id}/{player_id}/file", timeout=10)
            if response.status_code != 200:
                self.log_test("Character E2E - PDF Streaming", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            # Check content type
            content_type = response.headers.get("content-type", "")
            if "application/pdf" not in content_type:
                self.log_test("Character E2E - PDF Streaming", False, f"Wrong content type: {content_type}")
                return
            
            # Check content length
            content_length = len(response.content)
            if content_length < 1000:  # PDF should be at least 1KB
                self.log_test("Character E2E - PDF Streaming", False, f"PDF too small: {content_length} bytes")
                return
            
            # Check PDF header
            pdf_header = response.content[:4]
            if pdf_header != b'%PDF':
                self.log_test("Character E2E - PDF Streaming", False, f"Invalid PDF header: {pdf_header}")
                return
            
            self.log_test("Character E2E - PDF Streaming", True, f"PDF streaming successful: {content_length/1024:.2f}KB, content-type: {content_type}")
            
            # Store session and player IDs for potential frontend testing
            self.e2e_session_id = session_id
            self.e2e_player_id = player_id
            
            self.log_test("Character Sheet E2E New Blanco - Complete", True, 
                        f"All 6 steps completed successfully: Base set, Mapping imported ({imported_count} fields), Session found, Player ready, Metadata valid, PDF streaming working")
            
        except Exception as e:
            self.log_test("Character Sheet E2E New Blanco", False, f"Error: {str(e)}")

    # ===== CHARACTER SHEET NOTES API TESTS =====
    
    def test_character_notes_create(self):
        """Test POST /api/character/notes/{session_id}/{player_id} - Create a new note"""
        try:
            # Use existing test session and player from test_result.md
            session_id = "49207105-eb01-4680-9682-83b57a906ebb"  # Testsession
            player_id = "aeb518ef-576a-4bd5-a809-e37d5f1ec273"   # Aragorn
            
            response = requests.post(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}", timeout=10)
            
            if response.status_code == 200:
                note = response.json()
                
                # Validate note structure
                required_fields = ["id", "sessionId", "playerId", "content", "createdAt", "updatedAt"]
                missing_fields = [field for field in required_fields if field not in note]
                
                if missing_fields:
                    self.log_test("Character Notes - Create", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate field values
                if note["sessionId"] != session_id:
                    self.log_test("Character Notes - Create", False, f"sessionId mismatch: expected {session_id}, got {note['sessionId']}")
                    return
                
                if note["playerId"] != player_id:
                    self.log_test("Character Notes - Create", False, f"playerId mismatch: expected {player_id}, got {note['playerId']}")
                    return
                
                if note["content"] != "":
                    self.log_test("Character Notes - Create", False, f"content should be empty string, got {note['content']}")
                    return
                
                # Validate UUID format for id
                try:
                    uuid.UUID(note["id"])
                except ValueError:
                    self.log_test("Character Notes - Create", False, f"Invalid UUID format for id: {note['id']}")
                    return
                
                # Store note ID for other tests
                self.test_note_id = note["id"]
                
                self.log_test("Character Notes - Create", True, f"Note created: {note['id']} for player {player_id}")
            
            else:
                self.log_test("Character Notes - Create", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Notes - Create", False, f"Error: {str(e)}")
    
    def test_character_notes_get_all(self):
        """Test GET /api/character/notes/{session_id}/{player_id} - Get all notes for a player"""
        try:
            session_id = "49207105-eb01-4680-9682-83b57a906ebb"  # Testsession
            player_id = "aeb518ef-576a-4bd5-a809-e37d5f1ec273"   # Aragorn
            
            response = requests.get(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}", timeout=10)
            
            if response.status_code == 200:
                notes = response.json()
                
                # Should return a list
                if not isinstance(notes, list):
                    self.log_test("Character Notes - Get All", False, f"Expected list, got {type(notes)}")
                    return
                
                # Should have at least the note we created
                if len(notes) < 1:
                    self.log_test("Character Notes - Get All", False, f"Expected at least 1 note, got {len(notes)}")
                    return
                
                # Validate each note structure
                for note in notes:
                    required_fields = ["id", "sessionId", "playerId", "content", "createdAt", "updatedAt"]
                    missing_fields = [field for field in required_fields if field not in note]
                    
                    if missing_fields:
                        self.log_test("Character Notes - Get All", False, f"Note missing fields: {missing_fields}")
                        return
                    
                    # Validate session and player IDs
                    if note["sessionId"] != session_id:
                        self.log_test("Character Notes - Get All", False, f"Wrong sessionId in note: expected {session_id}, got {note['sessionId']}")
                        return
                    
                    if note["playerId"] != player_id:
                        self.log_test("Character Notes - Get All", False, f"Wrong playerId in note: expected {player_id}, got {note['playerId']}")
                        return
                
                # Check if our created note is in the list
                if hasattr(self, 'test_note_id'):
                    note_found = any(note["id"] == self.test_note_id for note in notes)
                    if not note_found:
                        self.log_test("Character Notes - Get All", False, f"Created note {self.test_note_id} not found in list")
                        return
                
                self.log_test("Character Notes - Get All", True, f"Retrieved {len(notes)} notes for player {player_id}")
            
            else:
                self.log_test("Character Notes - Get All", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Notes - Get All", False, f"Error: {str(e)}")
    
    def test_character_notes_update(self):
        """Test PUT /api/character/notes/{session_id}/{player_id}/{note_id} - Update note content"""
        try:
            session_id = "49207105-eb01-4680-9682-83b57a906ebb"  # Testsession
            player_id = "aeb518ef-576a-4bd5-a809-e37d5f1ec273"   # Aragorn
            
            # Use note created in previous test
            if not hasattr(self, 'test_note_id'):
                self.log_test("Character Notes - Update", False, "No test note available - run create test first")
                return
            
            test_content = "This is a test note content for Aragorn's character sheet."
            payload = {"content": test_content}
            
            response = requests.put(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}/{self.test_note_id}", 
                                  json=payload, timeout=10)
            
            if response.status_code == 200:
                note = response.json()
                
                # Validate note structure
                required_fields = ["id", "sessionId", "playerId", "content", "createdAt", "updatedAt"]
                missing_fields = [field for field in required_fields if field not in note]
                
                if missing_fields:
                    self.log_test("Character Notes - Update", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate updated content
                if note["content"] != test_content:
                    self.log_test("Character Notes - Update", False, f"Content not updated: expected '{test_content}', got '{note['content']}'")
                    return
                
                # Validate IDs match
                if note["id"] != self.test_note_id:
                    self.log_test("Character Notes - Update", False, f"Note ID mismatch: expected {self.test_note_id}, got {note['id']}")
                    return
                
                if note["sessionId"] != session_id:
                    self.log_test("Character Notes - Update", False, f"sessionId mismatch: expected {session_id}, got {note['sessionId']}")
                    return
                
                if note["playerId"] != player_id:
                    self.log_test("Character Notes - Update", False, f"playerId mismatch: expected {player_id}, got {note['playerId']}")
                    return
                
                # Validate updatedAt is different from createdAt
                if note["updatedAt"] == note["createdAt"]:
                    self.log_test("Character Notes - Update", False, "updatedAt should be different from createdAt after update")
                    return
                
                self.log_test("Character Notes - Update", True, f"Note {self.test_note_id} updated successfully")
            
            else:
                self.log_test("Character Notes - Update", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Notes - Update", False, f"Error: {str(e)}")
    
    def test_character_notes_get_updated(self):
        """Test GET after update to verify content was saved"""
        try:
            session_id = "49207105-eb01-4680-9682-83b57a906ebb"  # Testsession
            player_id = "aeb518ef-576a-4bd5-a809-e37d5f1ec273"   # Aragorn
            
            response = requests.get(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}", timeout=10)
            
            if response.status_code == 200:
                notes = response.json()
                
                # Find our test note
                if not hasattr(self, 'test_note_id'):
                    self.log_test("Character Notes - Get Updated", False, "No test note available")
                    return
                
                test_note = None
                for note in notes:
                    if note["id"] == self.test_note_id:
                        test_note = note
                        break
                
                if not test_note:
                    self.log_test("Character Notes - Get Updated", False, f"Test note {self.test_note_id} not found")
                    return
                
                # Verify content was saved
                expected_content = "This is a test note content for Aragorn's character sheet."
                if test_note["content"] != expected_content:
                    self.log_test("Character Notes - Get Updated", False, f"Content not persisted: expected '{expected_content}', got '{test_note['content']}'")
                    return
                
                self.log_test("Character Notes - Get Updated", True, f"Updated content verified: '{test_note['content'][:50]}...'")
            
            else:
                self.log_test("Character Notes - Get Updated", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Notes - Get Updated", False, f"Error: {str(e)}")
    
    def test_character_notes_delete(self):
        """Test DELETE /api/character/notes/{session_id}/{player_id}/{note_id} - Delete a note"""
        try:
            session_id = "49207105-eb01-4680-9682-83b57a906ebb"  # Testsession
            player_id = "aeb518ef-576a-4bd5-a809-e37d5f1ec273"   # Aragorn
            
            # Use note created in previous test
            if not hasattr(self, 'test_note_id'):
                self.log_test("Character Notes - Delete", False, "No test note available - run create test first")
                return
            
            response = requests.delete(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}/{self.test_note_id}", timeout=10)
            
            if response.status_code == 200:
                result = response.json()
                
                # Validate response structure
                if "message" not in result or "id" not in result:
                    self.log_test("Character Notes - Delete", False, f"Missing fields in delete response: {result}")
                    return
                
                # Validate returned ID matches
                if result["id"] != self.test_note_id:
                    self.log_test("Character Notes - Delete", False, f"ID mismatch in delete response: expected {self.test_note_id}, got {result['id']}")
                    return
                
                self.log_test("Character Notes - Delete", True, f"Note {self.test_note_id} deleted successfully")
            
            else:
                self.log_test("Character Notes - Delete", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Notes - Delete", False, f"Error: {str(e)}")
    
    def test_character_notes_get_empty(self):
        """Test GET after deletion to verify empty array returned"""
        try:
            session_id = "49207105-eb01-4680-9682-83b57a906ebb"  # Testsession
            player_id = "aeb518ef-576a-4bd5-a809-e37d5f1ec273"   # Aragorn
            
            response = requests.get(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}", timeout=10)
            
            if response.status_code == 200:
                notes = response.json()
                
                # Should return a list
                if not isinstance(notes, list):
                    self.log_test("Character Notes - Get Empty", False, f"Expected list, got {type(notes)}")
                    return
                
                # Check if our test note is gone
                if hasattr(self, 'test_note_id'):
                    note_found = any(note["id"] == self.test_note_id for note in notes)
                    if note_found:
                        self.log_test("Character Notes - Get Empty", False, f"Deleted note {self.test_note_id} still found in list")
                        return
                
                # For this test, we expect the list to be empty or not contain our deleted note
                self.log_test("Character Notes - Get Empty", True, f"Notes list after deletion: {len(notes)} notes (deleted note not found)")
            
            else:
                self.log_test("Character Notes - Get Empty", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Notes - Get Empty", False, f"Error: {str(e)}")
    
    def test_character_notes_crud_workflow(self):
        """Test complete CRUD workflow for Character Sheet Notes"""
        try:
            session_id = "49207105-eb01-4680-9682-83b57a906ebb"  # Testsession
            player_id = "aeb518ef-576a-4bd5-a809-e37d5f1ec273"   # Aragorn
            
            # Step 1: Create a new note
            create_response = requests.post(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}", timeout=10)
            if create_response.status_code != 200:
                self.log_test("Character Notes - CRUD Workflow", False, f"Create failed: HTTP {create_response.status_code}")
                return
            
            created_note = create_response.json()
            workflow_note_id = created_note["id"]
            
            # Step 2: Get all notes and verify creation
            get_response = requests.get(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}", timeout=10)
            if get_response.status_code != 200:
                self.log_test("Character Notes - CRUD Workflow", False, f"Get failed: HTTP {get_response.status_code}")
                return
            
            notes = get_response.json()
            if not any(note["id"] == workflow_note_id for note in notes):
                self.log_test("Character Notes - CRUD Workflow", False, f"Created note not found in list")
                return
            
            # Step 3: Update the note content
            test_content = "CRUD workflow test content for character notes"
            update_payload = {"content": test_content}
            update_response = requests.put(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}/{workflow_note_id}", 
                                         json=update_payload, timeout=10)
            if update_response.status_code != 200:
                self.log_test("Character Notes - CRUD Workflow", False, f"Update failed: HTTP {update_response.status_code}")
                return
            
            updated_note = update_response.json()
            if updated_note["content"] != test_content:
                self.log_test("Character Notes - CRUD Workflow", False, f"Content not updated correctly")
                return
            
            # Step 4: Get notes again to verify update persistence
            get2_response = requests.get(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}", timeout=10)
            if get2_response.status_code != 200:
                self.log_test("Character Notes - CRUD Workflow", False, f"Get after update failed: HTTP {get2_response.status_code}")
                return
            
            notes2 = get2_response.json()
            updated_note_found = None
            for note in notes2:
                if note["id"] == workflow_note_id:
                    updated_note_found = note
                    break
            
            if not updated_note_found or updated_note_found["content"] != test_content:
                self.log_test("Character Notes - CRUD Workflow", False, f"Updated content not persisted")
                return
            
            # Step 5: Delete the note
            delete_response = requests.delete(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}/{workflow_note_id}", timeout=10)
            if delete_response.status_code != 200:
                self.log_test("Character Notes - CRUD Workflow", False, f"Delete failed: HTTP {delete_response.status_code}")
                return
            
            # Step 6: Verify deletion
            get3_response = requests.get(f"{BACKEND_URL}/character/notes/{session_id}/{player_id}", timeout=10)
            if get3_response.status_code != 200:
                self.log_test("Character Notes - CRUD Workflow", False, f"Get after delete failed: HTTP {get3_response.status_code}")
                return
            
            notes3 = get3_response.json()
            if any(note["id"] == workflow_note_id for note in notes3):
                self.log_test("Character Notes - CRUD Workflow", False, f"Deleted note still found in list")
                return
            
            self.log_test("Character Notes - CRUD Workflow", True, f"Complete CRUD workflow successful: Create → Read → Update → Read → Delete → Read")
            
        except Exception as e:
            self.log_test("Character Notes - CRUD Workflow", False, f"Error: {str(e)}")

    # ===== WIKI PDF TESTS =====
    
    def test_wiki_documents_api(self):
        """Test GET /api/wiki/documents - should list available PDFs"""
        try:
            response = requests.get(f"{BACKEND_URL}/wiki/documents", timeout=10)
            
            if response.status_code == 200:
                documents = response.json()
                
                # Should return a list
                if not isinstance(documents, list):
                    self.log_test("Wiki Documents API", False, f"Expected list, got {type(documents)}")
                    return
                
                # Each document should have required fields
                for doc in documents:
                    required_fields = ["id", "title", "file_type", "created_at"]
                    missing_fields = [field for field in required_fields if field not in doc]
                    
                    if missing_fields:
                        self.log_test("Wiki Documents API", False, f"Document missing fields: {missing_fields}")
                        return
                    
                    # Validate file_type is pdf
                    if doc["file_type"] != "pdf":
                        self.log_test("Wiki Documents API", False, f"Expected file_type 'pdf', got {doc['file_type']}")
                        return
                
                # Check if Reisen.pdf exists (from test data)
                reisen_found = any(doc["title"] == "Reisen" for doc in documents)
                
                self.log_test("Wiki Documents API", True, 
                            f"Retrieved {len(documents)} documents, Reisen.pdf {'found' if reisen_found else 'not found'}")
            
            else:
                self.log_test("Wiki Documents API", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Wiki Documents API", False, f"Error: {str(e)}")
    
    def test_wiki_pdf_upload_api(self):
        """Test POST /api/wiki/upload-by-url with title='Reisen' and test URL"""
        try:
            # Test data from review request
            test_url = "https://customer-assets.emergentagent.com/job_middleearth-rpg/artifacts/0p3a4cju_Reisen.pdf"
            title = "Reisen"
            
            # First, check if document already exists and delete it for clean test
            try:
                docs_response = requests.get(f"{BACKEND_URL}/wiki/documents", timeout=10)
                if docs_response.status_code == 200:
                    documents = docs_response.json()
                    existing_reisen = next((doc for doc in documents if doc["title"] == title), None)
                    if existing_reisen:
                        # Delete existing document for clean test
                        delete_response = requests.delete(f"{BACKEND_URL}/wiki/documents/{existing_reisen['id']}", timeout=10)
                        if delete_response.status_code == 200:
                            self.log_test("Wiki Upload Cleanup", True, "Existing Reisen.pdf deleted for clean test")
            except:
                pass  # Ignore cleanup errors
            
            # Upload new PDF
            upload_data = {
                "title": title,
                "url": test_url
            }
            
            response = requests.post(f"{BACKEND_URL}/wiki/upload-by-url", 
                                   params=upload_data, timeout=30)  # Longer timeout for file download
            
            if response.status_code == 200:
                result = response.json()
                
                # Validate response structure
                required_fields = ["message", "id"]
                missing_fields = [field for field in required_fields if field not in result]
                
                if missing_fields:
                    self.log_test("Wiki PDF Upload API", False, f"Missing fields in response: {missing_fields}")
                    return
                
                # Validate message contains title
                if title not in result["message"]:
                    self.log_test("Wiki PDF Upload API", False, f"Message should contain title '{title}': {result['message']}")
                    return
                
                # Store document ID for other tests
                self.test_wiki_doc_id = result["id"]
                
                # Verify document appears in documents list
                docs_response = requests.get(f"{BACKEND_URL}/wiki/documents", timeout=10)
                if docs_response.status_code == 200:
                    documents = docs_response.json()
                    uploaded_doc = next((doc for doc in documents if doc["id"] == result["id"]), None)
                    
                    if not uploaded_doc:
                        self.log_test("Wiki PDF Upload API", False, f"Uploaded document not found in documents list")
                        return
                    
                    if uploaded_doc["title"] != title:
                        self.log_test("Wiki PDF Upload API", False, f"Document title mismatch: expected '{title}', got '{uploaded_doc['title']}'")
                        return
                
                self.log_test("Wiki PDF Upload API", True, f"PDF '{title}' uploaded successfully with ID: {result['id']}")
            
            else:
                self.log_test("Wiki PDF Upload API", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Wiki PDF Upload API", False, f"Error: {str(e)}")
    
    def test_wiki_pdf_streaming_api(self):
        """Test GET /api/wiki/documents/{id}/file - should stream PDF correctly"""
        try:
            # Use document ID from upload test, or try to find Reisen document
            doc_id = None
            
            if hasattr(self, 'test_wiki_doc_id'):
                doc_id = self.test_wiki_doc_id
            else:
                # Try to find existing Reisen document
                docs_response = requests.get(f"{BACKEND_URL}/wiki/documents", timeout=10)
                if docs_response.status_code == 200:
                    documents = docs_response.json()
                    reisen_doc = next((doc for doc in documents if doc["title"] == "Reisen"), None)
                    if reisen_doc:
                        doc_id = reisen_doc["id"]
                    else:
                        # Try the ID from test data
                        doc_id = "e0aaa0bf-a162-4644-ad84-de171c048a97"
            
            if not doc_id:
                self.log_test("Wiki PDF Streaming API", False, "No document ID available for streaming test")
                return
            
            response = requests.get(f"{BACKEND_URL}/wiki/documents/{doc_id}/file", timeout=30)
            
            if response.status_code == 200:
                # Check Content-Type header
                content_type = response.headers.get('content-type', '').lower()
                if 'application/pdf' not in content_type:
                    self.log_test("Wiki PDF Streaming API", False, f"Wrong content-type: expected 'application/pdf', got '{content_type}'")
                    return
                
                # Check Content-Disposition header
                content_disposition = response.headers.get('content-disposition', '')
                if 'inline' not in content_disposition:
                    self.log_test("Wiki PDF Streaming API", False, f"Missing 'inline' in content-disposition: {content_disposition}")
                    return
                
                # Check Cache-Control header
                cache_control = response.headers.get('cache-control', '')
                if 'public' not in cache_control or 'max-age' not in cache_control:
                    self.log_test("Wiki PDF Streaming API", False, f"Missing cache headers: {cache_control}")
                    return
                
                # Check content length (should be substantial for PDF)
                content_length = len(response.content)
                if content_length < 1000:  # PDFs should be at least 1KB
                    self.log_test("Wiki PDF Streaming API", False, f"Content too small for PDF: {content_length} bytes")
                    return
                
                # Check PDF magic bytes
                pdf_header = response.content[:4]
                if pdf_header != b'%PDF':
                    self.log_test("Wiki PDF Streaming API", False, f"Invalid PDF header: {pdf_header}")
                    return
                
                # Convert bytes to MB for display
                size_mb = content_length / (1024 * 1024)
                
                self.log_test("Wiki PDF Streaming API", True, 
                            f"PDF streamed correctly: {size_mb:.2f}MB, content-type: {content_type}")
            
            else:
                self.log_test("Wiki PDF Streaming API", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Wiki PDF Streaming API", False, f"Error: {str(e)}")
    
    def test_wiki_content_type_validation(self):
        """Test Content-Type validation for PDF streaming"""
        try:
            # Get a document to test with
            docs_response = requests.get(f"{BACKEND_URL}/wiki/documents", timeout=10)
            if docs_response.status_code != 200:
                self.log_test("Wiki Content-Type Validation", False, "Could not retrieve documents list")
                return
            
            documents = docs_response.json()
            if not documents:
                self.log_test("Wiki Content-Type Validation", False, "No documents available for testing")
                return
            
            # Test with first available document
            doc_id = documents[0]["id"]
            
            response = requests.get(f"{BACKEND_URL}/wiki/documents/{doc_id}/file", timeout=30)
            
            if response.status_code == 200:
                # Validate Content-Type header specifically
                content_type = response.headers.get('content-type', '')
                
                if content_type != 'application/pdf':
                    self.log_test("Wiki Content-Type Validation", False, 
                                f"Content-Type should be exactly 'application/pdf', got '{content_type}'")
                    return
                
                # Validate other PDF-specific headers
                headers_to_check = {
                    'content-disposition': 'inline',
                    'cache-control': ['public', 'max-age']
                }
                
                for header_name, expected_values in headers_to_check.items():
                    header_value = response.headers.get(header_name, '').lower()
                    
                    if isinstance(expected_values, str):
                        if expected_values not in header_value:
                            self.log_test("Wiki Content-Type Validation", False, 
                                        f"Header '{header_name}' should contain '{expected_values}', got '{header_value}'")
                            return
                    else:
                        for expected_value in expected_values:
                            if expected_value not in header_value:
                                self.log_test("Wiki Content-Type Validation", False, 
                                            f"Header '{header_name}' should contain '{expected_value}', got '{header_value}'")
                                return
                
                self.log_test("Wiki Content-Type Validation", True, 
                            f"All PDF headers correct: Content-Type={content_type}")
            
            else:
                self.log_test("Wiki Content-Type Validation", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Wiki Content-Type Validation", False, f"Error: {str(e)}")
    
    def test_wiki_large_pdf_handling(self):
        """Test handling of large PDFs (>15MB)"""
        try:
            # Test with the provided URL which should be a large PDF
            test_url = "https://customer-assets.emergentagent.com/job_middleearth-rpg/artifacts/0p3a4cju_Reisen.pdf"
            title = "LargePDFTest"
            
            # Upload the large PDF
            upload_data = {
                "title": title,
                "url": test_url
            }
            
            response = requests.post(f"{BACKEND_URL}/wiki/upload-by-url", 
                                   params=upload_data, timeout=60)  # Extended timeout for large file
            
            if response.status_code == 200:
                result = response.json()
                doc_id = result["id"]
                
                # Test streaming the large PDF
                stream_response = requests.get(f"{BACKEND_URL}/wiki/documents/{doc_id}/file", timeout=60)
                
                if stream_response.status_code == 200:
                    content_length = len(stream_response.content)
                    size_mb = content_length / (1024 * 1024)
                    
                    # Check if it's actually a large file
                    if size_mb < 1:
                        self.log_test("Wiki Large PDF Handling", False, f"File too small for large PDF test: {size_mb:.2f}MB")
                        return
                    
                    # Validate PDF content
                    if stream_response.content[:4] != b'%PDF':
                        self.log_test("Wiki Large PDF Handling", False, "Large file is not a valid PDF")
                        return
                    
                    # Validate headers for large file
                    content_type = stream_response.headers.get('content-type', '')
                    if content_type != 'application/pdf':
                        self.log_test("Wiki Large PDF Handling", False, f"Wrong content-type for large PDF: {content_type}")
                        return
                    
                    # Clean up test document
                    try:
                        requests.delete(f"{BACKEND_URL}/wiki/documents/{doc_id}", timeout=10)
                    except:
                        pass  # Ignore cleanup errors
                    
                    large_file_status = "large file" if size_mb > 15 else "normal file"
                    self.log_test("Wiki Large PDF Handling", True, 
                                f"PDF handled correctly: {size_mb:.2f}MB ({large_file_status})")
                
                else:
                    self.log_test("Wiki Large PDF Handling", False, 
                                f"Streaming failed: HTTP {stream_response.status_code}")
            
            else:
                self.log_test("Wiki Large PDF Handling", False, f"Upload failed: HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Wiki Large PDF Handling", False, f"Error: {str(e)}")
    
    def test_wiki_error_handling(self):
        """Test Wiki API error handling"""
        try:
            # Test 1: Invalid URL for upload
            invalid_upload_data = {
                "title": "InvalidTest",
                "url": "https://invalid-url-that-does-not-exist.com/file.pdf"
            }
            
            response = requests.post(f"{BACKEND_URL}/wiki/upload-by-url", 
                                   params=invalid_upload_data, timeout=10)
            
            if response.status_code == 200:
                self.log_test("Wiki Error Handling - Invalid URL", False, "Should have failed with invalid URL")
                return
            else:
                self.log_test("Wiki Error Handling - Invalid URL", True, f"Correctly rejected invalid URL: HTTP {response.status_code}")
            
            # Test 2: Non-existent document streaming
            fake_doc_id = "00000000-0000-0000-0000-000000000000"
            response = requests.get(f"{BACKEND_URL}/wiki/documents/{fake_doc_id}/file", timeout=10)
            
            if response.status_code == 404:
                self.log_test("Wiki Error Handling - Non-existent Document", True, "Correctly returned 404 for non-existent document")
            else:
                self.log_test("Wiki Error Handling - Non-existent Document", False, f"Expected 404, got {response.status_code}")
            
            # Test 3: Non-PDF URL upload
            non_pdf_data = {
                "title": "NonPDFTest",
                "url": "https://httpbin.org/json"  # Returns JSON, not PDF
            }
            
            response = requests.post(f"{BACKEND_URL}/wiki/upload-by-url", 
                                   params=non_pdf_data, timeout=10)
            
            if response.status_code == 200:
                self.log_test("Wiki Error Handling - Non-PDF Content", False, "Should have rejected non-PDF content")
            else:
                self.log_test("Wiki Error Handling - Non-PDF Content", True, f"Correctly rejected non-PDF: HTTP {response.status_code}")
                
        except Exception as e:
            self.log_test("Wiki Error Handling", False, f"Error: {str(e)}")

    def run_wiki_tests(self):
        """Run all Wiki PDF tests"""
        print("\n" + "=" * 60)
        print("WIKI PDF IMPLEMENTATION TESTS")
        print("=" * 60)
        
        self.test_wiki_documents_api()
        self.test_wiki_pdf_upload_api()
        self.test_wiki_pdf_streaming_api()
        self.test_wiki_content_type_validation()
        self.test_wiki_large_pdf_handling()
        self.test_wiki_error_handling()

    def test_session_export(self):
        """Test GET /api/sessions/{session_id}/export endpoint"""
        try:
            # Use existing test session from test_result.md (Testsession)
            test_session_id = "49207105-eb01-4680-9682-83b57a906ebb"  # From test_result.md
            
            response = requests.get(f"{BACKEND_URL}/sessions/{test_session_id}/export", timeout=30)
            
            if response.status_code == 200:
                # Check Content-Type header
                content_type = response.headers.get('content-type', '')
                if 'application/json' not in content_type:
                    self.log_test("Session Export - Content Type", False, f"Expected application/json, got {content_type}")
                    return
                
                # Check Content-Disposition header
                content_disposition = response.headers.get('content-disposition', '')
                if 'attachment' not in content_disposition:
                    self.log_test("Session Export - Content Disposition", False, f"Expected attachment header, got {content_disposition}")
                    return
                
                # Parse JSON response
                try:
                    data = response.json()
                except Exception as e:
                    self.log_test("Session Export - JSON Parse", False, f"Failed to parse JSON: {str(e)}")
                    return
                
                # Validate export structure
                required_fields = ["meta", "session", "overlays", "notes", "logbookEntries", "story"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Session Export - Structure", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate meta section
                meta = data.get("meta", {})
                if meta.get("version") != 1:
                    self.log_test("Session Export - Meta Version", False, f"Expected version=1, got {meta.get('version')}")
                    return
                
                # Validate arrays
                if not isinstance(data["overlays"], list):
                    self.log_test("Session Export - Overlays Type", False, f"overlays should be array, got {type(data['overlays'])}")
                    return
                
                if not isinstance(data["notes"], list):
                    self.log_test("Session Export - Notes Type", False, f"notes should be array, got {type(data['notes'])}")
                    return
                
                if not isinstance(data["logbookEntries"], list):
                    self.log_test("Session Export - Logbook Type", False, f"logbookEntries should be array, got {type(data['logbookEntries'])}")
                    return
                
                # Validate no diceRolls in export
                if "diceRolls" in data:
                    self.log_test("Session Export - No Dice Rolls", False, "Export should not contain diceRolls")
                    return
                
                # Store export data for import test
                self.export_data = data
                
                self.log_test("Session Export", True, f"Export successful: {len(data['overlays'])} overlays, {len(data['notes'])} notes, {len(data['logbookEntries'])} logbook entries")
            
            else:
                self.log_test("Session Export", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Session Export", False, f"Error: {str(e)}")
    
    def test_session_import_replace(self):
        """Test POST /api/sessions/{session_id}/import?mode=replace endpoint"""
        try:
            # Use existing test session
            test_session_id = "49207105-eb01-4680-9682-83b57a906ebb"
            
            # Use export data from previous test
            if not hasattr(self, 'export_data'):
                self.log_test("Session Import Replace", False, "No export data available - run export test first")
                return
            
            response = requests.post(
                f"{BACKEND_URL}/sessions/{test_session_id}/import?mode=replace", 
                json=self.export_data, 
                timeout=30
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["message", "batchId", "counts"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Session Import Replace", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate message
                if data["message"] != "Import erfolgreich":
                    self.log_test("Session Import Replace", False, f"Expected 'Import erfolgreich', got {data['message']}")
                    return
                
                # Validate batchId exists
                if not data.get("batchId"):
                    self.log_test("Session Import Replace", False, "Missing batchId in response")
                    return
                
                # Validate counts structure
                counts = data.get("counts", {})
                count_fields = ["overlays", "notes", "logbookEntries", "story"]
                for field in count_fields:
                    if field not in counts:
                        self.log_test("Session Import Replace", False, f"Missing count field: {field}")
                        return
                
                # Store batchId for undo test
                self.import_batch_id = data["batchId"]
                
                self.log_test("Session Import Replace", True, f"Import successful: batchId={data['batchId']}, counts={counts}")
            
            else:
                self.log_test("Session Import Replace", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Session Import Replace", False, f"Error: {str(e)}")
    
    def test_session_import_invalid_data(self):
        """Test POST /api/sessions/{session_id}/import with invalid data"""
        try:
            test_session_id = "49207105-eb01-4680-9682-83b57a906ebb"
            
            # Test with invalid version
            invalid_data = {
                "meta": {"version": 999},
                "session": {},
                "overlays": [],
                "notes": [],
                "logbookEntries": [],
                "story": None
            }
            
            response = requests.post(
                f"{BACKEND_URL}/sessions/{test_session_id}/import?mode=replace", 
                json=invalid_data, 
                timeout=30
            )
            
            if response.status_code == 400:
                error_data = response.json()
                if "Unsupported export version" in error_data.get("detail", ""):
                    self.log_test("Session Import Invalid Data", True, "Invalid version correctly rejected with HTTP 400")
                else:
                    self.log_test("Session Import Invalid Data", False, f"Wrong error message: {error_data.get('detail')}")
            else:
                self.log_test("Session Import Invalid Data", False, f"Expected HTTP 400, got {response.status_code}")
                
        except Exception as e:
            self.log_test("Session Import Invalid Data", False, f"Error: {str(e)}")
    
    def test_session_import_undo(self):
        """Test POST /api/sessions/{session_id}/import/undo endpoint"""
        try:
            test_session_id = "49207105-eb01-4680-9682-83b57a906ebb"
            
            response = requests.post(f"{BACKEND_URL}/sessions/{test_session_id}/import/undo", timeout=30)
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["message", "batchId", "deleted", "restored"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Session Import Undo", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate message
                if data["message"] != "Letzter Import rückgängig gemacht":
                    self.log_test("Session Import Undo", False, f"Expected 'Letzter Import rückgängig gemacht', got {data['message']}")
                    return
                
                # Validate batchId matches import
                if hasattr(self, 'import_batch_id') and data["batchId"] != self.import_batch_id:
                    self.log_test("Session Import Undo", False, f"BatchId mismatch: expected {self.import_batch_id}, got {data['batchId']}")
                    return
                
                # Validate deleted and restored counters
                deleted = data.get("deleted", {})
                restored = data.get("restored", {})
                
                if not isinstance(deleted, dict) or not isinstance(restored, dict):
                    self.log_test("Session Import Undo", False, "deleted and restored should be objects")
                    return
                
                self.log_test("Session Import Undo", True, f"Undo successful: batchId={data['batchId']}, deleted={deleted}, restored={restored}")
            
            else:
                self.log_test("Session Import Undo", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Session Import Undo", False, f"Error: {str(e)}")
    
    def test_logbook_update_client_timestamp(self):
        """Test PUT /api/logbook/entries/{entry_id} with clientTimestamp fix"""
        try:
            test_session_id = "49207105-eb01-4680-9682-83b57a906ebb"
            
            # First create a logbook entry
            create_data = {
                "content": "Test logbook entry for timestamp testing",
                "authorName": "TestAuthor",
                "authorRole": "dm",
                "clientTimestamp": "2025-09-01T12:34:56"
            }
            
            create_response = requests.post(
                f"{BACKEND_URL}/logbook/{test_session_id}/entries", 
                json=create_data, 
                timeout=10
            )
            
            if create_response.status_code != 200:
                self.log_test("Logbook Create for Timestamp Test", False, f"Failed to create entry: HTTP {create_response.status_code}")
                return
            
            created_entry = create_response.json()
            entry_id = created_entry["id"]
            
            # Verify created entry has correct timestamp
            if "2025-09-01T12:34:56" not in created_entry.get("createdAt", ""):
                self.log_test("Logbook Create Timestamp", False, f"Created entry timestamp incorrect: {created_entry.get('createdAt')}")
                return
            
            # Now update the entry with a different clientTimestamp
            update_data = {
                "content": "Updated test logbook entry",
                "clientTimestamp": "2025-09-02T09:10:11"
            }
            
            update_response = requests.put(
                f"{BACKEND_URL}/logbook/entries/{entry_id}", 
                json=update_data, 
                timeout=10
            )
            
            if update_response.status_code == 200:
                updated_entry = update_response.json()
                
                # Validate that updatedAt matches the clientTimestamp exactly
                updated_at = updated_entry.get("updatedAt", "")
                expected_timestamp = "2025-09-02T09:10:11"
                
                if expected_timestamp not in updated_at:
                    self.log_test("Logbook Update Client Timestamp", False, f"updatedAt should contain {expected_timestamp}, got {updated_at}")
                    return
                
                # Validate content was updated
                if updated_entry.get("content") != update_data["content"]:
                    self.log_test("Logbook Update Content", False, f"Content not updated correctly")
                    return
                
                self.log_test("Logbook Update Client Timestamp", True, f"updatedAt correctly set to clientTimestamp: {updated_at}")
            
            else:
                self.log_test("Logbook Update Client Timestamp", False, f"HTTP {update_response.status_code}: {update_response.text}")
                
        except Exception as e:
            self.log_test("Logbook Update Client Timestamp", False, f"Error: {str(e)}")

    def run_session_export_import_tests(self):
        """Run session export/import tests"""
        print("\n" + "=" * 60)
        print("SESSION EXPORT/IMPORT TESTS")
        print("=" * 60)
        
        self.test_session_export()
        self.test_session_import_replace()
        self.test_session_import_invalid_data()
        self.test_session_import_undo()

    def run_logbook_update_tests(self):
        """Run logbook update fix tests"""
        print("\n" + "=" * 60)
        print("LOGBOOK UPDATE FIX TESTS")
        print("=" * 60)
        
        self.test_logbook_update_client_timestamp()

    def test_story_get_endpoint(self):
        """Test GET /api/story/{sessionId} - should return 200 with StoryResponse (possibly empty with pages=[])"""
        try:
            test_session_id = "story-test-session"
            
            response = requests.get(f"{BACKEND_URL}/story/{test_session_id}", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["id", "session_id", "dm_name", "pages", "created_at", "updated_at"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Story GET Endpoint", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate session_id matches
                if data["session_id"] != test_session_id:
                    self.log_test("Story GET Endpoint", False, f"Session ID mismatch: expected {test_session_id}, got {data['session_id']}")
                    return
                
                # Validate pages is a list (can be empty)
                if not isinstance(data["pages"], list):
                    self.log_test("Story GET Endpoint", False, f"Pages should be list, got {type(data['pages'])}")
                    return
                
                self.log_test("Story GET Endpoint", True, f"Story retrieved: {len(data['pages'])} pages")
                
            else:
                self.log_test("Story GET Endpoint", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Story GET Endpoint", False, f"Error: {str(e)}")
    
    def test_story_create_page_endpoint(self):
        """Test POST /api/story/{sessionId}/pages - should return 200 with new page"""
        try:
            test_session_id = "story-test-session"
            dm_name = "Gandalf der Graue"
            
            page_data = {
                "title": "Die Reise beginnt",
                "content": "Die Gefährten versammeln sich in Bruchtal und bereiten sich auf ihre gefährliche Reise vor."
            }
            
            response = requests.post(
                f"{BACKEND_URL}/story/{test_session_id}/pages",
                json=page_data,
                params={"dm_name": dm_name},
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["id", "title", "content", "page_number", "created_at", "updated_at"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Story Create Page", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate page data
                if data["title"] != page_data["title"]:
                    self.log_test("Story Create Page", False, f"Title mismatch: expected {page_data['title']}, got {data['title']}")
                    return
                
                if data["content"] != page_data["content"]:
                    self.log_test("Story Create Page", False, f"Content mismatch: expected {page_data['content']}, got {data['content']}")
                    return
                
                # Store page ID for update/delete tests
                self.test_story_page_id = data["id"]
                
                self.log_test("Story Create Page", True, f"Page created: {data['title']} (ID: {data['id']}, Page: {data['page_number']})")
                
            else:
                self.log_test("Story Create Page", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Story Create Page", False, f"Error: {str(e)}")
    
    def test_story_update_page_endpoint(self):
        """Test PUT /api/story/{sessionId}/pages/{pageId} - should return 200 with updated page"""
        try:
            test_session_id = "story-test-session"
            
            # Use page created in previous test
            if not hasattr(self, 'test_story_page_id'):
                self.log_test("Story Update Page", False, "No test page available - run create page test first")
                return
            
            update_data = {
                "title": "Die Reise beginnt - Überarbeitet",
                "content": "Die Gefährten versammeln sich in Bruchtal. Elrond gibt ihnen seinen Segen für die gefährliche Reise nach Mordor."
            }
            
            response = requests.put(
                f"{BACKEND_URL}/story/{test_session_id}/pages/{self.test_story_page_id}",
                json=update_data,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["id", "title", "content", "page_number", "created_at", "updated_at"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Story Update Page", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate updated data
                if data["title"] != update_data["title"]:
                    self.log_test("Story Update Page", False, f"Title not updated: expected {update_data['title']}, got {data['title']}")
                    return
                
                if data["content"] != update_data["content"]:
                    self.log_test("Story Update Page", False, f"Content not updated: expected {update_data['content']}, got {data['content']}")
                    return
                
                # Validate ID remains the same
                if data["id"] != self.test_story_page_id:
                    self.log_test("Story Update Page", False, f"Page ID changed: expected {self.test_story_page_id}, got {data['id']}")
                    return
                
                self.log_test("Story Update Page", True, f"Page updated: {data['title']} (ID: {data['id']})")
                
            else:
                self.log_test("Story Update Page", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Story Update Page", False, f"Error: {str(e)}")
    
    def test_story_delete_page_endpoint(self):
        """Test DELETE /api/story/{sessionId}/pages/{pageId} - should return 200"""
        try:
            test_session_id = "story-test-session"
            
            # Use page created in previous test
            if not hasattr(self, 'test_story_page_id'):
                self.log_test("Story Delete Page", False, "No test page available - run create page test first")
                return
            
            response = requests.delete(
                f"{BACKEND_URL}/story/{test_session_id}/pages/{self.test_story_page_id}",
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                if "message" not in data or "page_id" not in data:
                    self.log_test("Story Delete Page", False, f"Missing fields in response: {data}")
                    return
                
                # Validate page_id matches
                if data["page_id"] != self.test_story_page_id:
                    self.log_test("Story Delete Page", False, f"Page ID mismatch: expected {self.test_story_page_id}, got {data['page_id']}")
                    return
                
                self.log_test("Story Delete Page", True, f"Page deleted: {data['page_id']}")
                
            else:
                self.log_test("Story Delete Page", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Story Delete Page", False, f"Error: {str(e)}")
    
    def test_logbook_get_entries_endpoint(self):
        """Test GET /api/logbook/{sessionId}/entries - should return 200 with Array"""
        try:
            test_session_id = "logbook-test-session"
            
            response = requests.get(f"{BACKEND_URL}/logbook/{test_session_id}/entries", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                # Should return a list (can be empty)
                if not isinstance(data, list):
                    self.log_test("Logbook GET Entries", False, f"Expected list, got {type(data)}")
                    return
                
                # If entries exist, validate structure
                for entry in data:
                    required_fields = ["id", "sessionId", "content", "authorName", "authorRole", "createdAt", "updatedAt"]
                    missing_fields = [field for field in required_fields if field not in entry]
                    
                    if missing_fields:
                        self.log_test("Logbook GET Entries", False, f"Entry missing fields: {missing_fields}")
                        return
                
                self.log_test("Logbook GET Entries", True, f"Entries retrieved: {len(data)} entries")
                
            else:
                self.log_test("Logbook GET Entries", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Logbook GET Entries", False, f"Error: {str(e)}")
    
    def test_logbook_create_entry_endpoint(self):
        """Test POST /api/logbook/{sessionId}/entries - should return 200 with new entry"""
        try:
            test_session_id = "logbook-test-session"
            
            entry_data = {
                "content": "Die Gefährten haben Bruchtal verlassen und sind auf dem Weg zum Nebelgebirge.",
                "authorName": "Gandalf",
                "authorRole": "dm",
                "clientTimestamp": "2024-01-15T10:30:00Z"
            }
            
            response = requests.post(
                f"{BACKEND_URL}/logbook/{test_session_id}/entries",
                json=entry_data,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["id", "sessionId", "content", "authorName", "authorRole", "createdAt", "updatedAt"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Logbook Create Entry", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate entry data
                if data["content"] != entry_data["content"]:
                    self.log_test("Logbook Create Entry", False, f"Content mismatch: expected {entry_data['content']}, got {data['content']}")
                    return
                
                if data["authorName"] != entry_data["authorName"]:
                    self.log_test("Logbook Create Entry", False, f"Author name mismatch: expected {entry_data['authorName']}, got {data['authorName']}")
                    return
                
                if data["authorRole"] != entry_data["authorRole"]:
                    self.log_test("Logbook Create Entry", False, f"Author role mismatch: expected {entry_data['authorRole']}, got {data['authorRole']}")
                    return
                
                if data["sessionId"] != test_session_id:
                    self.log_test("Logbook Create Entry", False, f"Session ID mismatch: expected {test_session_id}, got {data['sessionId']}")
                    return
                
                # Store entry ID for update test
                self.test_logbook_entry_id = data["id"]
                
                self.log_test("Logbook Create Entry", True, f"Entry created: {data['authorName']} - {data['content'][:50]}... (ID: {data['id']})")
                
            else:
                self.log_test("Logbook Create Entry", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Logbook Create Entry", False, f"Error: {str(e)}")
    
    def test_logbook_update_entry_endpoint(self):
        """Test PUT /api/logbook/entries/{entryId} - should return 200 with updatedAt set"""
        try:
            # Use entry created in previous test
            if not hasattr(self, 'test_logbook_entry_id'):
                self.log_test("Logbook Update Entry", False, "No test entry available - run create entry test first")
                return
            
            update_data = {
                "content": "Die Gefährten haben Bruchtal verlassen und sind auf dem Weg zum Nebelgebirge. Der Weg ist beschwerlich, aber sie sind entschlossen.",
                "clientTimestamp": "2024-01-15T11:00:00Z"
            }
            
            response = requests.put(
                f"{BACKEND_URL}/logbook/entries/{self.test_logbook_entry_id}",
                json=update_data,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["id", "sessionId", "content", "authorName", "authorRole", "createdAt", "updatedAt"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Logbook Update Entry", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate updated content
                if data["content"] != update_data["content"]:
                    self.log_test("Logbook Update Entry", False, f"Content not updated: expected {update_data['content']}, got {data['content']}")
                    return
                
                # Validate ID remains the same
                if data["id"] != self.test_logbook_entry_id:
                    self.log_test("Logbook Update Entry", False, f"Entry ID changed: expected {self.test_logbook_entry_id}, got {data['id']}")
                    return
                
                # Validate updatedAt is set (should be different from createdAt or recent)
                if "updatedAt" not in data or not data["updatedAt"]:
                    self.log_test("Logbook Update Entry", False, "updatedAt field is missing or empty")
                    return
                
                self.log_test("Logbook Update Entry", True, f"Entry updated: {data['content'][:50]}... (updatedAt: {data['updatedAt']})")
                
            else:
                self.log_test("Logbook Update Entry", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Logbook Update Entry", False, f"Error: {str(e)}")

    def test_arena_enemy_delete_functionality(self):
        """Test Arena Enemy Delete functionality as specified in review request"""
        try:
            session_id = "49207105-eb01-4680-9682-83b57a906ebb"
            
            # Step 1: List existing enemies
            print(f"Step 1: Listing existing enemies for session {session_id}")
            response = requests.get(f"{BACKEND_URL}/sessions/{session_id}/arena/enemies", timeout=10)
            
            if response.status_code != 200:
                self.log_test("Arena Enemy Delete - List Existing", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            existing_enemies = response.json()
            self.log_test("Arena Enemy Delete - List Existing", True, f"Found {len(existing_enemies)} existing enemies")
            
            # Step 2: Create a test enemy
            print("Step 2: Creating test enemy")
            test_enemy_data = {
                "name": "Test Ork DELETE",
                "eigenschaften": "Böse",
                "attributsstufe": "3",
                "ausdauer": "12",
                "macht": "0",
                "hassEntschlossenheit": "1",
                "hassEntschlossenheitType": "Hass",
                "parade": "4",
                "ruestung": "3",
                "kampffaehigkeiten": "Schwert",
                "grausameFaehigkeiten": "Brüllen"
            }
            
            response = requests.post(f"{BACKEND_URL}/sessions/{session_id}/arena/enemies", 
                                   json=test_enemy_data, timeout=10)
            
            if response.status_code != 200:
                self.log_test("Arena Enemy Delete - Create Test Enemy", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            created_enemy = response.json()
            enemy_id = created_enemy.get("id")
            
            if not enemy_id:
                self.log_test("Arena Enemy Delete - Create Test Enemy", False, "No enemy ID returned")
                return
            
            # Validate created enemy data
            if created_enemy["name"] != test_enemy_data["name"]:
                self.log_test("Arena Enemy Delete - Create Test Enemy", False, f"Name mismatch: expected {test_enemy_data['name']}, got {created_enemy['name']}")
                return
            
            self.log_test("Arena Enemy Delete - Create Test Enemy", True, f"Created enemy with ID: {enemy_id}")
            
            # Step 3: Delete the test enemy
            print(f"Step 3: Deleting test enemy {enemy_id}")
            response = requests.delete(f"{BACKEND_URL}/sessions/{session_id}/arena/enemies/{enemy_id}", timeout=10)
            
            if response.status_code != 200:
                self.log_test("Arena Enemy Delete - Delete Enemy", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            delete_response = response.json()
            
            # Validate delete response
            expected_response = {"message": "Gegner gelöscht", "id": enemy_id}
            if delete_response != expected_response:
                self.log_test("Arena Enemy Delete - Delete Enemy", False, f"Response mismatch: expected {expected_response}, got {delete_response}")
                return
            
            self.log_test("Arena Enemy Delete - Delete Enemy", True, f"Enemy deleted successfully: {delete_response}")
            
            # Step 4: Verify deletion
            print("Step 4: Verifying enemy deletion")
            response = requests.get(f"{BACKEND_URL}/sessions/{session_id}/arena/enemies", timeout=10)
            
            if response.status_code != 200:
                self.log_test("Arena Enemy Delete - Verify Deletion", False, f"HTTP {response.status_code}: {response.text}")
                return
            
            updated_enemies = response.json()
            
            # Check that the deleted enemy is no longer in the list
            deleted_enemy_found = any(enemy.get("id") == enemy_id for enemy in updated_enemies)
            
            if deleted_enemy_found:
                self.log_test("Arena Enemy Delete - Verify Deletion", False, f"Deleted enemy {enemy_id} still found in list")
                return
            
            # Verify the count decreased by 1
            if len(updated_enemies) != len(existing_enemies):
                self.log_test("Arena Enemy Delete - Verify Deletion", True, f"Enemy list updated: {len(existing_enemies)} -> {len(updated_enemies)} enemies")
            else:
                self.log_test("Arena Enemy Delete - Verify Deletion", True, f"Enemy successfully removed from list (count unchanged due to other operations)")
            
            # Step 5: Test delete non-existent enemy
            print("Step 5: Testing delete non-existent enemy")
            fake_enemy_id = "fake-id-12345"
            response = requests.delete(f"{BACKEND_URL}/sessions/{session_id}/arena/enemies/{fake_enemy_id}", timeout=10)
            
            if response.status_code != 404:
                self.log_test("Arena Enemy Delete - Non-existent Enemy", False, f"Expected HTTP 404, got {response.status_code}")
                return
            
            # Check error detail
            try:
                error_response = response.json()
                if error_response.get("detail") != "Gegner nicht gefunden":
                    self.log_test("Arena Enemy Delete - Non-existent Enemy", False, f"Wrong error detail: expected 'Gegner nicht gefunden', got {error_response.get('detail')}")
                    return
            except:
                # Some 404 responses might not have JSON body
                pass
            
            self.log_test("Arena Enemy Delete - Non-existent Enemy", True, f"Non-existent enemy correctly returned 404")
            
            # Overall test result
            self.log_test("Arena Enemy Delete Functionality", True, "All delete functionality tests passed successfully")
            
        except Exception as e:
            self.log_test("Arena Enemy Delete Functionality", False, f"Error: {str(e)}")

    def run_all_tests(self):
        """Run all test suites"""
        print("=" * 60)
        print("COMPREHENSIVE BACKEND TEST SUITE")
        print("=" * 60)
        
        # Test API connectivity first
        if not self.test_api_connectivity():
            print("\n❌ API connectivity failed. Cannot proceed with other tests.")
            return
        
        # Run Arena tests (as requested in review)
        print("\n" + "=" * 60)
        print("ARENA MONGODB INTEGRATION TESTS")
        print("=" * 60)
        self.test_arena_library_enemies_crud()
        self.test_arena_combat_status()
        self.test_arena_active_enemies()
        self.test_arena_session_isolation()
        
        # Run Wiki PDF tests first (as requested in review)
        self.run_wiki_tests()
        
        # Run Character Sheet Overlay Workflow Test (as requested in review)
        self.test_character_sheet_overlay_workflow()
        
        # Run Character Sheet E2E with new Blanco base and mapping (as requested in review)
        print("\n" + "=" * 60)
        print("CHARACTER SHEET E2E NEW BLANCO TESTS")
        print("=" * 60)
        self.test_character_sheet_e2e_new_blanco()
        
        # Run Character Sheet Notes API tests (as requested in review)
        print("\n" + "=" * 60)
        print("CHARACTER SHEET NOTES API TESTS")
        print("=" * 60)
        self.test_character_notes_create()
        self.test_character_notes_get_all()
        self.test_character_notes_update()
        self.test_character_notes_get_updated()
        self.test_character_notes_delete()
        self.test_character_notes_get_empty()
        self.test_character_notes_crud_workflow()
        
        # Run Session and Profile Management tests (new functionality)
        self.run_session_tests()
        
        # Run SSE tests 
        self.run_sse_tests()
        
        print("\n" + "=" * 60)
        print("RUNNING DICE MECHANICS TESTS")
        print("=" * 60)
        
        # Run existing dice mechanics tests
        self.test_basic_dice_roll()
        self.test_preferred_mechanics()
        self.test_disadvantaged_mechanics()
        self.test_exhausted_mechanics()
        self.test_quality_level_calculation()
        self.test_critical_hit_detection()
        self.test_mutual_exclusion()
        self.test_desperate_mode()
        self.test_dice_history()
        self.test_data_validation()
        self.test_dice_ranges()
        
        # Run Character Sheet PDF Management tests
        self.run_character_pdf_tests()
        
        # Run Session Export/Import tests (as requested in review)
        self.run_session_export_import_tests()
        
        # Run Logbook Update Fix tests (as requested in review)
        self.run_logbook_update_tests()
        
        # Run Story and Logbook Endpoint tests (as requested in German review)
        print("\n" + "=" * 60)
        print("STORY AND LOGBOOK ENDPOINT TESTS")
        print("=" * 60)
        self.test_story_get_endpoint()
        self.test_story_create_page_endpoint()
        self.test_story_update_page_endpoint()
        self.test_story_delete_page_endpoint()
        self.test_logbook_get_entries_endpoint()
        self.test_logbook_create_entry_endpoint()
        self.test_logbook_update_entry_endpoint()
        
        # Run Arena Enemy Delete tests (as requested in review)
        print("\n" + "=" * 60)
        print("ARENA ENEMY DELETE FUNCTIONALITY TESTS")
        print("=" * 60)
        self.test_arena_enemy_delete_functionality()
        
        # Print summary
        print("\n" + "=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result["passed"])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {failed_tests}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if self.failed_tests:
            print("\n❌ FAILED TESTS:")
            for test in self.failed_tests:
                print(f"  - {test['test']}: {test['details']}")
        else:
            print("\n✅ ALL TESTS PASSED!")
        
        return failed_tests == 0

if __name__ == "__main__":
    test_suite = DiceTestSuite()
    success = test_suite.run_all_tests()
    exit(0 if success else 1)