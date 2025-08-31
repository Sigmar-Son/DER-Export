// Mock dice rolling logic for frontend-only implementation

export const rollD12 = () => Math.floor(Math.random() * 12);
export const rollD6 = () => Math.floor(Math.random() * 6) + 1;

export const mockRoll = (numD6, options = {}) => {
  const { isPreferred, isDisadvantaged, isDesperate, isExhausted } = options;
  
  // Roll W12(s)
  let w12Rolls = [];
  let w12Final = 0;
  let w12Ignored = [];

  if (isPreferred || isDisadvantaged) {
    const roll1 = rollD12();
    const roll2 = rollD12();
    w12Rolls = [roll1, roll2];
    
    if (isPreferred) {
      w12Final = Math.max(roll1, roll2);
      w12Ignored = [Math.min(roll1, roll2)];
    } else {
      w12Final = Math.min(roll1, roll2);
      w12Ignored = [Math.max(roll1, roll2)];
    }
  } else {
    w12Final = rollD12();
    w12Rolls = [w12Final];
  }

  // Roll D6s
  let d6Rolls = [];
  let d6Final = [];
  let d6Ignored = [];
  let qualityLevel = 0;

  for (let i = 0; i < numD6; i++) {
    const roll = rollD6();
    d6Rolls.push(roll);

    if (isExhausted && roll <= 3) {
      d6Ignored.push(roll);
    } else {
      d6Final.push(roll);
      if (roll === 6) {
        qualityLevel++;
      }
    }
  }

  // Calculate total
  const d6Sum = d6Final.reduce((sum, roll) => sum + roll, 0);
  const total = w12Final + d6Sum;

  // Check for critical hit
  const isCritical = w12Final > 9;

  return {
    w12Rolls,
    w12Final,
    w12Ignored: w12Ignored.length > 0 ? w12Ignored : null,
    d6Rolls,
    d6Final,
    d6Ignored: d6Ignored.length > 0 ? d6Ignored : null,
    qualityLevel,
    total,
    isCritical,
    timestamp: new Date().toISOString()
  };
};