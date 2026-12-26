import { describe, expect, it } from 'vitest';
import type { Opening, Wall } from '../../types/house';
import { eraseWallSection, splitWallSegment } from '../wallEditing';

let seq = 0;
const nextId = (p: string) => `${p}-${++seq}`;

describe('wallEditing', () => {
  const wall: Wall = {
    id: 'w-orig',
    start: { x: 0, y: 0 },
    end: { x: 6, y: 0 },
    thicknessM: 0.2,
    isOuter: true,
    paintColor: '#fff',
    materialId: 'plaster',
  };

  const doorOnRight: Opening = {
    id: 'd-right',
    wallId: 'w-orig',
    type: 'door',
    offsetM: 4.0,
    widthM: 1.0,
    heightM: 2.1,
    sillHeightM: 0,
    swing: 'left',
  };

  it('splits a wall into 2 segments and re-attaches openings cleanly', () => {
    const res = splitWallSegment(wall, [doorOnRight], 0.5, nextId);
    expect(res.walls).toHaveLength(2);
    expect(res.walls[0].end).toEqual({ x: 3, y: 0 });
    expect(res.walls[1].start).toEqual({ x: 3, y: 0 });
    expect(res.openings[0].wallId).toBe(res.walls[1].id);
    expect(res.openings[0].offsetM).toBeCloseTo(1.0, 5);
  });

  it('erases middle section of a wall while preserving remaining segments and openings', () => {
    const res = eraseWallSection(wall, [doorOnRight], 0.3, 0.6, nextId);
    expect(res.walls).toHaveLength(2);
    expect(res.walls[0].end.x).toBeCloseTo(1.8, 5);
    expect(res.walls[1].start.x).toBeCloseTo(3.6, 5);
    expect(res.removedOpeningIds).toHaveLength(0);
    const reattached = res.updatedOpenings.find((o) => o.id === 'd-right');
    expect(reattached?.wallId).toBe(res.walls[1].id);
    expect(reattached?.offsetM).toBeCloseTo(0.4, 5);
  });
});
