import { describe, expect, it } from 'vitest';
import { clampOpeningOffset, getNudgeStepMeters } from '../nudge';

describe('keyboard precision nudge', () => {
  it('computes exact 1x, 10x (Shift), and 0.1x (Ctrl) steps in meters', () => {
    expect(getNudgeStepMeters('m', false, false)).toBeCloseTo(1, 6);
    expect(getNudgeStepMeters('m', true, false)).toBeCloseTo(10, 6);
    expect(getNudgeStepMeters('m', false, true)).toBeCloseTo(0.1, 6);

    expect(getNudgeStepMeters('ft_in', false, false)).toBeCloseTo(0.3048, 6);
    expect(getNudgeStepMeters('ft_in', true, false)).toBeCloseTo(3.048, 6);
    expect(getNudgeStepMeters('ft_in', false, true)).toBeCloseTo(0.03048, 6);

    expect(getNudgeStepMeters('cm', false, false)).toBeCloseTo(0.01, 6);
    expect(getNudgeStepMeters('mm', false, false)).toBeCloseTo(0.001, 6);
    expect(getNudgeStepMeters('in', false, false)).toBeCloseTo(0.0254, 6);
  });

  it('clamps door/window offset cleanly within host wall', () => {
    expect(clampOpeningOffset(1.0, 0.3048, 1.0, 5.0)).toBeCloseTo(1.3048, 5);
    expect(clampOpeningOffset(0.1, -1.0, 1.0, 5.0)).toBeCloseTo(0.05, 5);
    expect(clampOpeningOffset(3.5, 1.0, 1.0, 5.0)).toBeCloseTo(3.95, 5);
  });
});
