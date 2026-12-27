export type LengthUnit = 'ft_in' | 'ft_dec' | 'in' | 'm' | 'cm' | 'mm';
export type AreaUnit = 'sqft' | 'sqm' | 'sqyd' | 'cent' | 'guntha' | 'acre';
export type CardinalSide = 'N' | 'S' | 'E' | 'W';
export type ThemeMode = 'light' | 'dark';
export type AppStep = 'plot' | 'rooms' | 'view3d' | 'furnish' | 'interior' | 'export';

export interface Point2D {
  /** East-West coordinate in meters (+X = East) */
  x: number;
  /** North-South coordinate in meters (+Y = South in 2D plan, maps to +Z in 3D) */
  y: number;
}

export interface Setbacks {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface CompoundWallConfig {
  enabled: boolean;
  heightM: number;
  thicknessM: number;
  gateWidthM: number;
  gateOffsetM: number;
}

export interface PlotConfig {
  mode: 'rect' | 'polygon';
  widthM: number;
  lengthM: number;
  vertices: Point2D[];
  roadSide: CardinalSide;
  northAngleDeg: number;
  setbacksM: Setbacks;
  compoundWall: CompoundWallConfig;
  defaultFloorsCount: number;
  defaultFloorHeightM: number;
  outerWallThicknessM: number;
  innerWallThicknessM: number;
}

export interface Wall {
  id: string;
  name?: string;
  start: Point2D;
  end: Point2D;
  thicknessM: number;
  isOuter: boolean;
  paintColor: string;
  materialId: string;
  hidden?: boolean;
  locked?: boolean;
}

export interface Room {
  id: string;
  name: string;
  vertices: Point2D[];
  floorColor: string;
  floorMaterialId: string;
  ceilingColor: string;
  hidden?: boolean;
  locked?: boolean;
}

export type DoorCategory = 'interior' | 'exterior' | 'outer_gate';
export type DoorGateMaterial = 'wood' | 'steel' | 'iron' | 'aluminium' | 'glass' | 'composite';

export interface DoorGateConfig {
  category: DoorCategory;
  designId: string;
  style:
    | 'standard'
    | 'sliding'
    | 'folding'
    | 'panel'
    | 'security'
    | 'single_panel'
    | 'double_panel'
    | 'horizontal_slat'
    | 'vertical_bar'
    | 'decorative_iron'
    | 'wooden'
    | 'minimalist'
    | 'luxury'
    | 'custom';
  material: DoorGateMaterial;
  color: string;
  finish: 'matte' | 'glossy' | 'textured' | 'metallic';
  thicknessM: number;
  panelCount: 1 | 2;
  panelWidthM: number;
  frameThicknessM: number;
  groundClearanceM: number;
  hasGlassPanel?: boolean;
  barCount?: number;
  handleStyle?: 'lever' | 'knob' | 'pull_bar' | 'smart_lock';
  openPercent?: number;
}

export interface Opening {
  id: string;
  name?: string;
  wallId: string;
  type: 'door' | 'window' | 'opening';
  offsetM: number;
  widthM: number;
  heightM: number;
  sillHeightM: number;
  swing: 'left' | 'right' | 'none';
  styleVariant?: string;
  doorConfig?: DoorGateConfig;
  hidden?: boolean;
  locked?: boolean;
}

export type StairCategory =
  | 'straight'
  | 'l_shape'
  | 'u_shape'
  | 'spiral'
  | 'curved'
  | 'floating'
  | 'grand'
  | 'exterior';

export type StairMaterial =
  | 'Wood'
  | 'Marble'
  | 'Granite'
  | 'Concrete'
  | 'Glass'
  | 'Stainless steel'
  | 'Black metal'
  | 'Ceramic tiles';

export type StairRailingStyle =
  | 'Glass railing'
  | 'Wooden railing'
  | 'Stainless steel railing'
  | 'Black metal railing'
  | 'Vertical balusters'
  | 'Horizontal railing'
  | 'Minimalist railing'
  | 'No railing';

export type StairStepDesign =
  | 'Open riser'
  | 'Closed riser'
  | 'Floating steps'
  | 'Thick slab steps'
  | 'Thin minimalist steps'
  | 'Rounded edges'
  | 'Square edges';

export interface StairCatalogItem {
  id: string;
  name: string;
  category: StairCategory;
  defaultMaterial: StairMaterial;
  defaultColor: string;
  defaultRailing: StairRailingStyle;
  defaultStepDesign: StairStepDesign;
  defaultWidthM: number;
  defaultLengthM: number;
  variant: string;
  description: string;
}

export interface Stair {
  id: string;
  position: Point2D;
  rotationDeg: number;
  widthM: number;
  lengthM: number;
  type: 'straight' | 'l_shape' | 'u_shape' | 'spiral' | 'curved' | 'floating' | 'grand' | 'exterior';
  styleId?: string;
  name?: string;
  material?: StairMaterial;
  color?: string;
  railingStyle?: StairRailingStyle;
  stepDesign?: StairStepDesign;
  variant?: string;
  hidden?: boolean;
  locked?: boolean;
}

export type FurnitureCategory =
  | 'living'
  | 'bedroom'
  | 'master_bedroom'
  | 'childrens_bedroom'
  | 'guest_bedroom'
  | 'dining'
  | 'kitchen'
  | 'study'
  | 'pooja'
  | 'bathroom'
  | 'balcony'
  | 'foyer'
  | 'laundry'
  | 'storage'
  | 'entertainment'
  | 'outdoor'
  | 'accessories';

export type FurnitureStyle =
  | 'Modern'
  | 'Contemporary'
  | 'Minimalist'
  | 'Luxury'
  | 'Traditional Indian'
  | 'Scandinavian'
  | 'Industrial'
  | 'Rustic'
  | 'Mid-century modern'
  | 'Classic'
  | 'Vintage'
  | 'Bohemian'
  | 'Japandi'
  | 'Art Deco'
  | 'Farmhouse';

export type FurnitureMaterialFinish =
  | 'wood'
  | 'matte'
  | 'glossy'
  | 'fabric'
  | 'leather'
  | 'metal'
  | 'glass'
  | 'marble';

export interface FurnitureCatalogItem {
  id: string;
  name: string;
  category: FurnitureCategory;
  subcategory: string;
  archetype: string;
  indoor: boolean;
  outdoor: boolean;
  styles: FurnitureStyle[];
  defaultSizeM: { width: number; depth: number; height: number };
  defaultFinish: FurnitureMaterialFinish;
  defaultColor: string;
  secondaryColor?: string;
  availableColors: string[];
  defaultElevationM?: number;
  wallMounted?: boolean;
  popular?: boolean;
  recommended?: boolean;
  estimatedPrice?: number;
  tags: string[];
}

export interface FurnitureItem {
  id: string;
  catalogId: string;
  category: FurnitureCategory;
  name: string;
  position: { x: number; y: number; z: number };
  rotationDeg: number;
  sizeM: { width: number; depth: number; height: number };
  color: string;
  archetype?: string;
  style?: FurnitureStyle;
  finish?: FurnitureMaterialFinish;
  secondaryColor?: string;
  roughness?: number;
  metalness?: number;
  elevationM?: number;
  locked?: boolean;
  hidden?: boolean;
  groupId?: string;
  customProps?: Record<string, string | number | boolean>;
}

export interface RoofConfig {
  type: 'flat_terrace' | 'sloped';
  parapetHeightM: number;
  overhangM: number;
}

export type BalconyShape =
  | 'rect'
  | 'square'
  | 'l_shape'
  | 'curved'
  | 'semi_circular'
  | 'custom';

export type BalconyRailingStyle =
  | 'modern_glass'
  | 'frameless_glass'
  | 'stainless_steel'
  | 'horizontal_bars'
  | 'vertical_bars'
  | 'wooden'
  | 'concrete_parapet'
  | 'decorative_iron'
  | 'minimalist'
  | 'custom';

export type BalconyFloorMaterial =
  | 'ceramic_tiles'
  | 'marble'
  | 'granite'
  | 'wooden_decking'
  | 'concrete'
  | 'outdoor_stone'
  | 'custom';

export interface BalconyRailingConfig {
  style: BalconyRailingStyle;
  heightM: number;
  thicknessM: number;
  material: string;
  color: string;
  glassOpacity: number;
  barSpacingM: number;
  barCount: number;
  handrailStyle: 'round' | 'square' | 'flat';
  postStyle: 'square' | 'round' | 'minimal';
  edges: {
    front: boolean;
    left: boolean;
    right: boolean;
    back: boolean;
  };
}

export interface Balcony {
  id: string;
  name: string;
  shape: BalconyShape;
  position: Point2D;
  rotationDeg: number;
  widthM: number;
  depthM: number;
  floorThicknessM: number;
  wallOffsetM: number;
  vertices?: Point2D[];
  railing: BalconyRailingConfig;
  floor: {
    material: BalconyFloorMaterial;
    color: string;
    finish: 'matte' | 'glossy' | 'textured';
  };
  hasPergola?: boolean;
  hasPrivacyScreen?: boolean;
  privacySide?: 'left' | 'right';
  hidden?: boolean;
  locked?: boolean;
}

export interface FloorPlan {
  id: string;
  index: number;
  name: string;
  heightM: number;
  walls: Wall[];
  rooms: Room[];
  openings: Opening[];
  stairs: Stair[];
  furniture: FurnitureItem[];
  balconies?: Balcony[];
  roof: RoofConfig;
}

export interface HouseProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  units: {
    length: LengthUnit;
    area: AreaUnit;
  };
  plot: PlotConfig;
  floors: FloorPlan[];
  activeFloorIndex: number;
}
