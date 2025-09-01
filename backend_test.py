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
BACKEND_URL = "https://lotr-dice-master.preview.emergentagent.com/api"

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
            events_received = Queue()
            connection_established = threading.Event()
            
            def sse_listener():
                """Listen to SSE events in a separate thread"""
                try:
                    response = requests.get(f"{BACKEND_URL}/sse/session/{session_id}", 
                                          stream=True, timeout=20)
                    
                    if response.status_code == 200:
                        connection_established.set()
                        
                        for line in response.iter_lines(decode_unicode=True):
                            if line.startswith('data:'):
                                try:
                                    event_data = json.loads(line[5:].strip())
                                    events_received.put(event_data)
                                    
                                    # Stop after receiving dice_roll event
                                    if event_data.get("type") == "dice_roll":
                                        break
                                        
                                except json.JSONDecodeError as e:
                                    events_received.put({"parse_error": str(e), "raw_line": line})
                                    continue
                    else:
                        events_received.put({"error": f"HTTP {response.status_code}"})
                        
                except Exception as e:
                    events_received.put({"error": str(e)})
            
            # Start SSE listener in background thread
            listener_thread = threading.Thread(target=sse_listener)
            listener_thread.daemon = True
            listener_thread.start()
            
            # Wait for connection to be established
            if not connection_established.wait(timeout=15):
                self.log_test("SSE Real-time Broadcasting", False, "SSE connection not established within timeout")
                return
            
            # Give a moment for connection event
            time.sleep(2)
            
            # Perform a dice roll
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
            
            # Wait for SSE event with longer timeout
            dice_roll_event = None
            timeout_counter = 0
            all_events = []
            
            while timeout_counter < 100:  # 10 second timeout
                try:
                    event = events_received.get(timeout=0.1)
                    all_events.append(event)
                    
                    if "error" in event:
                        self.log_test("SSE Real-time Broadcasting", False, f"SSE error: {event['error']}")
                        return
                    
                    if "parse_error" in event:
                        continue  # Skip parse errors, keep looking
                    
                    if event.get("type") == "dice_roll":
                        dice_roll_event = event
                        break
                    
                except:
                    timeout_counter += 1
                    continue
            
            if not dice_roll_event:
                # Provide more detailed error information
                event_types = [e.get("type", "unknown") for e in all_events if isinstance(e, dict)]
                self.log_test("SSE Real-time Broadcasting", False, 
                            f"No dice_roll SSE event received. Got events: {event_types}")
                return
            
            # Validate SSE event structure
            if "data" not in dice_roll_event:
                self.log_test("SSE Event Structure", False, f"Missing 'data' field in SSE event: {dice_roll_event}")
                return
            
            sse_data = dice_roll_event["data"]
            
            # Compare SSE data with original roll data
            key_fields = ["w12Final", "total", "qualityLevel", "isCritical", "rolledBy"]
            for field in key_fields:
                if field not in sse_data:
                    self.log_test("SSE Event Data", False, f"Missing field '{field}' in SSE data")
                    return
                
                if sse_data[field] != roll_data[field]:
                    self.log_test("SSE Event Data", False, 
                                f"Field '{field}' mismatch: SSE={sse_data[field]}, Roll={roll_data[field]}")
                    return
            
            self.log_test("SSE Real-time Broadcasting", True, 
                        f"SSE event received and validated: type={dice_roll_event['type']}, player={sse_data['rolledBy']}")
            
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
    
    def run_all_tests(self):
        """Run all test suites"""
        print("=" * 60)
        print("DICE ROLLING BACKEND TEST SUITE")
        print("=" * 60)
        
        # Test API connectivity first
        if not self.test_api_connectivity():
            print("\n❌ API connectivity failed. Cannot proceed with other tests.")
            return
        
        # Run SSE tests first (new functionality)
        self.run_sse_tests()
        
        print("\n" + "=" * 60)
        print("RUNNING LEGACY DICE MECHANICS TESTS")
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