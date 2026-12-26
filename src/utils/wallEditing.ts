import type { Opening, Wall } from '../types/house';
import { distance2D } from './geometry';

/**
 * Split a wall at `tRatio` (0..1, default 0.5) into two collinear segments.
 * Re-attaches any openings on that wall to the segment that contains them.
 */
export function splitWallSegment(
  wall: Wall,
  openings: Opening[],
  tRatio = 0.5,
  makeId: (prefix: string) => string
): { walls: Wall[]; openings: Opening[] } {
  const len = distance2D(wall.start, wall.end);
  const clampedT = Math.max(0.15, Math.min(0.85, tRatio));
  if (len < 0.4) {
    return { walls: [wall], openings };
  }

  const splitDist = len * clampedT;
  const mid = {
    x: wall.start.x + (wall.end.x - wall.start.x) * clampedT,
    y: wall.start.y + (wall.end.y - wall.start.y) * clampedT,
  };

  const w1: Wall = {
    ...wall,
    id: makeId('wall'),
    end: mid,
  };
  const w2: Wall = {
    ...wall,
    id: makeId('wall'),
    start: mid,
  };

  const nextOpenings = openings.map((op) => {
    if (op.wallId !== wall.id) return op;
    const center = op.offsetM + op.widthM / 2;
    if (center <= splitDist) {
      return {
        ...op,
        wallId: w1.id,
        offsetM: Math.max(0.02, Math.min(splitDist - op.widthM - 0.02, op.offsetM)),
      };
    }
    return {
      ...op,
      wallId: w2.id,
      offsetM: Math.max(0.02, op.offsetM - splitDist),
    };
  });

  return { walls: [w1, w2], openings: nextOpenings };
}

/**
 * Erase a portion [startRatio..endRatio] of a wall without deleting the entire wall/room.
 * Keeps remaining 1 or 2 wall segments and preserves openings on the kept spans.
 */
export function eraseWallSection(
  wall: Wall,
  openings: Opening[],
  startRatio = 0.35,
  endRatio = 0.65,
  makeId: (prefix: string) => string
): { walls: Wall[]; removedOpeningIds: string[]; updatedOpenings: Opening[] } {
  const len = distance2D(wall.start, wall.end);
  const r1 = Math.max(0, Math.min(1, startRatio));
  const r2 = Math.max(r1, Math.min(1, endRatio));
  const cutStart = len * r1;
  const cutEnd = len * r2;

  const dx = (wall.end.x - wall.start.x) / Math.max(len, 1e-6);
  const dy = (wall.end.y - wall.start.y) / Math.max(len, 1e-6);

  const keptWalls: Wall[] = [];
  if (cutStart >= 0.25) {
    keptWalls.push({
      ...wall,
      id: makeId('wall'),
      end: { x: wall.start.x + dx * cutStart, y: wall.start.y + dy * cutStart },
    });
  }
  if (len - cutEnd >= 0.25) {
    keptWalls.push({
      ...wall,
      id: makeId('wall'),
      start: { x: wall.start.x + dx * cutEnd, y: wall.start.y + dy * cutEnd },
    });
  }

  const removedOpeningIds: string[] = [];
  const updatedOpenings: Opening[] = [];

  for (const op of openings) {
    if (op.wallId !== wall.id) {
      updatedOpenings.push(op);
      continue;
    }
    const opEnd = op.offsetM + op.widthM;
    if (opEnd <= cutStart && keptWalls[0] && cutStart >= 0.25) {
      updatedOpenings.push({ ...op, wallId: keptWalls[0].id });
    } else if (op.offsetM >= cutEnd && len - cutEnd >= 0.25) {
      const targetWall = cutStart >= 0.25 ? keptWalls[1] : keptWalls[0];
      updatedOpenings.push({ ...op, wallId: targetWall.id, offsetM: op.offsetM - cutEnd });
    } else {
      removedOpeningIds.push(op.id);
    }
  }

  return { walls: keptWalls, removedOpeningIds, updatedOpenings };
}
