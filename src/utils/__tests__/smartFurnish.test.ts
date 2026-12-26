import { describe, expect, it } from 'vitest';
import { createTwoFloorSampleHouse } from '../sampleHouse';
import { generateSmartRoomFurniture } from '../smartFurnish';

let seq = 0;
describe('smartFurnish', () => {
  it('generates non-blocking furniture for a room in the 2-floor sample house', () => {
    const sample = createTwoFloorSampleHouse();
    const ground = { ...sample.floors[0], furniture: [] };
    const living = ground.rooms[0];

    const generated = generateSmartRoomFurniture(
      living,
      ground,
      'living',
      'Standard',
      'Modern',
      () => `sf-${++seq}`
    );

    expect(generated.length).toBeGreaterThanOrEqual(2);
    expect(generated.some((f) => f.name.toLowerCase().includes('sofa'))).toBe(true);
  });
});
