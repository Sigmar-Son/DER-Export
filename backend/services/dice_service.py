import random
from typing import List, Tuple, Optional
from models.dice_roll import DiceRollResult, DiceRollConfig, DiceRollRequest

class DiceService:
    @staticmethod
    def roll_d12() -> int:
        """Roll einen 12-seitigen Würfel (0-11)"""
        return random.randint(0, 11)
    
    @staticmethod
    def roll_d6() -> int:
        """Roll einen 6-seitigen Würfel (1-6)"""
        return random.randint(1, 6)
    
    @staticmethod
    def roll_dice(request: DiceRollRequest) -> DiceRollResult:
        """Führt einen kompletten Würfelwurf durch"""
        
        # Validation: Preferred und Disadvantaged schließen sich aus
        if request.isPreferred and request.isDisadvantaged:
            request.isDisadvantaged = False
        
        config = DiceRollConfig(**request.dict())
        
        # W12 Würfe
        w12_rolls, w12_final, w12_ignored = DiceService._roll_w12(
            request.isPreferred, request.isDisadvantaged
        )
        
        # W6 Würfe
        d6_rolls, d6_final, d6_ignored = DiceService._roll_d6(
            request.numD6, request.isExhausted
        )
        
        # Qualitätsstufe berechnen (Anzahl 6en in gültigen W6-Würfen)
        quality_level = sum(1 for roll in d6_final if roll == 6)
        
        # Endergebnis berechnen
        total = w12_final + sum(d6_final)
        
        # Kritischer Treffer prüfen
        is_critical = w12_final > 9
        
        return DiceRollResult(
            w12Rolls=w12_rolls,
            w12Final=w12_final,
            w12Ignored=w12_ignored,
            d6Rolls=d6_rolls,
            d6Final=d6_final,
            d6Ignored=d6_ignored,
            qualityLevel=quality_level,
            total=total,
            isCritical=is_critical,
            isSecretRoll=request.isSecretRoll,
            rolledBy=request.rolledBy,
            config=config
        )
    
    @staticmethod
    def _roll_w12(is_preferred: bool, is_disadvantaged: bool) -> Tuple[List[int], int, Optional[List[int]]]:
        """Würfelt W12 basierend auf preferred/disadvantaged Modifiers"""
        if is_preferred or is_disadvantaged:
            roll1 = DiceService.roll_d12()
            roll2 = DiceService.roll_d12()
            w12_rolls = [roll1, roll2]
            
            if is_preferred:
                w12_final = max(roll1, roll2)
                w12_ignored = [min(roll1, roll2)]
            else:  # disadvantaged
                w12_final = min(roll1, roll2)
                w12_ignored = [max(roll1, roll2)]
            
            return w12_rolls, w12_final, w12_ignored
        else:
            w12_final = DiceService.roll_d12()
            return [w12_final], w12_final, None
    
    @staticmethod
    def _roll_d6(num_d6: int, is_exhausted: bool) -> Tuple[List[int], List[int], Optional[List[int]]]:
        """Würfelt W6 basierend auf exhausted Modifier"""
        if num_d6 == 0:
            return [], [], None
        
        d6_rolls = [DiceService.roll_d6() for _ in range(num_d6)]
        
        if is_exhausted:
            d6_final = [roll for roll in d6_rolls if roll > 3]
            d6_ignored = [roll for roll in d6_rolls if roll <= 3]
            return d6_rolls, d6_final, d6_ignored if d6_ignored else None
        else:
            return d6_rolls, d6_rolls, None