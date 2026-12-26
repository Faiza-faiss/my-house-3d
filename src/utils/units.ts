import type { AreaUnit, LengthUnit } from '../types/house';

// Exact conversion factors to meters and square meters
export const METERS_PER_FOOT = 0.3048;
export const METERS_PER_INCH = 0.0254;
export const METERS_PER_CM = 0.01;
export const METERS_PER_MM = 0.001;

export const SQ_METERS_PER_SQ_FT = 0.09290304;
export const SQ_METERS_PER_SQ_YD = 0.83612736;
export const SQ_METERS_PER_CENT = 40.468564224;
export const SQ_METERS_PER_GUNTHA = 101.17141056;
export const SQ_METERS_PER_ACRE = 4046.8564224;

export const LENGTH_UNIT_LABELS: Record<LengthUnit, string> = {
  ft_in: 'ft & in',
  ft_dec: 'decimal ft',
  in: 'inches',
  m: 'meters',
  cm: 'cm',
  mm: 'mm',
};

export const AREA_UNIT_LABELS: Record<AreaUnit, string> = {
  sqft: 'sq ft',
  sqm: 'sq m',
  sqyd: 'sq yd (gaj)',
  cent: 'cents',
  guntha: 'guntha',
  acre: 'acres',
};

/** Convert a length in meters to a numeric value in the target unit (for ft_in returns decimal feet). */
export function convertLengthFromMeters(meters: number, unit: LengthUnit): number {
  switch (unit) {
    case 'ft_in':
    case 'ft_dec':
      return meters / METERS_PER_FOOT;
    case 'in':
      return meters / METERS_PER_INCH;
    case 'm':
      return meters;
    case 'cm':
      return meters / METERS_PER_CM;
    case 'mm':
      return meters / METERS_PER_MM;
  }
}

/** Convert a numeric length in the given unit to meters. */
export function convertLengthToMeters(value: number, unit: LengthUnit): number {
  switch (unit) {
    case 'ft_in':
    case 'ft_dec':
      return value * METERS_PER_FOOT;
    case 'in':
      return value * METERS_PER_INCH;
    case 'm':
      return value;
    case 'cm':
      return value * METERS_PER_CM;
    case 'mm':
      return value * METERS_PER_MM;
  }
}

/** Format a length in meters for display in the active unit. */
export function formatLength(meters: number, unit: LengthUnit): string {
  if (!Number.isFinite(meters)) return '0';
  const sign = meters < 0 ? '-' : '';
  const abs = Math.abs(meters);

  switch (unit) {
    case 'ft_in': {
      const totalInches = Math.round((abs / METERS_PER_INCH) * 10) / 10;
      let feet = Math.floor(totalInches / 12);
      let inches = Math.round((totalInches - feet * 12) * 10) / 10;
      if (inches >= 12) {
        feet += 1;
        inches = 0;
      }
      const inStr = Number.isInteger(inches) ? String(inches) : inches.toFixed(1);
      return `${sign}${feet}' ${inStr}"`;
    }
    case 'ft_dec': {
      const ft = abs / METERS_PER_FOOT;
      return `${sign}${Number(ft.toFixed(2))} ft`;
    }
    case 'in': {
      const inches = abs / METERS_PER_INCH;
      return `${sign}${Number(inches.toFixed(1))} in`;
    }
    case 'm':
      return `${sign}${Number(abs.toFixed(2))} m`;
    case 'cm': {
      const cm = abs / METERS_PER_CM;
      return `${sign}${Number(cm.toFixed(1))} cm`;
    }
    case 'mm': {
      const mm = abs / METERS_PER_MM;
      return `${sign}${Math.round(mm)} mm`;
    }
  }
}

/**
 * Parse flexible user length strings into meters.
 * Supports: 12'6", 12' 6", 12 ft 6 in, 12.5 ft, 3.8 m, 380 cm, 3800 mm, 150 in, or plain numbers.
 * Returns null if invalid or negative.
 */
