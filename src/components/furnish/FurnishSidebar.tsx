import { useState } from 'react';
import {
  ClipboardList,
  Download,
  FileText,
  Redo2,
  Sliders,
  Sparkles,
  Store,
  Undo2,
} from 'lucide-react';
import { FURNITURE_CATALOGUE, FURNITURE_STYLES } from '../../data/furnitureCatalogue';
import { useHouseStore } from '../../store/useHouseStore';
import type { FurnitureStyle } from '../../types/house';
import { exportInventoryCSV, exportInventoryPDF } from '../../utils/exportProject';
import type { FurnishTier, SmartRoomType } from '../../utils/smartFurnish';
import { formatLength } from '../../utils/units';
import { FurnitureCatalogue } from './FurnitureCatalogue';
import { FurnitureInspector } from './FurnitureInspector';

type FurnishTab = 'catalogue' | 'edit' | 'smart' | 'inventory';

interface FurnishSidebarProps {
  selectedFurnitureId: string | null;
  setSelectedFurnitureId: (id: string | null) => void;
}

export function FurnishSidebar({
  selectedFurnitureId,
  setSelectedFurnitureId,
}: FurnishSidebarProps) {
  const { project, undoStack, redoStack, undo, redo, applySmartFurnishing } = useHouseStore();
  const [tab, setTab] = useState<FurnishTab>('catalogue');

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const [smartRoomId, setSmartRoomId] = useState<string>(floor.rooms[0]?.id ?? '');
  const [smartRoomType, setSmartRoomType] = useState<SmartRoomType>('living');
  const [smartTier, setSmartTier] = useState<FurnishTier>('Standard');
  const [smartStyle, setSmartStyle] = useState<FurnitureStyle>('Modern');
  const [smartMsg, setSmartMsg] = useState<string | null>(null);

  const effectiveTab = selectedFurnitureId && tab === 'catalogue' ? 'edit' : tab;

  const totalItems = project.floors.reduce((acc, f) => acc + f.furniture.length, 0);
  const totalCost = project.floors.reduce(
    (acc, f) =>
      acc +
      f.furniture.reduce((sum, item) => {
        const cat = FURNITURE_CATALOGUE.find((c) => c.id === item.catalogId);
        return sum + (cat?.estimatedPrice ?? 0);
      }, 0),
    0
  );

  const runSmartFurnish = () => {
    const targetRoomId = smartRoomId || floor.rooms[0]?.id;
    if (!targetRoomId) {
      setSmartMsg('Draw a room in Step 2 first.');
      return;
    }
    const count = applySmartFurnishing(targetRoomId, smartRoomType, smartTier, smartStyle);
    setSmartMsg(
      count > 0
        ? `Added ${count} non-blocking items (${smartTier} ${smartStyle}).`
        : 'Room is too compact or already furnished.'
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* Furnish Sub-Nav + Undo/Redo */}
      <div className="furnish-subnav">
        <div className="segmented-control">
          <button
            type="button"
            className={`seg-btn icon-text-btn ${effectiveTab === 'catalogue' ? 'active' : ''}`}
            onClick={() => {
              setSelectedFurnitureId(null);
              setTab('catalogue');
            }}
          >
            <Store size={13} /> Browse
          </button>
          <button
            type="button"
            className={`seg-btn icon-text-btn ${effectiveTab === 'edit' ? 'active' : ''}`}
            onClick={() => setTab('edit')}
          >
            <Sliders size={13} /> Edit
          </button>
          <button
            type="button"
            className={`seg-btn icon-text-btn ${effectiveTab === 'smart' ? 'active' : ''}`}
            onClick={() => setTab('smart')}
          >
            <Sparkles size={13} /> Smart
          </button>
          <button
            type="button"
            className={`seg-btn icon-text-btn ${effectiveTab === 'inventory' ? 'active' : ''}`}
            onClick={() => setTab('inventory')}
          >
            <ClipboardList size={13} /> List
          </button>
        </div>

        <div className="btn-row" style={{ marginTop: 6 }}>
          <button
            type="button"
            className="btn-secondary icon-text-btn"
            onClick={undo}
            disabled={undoStack.length === 0}
          >
            <Undo2 size={14} /> Undo
          </button>
          <button
            type="button"
            className="btn-secondary icon-text-btn"
            onClick={redo}
            disabled={redoStack.length === 0}
          >
            <Redo2 size={14} /> Redo
          </button>
        </div>
      </div>

      {/* Tab Body */}
      {effectiveTab === 'catalogue' && <FurnitureCatalogue />}

      {effectiveTab === 'edit' && (
        <div className="panel-scroll">
          <FurnitureInspector
            selectedFurnitureId={selectedFurnitureId}
            setSelectedFurnitureId={setSelectedFurnitureId}
          />
        </div>
      )}

      {effectiveTab === 'smart' && (
        <div className="panel-scroll">
          <section className="card">
            <h3 className="card-title">
              <Sparkles size={16} /> Smart Room Assistant
            </h3>
            <p className="muted-text">
              Automatically places furniture respecting room size, walls, and door clearance.
            </p>

            <div className="field-group">
              <span className="field-label">Select Room</span>
              <select
                className="unit-select"
                value={smartRoomId || floor.rooms[0]?.id || ''}
                onChange={(e) => setSmartRoomId(e.target.value)}
              >
                {floor.rooms.length === 0 && <option value="">No rooms on {floor.name}</option>}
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
                <span className="field-label">Template Tier</span>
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

            <button type="button" className="btn-primary" onClick={runSmartFurnish}>
              Auto-Furnish Selected Room
            </button>

            {smartMsg && <p className="muted-text">{smartMsg}</p>}
          </section>
        </div>
      )}

      {effectiveTab === 'inventory' && (
        <div className="panel-scroll">
          <section className="card">
            <div className="label-row">
              <h3 className="card-title">Furniture Inventory ({totalItems})</h3>
              <span className="badge">${totalCost.toLocaleString()}</span>
            </div>
            <div className="btn-row">
              <button
                type="button"
                className="btn-secondary icon-text-btn"
                onClick={() => exportInventoryCSV(project)}
              >
                <Download size={14} /> CSV
              </button>
              <button
                type="button"
                className="btn-secondary icon-text-btn"
                onClick={() => exportInventoryPDF(project)}
              >
                <FileText size={14} /> PDF
              </button>
            </div>
          </section>

          {project.floors.map((f) =>
            f.furniture.length > 0 ? (
              <section key={f.id} className="card">
                <h4 className="card-title">{f.name}</h4>
                <div className="room-list">
                  {f.furniture.map((item) => (
                    <div key={item.id} className="room-list-item">
                      <span className="room-item-name">{item.name}</span>
                      <span className="room-item-area">
                        {formatLength(item.sizeM.width, project.units.length)} ×{' '}
                        {formatLength(item.sizeM.depth, project.units.length)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            ) : null
          )}
        </div>
      )}
    </div>
  );
}
