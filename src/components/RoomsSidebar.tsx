import { useEffect, useState } from 'react';
import {
  AppWindow,
  Copy,
  DoorOpen,
  Footprints,
  HelpCircle,
  Layers,
  Magnet,
  Minus,
  MousePointer,
  PenTool,
  Redo2,
  RotateCw,
  Ruler,
  Sparkles,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';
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
import { distance2D, getBuildableRect, polygonAreaSqM } from '../utils/geometry';
import { buildExactRoomVertices } from '../utils/roomResize';
import { formatArea, LENGTH_UNIT_LABELS, parseLengthInput } from '../utils/units';
import { LengthInput } from './LengthInput';
import { CopyRoomToFloorAboveControl } from './CopyRoomToFloorAboveControl';

export type DrawTool =
  | 'select'
  | 'rect_room'
  | 'wall'
  | 'freehand'
  | 'door'
  | 'window'
  | 'opening'
  | 'stair';

interface RoomsSidebarProps {
  tool: DrawTool;
  setTool: (tool: DrawTool) => void;
  snapEnabled: boolean;
  setSnapEnabled: (v: boolean) => void;
  wallKind: 'outer' | 'inner';
  setWallKind: (v: 'outer' | 'inner') => void;
  selectedWallId: string | null;
  setSelectedWallId: (id: string | null) => void;
  selectedRoomId: string | null;
  setSelectedRoomId: (id: string | null) => void;
  selectedOpeningId: string | null;
  setSelectedOpeningId: (id: string | null) => void;
  selectedStairId: string | null;
  setSelectedStairId: (id: string | null) => void;
  onOpenStairCatalogue?: () => void;
  onOpenDoorLibrary?: () => void;
  onSelectBalcony?: (id: string | null) => void;
  onRoomPreview?: (vertices: Point2D[] | null) => void;
}

export function RoomsSidebar({
  tool,
  setTool,
  snapEnabled,
  setSnapEnabled,
  wallKind,
  setWallKind,
  selectedWallId,
  setSelectedWallId,
  selectedRoomId,
  setSelectedRoomId,
  selectedOpeningId,
  setSelectedOpeningId,
  selectedStairId,
  setSelectedStairId,
  onOpenStairCatalogue,
  onOpenDoorLibrary,
  onSelectBalcony,
  onRoomPreview,
}: RoomsSidebarProps) {
  const {
    project,
    showTips,
    undoStack,
    redoStack,
    undo,
    redo,
    setActiveFloor,
    setActiveFloorHeight,
    setLengthUnit,
    addRoomWithWalls,
    copyFloorAbove,
    updateWall,
    deleteWall,
    renameRoom,
    deleteRoom,
    updateOpening,
    deleteOpening,
    updateStair,
    deleteStair,
    addBalcony,
    pushHistory,
  } = useHouseStore();

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const { units } = project;

  // Exact Room Creation state
  const [exactOpen, setExactOpen] = useState(false);
  const [exactShape, setExactShape] = useState<'rect' | 'square' | 'l_shape' | 'custom'>('rect');
  const [exactName, setExactName] = useState('');
  const [exactWidth, setExactWidth] = useState('4');
  const [exactLength, setExactLength] = useState('5');
  const [exactHeight, setExactHeight] = useState('3');
  const [exactCustomText, setExactCustomText] = useState('0,0; 4,0; 4,3; 2,3; 2,5; 0,5');
  const [exactError, setExactError] = useState<string | null>(null);

  const computeExactVertices = (): Point2D[] | null => {
    const buildable = getBuildableRect(project.plot);
    const origin = {
      x: Number(Math.max(0.5, buildable.x).toFixed(2)),
      y: Number(Math.max(0.5, buildable.y).toFixed(2)),
    };

    if (exactShape === 'custom') {
      const pairs = exactCustomText
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);
      const pts: Point2D[] = [];
      for (const pair of pairs) {
        const [xs, ys] = pair.split(',').map((v) => v.trim());
        const xm = parseLengthInput(xs ?? '', units.length);
        const ym = parseLengthInput(ys ?? '', units.length);
        if (xm === null || ym === null) return null;
        pts.push({ x: origin.x + xm, y: origin.y + ym });
      }
      return pts.length >= 3 ? pts : null;
    }

    const wM = parseLengthInput(exactWidth, units.length);
    const lM = exactShape === 'square' ? wM : parseLengthInput(exactLength, units.length);
    if (!wM || !lM || wM < 0.5 || lM < 0.5 || wM > 100 || lM > 100) {
      return null;
    }
    return buildExactRoomVertices(origin, exactShape, wM, lM);
  };

  useEffect(() => {
    if (!exactOpen) {
      onRoomPreview?.(null);
      return;
    }
    const verts = computeExactVertices();
    onRoomPreview?.(verts);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exactOpen, exactShape, exactWidth, exactLength, exactCustomText, units.length]);

  const handleCreateExactRoom = () => {
    const verts = computeExactVertices();
    if (!verts) {
      setExactError('Enter valid positive dimensions (0.5 m to 100 m).');
      return;
    }
    const hM = parseLengthInput(exactHeight, units.length);
    if (hM !== null && (hM < 2.1 || hM > 6)) {
      setExactError('Height must be between 2.1 m and 6 m.');
      return;
    }
    if (hM !== null) {
      setActiveFloorHeight(hM);
    }
    const id = addRoomWithWalls(verts, exactName.trim() || undefined, wallKind === 'outer');
    setExactError(null);
    setExactOpen(false);
    onRoomPreview?.(null);
    setSelectedWallId(null);
    setSelectedOpeningId(null);
    setSelectedStairId(null);
    setSelectedRoomId(id);
    setTool('select');
  };

  const selectedWall = floor.walls.find((w) => w.id === selectedWallId) ?? null;
  const selectedRoom = floor.rooms.find((r) => r.id === selectedRoomId) ?? null;
  const selectedOpening = floor.openings.find((o) => o.id === selectedOpeningId) ?? null;
  const selectedStair = floor.stairs.find((s) => s.id === selectedStairId) ?? null;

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

  return (
    <div className="panel-scroll">
      {showTips && (
        <div className="tip-box">
          <HelpCircle size={16} />
          <span>
            Draw rooms or walls, then click any wall with <strong>Door</strong> or{' '}
            <strong>Window</strong> to place openings. Use <strong>Select / Move</strong> to drag
            or resize items.
          </span>
        </div>
      )}

      {/* Undo / Redo + Snap */}
      <div className="btn-row">
        <button
          type="button"
          className="btn-secondary icon-text-btn"
          onClick={undo}
          disabled={undoStack.length === 0}
          title="Undo"
        >
          <Undo2 size={15} /> Undo
        </button>
        <button
          type="button"
          className="btn-secondary icon-text-btn"
          onClick={redo}
          disabled={redoStack.length === 0}
          title="Redo"
        >
          <Redo2 size={15} /> Redo
        </button>
        <button
          type="button"
          className={`btn-secondary icon-text-btn ${snapEnabled ? 'btn-active-outline' : ''}`}
          onClick={() => setSnapEnabled(!snapEnabled)}
          title="Toggle Snap to Grid, Corners & Walls"
        >
          <Magnet size={15} /> Snap
        </button>
      </div>

      {/* Drawing Tools */}
      <section className="card">
        <h3 className="card-title">Drawing Tools</h3>
        <div className="tool-grid">
          <button
            type="button"
            className={`tool-btn ${tool === 'select' ? 'active' : ''}`}
            onClick={() => setTool('select')}
          >
            <MousePointer size={18} />
            <span>Select / Move</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'rect_room' ? 'active' : ''}`}
            onClick={() => setTool('rect_room')}
          >
            <Square size={18} />
            <span>Room (Rect)</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'wall' ? 'active' : ''}`}
            onClick={() => setTool('wall')}
          >
            <Minus size={18} />
            <span>Single Wall</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'freehand' ? 'active' : ''}`}
            onClick={() => setTool('freehand')}
          >
            <PenTool size={18} />
            <span>Freehand</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'door' ? 'active' : ''}`}
            onClick={() => setTool('door')}
          >
            <DoorOpen size={18} />
            <span>Door</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'window' ? 'active' : ''}`}
            onClick={() => setTool('window')}
          >
            <AppWindow size={18} />
            <span>Window</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'opening' ? 'active' : ''}`}
            onClick={() => setTool('opening')}
          >
            <Minus size={18} />
            <span>Opening</span>
          </button>
          <button
            type="button"
            className={`tool-btn ${tool === 'stair' ? 'active' : ''}`}
            onClick={() => setTool('stair')}
          >
            <Footprints size={18} />
            <span>Stairs</span>
          </button>
        </div>

        <button
          type="button"
          className="btn-secondary icon-text-btn"
          onClick={() => onOpenDoorLibrary?.()}
        >
          <DoorOpen size={15} /> Browse Doors &amp; Outer Gates
        </button>

        <button
          type="button"
          className="btn-secondary icon-text-btn"
          onClick={() => onOpenStairCatalogue?.()}
        >
          <Sparkles size={15} /> Browse 50+ Staircase Styles
        </button>

        <button
          type="button"
          className="btn-secondary icon-text-btn"
          onClick={() => {
            const id = addBalcony();
            if (id) {
              setSelectedWallId(null);
              setSelectedRoomId(null);
              setSelectedOpeningId(null);
              setSelectedStairId(null);
              onSelectBalcony?.(id);
              setTool('select');
            }
          }}
        >
          <Layers size={15} /> Add Balcony
        </button>

        <button
          type="button"
          className={`btn-secondary icon-text-btn ${exactOpen ? 'btn-active-outline' : ''}`}
          onClick={() => setExactOpen((v) => !v)}
        >
          <Ruler size={15} /> Create Room by Exact Size
        </button>

        {exactOpen && (
          <div className="sub-card">
            <div className="label-row">
              <strong style={{ fontSize: 12 }}>Exact Room Dimensions</strong>
              <select
                className="unit-select"
                style={{ minHeight: 28, fontSize: 11.5, padding: '2px 6px' }}
                value={units.length}
                onChange={(e) => setLengthUnit(e.target.value as LengthUnit)}
                aria-label="Room dimension unit"
              >
                {(['m', 'cm', 'ft_dec', 'ft_in'] as LengthUnit[]).map((u) => (
                  <option key={u} value={u}>
                    {LENGTH_UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
            </div>

            <div className="segmented-control">
              {(
                [
                  { id: 'rect', label: 'Rect' },
                  { id: 'square', label: 'Square' },
                  { id: 'l_shape', label: 'L-Shape' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  className={`seg-btn ${exactShape === sh.id ? 'active' : ''}`}
                  style={{ minHeight: 28, fontSize: 11.5 }}
                  onClick={() => setExactShape(sh.id)}
                >
                  {sh.label}
                </button>
              ))}
            </div>

            <div className="field-group">
              <span className="field-label">Room Name (optional)</span>
              <input
                type="text"
                className="text-input"
                style={{ minHeight: 32, fontSize: 12.5 }}
                value={exactName}
                onChange={(e) => setExactName(e.target.value)}
                placeholder="e.g. Master Bedroom"
              />
            </div>

            {exactShape === 'custom' ? (
              <div className="field-group">
                <span className="field-label">Vertices (x,y; x,y in {LENGTH_UNIT_LABELS[units.length]})</span>
                <input
                  type="text"
                  className="text-input"
                  style={{ minHeight: 32, fontSize: 12 }}
                  value={exactCustomText}
                  onChange={(e) => setExactCustomText(e.target.value)}
                />
              </div>
            ) : (
              <div className="grid-2">
                <div className="field-group">
                  <span className="field-label">Width ({LENGTH_UNIT_LABELS[units.length]})</span>
                  <input
                    type="text"
                    className="text-input"
                    style={{ minHeight: 32, fontSize: 12.5 }}
                    value={exactWidth}
                    onChange={(e) => setExactWidth(e.target.value)}
                    aria-label="Exact room width"
                  />
                </div>
                {exactShape !== 'square' && (
                  <div className="field-group">
                    <span className="field-label">Length ({LENGTH_UNIT_LABELS[units.length]})</span>
                    <input
                      type="text"
                      className="text-input"
                      style={{ minHeight: 32, fontSize: 12.5 }}
                      value={exactLength}
                      onChange={(e) => setExactLength(e.target.value)}
                      aria-label="Exact room length"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="field-group">
              <span className="field-label">Room Height ({LENGTH_UNIT_LABELS[units.length]})</span>
              <input
                type="text"
                className="text-input"
                style={{ minHeight: 32, fontSize: 12.5 }}
                value={exactHeight}
                onChange={(e) => setExactHeight(e.target.value)}
                aria-label="Exact room height"
              />
            </div>

            {exactError && <span className="field-error">{exactError}</span>}

            <div className="btn-row">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setExactOpen(false);
                  setExactError(null);
                  onRoomPreview?.(null);
                }}
              >
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={handleCreateExactRoom}>
                Create Room
              </button>
            </div>
          </div>
        )}

        {(tool === 'rect_room' || tool === 'wall' || tool === 'freehand') && (
          <div className="field-group">
            <span className="field-label">New Wall Type</span>
            <div className="segmented-control">
              <button
                type="button"
                className={`seg-btn ${wallKind === 'outer' ? 'active' : ''}`}
                onClick={() => setWallKind('outer')}
              >
                Outer Wall
              </button>
              <button
                type="button"
                className={`seg-btn ${wallKind === 'inner' ? 'active' : ''}`}
                onClick={() => setWallKind('inner')}
              >
                Inner Wall
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Floor Switcher */}
      <section className="card">
        <h3 className="card-title">
          <Layers size={16} /> Floors
        </h3>
        <div className="btn-row wrap">
          {project.floors.map((f, idx) => (
            <button
              key={f.id}
              type="button"
              className={`chip-btn ${idx === project.activeFloorIndex ? 'active' : ''}`}
              onClick={() => {
                setSelectedWallId(null);
                setSelectedRoomId(null);
                setSelectedOpeningId(null);
                setSelectedStairId(null);
                setActiveFloor(idx);
              }}
            >
              {f.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn-secondary icon-text-btn"
          onClick={copyFloorAbove}
          disabled={project.activeFloorIndex >= 4}
          title="Copy walls and rooms to the floor above"
        >
          <Copy size={15} /> Copy Floor to Floor Above
        </button>
      </section>

      {/* Selected Opening Inspector */}
      {selectedOpening && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">
              Selected {selectedOpening.type === 'door' ? 'Door' : selectedOpening.type === 'window' ? 'Window' : 'Opening'}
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
              <Trash2 size={15} />
            </button>
          </div>
          <div className="grid-2">
            <LengthInput
              id="op-width"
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
              id="op-height"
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
              id="op-sill"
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
        </section>
      )}

      {/* Selected Stair Inspector */}
      {selectedStair && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">Selected Stairs</h3>
            <button
              type="button"
              className="danger-icon-btn"
              onClick={() => {
                deleteStair(selectedStair.id);
                setSelectedStairId(null);
              }}
              title="Delete stairs"
            >
              <Trash2 size={15} />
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
              id="stair-width"
              label="Width"
              valueM={selectedStair.widthM}
              unit={units.length}
              minM={0.6}
              maxM={4}
              onChangeM={(w) => updateStair(selectedStair.id, { widthM: w }, true)}
            />
            <LengthInput
              id="stair-length"
              label="Length"
              valueM={selectedStair.lengthM}
              unit={units.length}
              minM={1.2}
              maxM={8}
              onChangeM={(l) => updateStair(selectedStair.id, { lengthM: l }, true)}
            />
          </div>
          <button
            type="button"
            className="btn-secondary icon-text-btn"
            onClick={() =>
              updateStair(selectedStair.id, { rotationDeg: (selectedStair.rotationDeg + 90) % 360 }, true)
            }
          >
            <RotateCw size={15} /> Rotate 90°
          </button>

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

          <div className="field-group">
            <span className="field-label">Color</span>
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
                aria-label="Custom stair color"
              />
            </div>
          </div>

          <button
            type="button"
            className="btn-primary icon-text-btn"
            onClick={() => onOpenStairCatalogue?.()}
          >
            <Sparkles size={15} /> Change Staircase Style
          </button>
        </section>
      )}

      {/* Selected Wall Inspector */}
      {selectedWall && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">Selected Wall</h3>
            <button
              type="button"
              className="danger-icon-btn"
              onClick={() => {
                deleteWall(selectedWall.id);
                setSelectedWallId(null);
              }}
              title="Delete wall"
            >
              <Trash2 size={15} />
            </button>
          </div>
          <LengthInput
            id="selected-wall-len"
            label="Wall Length (exact)"
            valueM={distance2D(selectedWall.start, selectedWall.end)}
            unit={units.length}
            minM={0.2}
            maxM={100}
            onChangeM={resizeSelectedWall}
          />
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
        </section>
      )}

      {/* Selected Room Inspector */}
      {selectedRoom && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">Selected Room</h3>
            <button
              type="button"
              className="danger-icon-btn"
              onClick={() => {
                deleteRoom(selectedRoom.id);
                setSelectedRoomId(null);
              }}
              title="Remove room label"
            >
              <Trash2 size={15} />
            </button>
          </div>
          <div className="field-group">
            <label htmlFor="room-name-input" className="field-label">
              Room Name
            </label>
            <input
              id="room-name-input"
              type="text"
              className="text-input"
              value={selectedRoom.name}
              onChange={(e) => renameRoom(selectedRoom.id, e.target.value)}
            />
          </div>
          <div className="muted-text">
            Area: <strong>{formatArea(polygonAreaSqM(selectedRoom.vertices), units.area)}</strong>
          </div>
          <CopyRoomToFloorAboveControl room={selectedRoom} />
        </section>
      )}

      {/* Rooms List */}
      <section className="card">
        <h3 className="card-title">Rooms on {floor.name} ({floor.rooms.length})</h3>
        {floor.rooms.length === 0 ? (
          <p className="muted-text">
            Use <strong>Room (Rect)</strong> or <strong>Freehand</strong> to draw your first room.
          </p>
        ) : (
          <div className="room-list">
            {floor.rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                className={`room-list-item ${r.id === selectedRoomId ? 'active' : ''}`}
                onClick={() => {
                  setSelectedWallId(null);
                  setSelectedOpeningId(null);
                  setSelectedStairId(null);
                  setSelectedRoomId(r.id);
                  setTool('select');
                }}
              >
                <span className="room-item-name">{r.name}</span>
                <span className="room-item-area">
                  {formatArea(polygonAreaSqM(r.vertices), units.area)}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
