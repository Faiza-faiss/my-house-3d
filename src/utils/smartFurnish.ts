import { FURNITURE_CATALOGUE } from '../data/furnitureCatalogue';
import type {
  FloorPlan,
  FurnitureCatalogItem,
  FurnitureItem,
  FurnitureStyle,
  Room,
} from '../types/house';
import { checkFurnitureWarnings } from './furnitureCollision';
import { getBoundingBox } from './geometry';

export type SmartRoomType =
  | 'living'
  | 'master_bedroom'
  | 'guest_bedroom'
  | 'childrens_bedroom'
  | 'dining'
  | 'kitchen'
  | 'study'
  | 'bathroom'
  | 'balcony'
  | 'entertainment';

export type FurnishTier = 'Basic' | 'Standard' | 'Premium' | 'Luxury';

const TIER_COUNTS: Record<FurnishTier, number> = {
  Basic: 2,
  Standard: 4,
  Premium: 5,
  Luxury: 6,
};

function findCatalog(id: string): FurnitureCatalogItem | undefined {
  return FURNITURE_CATALOGUE.find((c) => c.id === id) ?? FURNITURE_CATALOGUE.find((c) => c.id.includes(id));
}

export function generateSmartRoomFurniture(
  room: Room,
  floor: FloorPlan,
  roomType: SmartRoomType,
  tier: FurnishTier,
  style: FurnitureStyle,
  makeId: () => string
): FurnitureItem[] {
  const box = getBoundingBox(room.vertices);
  const cx = box.minX + box.width / 2;
  const cz = box.minY + box.height / 2;

  const blueprints: Record<SmartRoomType, Array<{ id: string; rx: number; rz: number; rot: number }>> = {
    living: [
      { id: 'living_3_seater_sofa', rx: -0.1, rz: -0.05, rot: 0 },
      { id: 'living_coffee_table', rx: -0.1, rz: 0.2, rot: 0 },
      { id: 'living_tv_unit', rx: 0.25, rz: 0.3, rot: 180 },
      { id: 'living_accent_chair', rx: -0.32, rz: 0.1, rot: 90 },
      { id: 'living_bookshelf', rx: 0.36, rz: -0.25, rot: -90 },
      { id: 'accessories_plant_stand', rx: -0.38, rz: -0.32, rot: 0 },
    ],
    master_bedroom: [
      { id: 'master_bedroom_king_size_bed', rx: 0, rz: -0.2, rot: 0 },
      { id: 'master_bedroom_bedside_table', rx: -0.32, rz: -0.32, rot: 0 },
      { id: 'master_bedroom_sliding_door_wardrobe', rx: 0.34, rz: 0.25, rot: 180 },
      { id: 'master_bedroom_bedside_table', rx: 0.32, rz: -0.32, rot: 0 },
      { id: 'master_bedroom_dressing_table', rx: -0.34, rz: 0.28, rot: 180 },
      { id: 'master_bedroom_bedroom_bench', rx: 0, rz: 0.22, rot: 0 },
    ],
    guest_bedroom: [
      { id: 'guest_bedroom_queen_size_bed', rx: 0, rz: -0.2, rot: 0 },
      { id: 'guest_bedroom_bedside_tables', rx: -0.32, rz: -0.32, rot: 0 },
      { id: 'guest_bedroom_guest_wardrobe', rx: 0.34, rz: 0.25, rot: 180 },
      { id: 'guest_bedroom_study_table', rx: -0.3, rz: 0.28, rot: 180 },
      { id: 'guest_bedroom_study_chair', rx: -0.3, rz: 0.15, rot: 0 },
      { id: 'guest_bedroom_full_length_mirror', rx: 0.36, rz: -0.25, rot: -90 },
    ],
    childrens_bedroom: [
      { id: 'childrens_bedroom_single_bed', rx: -0.25, rz: -0.2, rot: 0 },
      { id: 'childrens_bedroom_study_desk', rx: 0.25, rz: -0.25, rot: 0 },
      { id: 'childrens_bedroom_study_chair', rx: 0.25, rz: -0.05, rot: 180 },
      { id: 'childrens_bedroom_kids_wardrobe', rx: -0.28, rz: 0.3, rot: 180 },
      { id: 'childrens_bedroom_bookshelf', rx: 0.3, rz: 0.3, rot: 180 },
      { id: 'childrens_bedroom_bean_bag', rx: 0.05, rz: 0.2, rot: 0 },
    ],
    dining: [
      { id: 'dining_6_seater_dining_table', rx: 0, rz: 0, rot: 0 },
      { id: 'dining_crockery_cabinet', rx: 0, rz: -0.36, rot: 0 },
      { id: 'dining_sideboard', rx: 0.35, rz: 0, rot: -90 },
      { id: 'dining_serving_trolley', rx: -0.35, rz: 0.25, rot: 0 },
      { id: 'dining_wine_cabinet', rx: -0.35, rz: -0.3, rot: 90 },
      { id: 'accessories_plant_stand', rx: 0.36, rz: -0.34, rot: 0 },
    ],
    kitchen: [
      { id: 'kitchen_modular_kitchen_base_cabinet', rx: 0, rz: -0.35, rot: 0 },
      { id: 'kitchen_refrigerator_enclosure', rx: -0.35, rz: -0.3, rot: 0 },
      { id: 'kitchen_kitchen_island', rx: 0, rz: 0.1, rot: 0 },
      { id: 'kitchen_tall_pantry_cabinet', rx: 0.35, rz: -0.3, rot: 0 },
      { id: 'kitchen_breakfast_bar_stool', rx: -0.15, rz: 0.3, rot: 180 },
      { id: 'kitchen_breakfast_bar_stool', rx: 0.15, rz: 0.3, rot: 180 },
    ],
    study: [
      { id: 'study_computer_desk', rx: 0, rz: -0.25, rot: 0 },
      { id: 'study_ergonomic_office_chair', rx: 0, rz: 0.02, rot: 180 },
      { id: 'study_bookshelf', rx: 0.34, rz: 0, rot: -90 },
      { id: 'study_filing_cabinet', rx: -0.34, rz: -0.25, rot: 90 },
      { id: 'study_visitor_chair', rx: -0.25, rz: 0.25, rot: 0 },
      { id: 'accessories_plant_stand', rx: 0.35, rz: 0.32, rot: 0 },
    ],
    bathroom: [
      { id: 'bathroom_bathroom_vanity_cabinet', rx: 0, rz: -0.3, rot: 0 },
      { id: 'bathroom_linen_cabinet', rx: 0.32, rz: 0.2, rot: -90 },
      { id: 'bathroom_laundry_hamper', rx: -0.32, rz: 0.25, rot: 0 },
      { id: 'bathroom_bathroom_stool', rx: 0, rz: 0.2, rot: 0 },
      { id: 'bathroom_tall_storage_unit', rx: -0.32, rz: -0.25, rot: 90 },
      { id: 'bathroom_corner_storage_rack', rx: 0.32, rz: -0.3, rot: 0 },
    ],
    balcony: [
      { id: 'balcony_bistro_table', rx: 0, rz: 0, rot: 0 },
      { id: 'balcony_balcony_chair', rx: -0.28, rz: 0, rot: 90 },
      { id: 'balcony_balcony_chair', rx: 0.28, rz: 0, rot: -90 },
      { id: 'balcony_plant_stand', rx: -0.35, rz: -0.3, rot: 0 },
      { id: 'balcony_hanging_egg_chair', rx: 0.32, rz: 0.28, rot: 0 },
      { id: 'balcony_outdoor_bench', rx: 0, rz: 0.32, rot: 180 },
    ],
    entertainment: [
      { id: 'entertainment_entertainment_console', rx: 0, rz: -0.34, rot: 0 },
      { id: 'entertainment_gaming_sofa', rx: 0, rz: 0.2, rot: 180 },
      { id: 'entertainment_pool_table', rx: 0, rz: 0, rot: 0 },
      { id: 'entertainment_gaming_desk', rx: -0.34, rz: 0, rot: 90 },
      { id: 'entertainment_gaming_chair', rx: -0.2, rz: 0, rot: -90 },
      { id: 'entertainment_mini_bar_cabinet', rx: 0.34, rz: 0.25, rot: -90 },
    ],
  };

  const count = TIER_COUNTS[tier];
  const candidates = blueprints[roomType].slice(0, count);
  const placed: FurnitureItem[] = [];
  const tempFloor: FloorPlan = { ...floor, furniture: [...floor.furniture] };

  for (const cand of candidates) {
    const cat = findCatalog(cand.id);
    if (!cat) continue;
    // Skip if item is larger than room itself
    if (cat.defaultSizeM.width > box.width - 0.3 || cat.defaultSizeM.depth > box.height - 0.3) {
      continue;
    }

    const px = Math.max(
      box.minX + cat.defaultSizeM.width / 2 + 0.2,
      Math.min(box.maxX - cat.defaultSizeM.width / 2 - 0.2, cx + cand.rx * box.width)
    );
    const pz = Math.max(
      box.minY + cat.defaultSizeM.depth / 2 + 0.2,
      Math.min(box.maxY - cat.defaultSizeM.depth / 2 - 0.2, cz + cand.rz * box.height)
    );

    const item: FurnitureItem = {
      id: makeId(),
      catalogId: cat.id,
      category: cat.category,
      name: cat.name,
      position: { x: px, y: 0, z: pz },
      rotationDeg: cand.rot,
      sizeM: { ...cat.defaultSizeM },
      color: cat.defaultColor,
      secondaryColor: cat.secondaryColor,
      archetype: cat.archetype,
      style,
      finish: cat.defaultFinish,
    };

    const warn = checkFurnitureWarnings(item, tempFloor);
    if (!warn.blocksDoor && !warn.overlapsWall && !warn.overlapsFurniture) {
      placed.push(item);
      tempFloor.furniture.push(item);
    }
  }

  return placed;
}
