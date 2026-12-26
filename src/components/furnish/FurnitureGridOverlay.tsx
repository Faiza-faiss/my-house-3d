import { useMemo, useState } from 'react';
import { Armchair, Heart, Plus, Search, X } from 'lucide-react';
import { FURNITURE_CATALOGUE, FURNITURE_CATEGORIES } from '../../data/furnitureCatalogue';
import { useHouseStore } from '../../store/useHouseStore';
import type { FurnitureCategory } from '../../types/house';
import { formatLength } from '../../utils/units';

interface FurnitureGridOverlayProps {
  open: boolean;
  onClose: () => void;
  onPlaced: (id: string, name: string) => void;
}

export function FurnitureGridOverlay({ open, onClose, onPlaced }: FurnitureGridOverlayProps) {
  const { project, favoriteCatalogIds, toggleFavorite, addFurniture } = useHouseStore();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<FurnitureCategory | 'all'>('all');

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return FURNITURE_CATALOGUE.filter((i) => {
      if (cat !== 'all' && i.category !== cat) return false;
      if (q && !`${i.name} ${i.subcategory} ${i.defaultFinish}`.toLowerCase().includes(q)) return false;
      return true;
    }).slice(0, 60);
  }, [search, cat]);

  if (!open) return null;

  return (
    <div className="catalogue-drawer">
      <div className="catalogue-grid-header">
        <div className="btn-row" style={{ flex: 1, maxWidth: 560 }}>
          <div className="search-input-wrap" style={{ flex: 1 }}>
            <Search size={14} className="search-icon" />
            <input
              type="text"
              className="text-input search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search visual product catalogue..."
            />
          </div>
          <select
            className="unit-select"
            value={cat}
            onChange={(e) => setCat(e.target.value as FurnitureCategory | 'all')}
          >
            <option value="all">All 16 Categories</option>
            {FURNITURE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close visual grid">
          <X size={16} />
        </button>
      </div>

      <div className="catalogue-grid">
        {items.map((item) => {
          const isFav = favoriteCatalogIds.includes(item.id);
          return (
            <div key={item.id} className="product-card">
              <div className="product-card-thumb">
                <Armchair size={28} style={{ color: item.defaultColor }} />
                <button
                  type="button"
                  className={`fav-btn ${isFav ? 'active' : ''}`}
                  style={{ position: 'absolute', top: 6, right: 6 }}
                  onClick={() => toggleFavorite(item.id)}
                  aria-label="Favorite"
                >
                  <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
                </button>
              </div>
              <strong className="catalogue-name">{item.name}</strong>
              <span className="catalogue-dims">
                {formatLength(item.defaultSizeM.width, project.units.length)} ×{' '}
                {formatLength(item.defaultSizeM.depth, project.units.length)}
              </span>
              <div className="label-row">
                <span className="meta-tag">{item.defaultFinish}</span>
                <button
                  type="button"
                  className="btn-primary place-btn"
                  onClick={() => {
                    const id = addFurniture(item);
                    onPlaced(id, item.name);
                    onClose();
                  }}
                >
                  <Plus size={13} /> Add
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
