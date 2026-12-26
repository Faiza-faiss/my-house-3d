import { useMemo, useState } from 'react';
import {
  Filter,
  Heart,
  Layers,
  Plus,
  Search,
  Sparkles,
  Star,
  Clock,
  Armchair,
} from 'lucide-react';
import {
  FURNITURE_CATALOGUE,
  FURNITURE_CATEGORIES,
  FURNITURE_FINISHES,
  FURNITURE_STYLES,
} from '../../data/furnitureCatalogue';
import { useHouseStore } from '../../store/useHouseStore';
import type {
  FurnitureCatalogItem,
  FurnitureCategory,
  FurnitureMaterialFinish,
  FurnitureStyle,
} from '../../types/house';
import { formatLength } from '../../utils/units';

type QuickCollection = 'all' | 'favorites' | 'recent' | 'popular' | 'recommended';
type SizeFilter = 'all' | 'compact' | 'medium' | 'large';
type EnvironmentFilter = 'all' | 'indoor' | 'outdoor';

export function FurnitureCatalogue() {
  const {
    project,
    favoriteCatalogIds,
    recentCatalogIds,
    toggleFavorite,
    addFurniture,
    setActiveFloor,
  } = useHouseStore();

  const [search, setSearch] = useState('');
  const [collection, setCollection] = useState<QuickCollection>('all');
  const [category, setCategory] = useState<FurnitureCategory | 'all'>('all');
  const [subcategory, setSubcategory] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [styleFilter, setStyleFilter] = useState<FurnitureStyle | 'all'>('all');
  const [finishFilter, setFinishFilter] = useState<FurnitureMaterialFinish | 'all'>('all');
  const [envFilter, setEnvFilter] = useState<EnvironmentFilter>('all');
  const [sizeFilter, setSizeFilter] = useState<SizeFilter>('all');

  const subcategories = useMemo(() => {
    const items =
      category === 'all'
        ? FURNITURE_CATALOGUE
        : FURNITURE_CATALOGUE.filter((i) => i.category === category);
    return Array.from(new Set(items.map((i) => i.subcategory)));
  }, [category]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FURNITURE_CATALOGUE.filter((item) => {
      if (collection === 'favorites' && !favoriteCatalogIds.includes(item.id)) return false;
      if (collection === 'recent' && !recentCatalogIds.includes(item.id)) return false;
      if (collection === 'popular' && !item.popular) return false;
      if (collection === 'recommended' && !item.recommended) return false;

      if (category !== 'all' && item.category !== category) return false;
      if (subcategory !== 'all' && item.subcategory !== subcategory) return false;
      if (styleFilter !== 'all' && !item.styles.includes(styleFilter)) return false;
      if (finishFilter !== 'all' && item.defaultFinish !== finishFilter) return false;
      if (envFilter === 'indoor' && !item.indoor) return false;
      if (envFilter === 'outdoor' && !item.outdoor) return false;

      if (sizeFilter !== 'all') {
        const footprint = item.defaultSizeM.width * item.defaultSizeM.depth;
        if (sizeFilter === 'compact' && footprint > 0.6) return false;
        if (sizeFilter === 'medium' && (footprint <= 0.6 || footprint > 1.8)) return false;
        if (sizeFilter === 'large' && footprint <= 1.8) return false;
      }

      if (q) {
        const hay = `${item.name} ${item.subcategory} ${item.category} ${item.defaultFinish} ${item.styles.join(' ')} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    search,
    collection,
    category,
    subcategory,
    styleFilter,
    finishFilter,
    envFilter,
    sizeFilter,
    favoriteCatalogIds,
    recentCatalogIds,
  ]);

  const handlePlace = (item: FurnitureCatalogItem) => {
    addFurniture(item, undefined, styleFilter !== 'all' ? styleFilter : undefined);
  };

  const { units, floors, activeFloorIndex } = project;
  const activeFloor = floors[activeFloorIndex] ?? floors[0];

  return (
    <div className="panel-scroll">
      {/* Active Floor Selector */}
      <section className="card">
        <div className="label-row">
          <h3 className="card-title">
            <Layers size={16} /> Furnishing: {activeFloor.name}
          </h3>
          <span className="badge">{activeFloor.furniture.length} items</span>
        </div>
        <div className="btn-row wrap">
          {floors.map((f, idx) => (
            <button
              key={f.id}
              type="button"
              className={`chip-btn ${idx === activeFloorIndex ? 'active' : ''}`}
              onClick={() => setActiveFloor(idx)}
            >
              {f.name}
            </button>
          ))}
        </div>
      </section>

      {/* Search & Filters */}
      <section className="card">
        <div className="search-row">
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              className="text-input search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search 200+ furniture items..."
              aria-label="Search furniture"
            />
          </div>
          <button
            type="button"
            className={`icon-btn ${showFilters ? 'active' : ''}`}
            onClick={() => setShowFilters((v) => !v)}
            title="Toggle filters"
            aria-label="Toggle filters"
          >
            <Filter size={16} />
          </button>
        </div>

        {/* Quick Collections */}
        <div className="btn-row wrap">
          {(
            [
              { id: 'all', label: 'All', icon: null },
              { id: 'popular', label: 'Popular', icon: <Star size={12} /> },
              { id: 'recommended', label: 'For You', icon: <Sparkles size={12} /> },
              { id: 'favorites', label: `Saved (${favoriteCatalogIds.length})`, icon: <Heart size={12} /> },
              { id: 'recent', label: 'Recent', icon: <Clock size={12} /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`chip-btn icon-text-btn ${collection === tab.id ? 'active' : ''}`}
              onClick={() => setCollection(tab.id)}
            >
              {tab.icon} {tab.label}
            </button>
          ))}
        </div>

        {/* Category & Subcategory */}
        <div className="grid-2">
          <select
            className="unit-select"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as FurnitureCategory | 'all');
              setSubcategory('all');
            }}
            aria-label="Furniture category"
          >
            <option value="all">All 16 Categories</option>
            {FURNITURE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            className="unit-select"
            value={subcategory}
            onChange={(e) => setSubcategory(e.target.value)}
            aria-label="Furniture subcategory"
          >
            <option value="all">All Subcategories</option>
            {subcategories.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        {/* Advanced Filters */}
        {showFilters && (
          <div className="sub-card">
            <div className="grid-2">
              <div className="field-group">
                <span className="field-label">Style</span>
                <select
                  className="unit-select"
                  value={styleFilter}
                  onChange={(e) => setStyleFilter(e.target.value as FurnitureStyle | 'all')}
                >
                  <option value="all">All 15 Styles</option>
                  {FURNITURE_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <span className="field-label">Material</span>
                <select
                  className="unit-select"
                  value={finishFilter}
                  onChange={(e) =>
                    setFinishFilter(e.target.value as FurnitureMaterialFinish | 'all')
                  }
                >
                  <option value="all">All Materials</option>
                  {FURNITURE_FINISHES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <span className="field-label">Placement</span>
                <select
                  className="unit-select"
                  value={envFilter}
                  onChange={(e) => setEnvFilter(e.target.value as EnvironmentFilter)}
                >
                  <option value="all">Indoor & Outdoor</option>
                  <option value="indoor">Indoor Only</option>
                  <option value="outdoor">Outdoor / Balcony</option>
                </select>
              </div>
              <div className="field-group">
                <span className="field-label">Size</span>
                <select
                  className="unit-select"
                  value={sizeFilter}
                  onChange={(e) => setSizeFilter(e.target.value as SizeFilter)}
                >
                  <option value="all">Any Size</option>
                  <option value="compact">Compact</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Results List */}
      <div className="catalogue-count">
        Showing <strong>{filtered.length}</strong> of {FURNITURE_CATALOGUE.length} items
      </div>

      <div className="catalogue-list">
        {filtered.slice(0, 60).map((item) => {
          const isFav = favoriteCatalogIds.includes(item.id);
          return (
            <div key={item.id} className="catalogue-card">
              <div className="catalogue-thumb" style={{ borderColor: item.defaultColor }}>
                <Armchair size={20} style={{ color: item.defaultColor }} />
              </div>
              <div className="catalogue-info">
                <div className="catalogue-name-row">
                  <strong className="catalogue-name">{item.name}</strong>
                  <button
                    type="button"
                    className={`fav-btn ${isFav ? 'active' : ''}`}
                    onClick={() => toggleFavorite(item.id)}
                    title={isFav ? 'Remove from saved' : 'Save favorite'}
                    aria-label="Toggle favorite"
                  >
                    <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>
                <div className="catalogue-dims">
                  {formatLength(item.defaultSizeM.width, units.length)} ×{' '}
                  {formatLength(item.defaultSizeM.depth, units.length)} ×{' '}
                  {formatLength(item.defaultSizeM.height, units.length)}
                </div>
                <div className="catalogue-meta">
                  <span className="meta-tag">{item.defaultFinish}</span>
                  <span className="meta-tag">{item.styles[0]}</span>
                  <span className="swatch-row">
                    {item.availableColors.slice(0, 4).map((c) => (
                      <span key={c} className="color-dot" style={{ background: c }} />
                    ))}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="btn-primary place-btn"
                onClick={() => handlePlace(item)}
                title="Place on active floor"
              >
                <Plus size={14} /> Place
              </button>
            </div>
          );
        })}
        {filtered.length > 60 && (
          <p className="muted-text" style={{ textAlign: 'center' }}>
            Showing first 60 matches — refine search or category to narrow down.
          </p>
        )}
      </div>
    </div>
  );
}
