import { beforeEach, describe, expect, it } from 'vitest';
import { useHouseStore } from '../useHouseStore';

describe('deleteRoom removes owned walls', () => {
  beforeEach(() => {
    useHouseStore.getState().createNewProject();
  });

  it('deletes all walls of a standalone room and restores them on undo', () => {
    const roomId = useHouseStore.getState().addRoomWithWalls(
      [
        { x: 1, y: 1 },
        { x: 5, y: 1 },
        { x: 5, y: 4 },
        { x: 1, y: 4 },
      ],
      'Living Room',
      true
    );

    const floorBefore = useHouseStore.getState().project.floors[0];
    expect(floorBefore.rooms.length).toBe(1);
    expect(floorBefore.walls.length).toBe(4);

    // Add a door on one of its walls
    useHouseStore.getState().addOpening(floorBefore.walls[0].id, 'door', 1.5);
    expect(useHouseStore.getState().project.floors[0].openings.length).toBe(1);

    useHouseStore.getState().deleteRoom(roomId);

    const floorAfter = useHouseStore.getState().project.floors[0];
    expect(floorAfter.rooms.length).toBe(0);
    expect(floorAfter.walls.length).toBe(0);
    expect(floorAfter.openings.length).toBe(0);

    // Undo restores room, walls, and opening
    useHouseStore.getState().undo();
    const floorUndo = useHouseStore.getState().project.floors[0];
    expect(floorUndo.rooms.length).toBe(1);
    expect(floorUndo.walls.length).toBe(4);
    expect(floorUndo.openings.length).toBe(1);
  });

  it('preserves shared wall when one of two adjacent rooms is deleted, then deletes all when second is deleted', () => {
    const roomA = useHouseStore.getState().addRoomWithWalls(
      [
        { x: 1, y: 1 },
        { x: 4, y: 1 },
        { x: 4, y: 4 },
        { x: 1, y: 4 },
      ],
      'Room A',
      true
    );
    const roomB = useHouseStore.getState().addRoomWithWalls(
      [
        { x: 4, y: 1 },
        { x: 7, y: 1 },
        { x: 7, y: 4 },
        { x: 4, y: 4 },
      ],
      'Room B',
      true
    );

    // Delete Room A -> Room B's 4 walls must remain
    useHouseStore.getState().deleteRoom(roomA);
    const afterA = useHouseStore.getState().project.floors[0];
    expect(afterA.rooms.length).toBe(1);
    expect(afterA.rooms[0].id).toBe(roomB);
    expect(afterA.walls.length).toBe(4);

    // Delete Room B -> all walls gone
    useHouseStore.getState().deleteRoom(roomB);
    const afterB = useHouseStore.getState().project.floors[0];
    expect(afterB.rooms.length).toBe(0);
    expect(afterB.walls.length).toBe(0);
  });
});
