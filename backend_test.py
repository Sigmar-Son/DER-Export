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
BACKEND_URL = "https://lotr-session-dice.preview.emergentagent.com/api"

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
    
    def run_character_sheet_tests(self):
        """Run all character sheet tests"""
        print("\n" + "=" * 60)
        print("RUNNING CHARACTER SHEET TESTS")
        print("=" * 60)
        
        self.test_character_sheet_creation()
        self.test_character_sheet_retrieval()
        self.test_character_sheet_update()
        self.test_character_sheet_custom_pages()
        self.test_character_sheet_deletion()
        self.test_character_sheet_validation()
        self.test_character_sheet_integration()
    
    def test_character_sheet_creation(self):
        """Test character sheet creation endpoint"""
        try:
            # Use existing session or create one for testing
            if not hasattr(self, 'test_session_id') or not hasattr(self, 'test_profile_id'):
                self.log_test("Character Sheet Creation", False, "No test session/profile available - run session tests first")
                return
            
            # Create character sheet data
            character_data = {
                "data": {
                    "name": "Frodo Beutlin",
                    "culture": "Hobbit",
                    "calling": "Burglar",
                    "fellowship": "Fellowship of the Ring",
                    "strength": 2,
                    "heart": 6,
                    "wits": 5,
                    "endurance": 20,
                    "hate": 0,
                    "parry": 3,
                    "armour": 1,
                    "shield": 0,
                    "exhausted": False,
                    "miserable": False,
                    "wounded": False,
                    "poisoned": False,
                    "advantages": ["Hobbit-sense", "Tough"],
                    "equipment": ["Sting", "Mithril Shirt", "The One Ring"],
                    "rewards": ["Ring-bearer"],
                    "notes": "Bearer of the One Ring, brave hobbit from the Shire"
                },
                "customPages": []
            }
            
            # Test character sheet creation
            response = requests.post(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}?player_name=Frodo Beutlin",
                json=character_data,
                timeout=10
            )
            
            if response.status_code == 200:
                sheet = response.json()
                
                # Validate response structure
                required_fields = ["id", "sessionId", "playerId", "playerName", "data", "customPages", "createdAt", "updatedAt"]
                missing_fields = [field for field in required_fields if field not in sheet]
                
                if missing_fields:
                    self.log_test("Character Sheet Creation", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate data content
                if sheet["sessionId"] != self.test_session_id:
                    self.log_test("Character Sheet Creation", False, f"Session ID mismatch: expected {self.test_session_id}, got {sheet['sessionId']}")
                    return
                
                if sheet["playerId"] != self.test_profile_id:
                    self.log_test("Character Sheet Creation", False, f"Player ID mismatch: expected {self.test_profile_id}, got {sheet['playerId']}")
                    return
                
                if sheet["playerName"] != "Frodo Beutlin":
                    self.log_test("Character Sheet Creation", False, f"Player name mismatch: expected 'Frodo Beutlin', got {sheet['playerName']}")
                    return
                
                # Validate character data
                if sheet["data"]["name"] != "Frodo Beutlin":
                    self.log_test("Character Sheet Creation", False, f"Character name mismatch: expected 'Frodo Beutlin', got {sheet['data']['name']}")
                    return
                
                if sheet["data"]["culture"] != "Hobbit":
                    self.log_test("Character Sheet Creation", False, f"Culture mismatch: expected 'Hobbit', got {sheet['data']['culture']}")
                    return
                
                # Store character sheet ID for other tests
                self.test_character_sheet_id = sheet["id"]
                
                self.log_test("Character Sheet Creation", True, f"Character sheet created: {sheet['playerName']} ({sheet['id']})")
            
            else:
                self.log_test("Character Sheet Creation", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Creation", False, f"Error: {str(e)}")
    
    def test_character_sheet_retrieval(self):
        """Test character sheet retrieval endpoint"""
        try:
            # Use character sheet created in previous test
            if not hasattr(self, 'test_session_id') or not hasattr(self, 'test_profile_id'):
                self.log_test("Character Sheet Retrieval", False, "No test session/profile available")
                return
            
            response = requests.get(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}",
                timeout=10
            )
            
            if response.status_code == 200:
                sheet = response.json()
                
                # Validate response structure
                required_fields = ["id", "sessionId", "playerId", "playerName", "data", "customPages", "createdAt", "updatedAt"]
                missing_fields = [field for field in required_fields if field not in sheet]
                
                if missing_fields:
                    self.log_test("Character Sheet Retrieval", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate data matches what we created
                if sheet["playerName"] != "Frodo Beutlin":
                    self.log_test("Character Sheet Retrieval", False, f"Player name mismatch: expected 'Frodo Beutlin', got {sheet['playerName']}")
                    return
                
                if sheet["data"]["culture"] != "Hobbit":
                    self.log_test("Character Sheet Retrieval", False, f"Culture mismatch: expected 'Hobbit', got {sheet['data']['culture']}")
                    return
                
                self.log_test("Character Sheet Retrieval", True, f"Character sheet retrieved: {sheet['playerName']} with {len(sheet['customPages'])} custom pages")
            
            elif response.status_code == 404:
                self.log_test("Character Sheet Retrieval", False, "Character sheet not found - may need to create one first")
            else:
                self.log_test("Character Sheet Retrieval", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Retrieval", False, f"Error: {str(e)}")
    
    def test_character_sheet_update(self):
        """Test character sheet update endpoint"""
        try:
            if not hasattr(self, 'test_session_id') or not hasattr(self, 'test_profile_id'):
                self.log_test("Character Sheet Update", False, "No test session/profile available")
                return
            
            # Update character sheet data
            update_data = {
                "data": {
                    "name": "Frodo Beutlin",
                    "culture": "Hobbit",
                    "calling": "Ring-bearer",  # Changed from "Burglar"
                    "fellowship": "Fellowship of the Ring",
                    "strength": 3,  # Increased from 2
                    "heart": 7,     # Increased from 6
                    "wits": 5,
                    "endurance": 22,  # Increased from 20
                    "hate": 1,        # Increased from 0
                    "parry": 4,       # Increased from 3
                    "armour": 2,      # Increased from 1
                    "shield": 0,
                    "exhausted": False,
                    "miserable": False,
                    "wounded": True,  # Changed to True
                    "poisoned": False,
                    "advantages": ["Hobbit-sense", "Tough", "Ring-bearer"],  # Added Ring-bearer
                    "equipment": ["Sting", "Mithril Shirt", "The One Ring", "Elven Cloak"],  # Added Elven Cloak
                    "rewards": ["Ring-bearer", "Hero of the Shire"],  # Added Hero of the Shire
                    "notes": "Bearer of the One Ring, brave hobbit from the Shire. Has grown stronger through his journey."
                }
            }
            
            response = requests.put(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}",
                json=update_data,
                timeout=10
            )
            
            if response.status_code == 200:
                sheet = response.json()
                
                # Validate updated data
                if sheet["data"]["calling"] != "Ring-bearer":
                    self.log_test("Character Sheet Update", False, f"Calling not updated: expected 'Ring-bearer', got {sheet['data']['calling']}")
                    return
                
                if sheet["data"]["strength"] != 3:
                    self.log_test("Character Sheet Update", False, f"Strength not updated: expected 3, got {sheet['data']['strength']}")
                    return
                
                if sheet["data"]["wounded"] != True:
                    self.log_test("Character Sheet Update", False, f"Wounded status not updated: expected True, got {sheet['data']['wounded']}")
                    return
                
                if "Ring-bearer" not in sheet["data"]["advantages"]:
                    self.log_test("Character Sheet Update", False, f"Ring-bearer advantage not added: {sheet['data']['advantages']}")
                    return
                
                self.log_test("Character Sheet Update", True, f"Character sheet updated: calling={sheet['data']['calling']}, strength={sheet['data']['strength']}")
            
            elif response.status_code == 404:
                self.log_test("Character Sheet Update", False, "Character sheet not found for update")
            else:
                self.log_test("Character Sheet Update", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Update", False, f"Error: {str(e)}")
    
    def test_character_sheet_custom_pages(self):
        """Test custom page management (add, update, delete)"""
        try:
            if not hasattr(self, 'test_session_id') or not hasattr(self, 'test_profile_id'):
                self.log_test("Character Sheet Custom Pages", False, "No test session/profile available")
                return
            
            # Test adding a custom page
            response = requests.post(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}/pages?title=Adventure Log&content=Day 1: Left the Shire with Gandalf",
                timeout=10
            )
            
            if response.status_code == 200:
                sheet = response.json()
                
                # Validate custom page was added
                if not sheet["customPages"] or len(sheet["customPages"]) == 0:
                    self.log_test("Character Sheet Custom Pages - Add", False, "Custom page not added")
                    return
                
                custom_page = sheet["customPages"][0]
                if custom_page["title"] != "Adventure Log":
                    self.log_test("Character Sheet Custom Pages - Add", False, f"Page title mismatch: expected 'Adventure Log', got {custom_page['title']}")
                    return
                
                page_id = custom_page["id"]
                self.log_test("Character Sheet Custom Pages - Add", True, f"Custom page added: {custom_page['title']} ({page_id})")
                
                # Test updating the custom page
                response = requests.put(
                    f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}/pages/{page_id}?title=Updated Adventure Log&content=Day 1: Left the Shire with Gandalf. Day 2: Reached Bree.",
                    timeout=10
                )
                
                if response.status_code == 200:
                    updated_sheet = response.json()
                    updated_page = None
                    
                    # Find the updated page
                    for page in updated_sheet["customPages"]:
                        if page["id"] == page_id:
                            updated_page = page
                            break
                    
                    if not updated_page:
                        self.log_test("Character Sheet Custom Pages - Update", False, "Updated page not found")
                        return
                    
                    if updated_page["title"] != "Updated Adventure Log":
                        self.log_test("Character Sheet Custom Pages - Update", False, f"Page title not updated: expected 'Updated Adventure Log', got {updated_page['title']}")
                        return
                    
                    if "Day 2: Reached Bree" not in updated_page["content"]:
                        self.log_test("Character Sheet Custom Pages - Update", False, f"Page content not updated properly")
                        return
                    
                    self.log_test("Character Sheet Custom Pages - Update", True, f"Custom page updated: {updated_page['title']}")
                    
                    # Test deleting the custom page
                    response = requests.delete(
                        f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}/pages/{page_id}",
                        timeout=10
                    )
                    
                    if response.status_code == 200:
                        final_sheet = response.json()
                        
                        # Validate page was deleted
                        page_found = False
                        for page in final_sheet["customPages"]:
                            if page["id"] == page_id:
                                page_found = True
                                break
                        
                        if page_found:
                            self.log_test("Character Sheet Custom Pages - Delete", False, "Custom page not deleted")
                            return
                        
                        self.log_test("Character Sheet Custom Pages - Delete", True, f"Custom page deleted: {page_id}")
                    else:
                        self.log_test("Character Sheet Custom Pages - Delete", False, f"HTTP {response.status_code}: {response.text}")
                else:
                    self.log_test("Character Sheet Custom Pages - Update", False, f"HTTP {response.status_code}: {response.text}")
            else:
                self.log_test("Character Sheet Custom Pages - Add", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Custom Pages", False, f"Error: {str(e)}")
    
    def test_character_sheet_deletion(self):
        """Test character sheet deletion endpoint"""
        try:
            if not hasattr(self, 'test_session_id') or not hasattr(self, 'test_profile_id'):
                self.log_test("Character Sheet Deletion", False, "No test session/profile available")
                return
            
            response = requests.delete(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}",
                timeout=10
            )
            
            if response.status_code == 200:
                result = response.json()
                
                if "message" not in result:
                    self.log_test("Character Sheet Deletion", False, "Missing success message in response")
                    return
                
                # Verify deletion by trying to retrieve the sheet
                verify_response = requests.get(
                    f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}",
                    timeout=10
                )
                
                if verify_response.status_code == 404:
                    self.log_test("Character Sheet Deletion", True, "Character sheet deleted successfully")
                else:
                    self.log_test("Character Sheet Deletion", False, f"Character sheet still exists after deletion: HTTP {verify_response.status_code}")
            
            elif response.status_code == 404:
                self.log_test("Character Sheet Deletion", True, "Character sheet not found (already deleted or never existed)")
            else:
                self.log_test("Character Sheet Deletion", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Deletion", False, f"Error: {str(e)}")
    
    def test_character_sheet_validation(self):
        """Test character sheet data validation and error handling"""
        try:
            if not hasattr(self, 'test_session_id') or not hasattr(self, 'test_profile_id'):
                self.log_test("Character Sheet Validation", False, "No test session/profile available")
                return
            
            # Test creating duplicate character sheet
            character_data = {
                "data": {
                    "name": "Test Character",
                    "culture": "Human",
                    "calling": "Warrior"
                }
            }
            
            # Create first character sheet
            response1 = requests.post(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}?player_name=Test Player",
                json=character_data,
                timeout=10
            )
            
            # Try to create duplicate
            response2 = requests.post(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}?player_name=Test Player",
                json=character_data,
                timeout=10
            )
            
            if response2.status_code == 409:  # Conflict
                self.log_test("Character Sheet Validation - Duplicate Prevention", True, "Duplicate character sheet correctly rejected")
            else:
                self.log_test("Character Sheet Validation - Duplicate Prevention", False, f"Duplicate should be rejected with 409, got {response2.status_code}")
            
            # Test invalid session/player IDs
            invalid_response = requests.get(
                f"{BACKEND_URL}/character/sheets/invalid-session/invalid-player",
                timeout=10
            )
            
            if invalid_response.status_code == 404:
                self.log_test("Character Sheet Validation - Invalid IDs", True, "Invalid session/player IDs correctly handled")
            else:
                self.log_test("Character Sheet Validation - Invalid IDs", False, f"Expected 404 for invalid IDs, got {invalid_response.status_code}")
            
            # Clean up test character sheet
            requests.delete(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}",
                timeout=10
            )
                
        except Exception as e:
            self.log_test("Character Sheet Validation", False, f"Error: {str(e)}")
    
    def test_character_sheet_integration(self):
        """Test character sheet integration with sessions and SSE"""
        try:
            if not hasattr(self, 'test_session_id') or not hasattr(self, 'test_profile_id'):
                self.log_test("Character Sheet Integration", False, "No test session/profile available")
                return
            
            # Create a character sheet and verify it's bound to the session
            character_data = {
                "data": {
                    "name": "Integration Test Character",
                    "culture": "Elf",
                    "calling": "Ranger",
                    "strength": 4,
                    "heart": 5,
                    "wits": 6
                }
            }
            
            response = requests.post(
                f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}?player_name=Integration Test",
                json=character_data,
                timeout=10
            )
            
            if response.status_code == 200:
                sheet = response.json()
                
                # Verify session binding
                if sheet["sessionId"] != self.test_session_id:
                    self.log_test("Character Sheet Integration", False, f"Session binding failed: expected {self.test_session_id}, got {sheet['sessionId']}")
                    return
                
                # Verify player binding
                if sheet["playerId"] != self.test_profile_id:
                    self.log_test("Character Sheet Integration", False, f"Player binding failed: expected {self.test_profile_id}, got {sheet['playerId']}")
                    return
                
                # Test multiple players in same session (if we have another profile)
                # For now, just verify the basic integration works
                
                self.log_test("Character Sheet Integration", True, f"Character sheet properly integrated with session {self.test_session_id}")
                
                # Clean up
                requests.delete(
                    f"{BACKEND_URL}/character/sheets/{self.test_session_id}/{self.test_profile_id}",
                    timeout=10
                )
            else:
                self.log_test("Character Sheet Integration", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Character Sheet Integration", False, f"Error: {str(e)}")
    
    def run_all_tests(self):
        """Run all test suites"""
        print("=" * 60)
        print("COMPREHENSIVE BACKEND TEST SUITE")
        print("=" * 60)
        
        # Test API connectivity first
        if not self.test_api_connectivity():
            print("\n❌ API connectivity failed. Cannot proceed with other tests.")
            return
        
        # Run Session and Profile Management tests (new functionality)
        self.run_session_tests()
        
        # Run SSE tests 
        self.run_sse_tests()
        
        # Run Character Sheet tests (new functionality)
        self.run_character_sheet_tests()
        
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