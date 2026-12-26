import {
  AlertTriangle,
  Copy,
  Eye,
  EyeOff,
  Lock,
  Magnet,
  Palette,
  RotateCw,
  Trash2,
  Unlock,
} from 'lucide-react';
import { FURNITURE_FINISHES, FURNITURE_STYLES } from '../../data/furnitureCatalogue';
import { useHouseStore } from '../../store/useHouseStore';
import type { FurnitureMaterialFinish, FurnitureStyle } from '../../types/house';
import { checkFurnitureWarnings } from '../../utils/furnitureCollision';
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

interface FurnitureInspectorProps {
  selectedFurnitureId: string | null;
  setSelectedFurnitureId: (id: string | null) => void;
}

export function FurnitureInspector({
  selectedFurnitureId,
  setSelectedFurnitureId,
}: FurnitureInspectorProps) {
  const {
    project,
    updateFurniture,
    deleteFurniture,
    duplicateFurniture,
    snapFurnitureToWall,
    updateRoomMaterials,
    updateWallPaint,
  } = useHouseStore();

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const { units } = project;
  const selected = floor.furniture.find((f) => f.id === selectedFurnitureId) ?? null;

  const warnings = selected ? checkFurnitureWarnings(selected, floor) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Placed Items List */}
      <section className="card">
        <h3 className="card-title">
          Placed on {floor.name} ({floor.furniture.length})
        </h3>
        {floor.furniture.length === 0 ? (
          <p className="muted-text">
            No furniture placed yet. Switch to <strong>Catalogue</strong> or{' '}
            <strong>Smart Room</strong> to add items.
          </p>
        ) : (
          <div className="room-list" style={{ maxHeight: '150px', overflowY: 'auto' }}>
            {floor.furniture.map((item) => {
              const w = checkFurnitureWarnings(item, floor);
              const hasWarn = w.messages.length > 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`room-list-item ${item.id === selectedFurnitureId ? 'active' : ''}`}
                  onClick={() => setSelectedFurnitureId(item.id)}
                >
                  <span className="room-item-name" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    {item.hidden && <EyeOff size={12} />}
                    {item.locked && <Lock size={12} />}
                    {hasWarn && <AlertTriangle size={12} color="#ef4444" />}
                    {item.name}
                  </span>
                  <span className="room-item-area">{Math.round(item.rotationDeg)}°</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Selected Item Controls */}
      {selected && (
        <>
          {warnings && warnings.messages.length > 0 && (
            <div className="warning-card">
              <AlertTriangle size={15} />
              <span>{warnings.messages.join(' • ')}</span>
            </div>
          )}

          <section className="card">
            <div className="label-row">
              <h3 className="card-title">{selected.name}</h3>
              <div className="btn-row">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    updateFurniture(selected.id, { locked: !selected.locked }, true)
                  }
                  title={selected.locked ? 'Unlock position' : 'Lock position'}
                >
                  {selected.locked ? <Lock size={14} /> : <Unlock size={14} />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() =>
                    updateFurniture(selected.id, { hidden: !selected.hidden }, true)
                  }
                  title={selected.hidden ? 'Show item' : 'Hide item'}
                >
                  {selected.hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    const copyId = duplicateFurniture(selected.id);
                    if (copyId) setSelectedFurnitureId(copyId);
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

            {/* Position X, Z, Elevation & Rotation */}
            <div className="grid-2">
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
                    style={{ width: 72, minHeight: 30, padding: '2px 6px', fontSize: 12.5 }}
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
                    <RotateCw size={12} /> +90°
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

            <div className="btn-row">
              <button
                type="button"
                className="btn-secondary icon-text-btn"
                disabled={selected.locked}
                onClick={() => snapFurnitureToWall(selected.id)}
              >
                <Magnet size={14} /> Snap to Nearest Wall
              </button>
            </div>

            {/* Dimensions */}
            <div className="grid-2">
              <LengthInput
                id="furn-w"
                label="Width"
                valueM={selected.sizeM.width}
                unit={units.length}
                minM={0.2}
                maxM={6}
                onChangeM={(w) =>
                  updateFurniture(selected.id, { sizeM: { ...selected.sizeM, width: w } }, true)
                }
              />
              <LengthInput
                id="furn-d"
                label="Depth"
                valueM={selected.sizeM.depth}
                unit={units.length}
                minM={0.2}
                maxM={6}
                onChangeM={(d) =>
                  updateFurniture(selected.id, { sizeM: { ...selected.sizeM, depth: d } }, true)
                }
              />
              <LengthInput
                id="furn-h"
                label="Height"
                valueM={selected.sizeM.height}
                unit={units.length}
                minM={0.15}
                maxM={3}
                onChangeM={(h) =>
                  updateFurniture(selected.id, { sizeM: { ...selected.sizeM, height: h } }, true)
                }
              />
              <LengthInput
                id="furn-elev"
                label="Floor Clearance"
                valueM={selected.elevationM ?? 0}
                unit={units.length}
                minM={0}
                maxM={2.5}
                onChangeM={(elev) => updateFurniture(selected.id, { elevationM: elev }, true)}
              />
            </div>
          </section>

          {/* Material & Style Customization */}
          <section className="card">
            <h3 className="card-title">
              <Palette size={16} /> Material, Finish & Color
            </h3>
            <div className="grid-2">
              <div className="field-group">
                <span className="field-label">Material Finish</span>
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
                    aria-label={`Color ${c}`}
                  />
                ))}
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
                    aria-label={`Accent color ${c}`}
                  />
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* Room Paint & Floor Tiles */}
      {floor.rooms.length > 0 && (
        <section className="card">
          <h3 className="card-title">Room Finishes ({floor.name})</h3>
          {floor.rooms.slice(0, 4).map((r) => (
            <div key={r.id} className="label-row" style={{ fontSize: '12px' }}>
              <span>{r.name} Floor</span>
              <input
                type="color"
                value={r.floorColor || '#e2e8f0'}
                onChange={(e) => updateRoomMaterials(r.id, { floorColor: e.target.value })}
                aria-label={`${r.name} floor color`}
              />
            </div>
          ))}
          {floor.walls.length > 0 && (
            <div className="label-row" style={{ fontSize: '12px' }}>
              <span>All Walls Paint</span>
              <input
                type="color"
                value={floor.walls[0]?.paintColor || '#f8fafc'}
                onChange={(e) => {
                  for (const w of floor.walls) {
                    updateWallPaint(w.id, e.target.value);
                  }
                }}
                aria-label="Walls paint color"
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
