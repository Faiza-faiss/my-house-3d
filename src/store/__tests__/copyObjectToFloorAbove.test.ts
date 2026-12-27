import { beforeEach, describe, expect, it } from 'vitest';
import { FURNITURE_CATALOGUE } from '../../data/furnitureCatalogue';
import { useHouseStore } from '../useHouseStore';

describe('copyObjectToFloorAbove', () => {
  beforeEach(() => {
    useHouseStore.getState().createNewProject();
    useHouseStore.getState().loadSampleHouse();
    useHouseStore.getState().setActiveFloor(0);
  });

  it('copies only the selected wall segment (without openings by default)', () => {
    useHouseStore.getState().addWall({ x: 0.2, y: 0.2 }, { x: 0.2, y: 2.2 }, false);
    const ground = useHouseStore.getState().project.floors[0];
    const targetWall = ground.walls[ground.walls.length - 1];
    useHouseStore.getState().addOpening(targetWall.id, 'door', 1.5);
    const aboveBefore = useHouseStore.getState().project.floors[1];
    const openCountBefore = aboveBefore.openings.length;

    const res = useHouseStore.getState().copyObjectToFloorAbove('wall', targetWall.id);
    expect(res).not.toBeNull();

    const aboveAfter = useHouseStore.getState().project.floors[1];
    expect(aboveAfter.openings.length).toBe(openCountBefore);
    const copiedWall = aboveAfter.walls.find((w) => w.id === res?.copiedId);
    expect(copiedWall).toBeDefined();
    expect(copiedWall?.id).not.toBe(targetWall.id);
    expect(copiedWall?.start).toEqual(targetWall.start);
    expect(copiedWall?.end).toEqual(targetWall.end);
  });

  it('copies a door/window opening and aligns it to matching wall on floor above', () => {
    const ground = useHouseStore.getState().project.floors[0];
    const door = ground.openings.find((o) => o.type === 'door')!;
    const win = ground.openings.find((o) => o.type === 'window')!;
    const aboveCountBefore = useHouseStore.getState().project.floors[1].openings.length;

    const resDoor = useHouseStore.getState().copyObjectToFloorAbove('opening', door.id);
    const resWin = useHouseStore.getState().copyObjectToFloorAbove('opening', win.id);

    expect(resDoor).not.toBeNull();
    expect(resWin).not.toBeNull();

    const aboveAfter = useHouseStore.getState().project.floors[1];
    expect(aboveAfter.openings.length).toBe(aboveCountBefore + 2);
    const copiedDoor = aboveAfter.openings.find((o) => o.id === resDoor?.copiedId);
    expect(copiedDoor?.widthM).toBe(door.widthM);
    expect(copiedDoor?.heightM).toBe(door.heightM);
    expect(copiedDoor?.wallId).not.toBe(door.wallId);
    expect(aboveAfter.walls.some((w) => w.id === copiedDoor?.wallId)).toBe(true);
  });

  it('copies a balcony preserving shape, floor material, and railing config', () => {
    const balId = useHouseStore.getState().addBalcony({ name: 'South Balcony' })!;
    useHouseStore.getState().updateBalcony(balId, {
      shape: 'semi_circular',
      widthM: 4.2,
    });
    const aboveBalBefore = (useHouseStore.getState().project.floors[1].balconies ?? []).length;

    const res = useHouseStore.getState().copyObjectToFloorAbove('balcony', balId);
    expect(res).not.toBeNull();

    const aboveAfter = useHouseStore.getState().project.floors[1];
    expect((aboveAfter.balconies ?? []).length).toBe(aboveBalBefore + 1);
    const copiedBal = (aboveAfter.balconies ?? []).find((b) => b.id === res?.copiedId);
    expect(copiedBal?.name).toBe('South Balcony');
    expect(copiedBal?.shape).toBe('semi_circular');
    expect(copiedBal?.widthM).toBe(4.2);
    expect(copiedBal?.railing.style).toBe('modern_glass');

    // Independent edit does not mutate original
    useHouseStore.getState().setActiveFloor(1);
    useHouseStore.getState().updateBalcony(copiedBal!.id, { name: 'Upper Balcony' });
    expect(
      (useHouseStore.getState().project.floors[0].balconies ?? []).find((b) => b.id === balId)?.name
    ).toBe('South Balcony');
  });

  it('copies a staircase and a furniture item independently with Undo support', () => {
    const ground = useHouseStore.getState().project.floors[0];
    const stair = ground.stairs[0];
    const catItem = FURNITURE_CATALOGUE[0];
    const furnId = useHouseStore.getState().addFurniture(catItem, { x: 3, z: 3 });

    const aboveStairsBefore = useHouseStore.getState().project.floors[1].stairs.length;
    const aboveFurnBefore = useHouseStore.getState().project.floors[1].furniture.length;

    const resStair = useHouseStore.getState().copyObjectToFloorAbove('stair', stair.id);
    const resFurn = useHouseStore.getState().copyObjectToFloorAbove('furniture', furnId);

    expect(resStair).not.toBeNull();
    expect(resFurn).not.toBeNull();

    const aboveAfter = useHouseStore.getState().project.floors[1];
    expect(aboveAfter.stairs.length).toBe(aboveStairsBefore + 1);
    expect(aboveAfter.furniture.length).toBe(aboveFurnBefore + 1);

    const copiedFurn = aboveAfter.furniture.find((f) => f.id === resFurn?.copiedId);
    expect(copiedFurn?.name).toBe(catItem.name);
    expect(copiedFurn?.position).toEqual({ x: 3, y: 0, z: 3 });

    // Undo removes the furniture copy
    useHouseStore.getState().undo();
    expect(useHouseStore.getState().project.floors[1].furniture.length).toBe(aboveFurnBefore);
  });
});
