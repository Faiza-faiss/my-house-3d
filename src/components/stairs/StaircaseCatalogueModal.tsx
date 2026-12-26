import { useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Check, Heart, Plus, Search, X } from 'lucide-react';
import {
  STAIR_CATEGORIES,
  STAIR_COLORS,
  STAIR_MATERIALS,
  STAIR_RAILING_STYLES,
  STAIR_STEP_DESIGNS,
  STAIRCASE_CATALOGUE,
} from '../../data/staircaseCatalogue';
import type {
  Stair,
  StairCatalogItem,
  StairCategory,
  StairMaterial,
  StairRailingStyle,
  StairStepDesign,
} from '../../types/house';
import { StaircaseModel3D } from './StaircaseModel3D';

interface StaircaseCatalogueModalProps {
  open: boolean;
  onClose: () => void;
  editingStair?: Stair | null;
  onAddStair: (item: StairCatalogItem, custom: {
    material: StairMaterial;
    color: string;
    railingStyle: StairRailingStyle;
    stepDesign: StairStepDesign;
  }) => void;
  onApplyToSelected?: (
    stairId: string,
    item: StairCatalogItem,
    custom: {
      material: StairMaterial;
      color: string;
      railingStyle: StairRailingStyle;
      stepDesign: StairStepDesign;
    }
  ) => void;
}

function StairThumbnailSVG({ item, color }: { item: StairCatalogItem; color: string }) {
  if (item.category === 'spiral') {
    return (
      <svg viewBox="0 0 64 64" width="52" height="52">
        <line x1="32" y1="8" x2="32" y2="56" stroke="#475569" strokeWidth="3" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path
            key={i}
            d={`M32 ${50 - i * 7} L${48 - i * 2} ${46 - i * 7} L${44 - i * 2} ${42 - i * 7} Z`}
            fill={color}
            stroke="#1e293b"
            strokeWidth="1"
          />
        ))}
      </svg>
    );
  }
  if (item.category === 'curved') {
    return (
      <svg viewBox="0 0 64 64" width="52" height="52">
        {[0, 1, 2, 3, 4].map((i) => (
          <rect
            key={i}
            x={12 + i * 6}
            y={46 - i * 8}
            width={28 - i * 2}
            height="6"
            rx="2"
            transform={`rotate(${-12 + i * 6} ${26 + i * 6} ${48 - i * 8})`}
            fill={color}
            stroke="#1e293b"
            strokeWidth="1"
          />
        ))}
      </svg>
    );
  }
  if (item.category === 'l_shape') {
    return (
      <svg viewBox="0 0 64 64" width="52" height="52">
        <rect x="10" y="38" width="18" height="16" fill={color} stroke="#1e293b" strokeWidth="1" />
        <rect x="10" y="22" width="18" height="16" fill={color} stroke="#1e293b" strokeWidth="1" />
        <rect x="28" y="14" width="24" height="14" fill={color} stroke="#1e293b" strokeWidth="1" />
      </svg>
    );
  }
  if (item.category === 'u_shape') {
    return (
      <svg viewBox="0 0 64 64" width="52" height="52">
        <rect x="10" y="14" width="16" height="34" fill={color} stroke="#1e293b" strokeWidth="1" />
        <rect x="10" y="42" width="44" height="12" fill={color} stroke="#1e293b" strokeWidth="1" />
        <rect x="38" y="14" width="16" height="34" fill={color} stroke="#1e293b" strokeWidth="1" />
      </svg>
    );
  }
  if (item.category === 'grand') {
    return (
      <svg viewBox="0 0 64 64" width="52" height="52">
        <rect x="20" y="34" width="24" height="20" fill={color} stroke="#1e293b" strokeWidth="1" />
        <rect x="8" y="14" width="22" height="14" fill={color} stroke="#1e293b" strokeWidth="1" />
        <rect x="34" y="14" width="22" height="14" fill={color} stroke="#1e293b" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" width="52" height="52">
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={10 + i * 7}
          y={46 - i * 8}
          width="18"
          height="6"
          fill={color}
          stroke="#1e293b"
          strokeWidth="1"
        />
      ))}
    </svg>
  );
}

