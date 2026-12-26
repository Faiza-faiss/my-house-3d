import { describe, expect, it } from 'vitest';
import type { Opening, Stair, Wall } from '../../types/house';
import { isInsideStair, resolveWalkCollision } from '../walkCollision';

describe('walkCollision', () => {
  const wall: Wall = {
    id: 'w1',
    start: { x: 0, y: 2 },
    end: { x: 6, y: 2 },
    thicknessM: 0.2,
    isOuter: false,
    paintColor: '#fff',
    materialId: 'plaster',
  };

  const door: Opening = {
    id: 'd1',
    wallId: 'w1',
    type: 'door',
    offsetM: 2,
    widthM: 1.2,
    heightM: 2.1,
    sillHeightM: 0,
    swing: 'left',
  };

  it('blocks walking through solid wall', () => {
    const res = resolveWalkCollision({ x: 1, y: 1.5 }, { x: 1, y: 2.0 }, [wall], [door], 0.25);
    expect(res.y).toBe(1.5);
  });

  it('allows walking through a door opening', () => {
    const res = resolveWalkCollision({ x: 2.6, y: 1.5 }, { x: 2.6, y: 2.0 }, [wall], [door], 0.25);
    expect(res).toEqual({ x: 2.6, y: 2.0 });
  });

  it('detects when player steps onto a stair', () => {
    const stair: Stair = {
      id: 's1',
      position: { x: 5, y: 5 },
      rotationDeg: 0,
      widthM: 1.2,
      lengthM: 2.4,
      type: 'straight',
    };
    expect(isInsideStair({ x: 5, y: 5 }, [stair])).not.toBeNull();
    expect(isInsideStair({ x: 1, y: 1 }, [stair])).toBeNull();
  });
});
