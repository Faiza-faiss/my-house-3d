import type { FloorPlan, FurnitureItem } from '../types/house';
import { distance2D } from './geometry';

export interface FurnitureWarnings {
  overlapsWall: boolean;
  overlapsFurniture: boolean;
  blocksDoor: boolean;
  messages: string[];
}

function getItemBounds(item: FurnitureItem) {
  const rad = (item.rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const halfW = (item.sizeM.width * cos + item.sizeM.depth * sin) / 2;
  const halfD = (item.sizeM.width * sin + item.sizeM.depth * cos) / 2;
  return {
    minX: item.position.x - halfW,
    maxX: item.position.x + halfW,
    minZ: item.position.z - halfD,
    maxZ: item.position.z + halfD,
  };
}

export function checkFurnitureWarnings(item: FurnitureItem, floor: FloorPlan): FurnitureWarnings {
  if (item.hidden) {
    return { overlapsWall: false, overlapsFurniture: false, blocksDoor: false, messages: [] };
  }

  const box = getItemBounds(item);
  const rad = (-item.rotationDeg * Math.PI) / 180;
  const halfW = item.sizeM.width / 2;
  const halfD = item.sizeM.depth / 2;

  let overlapsWall = false;
  let overlapsFurniture = false;
  let blocksDoor = false;

  // 1. Check walls (sample center and corners against wall segments)
  for (const wall of floor.walls) {
    const len = distance2D(wall.start, wall.end);
    if (len < 0.05) continue;
    const dx = (wall.end.x - wall.start.x) / len;
    const dy = (wall.end.y - wall.start.y) / len;

    // Project item center onto wall
    const relX = item.position.x - wall.start.x;
    const relY = item.position.z - wall.start.y;
    const along = relX * dx + relY * dy;
    const perp = Math.abs(-relX * dy + relY * dx);

    const effRadius = Math.min(halfW, halfD) * 0.85;
    if (along >= -effRadius && along <= len + effRadius && perp < wall.thicknessM / 2 + effRadius) {
      overlapsWall = true;
    }

    // 2. Check door clearance
    const doors = floor.openings.filter((o) => o.wallId === wall.id && o.type === 'door');
    for (const door of doors) {
      const doorCenter = door.offsetM + door.widthM / 2;
      const dcx = wall.start.x + dx * doorCenter;
      const dcz = wall.start.y + dy * doorCenter;
      const dist = Math.hypot(item.position.x - dcx, item.position.z - dcz);
      if (dist < door.widthM / 2 + Math.max(halfW, halfD) * 0.65) {
        blocksDoor = true;
      }
    }
  }

  // 3. Check other furniture
  for (const other of floor.furniture) {
    if (other.id === item.id || other.hidden) continue;
    // Allow small items (like rugs or table accessories) or items at different elevations
    if (Math.abs((other.elevationM ?? 0) - (item.elevationM ?? 0)) > 0.35) continue;
    const oBox = getItemBounds(other);
    const gap = 0.02;
    if (
      box.minX < oBox.maxX - gap &&
      box.maxX > oBox.minX + gap &&
      box.minZ < oBox.maxZ - gap &&
      box.maxZ > oBox.minZ + gap
    ) {
      overlapsFurniture = true;
      break;
    }
  }

  // Suppress unused warning
  void rad;

  const messages: string[] = [];
  if (overlapsWall) messages.push('Overlaps a wall');
  if (overlapsFurniture) messages.push('Overlaps another item');
  if (blocksDoor) messages.push('Blocks a door swing/pathway');

  return { overlapsWall, overlapsFurniture, blocksDoor, messages };
}

/** Align and snap a furniture item flush against the nearest wall. */
export function snapFurnitureToNearestWall(
  item: FurnitureItem,
  floor: FloorPlan
): { position: { x: number; y: number; z: number }; rotationDeg: number } | null {
  let bestDist = 3.0;
  let bestResult: { position: { x: number; y: number; z: number }; rotationDeg: number } | null = null;

  for (const wall of floor.walls) {
    const len = distance2D(wall.start, wall.end);
    if (len < 0.2) continue;
    const dx = (wall.end.x - wall.start.x) / len;
    const dy = (wall.end.y - wall.start.y) / len;

    const relX = item.position.x - wall.start.x;
    const relY = item.position.z - wall.start.y;
    const t = Math.max(0.2, Math.min(len - 0.2, relX * dx + relY * dy));
    const projX = wall.start.x + t * dx;
    const projZ = wall.start.y + t * dy;

    const dist = Math.hypot(item.position.x - projX, item.position.z - projZ);
    if (dist < bestDist) {
      bestDist = dist;
      // Normal pointing toward item
      const nx = -dy;
      const nz = dx;
      const sideSign = (item.position.x - projX) * nx + (item.position.z - projZ) * nz >= 0 ? 1 : -1;
      const offset = wall.thicknessM / 2 + item.sizeM.depth / 2 + 0.03;
      const wallAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const rot = sideSign > 0 ? wallAngleDeg : (wallAngleDeg + 180) % 360;

      bestResult = {
        position: {
          x: projX + nx * sideSign * offset,
          y: item.position.y,
          z: projZ + nz * sideSign * offset,
        },
        rotationDeg: Math.round(((rot % 360) + 360) % 360),
      };
    }
  }

  return bestResult;
}
