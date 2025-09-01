#!/usr/bin/env python3
"""
Comprehensive Backend Tests for Der Eine Ring Dice Tool
Tests all dice rolling mechanics, API endpoints, and SSE functionality
"""

import requests
import json
import time
import asyncio
import aiohttp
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
        """Test basic dice rolling with different numD6 values"""
        test_cases = [
            {"numD6": 0, "description": "No D6 dice"},
            {"numD6": 1, "description": "Single D6"},
            {"numD6": 6, "description": "Six D6 dice"},
            {"numD6": 12, "description": "Maximum D6 dice"}
        ]
        
        for case in test_cases:
            try:
                payload = {
                    "numD6": case["numD6"],
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
                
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
                response = requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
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
                response = requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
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
                response = requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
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
                response = requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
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
                
                response = requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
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
            payload = {
                "numD6": 3,
                "isPreferred": True,
                "isDisadvantaged": True,  # Both set to true
                "isDesperate": False,
                "isExhausted": False
            }
            
            response = requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
            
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
            response_desperate = requests.post(f"{BACKEND_URL}/dice/roll", json=payload_desperate, timeout=10)
            response_normal = requests.post(f"{BACKEND_URL}/dice/roll", json=payload_normal, timeout=10)
            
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
            # Clear any existing history by making some rolls
            for i in range(5):
                payload = {
                    "numD6": 2,
                    "isPreferred": False,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False
                }
                requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
                time.sleep(0.1)  # Small delay to ensure different timestamps
            
            # Get history
            response = requests.get(f"{BACKEND_URL}/dice/history", timeout=10)
            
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
                response = requests.post(f"{BACKEND_URL}/dice/roll", json=case["payload"], timeout=10)
                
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
                
                response = requests.post(f"{BACKEND_URL}/dice/roll", json=payload, timeout=10)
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
    
    def run_all_tests(self):
        """Run all test suites"""
        print("=" * 60)
        print("DICE ROLLING BACKEND TEST SUITE")
        print("=" * 60)
        
        # Test API connectivity first
        if not self.test_api_connectivity():
            print("\n❌ API connectivity failed. Cannot proceed with other tests.")
            return
        
        print("\n" + "=" * 60)
        print("RUNNING COMPREHENSIVE TESTS")
        print("=" * 60)
        
        # Run all test suites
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