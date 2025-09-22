#!/usr/bin/env python3
"""
Edge Case Tests für W12 Logik - Zusätzliche Validierung
"""

import requests
import json
import time
from collections import Counter

# Backend URL from frontend/.env
BACKEND_URL = "https://middleearth-rpg.preview.emergentagent.com/api"
TEST_SESSION_ID = "49207105-eb01-4680-9682-83b57a906ebb"

class EdgeCaseTestSuite:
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
    
    def test_doubles_frequency_analysis(self):
        """Analysiere Häufigkeit von Pasch-Situationen und deren Behandlung"""
        try:
            preferred_doubles = []
            disadvantaged_doubles = []
            
            # Test preferred doubles
            for i in range(100):
                payload = {
                    "numD6": 1,
                    "isPreferred": True,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"DoubleAnalysis_Pref_{i}"
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                       json=payload, timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    if len(data["w12Rolls"]) == 2 and data["w12Rolls"][0] == data["w12Rolls"][1]:
                        preferred_doubles.append(data)
                time.sleep(0.01)
            
            # Test disadvantaged doubles
            for i in range(100):
                payload = {
                    "numD6": 1,
                    "isPreferred": False,
                    "isDisadvantaged": True,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"DoubleAnalysis_Disadv_{i}"
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                       json=payload, timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    if len(data["w12Rolls"]) == 2 and data["w12Rolls"][0] == data["w12Rolls"][1]:
                        disadvantaged_doubles.append(data)
                time.sleep(0.01)
            
            # Analyze results
            total_doubles = len(preferred_doubles) + len(disadvantaged_doubles)
            
            if total_doubles == 0:
                self.log_test("Doubles Frequency Analysis", False, 
                            "No doubles found in 200 rolls - statistical anomaly")
                return
            
            # Check w12Ignored handling for all doubles
            ignored_patterns = {"none": 0, "empty": 0, "one_value": 0, "invalid": 0}
            
            for data in preferred_doubles + disadvantaged_doubles:
                if data["w12Ignored"] is None:
                    ignored_patterns["none"] += 1
                elif len(data["w12Ignored"]) == 0:
                    ignored_patterns["empty"] += 1
                elif len(data["w12Ignored"]) == 1:
                    ignored_patterns["one_value"] += 1
                else:
                    ignored_patterns["invalid"] += 1
            
            if ignored_patterns["invalid"] > 0:
                self.log_test("Doubles Frequency Analysis", False, 
                            f"Invalid w12Ignored patterns found: {ignored_patterns['invalid']} cases")
                return
            
            self.log_test("Doubles Frequency Analysis", True, 
                        f"Found {total_doubles} doubles in 200 rolls. Ignored patterns: {ignored_patterns}")
            
        except Exception as e:
            self.log_test("Doubles Frequency Analysis", False, f"Error: {str(e)}")
    
    def test_extreme_edge_cases(self):
        """Test extreme edge cases"""
        try:
            edge_cases = [
                {
                    "name": "Both flags true (should prefer preferred)",
                    "payload": {
                        "numD6": 2,
                        "isPreferred": True,
                        "isDisadvantaged": True,
                        "isDesperate": False,
                        "isExhausted": False,
                        "rolledBy": "EdgeCase_BothFlags"
                    },
                    "expected_behavior": "preferred"
                },
                {
                    "name": "Max D6 with preferred",
                    "payload": {
                        "numD6": 12,
                        "isPreferred": True,
                        "isDisadvantaged": False,
                        "isDesperate": False,
                        "isExhausted": False,
                        "rolledBy": "EdgeCase_MaxD6Preferred"
                    },
                    "expected_behavior": "preferred"
                },
                {
                    "name": "Zero D6 with disadvantaged",
                    "payload": {
                        "numD6": 0,
                        "isPreferred": False,
                        "isDisadvantaged": True,
                        "isDesperate": False,
                        "isExhausted": False,
                        "rolledBy": "EdgeCase_ZeroD6Disadvantaged"
                    },
                    "expected_behavior": "disadvantaged"
                }
            ]
            
            for case in edge_cases:
                response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                       json=case["payload"], timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Validate W12 behavior
                    if case["expected_behavior"] in ["preferred", "disadvantaged"]:
                        if len(data["w12Rolls"]) != 2:
                            self.log_test(f"Edge Case - {case['name']}", False, 
                                        f"Expected 2 W12 rolls, got {len(data['w12Rolls'])}")
                            return
                        
                        if case["expected_behavior"] == "preferred":
                            expected_final = max(data["w12Rolls"])
                        else:
                            expected_final = min(data["w12Rolls"])
                        
                        if data["w12Final"] != expected_final:
                            self.log_test(f"Edge Case - {case['name']}", False, 
                                        f"W12 final incorrect for {case['expected_behavior']}: expected {expected_final}, got {data['w12Final']}")
                            return
                    
                    # Validate D6 count
                    expected_d6_count = case["payload"]["numD6"]
                    if len(data["d6Rolls"]) != expected_d6_count:
                        self.log_test(f"Edge Case - {case['name']}", False, 
                                    f"Expected {expected_d6_count} D6 rolls, got {len(data['d6Rolls'])}")
                        return
                    
                    # Validate total
                    expected_total = data["w12Final"] + sum(data["d6Final"])
                    if data["total"] != expected_total:
                        self.log_test(f"Edge Case - {case['name']}", False, 
                                    f"Total incorrect: expected {expected_total}, got {data['total']}")
                        return
                    
                    self.log_test(f"Edge Case - {case['name']}", True, 
                                f"Handled correctly: W12={data['w12Final']}, Total={data['total']}")
                
                else:
                    self.log_test(f"Edge Case - {case['name']}", False, 
                                f"HTTP {response.status_code}: {response.text}")
                    return
                
                time.sleep(0.05)
            
        except Exception as e:
            self.log_test("Extreme Edge Cases", False, f"Error: {str(e)}")
    
    def test_w12_range_validation(self):
        """Validate W12 range is always 0-11"""
        try:
            w12_values = []
            
            # Collect W12 values from various roll types
            test_configs = [
                {"isPreferred": False, "isDisadvantaged": False},
                {"isPreferred": True, "isDisadvantaged": False},
                {"isPreferred": False, "isDisadvantaged": True}
            ]
            
            for config in test_configs:
                for i in range(30):
                    payload = {
                        "numD6": 2,
                        "isPreferred": config["isPreferred"],
                        "isDisadvantaged": config["isDisadvantaged"],
                        "isDesperate": False,
                        "isExhausted": False,
                        "rolledBy": f"RangeTest_{i}"
                    }
                    
                    response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                           json=payload, timeout=10)
                    
                    if response.status_code == 200:
                        data = response.json()
                        w12_values.extend(data["w12Rolls"])
                        w12_values.append(data["w12Final"])
                    time.sleep(0.01)
            
            # Validate range
            min_w12 = min(w12_values)
            max_w12 = max(w12_values)
            
            if min_w12 < 0:
                self.log_test("W12 Range Validation", False, f"W12 below range: {min_w12}")
                return
            
            if max_w12 > 11:
                self.log_test("W12 Range Validation", False, f"W12 above range: {max_w12}")
                return
            
            # Check distribution (should have reasonable spread)
            unique_values = set(w12_values)
            if len(unique_values) < 8:  # Should have at least 8 different values in large sample
                self.log_test("W12 Range Validation", False, 
                            f"Poor W12 distribution: only {len(unique_values)} unique values")
                return
            
            self.log_test("W12 Range Validation", True, 
                        f"W12 range correct: {min_w12}-{max_w12} (0-11), {len(unique_values)} unique values in {len(w12_values)} rolls")
            
        except Exception as e:
            self.log_test("W12 Range Validation", False, f"Error: {str(e)}")
    
    def test_consistency_across_multiple_sessions(self):
        """Test consistency across different session IDs"""
        try:
            test_sessions = [
                "test-session-1",
                "test-session-2", 
                "test-session-3"
            ]
            
            session_results = {}
            
            for session_id in test_sessions:
                results = []
                
                for i in range(10):
                    payload = {
                        "numD6": 3,
                        "isPreferred": i % 2 == 0,
                        "isDisadvantaged": False,
                        "isDesperate": False,
                        "isExhausted": False,
                        "rolledBy": f"ConsistencyTest_{session_id}_{i}"
                    }
                    
                    response = requests.post(f"{BACKEND_URL}/dice/roll/{session_id}", 
                                           json=payload, timeout=10)
                    
                    if response.status_code == 200:
                        data = response.json()
                        results.append(data)
                    else:
                        self.log_test("Session Consistency", False, 
                                    f"Failed for session {session_id}: HTTP {response.status_code}")
                        return
                    
                    time.sleep(0.02)
                
                session_results[session_id] = results
            
            # Validate consistency across sessions
            for session_id, results in session_results.items():
                for data in results:
                    # Same validation rules should apply to all sessions
                    if not (0 <= data["w12Final"] <= 11):
                        self.log_test("Session Consistency", False, 
                                    f"W12 out of range in session {session_id}: {data['w12Final']}")
                        return
                    
                    if len(data["d6Rolls"]) != 3:
                        self.log_test("Session Consistency", False, 
                                    f"Wrong D6 count in session {session_id}: {len(data['d6Rolls'])}")
                        return
                    
                    # Check preferred mechanics when applicable
                    if data["config"]["isPreferred"]:
                        if len(data["w12Rolls"]) != 2:
                            self.log_test("Session Consistency", False, 
                                        f"Preferred mechanics failed in session {session_id}")
                            return
                        
                        if data["w12Final"] != max(data["w12Rolls"]):
                            self.log_test("Session Consistency", False, 
                                        f"Preferred logic failed in session {session_id}")
                            return
            
            total_rolls = sum(len(results) for results in session_results.values())
            self.log_test("Session Consistency", True, 
                        f"Consistent behavior across {len(test_sessions)} sessions, {total_rolls} total rolls")
            
        except Exception as e:
            self.log_test("Session Consistency", False, f"Error: {str(e)}")
    
    def run_all_tests(self):
        """Run all edge case tests"""
        print("=" * 80)
        print("WÜRFELTOOL W12-FIXES EDGE CASE TESTING")
        print("=" * 80)
        print(f"Testing against: {BACKEND_URL}")
        print(f"Test Session ID: {TEST_SESSION_ID}")
        print("=" * 80)
        
        # Run all tests
        self.test_doubles_frequency_analysis()
        self.test_extreme_edge_cases()
        self.test_w12_range_validation()
        self.test_consistency_across_multiple_sessions()
        
        # Summary
        print("\n" + "=" * 80)
        print("EDGE CASE TEST SUMMARY")
        print("=" * 80)
        
        total_tests = len(self.test_results)
        passed_tests = total_tests - len(self.failed_tests)
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests}")
        print(f"Failed: {len(self.failed_tests)}")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if self.failed_tests:
            print("\nFAILED TESTS:")
            for test in self.failed_tests:
                print(f"❌ {test['test']}: {test['details']}")
        else:
            print("\n🎉 ALL EDGE CASE TESTS PASSED!")
        
        print("=" * 80)
        
        return len(self.failed_tests) == 0

if __name__ == "__main__":
    test_suite = EdgeCaseTestSuite()
    success = test_suite.run_all_tests()
    exit(0 if success else 1)