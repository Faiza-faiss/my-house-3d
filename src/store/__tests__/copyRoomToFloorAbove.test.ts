import { beforeEach, describe, expect, it } from 'vitest';
import { useHouseStore } from '../useHouseStore';

describe('copyRoomToFloorAbove', () => {
  beforeEach(() => {
    useHouseStore.getState().createNewProject();
  });

  it('copies only the selected room and its boundary walls to an existing floor above', () => {
    const store = useHouseStore.getState();
    store.loadSampleHouse();

    const stateBefore = useHouseStore.getState();
    const ground = stateBefore.project.floors[0];
    const targetRoom = ground.rooms[0];
    const floorAboveBefore = stateBefore.project.floors[1];
    const initialAboveRooms = floorAboveBefore.rooms.length;
    const initialAboveFurniture = floorAboveBefore.furniture.length;
    const initialAboveStairs = floorAboveBefore.stairs.length;
    const initialAboveOpenings = floorAboveBefore.openings.length;

    // Select ground floor and copy only targetRoom
    useHouseStore.getState().setActiveFloor(0);
    const res = useHouseStore.getState().copyRoomToFloorAbove(targetRoom.id, false);

    expect(res).not.toBeNull();
    expect(res?.targetFloorIndex).toBe(1);

    const stateAfter = useHouseStore.getState();
    const groundAfter = stateAfter.project.floors[0];
    const floorAboveAfter = stateAfter.project.floors[1];

    // Original room untouched
    expect(groundAfter.rooms.length).toBe(ground.rooms.length);
    expect(groundAfter.rooms[0].id).toBe(targetRoom.id);

    // Only 1 room added to floor above; no furniture/stairs/openings copied
    expect(floorAboveAfter.rooms.length).toBe(initialAboveRooms + 1);
    expect(floorAboveAfter.furniture.length).toBe(initialAboveFurniture);
    expect(floorAboveAfter.stairs.length).toBe(initialAboveStairs);
    expect(floorAboveAfter.openings.length).toBe(initialAboveOpenings);

    const copiedRoom = floorAboveAfter.rooms.find((r) => r.id === res?.copiedRoomId);
    expect(copiedRoom).toBeDefined();
    expect(copiedRoom?.id).not.toBe(targetRoom.id);
    expect(copiedRoom?.name).toBe(targetRoom.name);
    expect(copiedRoom?.floorColor).toBe(targetRoom.floorColor);
    expect(copiedRoom?.vertices).toEqual(targetRoom.vertices);

    // Renaming/deleting copied room on floor 1 does not affect original room on floor 0
    useHouseStore.getState().setActiveFloor(1);
    useHouseStore.getState().renameRoom(copiedRoom!.id, 'Upper Studio');
    expect(useHouseStore.getState().project.floors[0].rooms[0].name).toBe(targetRoom.name);

    useHouseStore.getState().deleteRoom(copiedRoom!.id);
    expect(useHouseStore.getState().project.floors[0].rooms.length).toBe(ground.rooms.length);
  });

  it('requires or creates a destination floor when no floor above exists', () => {
    const store = useHouseStore.getState();
    const roomId = store.addRoomWithWalls(
      [
        { x: 1, y: 1 },
        { x: 5, y: 1 },
        { x: 5, y: 4 },
        { x: 1, y: 4 },
      ],
      'Master Bedroom',
      true
    );

    expect(useHouseStore.getState().project.floors.length).toBe(1);

    // Without createFloorIfMissing, returns null and does not create floor
    const blocked = useHouseStore.getState().copyRoomToFloorAbove(roomId, false);
    expect(blocked).toBeNull();
    expect(useHouseStore.getState().project.floors.length).toBe(1);

    // With createFloorIfMissing = true, creates Floor 1 and copies only the room
    const created = useHouseStore.getState().copyRoomToFloorAbove(roomId, true);
    expect(created).not.toBeNull();
    expect(created?.targetFloorIndex).toBe(1);

    const nextState = useHouseStore.getState();
    expect(nextState.project.floors.length).toBe(2);
    expect(nextState.project.floors[1].rooms.length).toBe(1);
    expect(nextState.project.floors[1].rooms[0].name).toBe('Master Bedroom');
    expect(nextState.project.floors[1].walls.length).toBe(4);
  });
});
