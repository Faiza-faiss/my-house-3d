import {
  Eye,
  EyeOff,
  Footprints,
  HelpCircle,
  Home,
  Layers,
  LogOut,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Tag,
} from 'lucide-react';
import { useHouseStore } from '../store/useHouseStore';
import { polygonAreaSqM } from '../utils/geometry';
import { formatArea } from '../utils/units';
import { CopyRoomToFloorAboveControl } from './CopyRoomToFloorAboveControl';
import { LengthInput } from './LengthInput';

export type FloorViewLevel = 'all' | 'terrace' | number;
export type CameraPreset = 'perspective' | 'top' | 'front' | 'side';

export interface View3DOptions {
  lighting: 'day' | 'night';
  lookInside: boolean;
  selectedLevel: FloorViewLevel;
  showRoof: boolean;
  hideNearWalls: boolean;
  showRoomLabels: boolean;
  showFurniture: boolean;
  cameraPreset: CameraPreset;
  walkMode: boolean;
  performanceMode?: 'balanced' | 'high_fps';
  showPerfHud?: boolean;
}

interface View3DSidebarProps {
  options: View3DOptions;
  setOptions: React.Dispatch<React.SetStateAction<View3DOptions>>;
  onResetCamera: () => void;
  onExitToOutside: () => void;
  selectedRoomId?: string | null;
  setSelectedRoomId?: (id: string | null) => void;
}

