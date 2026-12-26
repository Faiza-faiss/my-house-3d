import { describe, expect, it } from 'vitest';
import type { Wall } from '../../types/house';
import { mergeWallIntoList, simplifyFreehandToWalls, snapPoint } from '../wallGeometry';

let seq = 0;
const nextId = () => `w-${++seq}`;

describe('wallGeometry', () => {
  it('snaps to existing wall corners before grid', () => {
    const walls: Wall[] = [
      {
        id: 'w1',
        start: { x: 1.23, y: 2.34 },
        end: { x: 5.23, y: 2.34 },
        thicknessM: 0.2,
        isOuter: true,
        paintColor: '#fff',
        materialId: 'plaster',
      },
    ];
    const res = snapPoint({ x: 1.35, y: 2.4 }, walls, [], 0.25, true);
    expect(res.snapType).toBe('corner');
    expect(res.point).toEqual({ x: 1.23, y: 2.34 });
  });

  it('does not duplicate shared walls between adjacent rooms', () => {
    const baseWall: Wall = {
      id: 'w1',
      start: { x: 4, y: 0 },
      end: { x: 4, y: 4 },
      thicknessM: 0.2,
      isOuter: true,
      paintColor: '#fff',
      materialId: 'plaster',
    };

    // Exact same wall drawn again -> should add 0 new walls
    const afterSame = mergeWallIntoList(
      [baseWall],
      {
        start: { x: 4, y: 0 },
        end: { x: 4, y: 4 },
        thicknessM: 0.2,
        isOuter: false,
        paintColor: '#fff',
        materialId: 'plaster',
      },
      nextId
    );
    expect(afterSame).toHaveLength(1);

    // Overlapping longer wall (y: 0 -> 6) -> only adds non-overlapping (4 -> 6)
    const afterExtended = mergeWallIntoList(
      [baseWall],
      {
        start: { x: 4, y: 0 },
        end: { x: 4, y: 6 },
        thicknessM: 0.2,
        isOuter: false,
        paintColor: '#fff',
        materialId: 'plaster',
      },
      nextId
    );
    expect(afterExtended).toHaveLength(2);
    expect(afterExtended[1].start).toEqual({ x: 4, y: 4 });
    expect(afterExtended[1].end).toEqual({ x: 4, y: 6 });
  });

  it('simplifies freehand stroke into straight walls and detects closed loop', () => {
    const stroke = [
      { x: 0, y: 0 },
      { x: 1.5, y: 0.05 },
      { x: 3.0, y: 0.02 },
      { x: 3.05, y: 1.5 },
      { x: 3.02, y: 3.0 },
      { x: 1.5, y: 3.04 },
      { x: 0.02, y: 3.0 },
      { x: 0.03, y: 1.5 },
      { x: 0.1, y: 0.1 },
    ];
    const { vertices, closed } = simplifyFreehandToWalls(stroke, 0.25);
    expect(closed).toBe(true);
    expect(vertices.length).toBe(4);
  });
});
