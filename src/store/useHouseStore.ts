import { create } from 'zustand';
import type {
  AppStep,
  AreaUnit,
  Balcony,
  BalconyShape,
  CardinalSide,
  CompoundWallConfig,
  DoorGateConfig,
  FloorPlan,
  FurnitureCatalogItem,
  FurnitureItem,
  FurnitureStyle,
  HouseProject,
  LengthUnit,
  Opening,
  PlotConfig,
  Point2D,
  RoofConfig,
  Room,
  Setbacks,
  Stair,
  ThemeMode,
  Wall,
} from '../types/house';
import { distance2D, getBoundingBox } from '../utils/geometry';
import { snapFurnitureToNearestWall } from '../utils/furnitureCollision';
import { resizeRoomAndWalls } from '../utils/roomResize';
import { createTwoFloorSampleHouse } from '../utils/sampleHouse';
import { generateSmartRoomFurniture, type FurnishTier, type SmartRoomType } from '../utils/smartFurnish';
import { eraseWallSection, splitWallSegment } from '../utils/wallEditing';
import { mergeWallIntoList } from '../utils/wallGeometry';

let idCounter = 1;
export function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function cloneFloors(floors: FloorPlan[]): FloorPlan[] {
  return JSON.parse(JSON.stringify(floors)) as FloorPlan[];
}

function createDefaultFloor(index: number, heightM: number): FloorPlan {
  return {
    id: `floor-${index + 1}`,
    index,
    name: index === 0 ? 'Ground Floor' : `Floor ${index}`,
    heightM,
    walls: [],
    rooms: [],
    openings: [],
    stairs: [],
    furniture: [],
    roof: {
      type: 'flat_terrace',
      parapetHeightM: 0.9,
      overhangM: 0.3,
    },
  };
}

export function createDefaultProject(): HouseProject {
  const now = Date.now();
  const widthM = 9.144; // 30 ft
  const lengthM = 12.192; // 40 ft
  const defaultFloorHeightM = 3.048; // 10 ft

  return {
    id: `proj-${now}`,
    name: 'My Dream House',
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
        north: 1.524, // 5 ft
        south: 2.4384, // 8 ft
        east: 0.9144, // 3 ft
        west: 0.9144, // 3 ft
      },
      compoundWall: {
        enabled: true,
        heightM: 1.5,
        thicknessM: 0.2,
        gateWidthM: 3.0,
        gateOffsetM: 3.0,
      },
      defaultFloorsCount: 1,
      defaultFloorHeightM,
      outerWallThicknessM: 0.2286, // 9 in
      innerWallThicknessM: 0.1143, // 4.5 in
    },
    floors: [createDefaultFloor(0, defaultFloorHeightM)],
    activeFloorIndex: 0,
  };
}

interface HouseStoreState {
  project: HouseProject;
  activeStep: AppStep;
  theme: ThemeMode;
  showTips: boolean;
  undoStack: FloorPlan[][];
  redoStack: FloorPlan[][];

  setActiveStep: (step: AppStep) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  toggleTips: () => void;

  setLengthUnit: (unit: LengthUnit) => void;
  setAreaUnit: (unit: AreaUnit) => void;
  setProjectName: (name: string) => void;

  updatePlot: (partial: Partial<PlotConfig>) => void;
  setPlotDimensions: (widthM: number, lengthM: number) => void;
  setPlotMode: (mode: 'rect' | 'polygon') => void;
  setPlotVertices: (vertices: Point2D[]) => void;
  setRoadSide: (side: CardinalSide) => void;
  setNorthAngle: (deg: number) => void;
  setSetback: (side: keyof Setbacks, meters: number) => void;
  setFloorsCount: (count: number) => void;
  setDefaultFloorHeight: (meters: number) => void;
  setWallThickness: (kind: 'outer' | 'inner', meters: number) => void;

  // Stage (b): 2D Rooms & Walls
  setActiveFloor: (index: number) => void;
  pushHistory: () => void;
  undo: () => void;
  redo: () => void;
  addWall: (start: Point2D, end: Point2D, isOuter?: boolean) => void;
  addRoomWithWalls: (vertices: Point2D[], name?: string, isOuter?: boolean) => string;
  updateWall: (wallId: string, patch: Partial<Wall>, recordHistory?: boolean) => void;
  deleteWall: (wallId: string) => void;
  renameRoom: (roomId: string, name: string) => void;
  updateRoomVertices: (roomId: string, vertices: Point2D[], recordHistory?: boolean) => void;
  resizeRoomExact: (roomId: string, newWidthM: number, newLengthM: number) => void;
  setActiveFloorHeight: (heightM: number) => void;
  deleteRoom: (roomId: string) => void;
  copyFloorAbove: () => void;
  copyRoomToFloorAbove: (
    roomId: string,
    createFloorIfMissing?: boolean
  ) => { copiedRoomId: string; targetFloorIndex: number } | null;
  copyObjectToFloorAbove: (
    kind: 'room' | 'wall' | 'opening' | 'balcony' | 'stair' | 'furniture',
    id: string,
    options?: {
      createFloorIfMissing?: boolean;
      includeBoundaryWalls?: boolean;
      includeWallOpenings?: boolean;
    }
  ) => { copiedId: string; targetFloorIndex: number } | null;

  // Stage (c): 3D Structure
  setCompoundWall: (patch: Partial<CompoundWallConfig>) => void;
  setFloorRoof: (floorIndex: number, patch: Partial<RoofConfig>) => void;
  loadSampleHouse: () => void;

  // Stage (d): Doors, Windows, Openings & Stairs
  addOpening: (
    wallId: string,
    type: Opening['type'],
    offsetM: number,
    extra?: {
      name?: string;
      widthM?: number;
      heightM?: number;
      doorConfig?: DoorGateConfig;
    }
  ) => string | null;
  updateOpening: (openingId: string, patch: Partial<Opening>, recordHistory?: boolean) => void;
  deleteOpening: (openingId: string) => void;
  addStair: (
    position: Point2D,
    type?: Stair['type'],
    extra?: Partial<Omit<Stair, 'id' | 'position' | 'type'>>
  ) => string;
  updateStair: (stairId: string, patch: Partial<Stair>, recordHistory?: boolean) => void;
  deleteStair: (stairId: string) => void;

  // Stage (e) Phase 1: Furniture Catalogue & Placement
  favoriteCatalogIds: string[];
  recentCatalogIds: string[];
  toggleFavorite: (catalogId: string) => void;
  addFurniture: (
    item: FurnitureCatalogItem,
    position?: { x: number; z: number },
    style?: FurnitureStyle
  ) => string;
  updateFurniture: (id: string, patch: Partial<FurnitureItem>, recordHistory?: boolean) => void;
  deleteFurniture: (id: string) => void;
  duplicateFurniture: (id: string) => string | null;
  snapFurnitureToWall: (id: string) => void;
  groupFurnitureIds: (ids: string[]) => void;
  ungroupFurniture: (groupId: string) => void;
  applySmartFurnishing: (
    roomId: string,
    roomType: SmartRoomType,
    tier: FurnishTier,
    style: FurnitureStyle
  ) => number;
  updateRoomMaterials: (
    roomId: string,
    patch: Partial<Pick<Room, 'floorColor' | 'floorMaterialId' | 'ceilingColor'>>
  ) => void;
  updateWallPaint: (wallId: string, paintColor: string) => void;
  loadProject: (project: HouseProject) => void;
  createNewProject: () => void;

  // CAD Selection, Editing, Split/Erase & Clipboard
  clipboard:
    | { kind: 'furniture'; data: FurnitureItem }
    | { kind: 'stair'; data: Stair }
    | { kind: 'wall'; data: Wall }
    | { kind: 'opening'; data: Opening }
    | null;
  splitWall: (wallId: string, tRatio?: number) => string | null;
  eraseWallPart: (wallId: string, startRatio?: number, endRatio?: number) => void;
  duplicateWall: (wallId: string) => string | null;
  duplicateOpening: (openingId: string) => string | null;
  duplicateStair: (stairId: string) => string | null;
  copyToClipboard: (kind: 'furniture' | 'stair' | 'wall' | 'opening', id: string) => void;
  pasteFromClipboard: () => { kind: 'furniture' | 'stair' | 'wall' | 'opening'; id: string } | null;

