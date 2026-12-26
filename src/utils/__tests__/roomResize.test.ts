import { describe, expect, it } from 'vitest';
import type { FloorPlan, Room } from '../../types/house';
import { getBoundingBox, polygonAreaSqM } from '../geometry';
import { buildExactRoomVertices, resizeRoomAndWalls } from '../roomResize';

describe('roomResize & exact room dimensions', () => {
  it('builds exact rectangle, square, and L-shaped room vertices', () => {
    const rect = buildExactRoomVertices({ x: 1, y: 2 }, 'rect', 5, 4);
    expect(polygonAreaSqM(rect)).toBeCloseTo(20, 5);

    const sq = buildExactRoomVertices({ x: 0, y: 0 }, 'square', 4.5, 99);
    expect(polygonAreaSqM(sq)).toBeCloseTo(20.25, 5);

    const lShape = buildExactRoomVertices({ x: 0, y: 0 }, 'l_shape', 6, 4, 0.5, 0.5);
    // 6x4 = 24 minus 3x2 = 6 -> 18 m2
    expect(polygonAreaSqM(lShape)).toBeCloseTo(18, 5);
  });

  it('resizes an existing room and updates connected wall endpoints & openings', () => {
    const room: Room = {
      id: 'r1',
      name: 'Bedroom',
      vertices: [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 4, y: 3 },
        { x: 0, y: 3 },
      ],
      floorColor: '#fff',
      floorMaterialId: 'tile',
      ceilingColor: '#fff',
    };

    const floor: FloorPlan = {
      id: 'f1',
      index: 0,
      name: 'Ground',
      heightM: 3,
      walls: [
        {
          id: 'w1',
          start: { x: 0, y: 0 },
          end: { x: 4, y: 0 },
          thicknessM: 0.2,
          isOuter: true,
          paintColor: '#fff',
          materialId: 'plaster',
        },
      ],
      rooms: [room],
      openings: [
        {
          id: 'd1',
          wallId: 'w1',
          type: 'door',
          offsetM: 1.5,
          widthM: 1.0,
          heightM: 2.1,
          sillHeightM: 0,
          swing: 'left',
        },
      ],
      stairs: [],
      furniture: [],
      roof: { type: 'flat_terrace', parapetHeightM: 0.9, overhangM: 0.3 },
    };

    const res = resizeRoomAndWalls(room, floor, 5, 4);
    const box = getBoundingBox(res.vertices);
    expect(box.width).toBeCloseTo(5, 5);
    expect(box.height).toBeCloseTo(4, 5);
    expect(res.walls[0].end.x).toBeCloseTo(5, 5);
    expect(res.openings[0].offsetM).toBeCloseTo(1.5, 5);
  });
});
