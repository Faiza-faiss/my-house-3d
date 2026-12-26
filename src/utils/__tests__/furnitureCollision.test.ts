import { describe, expect, it } from 'vitest';
import type { FloorPlan, FurnitureItem } from '../../types/house';
import { checkFurnitureWarnings, snapFurnitureToNearestWall } from '../furnitureCollision';

describe('furnitureCollision', () => {
  const floor: FloorPlan = {
    id: 'f1',
    index: 0,
    name: 'Ground',
    heightM: 3,
    walls: [
      {
        id: 'w1',
        start: { x: 0, y: 0 },
        end: { x: 5, y: 0 },
        thicknessM: 0.2,
        isOuter: true,
        paintColor: '#fff',
        materialId: 'plaster',
      },
    ],
    rooms: [],
    openings: [
      {
        id: 'd1',
        wallId: 'w1',
        type: 'door',
        offsetM: 2,
        widthM: 1,
        heightM: 2.1,
        sillHeightM: 0,
        swing: 'left',
      },
    ],
    stairs: [],
    furniture: [
      {
        id: 'f-existing',
        catalogId: 'table',
        category: 'living',
        name: 'Table',
        position: { x: 3, y: 0, z: 3 },
        rotationDeg: 0,
        sizeM: { width: 1, depth: 1, height: 0.5 },
        color: '#000',
      },
    ],
    roof: { type: 'flat_terrace', parapetHeightM: 0.9, overhangM: 0.3 },
  };

  it('detects wall overlap and door blocking', () => {
    const blockingItem: FurnitureItem = {
      id: 'f-test',
      catalogId: 'sofa',
      category: 'living',
      name: 'Sofa',
      position: { x: 2.5, y: 0, z: 0.1 },
      rotationDeg: 0,
      sizeM: { width: 1.8, depth: 0.8, height: 0.8 },
      color: '#333',
    };
    const w = checkFurnitureWarnings(blockingItem, floor);
    expect(w.overlapsWall).toBe(true);
    expect(w.blocksDoor).toBe(true);
  });

  it('detects overlapping furniture items', () => {
    const overlapping: FurnitureItem = {
      id: 'f-test2',
      catalogId: 'chair',
      category: 'living',
      name: 'Chair',
      position: { x: 3.1, y: 0, z: 3.1 },
      rotationDeg: 0,
      sizeM: { width: 0.7, depth: 0.7, height: 0.8 },
      color: '#333',
    };
    const w = checkFurnitureWarnings(overlapping, floor);
    expect(w.overlapsFurniture).toBe(true);
  });

  it('snaps furniture cleanly against nearest wall', () => {
    const item: FurnitureItem = {
      id: 'f-snap',
      catalogId: 'sofa',
      category: 'living',
      name: 'Sofa',
      position: { x: 1.2, y: 0, z: 1.5 },
      rotationDeg: 0,
      sizeM: { width: 1.6, depth: 0.8, height: 0.8 },
      color: '#333',
    };
    const snapped = snapFurnitureToNearestWall(item, floor);
    expect(snapped).not.toBeNull();
    expect(snapped!.position.z).toBeCloseTo(0.53, 2);
  });
});
