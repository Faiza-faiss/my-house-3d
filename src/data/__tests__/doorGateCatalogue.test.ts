import { beforeEach, describe, expect, it } from 'vitest';
import { useHouseStore } from '../../store/useHouseStore';
import { DOOR_CATEGORIES, DOOR_GATE_CATALOGUE } from '../doorGateCatalogue';

describe('Door & Outer Gate Catalogue', () => {
  beforeEach(() => {
    useHouseStore.getState().createNewProject();
    useHouseStore.getState().loadSampleHouse();
    useHouseStore.getState().setActiveFloor(0);
  });

  it('defines separate Interior Doors, Exterior Doors, and Outer Gates categories', () => {
    expect(DOOR_CATEGORIES.map((c) => c.id)).toEqual(['interior', 'exterior', 'outer_gate']);
    const interior = DOOR_GATE_CATALOGUE.filter((i) => i.category === 'interior');
    const exterior = DOOR_GATE_CATALOGUE.filter((i) => i.category === 'exterior');
    const gates = DOOR_GATE_CATALOGUE.filter((i) => i.category === 'outer_gate');

    expect(interior.length).toBeGreaterThanOrEqual(6);
    expect(exterior.length).toBeGreaterThanOrEqual(5);
    expect(gates.length).toBeGreaterThanOrEqual(10);
  });

  it('places an outer gate with custom dimensions and preserves doorConfig on floor copy', () => {
    const gate = DOOR_GATE_CATALOGUE.find((i) => i.id === 'gate_double_panel')!;
    const ground = useHouseStore.getState().project.floors[0];
    // Find a long outer wall (>= 5m)
    const longWall = ground.walls.find(
      (w) => Math.hypot(w.end.x - w.start.x, w.end.y - w.start.y) >= 5
    )!;
    const id = useHouseStore.getState().addOpening(longWall.id, 'door', 3.0, {
      name: 'Grand Driveway Gate',
      widthM: 4.5,
      heightM: 2.35,
      doorConfig: { ...gate.config, material: 'iron', groundClearanceM: 0.08 },
    });

    expect(id).not.toBeNull();
    const placed = useHouseStore
      .getState()
      .project.floors[0].openings.find((o) => o.id === id)!;
    expect(placed.widthM).toBe(4.5);
    expect(placed.heightM).toBe(2.35);
    expect(placed.doorConfig?.category).toBe('outer_gate');
    expect(placed.doorConfig?.material).toBe('iron');
    expect(placed.doorConfig?.groundClearanceM).toBe(0.08);

    // Copy to floor above preserves doorConfig
    const copyRes = useHouseStore.getState().copyObjectToFloorAbove('opening', placed.id);
    expect(copyRes).not.toBeNull();
    const copied = useHouseStore
      .getState()
      .project.floors[1].openings.find((o) => o.id === copyRes?.copiedId);
    expect(copied?.doorConfig?.category).toBe('outer_gate');
    expect(copied?.widthM).toBe(4.5);
  });
});