  // Balconies
  addBalcony: (partial?: Partial<Omit<Balcony, 'id'>>) => string | null;
  updateBalcony: (balconyId: string, patch: Partial<Balcony>, recordUndo?: boolean) => void;
  deleteBalcony: (balconyId: string) => void;
  duplicateBalcony: (balconyId: string) => string | null;
  addBalconyDoor: (balconyId: string) => string | null;

  // Object Explorer (Project Hierarchy)
  renameObject: (
    floorIndex: number,
    kind: 'wall' | 'door' | 'window' | 'opening' | 'room' | 'stair' | 'furniture' | 'balcony',
    id: string,
    name: string
  ) => void;
  toggleObjectHidden: (
    floorIndex: number,
    kind: 'wall' | 'door' | 'window' | 'opening' | 'room' | 'stair' | 'furniture' | 'balcony',
    id: string
  ) => void;
  toggleCategoryHidden: (
    floorIndex: number,
    kind: 'wall' | 'door' | 'window' | 'opening' | 'room' | 'stair' | 'furniture' | 'balcony'
  ) => void;
  toggleObjectLocked: (
    floorIndex: number,
    kind: 'wall' | 'door' | 'window' | 'opening' | 'room' | 'stair' | 'furniture' | 'balcony',
    id: string
  ) => void;
  moveObjectToFloor: (
    fromFloorIdx: number,
    kind: 'stair' | 'furniture' | 'balcony',
    id: string,
    toFloorIdx: number
  ) => void;
  bulkExplorerAction: (
    items: Array<{
      floorIndex: number;
      kind: 'wall' | 'door' | 'window' | 'opening' | 'room' | 'stair' | 'furniture' | 'balcony';
      id: string;
    }>,
    action: 'delete' | 'hide' | 'show' | 'lock' | 'unlock'
  ) => void;
}

function wallBelongsToRoomEdges(wall: Wall, room: Room): boolean {
  const wLen = distance2D(wall.start, wall.end);
  if (wLen < 1e-4) return false;
  const wdx = (wall.end.x - wall.start.x) / wLen;
  const wdy = (wall.end.y - wall.start.y) / wLen;
  const mx = (wall.start.x + wall.end.x) / 2;
  const my = (wall.start.y + wall.end.y) / 2;

  const verts = room.vertices;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const eLen = distance2D(a, b);
    if (eLen < 1e-4) continue;
    const edx = (b.x - a.x) / eLen;
    const edy = (b.y - a.y) / eLen;
    const dot = Math.abs(wdx * edx + wdy * edy);
    if (dot < 0.96) continue;
    const perp = Math.abs((mx - a.x) * edy - (my - a.y) * edx);
    if (perp > 0.15) continue;
    const proj = (mx - a.x) * edx + (my - a.y) * edy;
    if (proj >= -0.15 && proj <= eLen + 0.15) {
      return true;
    }
  }
  return false;
}

function removeRoomAndOwnedWalls(floor: FloorPlan, roomId: string): FloorPlan {
  const targetRoom = floor.rooms.find((r) => r.id === roomId);
  if (!targetRoom) return floor;
  const remainingRooms = floor.rooms.filter((r) => r.id !== roomId);
  const nextWalls = floor.walls.filter((w) => {
    if (!wallBelongsToRoomEdges(w, targetRoom)) return true;
    return remainingRooms.some((r) => wallBelongsToRoomEdges(w, r));
  });
  const keptWallIds = new Set(nextWalls.map((w) => w.id));
  const nextOpenings = floor.openings.filter((o) => keptWallIds.has(o.wallId));
  return {
    ...floor,
    rooms: remainingRooms,
    walls: nextWalls,
    openings: nextOpenings,
  };
}

