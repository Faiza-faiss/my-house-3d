import { useEffect, useState } from 'react';
import { Copy, Eraser, FlipHorizontal, RotateCw, Scissors, Sparkles, Trash2 } from 'lucide-react';
import {
  STAIR_COLORS,
  STAIR_MATERIALS,
  STAIR_RAILING_STYLES,
  STAIR_STEP_DESIGNS,
} from '../data/staircaseCatalogue';
import { useHouseStore } from '../store/useHouseStore';
import type {
  LengthUnit,
  Point2D,
  Stair,
  StairMaterial,
  StairRailingStyle,
  StairStepDesign,
} from '../types/house';
import { distance2D, getBoundingBox, polygonAreaSqM } from '../utils/geometry';
import { resizeRoomAndWalls } from '../utils/roomResize';
import { formatArea, formatLength, LENGTH_UNIT_LABELS, parseLengthInput } from '../utils/units';
import { LengthInput } from './LengthInput';

interface RoomsRightInspectorProps {
  selectedWallId: string | null;
  setSelectedWallId: (id: string | null) => void;
  selectedRoomId: string | null;
  setSelectedRoomId: (id: string | null) => void;
  selectedOpeningId: string | null;
  setSelectedOpeningId: (id: string | null) => void;
  selectedStairId: string | null;
  setSelectedStairId: (id: string | null) => void;
  onOpenStairCatalogue: () => void;
  onRoomPreview?: (vertices: Point2D[] | null) => void;
}

