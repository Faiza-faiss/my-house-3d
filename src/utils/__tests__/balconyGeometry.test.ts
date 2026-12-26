import { describe, expect, it } from 'vitest';
import type { Balcony } from '../../types/house';
import {
  getBalconyAreaSqM,
  getBalconyRailingSegments,
  getLocalBalconyVertices,
} from '../balconyGeometry';

function makeBalcony(overrides: Partial<Balcony> = {}): Balcony {
  return {
    id: 'b1',
    name: 'Balcony 1',
    shape: 'rect',
    position: { x: 4, y: 8 },
    rotationDeg: 0,
    widthM: 3,
    depthM: 1.5,
    floorThicknessM: 0.15,
    wallOffsetM: 0,
    railing: {
      style: 'modern_glass',
      heightM: 1.05,
      thicknessM: 0.05,
      material: 'Glass & Steel',
      color: '#94a3b8',
      glassOpacity: 0.45,
      barSpacingM: 0.12,
      barCount: 4,
      handrailStyle: 'round',
      postStyle: 'square',
      edges: { front: true, left: true, right: true, back: false },
    },
    floor: {
      material: 'wooden_decking',
      color: '#92400e',
      finish: 'textured',
    },
    ...overrides,
  };
}

describe('balconyGeometry', () => {
  it('computes accurate area for rectangular, square, and semi-circular balconies', () => {
    expect(getBalconyAreaSqM(makeBalcony({ shape: 'rect', widthM: 4, depthM: 2 }))).toBeCloseTo(8, 5);
    expect(getBalconyAreaSqM(makeBalcony({ shape: 'square', widthM: 3, depthM: 1 }))).toBeCloseTo(9, 5);
    const semi = makeBalcony({ shape: 'semi_circular', widthM: 4, depthM: 2 });
    expect(getLocalBalconyVertices(semi).length).toBeGreaterThan(10);
    expect(getBalconyAreaSqM(semi)).toBeGreaterThan(5);
  });

  it('generates railings only for enabled edges', () => {
    const bAll3 = makeBalcony();
    expect(getBalconyRailingSegments(bAll3)).toHaveLength(3); // front, left, right (back=false)

    const bFrontOnly = makeBalcony({
      railing: {
        ...makeBalcony().railing,
        edges: { front: true, left: false, right: false, back: false },
      },
    });
    expect(getBalconyRailingSegments(bFrontOnly)).toHaveLength(1);
    expect(getBalconyRailingSegments(bFrontOnly)[0].edge).toBe('front');
  });
});
