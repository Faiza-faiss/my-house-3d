import type { LengthUnit } from '../types/house';
import { convertLengthToMeters } from './units';

/**
 * Compute exact movement step in meters for arrow-key nudging:
 * - Default: 1 project unit
 * - Shift: 10 project units
 * - Ctrl / Meta: 0.1 project units
 */
export function getNudgeStepMeters(
  unit: LengthUnit,
  shiftKey: boolean,
  ctrlKey: boolean
): number {
  const base = convertLengthToMeters(1, unit);
  if (shiftKey) return base * 10;
  if (ctrlKey) return base * 0.1;
  return base;
}

/** Clamp an opening's offset along its host wall after nudging. */
export function clampOpeningOffset(
  currentOffsetM: number,
  deltaM: number,
  widthM: number,
  wallLengthM: number
): number {
  const minOff = 0.05;
  const maxOff = Math.max(minOff, wallLengthM - widthM - 0.05);
  return Math.max(minOff, Math.min(maxOff, currentOffsetM + deltaM));
}