export const useHouseStore = create<HouseStoreState>((set) => ({
  project: createDefaultProject(),
  activeStep: 'plot',
  theme: 'light',
  showTips: true,
  undoStack: [],
  redoStack: [],
  favoriteCatalogIds: [],
  recentCatalogIds: [],
  clipboard: null,

  setActiveStep: (activeStep) => set({ activeStep }),
  setTheme: (theme) => set({ theme }),
  toggleTheme: () => set((s) => ({ theme: s.theme === 'light' ? 'dark' : 'light' })),
  toggleTips: () => set((s) => ({ showTips: !s.showTips })),

  setLengthUnit: (length) =>
    set((s) => ({
      project: {
        ...s.project,
        units: { ...s.project.units, length },
        updatedAt: Date.now(),
      },
    })),

  setAreaUnit: (area) =>
    set((s) => ({
      project: {
        ...s.project,
        units: { ...s.project.units, area },
        updatedAt: Date.now(),
      },
    })),

  setProjectName: (name) =>
    set((s) => ({
      project: { ...s.project, name, updatedAt: Date.now() },
    })),

  updatePlot: (partial) =>
    set((s) => ({
      project: {
        ...s.project,
        plot: { ...s.project.plot, ...partial },
        updatedAt: Date.now(),
      },
    })),

  setPlotDimensions: (widthM, lengthM) =>
    set((s) => {
      const w = Math.max(1, widthM);
      const l = Math.max(1, lengthM);
      return {
        project: {
          ...s.project,
          plot: {
            ...s.project.plot,
            mode: 'rect',
            widthM: w,
            lengthM: l,
            vertices: [
              { x: 0, y: 0 },
              { x: w, y: 0 },
              { x: w, y: l },
              { x: 0, y: l },
            ],
          },
          updatedAt: Date.now(),
        },
      };
    }),

  setPlotMode: (mode) =>
    set((s) => {
      const { widthM, lengthM, vertices } = s.project.plot;
      const nextVerts =
        mode === 'polygon' && vertices.length < 3
          ? [
              { x: 0, y: 0 },
              { x: widthM, y: 0 },
              { x: widthM, y: lengthM },
              { x: 0, y: lengthM },
            ]
          : vertices;
      return {
        project: {
          ...s.project,
          plot: { ...s.project.plot, mode, vertices: nextVerts },
          updatedAt: Date.now(),
        },
      };
    }),

  setPlotVertices: (vertices) =>
    set((s) => ({
      project: {
        ...s.project,
        plot: { ...s.project.plot, mode: 'polygon', vertices },
        updatedAt: Date.now(),
      },
    })),

  setRoadSide: (roadSide) =>
    set((s) => ({
      project: {
        ...s.project,
        plot: { ...s.project.plot, roadSide },
        updatedAt: Date.now(),
      },
    })),

  setNorthAngle: (deg) =>
    set((s) => ({
      project: {
        ...s.project,
        plot: { ...s.project.plot, northAngleDeg: ((deg % 360) + 360) % 360 },
        updatedAt: Date.now(),
      },
    })),

  setSetback: (side, meters) =>
    set((s) => ({
      project: {
        ...s.project,
        plot: {
          ...s.project.plot,
          setbacksM: {
            ...s.project.plot.setbacksM,
            [side]: Math.max(0, meters),
          },
        },
        updatedAt: Date.now(),
      },
    })),

  setFloorsCount: (count) =>
    set((s) => {
      const clamped = Math.max(1, Math.min(5, Math.round(count)));
      const currentFloors = [...s.project.floors];
      while (currentFloors.length < clamped) {
        currentFloors.push(
          createDefaultFloor(currentFloors.length, s.project.plot.defaultFloorHeightM)
        );
      }
      if (currentFloors.length > clamped) {
        currentFloors.length = clamped;
      }
      return {
        project: {
          ...s.project,
          plot: { ...s.project.plot, defaultFloorsCount: clamped },
          floors: currentFloors,
          activeFloorIndex: Math.min(s.project.activeFloorIndex, clamped - 1),
          updatedAt: Date.now(),
        },
      };
    }),

  setDefaultFloorHeight: (meters) =>
    set((s) => {
      const h = Math.max(2.1, Math.min(6.0, meters));
      return {
        project: {
          ...s.project,
          plot: { ...s.project.plot, defaultFloorHeightM: h },
          floors: s.project.floors.map((f) => ({ ...f, heightM: h })),
          updatedAt: Date.now(),
        },
      };
    }),

  setWallThickness: (kind, meters) =>
    set((s) => {
      const t = Math.max(0.05, Math.min(0.6, meters));
      return {
        project: {
          ...s.project,
          plot: {
            ...s.project.plot,
            outerWallThicknessM: kind === 'outer' ? t : s.project.plot.outerWallThicknessM,
            innerWallThicknessM: kind === 'inner' ? t : s.project.plot.innerWallThicknessM,
          },
          updatedAt: Date.now(),
        },
      };
    }),

  setActiveFloor: (index) =>
    set((s) => ({
      project: {
        ...s.project,
        activeFloorIndex: Math.max(0, Math.min(s.project.floors.length - 1, index)),
      },
    })),

  pushHistory: () =>
    set((s) => ({
      undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
      redoStack: [],
    })),

  undo: () =>
    set((s) => {
      if (s.undoStack.length === 0) return s;
      const prev = s.undoStack[s.undoStack.length - 1];
      return {
        project: {
          ...s.project,
          floors: prev,
          activeFloorIndex: Math.min(s.project.activeFloorIndex, prev.length - 1),
          updatedAt: Date.now(),
        },
        undoStack: s.undoStack.slice(0, -1),
        redoStack: [...s.redoStack, cloneFloors(s.project.floors)],
      };
    }),

  redo: () =>
    set((s) => {
      if (s.redoStack.length === 0) return s;
      const next = s.redoStack[s.redoStack.length - 1];
      return {
        project: {
          ...s.project,
          floors: next,
          activeFloorIndex: Math.min(s.project.activeFloorIndex, next.length - 1),
          updatedAt: Date.now(),
        },
        undoStack: [...s.undoStack, cloneFloors(s.project.floors)],
        redoStack: s.redoStack.slice(0, -1),
      };
    }),

  addWall: (start, end, isOuter = true) =>
    set((s) => {
      if (distance2D(start, end) < 0.05) return s;
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const thicknessM = isOuter
        ? s.project.plot.outerWallThicknessM
        : s.project.plot.innerWallThicknessM;

      const nextWalls = mergeWallIntoList(
        floor.walls,
        {
          start,
          end,
          thicknessM,
          isOuter,
          paintColor: '#f8fafc',
          materialId: 'plaster',
        },
        () => nextId('wall')
      );

      const nextFloors = s.project.floors.map((f, i) =>
        i === floorIdx ? { ...f, walls: nextWalls } : f
      );

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    }),

  addRoomWithWalls: (vertices, name, isOuter = true) => {
    const roomId = nextId('room');
    set((s) => {
      if (vertices.length < 3) return s;
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const thicknessM = isOuter
        ? s.project.plot.outerWallThicknessM
        : s.project.plot.innerWallThicknessM;

      let nextWalls = [...floor.walls];
      for (let i = 0; i < vertices.length; i++) {
        const start = vertices[i];
        const end = vertices[(i + 1) % vertices.length];
        nextWalls = mergeWallIntoList(
          nextWalls,
          {
            start,
            end,
            thicknessM,
            isOuter,
            paintColor: '#f8fafc',
            materialId: 'plaster',
          },
          () => nextId('wall')
        );
      }

      const roomName = name?.trim() || `Room ${floor.rooms.length + 1}`;
      const newRoom: Room = {
        id: roomId,
        name: roomName,
        vertices,
        floorColor: '#e2e8f0',
        floorMaterialId: 'tile_light',
        ceilingColor: '#ffffff',
      };

      const nextFloors = s.project.floors.map((f, i) =>
        i === floorIdx ? { ...f, walls: nextWalls, rooms: [...f.rooms, newRoom] } : f
      );

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    });
    return roomId;
  },

  updateWall: (wallId, patch, recordHistory = false) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.walls.find((w) => w.id === wallId);
      if (target?.locked) return s;
      const nextFloors = s.project.floors.map((f, i) =>
        i === floorIdx
          ? {
              ...f,
              walls: f.walls.map((w) => (w.id === wallId ? { ...w, ...patch } : w)),
            }
          : f
      );
      return {
        undoStack: recordHistory
          ? [...s.undoStack.slice(-29), cloneFloors(s.project.floors)]
          : s.undoStack,
        redoStack: recordHistory ? [] : s.redoStack,
        project: {
          ...s.project,
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    }),

  deleteWall: (wallId) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.walls.find((w) => w.id === wallId);
      if (target?.locked) return s;
      const nextFloors = s.project.floors.map((f, i) =>
        i === floorIdx
          ? {
              ...f,
              walls: f.walls.filter((w) => w.id !== wallId),
              openings: f.openings.filter((o) => o.wallId !== wallId),
            }
          : f
      );
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    }),

  renameRoom: (roomId, name) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const nextFloors = s.project.floors.map((f, i) =>
        i === floorIdx
          ? {
              ...f,
              rooms: f.rooms.map((r) => (r.id === roomId ? { ...r, name } : r)),
            }
          : f
      );
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    }),

  updateRoomVertices: (roomId, vertices, recordHistory = false) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.rooms.find((r) => r.id === roomId);
      if (!target || target.locked) return s;
      const nextFloors = s.project.floors.map((f, i) =>
        i === floorIdx
          ? {
              ...f,
              rooms: f.rooms.map((r) => (r.id === roomId ? { ...r, vertices } : r)),
            }
          : f
      );
      return {
        undoStack: recordHistory
          ? [...s.undoStack.slice(-29), cloneFloors(s.project.floors)]
          : s.undoStack,
        redoStack: recordHistory ? [] : s.redoStack,
        project: {
          ...s.project,
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    }),

  resizeRoomExact: (roomId, newWidthM, newLengthM) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const room = floor?.rooms.find((r) => r.id === roomId);
      if (!floor || !room || room.locked) return s;
      const res = resizeRoomAndWalls(room, floor, newWidthM, newLengthM);
      const nextFloors = s.project.floors.map((f, i) =>
        i === floorIdx
          ? {
              ...f,
              walls: res.walls,
              openings: res.openings,
              rooms: f.rooms.map((r) =>
                r.id === roomId ? { ...r, vertices: res.vertices } : r
              ),
            }
          : f
      );
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    }),

  setActiveFloorHeight: (heightM) =>
    set((s) => {
      const h = Math.max(2.1, Math.min(6.0, heightM));
      const floorIdx = s.project.activeFloorIndex;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, heightM: h } : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  deleteRoom: (roomId) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.rooms.find((r) => r.id === roomId);
      if (!target || target.locked) return s;
      const nextFloors = s.project.floors.map((f, i) =>
        i === floorIdx ? removeRoomAndOwnedWalls(f, roomId) : f
      );
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    }),

  copyFloorAbove: () =>
    set((s) => {
      const currIdx = s.project.activeFloorIndex;
      const targetIdx = currIdx + 1;
      if (targetIdx >= 5) return s;

      const source = s.project.floors[currIdx];
      const copied: FloorPlan = {
        ...cloneFloors([source])[0],
        id: `floor-${targetIdx + 1}`,
        index: targetIdx,
        name: `Floor ${targetIdx}`,
        walls: source.walls.map((w) => ({ ...w, id: nextId('wall') })),
        rooms: source.rooms.map((r) => ({ ...r, id: nextId('room') })),
        openings: [],
        stairs: [],
        furniture: [],
      };

      const nextFloors = [...s.project.floors];
      if (targetIdx < nextFloors.length) {
        nextFloors[targetIdx] = copied;
      } else {
        nextFloors.push(copied);
      }

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          plot: {
            ...s.project.plot,
            defaultFloorsCount: Math.max(s.project.plot.defaultFloorsCount, nextFloors.length),
          },
          floors: nextFloors,
          activeFloorIndex: targetIdx,
          updatedAt: Date.now(),
        },
      };
    }),

  copyRoomToFloorAbove: (roomId, createFloorIfMissing = false) => {
    let result: { copiedRoomId: string; targetFloorIndex: number } | null = null;
    set((s) => {
      const currIdx = s.project.activeFloorIndex;
      const targetIdx = currIdx + 1;
      if (targetIdx >= 5) return s;

      const sourceFloor = s.project.floors[currIdx];
      if (!sourceFloor) return s;
      const sourceRoom = sourceFloor.rooms.find((r) => r.id === roomId);
      if (!sourceRoom) return s;

      const nextFloors = cloneFloors(s.project.floors);
      if (targetIdx >= nextFloors.length) {
        if (!createFloorIfMissing) return s;
        nextFloors.push(createDefaultFloor(targetIdx, sourceFloor.heightM));
      }

      const targetFloor = nextFloors[targetIdx];
      let targetWalls = [...targetFloor.walls];

      const verts = sourceRoom.vertices;
      for (let i = 0; i < verts.length; i++) {
        const a = verts[i];
        const b = verts[(i + 1) % verts.length];
        if (distance2D(a, b) < 0.05) continue;
        const wallToAdd: Wall = {
          id: nextId('wall'),
          start: { ...a },
          end: { ...b },
          thicknessM: s.project.plot.outerWallThicknessM,
          isOuter: true,
          paintColor: '#f8fafc',
          materialId: 'painted_plaster',
        };
        targetWalls = mergeWallIntoList(targetWalls, wallToAdd, () => nextId('wall'));
      }

      const newRoomId = nextId('room');
      const copiedRoom: Room = {
        ...JSON.parse(JSON.stringify(sourceRoom)),
        id: newRoomId,
        vertices: sourceRoom.vertices.map((v) => ({ ...v })),
        locked: false,
      };

      nextFloors[targetIdx] = {
        ...targetFloor,
        walls: targetWalls,
        rooms: [...targetFloor.rooms, copiedRoom],
      };
      result = { copiedRoomId: newRoomId, targetFloorIndex: targetIdx };

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          plot: {
            ...s.project.plot,
            defaultFloorsCount: Math.max(s.project.plot.defaultFloorsCount, nextFloors.length),
          },
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    });
    return result;
  },

  copyObjectToFloorAbove: (kind, id, options = {}) => {
    const {
      createFloorIfMissing = false,
      includeBoundaryWalls = true,
      includeWallOpenings = false,
    } = options;
    let result: { copiedId: string; targetFloorIndex: number } | null = null;

    set((s) => {
      const currIdx = s.project.activeFloorIndex;
      const targetIdx = currIdx + 1;
      if (targetIdx >= 5) return s;

      const sourceFloor = s.project.floors[currIdx];
      if (!sourceFloor) return s;

      const nextFloors = cloneFloors(s.project.floors);
      if (targetIdx >= nextFloors.length) {
        if (!createFloorIfMissing) return s;
        nextFloors.push(createDefaultFloor(targetIdx, sourceFloor.heightM));
      }

      const targetFloor = nextFloors[targetIdx];

      const findSourceWallStyle = (a: Point2D, b: Point2D) => {
        const edgeLen = distance2D(a, b);
        if (edgeLen < 1e-4) return null;
        const edx = (b.x - a.x) / edgeLen;
        const edy = (b.y - a.y) / edgeLen;
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;

        for (const w of sourceFloor.walls) {
          const wLen = distance2D(w.start, w.end);
          if (wLen < 1e-4) continue;
          const wdx = (w.end.x - w.start.x) / wLen;
          const wdy = (w.end.y - w.start.y) / wLen;
          const dot = Math.abs(edx * wdx + edy * wdy);
          if (dot < 0.96) continue;
          const perp = Math.abs((mx - w.start.x) * wdy - (my - w.start.y) * wdx);
          if (perp > 0.2) continue;
          const proj = (mx - w.start.x) * wdx + (my - w.start.y) * wdy;
          if (proj >= -0.2 && proj <= wLen + 0.2) {
            return w;
          }
        }
        return null;
      };

      if (kind === 'room') {
        const sourceRoom = sourceFloor.rooms.find((r) => r.id === id);
        if (!sourceRoom) return s;

        let targetWalls = [...targetFloor.walls];
        if (includeBoundaryWalls) {
          const verts = sourceRoom.vertices;
          for (let i = 0; i < verts.length; i++) {
            const a = verts[i];
            const b = verts[(i + 1) % verts.length];
            if (distance2D(a, b) < 0.05) continue;
            const matched = findSourceWallStyle(a, b);
            const wallToAdd: Wall = {
              id: nextId('wall'),
              start: { ...a },
              end: { ...b },
              thicknessM: matched?.thicknessM ?? s.project.plot.outerWallThicknessM,
              isOuter: matched?.isOuter ?? true,
              paintColor: matched?.paintColor ?? '#f8fafc',
              materialId: matched?.materialId ?? 'painted_plaster',
            };
            targetWalls = mergeWallIntoList(targetWalls, wallToAdd, () => nextId('wall'));
          }
        }

        const newRoomId = nextId('room');
        const copiedRoom: Room = {
          ...JSON.parse(JSON.stringify(sourceRoom)),
          id: newRoomId,
          vertices: sourceRoom.vertices.map((v) => ({ ...v })),
          locked: false,
        };

        nextFloors[targetIdx] = {
          ...targetFloor,
          walls: targetWalls,
          rooms: [...targetFloor.rooms, copiedRoom],
        };
        result = { copiedId: newRoomId, targetFloorIndex: targetIdx };
      } else if (kind === 'wall') {
        const sourceWall = sourceFloor.walls.find((w) => w.id === id);
        if (!sourceWall) return s;
        const newWallId = nextId('wall');
        const wallClone: Wall = {
          ...JSON.parse(JSON.stringify(sourceWall)),
          id: newWallId,
          locked: false,
        };
        const targetWalls = [...targetFloor.walls, wallClone];
        const copiedOpenings = includeWallOpenings
          ? sourceFloor.openings
              .filter((o) => o.wallId === sourceWall.id)
              .map((o) => ({
                ...JSON.parse(JSON.stringify(o)),
                id: nextId(o.type),
                wallId: newWallId,
                locked: false,
              }))
          : [];
        nextFloors[targetIdx] = {
          ...targetFloor,
          walls: targetWalls,
          openings: [...targetFloor.openings, ...copiedOpenings],
        };
        result = { copiedId: newWallId, targetFloorIndex: targetIdx };
      } else if (kind === 'opening') {
        const sourceOpening = sourceFloor.openings.find((o) => o.id === id);
        if (!sourceOpening) return s;
        const hostWall = sourceFloor.walls.find((w) => w.id === sourceOpening.wallId);
        if (!hostWall) return s;

        let targetHostWall = targetFloor.walls.find(
          (w) =>
            (distance2D(w.start, hostWall.start) < 0.25 &&
              distance2D(w.end, hostWall.end) < 0.25) ||
            (distance2D(w.start, hostWall.end) < 0.25 &&
              distance2D(w.end, hostWall.start) < 0.25)
        );
        const nextTargetWalls = [...targetFloor.walls];
        if (!targetHostWall) {
          targetHostWall = {
            ...JSON.parse(JSON.stringify(hostWall)),
            id: nextId('wall'),
            locked: false,
          };
          nextTargetWalls.push(targetHostWall!);
        }

        const newOpId = nextId(sourceOpening.type);
        const copiedOp: Opening = {
          ...JSON.parse(JSON.stringify(sourceOpening)),
          id: newOpId,
          wallId: targetHostWall!.id,
          locked: false,
        };
        nextFloors[targetIdx] = {
          ...targetFloor,
          walls: nextTargetWalls,
          openings: [...targetFloor.openings, copiedOp],
        };
        result = { copiedId: newOpId, targetFloorIndex: targetIdx };
      } else if (kind === 'balcony') {
        const sourceBalcony = (sourceFloor.balconies ?? []).find((b) => b.id === id);
        if (!sourceBalcony) return s;
        const newBalId = nextId('balcony');
        const copiedBalcony: Balcony = {
          ...JSON.parse(JSON.stringify(sourceBalcony)),
          id: newBalId,
          locked: false,
        };
        nextFloors[targetIdx] = {
          ...targetFloor,
          balconies: [...(targetFloor.balconies ?? []), copiedBalcony],
        };
        result = { copiedId: newBalId, targetFloorIndex: targetIdx };
      } else if (kind === 'stair') {
        const sourceStair = sourceFloor.stairs.find((st) => st.id === id);
        if (!sourceStair) return s;
        const newStairId = nextId('stair');
        const copiedStair: Stair = {
          ...JSON.parse(JSON.stringify(sourceStair)),
          id: newStairId,
          locked: false,
        };
        nextFloors[targetIdx] = {
          ...targetFloor,
          stairs: [...targetFloor.stairs, copiedStair],
        };
        result = { copiedId: newStairId, targetFloorIndex: targetIdx };
      } else if (kind === 'furniture') {
        const sourceItem = sourceFloor.furniture.find((f) => f.id === id);
        if (!sourceItem) return s;
        const newFurnId = nextId('furn');
        const copiedFurn: FurnitureItem = {
          ...JSON.parse(JSON.stringify(sourceItem)),
          id: newFurnId,
          locked: false,
        };
        nextFloors[targetIdx] = {
          ...targetFloor,
          furniture: [...targetFloor.furniture, copiedFurn],
        };
        result = { copiedId: newFurnId, targetFloorIndex: targetIdx };
      }

      if (!result) return s;

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          plot: {
            ...s.project.plot,
            defaultFloorsCount: Math.max(s.project.plot.defaultFloorsCount, nextFloors.length),
          },
          floors: nextFloors,
          updatedAt: Date.now(),
        },
      };
    });

    return result;
  },

  setCompoundWall: (patch) =>
    set((s) => ({
      project: {
        ...s.project,
        plot: {
          ...s.project.plot,
          compoundWall: { ...s.project.plot.compoundWall, ...patch },
        },
        updatedAt: Date.now(),
      },
    })),

  setFloorRoof: (floorIndex, patch) =>
    set((s) => ({
      project: {
        ...s.project,
        floors: s.project.floors.map((f, i) =>
          i === floorIndex ? { ...f, roof: { ...f.roof, ...patch } } : f
        ),
        updatedAt: Date.now(),
      },
    })),

  loadSampleHouse: () =>
    set((s) => {
      const sample = createTwoFloorSampleHouse();
      // Preserve user's active unit choice when loading sample
      sample.units = { ...s.project.units };
      return {
        project: sample,
        undoStack: [],
        redoStack: [],
      };
    }),

  addOpening: (wallId, type, offsetM, extra) => {
    let createdId: string | null = null;
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const wall = floor.walls.find((w) => w.id === wallId);
      if (!wall) return s;

      const wallLen = distance2D(wall.start, wall.end);
      const isGate = extra?.doorConfig?.category === 'outer_gate';
      const defaultW = extra?.widthM ?? (type === 'door' ? 0.95 : 1.2);
      const widthM = isGate
        ? Math.min(defaultW, Math.max(0.5, wallLen - 0.04))
        : Math.min(defaultW, Math.max(0.4, wallLen - 0.1));
      if (wallLen < 0.5) return s;

      const margin = isGate ? 0.02 : 0.05;
      const clampedOffset = Math.max(
        margin,
        Math.min(wallLen - widthM - margin, offsetM - widthM / 2)
      );
      createdId = nextId('op');
      const newOpening: Opening = {
        id: createdId,
        name: extra?.name,
        wallId,
        type,
        offsetM: clampedOffset,
        widthM,
        heightM: extra?.heightM ?? (type === 'window' ? 1.2 : 2.1),
        sillHeightM: type === 'window' ? 0.9 : 0,
        swing: type === 'door' ? 'left' : 'none',
        doorConfig: extra?.doorConfig
          ? { ...extra.doorConfig }
          : undefined,
      };

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, openings: [...f.openings, newOpening] } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return createdId;
  },

  updateOpening: (openingId, patch, recordHistory = false) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.openings.find((o) => o.id === openingId);
      if (target?.locked) return s;
      return {
        undoStack: recordHistory
          ? [...s.undoStack.slice(-29), cloneFloors(s.project.floors)]
          : s.undoStack,
        redoStack: recordHistory ? [] : s.redoStack,
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? {
                  ...f,
                  openings: f.openings.map((o) => (o.id === openingId ? { ...o, ...patch } : o)),
                }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  deleteOpening: (openingId) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.openings.find((o) => o.id === openingId);
      if (target?.locked) return s;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? { ...f, openings: f.openings.filter((o) => o.id !== openingId) }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  addStair: (position, type = 'straight', extra) => {
    const id = nextId('stair');
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const newStair: Stair = {
        id,
        position,
        rotationDeg: 0,
        widthM: extra?.widthM ?? 1.1,
        lengthM: extra?.lengthM ?? 2.4,
        type,
        ...extra,
      };
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, stairs: [...f.stairs, newStair] } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return id;
  },

  updateStair: (stairId, patch, recordHistory = false) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.stairs.find((st) => st.id === stairId);
      if (target?.locked) return s;
      return {
        undoStack: recordHistory
          ? [...s.undoStack.slice(-29), cloneFloors(s.project.floors)]
          : s.undoStack,
        redoStack: recordHistory ? [] : s.redoStack,
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? {
                  ...f,
                  stairs: f.stairs.map((st) => (st.id === stairId ? { ...st, ...patch } : st)),
                }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  deleteStair: (stairId) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.stairs.find((st) => st.id === stairId);
      if (target?.locked) return s;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? { ...f, stairs: f.stairs.filter((st) => st.id !== stairId) }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  toggleFavorite: (catalogId) =>
    set((s) => ({
      favoriteCatalogIds: s.favoriteCatalogIds.includes(catalogId)
        ? s.favoriteCatalogIds.filter((id) => id !== catalogId)
        : [...s.favoriteCatalogIds, catalogId],
    })),

  addFurniture: (catalogItem, position, style) => {
    const id = nextId('furn');
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      let px = position?.x;
      let pz = position?.z;
      if (px === undefined || pz === undefined) {
        if (floor.rooms.length > 0) {
          const box = getBoundingBox(floor.rooms[0].vertices);
          px = box.minX + box.width / 2;
          pz = box.minY + box.height / 2;
        } else {
          px = s.project.plot.widthM / 2;
          pz = s.project.plot.lengthM / 2;
        }
      }

      const newItem: FurnitureItem = {
        id,
        catalogId: catalogItem.id,
        category: catalogItem.category,
        name: catalogItem.name,
        position: { x: px, y: 0, z: pz },
        rotationDeg: 0,
        sizeM: { ...catalogItem.defaultSizeM },
        color: catalogItem.defaultColor,
        secondaryColor: catalogItem.secondaryColor,
        archetype: catalogItem.archetype,
        style: style ?? catalogItem.styles[0],
        finish: catalogItem.defaultFinish,
        elevationM: catalogItem.defaultElevationM ?? 0,
      };

      const nextRecent = [
        catalogItem.id,
        ...s.recentCatalogIds.filter((cid) => cid !== catalogItem.id),
      ].slice(0, 12);

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        recentCatalogIds: nextRecent,
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, furniture: [...f.furniture, newItem] } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return id;
  },

  updateFurniture: (id, patch, recordHistory = false) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.furniture.find((item) => item.id === id);
      if (target?.locked && patch.locked === undefined && patch.hidden === undefined) return s;
      return {
        undoStack: recordHistory
          ? [...s.undoStack.slice(-29), cloneFloors(s.project.floors)]
          : s.undoStack,
        redoStack: recordHistory ? [] : s.redoStack,
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? {
                  ...f,
                  furniture: f.furniture.map((item) =>
                    item.id === id ? { ...item, ...patch } : item
                  ),
                }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  deleteFurniture: (id) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const target = s.project.floors[floorIdx]?.furniture.find((f) => f.id === id);
      if (target?.locked) return s;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? { ...f, furniture: f.furniture.filter((item) => item.id !== id) }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  duplicateFurniture: (id) => {
    let newId: string | null = null;
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const orig = floor.furniture.find((item) => item.id === id);
      if (!orig) return s;
      newId = nextId('furn');
      const copy: FurnitureItem = {
        ...JSON.parse(JSON.stringify(orig)),
        id: newId,
        locked: false,
        position: {
          x: orig.position.x + 0.4,
          y: orig.position.y,
          z: orig.position.z + 0.4,
        },
      };
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, furniture: [...f.furniture, copy] } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return newId;
  },

  snapFurnitureToWall: (id) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const item = floor.furniture.find((f) => f.id === id);
      if (!item || item.locked) return s;
      const snapped = snapFurnitureToNearestWall(item, floor);
      if (!snapped) return s;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? {
                  ...f,
                  furniture: f.furniture.map((it) =>
                    it.id === id
                      ? { ...it, position: snapped.position, rotationDeg: snapped.rotationDeg }
                      : it
                  ),
                }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  groupFurnitureIds: (ids) =>
    set((s) => {
      if (ids.length < 2) return s;
      const gid = nextId('grp');
      const floorIdx = s.project.activeFloorIndex;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? {
                  ...f,
                  furniture: f.furniture.map((it) =>
                    ids.includes(it.id) ? { ...it, groupId: gid } : it
                  ),
                }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  ungroupFurniture: (groupId) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? {
                  ...f,
                  furniture: f.furniture.map((it) =>
                    it.groupId === groupId ? { ...it, groupId: undefined } : it
                  ),
                }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  applySmartFurnishing: (roomId, roomType, tier, style) => {
    let addedCount = 0;
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const room = floor.rooms.find((r) => r.id === roomId);
      if (!room) return s;
      const generated = generateSmartRoomFurniture(
        room,
        floor,
        roomType,
        tier,
        style,
        () => nextId('furn')
      );
      addedCount = generated.length;
      if (generated.length === 0) return s;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, furniture: [...f.furniture, ...generated] } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return addedCount;
  },

  updateRoomMaterials: (roomId, patch) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? {
                  ...f,
                  rooms: f.rooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)),
                }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  updateWallPaint: (wallId, paintColor) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx
              ? {
                  ...f,
                  walls: f.walls.map((w) => (w.id === wallId ? { ...w, paintColor } : w)),
                }
              : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  loadProject: (project) =>
    set({
      project,
      undoStack: [],
      redoStack: [],
    }),

  createNewProject: () =>
    set({
      project: createDefaultProject(),
      undoStack: [],
      redoStack: [],
    }),

  splitWall: (wallId, tRatio = 0.5) => {
    let firstNewId: string | null = null;
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const wall = floor.walls.find((w) => w.id === wallId);
      if (!wall) return s;

      const res = splitWallSegment(wall, floor.openings, tRatio, (p) => nextId(p));
      if (res.walls.length < 2) return s;
      firstNewId = res.walls[0].id;

      const nextWalls = floor.walls.flatMap((w) => (w.id === wallId ? res.walls : [w]));
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, walls: nextWalls, openings: res.openings } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return firstNewId;
  },

  eraseWallPart: (wallId, startRatio = 0.35, endRatio = 0.65) =>
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const wall = floor.walls.find((w) => w.id === wallId);
      if (!wall) return s;

      const res = eraseWallSection(wall, floor.openings, startRatio, endRatio, (p) => nextId(p));
      const nextWalls = floor.walls.flatMap((w) => (w.id === wallId ? res.walls : [w]));

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, walls: nextWalls, openings: res.updatedOpenings } : f
          ),
          updatedAt: Date.now(),
        },
      };
    }),

  duplicateWall: (wallId) => {
    let newId: string | null = null;
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const orig = floor.walls.find((w) => w.id === wallId);
      if (!orig) return s;
      newId = nextId('wall');
      const copy: Wall = {
        ...JSON.parse(JSON.stringify(orig)),
        id: newId,
        start: { x: orig.start.x + 0.5, y: orig.start.y + 0.5 },
        end: { x: orig.end.x + 0.5, y: orig.end.y + 0.5 },
      };
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, walls: [...f.walls, copy] } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return newId;
  },

  duplicateOpening: (openingId) => {
    let newId: string | null = null;
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const orig = floor.openings.find((o) => o.id === openingId);
      if (!orig) return s;
      const wall = floor.walls.find((w) => w.id === orig.wallId);
      if (!wall) return s;
      const wallLen = distance2D(wall.start, wall.end);
      const nextOffset =
        orig.offsetM + orig.widthM + 0.3 <= wallLen - orig.widthM
          ? orig.offsetM + orig.widthM + 0.2
          : Math.max(0.05, orig.offsetM - orig.widthM - 0.2);

      newId = nextId('op');
      const copy: Opening = {
        ...JSON.parse(JSON.stringify(orig)),
        id: newId,
        offsetM: nextOffset,
      };
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, openings: [...f.openings, copy] } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return newId;
  },

  duplicateStair: (stairId) => {
    let newId: string | null = null;
    set((s) => {
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const orig = floor.stairs.find((st) => st.id === stairId);
      if (!orig) return s;
      newId = nextId('stair');
      const copy: Stair = {
        ...JSON.parse(JSON.stringify(orig)),
        id: newId,
        position: { x: orig.position.x + 0.6, y: orig.position.y + 0.6 },
      };
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: s.project.floors.map((f, i) =>
            i === floorIdx ? { ...f, stairs: [...f.stairs, copy] } : f
          ),
          updatedAt: Date.now(),
        },
      };
    });
    return newId;
  },

  copyToClipboard: (kind, id) =>
    set((s) => {
      const floor = s.project.floors[s.project.activeFloorIndex];
      if (kind === 'furniture') {
        const item = floor.furniture.find((f) => f.id === id);
        if (item) return { clipboard: { kind, data: JSON.parse(JSON.stringify(item)) } };
      } else if (kind === 'stair') {
        const st = floor.stairs.find((x) => x.id === id);
        if (st) return { clipboard: { kind, data: JSON.parse(JSON.stringify(st)) } };
      } else if (kind === 'wall') {
        const w = floor.walls.find((x) => x.id === id);
        if (w) return { clipboard: { kind, data: JSON.parse(JSON.stringify(w)) } };
      } else if (kind === 'opening') {
        const o = floor.openings.find((x) => x.id === id);
        if (o) return { clipboard: { kind, data: JSON.parse(JSON.stringify(o)) } };
      }
      return s;
    }),

  pasteFromClipboard: () => {
    let pasted: { kind: 'furniture' | 'stair' | 'wall' | 'opening'; id: string } | null = null;
    set((s) => {
      if (!s.clipboard) return s;
      const floorIdx = s.project.activeFloorIndex;
      const floor = s.project.floors[floorIdx];
      const nextFloors = [...s.project.floors];

      if (s.clipboard.kind === 'furniture') {
        const id = nextId('furn');
        const copy: FurnitureItem = {
          ...JSON.parse(JSON.stringify(s.clipboard.data)),
          id,
          locked: false,
          position: {
            x: s.clipboard.data.position.x + 0.5,
            y: s.clipboard.data.position.y,
            z: s.clipboard.data.position.z + 0.5,
          },
        };
        nextFloors[floorIdx] = { ...floor, furniture: [...floor.furniture, copy] };
        pasted = { kind: 'furniture', id };
      } else if (s.clipboard.kind === 'stair') {
        const id = nextId('stair');
        const copy: Stair = {
          ...JSON.parse(JSON.stringify(s.clipboard.data)),
          id,
          position: {
            x: s.clipboard.data.position.x + 0.6,
            y: s.clipboard.data.position.y + 0.6,
          },
        };
        nextFloors[floorIdx] = { ...floor, stairs: [...floor.stairs, copy] };
        pasted = { kind: 'stair', id };
      } else if (s.clipboard.kind === 'wall') {
        const id = nextId('wall');
        const copy: Wall = {
          ...JSON.parse(JSON.stringify(s.clipboard.data)),
          id,
          start: { x: s.clipboard.data.start.x + 0.5, y: s.clipboard.data.start.y + 0.5 },
          end: { x: s.clipboard.data.end.x + 0.5, y: s.clipboard.data.end.y + 0.5 },
        };
        nextFloors[floorIdx] = { ...floor, walls: [...floor.walls, copy] };
        pasted = { kind: 'wall', id };
      } else if (s.clipboard.kind === 'opening') {
        const orig = s.clipboard.data;
        const hostWall = floor.walls.find((w) => w.id === orig.wallId);
        if (!hostWall) return s;
        const id = nextId('op');
        const copy: Opening = {
          ...JSON.parse(JSON.stringify(orig)),
          id,
          offsetM: Math.max(0.05, orig.offsetM + 0.4),
        };
        nextFloors[floorIdx] = { ...floor, openings: [...floor.openings, copy] };
        pasted = { kind: 'opening', id };
      }

      if (!pasted) return s;
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    });
    return pasted;
  },

  renameObject: (floorIndex, kind, id, name) =>
    set((s) => {
      const trimmed = name.trim();
      if (!trimmed) return s;
      const nextFloors = s.project.floors.map((f, idx) => {
        if (idx !== floorIndex) return f;
        if (kind === 'wall') {
          return { ...f, walls: f.walls.map((w) => (w.id === id ? { ...w, name: trimmed } : w)) };
        }
        if (kind === 'door' || kind === 'window' || kind === 'opening') {
          return {
            ...f,
            openings: f.openings.map((o) => (o.id === id ? { ...o, name: trimmed } : o)),
          };
        }
        if (kind === 'room') {
          return { ...f, rooms: f.rooms.map((r) => (r.id === id ? { ...r, name: trimmed } : r)) };
        }
        if (kind === 'stair') {
          return {
            ...f,
            stairs: f.stairs.map((st) => (st.id === id ? { ...st, name: trimmed } : st)),
          };
        }
        if (kind === 'balcony') {
          return {
            ...f,
            balconies: (f.balconies ?? []).map((b) => (b.id === id ? { ...b, name: trimmed } : b)),
          };
        }
        return {
          ...f,
          furniture: f.furniture.map((it) => (it.id === id ? { ...it, name: trimmed } : it)),
        };
      });
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    }),

  toggleObjectHidden: (floorIndex, kind, id) =>
    set((s) => {
      const nextFloors = s.project.floors.map((f, idx) => {
        if (idx !== floorIndex) return f;
        if (kind === 'wall') {
          return {
            ...f,
            walls: f.walls.map((w) => (w.id === id ? { ...w, hidden: !w.hidden } : w)),
          };
        }
        if (kind === 'door' || kind === 'window' || kind === 'opening') {
          return {
            ...f,
            openings: f.openings.map((o) => (o.id === id ? { ...o, hidden: !o.hidden } : o)),
          };
        }
        if (kind === 'room') {
          return {
            ...f,
            rooms: f.rooms.map((r) => (r.id === id ? { ...r, hidden: !r.hidden } : r)),
          };
        }
        if (kind === 'stair') {
          return {
            ...f,
            stairs: f.stairs.map((st) => (st.id === id ? { ...st, hidden: !st.hidden } : st)),
          };
        }
        if (kind === 'balcony') {
          return {
            ...f,
            balconies: (f.balconies ?? []).map((b) =>
              b.id === id ? { ...b, hidden: !b.hidden } : b
            ),
          };
        }
        return {
          ...f,
          furniture: f.furniture.map((it) => (it.id === id ? { ...it, hidden: !it.hidden } : it)),
        };
      });
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    }),

  toggleCategoryHidden: (floorIndex, kind) =>
    set((s) => {
      const floor = s.project.floors[floorIndex];
      if (!floor) return s;
      const nextFloors = s.project.floors.map((f, idx) => {
        if (idx !== floorIndex) return f;
        if (kind === 'wall') {
          const allHidden = f.walls.length > 0 && f.walls.every((w) => w.hidden);
          return { ...f, walls: f.walls.map((w) => ({ ...w, hidden: !allHidden })) };
        }
        if (kind === 'door' || kind === 'window' || kind === 'opening') {
          const matching = f.openings.filter((o) => o.type === kind);
          const allHidden = matching.length > 0 && matching.every((o) => o.hidden);
          return {
            ...f,
            openings: f.openings.map((o) =>
              o.type === kind ? { ...o, hidden: !allHidden } : o
            ),
          };
        }
        if (kind === 'room') {
          const allHidden = f.rooms.length > 0 && f.rooms.every((r) => r.hidden);
          return { ...f, rooms: f.rooms.map((r) => ({ ...r, hidden: !allHidden })) };
        }
        if (kind === 'stair') {
          const allHidden = f.stairs.length > 0 && f.stairs.every((st) => st.hidden);
          return { ...f, stairs: f.stairs.map((st) => ({ ...st, hidden: !allHidden })) };
        }
        if (kind === 'balcony') {
          const list = f.balconies ?? [];
          const allHidden = list.length > 0 && list.every((b) => b.hidden);
          return { ...f, balconies: list.map((b) => ({ ...b, hidden: !allHidden })) };
        }
        const allHidden = f.furniture.length > 0 && f.furniture.every((it) => it.hidden);
        return { ...f, furniture: f.furniture.map((it) => ({ ...it, hidden: !allHidden })) };
      });
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    }),

  toggleObjectLocked: (floorIndex, kind, id) =>
    set((s) => {
      const nextFloors = s.project.floors.map((f, idx) => {
        if (idx !== floorIndex) return f;
        if (kind === 'wall') {
          return {
            ...f,
            walls: f.walls.map((w) => (w.id === id ? { ...w, locked: !w.locked } : w)),
          };
        }
        if (kind === 'door' || kind === 'window' || kind === 'opening') {
          return {
            ...f,
            openings: f.openings.map((o) => (o.id === id ? { ...o, locked: !o.locked } : o)),
          };
        }
        if (kind === 'room') {
          return {
            ...f,
            rooms: f.rooms.map((r) => (r.id === id ? { ...r, locked: !r.locked } : r)),
          };
        }
        if (kind === 'stair') {
          return {
            ...f,
            stairs: f.stairs.map((st) => (st.id === id ? { ...st, locked: !st.locked } : st)),
          };
        }
        if (kind === 'balcony') {
          return {
            ...f,
            balconies: (f.balconies ?? []).map((b) =>
              b.id === id ? { ...b, locked: !b.locked } : b
            ),
          };
        }
        return {
          ...f,
          furniture: f.furniture.map((it) => (it.id === id ? { ...it, locked: !it.locked } : it)),
        };
      });
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    }),

  moveObjectToFloor: (fromFloorIdx, kind, id, toFloorIdx) =>
    set((s) => {
      if (fromFloorIdx === toFloorIdx) return s;
      const fromFloor = s.project.floors[fromFloorIdx];
      const toFloor = s.project.floors[toFloorIdx];
      if (!fromFloor || !toFloor) return s;

      const nextFloors = cloneFloors(s.project.floors);
      if (kind === 'furniture') {
        const item = nextFloors[fromFloorIdx].furniture.find((f) => f.id === id);
        if (!item || item.locked) return s;
        nextFloors[fromFloorIdx].furniture = nextFloors[fromFloorIdx].furniture.filter(
          (f) => f.id !== id
        );
        nextFloors[toFloorIdx].furniture.push(item);
      } else if (kind === 'balcony') {
        const bal = (nextFloors[fromFloorIdx].balconies ?? []).find((b) => b.id === id);
        if (!bal || bal.locked) return s;
        nextFloors[fromFloorIdx].balconies = (nextFloors[fromFloorIdx].balconies ?? []).filter(
          (b) => b.id !== id
        );
        nextFloors[toFloorIdx].balconies = [...(nextFloors[toFloorIdx].balconies ?? []), bal];
      } else {
        const st = nextFloors[fromFloorIdx].stairs.find((x) => x.id === id);
        if (!st || st.locked) return s;
        nextFloors[fromFloorIdx].stairs = nextFloors[fromFloorIdx].stairs.filter(
          (x) => x.id !== id
        );
        nextFloors[toFloorIdx].stairs.push(st);
      }

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: {
          ...s.project,
          floors: nextFloors,
          activeFloorIndex: toFloorIdx,
          updatedAt: Date.now(),
        },
      };
    }),

  bulkExplorerAction: (items, action) =>
    set((s) => {
      if (items.length === 0) return s;
      const nextFloors = cloneFloors(s.project.floors);

      for (const entry of items) {
        const f = nextFloors[entry.floorIndex];
        if (!f) continue;
        if (action === 'delete') {
          if (entry.kind === 'wall') {
            const w = f.walls.find((x) => x.id === entry.id);
            if (w && !w.locked) {
              f.walls = f.walls.filter((x) => x.id !== entry.id);
              f.openings = f.openings.filter((o) => o.wallId !== entry.id);
            }
          } else if (entry.kind === 'door' || entry.kind === 'window' || entry.kind === 'opening') {
            const op = f.openings.find((x) => x.id === entry.id);
            if (op && !op.locked) f.openings = f.openings.filter((x) => x.id !== entry.id);
          } else if (entry.kind === 'room') {
            const r = f.rooms.find((x) => x.id === entry.id);
            if (r && !r.locked) {
              const updated = removeRoomAndOwnedWalls(f, entry.id);
              f.rooms = updated.rooms;
              f.walls = updated.walls;
              f.openings = updated.openings;
            }
          } else if (entry.kind === 'stair') {
            const st = f.stairs.find((x) => x.id === entry.id);
            if (st && !st.locked) f.stairs = f.stairs.filter((x) => x.id !== entry.id);
          } else if (entry.kind === 'balcony') {
            const b = (f.balconies ?? []).find((x) => x.id === entry.id);
            if (b && !b.locked) {
              f.balconies = (f.balconies ?? []).filter((x) => x.id !== entry.id);
            }
          } else if (entry.kind === 'furniture') {
            const it = f.furniture.find((x) => x.id === entry.id);
            if (it && !it.locked) f.furniture = f.furniture.filter((x) => x.id !== entry.id);
          }
        } else {
          const val = action === 'hide' || action === 'lock';
          const prop = action === 'hide' || action === 'show' ? 'hidden' : 'locked';
          if (entry.kind === 'wall') {
            f.walls = f.walls.map((x) => (x.id === entry.id ? { ...x, [prop]: val } : x));
          } else if (entry.kind === 'door' || entry.kind === 'window' || entry.kind === 'opening') {
            f.openings = f.openings.map((x) => (x.id === entry.id ? { ...x, [prop]: val } : x));
          } else if (entry.kind === 'room') {
            f.rooms = f.rooms.map((x) => (x.id === entry.id ? { ...x, [prop]: val } : x));
          } else if (entry.kind === 'stair') {
            f.stairs = f.stairs.map((x) => (x.id === entry.id ? { ...x, [prop]: val } : x));
          } else if (entry.kind === 'balcony') {
            f.balconies = (f.balconies ?? []).map((x) =>
              x.id === entry.id ? { ...x, [prop]: val } : x
            );
          } else if (entry.kind === 'furniture') {
            f.furniture = f.furniture.map((x) => (x.id === entry.id ? { ...x, [prop]: val } : x));
          }
        }
      }

      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    }),

  addBalcony: (partial) => {
    const id = nextId('balcony');
    set((s) => {
      const idx = s.project.activeFloorIndex;
      const floor = s.project.floors[idx];
      if (!floor) return s;
      const count = (floor.balconies ?? []).length + 1;
      const defaultPos: Point2D = {
        x: s.project.plot.widthM / 2,
        y: Math.max(0.8, s.project.plot.setbacksM.north / 2 + 1),
      };
      const newBalcony: Balcony = {
        id,
        name: partial?.name ?? `Balcony ${count}`,
        shape: (partial?.shape as BalconyShape) ?? 'rect',
        position: partial?.position ?? defaultPos,
        rotationDeg: partial?.rotationDeg ?? 0,
        widthM: partial?.widthM ?? 3.0,
        depthM: partial?.depthM ?? 1.5,
        floorThicknessM: partial?.floorThicknessM ?? 0.16,
        wallOffsetM: partial?.wallOffsetM ?? 0,
        vertices: partial?.vertices,
        railing: partial?.railing ?? {
          style: 'modern_glass',
          heightM: 1.05,
          thicknessM: 0.05,
          material: 'glass',
          color: '#334155',
          glassOpacity: 0.35,
          barCount: 3,
          barSpacingM: 0.12,
          handrailStyle: 'flat',
          postStyle: 'square',
          edges: { front: true, left: true, right: true, back: false },
        },
        floor: partial?.floor ?? {
          material: 'wooden_decking',
          color: '#8b5a2b',
          finish: 'textured',
        },
        hasPergola: partial?.hasPergola ?? false,
        hasPrivacyScreen: partial?.hasPrivacyScreen ?? false,
        privacySide: partial?.privacySide ?? 'left',
      };
      const nextFloors = s.project.floors.map((f, fIdx) =>
        fIdx === idx ? { ...f, balconies: [...(f.balconies ?? []), newBalcony] } : f
      );
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    });
    return id;
  },

  updateBalcony: (balconyId, patch, recordUndo = true) =>
    set((s) => {
      const idx = s.project.activeFloorIndex;
      const floor = s.project.floors[idx];
      if (!floor) return s;
      const target = (floor.balconies ?? []).find((b) => b.id === balconyId);
      if (!target || (target.locked && patch.locked === undefined)) return s;
      const nextFloors = s.project.floors.map((f, fIdx) =>
        fIdx === idx
          ? {
              ...f,
              balconies: (f.balconies ?? []).map((b) =>
                b.id === balconyId
                  ? {
                      ...b,
                      ...patch,
                      railing: patch.railing ? { ...b.railing, ...patch.railing } : b.railing,
                      floor: patch.floor ? { ...b.floor, ...patch.floor } : b.floor,
                    }
                  : b
              ),
            }
          : f
      );
      return {
        undoStack: recordUndo
          ? [...s.undoStack.slice(-29), cloneFloors(s.project.floors)]
          : s.undoStack,
        redoStack: recordUndo ? [] : s.redoStack,
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    }),

  deleteBalcony: (balconyId) =>
    set((s) => {
      const idx = s.project.activeFloorIndex;
      const floor = s.project.floors[idx];
      if (!floor) return s;
      const target = (floor.balconies ?? []).find((b) => b.id === balconyId);
      if (!target || target.locked) return s;
      const nextFloors = s.project.floors.map((f, fIdx) =>
        fIdx === idx
          ? { ...f, balconies: (f.balconies ?? []).filter((b) => b.id !== balconyId) }
          : f
      );
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    }),

  duplicateBalcony: (balconyId) => {
    const newId = nextId('balcony');
    let created = false;
    set((s) => {
      const idx = s.project.activeFloorIndex;
      const floor = s.project.floors[idx];
      if (!floor) return s;
      const src = (floor.balconies ?? []).find((b) => b.id === balconyId);
      if (!src) return s;
      created = true;
      const clone: Balcony = {
        ...JSON.parse(JSON.stringify(src)),
        id: newId,
        name: `${src.name} Copy`,
        locked: false,
        position: { x: src.position.x + 0.5, y: src.position.y + 0.5 },
      };
      const nextFloors = s.project.floors.map((f, fIdx) =>
        fIdx === idx ? { ...f, balconies: [...(f.balconies ?? []), clone] } : f
      );
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    });
    return created ? newId : null;
  },

  addBalconyDoor: (balconyId) => {
    const doorId = nextId('door');
    let created = false;
    set((s) => {
      const idx = s.project.activeFloorIndex;
      const floor = s.project.floors[idx];
      if (!floor || floor.walls.length === 0) return s;
      const bal = (floor.balconies ?? []).find((b) => b.id === balconyId);
      if (!bal) return s;
      // Find nearest wall to balcony center
      let bestWall: Wall | null = null;
      let bestDist = Infinity;
      let bestT = 0.5;
      for (const w of floor.walls) {
        const dx = w.end.x - w.start.x;
        const dy = w.end.y - w.start.y;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 0.25) continue;
        const t = Math.max(
          0.15,
          Math.min(
            0.85,
            ((bal.position.x - w.start.x) * dx + (bal.position.y - w.start.y) * dy) / lenSq
          )
        );
        const px = w.start.x + t * dx;
        const py = w.start.y + t * dy;
        const d = Math.hypot(px - bal.position.x, py - bal.position.y);
        if (d < bestDist) {
          bestDist = d;
          bestWall = w;
          bestT = t;
        }
      }
      if (!bestWall) return s;
      const wallLen = distance2D(bestWall.start, bestWall.end);
      const doorWidth = Math.min(1.8, Math.max(0.9, wallLen * 0.5));
      const newDoor: Opening = {
        id: doorId,
        name: `${bal.name} Sliding Door`,
        wallId: bestWall.id,
        type: 'door',
        offsetM: Math.max(doorWidth / 2 + 0.1, Math.min(wallLen - doorWidth / 2 - 0.1, bestT * wallLen)),
        widthM: doorWidth,
        heightM: 2.15,
        sillHeightM: 0,
        swing: 'left',
      };
      created = true;
      const nextFloors = s.project.floors.map((f, fIdx) =>
        fIdx === idx ? { ...f, openings: [...f.openings, newDoor] } : f
      );
      return {
        undoStack: [...s.undoStack.slice(-29), cloneFloors(s.project.floors)],
        redoStack: [],
        project: { ...s.project, floors: nextFloors, updatedAt: Date.now() },
      };
    });
    return created ? doorId : null;
  },
}));
