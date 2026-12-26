import type { HouseProject, Wall } from '../types/house';

export function createTwoFloorSampleHouse(): HouseProject {
  const now = Date.now();
  const widthM = 9.144; // 30 ft
  const lengthM = 12.192; // 40 ft
  const floorHeightM = 3.048; // 10 ft
  const outerT = 0.2286; // 9 in
  const innerT = 0.1143; // 4.5 in

  // Buildable area inside setbacks: x from 0.9144 to 8.2296 (24 ft = 7.3152 m), y from 1.524 to 9.7536 (27 ft = 8.2296 m)
  const x0 = 0.9144;
  const xMid = 4.8768; // +13 ft from x0
  const x1 = 8.2296; // 24 ft wide total

  const y0 = 1.524;
  const yMid = 5.4864; // +13 ft from y0
  const yBath = 7.62;
  const y1 = 9.7536; // 27 ft deep total

  const makeWall = (
    id: string,
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    isOuter: boolean,
    paintColor = '#f8fafc'
  ): Wall => ({
    id,
    start: { x: sx, y: sy },
    end: { x: ex, y: ey },
    thicknessM: isOuter ? outerT : innerT,
    isOuter,
    paintColor,
    materialId: 'plaster',
  });

  const groundWalls: Wall[] = [
    // Outer perimeter
    makeWall('gw-n', x0, y0, x1, y0, true),
    makeWall('gw-e', x1, y0, x1, y1, true),
    makeWall('gw-s', x1, y1, x0, y1, true),
    makeWall('gw-w', x0, y1, x0, y0, true),
    // Interior partitions
    makeWall('gw-mid-v1', xMid, y0, xMid, yMid, false, '#f1f5f9'),
    makeWall('gw-mid-v2', xMid, yMid, xMid, y1, false, '#f1f5f9'),
    makeWall('gw-mid-h1', x0, yMid, xMid, yMid, false, '#f1f5f9'),
    makeWall('gw-mid-h2', xMid, yMid, x1, yMid, false, '#f1f5f9'),
    makeWall('gw-bath-h', xMid, yBath, x1, yBath, false, '#e0f2fe'),
  ];

  const firstWalls: Wall[] = [
    makeWall('fw-n', x0, y0, x1, y0, true),
    makeWall('fw-e', x1, y0, x1, y1, true),
    makeWall('fw-s', x1, y1, x0, y1, true),
    makeWall('fw-w', x0, y1, x0, y0, true),
    makeWall('fw-mid-v1', xMid, y0, xMid, yMid, false, '#fef3c7'),
    makeWall('fw-mid-v2', xMid, yMid, xMid, y1, false, '#f1f5f9'),
    makeWall('fw-mid-h1', x0, yMid, xMid, yMid, false, '#f1f5f9'),
    makeWall('fw-mid-h2', xMid, yMid, x1, yMid, false, '#f1f5f9'),
  ];

  return {
    id: `sample-2floor-${now}`,
    name: '2-Floor Sample Villa',
    createdAt: now,
    updatedAt: now,
    units: {
      length: 'ft_in',
      area: 'sqft',
    },
    plot: {
      mode: 'rect',
      widthM,
      lengthM,
      vertices: [
        { x: 0, y: 0 },
        { x: widthM, y: 0 },
        { x: widthM, y: lengthM },
        { x: 0, y: lengthM },
      ],
      roadSide: 'S',
      northAngleDeg: 0,
      setbacksM: {
        north: 1.524,
        south: 2.4384,
        east: 0.9144,
        west: 0.9144,
      },
      compoundWall: {
        enabled: true,
        heightM: 1.5,
        thicknessM: 0.2,
        gateWidthM: 3.0,
        gateOffsetM: 3.0,
      },
      defaultFloorsCount: 2,
      defaultFloorHeightM: floorHeightM,
      outerWallThicknessM: outerT,
      innerWallThicknessM: innerT,
    },
    floors: [
      {
        id: 'floor-1',
        index: 0,
        name: 'Ground Floor',
        heightM: floorHeightM,
        walls: groundWalls,
        rooms: [
          {
            id: 'gr-living',
            name: 'Living Room',
            vertices: [
              { x: x0, y: yMid },
              { x: xMid, y: yMid },
              { x: xMid, y: y1 },
              { x: x0, y: y1 },
            ],
            floorColor: '#f5efe6',
            floorMaterialId: 'tile_warm',
            ceilingColor: '#ffffff',
          },
          {
            id: 'gr-kitchen',
            name: 'Kitchen & Dining',
            vertices: [
              { x: x0, y: y0 },
              { x: xMid, y: y0 },
              { x: xMid, y: yMid },
              { x: x0, y: yMid },
            ],
            floorColor: '#e2e8f0',
            floorMaterialId: 'tile_light',
            ceilingColor: '#ffffff',
          },
          {
            id: 'gr-bed1',
            name: 'Guest Bedroom',
            vertices: [
              { x: xMid, y: y0 },
              { x: x1, y: y0 },
              { x: x1, y: yMid },
              { x: xMid, y: yMid },
            ],
            floorColor: '#ede9fe',
            floorMaterialId: 'wood',
            ceilingColor: '#ffffff',
          },
          {
            id: 'gr-bath',
            name: 'Bathroom',
            vertices: [
              { x: xMid, y: yMid },
              { x: x1, y: yMid },
              { x: x1, y: yBath },
              { x: xMid, y: yBath },
            ],
            floorColor: '#cffafe',
            floorMaterialId: 'tile_bath',
            ceilingColor: '#ffffff',
          },
          {
            id: 'gr-stair',
            name: 'Stair Hall',
            vertices: [
              { x: xMid, y: yBath },
              { x: x1, y: yBath },
              { x: x1, y: y1 },
              { x: xMid, y: y1 },
            ],
            floorColor: '#e5e7eb',
            floorMaterialId: 'stone',
            ceilingColor: '#ffffff',
          },
        ],
        openings: [
          // Main Front Door (South wall into Living Room)
          {
            id: 'go-front-door',
            wallId: 'gw-s',
            type: 'door',
            offsetM: 4.8,
            widthM: 1.1,
            heightM: 2.15,
            sillHeightM: 0,
            swing: 'left',
          },
          // Living -> Kitchen door
          {
            id: 'go-liv-kit',
            wallId: 'gw-mid-h1',
            type: 'door',
            offsetM: 1.5,
            widthM: 1.0,
            heightM: 2.1,
            sillHeightM: 0,
            swing: 'right',
          },
          // Living -> Stair Hall opening
          {
            id: 'go-liv-stair',
            wallId: 'gw-mid-v2',
            type: 'door',
            offsetM: 2.6,
            widthM: 1.1,
            heightM: 2.1,
            sillHeightM: 0,
            swing: 'left',
          },
          // Kitchen -> Guest Bed door
          {
            id: 'go-kit-bed',
            wallId: 'gw-mid-v1',
            type: 'door',
            offsetM: 1.8,
            widthM: 0.95,
            heightM: 2.1,
            sillHeightM: 0,
            swing: 'left',
          },
          // Living -> Bath door
          {
            id: 'go-bath-door',
            wallId: 'gw-mid-v2',
            type: 'door',
            offsetM: 0.6,
            widthM: 0.85,
            heightM: 2.05,
            sillHeightM: 0,
            swing: 'right',
          },
          // Windows
          {
            id: 'go-win-s',
            wallId: 'gw-s',
            type: 'window',
            offsetM: 1.4,
            widthM: 1.5,
            heightM: 1.2,
            sillHeightM: 0.9,
            swing: 'none',
          },
          {
            id: 'go-win-w1',
            wallId: 'gw-w',
            type: 'window',
            offsetM: 1.4,
            widthM: 1.4,
            heightM: 1.2,
            sillHeightM: 0.9,
            swing: 'none',
          },
          {
            id: 'go-win-n1',
            wallId: 'gw-n',
            type: 'window',
            offsetM: 1.2,
            widthM: 1.4,
            heightM: 1.2,
            sillHeightM: 0.9,
            swing: 'none',
          },
          {
            id: 'go-win-e1',
            wallId: 'gw-e',
            type: 'window',
            offsetM: 1.2,
            widthM: 1.4,
            heightM: 1.2,
            sillHeightM: 0.9,
            swing: 'none',
          },
        ],
        stairs: [
          {
            id: 'g-stair-1',
            position: { x: 6.5, y: 8.7 },
            rotationDeg: 0,
            widthM: 1.1,
            lengthM: 2.4,
            type: 'straight',
          },
        ],
        furniture: [
          {
            id: 'gf-sofa',
            catalogId: 'sofa_3seat',
            category: 'living',
            name: 'Sofa',
            position: { x: 2.4, y: 0, z: 7.4 },
            rotationDeg: 0,
            sizeM: { width: 2.1, depth: 0.9, height: 0.85 },
            color: '#475569',
          },
          {
            id: 'gf-table',
            catalogId: 'coffee_table',
            category: 'living',
            name: 'Coffee Table',
            position: { x: 2.4, y: 0, z: 8.4 },
            rotationDeg: 0,
            sizeM: { width: 1.1, depth: 0.6, height: 0.45 },
            color: '#92400e',
          },
          {
            id: 'gf-dining',
            catalogId: 'dining_table',
            category: 'dining',
            name: 'Dining Table',
            position: { x: 2.8, y: 0, z: 3.4 },
            rotationDeg: 0,
            sizeM: { width: 1.6, depth: 0.9, height: 0.75 },
            color: '#78350f',
          },
          {
            id: 'gf-bed1',
            catalogId: 'bed_queen',
            category: 'bedroom',
            name: 'Queen Bed',
            position: { x: 6.6, y: 0, z: 3.3 },
            rotationDeg: 0,
            sizeM: { width: 1.6, depth: 2.0, height: 0.6 },
            color: '#6366f1',
          },
        ],
        roof: {
          type: 'flat_terrace',
          parapetHeightM: 0.9,
          overhangM: 0.3,
        },
      },
      {
        id: 'floor-2',
        index: 1,
        name: '1st Floor',
        heightM: floorHeightM,
        walls: firstWalls,
        rooms: [
          {
            id: 'fr-lounge',
            name: 'Family Lounge',
            vertices: [
              { x: x0, y: yMid },
              { x: xMid, y: yMid },
              { x: xMid, y: y1 },
              { x: x0, y: y1 },
            ],
            floorColor: '#f5efe6',
            floorMaterialId: 'wood',
            ceilingColor: '#ffffff',
          },
          {
            id: 'fr-study',
            name: 'Study Room',
            vertices: [
              { x: x0, y: y0 },
              { x: xMid, y: y0 },
              { x: xMid, y: yMid },
              { x: x0, y: yMid },
            ],
            floorColor: '#e2e8f0',
            floorMaterialId: 'tile_light',
            ceilingColor: '#ffffff',
          },
          {
            id: 'fr-master',
            name: 'Master Bedroom',
            vertices: [
              { x: xMid, y: y0 },
              { x: x1, y: y0 },
              { x: x1, y: yMid },
              { x: xMid, y: yMid },
            ],
            floorColor: '#fef3c7',
            floorMaterialId: 'wood',
            ceilingColor: '#ffffff',
          },
          {
            id: 'fr-landing',
            name: 'Upper Landing',
            vertices: [
              { x: xMid, y: yMid },
              { x: x1, y: yMid },
              { x: x1, y: y1 },
              { x: xMid, y: y1 },
            ],
            floorColor: '#e5e7eb',
            floorMaterialId: 'stone',
            ceilingColor: '#ffffff',
          },
        ],
        openings: [
          {
            id: 'fo-lounge-landing',
            wallId: 'fw-mid-v2',
            type: 'door',
            offsetM: 2.2,
            widthM: 1.05,
            heightM: 2.1,
            sillHeightM: 0,
            swing: 'left',
          },
          {
            id: 'fo-lounge-study',
            wallId: 'fw-mid-h1',
            type: 'door',
            offsetM: 1.5,
            widthM: 0.95,
            heightM: 2.1,
            sillHeightM: 0,
            swing: 'right',
          },
          {
            id: 'fo-master-door',
            wallId: 'fw-mid-h2',
            type: 'door',
            offsetM: 1.0,
            widthM: 0.95,
            heightM: 2.1,
            sillHeightM: 0,
            swing: 'left',
          },
          {
            id: 'fo-win-s',
            wallId: 'fw-s',
            type: 'window',
            offsetM: 5.0,
            widthM: 1.8,
            heightM: 1.25,
            sillHeightM: 0.85,
            swing: 'none',
          },
          {
            id: 'fo-win-e',
            wallId: 'fw-e',
            type: 'window',
            offsetM: 1.2,
            widthM: 1.6,
            heightM: 1.25,
            sillHeightM: 0.85,
            swing: 'none',
          },
        ],
        stairs: [
          {
            id: 'f-stair-1',
            position: { x: 6.5, y: 8.7 },
            rotationDeg: 0,
            widthM: 1.1,
            lengthM: 2.4,
            type: 'straight',
          },
        ],
        furniture: [
          {
            id: 'ff-master-bed',
            catalogId: 'bed_king',
            category: 'bedroom',
            name: 'King Bed',
            position: { x: 6.6, y: 0, z: 3.1 },
            rotationDeg: 0,
            sizeM: { width: 1.8, depth: 2.1, height: 0.65 },
            color: '#0ea5e9',
          },
          {
            id: 'ff-desk',
            catalogId: 'study_desk',
            category: 'study',
            name: 'Study Desk',
            position: { x: 2.5, y: 0, z: 3.0 },
            rotationDeg: 0,
            sizeM: { width: 1.4, depth: 0.7, height: 0.75 },
            color: '#78350f',
          },
          {
            id: 'ff-sofa',
            catalogId: 'sofa_2seat',
            category: 'living',
            name: 'Lounge Sofa',
            position: { x: 2.5, y: 0, z: 7.5 },
            rotationDeg: 0,
            sizeM: { width: 1.7, depth: 0.85, height: 0.8 },
            color: '#334155',
          },
        ],
        roof: {
          type: 'flat_terrace',
          parapetHeightM: 0.9,
          overhangM: 0.3,
        },
      },
    ],
    activeFloorIndex: 0,
  };
}