export function View3DSidebar({
  options,
  setOptions,
  onResetCamera,
  onExitToOutside,
  selectedRoomId,
  setSelectedRoomId,
}: View3DSidebarProps) {
  const { project, showTips, setActiveFloor, setCompoundWall, setFloorRoof } = useHouseStore();
  const { plot, units, floors, activeFloorIndex } = project;
  const activeFloor = floors[activeFloorIndex] ?? floors[0];
  const selectedRoom = activeFloor.rooms.find((r) => r.id === selectedRoomId) ?? null;
  const topFloorIdx = floors.length - 1;
  const topFloor = floors[topFloorIdx] ?? floors[0];

  const selectLevel = (level: FloorViewLevel) => {
    if (typeof level === 'number') {
      setActiveFloor(level);
      setOptions((o) => ({
        ...o,
        selectedLevel: level,
        lookInside: true,
      }));
    } else if (level === 'terrace') {
      setOptions((o) => ({
        ...o,
        selectedLevel: 'terrace',
        lookInside: true,
      }));
    } else {
      setOptions((o) => ({
        ...o,
        selectedLevel: 'all',
        lookInside: false,
      }));
    }
  };

  return (
    <div className="panel-scroll">
      {selectedRoom && (
        <section className="card">
          <div className="label-row">
            <h3 className="card-title">Selected Room</h3>
            <button
              type="button"
              className="chip-btn"
              onClick={() => setSelectedRoomId?.(null)}
            >
              Clear
            </button>
          </div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{selectedRoom.name}</div>
          <div className="muted-text">
            Floor: <strong>{activeFloor.name}</strong> • Area:{' '}
            <strong>{formatArea(polygonAreaSqM(selectedRoom.vertices), units.area)}</strong>
          </div>
          <CopyRoomToFloorAboveControl room={selectedRoom} />
        </section>
      )}

      {showTips && (
        <div className="tip-box">
          <HelpCircle size={16} />
          <span>
            {options.walkMode
              ? 'Use WASD / Arrow keys + mouse drag (or touch joystick & swipe) to walk inside. Walk through doors and use stairs to change floors!'
              : 'Use Look Inside to pick any floor and see inside every room. Click a room to zoom in, or click Walk Inside for first-person view.'}
          </span>
        </div>
      )}

      {/* Look Inside & Floor Selector */}
      <section className="card">
        <div className="label-row">
          <h3 className="card-title">
            <Layers size={16} /> Look Inside
          </h3>
          {(options.lookInside || options.walkMode) && (
            <button
              type="button"
              className="chip-btn active"
              onClick={onExitToOutside}
              title="Return to outside view"
            >
              <LogOut size={12} /> Exit
            </button>
          )}
        </div>

        <div className="segmented-control">
          <button
            type="button"
            className={`seg-btn ${!options.lookInside ? 'active' : ''}`}
            onClick={() =>
              setOptions((o) => ({
                ...o,
                lookInside: false,
                selectedLevel: 'all',
                walkMode: false,
              }))
            }
          >
            Outside
          </button>
          <button
            type="button"
            className={`seg-btn ${options.lookInside ? 'active' : ''}`}
            onClick={() =>
              setOptions((o) => ({
                ...o,
                lookInside: true,
                selectedLevel: typeof o.selectedLevel === 'number' ? o.selectedLevel : project.activeFloorIndex,
              }))
            }
          >
            Look Inside
          </button>
        </div>

        {/* Dynamic Floor Selector: All, Ground Floor, 1st Floor, ..., Terrace */}
        <div className="field-group">
          <span className="field-label">Floor Selector</span>
          <div className="btn-row wrap">
            <button
              type="button"
              className={`chip-btn ${options.selectedLevel === 'all' ? 'active' : ''}`}
              onClick={() => selectLevel('all')}
            >
              All
            </button>
            {floors.map((f, idx) => (
              <button
                key={f.id}
                type="button"
                className={`chip-btn ${options.selectedLevel === idx ? 'active' : ''}`}
                onClick={() => selectLevel(idx)}
              >
                {f.name}
              </button>
            ))}
            <button
              type="button"
              className={`chip-btn ${options.selectedLevel === 'terrace' ? 'active' : ''}`}
              onClick={() => selectLevel('terrace')}
            >
              Terrace
            </button>
          </div>
        </div>

        {/* Walk Inside + Room Labels */}
        <div className="btn-row">
          <button
            type="button"
            className={`btn-primary icon-text-btn ${options.walkMode ? 'btn-danger' : ''}`}
            style={{ flex: 1 }}
            onClick={() =>
              setOptions((o) => ({
                ...o,
                walkMode: !o.walkMode,
                selectedLevel: typeof o.selectedLevel === 'number' ? o.selectedLevel : project.activeFloorIndex,
              }))
            }
          >
            {options.walkMode ? <LogOut size={15} /> : <Footprints size={15} />}
            {options.walkMode ? 'Exit Walk' : 'Walk Inside'}
          </button>
          <button
            type="button"
            className={`btn-secondary icon-text-btn ${options.showRoomLabels ? 'btn-active-outline' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, showRoomLabels: !o.showRoomLabels }))}
            title="Show or hide room name & area labels"
          >
            <Tag size={15} />
            {options.showRoomLabels ? 'Hide Labels' : 'Show Labels'}
          </button>
        </div>
      </section>

      {/* Lighting & Cutaway */}
      <section className="card">
        <h3 className="card-title">Lighting & Cutaway</h3>
        <div className="segmented-control">
          <button
            type="button"
            className={`seg-btn icon-text-btn ${options.lighting === 'day' ? 'active' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, lighting: 'day' }))}
          >
            <Sun size={15} /> Day
          </button>
          <button
            type="button"
            className={`seg-btn icon-text-btn ${options.lighting === 'night' ? 'active' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, lighting: 'night' }))}
          >
            <Moon size={15} /> Night
          </button>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className={`btn-secondary icon-text-btn ${!options.showRoof ? 'btn-active-outline' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, showRoof: !o.showRoof }))}
          >
            {options.showRoof ? <EyeOff size={15} /> : <Eye size={15} />}
            {options.showRoof ? 'Hide Roof' : 'Show Roof'}
          </button>
          <button
            type="button"
            className={`btn-secondary icon-text-btn ${options.hideNearWalls ? 'btn-active-outline' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, hideNearWalls: !o.hideNearWalls }))}
          >
            <EyeOff size={15} />
            {options.hideNearWalls ? 'Show All Walls' : 'Hide Near Walls'}
          </button>
        </div>

        <button type="button" className="btn-secondary icon-text-btn" onClick={onResetCamera}>
          <RotateCcw size={15} /> Reset Camera
        </button>
      </section>

      {/* Roof & Parapet */}
      <section className="card">
        <h3 className="card-title">
          <Home size={16} /> Roof & Terrace
        </h3>
        <div className="segmented-control">
          <button
            type="button"
            className={`seg-btn ${topFloor.roof.type === 'flat_terrace' ? 'active' : ''}`}
            onClick={() => setFloorRoof(topFloorIdx, { type: 'flat_terrace' })}
          >
            Flat Terrace
          </button>
          <button
            type="button"
            className={`seg-btn ${topFloor.roof.type === 'sloped' ? 'active' : ''}`}
            onClick={() => setFloorRoof(topFloorIdx, { type: 'sloped' })}
          >
            Sloped Roof
          </button>
        </div>

        {topFloor.roof.type === 'flat_terrace' && (
          <LengthInput
            id="parapet-height"
            label="Parapet Wall Height"
            valueM={topFloor.roof.parapetHeightM}
            unit={units.length}
            minM={0}
            maxM={2}
            onChangeM={(m) => setFloorRoof(topFloorIdx, { parapetHeightM: m })}
          />
        )}
      </section>

      {/* Compound Wall & Gate */}
      <section className="card">
        <h3 className="card-title">
          <Shield size={16} /> Compound Wall & Gate
        </h3>
        <div className="segmented-control">
          <button
            type="button"
            className={`seg-btn ${plot.compoundWall.enabled ? 'active' : ''}`}
            onClick={() => setCompoundWall({ enabled: true })}
          >
            Enabled
          </button>
          <button
            type="button"
            className={`seg-btn ${!plot.compoundWall.enabled ? 'active' : ''}`}
            onClick={() => setCompoundWall({ enabled: false })}
          >
            Hidden
          </button>
        </div>

        {plot.compoundWall.enabled && (
          <div className="grid-2">
            <LengthInput
              id="compound-height"
              label="Wall Height"
              valueM={plot.compoundWall.heightM}
              unit={units.length}
              minM={0.6}
              maxM={3}
              onChangeM={(m) => setCompoundWall({ heightM: m })}
            />
            <LengthInput
              id="gate-width"
              label="Gate Width"
              valueM={plot.compoundWall.gateWidthM}
              unit={units.length}
              minM={1}
              maxM={8}
              onChangeM={(m) => setCompoundWall({ gateWidthM: m })}
            />
          </div>
        )}
      </section>
    </div>
  );
}
