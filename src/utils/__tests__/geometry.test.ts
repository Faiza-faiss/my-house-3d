import { describe, expect, it } from 'vitest';
import type { PlotConfig } from '../../types/house';
import { getBuildableRect, getPlotAreaSqM, polygonAreaSqM, rectAreaSqM } from '../geometry';

describe('area and plot geometry calculations', () => {
  it('calculates rectangle area in sq meters', () => {
    expect(rectAreaSqM(9.144, 12.192)).toBeCloseTo(111.483648, 6); // 30ft x 40ft
    expect(rectAreaSqM(0, 10)).toBe(0);
    expect(rectAreaSqM(-5, 10)).toBe(0);
  });

  it('calculates irregular polygon area using shoelace formula', () => {
    // L-shaped polygon: 10x10 minus 4x4 corner = 84 m2
    const lShape = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 6 },
      { x: 6, y: 6 },
      { x: 6, y: 10 },
      { x: 0, y: 10 },
    ];
    expect(polygonAreaSqM(lShape)).toBeCloseTo(84, 6);

    // Right triangle 6 x 8 = 24 m2
    expect(
      polygonAreaSqM([
        { x: 0, y: 0 },
        { x: 6, y: 0 },
        { x: 0, y: 8 },
      ])
    ).toBeCloseTo(24, 6);
  });

  it('calculates buildable area after setbacks', () => {
    const plot: PlotConfig = {
      mode: 'rect',
      widthM: 10,
      lengthM: 15,
      vertices: [],
      roadSide: 'S',
      northAngleDeg: 0,
      setbacksM: { north: 1.5, south: 2.5, east: 1, west: 1 },
      compoundWall: { enabled: true, heightM: 1.5, thicknessM: 0.2, gateWidthM: 3, gateOffsetM: 3.5 },
      defaultFloorsCount: 1,
      defaultFloorHeightM: 3,
      outerWallThicknessM: 0.23,
      innerWallThicknessM: 0.115,
    };

    expect(getPlotAreaSqM(plot)).toBeCloseTo(150, 6);
    const buildable = getBuildableRect(plot);
    expect(buildable.width).toBeCloseTo(8, 6);
    expect(buildable.length).toBeCloseTo(11, 6);
    expect(buildable.areaSqM).toBeCloseTo(88, 6);
  });
});
