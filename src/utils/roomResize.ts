import type { FloorPlan, Opening, Point2D, Room, Wall } from '../types/house';
import { distance2D, getBoundingBox } from './geometry';

/** Build exact polygon vertices for Rectangle, Square, or L-Shape rooms. */
export function buildExactRoomVertices(
  origin: Point2D,
  shape: 'rect' | 'square' | 'l_shape',
  widthM: number,
  lengthM: number,
  lCutRatioW = 0.45,
  lCutRatioL = 0.45
): Point2D[] {
  const w = Math.max(0.5, widthM);
  const l = shape === 'square' ? w : Math.max(0.5, lengthM);

  if (shape === 'l_shape') {
    const cw = Math.max(0.3, w * lCutRatioW);
    const cl = Math.max(0.3, l * lCutRatioL);
    return [
      { x: origin.x, y: origin.y },
      { x: origin.x + w, y: origin.y },
      { x: origin.x + w, y: origin.y + (l - cl) },
      { x: origin.x + (w - cw), y: origin.y + (l - cl) },
      { x: origin.x + (w - cw), y: origin.y + l },
      { x: origin.x, y: origin.y + l },
    ];
  }

  return [
    { x: origin.x, y: origin.y },
    { x: origin.x + w, y: origin.y },
    { x: origin.x + w, y: origin.y + l },
    { x: origin.x, y: origin.y + l },
  ];
}

/**
 * Resize an existing room to exact widthM & lengthM anchored at its top-left (minX, minY),
 * updating any wall endpoints that coincide with the room's vertices and clamping openings.
 */
export function resizeRoomAndWalls(
  room: Room,
  floor: FloorPlan,
  newWidthM: number,
  newLengthM: number
): { vertices: Point2D[]; walls: Wall[]; openings: Opening[] } {
  const box = getBoundingBox(room.vertices);
  const oldW = Math.max(0.1, box.width);
  const oldL = Math.max(0.1, box.height);
  const sx = Math.max(0.5, newWidthM) / oldW;
  const sy = Math.max(0.5, newLengthM) / oldL;

  const mapPt = (p: Point2D): Point2D => ({
    x: box.minX + (p.x - box.minX) * sx,
    y: box.minY + (p.y - box.minY) * sy,
  });

  const nextVertices = room.vertices.map(mapPt);

  // Update wall endpoints that match any vertex of this room (within 5 cm)
  const matchesRoomVertex = (pt: Point2D) =>
    room.vertices.some((rv) => distance2D(rv, pt) < 0.05);

  const nextWalls = floor.walls.map((w) => {
    const sMatch = matchesRoomVertex(w.start);
    const eMatch = matchesRoomVertex(w.end);
    if (!sMatch && !eMatch) return w;
    return {
      ...w,
      start: sMatch ? mapPt(w.start) : w.start,
      end: eMatch ? mapPt(w.end) : w.end,
    };
  });

  // Clamp openings so they stay within resized host walls
  const nextOpenings = floor.openings.map((op) => {
    const host = nextWalls.find((w) => w.id === op.wallId);
    if (!host) return op;
    const wLen = distance2D(host.start, host.end);
    const clampedWidth = Math.min(op.widthM, Math.max(0.3, wLen - 0.1));
    const clampedOffset = Math.max(0.05, Math.min(wLen - clampedWidth - 0.05, op.offsetM));
    return { ...op, widthM: clampedWidth, offsetM: clampedOffset };
  });

  return { vertices: nextVertices, walls: nextWalls, openings: nextOpenings };
}
