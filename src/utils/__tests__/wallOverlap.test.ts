import { describe, expect, it } from 'vitest';
import type { Wall } from '../../types/house';
import { detectOverlappingWalls } from '../wallOverlap';

const makeWall = (
  id: string,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  thicknessM = 0.2
): Wall => ({
  id,
  start: { x: sx, y: sy },
  end: { x: ex, y: ey },
  thicknessM,
  isOuter: true,
  paintColor: '#fff',
  materialId: 'plaster',
});

describe('wallOverlap detection', () => {
  it('detects two identical overlapping walls and assigns distinct colors', () => {
    const w1 = makeWall('w1', 0, 0, 5, 0);
    const w2 = makeWall('w2', 0, 0, 5, 0);
    const res = detectOverlappingWalls([w1, w2]);
    expect(res.overlappingWallIds.size).toBe(2);
    expect(res.colorByWallId.get('w1')).not.toBe(res.colorByWallId.get('w2'));
    expect(res.overlapSegments).toHaveLength(1);
  });

  it('detects partially overlapping diagonal walls with different endpoints', () => {
    const w1 = makeWall('w1', 0, 0, 4, 4);
    const w2 = makeWall('w2', 2, 2, 6, 6);
    const res = detectOverlappingWalls([w1, w2]);
    expect(res.overlappingWallIds.has('w1')).toBe(true);
    expect(res.overlappingWallIds.has('w2')).toBe(true);
  });

  it('does not flag walls meeting at a corner or perpendicular intersection', () => {
    const w1 = makeWall('w1', 0, 0, 4, 0);
    const w2 = makeWall('w2', 4, 0, 4, 4); // L corner
    const w3 = makeWall('w3', 2, -2, 2, 2); // T/cross intersection
    const res = detectOverlappingWalls([w1, w2, w3]);
    expect(res.overlappingWallIds.size).toBe(0);
    expect(res.overlapSegments).toHaveLength(0);
  });

  it('handles 3 overlapping walls in the same location with distinct colors', () => {
    const w1 = makeWall('w1', 0, 1, 6, 1);
    const w2 = makeWall('w2', 1, 1.05, 5, 1.05);
    const w3 = makeWall('w3', 2, 0.98, 6, 0.98);
    const res = detectOverlappingWalls([w1, w2, w3]);
    expect(res.overlappingWallIds.size).toBe(3);
    const colors = new Set([
      res.colorByWallId.get('w1'),
      res.colorByWallId.get('w2'),
      res.colorByWallId.get('w3'),
    ]);
    expect(colors.size).toBe(3);
  });
});