export function StaircaseCatalogueModal({
  open,
  onClose,
  editingStair,
  onAddStair,
  onApplyToSelected,
}: StaircaseCatalogueModalProps) {
  const [category, setCategory] = useState<StairCategory | 'all'>('all');
  const [search, setSearch] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [selectedItem, setSelectedItem] = useState<StairCatalogItem>(STAIRCASE_CATALOGUE[0]);

  const [material, setMaterial] = useState<StairMaterial>(selectedItem.defaultMaterial);
  const [color, setColor] = useState<string>(selectedItem.defaultColor);
  const [railingStyle, setRailingStyle] = useState<StairRailingStyle>(selectedItem.defaultRailing);
  const [stepDesign, setStepDesign] = useState<StairStepDesign>(selectedItem.defaultStepDesign);

  const pickItem = (item: StairCatalogItem) => {
    setSelectedItem(item);
    setMaterial(item.defaultMaterial);
    setColor(item.defaultColor);
    setRailingStyle(item.defaultRailing);
    setStepDesign(item.defaultStepDesign);
  };

  const toggleFav = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return STAIRCASE_CATALOGUE.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (onlyFavorites && !favorites.includes(item.id)) return false;
      if (q && !`${item.name} ${item.category} ${item.defaultMaterial} ${item.defaultRailing}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [category, search, onlyFavorites, favorites]);

  if (!open) return null;

  const previewStair: Stair = {
    id: 'preview-stair',
    position: { x: 0, y: 0 },
    rotationDeg: 0,
    widthM: selectedItem.defaultWidthM,
    lengthM: selectedItem.defaultLengthM,
    type: selectedItem.category,
    styleId: selectedItem.id,
    name: selectedItem.name,
    variant: selectedItem.variant,
    material,
    color,
    railingStyle,
    stepDesign,
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        style={{ width: '980px', maxWidth: '96vw', maxHeight: '92vh' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="label-row">
          <h2 className="card-title">Staircase Styles & Design Library ({STAIRCASE_CATALOGUE.length} Designs)</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {/* Category Tabs + Search + Favorites */}
        <div className="search-row">
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              className="text-input search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search spiral, floating, marble, bifurcated..."
              aria-label="Search staircases"
            />
          </div>
          <button
            type="button"
            className={`btn-secondary icon-text-btn ${onlyFavorites ? 'btn-active-outline' : ''}`}
            style={{ flex: '0 0 auto' }}
            onClick={() => setOnlyFavorites((v) => !v)}
          >
            <Heart size={14} fill={onlyFavorites ? 'currentColor' : 'none'} /> Saved ({favorites.length})
          </button>
        </div>

        <div className="btn-row wrap">
          <button
            type="button"
            className={`chip-btn ${category === 'all' ? 'active' : ''}`}
            onClick={() => setCategory('all')}
          >
            All ({STAIRCASE_CATALOGUE.length})
          </button>
          {STAIR_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`chip-btn ${category === c.id ? 'active' : ''}`}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Main Split: Catalogue Cards + Live 3D Preview & Customization */}
        <div className="stair-modal-split">
          <div className="stair-cards-grid">
            {filtered.map((item) => {
              const isSel = item.id === selectedItem.id;
              const isFav = favorites.includes(item.id);
              return (
                <div
                  key={item.id}
                  className={`stair-card ${isSel ? 'active' : ''}`}
                  onClick={() => pickItem(item)}
                >
                  <div className="stair-card-top">
                    <StairThumbnailSVG item={item} color={item.defaultColor} />
                    <button
                      type="button"
                      className={`fav-btn ${isFav ? 'active' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFav(item.id);
                      }}
                      aria-label="Toggle favorite staircase"
                    >
                      <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <strong className="stair-card-title">{item.name}</strong>
                  <div className="catalogue-meta">
                    <span className="meta-tag">{item.defaultMaterial}</span>
                    <span className="meta-tag">{item.defaultStepDesign}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live 3D Preview + Appearance Options */}
          <div className="stair-preview-pane">
            <div className="stair-3d-canvas-box">
              <Canvas shadows camera={{ position: [3.2, 2.8, 3.6], fov: 45 }}>
                <color attach="background" args={['#e2e8f0']} />
                <ambientLight intensity={0.7} />
                <directionalLight position={[4, 6, 4]} intensity={1.2} castShadow />
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
                  <planeGeometry args={[10, 10]} />
                  <meshStandardMaterial color="#cbd5e1" />
                </mesh>
                <StaircaseModel3D stair={previewStair} baseY={0} floorHeightM={2.8} />
                <OrbitControls enableDamping />
              </Canvas>
            </div>

            <div className="card" style={{ gap: 8 }}>
              <h4 className="card-title">{selectedItem.name}</h4>
              <p className="muted-text">{selectedItem.description}</p>

              <div className="grid-2">
                <div className="field-group">
                  <span className="field-label">Material</span>
                  <select
                    className="unit-select"
                    value={material}
                    onChange={(e) => setMaterial(e.target.value as StairMaterial)}
                  >
                    {STAIR_MATERIALS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <span className="field-label">Railing Style</span>
                  <select
                    className="unit-select"
                    value={railingStyle}
                    onChange={(e) => setRailingStyle(e.target.value as StairRailingStyle)}
                  >
                    {STAIR_RAILING_STYLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Step Design</span>
                <select
                  className="unit-select"
                  value={stepDesign}
                  onChange={(e) => setStepDesign(e.target.value as StairStepDesign)}
                >
                  {STAIR_STEP_DESIGNS.map((sd) => (
                    <option key={sd} value={sd}>
                      {sd}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <span className="field-label">Color</span>
                <div className="swatch-picker" style={{ alignItems: 'center' }}>
                  {STAIR_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      className={`swatch-btn ${color === c.hex ? 'active' : ''}`}
                      style={{ background: c.hex }}
                      title={c.name}
                      onClick={() => setColor(c.hex)}
                    />
                  ))}
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    title="Custom color picker"
                    aria-label="Custom staircase color"
                  />
                </div>
              </div>

              <div className="btn-row">
                {editingStair && onApplyToSelected && (
                  <button
                    type="button"
                    className="btn-secondary icon-text-btn"
                    onClick={() => {
                      onApplyToSelected(editingStair.id, selectedItem, {
                        material,
                        color,
                        railingStyle,
                        stepDesign,
                      });
                      onClose();
                    }}
                  >
                    <Check size={15} /> Apply to Selected
                  </button>
                )}
                <button
                  type="button"
                  className="btn-primary icon-text-btn"
                  style={{ flex: 1 }}
                  onClick={() => {
                    onAddStair(selectedItem, {
                      material,
                      color,
                      railingStyle,
                      stepDesign,
                    });
                    onClose();
                  }}
                >
                  <Plus size={15} /> Add to House
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