export function RoomsRightInspector({
  selectedWallId,
  setSelectedWallId,
  selectedRoomId,
  setSelectedRoomId,
  selectedOpeningId,
  setSelectedOpeningId,
  selectedStairId,
  setSelectedStairId,
  onOpenStairCatalogue,
  onRoomPreview,
}: RoomsRightInspectorProps) {
  const {
    project,
    setLengthUnit,
    setActiveFloorHeight,
    updateWall,
    splitWall,
    eraseWallPart,
    duplicateWall,
    deleteWall,
    renameRoom,
    resizeRoomExact,
    deleteRoom,
    updateRoomMaterials,
    updateOpening,
    duplicateOpening,
    deleteOpening,
    updateStair,
    duplicateStair,
    deleteStair,
    pushHistory,
  } = useHouseStore();

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const { units } = project;

  const selectedWall = floor.walls.find((w) => w.id === selectedWallId) ?? null;
  const selectedRoom = floor.rooms.find((r) => r.id === selectedRoomId) ?? null;
  const selectedOpening = floor.openings.find((o) => o.id === selectedOpeningId) ?? null;
  const selectedStair = floor.stairs.find((s) => s.id === selectedStairId) ?? null;

  const roomBox = selectedRoom ? getBoundingBox(selectedRoom.vertices) : null;
  const [draftRoomW, setDraftRoomW] = useState('');
  const [draftRoomL, setDraftRoomL] = useState('');
  const [draftRoomH, setDraftRoomH] = useState('');
  const [roomDimDirty, setRoomDimDirty] = useState(false);
  const [roomDimError, setRoomDimError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedRoom && roomBox) {
      setDraftRoomW(formatLength(roomBox.width, units.length));
      setDraftRoomL(formatLength(roomBox.height, units.length));
      setDraftRoomH(formatLength(floor.heightM, units.length));
      setRoomDimDirty(false);
      setRoomDimError(null);
      onRoomPreview?.(null);
    } else {
      onRoomPreview?.(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRoom?.id, roomBox?.width, roomBox?.height, floor.heightM, units.length]);

  useEffect(() => {
    if (!selectedRoom || !roomDimDirty) {
      onRoomPreview?.(null);
      return;
    }
    const wM = parseLengthInput(draftRoomW, units.length);
    const lM = parseLengthInput(draftRoomL, units.length);
    if (!wM || !lM || wM < 0.5 || lM < 0.5 || wM > 100 || lM > 100) {
      onRoomPreview?.(null);
      return;
    }
    const preview = resizeRoomAndWalls(selectedRoom, floor, wM, lM);
    onRoomPreview?.(preview.vertices);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftRoomW, draftRoomL, roomDimDirty, selectedRoom?.id, units.length]);

  const applyRoomDimensions = () => {
    if (!selectedRoom) return;
    const wM = parseLengthInput(draftRoomW, units.length);
    const lM = parseLengthInput(draftRoomL, units.length);
    const hM = parseLengthInput(draftRoomH, units.length);
    if (!wM || !lM || wM < 0.5 || lM < 0.5 || wM > 100 || lM > 100) {
      setRoomDimError('Width and length must be between 0.5 m and 100 m.');
      return;
    }
    if (hM !== null && (hM < 2.1 || hM > 6)) {
      setRoomDimError('Height must be between 2.1 m and 6 m.');
      return;
    }
    resizeRoomExact(selectedRoom.id, wM, lM);
    if (hM !== null && Math.abs(hM - floor.heightM) > 0.01) {
      setActiveFloorHeight(hM);
    }
    setRoomDimDirty(false);
    setRoomDimError(null);
    onRoomPreview?.(null);
  };

  const cancelRoomDimensions = () => {
    if (roomBox) {
      setDraftRoomW(formatLength(roomBox.width, units.length));
      setDraftRoomL(formatLength(roomBox.height, units.length));
      setDraftRoomH(formatLength(floor.heightM, units.length));
    }
    setRoomDimDirty(false);
    setRoomDimError(null);
    onRoomPreview?.(null);
  };

  const openingHostWall = selectedOpening
    ? floor.walls.find((w) => w.id === selectedOpening.wallId) ?? null
    : null;
  const hostWallLen = openingHostWall
    ? distance2D(openingHostWall.start, openingHostWall.end)
    : 5;

  const resizeSelectedWall = (newLenM: number) => {
    if (!selectedWall) return;
    const oldLen = distance2D(selectedWall.start, selectedWall.end);
    if (oldLen < 1e-4) return;
    const dx = (selectedWall.end.x - selectedWall.start.x) / oldLen;
    const dy = (selectedWall.end.y - selectedWall.start.y) / oldLen;
    pushHistory();
    updateWall(selectedWall.id, {
      end: {
        x: selectedWall.start.x + dx * newLenM,
        y: selectedWall.start.y + dy * newLenM,
      },
    });
  };

  if (!selectedWall && !selectedRoom && !selectedOpening && !selectedStair) {
    return (
      <div className="panel-scroll">
        <section className="card">
          <h3 className="card-title">Selection Properties</h3>
          <p className="muted-text">
            Click any <strong>Room</strong>, <strong>Wall</strong>, <strong>Door</strong>,{' '}
            <strong>Window</strong>, or <strong>Staircase</strong> on the floor plan to inspect and
            customize its properties.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className="panel-scroll">
      {selectedWall && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">Wall Properties</h3>
            <button
              type="button"
              className="danger-icon-btn"
              onClick={() => {
                deleteWall(selectedWall.id);
                setSelectedWallId(null);
              }}
              title="Delete wall"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <LengthInput
            id="insp-wall-len"
            label="Length"
            valueM={distance2D(selectedWall.start, selectedWall.end)}
            unit={units.length}
            minM={0.2}
            maxM={100}
            onChangeM={resizeSelectedWall}
          />
          <div className="muted-text" style={{ fontSize: 11.5 }}>
            Start: ({formatLength(selectedWall.start.x, units.length)},{' '}
            {formatLength(selectedWall.start.y, units.length)}) • End: (
            {formatLength(selectedWall.end.x, units.length)},{' '}
            {formatLength(selectedWall.end.y, units.length)})
          </div>
          <div className="segmented-control">
            <button
              type="button"
              className={`seg-btn ${selectedWall.isOuter ? 'active' : ''}`}
              onClick={() =>
                updateWall(
                  selectedWall.id,
                  { isOuter: true, thicknessM: project.plot.outerWallThicknessM },
                  true
                )
              }
            >
              Outer
            </button>
            <button
              type="button"
              className={`seg-btn ${!selectedWall.isOuter ? 'active' : ''}`}
              onClick={() =>
                updateWall(
                  selectedWall.id,
                  { isOuter: false, thicknessM: project.plot.innerWallThicknessM },
                  true
                )
              }
            >
              Inner
            </button>
          </div>
          <div className="btn-row wrap">
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => {
                const nid = splitWall(selectedWall.id, 0.5);
                if (nid) setSelectedWallId(nid);
              }}
            >
              <Scissors size={13} /> Split
            </button>
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => {
                eraseWallPart(selectedWall.id, 0.35, 0.65);
                setSelectedWallId(null);
              }}
            >
              <Eraser size={13} /> Erase Mid
            </button>
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => {
                const nid = duplicateWall(selectedWall.id);
                if (nid) setSelectedWallId(nid);
              }}
            >
              <Copy size={13} /> Duplicate
            </button>
          </div>
        </section>
      )}

      {selectedRoom && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">Room Properties</h3>
            <button
              type="button"
              className="danger-icon-btn"
              onClick={() => {
                deleteRoom(selectedRoom.id);
                setSelectedRoomId(null);
              }}
              title="Delete room"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className="field-group">
            <label htmlFor="insp-room-name" className="field-label">
              Room Name
            </label>
            <input
              id="insp-room-name"
              type="text"
              className="text-input"
              value={selectedRoom.name}
              onChange={(e) => renameRoom(selectedRoom.id, e.target.value)}
            />
          </div>
          <div className="room-list-item">
            <span className="room-item-name">Computed Area</span>
            <strong>{formatArea(polygonAreaSqM(selectedRoom.vertices), units.area)}</strong>
          </div>

          <div className="sub-card">
            <div className="label-row">
              <strong style={{ fontSize: 12 }}>Room Dimensions</strong>
              <select
                className="unit-select"
                style={{ minHeight: 26, fontSize: 11, padding: '2px 6px' }}
                value={units.length}
                onChange={(e) => setLengthUnit(e.target.value as LengthUnit)}
                aria-label="Edit room dimension unit"
              >
                {(['m', 'cm', 'ft_dec', 'ft_in'] as LengthUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {LENGTH_UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid-2">
              <div className="field-group">
                <span className="field-label">Width</span>
                <input
                  type="text"
                  className="text-input"
                  style={{ minHeight: 32, fontSize: 12.5 }}
                  value={draftRoomW}
                  onChange={(e) => {
                    setDraftRoomW(e.target.value);
                    setRoomDimDirty(true);
                  }}
                  aria-label="Edit room width"
                />
              </div>
              <div className="field-group">
                <span className="field-label">Length</span>
                <input
                  type="text"
                  className="text-input"
                  style={{ minHeight: 32, fontSize: 12.5 }}
                  value={draftRoomL}
                  onChange={(e) => {
                    setDraftRoomL(e.target.value);
                    setRoomDimDirty(true);
                  }}
                  aria-label="Edit room length"
                />
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Height</span>
              <input
                type="text"
                className="text-input"
                style={{ minHeight: 32, fontSize: 12.5 }}
                value={draftRoomH}
                onChange={(e) => {
                  setDraftRoomH(e.target.value);
                  setRoomDimDirty(true);
                }}
                aria-label="Edit room height"
              />
            </div>

            {roomDimError && <span className="field-error">{roomDimError}</span>}

            {roomDimDirty && (
              <div className="btn-row">
                <button type="button" className="btn-secondary" onClick={cancelRoomDimensions}>
                  Cancel
                </button>
                <button type="button" className="btn-primary" onClick={applyRoomDimensions}>
                  Apply
                </button>
              </div>
            )}
          </div>

          <div className="muted-text" style={{ fontSize: 11.5 }}>
            Tip: Use Arrow keys to move room or click a green corner vertex to move just that
            corner (Shift = 10×, Ctrl = 0.1×).
          </div>
          <div className="label-row" style={{ fontSize: 12 }}>
            <span>Floor Color</span>
            <input
              type="color"
              value={selectedRoom.floorColor || '#e2e8f0'}
              onChange={(e) => updateRoomMaterials(selectedRoom.id, { floorColor: e.target.value })}
            />
          </div>
        </section>
      )}

      {selectedOpening && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">
              {selectedOpening.type === 'door'
                ? 'Door Properties'
                : selectedOpening.type === 'window'
                  ? 'Window Properties'
                  : 'Opening Properties'}
            </h3>
            <button
              type="button"
              className="danger-icon-btn"
              onClick={() => {
                deleteOpening(selectedOpening.id);
                setSelectedOpeningId(null);
              }}
              title="Delete opening"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className="grid-2">
            <LengthInput
              id="insp-op-w"
              label="Width"
              valueM={selectedOpening.widthM}
              unit={units.length}
              minM={0.4}
              maxM={Math.max(0.5, hostWallLen - 0.1)}
              onChangeM={(w) =>
                updateOpening(
                  selectedOpening.id,
                  {
                    widthM: w,
                    offsetM: Math.min(selectedOpening.offsetM, Math.max(0.05, hostWallLen - w - 0.05)),
                  },
                  true
                )
              }
            />
            <LengthInput
              id="insp-op-h"
              label="Height"
              valueM={selectedOpening.heightM}
              unit={units.length}
              minM={0.4}
              maxM={floor.heightM - 0.1}
              onChangeM={(h) => updateOpening(selectedOpening.id, { heightM: h }, true)}
            />
          </div>
          {selectedOpening.type === 'window' && (
            <LengthInput
              id="insp-op-sill"
              label="Sill Height"
              valueM={selectedOpening.sillHeightM}
              unit={units.length}
              minM={0}
              maxM={2}
              onChangeM={(s) => updateOpening(selectedOpening.id, { sillHeightM: s }, true)}
            />
          )}
          <div className="field-group">
            <span className="field-label">Slide Along Wall</span>
            <input
              type="range"
              className="range-input"
              min={0.05}
              max={Math.max(0.1, hostWallLen - selectedOpening.widthM - 0.05)}
              step={0.05}
              value={selectedOpening.offsetM}
              onChange={(e) =>
                updateOpening(selectedOpening.id, { offsetM: Number(e.target.value) }, false)
              }
            />
          </div>
          <div className="btn-row wrap">
            {selectedOpening.type === 'door' && (
              <button
                type="button"
                className="btn-secondary icon-text-btn"
                onClick={() =>
                  updateOpening(
                    selectedOpening.id,
                    { swing: selectedOpening.swing === 'left' ? 'right' : 'left' },
                    true
                  )
                }
              >
                <FlipHorizontal size={13} /> Flip Swing
              </button>
            )}
            {selectedOpening.type === 'window' && (
              <select
                className="unit-select"
                value={selectedOpening.styleVariant ?? 'sliding'}
                onChange={(e) =>
                  updateOpening(selectedOpening.id, { styleVariant: e.target.value }, true)
                }
                aria-label="Window type"
              >
                <option value="sliding">Sliding</option>
                <option value="casement">Casement</option>
                <option value="fixed">Fixed</option>
              </select>
            )}
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => {
                const nid = duplicateOpening(selectedOpening.id);
                if (nid) setSelectedOpeningId(nid);
              }}
            >
              <Copy size={13} /> Duplicate
            </button>
          </div>
        </section>
      )}

      {selectedStair && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">{selectedStair.name ?? 'Staircase Properties'}</h3>
            <button
              type="button"
              className="danger-icon-btn"
              onClick={() => {
                deleteStair(selectedStair.id);
                setSelectedStairId(null);
              }}
              title="Delete stairs"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div className="segmented-control">
            {(['straight', 'l_shape', 'u_shape'] as Stair['type'][]).map((t) => (
              <button
                key={t}
                type="button"
                className={`seg-btn ${selectedStair.type === t ? 'active' : ''}`}
                onClick={() => updateStair(selectedStair.id, { type: t }, true)}
              >
                {t === 'straight' ? 'Straight' : t === 'l_shape' ? 'L-Shape' : 'U-Shape'}
              </button>
            ))}
          </div>
          <div className="grid-2">
            <LengthInput
              id="insp-st-w"
              label="Width"
              valueM={selectedStair.widthM}
              unit={units.length}
              minM={0.6}
              maxM={4}
              onChangeM={(w) => updateStair(selectedStair.id, { widthM: w }, true)}
            />
            <LengthInput
              id="insp-st-l"
              label="Length"
              valueM={selectedStair.lengthM}
              unit={units.length}
              minM={1.2}
              maxM={8}
              onChangeM={(l) => updateStair(selectedStair.id, { lengthM: l }, true)}
            />
          </div>
          <div className="btn-row">
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() =>
                updateStair(selectedStair.id, { rotationDeg: (selectedStair.rotationDeg + 90) % 360 }, true)
              }
            >
              <RotateCw size={14} /> Rotate 90°
            </button>
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => {
                const nid = duplicateStair(selectedStair.id);
                if (nid) setSelectedStairId(nid);
              }}
            >
              <Copy size={14} /> Duplicate
            </button>
          </div>
          <div className="grid-2">
            <div className="field-group">
              <span className="field-label">Material</span>
              <select
                className="unit-select"
                value={selectedStair.material ?? 'Wood'}
                onChange={(e) =>
                  updateStair(selectedStair.id, { material: e.target.value as StairMaterial }, true)
                }
              >
                {STAIR_MATERIALS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <span className="field-label">Railing</span>
              <select
                className="unit-select"
                value={selectedStair.railingStyle ?? 'Wooden railing'}
                onChange={(e) =>
                  updateStair(
                    selectedStair.id,
                    { railingStyle: e.target.value as StairRailingStyle },
                    true
                  )
                }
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
              value={selectedStair.stepDesign ?? 'Closed riser'}
              onChange={(e) =>
                updateStair(selectedStair.id, { stepDesign: e.target.value as StairStepDesign }, true)
              }
            >
              {STAIR_STEP_DESIGNS.map((sd) => (
                <option key={sd} value={sd}>
                  {sd}
                </option>
              ))}
            </select>
          </div>
          <div className="swatch-picker" style={{ alignItems: 'center' }}>
            {STAIR_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                className={`swatch-btn ${(selectedStair.color ?? '#92400e') === c.hex ? 'active' : ''}`}
                style={{ background: c.hex }}
                title={c.name}
                onClick={() => updateStair(selectedStair.id, { color: c.hex }, true)}
              />
            ))}
            <input
              type="color"
              value={selectedStair.color ?? '#92400e'}
              onChange={(e) => updateStair(selectedStair.id, { color: e.target.value }, true)}
            />
          </div>
          <button type="button" className="btn-primary icon-text-btn" onClick={onOpenStairCatalogue}>
            <Sparkles size={14} /> Change Staircase Style
          </button>
        </section>
      )}
    </div>
  );
}
