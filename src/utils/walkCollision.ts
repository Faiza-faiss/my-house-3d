import type { Opening, Point2D, Stair, Wall } from '../types/house';
import { distance2D } from './geometry';

/**
 * Check if moving to (nx, nz) collides with any wall on the floor,
 * allowing passage through doors and plain openings.
 */
export function resolveWalkCollision(
  curr: Point2D,
  next: Point2D,
  walls: Wall[],
  openings: Opening[],
  playerRadius = 0.25
): Point2D {
  const tryMove = (candidate: Point2D): boolean => {
    for (const wall of walls) {
      const len = distance2D(wall.start, wall.end);
      if (len < 0.05) continue;
      const dx = (wall.end.x - wall.start.x) / len;
      const dy = (wall.end.y - wall.start.y) / len;

      // Local coordinates relative to wall.start
      const relX = candidate.x - wall.start.x;
      const relY = candidate.y - wall.start.y;
      const along = relX * dx + relY * dy;
      const perp = Math.abs(-relX * dy + relY * dx);

      const halfThick = wall.thicknessM / 2 + playerRadius;
      if (along >= -playerRadius && along <= len + playerRadius && perp < halfThick) {
        // Check if inside a passable door or opening
        const wallOpenings = openings.filter(
          (o) => o.wallId === wall.id && (o.type === 'door' || o.type === 'opening')
        );
        const insideDoor = wallOpenings.some(
          (o) => along >= o.offsetM + 0.05 && along <= o.offsetM + o.widthM - 0.05
        );
        if (!insideDoor) {
          return false;
        }
      }
    }
    return true;
  };

  if (tryMove(next)) return next;
  // Try sliding along X or Y independently
  const slideX = { x: next.x, y: curr.y };
  if (tryMove(slideX)) return slideX;
  const slideY = { x: curr.x, y: next.y };
  if (tryMove(slideY)) return slideY;
  return curr;
}

/** Check if player position is inside a stair footprint. */
export function isInsideStair(pos: Point2D, stairs: Stair[]): Stair | null {
  for (const s of stairs) {
    const rad = (-s.rotationDeg * Math.PI) / 180;
    const dx = pos.x - s.position.x;
    const dy = pos.y - s.position.y;
    const lx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ly = dx * Math.sin(rad) + dy * Math.cos(rad);
    if (Math.abs(lx) <= s.lengthM / 2 && Math.abs(ly) <= s.widthM / 2) {
      return s;
    }
  }
  return null;
}
