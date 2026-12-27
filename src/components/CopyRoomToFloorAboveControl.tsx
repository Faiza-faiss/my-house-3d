import { useState } from 'react';
import { ArrowUpCircle, Check, Layers, X } from 'lucide-react';
import { useHouseStore } from '../store/useHouseStore';
import type { Room } from '../types/house';
import { getBoundingBox, polygonAreaSqM } from '../utils/geometry';
import { formatArea, formatLength } from '../utils/units';

interface CopyRoomToFloorAboveControlProps {
  room: Room;
  onCopied?: (copiedRoomId: string, targetFloorIndex: number) => void;
}

export function CopyRoomToFloorAboveControl({
  room,
  onCopied,
}: CopyRoomToFloorAboveControlProps) {
  const { project, copyRoomToFloorAbove, setActiveFloor } = useHouseStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastResult, setLastResult] = useState<{
    copiedRoomId: string;
    targetFloorIndex: number;
    targetName: string;
  } | null>(null);

  const { floors, activeFloorIndex, units } = project;
  const activeFloor = floors[activeFloorIndex] ?? floors[0];
  const nextIndex = activeFloorIndex + 1;
  const hasFloorAbove = nextIndex < floors.length;
  const canCreateFloor = nextIndex < 5;
  const nextFloor = hasFloorAbove ? floors[nextIndex] : null;
  const nextElevationM = floors
    .slice(0, nextIndex)
    .reduce((acc, f) => acc + f.heightM, 0);

  const box = getBoundingBox(room.vertices);
  const areaSqM = polygonAreaSqM(room.vertices);

  const handleConfirm = () => {
    const res = copyRoomToFloorAbove(room.id, !hasFloorAbove && canCreateFloor);
    setConfirmOpen(false);
    if (res) {
      const targetName =
        useHouseStore.getState().project.floors[res.targetFloorIndex]?.name ??
        `Floor ${res.targetFloorIndex}`;
      setLastResult({ ...res, targetName });
      onCopied?.(res.copiedRoomId, res.targetFloorIndex);
    }
  };

  return (
    <div style={{ marginTop: 8 }}>
      <button
        type="button"
        className="btn-secondary icon-text-btn"
        style={{ width: '100%', justifyContent: 'center' }}
        onClick={() => {
          setLastResult(null);
          setConfirmOpen(true);
        }}
      >
        <ArrowUpCircle size={15} /> Copy to Floor Above
      </button>

      {confirmOpen && (
        <div
          style={{
            marginTop: 8,
            padding: 10,
            borderRadius: 8,
            border: '1px solid var(--border-color, #cbd5e1)',
            background: 'var(--bg-subtle, rgba(148, 163, 184, 0.08))',
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            fontSize: 12,
          }}
        >
          <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
            <Layers size={14} /> Copy Room Preview
          </div>
          <div className="muted-text" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: room.floorColor || '#e2e8f0',
                border: '1px solid #94a3b8',
                display: 'inline-block',
              }}
            />
            <span>
              <strong>{room.name}</strong> ({formatArea(areaSqM, units.area)})
            </span>
          </div>
          <div className="muted-text">
            Size: {formatLength(box.width, units.length)} × {formatLength(box.height, units.length)} ×{' '}
            {formatLength(activeFloor.heightM, units.length)}
          </div>
          {hasFloorAbove && nextFloor ? (
            <div className="muted-text">
              Destination: <strong>{nextFloor.name}</strong> (Elevation{' '}
              {formatLength(nextElevationM, units.length)})
            </div>
          ) : canCreateFloor ? (
            <div className="muted-text" style={{ color: '#d97706' }}>
              No floor above exists yet. Creating <strong>Floor {nextIndex}</strong> is required to
              copy this room.
            </div>
          ) : (
            <div className="muted-text" style={{ color: '#ef4444' }}>
              Maximum 5 floors reached — a destination floor above is required.
            </div>
          )}

          <div className="btn-row" style={{ marginTop: 4 }}>
            <button
              type="button"
              className="btn-secondary icon-text-btn"
              onClick={() => setConfirmOpen(false)}
            >
              <X size={13} /> Cancel
            </button>
            {(hasFloorAbove || canCreateFloor) && (
              <button
                type="button"
                className="btn-primary icon-text-btn"
                onClick={handleConfirm}
              >
                <Check size={13} /> {hasFloorAbove ? 'Confirm' : 'Create Floor & Confirm'}
              </button>
            )}
          </div>
        </div>
      )}

      {lastResult && (
        <div
          style={{
            marginTop: 8,
            padding: 8,
            borderRadius: 8,
            background: 'rgba(22, 163, 74, 0.12)',
            border: '1px solid rgba(22, 163, 74, 0.35)',
            fontSize: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <span>
            Copied <strong>{room.name}</strong> to <strong>{lastResult.targetName}</strong>.
          </span>
          <button
            type="button"
            className="btn-secondary icon-text-btn"
            onClick={() => {
              setActiveFloor(lastResult.targetFloorIndex);
              setLastResult(null);
            }}
          >
            <Layers size={13} /> Switch to {lastResult.targetName}
          </button>
        </div>
      )}
    </div>
  );
}