export function parseLengthInput(raw: string, defaultUnit: LengthUnit): number | null {
  const input = raw.trim().toLowerCase();
  if (!input) return null;

  // 1. Feet + inches with quotes: e.g. 12'6", 12' 6.5", 12', 12'6
  const quoteMatch = input.match(/^(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*"?)?$/);
  if (quoteMatch) {
    const feet = parseFloat(quoteMatch[1]);
    const inches = quoteMatch[2] ? parseFloat(quoteMatch[2]) : 0;
    if (!Number.isFinite(feet) || !Number.isFinite(inches)) return null;
    return feet * METERS_PER_FOOT + inches * METERS_PER_INCH;
  }

  // 2. Inches only with double quote: e.g. 18"
  const inchQuoteMatch = input.match(/^(\d+(?:\.\d+)?)\s*"$/);
  if (inchQuoteMatch) {
    const inches = parseFloat(inchQuoteMatch[1]);
    return Number.isFinite(inches) ? inches * METERS_PER_INCH : null;
  }

  // 3. Feet + inches with words: e.g. 12 ft 6 in, 12ft6in, 12 feet 6 inches
  const ftInWordMatch = input.match(
    /^(\d+(?:\.\d+)?)\s*(?:ft|feet|foot)\s*(?:(\d+(?:\.\d+)?)\s*(?:in|inch|inches)?)?$/
  );
  if (ftInWordMatch) {
    const feet = parseFloat(ftInWordMatch[1]);
    const inches = ftInWordMatch[2] ? parseFloat(ftInWordMatch[2]) : 0;
    if (!Number.isFinite(feet) || !Number.isFinite(inches)) return null;
    return feet * METERS_PER_FOOT + inches * METERS_PER_INCH;
  }

  // 4. Single explicit unit: m, cm, mm, in
  const unitMatch = input.match(/^(\d+(?:\.\d+)?)\s*(mm|cm|m|meters?|in|inch|inches)$/);
  if (unitMatch) {
    const val = parseFloat(unitMatch[1]);
    const u = unitMatch[2];
    if (!Number.isFinite(val)) return null;
    if (u === 'mm') return val * METERS_PER_MM;
    if (u === 'cm') return val * METERS_PER_CM;
    if (u === 'm' || u.startsWith('meter')) return val;
    if (u === 'in' || u.startsWith('inch')) return val * METERS_PER_INCH;
  }

  // 5. Plain number -> interpret using defaultUnit
  if (/^\d+(?:\.\d+)?$/.test(input)) {
    const val = parseFloat(input);
    if (!Number.isFinite(val)) return null;
    return convertLengthToMeters(val, defaultUnit);
  }

  return null;
}

export function sqMetersFactor(unit: AreaUnit): number {
  switch (unit) {
    case 'sqft':
      return SQ_METERS_PER_SQ_FT;
    case 'sqm':
      return 1;
    case 'sqyd':
      return SQ_METERS_PER_SQ_YD;
    case 'cent':
      return SQ_METERS_PER_CENT;
    case 'guntha':
      return SQ_METERS_PER_GUNTHA;
    case 'acre':
      return SQ_METERS_PER_ACRE;
  }
}

export function convertAreaFromSqMeters(sqMeters: number, unit: AreaUnit): number {
  return sqMeters / sqMetersFactor(unit);
}

export function convertAreaToSqMeters(value: number, unit: AreaUnit): number {
  return value * sqMetersFactor(unit);
}

export function formatArea(sqMeters: number, unit: AreaUnit): string {
  if (!Number.isFinite(sqMeters)) return '0';
  const val = convertAreaFromSqMeters(sqMeters, unit);
  const decimals = unit === 'acre' || unit === 'guntha' ? 3 : unit === 'cent' ? 2 : 1;
  const formatted = Number(val.toFixed(decimals)).toLocaleString(undefined, {
    maximumFractionDigits: decimals,
  });
  return `${formatted} ${AREA_UNIT_LABELS[unit]}`;
}
