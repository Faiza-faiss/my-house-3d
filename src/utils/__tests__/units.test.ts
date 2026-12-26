import { describe, expect, it } from 'vitest';
import {
  METERS_PER_FOOT,
  METERS_PER_INCH,
  SQ_METERS_PER_ACRE,
  SQ_METERS_PER_CENT,
  SQ_METERS_PER_GUNTHA,
  SQ_METERS_PER_SQ_FT,
  SQ_METERS_PER_SQ_YD,
  convertAreaFromSqMeters,
  convertAreaToSqMeters,
  convertLengthFromMeters,
  convertLengthToMeters,
  formatArea,
  formatLength,
  parseLengthInput,
} from '../units';

describe('length conversions', () => {
  it('uses exact foot and inch to meter constants', () => {
    expect(convertLengthToMeters(1, 'ft_dec')).toBeCloseTo(0.3048, 8);
    expect(convertLengthToMeters(1, 'in')).toBeCloseTo(0.0254, 8);
    expect(convertLengthToMeters(100, 'cm')).toBeCloseTo(1, 8);
    expect(convertLengthToMeters(1000, 'mm')).toBeCloseTo(1, 8);
  });

  it('round-trips meters across all length units', () => {
    const meters = 12.345;
    for (const unit of ['ft_dec', 'in', 'm', 'cm', 'mm'] as const) {
      const converted = convertLengthFromMeters(meters, unit);
      expect(convertLengthToMeters(converted, unit)).toBeCloseTo(meters, 8);
    }
  });

  it('formats lengths cleanly in each unit', () => {
    expect(formatLength(3.81, 'ft_in')).toBe(`12' 6"`);
    expect(formatLength(12 * METERS_PER_FOOT, 'ft_dec')).toBe('12 ft');
    expect(formatLength(10 * METERS_PER_INCH, 'in')).toBe('10 in');
    expect(formatLength(3.8, 'm')).toBe('3.8 m');
    expect(formatLength(3.8, 'cm')).toBe('380 cm');
    expect(formatLength(3.8, 'mm')).toBe('3800 mm');
  });
});

describe('flexible length input parser', () => {
  it('parses feet and inches formats', () => {
    expect(parseLengthInput(`12'6"`, 'm')).toBeCloseTo(12 * 0.3048 + 6 * 0.0254, 6);
    expect(parseLengthInput(`12' 6"`, 'm')).toBeCloseTo(12 * 0.3048 + 6 * 0.0254, 6);
    expect(parseLengthInput('12 ft 6 in', 'm')).toBeCloseTo(12 * 0.3048 + 6 * 0.0254, 6);
    expect(parseLengthInput('12ft6in', 'm')).toBeCloseTo(12 * 0.3048 + 6 * 0.0254, 6);
    expect(parseLengthInput('12.5 ft', 'm')).toBeCloseTo(12.5 * 0.3048, 6);
  });

  it('parses metric and inch formats', () => {
    expect(parseLengthInput('3.8 m', 'ft_in')).toBeCloseTo(3.8, 6);
    expect(parseLengthInput('380 cm', 'ft_in')).toBeCloseTo(3.8, 6);
    expect(parseLengthInput('3800 mm', 'ft_in')).toBeCloseTo(3.8, 6);
    expect(parseLengthInput('150 in', 'm')).toBeCloseTo(150 * 0.0254, 6);
    expect(parseLengthInput('24"', 'm')).toBeCloseTo(24 * 0.0254, 6);
  });

  it('interprets plain numbers in the active default unit', () => {
    expect(parseLengthInput('10', 'm')).toBeCloseTo(10, 6);
    expect(parseLengthInput('10', 'ft_dec')).toBeCloseTo(3.048, 6);
    expect(parseLengthInput('10', 'ft_in')).toBeCloseTo(3.048, 6);
    expect(parseLengthInput('250', 'cm')).toBeCloseTo(2.5, 6);
  });

  it('rejects invalid or negative inputs', () => {
    expect(parseLengthInput('', 'm')).toBeNull();
    expect(parseLengthInput('-5 m', 'm')).toBeNull();
    expect(parseLengthInput('abc', 'm')).toBeNull();
  });
});

describe('area conversions', () => {
  it('uses exact area conversion constants', () => {
    expect(convertAreaToSqMeters(1, 'sqft')).toBeCloseTo(SQ_METERS_PER_SQ_FT, 10);
    expect(convertAreaToSqMeters(1, 'sqyd')).toBeCloseTo(SQ_METERS_PER_SQ_YD, 10);
    expect(convertAreaToSqMeters(1, 'cent')).toBeCloseTo(SQ_METERS_PER_CENT, 10);
    expect(convertAreaToSqMeters(1, 'guntha')).toBeCloseTo(SQ_METERS_PER_GUNTHA, 10);
    expect(convertAreaToSqMeters(1, 'acre')).toBeCloseTo(SQ_METERS_PER_ACRE, 10);
  });

  it('converts 1 acre = 100 cents = 40 guntha = 43560 sq ft', () => {
    const oneAcreSqM = convertAreaToSqMeters(1, 'acre');
    expect(convertAreaFromSqMeters(oneAcreSqM, 'cent')).toBeCloseTo(100, 6);
    expect(convertAreaFromSqMeters(oneAcreSqM, 'guntha')).toBeCloseTo(40, 6);
    expect(convertAreaFromSqMeters(oneAcreSqM, 'sqft')).toBeCloseTo(43560, 4);
    expect(convertAreaFromSqMeters(oneAcreSqM, 'sqyd')).toBeCloseTo(4840, 4);
  });

  it('formats area with unit label', () => {
    const sqM = convertAreaToSqMeters(1200, 'sqft');
    expect(formatArea(sqM, 'sqft')).toContain('1,200');
    expect(formatArea(sqM, 'sqft')).toContain('sq ft');
  });
});
