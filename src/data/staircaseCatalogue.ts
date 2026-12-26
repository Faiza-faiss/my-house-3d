import type {
  StairCatalogItem,
  StairCategory,
  StairMaterial,
  StairRailingStyle,
  StairStepDesign,
} from '../types/house';

export const STAIR_CATEGORIES: Array<{ id: StairCategory; label: string }> = [
  { id: 'straight', label: 'Straight' },
  { id: 'l_shape', label: 'L-Shaped' },
  { id: 'u_shape', label: 'U-Shaped' },
  { id: 'spiral', label: 'Spiral' },
  { id: 'curved', label: 'Curved' },
  { id: 'floating', label: 'Floating & Modern' },
  { id: 'grand', label: 'Grand & Luxury' },
  { id: 'exterior', label: 'Exterior' },
];

export const STAIR_MATERIALS: StairMaterial[] = [
  'Wood',
  'Marble',
  'Granite',
  'Concrete',
  'Glass',
  'Stainless steel',
  'Black metal',
  'Ceramic tiles',
];

export const STAIR_COLORS: Array<{ name: string; hex: string }> = [
  { name: 'Natural wood', hex: '#92400e' },
  { name: 'White', hex: '#f8fafc' },
  { name: 'Black', hex: '#1e293b' },
  { name: 'Grey', hex: '#94a3b8' },
  { name: 'Beige', hex: '#e7dcc8' },
  { name: 'Brown', hex: '#5c3a21' },
  { name: 'Gold', hex: '#d4af37' },
];

export const STAIR_RAILING_STYLES: StairRailingStyle[] = [
  'Glass railing',
  'Wooden railing',
  'Stainless steel railing',
  'Black metal railing',
  'Vertical balusters',
  'Horizontal railing',
  'Minimalist railing',
  'No railing',
];

export const STAIR_STEP_DESIGNS: StairStepDesign[] = [
  'Open riser',
  'Closed riser',
  'Floating steps',
  'Thick slab steps',
  'Thin minimalist steps',
  'Rounded edges',
  'Square edges',
];

function s(
  id: string,
  category: StairCategory,
  name: string,
  variant: string,
  material: StairMaterial,
  color: string,
  railing: StairRailingStyle,
  stepDesign: StairStepDesign,
  w = 1.1,
  l = 2.6,
  description = ''
): StairCatalogItem {
  return {
    id,
    name,
    category,
    variant,
    defaultMaterial: material,
    defaultColor: color,
    defaultRailing: railing,
    defaultStepDesign: stepDesign,
    defaultWidthM: w,
    defaultLengthM: l,
    description: description || `${name} with ${material.toLowerCase()} treads and ${railing.toLowerCase()}.`,
  };
}

