#!/usr/bin/env python3
"""
Spezielle Tests für Würfeltool-Fixes - W12 Logik bei bevorzugt/benachteiligt
Tests für die beiden Probleme aus der Review-Anfrage
"""

import requests
import json
import time
from typing import Dict, List, Any

# Backend URL from frontend/.env
BACKEND_URL = "https://middleearth-rpg.preview.emergentagent.com/api"

# Test Session ID aus der Review-Anfrage
TEST_SESSION_ID = "49207105-eb01-4680-9682-83b57a906ebb"

class W12FixTestSuite:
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
    
    def test_normal_dice_roll(self):
        """Test 1: Normaler Würfelwurf - POST /api/dice/roll/{session_id}"""
        try:
            payload = {
                "numD6": 3,
                "isPreferred": False,
                "isDisadvantaged": False,
                "isDesperate": False,
                "isExhausted": False,
                "rolledBy": "TestPlayer"
            }
            
            response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                   json=payload, timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                # Validate response structure
                required_fields = ["w12Rolls", "w12Final", "w12Ignored", "d6Rolls", "d6Final", 
                                 "qualityLevel", "total", "isCritical", "rolledBy"]
                missing_fields = [field for field in required_fields if field not in data]
                
                if missing_fields:
                    self.log_test("Normal Dice Roll", False, f"Missing fields: {missing_fields}")
                    return
                
                # Validate W12 roll (should be 0-11)
                if not (0 <= data["w12Final"] <= 11):
                    self.log_test("Normal Dice Roll", False, f"W12 out of range: {data['w12Final']}")
                    return
                
                # Normal roll should have 1 W12 roll
                if len(data["w12Rolls"]) != 1:
                    self.log_test("Normal Dice Roll", False, f"Expected 1 W12 roll, got {len(data['w12Rolls'])}")
                    return
                
                # w12Ignored should be None for normal rolls
                if data["w12Ignored"] is not None:
                    self.log_test("Normal Dice Roll", False, f"w12Ignored should be None for normal roll, got {data['w12Ignored']}")
                    return
                
                # Validate D6 rolls
                if len(data["d6Rolls"]) != 3:
                    self.log_test("Normal Dice Roll", False, f"Expected 3 D6 rolls, got {len(data['d6Rolls'])}")
                    return
                
                for roll in data["d6Rolls"]:
                    if not (1 <= roll <= 6):
                        self.log_test("Normal Dice Roll", False, f"D6 out of range: {roll}")
                        return
                
                # Validate total calculation
                expected_total = data["w12Final"] + sum(data["d6Final"])
                if data["total"] != expected_total:
                    self.log_test("Normal Dice Roll", False, f"Total mismatch: expected {expected_total}, got {data['total']}")
                    return
                
                self.log_test("Normal Dice Roll", True, 
                            f"W12: {data['w12Final']}, D6: {data['d6Rolls']}, Total: {data['total']}")
            
            else:
                self.log_test("Normal Dice Roll", False, f"HTTP {response.status_code}: {response.text}")
                
        except Exception as e:
            self.log_test("Normal Dice Roll", False, f"Error: {str(e)}")
    
    def test_preferred_with_different_results(self):
        """Test 2: Bevorzugter Wurf mit verschiedenen W12-Ergebnissen"""
        try:
            results = []
            
            # Mehrere Tests um verschiedene W12-Kombinationen zu bekommen
            for i in range(20):
                payload = {
                    "numD6": 2,
                    "isPreferred": True,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"PreferredTestPlayer_{i}"
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                       json=payload, timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    results.append(data)
                    time.sleep(0.05)  # Kurze Pause zwischen Würfen
                else:
                    self.log_test("Preferred Different Results", False, f"HTTP {response.status_code}")
                    return
            
            # Validate preferred mechanics
            different_results_found = False
            
            for data in results:
                # Should have 2 W12 rolls
                if len(data["w12Rolls"]) != 2:
                    self.log_test("Preferred Different Results", False, 
                                f"Expected 2 W12 rolls, got {len(data['w12Rolls'])}")
                    return
                
                # Final should be the maximum of the two rolls
                expected_final = max(data["w12Rolls"])
                if data["w12Final"] != expected_final:
                    self.log_test("Preferred Different Results", False, 
                                f"W12 final should be max({data['w12Rolls']}) = {expected_final}, got {data['w12Final']}")
                    return
                
                # Should have ignored roll
                if not data["w12Ignored"] or len(data["w12Ignored"]) != 1:
                    self.log_test("Preferred Different Results", False, 
                                f"Expected 1 ignored W12 roll, got {data['w12Ignored']}")
                    return
                
                expected_ignored = min(data["w12Rolls"])
                if data["w12Ignored"][0] != expected_ignored:
                    self.log_test("Preferred Different Results", False, 
                                f"Ignored roll should be {expected_ignored}, got {data['w12Ignored'][0]}")
                    return
                
                # Check if we have different W12 results
                if data["w12Rolls"][0] != data["w12Rolls"][1]:
                    different_results_found = True
            
            if not different_results_found:
                self.log_test("Preferred Different Results", False, 
                            "No different W12 results found in 20 rolls - may be statistical anomaly")
                return
            
            self.log_test("Preferred Different Results", True, 
                        f"Tested {len(results)} preferred rolls, all mechanics correct with different W12 results")
            
        except Exception as e:
            self.log_test("Preferred Different Results", False, f"Error: {str(e)}")
    
    def test_preferred_with_doubles(self):
        """Test 3: Bevorzugter Wurf mit Pasch (gleiche W12-Zahlen)"""
        try:
            # Viele Würfe um Pasch-Situationen zu finden
            results = []
            doubles_found = []
            
            for i in range(50):
                payload = {
                    "numD6": 1,
                    "isPreferred": True,
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"PreferredDoubleTest_{i}"
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                       json=payload, timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    results.append(data)
                    
                    # Check for doubles (Pasch)
                    if len(data["w12Rolls"]) == 2 and data["w12Rolls"][0] == data["w12Rolls"][1]:
                        doubles_found.append(data)
                    
                    time.sleep(0.02)
                else:
                    self.log_test("Preferred with Doubles", False, f"HTTP {response.status_code}")
                    return
            
            if not doubles_found:
                self.log_test("Preferred with Doubles", False, 
                            f"No doubles found in {len(results)} rolls - statistical issue or need more tests")
                return
            
            # Validate doubles behavior
            for data in doubles_found:
                w12_value = data["w12Rolls"][0]  # Both should be the same
                
                # Final should be the same value (since both are equal)
                if data["w12Final"] != w12_value:
                    self.log_test("Preferred with Doubles", False, 
                                f"With doubles {data['w12Rolls']}, final should be {w12_value}, got {data['w12Final']}")
                    return
                
                # CRITICAL TEST: w12Ignored should be empty or contain only one value
                # This is the main issue being tested
                if data["w12Ignored"] is None:
                    # This is acceptable - no ignored roll when both are the same
                    pass
                elif len(data["w12Ignored"]) == 0:
                    # This is acceptable - empty list when both are the same
                    pass
                elif len(data["w12Ignored"]) == 1:
                    # This is acceptable - one ignored roll (the duplicate)
                    if data["w12Ignored"][0] != w12_value:
                        self.log_test("Preferred with Doubles", False, 
                                    f"Ignored roll should be {w12_value}, got {data['w12Ignored'][0]}")
                        return
                else:
                    self.log_test("Preferred with Doubles", False, 
                                f"w12Ignored should be empty or contain 1 value for doubles, got {data['w12Ignored']}")
                    return
            
            self.log_test("Preferred with Doubles", True, 
                        f"Found {len(doubles_found)} doubles in {len(results)} rolls, w12Ignored logic correct")
            
        except Exception as e:
            self.log_test("Preferred with Doubles", False, f"Error: {str(e)}")
    
    def test_disadvantaged_with_doubles(self):
        """Test 4: Benachteiligter Wurf mit Pasch (gleiche W12-Zahlen)"""
        try:
            results = []
            doubles_found = []
            
            for i in range(50):
                payload = {
                    "numD6": 1,
                    "isPreferred": False,
                    "isDisadvantaged": True,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"DisadvantagedDoubleTest_{i}"
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                       json=payload, timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    results.append(data)
                    
                    # Check for doubles (Pasch)
                    if len(data["w12Rolls"]) == 2 and data["w12Rolls"][0] == data["w12Rolls"][1]:
                        doubles_found.append(data)
                    
                    time.sleep(0.02)
                else:
                    self.log_test("Disadvantaged with Doubles", False, f"HTTP {response.status_code}")
                    return
            
            if not doubles_found:
                self.log_test("Disadvantaged with Doubles", False, 
                            f"No doubles found in {len(results)} rolls - statistical issue or need more tests")
                return
            
            # Validate doubles behavior for disadvantaged
            for data in doubles_found:
                w12_value = data["w12Rolls"][0]  # Both should be the same
                
                # Final should be the same value (since both are equal, min = max)
                if data["w12Final"] != w12_value:
                    self.log_test("Disadvantaged with Doubles", False, 
                                f"With doubles {data['w12Rolls']}, final should be {w12_value}, got {data['w12Final']}")
                    return
                
                # CRITICAL TEST: w12Ignored should be empty or contain only one value
                # This is the main issue being tested
                if data["w12Ignored"] is None:
                    # This is acceptable - no ignored roll when both are the same
                    pass
                elif len(data["w12Ignored"]) == 0:
                    # This is acceptable - empty list when both are the same
                    pass
                elif len(data["w12Ignored"]) == 1:
                    # This is acceptable - one ignored roll (the duplicate)
                    if data["w12Ignored"][0] != w12_value:
                        self.log_test("Disadvantaged with Doubles", False, 
                                    f"Ignored roll should be {w12_value}, got {data['w12Ignored'][0]}")
                        return
                else:
                    self.log_test("Disadvantaged with Doubles", False, 
                                f"w12Ignored should be empty or contain 1 value for doubles, got {data['w12Ignored']}")
                    return
            
            self.log_test("Disadvantaged with Doubles", True, 
                        f"Found {len(doubles_found)} doubles in {len(results)} rolls, w12Ignored logic correct")
            
        except Exception as e:
            self.log_test("Disadvantaged with Doubles", False, f"Error: {str(e)}")
    
    def test_w12_ignored_logic(self):
        """Test 5: W12 Ignored-Logic - Validiere dass w12Ignored nur den nicht-verwendeten Würfel enthält"""
        try:
            test_cases = [
                {"isPreferred": True, "isDisadvantaged": False, "description": "Preferred"},
                {"isPreferred": False, "isDisadvantaged": True, "description": "Disadvantaged"}
            ]
            
            for case in test_cases:
                results = []
                
                for i in range(15):
                    payload = {
                        "numD6": 2,
                        "isPreferred": case["isPreferred"],
                        "isDisadvantaged": case["isDisadvantaged"],
                        "isDesperate": False,
                        "isExhausted": False,
                        "rolledBy": f"IgnoredLogicTest_{case['description']}_{i}"
                    }
                    
                    response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                           json=payload, timeout=10)
                    
                    if response.status_code == 200:
                        data = response.json()
                        results.append(data)
                        time.sleep(0.03)
                    else:
                        self.log_test(f"W12 Ignored Logic - {case['description']}", False, 
                                    f"HTTP {response.status_code}")
                        return
                
                # Validate ignored logic
                for data in results:
                    if len(data["w12Rolls"]) != 2:
                        self.log_test(f"W12 Ignored Logic - {case['description']}", False, 
                                    f"Expected 2 W12 rolls, got {len(data['w12Rolls'])}")
                        return
                    
                    roll1, roll2 = data["w12Rolls"]
                    
                    if case["isPreferred"]:
                        expected_final = max(roll1, roll2)
                        expected_ignored = min(roll1, roll2)
                    else:  # disadvantaged
                        expected_final = min(roll1, roll2)
                        expected_ignored = max(roll1, roll2)
                    
                    # Validate final value
                    if data["w12Final"] != expected_final:
                        self.log_test(f"W12 Ignored Logic - {case['description']}", False, 
                                    f"Final should be {expected_final}, got {data['w12Final']}")
                        return
                    
                    # Validate ignored logic
                    if roll1 == roll2:
                        # Special case: doubles - ignored can be None, empty, or contain one value
                        if data["w12Ignored"] is not None and len(data["w12Ignored"]) > 1:
                            self.log_test(f"W12 Ignored Logic - {case['description']}", False, 
                                        f"For doubles, w12Ignored should be None, empty, or contain 1 value, got {data['w12Ignored']}")
                            return
                    else:
                        # Normal case: ignored should contain exactly the unused die
                        if not data["w12Ignored"] or len(data["w12Ignored"]) != 1:
                            self.log_test(f"W12 Ignored Logic - {case['description']}", False, 
                                        f"Expected 1 ignored roll, got {data['w12Ignored']}")
                            return
                        
                        if data["w12Ignored"][0] != expected_ignored:
                            self.log_test(f"W12 Ignored Logic - {case['description']}", False, 
                                        f"Ignored should be {expected_ignored}, got {data['w12Ignored'][0]}")
                            return
                
                self.log_test(f"W12 Ignored Logic - {case['description']}", True, 
                            f"Tested {len(results)} rolls, ignored logic correct")
            
        except Exception as e:
            self.log_test("W12 Ignored Logic", False, f"Error: {str(e)}")
    
    def test_response_timing(self):
        """Test 6: Response-Timing - Teste mehrere schnelle Würfe hintereinander"""
        try:
            start_time = time.time()
            response_times = []
            
            for i in range(10):
                payload = {
                    "numD6": 3,
                    "isPreferred": i % 2 == 0,  # Alternate between preferred and normal
                    "isDisadvantaged": False,
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"TimingTest_{i}"
                }
                
                roll_start = time.time()
                response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                       json=payload, timeout=5)
                roll_end = time.time()
                
                response_time = roll_end - roll_start
                response_times.append(response_time)
                
                if response.status_code != 200:
                    self.log_test("Response Timing", False, 
                                f"Roll {i} failed: HTTP {response.status_code}")
                    return
                
                # Validate response structure quickly
                data = response.json()
                if "w12Final" not in data or "total" not in data:
                    self.log_test("Response Timing", False, 
                                f"Roll {i} missing required fields")
                    return
                
                # No delay between requests - test rapid succession
            
            total_time = time.time() - start_time
            avg_response_time = sum(response_times) / len(response_times)
            max_response_time = max(response_times)
            
            # Validate timing requirements
            if max_response_time > 2.0:  # 2 seconds max per request
                self.log_test("Response Timing", False, 
                            f"Slow response detected: max {max_response_time:.3f}s")
                return
            
            if avg_response_time > 1.0:  # 1 second average
                self.log_test("Response Timing", False, 
                            f"Average response too slow: {avg_response_time:.3f}s")
                return
            
            self.log_test("Response Timing", True, 
                        f"10 rapid rolls in {total_time:.3f}s, avg: {avg_response_time:.3f}s, max: {max_response_time:.3f}s")
            
        except Exception as e:
            self.log_test("Response Timing", False, f"Error: {str(e)}")
    
    def test_various_combinations(self):
        """Test 7: Teste verschiedene Kombinationen von numD6, isPreferred, isDisadvantaged"""
        try:
            test_combinations = [
                {"numD6": 0, "isPreferred": True, "description": "0 D6 + Preferred"},
                {"numD6": 1, "isPreferred": True, "description": "1 D6 + Preferred"},
                {"numD6": 6, "isPreferred": True, "description": "6 D6 + Preferred"},
                {"numD6": 12, "isPreferred": True, "description": "12 D6 + Preferred"},
                {"numD6": 0, "isDisadvantaged": True, "description": "0 D6 + Disadvantaged"},
                {"numD6": 1, "isDisadvantaged": True, "description": "1 D6 + Disadvantaged"},
                {"numD6": 6, "isDisadvantaged": True, "description": "6 D6 + Disadvantaged"},
                {"numD6": 12, "isDisadvantaged": True, "description": "12 D6 + Disadvantaged"},
            ]
            
            for combo in test_combinations:
                payload = {
                    "numD6": combo["numD6"],
                    "isPreferred": combo.get("isPreferred", False),
                    "isDisadvantaged": combo.get("isDisadvantaged", False),
                    "isDesperate": False,
                    "isExhausted": False,
                    "rolledBy": f"ComboTest_{combo['description'].replace(' ', '_')}"
                }
                
                response = requests.post(f"{BACKEND_URL}/dice/roll/{TEST_SESSION_ID}", 
                                       json=payload, timeout=10)
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Validate W12 mechanics
                    if combo.get("isPreferred") or combo.get("isDisadvantaged"):
                        if len(data["w12Rolls"]) != 2:
                            self.log_test(f"Combinations - {combo['description']}", False, 
                                        f"Expected 2 W12 rolls, got {len(data['w12Rolls'])}")
                            return
                        
                        if combo.get("isPreferred"):
                            expected_final = max(data["w12Rolls"])
                        else:
                            expected_final = min(data["w12Rolls"])
                        
                        if data["w12Final"] != expected_final:
                            self.log_test(f"Combinations - {combo['description']}", False, 
                                        f"W12 final incorrect: expected {expected_final}, got {data['w12Final']}")
                            return
                    else:
                        if len(data["w12Rolls"]) != 1:
                            self.log_test(f"Combinations - {combo['description']}", False, 
                                        f"Expected 1 W12 roll, got {len(data['w12Rolls'])}")
                            return
                    
                    # Validate D6 count
                    if len(data["d6Rolls"]) != combo["numD6"]:
                        self.log_test(f"Combinations - {combo['description']}", False, 
                                    f"Expected {combo['numD6']} D6 rolls, got {len(data['d6Rolls'])}")
                        return
                    
                    # Validate total calculation
                    expected_total = data["w12Final"] + sum(data["d6Final"])
                    if data["total"] != expected_total:
                        self.log_test(f"Combinations - {combo['description']}", False, 
                                    f"Total incorrect: expected {expected_total}, got {data['total']}")
                        return
                    
                    self.log_test(f"Combinations - {combo['description']}", True, 
                                f"W12: {data['w12Final']}, D6 count: {len(data['d6Rolls'])}, Total: {data['total']}")
                
                else:
                    self.log_test(f"Combinations - {combo['description']}", False, 
                                f"HTTP {response.status_code}: {response.text}")
                    return
                
                time.sleep(0.05)  # Small delay between combinations
            
        except Exception as e:
            self.log_test("Various Combinations", False, f"Error: {str(e)}")
    
    def run_all_tests(self):
        """Run all W12 fix tests"""
        print("=" * 80)
        print("WÜRFELTOOL W12-FIXES TESTING")
        print("=" * 80)
        print(f"Testing against: {BACKEND_URL}")
        print(f"Test Session ID: {TEST_SESSION_ID}")
        print("=" * 80)
        
        # Run all tests
        self.test_normal_dice_roll()
        self.test_preferred_with_different_results()
        self.test_preferred_with_doubles()
        self.test_disadvantaged_with_doubles()
        self.test_w12_ignored_logic()
        self.test_response_timing()
        self.test_various_combinations()
        
        # Summary
        print("\n" + "=" * 80)
        print("TEST SUMMARY")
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
            print("\n🎉 ALL TESTS PASSED!")
        
        print("=" * 80)
        
        return len(self.failed_tests) == 0

if __name__ == "__main__":
    test_suite = W12FixTestSuite()
    success = test_suite.run_all_tests()
    exit(0 if success else 1)