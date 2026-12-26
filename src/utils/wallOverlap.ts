import type { Point2D, Wall } from '../types/house';
import { distance2D } from './geometry';

export const OVERLAP_PALETTE = [
  '#ef4444', // Red
  '#f97316', // Orange
  '#8b5cf6', // Violet
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#eab308', // Amber
];

export interface OverlapSegment {
  start: Point2D;
  end: Point2D;
  wallIds: [string, string];
}

export interface WallOverlapResult {
  overlappingWallIds: Set<string>;
  colorByWallId: Map<string, string>;
  overlapSegments: OverlapSegment[];
  pairs: Array<[string, string]>;
}

/**
 * Detect completely or partially overlapping walls on a floor, accounting for
 * wall thickness and angled geometry while avoiding corner/T-junction false positives.
 */
export function detectOverlappingWalls(walls: Wall[]): WallOverlapResult {
  const visibleWalls = walls.filter((w) => !w.hidden);
  const overlappingWallIds = new Set<string>();
  const colorByWallId = new Map<string, string>();
  const overlapSegments: OverlapSegment[] = [];
  const pairs: Array<[string, string]> = [];

  for (let i = 0; i < visibleWalls.length; i++) {
    const wA = visibleWalls[i];
    const lenA = distance2D(wA.start, wA.end);
    if (lenA < 0.05) continue;
    const dxA = (wA.end.x - wA.start.x) / lenA;
    const dyA = (wA.end.y - wA.start.y) / lenA;

    for (let j = i + 1; j < visibleWalls.length; j++) {
      const wB = visibleWalls[j];
      const lenB = distance2D(wB.start, wB.end);
      if (lenB < 0.05) continue;
      const dxB = (wB.end.x - wB.start.x) / lenB;
      const dyB = (wB.end.y - wB.start.y) / lenB;

      // 1. Must be nearly parallel / collinear (sin(angle) <= 0.05 ≈ 2.86°)
      const cross = Math.abs(dxA * dyB - dyA * dxB);
      if (cross > 0.05) continue;

      // 2. Perpendicular distance between lines must be within combined half-thicknesses
      const perpDist = Math.abs(
        (wB.start.x - wA.start.x) * dyA - (wB.start.y - wA.start.y) * dxA
      );
      const maxPerp = Math.max(0.05, (wA.thicknessM + wB.thicknessM) * 0.55);
      if (perpDist > maxPerp) continue;

      // 3. Project wB onto wA's 1D axis [0, lenA]
      const t1 = (wB.start.x - wA.start.x) * dxA + (wB.start.y - wA.start.y) * dyA;
      const t2 = (wB.end.x - wA.start.x) * dxA + (wB.end.y - wA.start.y) * dyA;
      const bMin = Math.min(t1, t2);
      const bMax = Math.max(t1, t2);

      const ovStart = Math.max(0, bMin);
      const ovEnd = Math.min(lenA, bMax);
      const overlapLen = ovEnd - ovStart;

      // Ignore corner touches / micro-overlaps <= 8 cm
      if (overlapLen <= 0.08) continue;

      overlappingWallIds.add(wA.id);
      overlappingWallIds.add(wB.id);
      pairs.push([wA.id, wB.id]);

      overlapSegments.push({
        start: { x: wA.start.x + dxA * ovStart, y: wA.start.y + dyA * ovStart },
        end: { x: wA.start.x + dxA * ovEnd, y: wA.start.y + dyA * ovEnd },
        wallIds: [wA.id, wB.id],
      });
    }
  }

  // Assign a distinct deterministic color to each overlapping wall
  let colorIdx = 0;
  for (const w of visibleWalls) {
    if (overlappingWallIds.has(w.id)) {
      colorByWallId.set(w.id, OVERLAP_PALETTE[colorIdx % OVERLAP_PALETTE.length]);
      colorIdx += 1;
    }
  }

  return { overlappingWallIds, colorByWallId, overlapSegments, pairs };
}