export const STAIRCASE_CATALOGUE: StairCatalogItem[] = [
  // 1. STRAIGHT STAIRCASES
  s('st_simple', 'straight', 'Simple straight staircase', 'simple', 'Wood', '#92400e', 'Wooden railing', 'Closed riser'),
  s('st_modern', 'straight', 'Modern straight staircase', 'mono', 'Wood', '#5c3a21', 'Minimalist railing', 'Open riser'),
  s('st_floating', 'straight', 'Floating straight staircase', 'floating', 'Wood', '#92400e', 'Glass railing', 'Floating steps'),
  s('st_open_riser', 'straight', 'Open-riser staircase', 'twin', 'Wood', '#92400e', 'Vertical balusters', 'Open riser'),
  s('st_closed_riser', 'straight', 'Closed-riser staircase', 'closed', 'Wood', '#78350f', 'Wooden railing', 'Closed riser'),
  s('st_wooden', 'straight', 'Wooden straight staircase', 'wooden', 'Wood', '#92400e', 'Wooden railing', 'Rounded edges'),
  s('st_marble', 'straight', 'Marble straight staircase', 'marble', 'Marble', '#f8fafc', 'Glass railing', 'Closed riser'),
  s('st_glass', 'straight', 'Glass-railed straight staircase', 'glass_rail', 'Wood', '#e7dcc8', 'Glass railing', 'Thick slab steps'),
  s('st_metal', 'straight', 'Metal staircase', 'industrial', 'Black metal', '#1e293b', 'Black metal railing', 'Thin minimalist steps'),

  // 2. L-SHAPED STAIRCASES
  s('l_standard', 'l_shape', 'Standard L-shaped staircase', 'standard', 'Wood', '#92400e', 'Wooden railing', 'Closed riser', 1.8, 2.4),
  s('l_landing', 'l_shape', 'L-shaped staircase with landing', 'landing', 'Wood', '#5c3a21', 'Vertical balusters', 'Closed riser', 2.0, 2.6),
  s('l_wooden', 'l_shape', 'L-shaped wooden staircase', 'wooden', 'Wood', '#92400e', 'Wooden railing', 'Rounded edges', 1.9, 2.5),
  s('l_modern', 'l_shape', 'Modern L-shaped staircase', 'mono', 'Concrete', '#94a3b8', 'Horizontal railing', 'Open riser', 1.9, 2.5),
  s('l_floating', 'l_shape', 'Floating L-shaped staircase', 'floating', 'Wood', '#92400e', 'Minimalist railing', 'Floating steps', 1.9, 2.5),
  s('l_glass', 'l_shape', 'L-shaped staircase with glass railing', 'glass_rail', 'Marble', '#f8fafc', 'Glass railing', 'Thick slab steps', 2.0, 2.6),

  // 3. U-SHAPED STAIRCASES
  s('u_standard', 'u_shape', 'Standard U-shaped staircase', 'standard', 'Wood', '#92400e', 'Wooden railing', 'Closed riser', 2.2, 2.4),
  s('u_landing', 'u_shape', 'U-shaped staircase with landing', 'landing', 'Marble', '#e7dcc8', 'Vertical balusters', 'Closed riser', 2.3, 2.5),
  s('u_double_flight', 'u_shape', 'Double-flight staircase', 'double_flight', 'Concrete', '#94a3b8', 'Stainless steel railing', 'Closed riser', 2.3, 2.5),
  s('u_modern', 'u_shape', 'U-shaped modern staircase', 'mono', 'Wood', '#5c3a21', 'Horizontal railing', 'Open riser', 2.2, 2.4),
  s('u_central_open', 'u_shape', 'U-shaped staircase with central opening', 'central_open', 'Wood', '#92400e', 'Glass railing', 'Thick slab steps', 2.5, 2.5),

  // 4. SPIRAL STAIRCASES
  s('sp_classic', 'spiral', 'Classic spiral staircase', 'classic', 'Black metal', '#1e293b', 'Vertical balusters', 'Open riser', 1.6, 1.6),
  s('sp_modern', 'spiral', 'Modern spiral staircase', 'modern', 'Stainless steel', '#94a3b8', 'Minimalist railing', 'Thin minimalist steps', 1.6, 1.6),
  s('sp_wooden', 'spiral', 'Wooden spiral staircase', 'wooden', 'Wood', '#92400e', 'Wooden railing', 'Rounded edges', 1.7, 1.7),
  s('sp_metal', 'spiral', 'Metal spiral staircase', 'metal', 'Black metal', '#1e293b', 'Black metal railing', 'Square edges', 1.5, 1.5),
  s('sp_glass', 'spiral', 'Glass spiral staircase', 'glass', 'Glass', '#e2e8f0', 'Glass railing', 'Thin minimalist steps', 1.7, 1.7),
  s('sp_compact', 'spiral', 'Compact spiral staircase', 'compact', 'Black metal', '#334155', 'Minimalist railing', 'Open riser', 1.25, 1.25),
  s('sp_luxury', 'spiral', 'Luxury spiral staircase', 'luxury', 'Marble', '#f8fafc', 'Glass railing', 'Thick slab steps', 2.0, 2.0),

  // 5. CURVED STAIRCASES
  s('cv_curved', 'curved', 'Curved staircase', 'curved', 'Wood', '#92400e', 'Wooden railing', 'Closed riser', 2.2, 2.8),
  s('cv_semicircular', 'curved', 'Semi-circular staircase', 'semi', 'Marble', '#f8fafc', 'Vertical balusters', 'Closed riser', 2.4, 2.8),
  s('cv_sweeping', 'curved', 'Sweeping staircase', 'sweeping', 'Wood', '#5c3a21', 'Glass railing', 'Open riser', 2.4, 3.0),
  s('cv_marble', 'curved', 'Elegant curved marble staircase', 'marble', 'Marble', '#f8fafc', 'Stainless steel railing', 'Rounded edges', 2.5, 3.0),
  s('cv_grand', 'curved', 'Luxury grand curved staircase', 'grand', 'Marble', '#e7dcc8', 'Glass railing', 'Thick slab steps', 2.8, 3.2),

  // 6. FLOATING AND MODERN STAIRCASES
  s('fl_cantilever', 'floating', 'Cantilever staircase', 'cantilever', 'Wood', '#92400e', 'No railing', 'Floating steps', 1.1, 2.6),
  s('fl_wood', 'floating', 'Floating wooden staircase', 'cantilever', 'Wood', '#5c3a21', 'Glass railing', 'Floating steps', 1.15, 2.6),
  s('fl_concrete', 'floating', 'Floating concrete staircase', 'cantilever', 'Concrete', '#94a3b8', 'Minimalist railing', 'Thick slab steps', 1.15, 2.6),
  s('fl_minimalist', 'floating', 'Minimalist staircase', 'minimalist', 'Wood', '#e7dcc8', 'Minimalist railing', 'Thin minimalist steps', 1.05, 2.6),
  s('fl_zigzag', 'floating', 'Zigzag staircase', 'zigzag', 'Black metal', '#1e293b', 'Glass railing', 'Square edges', 1.15, 2.7),
  s('fl_mono', 'floating', 'Mono-stringer staircase', 'mono', 'Wood', '#92400e', 'Horizontal railing', 'Thick slab steps', 1.15, 2.7),
  s('fl_double', 'floating', 'Double-stringer staircase', 'twin', 'Wood', '#5c3a21', 'Black metal railing', 'Open riser', 1.2, 2.7),
  s('fl_industrial', 'floating', 'Industrial staircase', 'industrial', 'Black metal', '#1e293b', 'Black metal railing', 'Thin minimalist steps', 1.1, 2.6),

  // 7. GRAND AND LUXURY STAIRCASES
  s('gr_entrance', 'grand', 'Grand entrance staircase', 'flared', 'Marble', '#f8fafc', 'Vertical balusters', 'Rounded edges', 2.4, 3.0),
  s('gr_double_sided', 'grand', 'Double-sided staircase', 'bifurcated', 'Marble', '#e7dcc8', 'Glass railing', 'Closed riser', 3.0, 3.0),
  s('gr_twin', 'grand', 'Symmetrical twin staircase', 'bifurcated', 'Marble', '#f8fafc', 'Stainless steel railing', 'Closed riser', 3.2, 3.0),
  s('gr_split', 'grand', 'Split staircase', 'bifurcated', 'Wood', '#5c3a21', 'Wooden railing', 'Closed riser', 2.8, 3.0),
  s('gr_bifurcated', 'grand', 'Bifurcated staircase', 'bifurcated', 'Marble', '#f8fafc', 'Black metal railing', 'Rounded edges', 3.0, 3.2),
  s('gr_royal', 'grand', 'Royal staircase', 'royal', 'Marble', '#d4af37', 'Vertical balusters', 'Thick slab steps', 3.2, 3.2),
  s('gr_mansion', 'grand', 'Mansion-style staircase', 'mansion', 'Marble', '#f8fafc', 'Glass railing', 'Rounded edges', 3.4, 3.2),

  // 8. EXTERIOR STAIRCASES
  s('ex_concrete', 'exterior', 'Outdoor concrete staircase', 'concrete', 'Concrete', '#94a3b8', 'Black metal railing', 'Closed riser', 1.2, 2.6),
  s('ex_garden', 'exterior', 'Garden staircase', 'garden', 'Granite', '#64748b', 'No railing', 'Thick slab steps', 1.3, 2.8),
  s('ex_stone', 'exterior', 'Stone staircase', 'stone', 'Granite', '#78716c', 'No railing', 'Thick slab steps', 1.3, 2.7),
  s('ex_metal', 'exterior', 'Metal outdoor staircase', 'industrial', 'Black metal', '#1e293b', 'Black metal railing', 'Open riser', 1.1, 2.6),
  s('ex_modern', 'exterior', 'Modern exterior staircase', 'mono', 'Concrete', '#cbd5e1', 'Stainless steel railing', 'Open riser', 1.2, 2.7),
];
