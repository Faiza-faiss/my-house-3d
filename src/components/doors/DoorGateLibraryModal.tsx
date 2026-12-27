import { useMemo, useState } from 'react';
import { DoorOpen, Plus, Search, Shield, X } from 'lucide-react';
import {
  DOOR_CATEGORIES,
  DOOR_GATE_CATALOGUE,
  DOOR_GATE_MATERIALS,
  type DoorGateCatalogItem,
} from '../../data/doorGateCatalogue';
import { useHouseStore } from '../../store/useHouseStore';
import type { DoorCategory, DoorGateMaterial } from '../../types/house';
import { distance2D } from '../../utils/geometry';
import { formatLength } from '../../utils/units';
import { LengthInput } from '../LengthInput';

interface DoorGateLibraryModalProps {
  open: boolean;
  onClose: () => void;
  selectedWallId: string | null;
  selectedOpeningId: string | null;
  onPlacedOpening: (id: string) => void;
  onToast: (msg: string) => void;
}

export function DoorGateLibraryModal({
  open,
  onClose,
  selectedWallId,
  selectedOpeningId,
  onPlacedOpening,
  onToast,
}: DoorGateLibraryModalProps) {
  const { project, addOpening, updateOpening, setCompoundWall } = useHouseStore();
  const [category, setCategory] = useState<DoorCategory>('interior');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<DoorGateCatalogItem>(DOOR_GATE_CATALOGUE[0]);
  const [customWidthM, setCustomWidthM] = useState(DOOR_GATE_CATALOGUE[0].defaultWidthM);
  const [customHeightM, setCustomHeightM] = useState(DOOR_GATE_CATALOGUE[0].defaultHeightM);
  const [customMaterial, setCustomMaterial] = useState<DoorGateMaterial>(
    DOOR_GATE_CATALOGUE[0].config.material
  );
  const [customColor, setCustomColor] = useState(DOOR_GATE_CATALOGUE[0].config.color);

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const { units } = project;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DOOR_GATE_CATALOGUE.filter((item) => {
      if (item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.subcategory.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tags.some((t) => t.includes(q))
      );
    });
  }, [category, search]);

  if (!open) return null;

  const handleSelectItem = (item: DoorGateCatalogItem) => {
    setPicked(item);
    setCustomWidthM(item.defaultWidthM);
    setCustomHeightM(item.defaultHeightM);
    setCustomMaterial(item.config.material);
    setCustomColor(item.config.color);
  };

  const handlePlaceOrUpdate = () => {
    const config = {
      ...picked.config,
      material: customMaterial,
      color: customColor,
      panelWidthM:
        picked.config.panelCount === 2
          ? Number(((customWidthM - picked.config.frameThicknessM * 2) / 2).toFixed(3))
          : Number((customWidthM - picked.config.frameThicknessM * 2).toFixed(3)),
    };

    if (selectedOpeningId) {
      const existing = floor.openings.find((o) => o.id === selectedOpeningId);
      if (existing && existing.type === 'door') {
        updateOpening(
          existing.id,
          {
            name: picked.name,
            widthM: customWidthM,
            heightM: customHeightM,
            doorConfig: config,
          },
          true
        );
        onToast(`Updated ${picked.name}`);
        onClose();
        return;
      }
    }

    // Pick target wall: selectedWallId, else outer wall, else first wall
    const targetWall =
      (selectedWallId ? floor.walls.find((w) => w.id === selectedWallId) : null) ??
      (picked.category === 'interior'
        ? floor.walls.find((w) => !w.isOuter) ?? floor.walls[0]
        : floor.walls.find((w) => w.isOuter) ?? floor.walls[0]);

    if (!targetWall) {
      onToast('Draw at least one wall first to place a door or gate.');
      return;
    }

    const wallLen = distance2D(targetWall.start, targetWall.end);
    const id = addOpening(targetWall.id, 'door', wallLen / 2, {
      name: picked.name,
      widthM: customWidthM,
      heightM: customHeightM,
      doorConfig: config,
    });
    if (id) {
      onPlacedOpening(id);
      onToast(`Placed ${picked.name}`);
      onClose();
    } else {
      onToast('Wall is too short for this door/gate.');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-label="Doors & Gates Library">
      <div className="modal-card" style={{ maxWidth: 880, width: '94vw', maxHeight: '88vh' }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <DoorOpen size={18} />
            <h2 style={{ margin: 0, fontSize: 16 }}>Doors &amp; Outer Gates Library</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
          {/* Category Tabs */}
          <div className="segmented-control">
            {DOOR_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`seg-btn ${category === cat.id ? 'active' : ''}`}
                onClick={() => {
                  setCategory(cat.id);
                  const first = DOOR_GATE_CATALOGUE.find((i) => i.category === cat.id);
                  if (first) handleSelectItem(first);
                }}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              className="text-input search-input"
              placeholder="Search interior doors, exterior doors, or outer gates..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* Catalogue Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: 10,
              maxHeight: 280,
              overflowY: 'auto',
              padding: 2,
            }}
          >
            {filtered.map((item) => {
              const isSelected = picked.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectItem(item)}
                  className="card"
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    padding: 10,
                    margin: 0,
                    border: isSelected
                      ? '2px solid #2563eb'
                      : '1px solid var(--border-color, #e2e8f0)',
                    background: isSelected ? 'rgba(37, 99, 235, 0.06)' : undefined,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <strong style={{ fontSize: 13 }}>{item.name}</strong>
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: 4,
                        background: item.config.color,
                        border: '1px solid #94a3b8',
                      }}
                    />
                  </div>
                  <div className="muted-text" style={{ fontSize: 11, marginBottom: 4 }}>
                    {item.subcategory} • {item.config.material} •{' '}
                    {item.config.panelCount === 2 ? 'Double Leaf' : 'Single Leaf'}
                  </div>
                  <div className="muted-text" style={{ fontSize: 11 }}>
                    {formatLength(item.defaultWidthM, units.length)} ×{' '}
                    {formatLength(item.defaultHeightM, units.length)}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Configuration & Custom Size */}
          <section className="card" style={{ margin: 0 }}>
            <div className="label-row" style={{ marginBottom: 8 }}>
              <div>
                <h3 className="card-title">{picked.name}</h3>
                <p className="muted-text" style={{ margin: 0 }}>
                  {picked.description}
                </p>
              </div>
              <span className="badge">
                {picked.category === 'outer_gate'
                  ? 'Outer Gate (Unrestricted Size)'
                  : picked.category === 'exterior'
                    ? 'Exterior Door'
                    : 'Interior Door'}
              </span>
            </div>

            <div className="grid-2" style={{ gap: 10 }}>
              <LengthInput
                id="door-lib-w"
                label="Width"
                valueM={customWidthM}
                unit={units.length}
                minM={picked.category === 'outer_gate' ? 0.5 : 0.45}
                maxM={picked.category === 'outer_gate' ? 12 : 3.5}
                onChangeM={setCustomWidthM}
              />
              <LengthInput
                id="door-lib-h"
                label="Height"
                valueM={customHeightM}
                unit={units.length}
                minM={0.8}
                maxM={picked.category === 'outer_gate' ? 4.5 : 3.2}
                onChangeM={setCustomHeightM}
              />
              <div className="field-group">
                <label className="field-label">Material</label>
                <select
                  className="text-input"
                  value={customMaterial}
                  onChange={(e) => setCustomMaterial(e.target.value as DoorGateMaterial)}
                >
                  {DOOR_GATE_MATERIALS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label">Color</label>
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                />
              </div>
            </div>

            <div className="btn-row" style={{ marginTop: 10, justifyContent: 'flex-end' }}>
              {picked.category === 'outer_gate' && (
                <button
                  type="button"
                  className="btn-secondary icon-text-btn"
                  onClick={() => {
                    setCompoundWall({ enabled: true, gateWidthM: customWidthM });
                    onToast(
                      `Applied ${formatLength(customWidthM, units.length)} gate to Compound Wall`
                    );
                  }}
                >
                  <Shield size={14} /> Apply to Compound Wall Gate
                </button>
              )}
              <button
                type="button"
                className="btn-primary icon-text-btn"
                onClick={handlePlaceOrUpdate}
              >
                <Plus size={14} /> {selectedOpeningId ? 'Apply to Selected Door/Gate' : 'Place on Wall'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
