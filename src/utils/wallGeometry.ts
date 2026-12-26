import type { Point2D, Wall } from '../types/house';
import { distance2D } from './geometry';

const EPS = 0.02; // 2 cm tolerance for collinearity / overlap

export interface SnapResult {
  point: Point2D;
  snapType: 'corner' | 'wall' | 'grid' | 'none';
}

function projectPointOnSegment(p: Point2D, a: Point2D, b: Point2D): { proj: Point2D; t: number; dist: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-9) {
    return { proj: { ...a }, t: 0, dist: distance2D(p, a) };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const proj = { x: a.x + t * dx, y: a.y + t * dy };
  return { proj, t, dist: distance2D(p, proj) };
}

/** Snap a point to wall corners, wall lines, plot corners, or grid. */
export function snapPoint(
  raw: Point2D,
  walls: Wall[],
  extraCorners: Point2D[],
  gridSizeM: number,
  snapEnabled: boolean,
  thresholdM = 0.35
): SnapResult {
  if (!snapEnabled) {
    return { point: raw, snapType: 'none' };
  }

  // 1. Snap to existing wall endpoints or plot corners
  let bestCorner: Point2D | null = null;
  let bestCornerDist = thresholdM;

  for (const w of walls) {
    for (const pt of [w.start, w.end]) {
      const d = distance2D(raw, pt);
      if (d < bestCornerDist) {
        bestCornerDist = d;
        bestCorner = pt;
      }
    }
  }
  for (const pt of extraCorners) {
    const d = distance2D(raw, pt);
    if (d < bestCornerDist) {
      bestCornerDist = d;
      bestCorner = pt;
    }
  }
  if (bestCorner) {
    return { point: { ...bestCorner }, snapType: 'corner' };
  }

  // 2. Snap to existing wall lines
  let bestWallProj: Point2D | null = null;
  let bestWallDist = thresholdM;
  for (const w of walls) {
    const { proj, dist } = projectPointOnSegment(raw, w.start, w.end);
    if (dist < bestWallDist) {
      bestWallDist = dist;
      bestWallProj = proj;
    }
  }
  if (bestWallProj) {
    return { point: bestWallProj, snapType: 'wall' };
  }

  // 3. Snap to grid
  if (gridSizeM > 0) {
    return {
      point: {
        x: Math.round(raw.x / gridSizeM) * gridSizeM,
        y: Math.round(raw.y / gridSizeM) * gridSizeM,
      },
      snapType: 'grid',
    };
  }

  return { point: raw, snapType: 'none' };
}

/** Merge a candidate wall into an existing wall list without duplicating collinear overlapping segments. */
export function mergeWallIntoList(
  existingWalls: Wall[],
  candidate: Omit<Wall, 'id'>,
  makeId: () => string
): Wall[] {
  const len = distance2D(candidate.start, candidate.end);
  if (len < 0.05) return existingWalls;

  const dx = (candidate.end.x - candidate.start.x) / len;
  const dy = (candidate.end.y - candidate.start.y) / len;

  // Represent candidate as 1D interval [0, len] along (dx, dy) from candidate.start
  let remaining: Array<[number, number]> = [[0, len]];

  for (const w of existingWalls) {
    const wLen = distance2D(w.start, w.end);
    if (wLen < 0.05) continue;
    const wdx = (w.end.x - w.start.x) / wLen;
    const wdy = (w.end.y - w.start.y) / wLen;

    // Parallel check (|cross| < 0.02)
    const cross = Math.abs(dx * wdy - dy * wdx);
    if (cross > 0.02) continue;

    // Distance from w.start to candidate line
    const perpDist = Math.abs(
      (w.start.x - candidate.start.x) * dy - (w.start.y - candidate.start.y) * dx
    );
    if (perpDist > EPS) continue;

    // Project w.start and w.end onto candidate axis
    const t1 = (w.start.x - candidate.start.x) * dx + (w.start.y - candidate.start.y) * dy;
    const t2 = (w.end.x - candidate.start.x) * dx + (w.end.y - candidate.start.y) * dy;
    const wMin = Math.min(t1, t2);
    const wMax = Math.max(t1, t2);

    const nextRemaining: Array<[number, number]> = [];
    for (const [rStart, rEnd] of remaining) {
      if (wMax <= rStart + EPS || wMin >= rEnd - EPS) {
        nextRemaining.push([rStart, rEnd]);
      } else {
        if (wMin > rStart + EPS) {
          nextRemaining.push([rStart, wMin]);
        }
        if (wMax < rEnd - EPS) {
          nextRemaining.push([wMax, rEnd]);
        }
      }
    }
    remaining = nextRemaining;
    if (remaining.length === 0) break;
  }

  const additions: Wall[] = remaining
    .filter(([a, b]) => b - a >= 0.05)
    .map(([a, b]) => ({
      ...candidate,
      id: makeId(),
      start: {
        x: candidate.start.x + dx * a,
        y: candidate.start.y + dy * a,
      },
      end: {
        x: candidate.start.x + dx * b,
        y: candidate.start.y + dy * b,
      },
    }));

  return [...existingWalls, ...additions];
}

function perpendicularDistance(pt: Point2D, lineStart: Point2D, lineEnd: Point2D): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-9) return distance2D(pt, lineStart);
  return Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x) / len;
}

function douglasPeucker(points: Point2D[], epsilon: number): Point2D[] {
  if (points.length <= 2) return points;
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = douglasPeucker(points.slice(0, index + 1), epsilon);
    const right = douglasPeucker(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [points[0], points[end]];
}

/**
 * Convert a freehand stroke into clean straight wall vertices.
 * Returns { vertices, closed }.
 */
export function simplifyFreehandToWalls(
  rawPoints: Point2D[],
  epsilonM = 0.25
): { vertices: Point2D[]; closed: boolean } {
  if (rawPoints.length < 2) {
    return { vertices: rawPoints, closed: false };
  }

  const simplified = douglasPeucker(rawPoints, epsilonM);
  if (simplified.length < 2) {
    return { vertices: simplified, closed: false };
  }

  // Axis-align segments that are within 12 degrees of horizontal or vertical
  const aligned: Point2D[] = [{ ...simplified[0] }];
  const angleTolRad = (12 * Math.PI) / 180;

  for (let i = 1; i < simplified.length; i++) {
    const prev = aligned[aligned.length - 1];
    const curr = { ...simplified[i] };
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.15) continue;

    const angle = Math.atan2(Math.abs(dy), Math.abs(dx));
    if (angle < angleTolRad) {
      curr.y = prev.y;
    } else if (Math.abs(angle - Math.PI / 2) < angleTolRad) {
      curr.x = prev.x;
    }
    aligned.push(curr);
  }

  if (aligned.length >= 3 && distance2D(aligned[0], aligned[aligned.length - 1]) < 0.8) {
    aligned.pop();
    return { vertices: aligned, closed: true };
  }

  return { vertices: aligned, closed: false };
}
