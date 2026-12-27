import { useEffect, useState } from 'react';
import { ArrowUpCircle, Check, Layers, X } from 'lucide-react';
import { useHouseStore } from '../store/useHouseStore';

export type CopyObjectKind = 'room' | 'wall' | 'opening' | 'balcony' | 'stair' | 'furniture';

interface CopyToFloorAboveControlProps {
  kind: CopyObjectKind;
  objectId: string;
  objectLabel: string;
  summaryText?: string;
  onCopied?: (copiedId: string, targetFloorIndex: number) => void;
}

export function CopyToFloorAboveControl({
  kind,
  objectId,
  objectLabel,
  summaryText,
  onCopied,
}: CopyToFloorAboveControlProps) {
  const { project, copyObjectToFloorAbove, setActiveFloor } = useHouseStore();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [includeBoundaryWalls, setIncludeBoundaryWalls] = useState(true);
  const [includeWallOpenings, setIncludeWallOpenings] = useState(false);
  const [lastResult, setLastResult] = useState<{
    copiedId: string;
    targetFloorIndex: number;
    targetName: string;
  } | null>(null);

  useEffect(() => {
    setConfirmOpen(false);
    setLastResult(null);
  }, [objectId]);

  const { floors, activeFloorIndex } = project;
  const nextIndex = activeFloorIndex + 1;
  const hasFloorAbove = nextIndex < floors.length;
  const canCreateFloor = nextIndex < 5;
  const nextFloor = hasFloorAbove ? floors[nextIndex] : null;

  const handleConfirm = () => {
    const res = copyObjectToFloorAbove(kind, objectId, {
      createFloorIfMissing: !hasFloorAbove && canCreateFloor,
      includeBoundaryWalls,
      includeWallOpenings,
    });
    setConfirmOpen(false);
    if (res) {
      const targetName =
        useHouseStore.getState().project.floors[res.targetFloorIndex]?.name ??
        `Floor ${res.targetFloorIndex}`;
      setLastResult({ ...res, targetName });
      onCopied?.(res.copiedId, res.targetFloorIndex);
    }
  };

  return (
    <div style={{ marginTop: 10 }}>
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
            <Layers size={14} /> Copy {objectLabel} Preview
          </div>
          {summaryText && <div className="muted-text">{summaryText}</div>}

          {kind === 'room' && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <input
                type="checkbox"
                checked={includeBoundaryWalls}
                onChange={(e) => setIncludeBoundaryWalls(e.target.checked)}
              />
              Include room boundary walls
            </label>
          )}

          {kind === 'wall' && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
              <input
                type="checkbox"
                checked={includeWallOpenings}
                onChange={(e) => setIncludeWallOpenings(e.target.checked)}
              />
              Include doors & windows on this wall
            </label>
          )}

          {kind === 'opening' && (
            <div className="muted-text">
              Preserves opening dimensions and aligns to matching wall on the floor above (creates
              host wall segment if absent).
            </div>
          )}

          {kind === 'balcony' && (
            <div className="muted-text">
              Preserves balcony geometry, floor material, and railing configuration.
            </div>
          )}

          {hasFloorAbove && nextFloor ? (
            <div className="muted-text">
              Destination: <strong>{nextFloor.name}</strong>
            </div>
          ) : canCreateFloor ? (
            <div className="muted-text" style={{ color: '#d97706' }}>
              No floor above exists yet. Create <strong>Floor {nextIndex}</strong> and copy?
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
            Copied <strong>{objectLabel}</strong> to <strong>{lastResult.targetName}</strong>.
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
