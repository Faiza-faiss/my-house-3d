import { useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Palette,
  RotateCw,
  Ruler,
  Sliders,
  Trash2,
  Unlock,
} from 'lucide-react';
import { FURNITURE_FINISHES, FURNITURE_STYLES } from '../../data/furnitureCatalogue';
import { useHouseStore } from '../../store/useHouseStore';
import type { FurnitureMaterialFinish, FurnitureStyle } from '../../types/house';
import { checkFurnitureWarnings } from '../../utils/furnitureCollision';
import { formatLength } from '../../utils/units';
import { CopyToFloorAboveControl } from '../CopyToFloorAboveControl';
import { LengthInput } from '../LengthInput';

const COLOR_SWATCHES = [
  '#475569',
  '#78350f',
  '#92400e',
  '#e2e8f0',
  '#0f172a',
  '#0ea5e9',
  '#16a34a',
  '#dc2626',
  '#d97706',
  '#6366f1',
];

type InspectorTab = 'properties' | 'dimensions' | 'appearance';

interface TabbedFurnitureInspectorProps {
  selectedFurnitureId: string | null;
  setSelectedFurnitureId: (id: string | null) => void;
}

export function TabbedFurnitureInspector({
  selectedFurnitureId,
  setSelectedFurnitureId,
}: TabbedFurnitureInspectorProps) {
  const { project, updateFurniture, deleteFurniture, duplicateFurniture, snapFurnitureToWall } =
    useHouseStore();
  const [tab, setTab] = useState<InspectorTab>('properties');

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const { units } = project;
  const selected = floor.furniture.find((f) => f.id === selectedFurnitureId) ?? null;
  const warnings = selected ? checkFurnitureWarnings(selected, floor) : null;

  return (
    <div className="panel-scroll">
      {/* Placed Objects Quick List */}
      <section className="card">
        <div className="label-row">
          <h3 className="card-title">On {floor.name}</h3>
          <span className="badge">{floor.furniture.length}</span>
        </div>
        {floor.furniture.length === 0 ? (
          <p className="muted-text">Place furniture from the left catalogue to inspect it here.</p>
        ) : (
          <div className="room-list" style={{ maxHeight: 130, overflowY: 'auto' }}>
            {floor.furniture.map((item) => {
              const w = checkFurnitureWarnings(item, floor);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`room-list-item ${item.id === selectedFurnitureId ? 'active' : ''}`}
                  onClick={() => setSelectedFurnitureId(item.id)}
                >
                  <span className="room-item-name" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {w.messages.length > 0 && <AlertTriangle size={12} color="#ef4444" />}
                    {item.locked && <Lock size={11} />}
                    {item.hidden && <EyeOff size={11} />}
                    {item.name}
                  </span>
                  <span className="room-item-area">{Math.round(item.rotationDeg)}°</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {selected && (
        <>
          {warnings && warnings.messages.length > 0 && (
            <div className="warning-card">
              <AlertTriangle size={15} />
              <span>{warnings.messages.join(' • ')}</span>
            </div>
          )}

          {/* Selected Header + Quick Actions */}
          <section className="card">
            <div className="label-row">
              <div>
                <h3 className="card-title">{selected.name}</h3>
                <span className="muted-text">
                  {formatLength(selected.sizeM.width, units.length)} ×{' '}
                  {formatLength(selected.sizeM.depth, units.length)}
                </span>
              </div>
              <div className="btn-row">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => updateFurniture(selected.id, { locked: !selected.locked }, true)}
                  title={selected.locked ? 'Unlock' : 'Lock'}
                >
                  {selected.locked ? <Lock size={14} /> : <Unlock size={14} />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => updateFurniture(selected.id, { hidden: !selected.hidden }, true)}
                  title={selected.hidden ? 'Show' : 'Hide'}
                >
                  {selected.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    const cid = duplicateFurniture(selected.id);
                    if (cid) setSelectedFurnitureId(cid);
                  }}
                  title="Duplicate"
                >
                  <Copy size={14} />
                </button>
                <button
                  type="button"
                  className="danger-icon-btn"
                  onClick={() => {
                    deleteFurniture(selected.id);
                    setSelectedFurnitureId(null);
                  }}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <CopyToFloorAboveControl
              kind="furniture"
              objectId={selected.id}
              objectLabel={selected.name}
              summaryText={`${formatLength(selected.sizeM.width, units.length)} × ${formatLength(selected.sizeM.depth, units.length)} × ${formatLength(selected.sizeM.height, units.length)}`}
            />

            {/* Organized Property Tabs */}
            <div className="segmented-control">
              <button
                type="button"
                className={`seg-btn icon-text-btn ${tab === 'properties' ? 'active' : ''}`}
                onClick={() => setTab('properties')}
              >
                <Sliders size={12} /> Position
              </button>
              <button
                type="button"
                className={`seg-btn icon-text-btn ${tab === 'dimensions' ? 'active' : ''}`}
                onClick={() => setTab('dimensions')}
              >
                <Ruler size={12} /> Size
              </button>
              <button
                type="button"
                className={`seg-btn icon-text-btn ${tab === 'appearance' ? 'active' : ''}`}
                onClick={() => setTab('appearance')}
              >
                <Palette size={12} /> Style
              </button>
            </div>
          </section>

          {tab === 'properties' && (
            <section className="card">
              <div className="field-group">
                <span className="field-label">Move X (East–West)</span>
                <input
                  type="range"
                  className="range-input"
                  min={0}
                  max={project.plot.widthM}
                  step={0.05}
                  disabled={selected.locked}
                  value={selected.position.x}
                  onChange={(e) =>
                    updateFurniture(selected.id, {
                      position: { ...selected.position, x: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div className="field-group">
                <span className="field-label">Move Z (North–South)</span>
                <input
                  type="range"
                  className="range-input"
                  min={0}
                  max={project.plot.lengthM}
                  step={0.05}
                  disabled={selected.locked}
                  value={selected.position.z}
                  onChange={(e) =>
                    updateFurniture(selected.id, {
                      position: { ...selected.position, z: Number(e.target.value) },
                    })
                  }
                />
              </div>
              <div className="field-group">
                <div className="label-row">
                  <span className="field-label">Rotation (0°–359°)</span>
                  <div className="btn-row">
                    <input
                      type="number"
                      min={0}
                      max={359}
                      step={1}
                      disabled={selected.locked}
                      aria-label="Custom rotation angle"
                      className="text-input"
                      style={{ width: 64, minHeight: 28, padding: '2px 6px', fontSize: 12 }}
                      value={Math.round(selected.rotationDeg)}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v)) {
                          updateFurniture(
                            selected.id,
                            { rotationDeg: ((v % 360) + 360) % 360 },
                            true
                          );
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="chip-btn"
                      disabled={selected.locked}
                      onClick={() =>
                        updateFurniture(
                          selected.id,
                          { rotationDeg: (selected.rotationDeg + 45) % 360 },
                          true
                        )
                      }
                    >
                      +45°
                    </button>
                    <button
                      type="button"
                      className="chip-btn"
                      disabled={selected.locked}
                      onClick={() =>
                        updateFurniture(
                          selected.id,
                          { rotationDeg: (selected.rotationDeg + 90) % 360 },
                          true
                        )
                      }
                    >
                      <RotateCw size={11} /> +90°
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  className="range-input"
                  min={0}
                  max={359}
                  step={1}
                  disabled={selected.locked}
                  value={selected.rotationDeg}
                  onChange={(e) =>
                    updateFurniture(selected.id, { rotationDeg: Number(e.target.value) })
                  }
                />
              </div>
              <button
                type="button"
                className="btn-secondary icon-text-btn"
                disabled={selected.locked}
                onClick={() => snapFurnitureToWall(selected.id)}
              >
                <Magnet size={14} /> Snap to Nearest Wall
              </button>
            </section>
          )}

          {tab === 'dimensions' && (
            <section className="card">
              <div className="grid-2">
                <LengthInput
                  id="tab-furn-w"
                  label="Width"
                  valueM={selected.sizeM.width}
                  unit={units.length}
                  minM={0.08}
                  maxM={6}
                  onChangeM={(w) =>
                    updateFurniture(selected.id, { sizeM: { ...selected.sizeM, width: w } }, true)
                  }
                />
                <LengthInput
                  id="tab-furn-d"
                  label="Depth"
                  valueM={selected.sizeM.depth}
                  unit={units.length}
                  minM={0.08}
                  maxM={6}
                  onChangeM={(d) =>
                    updateFurniture(selected.id, { sizeM: { ...selected.sizeM, depth: d } }, true)
                  }
                />
                <LengthInput
                  id="tab-furn-h"
                  label="Height"
                  valueM={selected.sizeM.height}
                  unit={units.length}
                  minM={0.04}
                  maxM={3}
                  onChangeM={(h) =>
                    updateFurniture(selected.id, { sizeM: { ...selected.sizeM, height: h } }, true)
                  }
                />
                <LengthInput
                  id="tab-furn-elev"
                  label="Floor Clearance"
                  valueM={selected.elevationM ?? 0}
                  unit={units.length}
                  minM={0}
                  maxM={2.5}
                  onChangeM={(elev) => updateFurniture(selected.id, { elevationM: elev }, true)}
                />
              </div>
            </section>
          )}

          {tab === 'appearance' && (
            <section className="card">
              <div className="grid-2">
                <div className="field-group">
                  <span className="field-label">Material</span>
                  <select
                    className="unit-select"
                    value={selected.finish ?? 'wood'}
                    onChange={(e) =>
                      updateFurniture(
                        selected.id,
                        { finish: e.target.value as FurnitureMaterialFinish },
                        true
                      )
                    }
                  >
                    {FURNITURE_FINISHES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <span className="field-label">Style</span>
                  <select
                    className="unit-select"
                    value={selected.style ?? 'Modern'}
                    onChange={(e) =>
                      updateFurniture(selected.id, { style: e.target.value as FurnitureStyle }, true)
                    }
                  >
                    {FURNITURE_STYLES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field-group">
                <span className="field-label">Primary Color</span>
                <div className="swatch-picker">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`swatch-btn ${selected.color === c ? 'active' : ''}`}
                      style={{ background: c }}
                      onClick={() => updateFurniture(selected.id, { color: c }, true)}
                    />
                  ))}
                  <input
                    type="color"
                    value={selected.color}
                    onChange={(e) => updateFurniture(selected.id, { color: e.target.value }, true)}
                  />
                </div>
              </div>
              <div className="field-group">
                <span className="field-label">Accent / Cushion Color</span>
                <div className="swatch-picker">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`swatch-btn ${selected.secondaryColor === c ? 'active' : ''}`}
                      style={{ background: c }}
                      onClick={() => updateFurniture(selected.id, { secondaryColor: c }, true)}
                    />
                  ))}
                </div>
              </div>

              {(selected.finish === 'glass' ||
                selected.archetype === 'shower_enclosure' ||
                selected.archetype === 'shower_cubicle' ||
                selected.archetype === 'shower_walkin') && (
                <div className="field-group">
                  <span className="field-label">
                    Glass Transparency (
                    {Math.round(Number(selected.customProps?.glassOpacity ?? 0.32) * 100)}%)
                  </span>
                  <input
                    type="range"
                    className="range-input"
                    min={0.15}
                    max={0.85}
                    step={0.05}
                    value={Number(selected.customProps?.glassOpacity ?? 0.32)}
                    onChange={(e) =>
                      updateFurniture(
                        selected.id,
                        {
                          customProps: {
                            ...selected.customProps,
                            glassOpacity: Number(e.target.value),
                          },
                        },
                        false
                      )
                    }
                  />
                </div>
              )}

              {(selected.archetype === 'shower_enclosure' ||
                selected.archetype === 'shower_cubicle' ||
                selected.archetype === 'shower_walkin') && (
                <div className="field-group">
                  <span className="field-label">Enclosure Style</span>
                  <select
                    className="unit-select"
                    value={String(selected.customProps?.enclosureStyle ?? 'frameless')}
                    onChange={(e) =>
                      updateFurniture(
                        selected.id,
                        {
                          customProps: {
                            ...selected.customProps,
                            enclosureStyle: e.target.value,
                          },
                        },
                        true
                      )
                    }
                  >
                    <option value="frameless">Frameless Glass</option>
                    <option value="framed">Black Framed</option>
                    <option value="sliding">Sliding Frame</option>
                  </select>
                </div>
              )}

              {(selected.archetype === 'mirror' || selected.archetype === 'medicine_cabinet') && (
                <div className="field-group">
                  <span className="field-label">Mirror Shape</span>
                  <select
                    className="unit-select"
                    value={String(selected.customProps?.mirrorShape ?? 'rectangular')}
                    onChange={(e) =>
                      updateFurniture(
                        selected.id,
                        {
                          customProps: {
                            ...selected.customProps,
                            mirrorShape: e.target.value,
                          },
                        },
                        true
                      )
                    }
                  >
                    <option value="rectangular">Rectangular</option>
                    <option value="round">Round</option>
                    <option value="oval">Oval</option>
                  </select>
                </div>
              )}

              {(selected.archetype === 'vanity' || selected.archetype === 'cabinet') && (
                <div className="field-group">
                  <span className="field-label">Cabinet Style</span>
                  <select
                    className="unit-select"
                    value={String(selected.customProps?.cabinetStyle ?? 'modern')}
                    onChange={(e) =>
                      updateFurniture(
                        selected.id,
                        {
                          customProps: {
                            ...selected.customProps,
                            cabinetStyle: e.target.value,
                          },
                        },
                        true
                      )
                    }
                  >
                    <option value="modern">Modern Flush</option>
                    <option value="shaker">Shaker Panel</option>
                    <option value="floating">Floating Vanity</option>
                    <option value="louvered">Louvered</option>
                  </select>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
