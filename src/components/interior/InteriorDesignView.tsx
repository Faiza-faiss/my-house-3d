import { useState } from 'react';
import { Paintbrush, Sparkles } from 'lucide-react';
import { FURNITURE_STYLES } from '../../data/furnitureCatalogue';
import { useHouseStore } from '../../store/useHouseStore';
import type { FurnitureStyle } from '../../types/house';
import type { FurnishTier, SmartRoomType } from '../../utils/smartFurnish';

const FLOOR_PRESETS = [
  { label: 'Warm Oak', color: '#d6b48a' },
  { label: 'Light Tile', color: '#e2e8f0' },
  { label: 'Cream Marble', color: '#f5efe6' },
  { label: 'Slate Grey', color: '#94a3b8' },
  { label: 'Aqua Bath', color: '#cffafe' },
];

const WALL_PRESETS = ['#f8fafc', '#fef3c7', '#e0f2fe', '#dcfce7', '#f3e8ff', '#e2e8f0'];

export function InteriorDesignLeftPanel() {
  const { project, setActiveFloor, updateRoomMaterials, updateWallPaint } = useHouseStore();
  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];

  return (
    <div className="panel-scroll">
      <section className="card">
        <h3 className="card-title">Floor Selection</h3>
        <div className="btn-row wrap">
          {project.floors.map((f, idx) => (
            <button
              key={f.id}
              type="button"
              className={`chip-btn ${idx === project.activeFloorIndex ? 'active' : ''}`}
              onClick={() => setActiveFloor(idx)}
            >
              {f.name}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h3 className="card-title">
          <Paintbrush size={15} /> Wall Paint ({floor.name})
        </h3>
        <div className="swatch-picker">
          {WALL_PRESETS.map((c) => (
            <button
              key={c}
              type="button"
              className="swatch-btn"
              style={{ background: c }}
              onClick={() => {
                for (const w of floor.walls) updateWallPaint(w.id, c);
              }}
              title={`Paint all walls ${c}`}
            />
          ))}
          <input
            type="color"
            value={floor.walls[0]?.paintColor || '#f8fafc'}
            onChange={(e) => {
              for (const w of floor.walls) updateWallPaint(w.id, e.target.value);
            }}
            aria-label="Custom wall paint"
          />
        </div>
      </section>

      <section className="card">
        <h3 className="card-title">Room Flooring</h3>
        {floor.rooms.length === 0 ? (
          <p className="muted-text">Draw rooms in Step 2 to customize flooring.</p>
        ) : (
          floor.rooms.map((r) => (
            <div key={r.id} className="sub-card">
              <div className="label-row">
                <strong style={{ fontSize: 12.5 }}>{r.name}</strong>
                <input
                  type="color"
                  value={r.floorColor || '#e2e8f0'}
                  onChange={(e) => updateRoomMaterials(r.id, { floorColor: e.target.value })}
                />
              </div>
              <div className="btn-row wrap">
                {FLOOR_PRESETS.map((fp) => (
                  <button
                    key={fp.label}
                    type="button"
                    className="chip-btn"
                    onClick={() => updateRoomMaterials(r.id, { floorColor: fp.color })}
                  >
                    {fp.label}
                  </button>
                ))}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}

export function InteriorDesignRightPanel() {
  const { project, applySmartFurnishing } = useHouseStore();
  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const [smartRoomId, setSmartRoomId] = useState<string>(floor.rooms[0]?.id ?? '');
  const [smartRoomType, setSmartRoomType] = useState<SmartRoomType>('living');
  const [smartTier, setSmartTier] = useState<FurnishTier>('Standard');
  const [smartStyle, setSmartStyle] = useState<FurnitureStyle>('Modern');
  const [smartMsg, setSmartMsg] = useState<string | null>(null);

  const runSmart = () => {
    const id = smartRoomId || floor.rooms[0]?.id;
    if (!id) {
      setSmartMsg('Draw a room in Step 2 first.');
      return;
    }
    const count = applySmartFurnishing(id, smartRoomType, smartTier, smartStyle);
    setSmartMsg(
      count > 0
        ? `Added ${count} non-blocking items (${smartTier} ${smartStyle}).`
        : 'Room is already furnished or too compact.'
    );
  };

  return (
    <div className="panel-scroll">
      <section className="card">
        <h3 className="card-title">
          <Sparkles size={15} /> Smart Room Assistant
        </h3>
        <p className="muted-text">
          Auto-furnish any room respecting door clearances and interior style.
        </p>
        <div className="field-group">
          <span className="field-label">Room</span>
          <select
            className="unit-select"
            value={smartRoomId || floor.rooms[0]?.id || ''}
            onChange={(e) => setSmartRoomId(e.target.value)}
          >
            {floor.rooms.length === 0 && <option value="">No rooms</option>}
            {floor.rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field-group">
          <span className="field-label">Room Function</span>
          <select
            className="unit-select"
            value={smartRoomType}
            onChange={(e) => setSmartRoomType(e.target.value as SmartRoomType)}
          >
            <option value="living">Living Room</option>
            <option value="master_bedroom">Master Bedroom</option>
            <option value="guest_bedroom">Guest Bedroom</option>
            <option value="childrens_bedroom">Children&apos;s Bedroom</option>
            <option value="dining">Dining Room</option>
            <option value="kitchen">Kitchen</option>
            <option value="study">Study Room</option>
            <option value="bathroom">Bathroom</option>
            <option value="balcony">Balcony / Terrace</option>
            <option value="entertainment">Entertainment Room</option>
          </select>
        </div>
        <div className="grid-2">
          <div className="field-group">
            <span className="field-label">Tier</span>
            <select
              className="unit-select"
              value={smartTier}
              onChange={(e) => setSmartTier(e.target.value as FurnishTier)}
            >
              <option value="Basic">Basic</option>
              <option value="Standard">Standard</option>
              <option value="Premium">Premium</option>
              <option value="Luxury">Luxury</option>
            </select>
          </div>
          <div className="field-group">
            <span className="field-label">Style</span>
            <select
              className="unit-select"
              value={smartStyle}
              onChange={(e) => setSmartStyle(e.target.value as FurnitureStyle)}
            >
              {FURNITURE_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button type="button" className="btn-primary" onClick={runSmart}>
          Auto-Furnish Room
        </button>
        {smartMsg && <p className="muted-text">{smartMsg}</p>}
      </section>
    </div>
  );
}
