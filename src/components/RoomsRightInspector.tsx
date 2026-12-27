import { useEffect, useState } from 'react';
import { Copy, DoorOpen, Eraser, FlipHorizontal, Lock, RotateCw, Scissors, Sparkles, Trash2, Unlock } from 'lucide-react';
import {
  DOOR_GATE_CATALOGUE,
  DOOR_GATE_MATERIALS,
} from '../data/doorGateCatalogue';
import {
  STAIR_COLORS,
  STAIR_MATERIALS,
  STAIR_RAILING_STYLES,
  STAIR_STEP_DESIGNS,
} from '../data/staircaseCatalogue';
import { useHouseStore } from '../store/useHouseStore';
import type {
  BalconyFloorMaterial,
  BalconyRailingStyle,
  BalconyShape,
  DoorGateConfig,
  DoorGateMaterial,
  LengthUnit,
  Point2D,
  Stair,
  StairMaterial,
  StairRailingStyle,
  StairStepDesign,
} from '../types/house';
import { getBalconyAreaSqM } from '../utils/balconyGeometry';
import { distance2D, getBoundingBox, polygonAreaSqM } from '../utils/geometry';
import { resizeRoomAndWalls } from '../utils/roomResize';
import { formatArea, formatLength, LENGTH_UNIT_LABELS, parseLengthInput } from '../utils/units';
import { LengthInput } from './LengthInput';
import { CopyToFloorAboveControl } from './CopyToFloorAboveControl';

interface RoomsRightInspectorProps {
  selectedWallId: string | null;
  setSelectedWallId: (id: string | null) => void;
  selectedRoomId: string | null;
  setSelectedRoomId: (id: string | null) => void;
  selectedOpeningId: string | null;
  setSelectedOpeningId: (id: string | null) => void;
  selectedStairId: string | null;
  setSelectedStairId: (id: string | null) => void;
  selectedBalconyId?: string | null;
  setSelectedBalconyId?: (id: string | null) => void;
  onOpenStairCatalogue: () => void;
  onOpenDoorLibrary?: () => void;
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
  selectedBalconyId,
  setSelectedBalconyId,
  onOpenStairCatalogue,
  onOpenDoorLibrary,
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
    addBalcony,
    updateBalcony,
    duplicateBalcony,
    deleteBalcony,
    addBalconyDoor,
    pushHistory,
  } = useHouseStore();

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const { units } = project;

  const selectedWall = floor.walls.find((w) => w.id === selectedWallId) ?? null;
  const selectedRoom = floor.rooms.find((r) => r.id === selectedRoomId) ?? null;
  const selectedOpening = floor.openings.find((o) => o.id === selectedOpeningId) ?? null;
  const selectedStair = floor.stairs.find((s) => s.id === selectedStairId) ?? null;
  const selectedBalcony =
    (floor.balconies ?? []).find((b) => b.id === selectedBalconyId) ?? null;
  const [balconyTab, setBalconyTab] = useState<'shape' | 'railing' | 'floor'>('shape');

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

  if (!selectedWall && !selectedRoom && !selectedOpening && !selectedStair && !selectedBalcony) {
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
          <CopyToFloorAboveControl
            kind="wall"
            objectId={selectedWall.id}
            objectLabel={selectedWall.name || 'Wall Segment'}
            summaryText={`Length: ${formatLength(distance2D(selectedWall.start, selectedWall.end), units.length)} • Thickness: ${formatLength(selectedWall.thicknessM, units.length)}`}
          />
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
          {roomBox && (
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => {
                const cx = (roomBox.minX + roomBox.maxX) / 2;
                const cy = (roomBox.minY + roomBox.maxY) / 2;
                const plotCx = project.plot.widthM / 2;
                const plotCy = project.plot.lengthM / 2;
                const dx = cx - plotCx;
                const dy = cy - plotCy;
                let pos: Point2D;
                let rotationDeg = 0;
                let widthM = Math.min(3.2, Math.max(1.6, roomBox.width * 0.78));

                if (Math.abs(dy) >= Math.abs(dx)) {
                  if (dy >= 0) {
                    pos = { x: cx, y: roomBox.maxY };
                    rotationDeg = 0;
                  } else {
                    pos = { x: cx, y: roomBox.minY };
                    rotationDeg = 180;
                  }
                } else {
                  widthM = Math.min(3.2, Math.max(1.6, roomBox.height * 0.78));
                  if (dx >= 0) {
                    pos = { x: roomBox.maxX, y: cy };
                    rotationDeg = -90;
                  } else {
                    pos = { x: roomBox.minX, y: cy };
                    rotationDeg = 90;
                  }
                }

                const newId = addBalcony({
                  name: `${selectedRoom.name} Balcony`,
                  position: pos,
                  rotationDeg,
                  widthM: Number(widthM.toFixed(2)),
                  depthM: 1.4,
                });
                if (newId) {
                  addBalconyDoor(newId);
                  setSelectedRoomId(null);
                  setSelectedBalconyId?.(newId);
                }
              }}
            >
              <DoorOpen size={14} /> Add Balcony to Room
            </button>
          )}
          <CopyToFloorAboveControl
            kind="room"
            objectId={selectedRoom.id}
            objectLabel={selectedRoom.name}
            summaryText={`Area: ${formatArea(polygonAreaSqM(selectedRoom.vertices), units.area)}`}
          />
        </section>
      )}

      {selectedOpening && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">
              {selectedOpening.type === 'door'
                ? selectedOpening.doorConfig?.category === 'outer_gate'
                  ? 'Outer Gate Properties'
                  : selectedOpening.doorConfig?.category === 'exterior'
                    ? 'Exterior Door Properties'
                    : 'Door Properties'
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
              minM={selectedOpening.doorConfig?.category === 'outer_gate' ? 0.5 : 0.4}
              maxM={
                selectedOpening.doorConfig?.category === 'outer_gate'
                  ? Math.max(10, hostWallLen - 0.04)
                  : Math.max(0.5, hostWallLen - 0.06)
              }
              onChangeM={(w) =>
                updateOpening(
                  selectedOpening.id,
                  {
                    widthM: w,
                    offsetM: Math.min(selectedOpening.offsetM, Math.max(0.02, hostWallLen - w - 0.02)),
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
              maxM={
                selectedOpening.doorConfig?.category === 'outer_gate'
                  ? 4.5
                  : floor.heightM - 0.05
              }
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

          {selectedOpening.type === 'door' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
              <div className="field-group">
                <span className="field-label">Name</span>
                <input
                  type="text"
                  className="text-input"
                  value={selectedOpening.name ?? 'Door'}
                  onChange={(e) =>
                    updateOpening(selectedOpening.id, { name: e.target.value }, false)
                  }
                />
              </div>

              {selectedOpening.doorConfig ? (
                <>
                  <div className="field-group">
                    <span className="field-label">
                      Open / Close Preview ({selectedOpening.doorConfig.openPercent ?? 55}%)
                    </span>
                    <input
                      type="range"
                      className="range-input"
                      min={0}
                      max={100}
                      step={5}
                      value={selectedOpening.doorConfig.openPercent ?? 55}
                      onChange={(e) =>
                        updateOpening(
                          selectedOpening.id,
                          {
                            doorConfig: {
                              ...selectedOpening.doorConfig!,
                              openPercent: Number(e.target.value),
                            },
                          },
                          false
                        )
                      }
                    />
                  </div>

                  <div className="grid-2">
                    <div className="field-group">
                      <span className="field-label">Material</span>
                      <select
                        className="unit-select"
                        value={selectedOpening.doorConfig.material}
                        onChange={(e) =>
                          updateOpening(
                            selectedOpening.id,
                            {
                              doorConfig: {
                                ...selectedOpening.doorConfig!,
                                material: e.target.value as DoorGateMaterial,
                              },
                            },
                            true
                          )
                        }
                      >
                        {DOOR_GATE_MATERIALS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field-group">
                      <span className="field-label">Panels</span>
                      <select
                        className="unit-select"
                        value={selectedOpening.doorConfig.panelCount}
                        onChange={(e) =>
                          updateOpening(
                            selectedOpening.id,
                            {
                              doorConfig: {
                                ...selectedOpening.doorConfig!,
                                panelCount: Number(e.target.value) as 1 | 2,
                              },
                            },
                            true
                          )
                        }
                      >
                        <option value={1}>1 Panel (Single)</option>
                        <option value={2}>2 Panels (Double)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid-2">
                    <LengthInput
                      id="insp-door-thick"
                      label="Thickness"
                      valueM={selectedOpening.doorConfig.thicknessM}
                      unit={units.length}
                      minM={0.02}
                      maxM={0.2}
                      onChangeM={(t) =>
                        updateOpening(
                          selectedOpening.id,
                          {
                            doorConfig: { ...selectedOpening.doorConfig!, thicknessM: t },
                          },
                          true
                        )
                      }
                    />
                    <LengthInput
                      id="insp-door-frame"
                      label="Frame Width"
                      valueM={selectedOpening.doorConfig.frameThicknessM}
                      unit={units.length}
                      minM={0.02}
                      maxM={0.25}
                      onChangeM={(ft) =>
                        updateOpening(
                          selectedOpening.id,
                          {
                            doorConfig: { ...selectedOpening.doorConfig!, frameThicknessM: ft },
                          },
                          true
                        )
                      }
                    />
                    <LengthInput
                      id="insp-door-panelw"
                      label="Panel Width"
                      valueM={selectedOpening.doorConfig.panelWidthM}
                      unit={units.length}
                      minM={0.3}
                      maxM={6}
                      onChangeM={(pw) =>
                        updateOpening(
                          selectedOpening.id,
                          {
                            doorConfig: { ...selectedOpening.doorConfig!, panelWidthM: pw },
                          },
                          true
                        )
                      }
                    />
                    <LengthInput
                      id="insp-door-clear"
                      label="Ground Clearance"
                      valueM={selectedOpening.doorConfig.groundClearanceM}
                      unit={units.length}
                      minM={0}
                      maxM={0.3}
                      onChangeM={(gc) =>
                        updateOpening(
                          selectedOpening.id,
                          {
                            doorConfig: { ...selectedOpening.doorConfig!, groundClearanceM: gc },
                          },
                          true
                        )
                      }
                    />
                  </div>

                  <div className="grid-2">
                    <div className="field-group">
                      <span className="field-label">Style</span>
                      <select
                        className="unit-select"
                        value={selectedOpening.doorConfig.style}
                        onChange={(e) =>
                          updateOpening(
                            selectedOpening.id,
                            {
                              doorConfig: {
                                ...selectedOpening.doorConfig!,
                                style: e.target.value as DoorGateConfig['style'],
                              },
                            },
                            true
                          )
                        }
                      >
                        <option value="standard">Standard</option>
                        <option value="sliding">Sliding</option>
                        <option value="folding">Folding</option>
                        <option value="panel">Panel</option>
                        <option value="security">Security</option>
                        <option value="single_panel">Single-Panel Gate</option>
                        <option value="double_panel">Double-Panel Gate</option>
                        <option value="horizontal_slat">Horizontal-Slat</option>
                        <option value="vertical_bar">Vertical-Bar</option>
                        <option value="decorative_iron">Decorative Iron</option>
                        <option value="wooden">Wooden Gate</option>
                        <option value="minimalist">Minimalist</option>
                        <option value="luxury">Luxury</option>
                        <option value="custom">Custom</option>
                      </select>
                    </div>
                    <div className="field-group">
                      <span className="field-label">Color</span>
                      <input
                        type="color"
                        value={selectedOpening.doorConfig.color}
                        onChange={(e) =>
                          updateOpening(
                            selectedOpening.id,
                            {
                              doorConfig: {
                                ...selectedOpening.doorConfig!,
                                color: e.target.value,
                              },
                            },
                            true
                          )
                        }
                      />
                    </div>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  className="btn-secondary icon-text-btn"
                  onClick={() =>
                    updateOpening(
                      selectedOpening.id,
                      { doorConfig: { ...DOOR_GATE_CATALOGUE[0].config } },
                      true
                    )
                  }
                >
                  <Sparkles size={14} /> Enable Custom Door / Gate Options
                </button>
              )}

              {onOpenDoorLibrary && (
                <button
                  type="button"
                  className="btn-primary icon-text-btn"
                  onClick={onOpenDoorLibrary}
                >
                  <DoorOpen size={14} /> Change Door / Gate Style
                </button>
              )}
            </div>
          )}
          <CopyToFloorAboveControl
            kind="opening"
            objectId={selectedOpening.id}
            objectLabel={selectedOpening.name || selectedOpening.type.toUpperCase()}
            summaryText={`${selectedOpening.type} • ${formatLength(selectedOpening.widthM, units.length)} × ${formatLength(selectedOpening.heightM, units.length)}`}
          />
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
          <CopyToFloorAboveControl
            kind="stair"
            objectId={selectedStair.id}
            objectLabel={selectedStair.name || 'Staircase'}
            summaryText={`${selectedStair.type} • ${formatLength(selectedStair.widthM, units.length)} × ${formatLength(selectedStair.lengthM, units.length)}`}
          />
        </section>
      )}

      {selectedBalcony && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">{selectedBalcony.name}</h3>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="icon-btn"
                title={selectedBalcony.locked ? 'Unlock Balcony' : 'Lock Balcony'}
                onClick={() =>
                  updateBalcony(selectedBalcony.id, { locked: !selectedBalcony.locked }, true)
                }
              >
                {selectedBalcony.locked ? <Lock size={14} /> : <Unlock size={14} />}
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Delete Balcony"
                onClick={() => {
                  deleteBalcony(selectedBalcony.id);
                  setSelectedBalconyId?.(null);
                }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div className="segmented" style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={`seg-btn ${balconyTab === 'shape' ? 'active' : ''}`}
              onClick={() => setBalconyTab('shape')}
            >
              Shape & Size
            </button>
            <button
              type="button"
              className={`seg-btn ${balconyTab === 'railing' ? 'active' : ''}`}
              onClick={() => setBalconyTab('railing')}
            >
              Railing
            </button>
            <button
              type="button"
              className={`seg-btn ${balconyTab === 'floor' ? 'active' : ''}`}
              onClick={() => setBalconyTab('floor')}
            >
              Floor & Extras
            </button>
          </div>

          {balconyTab === 'shape' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="field-group">
                <label className="field-label">Balcony Name</label>
                <input
                  type="text"
                  className="text-input"
                  value={selectedBalcony.name}
                  onChange={(e) => updateBalcony(selectedBalcony.id, { name: e.target.value }, false)}
                />
              </div>

              <div className="field-group">
                <label className="field-label">Shape</label>
                <select
                  className="text-input"
                  value={selectedBalcony.shape}
                  onChange={(e) =>
                    updateBalcony(
                      selectedBalcony.id,
                      { shape: e.target.value as BalconyShape },
                      true
                    )
                  }
                >
                  <option value="rect">Rectangular</option>
                  <option value="square">Square</option>
                  <option value="l_shape">L-Shaped</option>
                  <option value="curved">Curved</option>
                  <option value="semi_circular">Semi-Circular</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div className="grid-2">
                <LengthInput
                  label="Width"
                  valueM={selectedBalcony.widthM}
                  unit={units.length}
                  minM={0.6}
                  maxM={20}
                  onChangeM={(w) => updateBalcony(selectedBalcony.id, { widthM: w }, true)}
                />
                <LengthInput
                  label="Depth"
                  valueM={selectedBalcony.depthM}
                  unit={units.length}
                  minM={0.5}
                  maxM={12}
                  onChangeM={(d) => updateBalcony(selectedBalcony.id, { depthM: d }, true)}
                />
              </div>

              <div className="grid-2">
                <LengthInput
                  label="Slab Thickness"
                  valueM={selectedBalcony.floorThicknessM}
                  unit={units.length}
                  minM={0.08}
                  maxM={0.6}
                  onChangeM={(t) => updateBalcony(selectedBalcony.id, { floorThicknessM: t }, true)}
                />
                <LengthInput
                  label="Wall Offset"
                  valueM={selectedBalcony.wallOffsetM}
                  unit={units.length}
                  minM={-1}
                  maxM={3}
                  onChangeM={(o) => updateBalcony(selectedBalcony.id, { wallOffsetM: o }, true)}
                />
              </div>

              <div className="label-row">
                <span className="muted-text">Area</span>
                <strong>{formatArea(getBalconyAreaSqM(selectedBalcony), units.area)}</strong>
              </div>

              <div className="btn-row">
                <button
                  type="button"
                  className="btn-secondary icon-text-btn"
                  onClick={() =>
                    updateBalcony(
                      selectedBalcony.id,
                      { rotationDeg: (selectedBalcony.rotationDeg + 90) % 360 },
                      true
                    )
                  }
                >
                  <RotateCw size={14} /> Rotate 90°
                </button>
                <button
                  type="button"
                  className="btn-secondary icon-text-btn"
                  onClick={() => {
                    const nid = duplicateBalcony(selectedBalcony.id);
                    if (nid) setSelectedBalconyId?.(nid);
                  }}
                >
                  <Copy size={14} /> Duplicate
                </button>
              </div>
            </div>
          )}

          {balconyTab === 'railing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="field-group">
                <label className="field-label">Railing Style</label>
                <select
                  className="text-input"
                  value={selectedBalcony.railing.style}
                  onChange={(e) =>
                    updateBalcony(
                      selectedBalcony.id,
                      {
                        railing: {
                          ...selectedBalcony.railing,
                          style: e.target.value as BalconyRailingStyle,
                        },
                      },
                      true
                    )
                  }
                >
                  <option value="modern_glass">Modern Glass Railing</option>
                  <option value="frameless_glass">Frameless Glass Railing</option>
                  <option value="stainless_steel">Stainless Steel Railing</option>
                  <option value="horizontal_bars">Horizontal Metal Bars</option>
                  <option value="vertical_bars">Vertical Metal Bars</option>
                  <option value="wooden">Wooden Railing</option>
                  <option value="concrete_parapet">Concrete Parapet Railing</option>
                  <option value="decorative_iron">Decorative Iron Railing</option>
                  <option value="minimalist">Minimalist Railing</option>
                  <option value="custom">Custom Railing</option>
                </select>
              </div>

              <div className="grid-2">
                <LengthInput
                  label="Height"
                  valueM={selectedBalcony.railing.heightM}
                  unit={units.length}
                  minM={0.6}
                  maxM={1.8}
                  onChangeM={(h) =>
                    updateBalcony(
                      selectedBalcony.id,
                      { railing: { ...selectedBalcony.railing, heightM: h } },
                      true
                    )
                  }
                />
                <LengthInput
                  label="Thickness"
                  valueM={selectedBalcony.railing.thicknessM}
                  unit={units.length}
                  minM={0.02}
                  maxM={0.35}
                  onChangeM={(t) =>
                    updateBalcony(
                      selectedBalcony.id,
                      { railing: { ...selectedBalcony.railing, thicknessM: t } },
                      true
                    )
                  }
                />
              </div>

              <div className="field-group">
                <label className="field-label">Railing Color</label>
                <input
                  type="color"
                  value={selectedBalcony.railing.color}
                  onChange={(e) =>
                    updateBalcony(
                      selectedBalcony.id,
                      { railing: { ...selectedBalcony.railing, color: e.target.value } },
                      true
                    )
                  }
                />
              </div>

              {(selectedBalcony.railing.style === 'modern_glass' ||
                selectedBalcony.railing.style === 'frameless_glass') && (
                <div className="field-group">
                  <label className="field-label">
                    Glass Opacity ({Math.round(selectedBalcony.railing.glassOpacity * 100)}%)
                  </label>
                  <input
                    type="range"
                    min={0.15}
                    max={0.85}
                    step={0.05}
                    value={selectedBalcony.railing.glassOpacity}
                    onChange={(e) =>
                      updateBalcony(
                        selectedBalcony.id,
                        {
                          railing: {
                            ...selectedBalcony.railing,
                            glassOpacity: Number(e.target.value),
                          },
                        },
                        false
                      )
                    }
                  />
                </div>
              )}

              {(selectedBalcony.railing.style === 'horizontal_bars' ||
                selectedBalcony.railing.style === 'vertical_bars' ||
                selectedBalcony.railing.style === 'decorative_iron' ||
                selectedBalcony.railing.style === 'custom') && (
                <div className="grid-2">
                  <div className="field-group">
                    <label className="field-label">Bar Count</label>
                    <input
                      type="number"
                      className="text-input"
                      min={1}
                      max={12}
                      value={selectedBalcony.railing.barCount}
                      onChange={(e) =>
                        updateBalcony(
                          selectedBalcony.id,
                          {
                            railing: {
                              ...selectedBalcony.railing,
                              barCount: Math.max(1, Number(e.target.value) || 3),
                            },
                          },
                          true
                        )
                      }
                    />
                  </div>
                  <LengthInput
                    label="Bar Spacing"
                    valueM={selectedBalcony.railing.barSpacingM}
                    unit={units.length}
                    minM={0.06}
                    maxM={0.4}
                    onChangeM={(sp) =>
                      updateBalcony(
                        selectedBalcony.id,
                        { railing: { ...selectedBalcony.railing, barSpacingM: sp } },
                        true
                      )
                    }
                  />
                </div>
              )}

              <div className="grid-2">
                <div className="field-group">
                  <label className="field-label">Handrail</label>
                  <select
                    className="text-input"
                    value={selectedBalcony.railing.handrailStyle}
                    onChange={(e) =>
                      updateBalcony(
                        selectedBalcony.id,
                        {
                          railing: {
                            ...selectedBalcony.railing,
                            handrailStyle: e.target.value as 'round' | 'square' | 'flat',
                          },
                        },
                        true
                      )
                    }
                  >
                    <option value="flat">Flat</option>
                    <option value="square">Square</option>
                    <option value="round">Round</option>
                  </select>
                </div>
                <div className="field-group">
                  <label className="field-label">Posts</label>
                  <select
                    className="text-input"
                    value={selectedBalcony.railing.postStyle}
                    onChange={(e) =>
                      updateBalcony(
                        selectedBalcony.id,
                        {
                          railing: {
                            ...selectedBalcony.railing,
                            postStyle: e.target.value as 'round' | 'square' | 'minimal',
                          },
                        },
                        true
                      )
                    }
                  >
                    <option value="square">Square</option>
                    <option value="round">Round</option>
                    <option value="minimal">Minimal</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label">Railing Edges (Open / Closed)</label>
                <div className="grid-2" style={{ gap: 6 }}>
                  {(['front', 'left', 'right', 'back'] as const).map((edgeKey) => (
                    <label
                      key={edgeKey}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}
                    >
                      <input
                        type="checkbox"
                        checked={selectedBalcony.railing.edges[edgeKey]}
                        onChange={(e) =>
                          updateBalcony(
                            selectedBalcony.id,
                            {
                              railing: {
                                ...selectedBalcony.railing,
                                edges: {
                                  ...selectedBalcony.railing.edges,
                                  [edgeKey]: e.target.checked,
                                },
                              },
                            },
                            true
                          )
                        }
                      />
                      <span style={{ textTransform: 'capitalize' }}>{edgeKey}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {balconyTab === 'floor' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="field-group">
                <label className="field-label">Floor Material</label>
                <select
                  className="text-input"
                  value={selectedBalcony.floor.material}
                  onChange={(e) =>
                    updateBalcony(
                      selectedBalcony.id,
                      {
                        floor: {
                          ...selectedBalcony.floor,
                          material: e.target.value as BalconyFloorMaterial,
                        },
                      },
                      true
                    )
                  }
                >
                  <option value="ceramic_tiles">Ceramic Tiles</option>
                  <option value="marble">Marble</option>
                  <option value="granite">Granite</option>
                  <option value="wooden_decking">Wooden Decking</option>
                  <option value="concrete">Concrete</option>
                  <option value="outdoor_stone">Outdoor Stone</option>
                  <option value="custom">Custom</option>
                </select>
              </div>

              <div className="grid-2">
                <div className="field-group">
                  <label className="field-label">Floor Color</label>
                  <input
                    type="color"
                    value={selectedBalcony.floor.color}
                    onChange={(e) =>
                      updateBalcony(
                        selectedBalcony.id,
                        { floor: { ...selectedBalcony.floor, color: e.target.value } },
                        true
                      )
                    }
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Finish</label>
                  <select
                    className="text-input"
                    value={selectedBalcony.floor.finish}
                    onChange={(e) =>
                      updateBalcony(
                        selectedBalcony.id,
                        {
                          floor: {
                            ...selectedBalcony.floor,
                            finish: e.target.value as 'matte' | 'glossy' | 'textured',
                          },
                        },
                        true
                      )
                    }
                  >
                    <option value="textured">Textured</option>
                    <option value="matte">Matte</option>
                    <option value="glossy">Glossy</option>
                  </select>
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={Boolean(selectedBalcony.hasPergola)}
                  onChange={(e) =>
                    updateBalcony(selectedBalcony.id, { hasPergola: e.target.checked }, true)
                  }
                />
                Include Overhead Pergola
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                <input
                  type="checkbox"
                  checked={Boolean(selectedBalcony.hasPrivacyScreen)}
                  onChange={(e) =>
                    updateBalcony(selectedBalcony.id, { hasPrivacyScreen: e.target.checked }, true)
                  }
                />
                Include Privacy Screen
              </label>

              {selectedBalcony.hasPrivacyScreen && (
                <div className="field-group">
                  <label className="field-label">Privacy Screen Side</label>
                  <select
                    className="text-input"
                    value={selectedBalcony.privacySide ?? 'left'}
                    onChange={(e) =>
                      updateBalcony(
                        selectedBalcony.id,
                        { privacySide: e.target.value as 'left' | 'right' },
                        true
                      )
                    }
                  >
                    <option value="left">Left</option>
                    <option value="right">Right</option>
                  </select>
                </div>
              )}

              <button
                type="button"
                className="btn-primary icon-text-btn"
                onClick={() => addBalconyDoor(selectedBalcony.id)}
              >
                <DoorOpen size={14} /> Add Balcony Access Door
              </button>
            </div>
          )}
          <CopyToFloorAboveControl
            kind="balcony"
            objectId={selectedBalcony.id}
            objectLabel={selectedBalcony.name}
            summaryText={`${selectedBalcony.shape} • ${formatLength(selectedBalcony.widthM, units.length)} × ${formatLength(selectedBalcony.depthM, units.length)} • ${selectedBalcony.railing.style}`}
          />
        </section>
      )}
    </div>
  );
}
