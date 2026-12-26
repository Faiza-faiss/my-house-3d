import { useEffect } from 'react';
import {
  Copy,
  FlipHorizontal,
  Lock,
  Magnet,
  RotateCw,
  Scissors,
  Sliders,
  Trash2,
  Unlock,
  Eraser,
} from 'lucide-react';
import { useHouseStore } from '../store/useHouseStore';

export type ContextTarget =
  | { kind: 'wall'; id: string; x: number; y: number }
  | { kind: 'door'; id: string; x: number; y: number }
  | { kind: 'window'; id: string; x: number; y: number }
  | { kind: 'opening'; id: string; x: number; y: number }
  | { kind: 'furniture'; id: string; x: number; y: number }
  | { kind: 'stair'; id: string; x: number; y: number }
  | { kind: 'balcony'; id: string; x: number; y: number }
  | { kind: 'room'; id: string; x: number; y: number };

interface ContextMenuProps {
  target: ContextTarget | null;
  onClose: () => void;
  onSelectTarget: (kind: ContextTarget['kind'], id: string | null) => void;
  onOpenStairCatalogue: () => void;
  onToast: (msg: string) => void;
}

export function ContextMenu({
  target,
  onClose,
  onSelectTarget,
  onOpenStairCatalogue,
  onToast,
}: ContextMenuProps) {
  const {
    project,
    splitWall,
    eraseWallPart,
    updateWall,
    duplicateWall,
    deleteWall,
    updateOpening,
    duplicateOpening,
    deleteOpening,
    updateFurniture,
    duplicateFurniture,
    deleteFurniture,
    snapFurnitureToWall,
    updateStair,
    duplicateStair,
    deleteStair,
    updateBalcony,
    duplicateBalcony,
    deleteBalcony,
    addBalconyDoor,
    deleteRoom,
  } = useHouseStore();

  useEffect(() => {
    if (!target) return;
    const onDown = () => onClose();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [target, onClose]);

  if (!target) return null;

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const left = Math.min(target.x, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 220);
  const top = Math.min(target.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 290);

  const wall = target.kind === 'wall' ? floor.walls.find((w) => w.id === target.id) : null;
  const opening =
    target.kind === 'door' || target.kind === 'window' || target.kind === 'opening'
      ? floor.openings.find((o) => o.id === target.id)
      : null;
  const furn =
    target.kind === 'furniture' ? floor.furniture.find((f) => f.id === target.id) : null;
  const stair = target.kind === 'stair' ? floor.stairs.find((s) => s.id === target.id) : null;
  const balcony =
    target.kind === 'balcony' ? (floor.balconies ?? []).find((b) => b.id === target.id) : null;
  const room = target.kind === 'room' ? floor.rooms.find((r) => r.id === target.id) : null;

  return (
    <div
      className="context-menu"
      style={{ left: Math.max(8, left), top: Math.max(8, top) }}
      onPointerDown={(e) => e.stopPropagation()}
      role="menu"
    >
      <div className="context-menu-header">
        {target.kind === 'wall' && 'Wall Segment'}
        {target.kind === 'door' && 'Door'}
        {target.kind === 'window' && 'Window'}
        {target.kind === 'opening' && 'Opening'}
        {target.kind === 'furniture' && (furn?.name ?? 'Furniture')}
        {target.kind === 'stair' && (stair?.name ?? 'Staircase')}
        {target.kind === 'balcony' && (balcony?.name ?? 'Balcony')}
        {target.kind === 'room' && (room?.name ?? 'Room')}
      </div>

      {wall && (
        <>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              const nid = splitWall(wall.id, 0.5);
              if (nid) onSelectTarget('wall', nid);
              onToast('Split wall into 2 segments');
              onClose();
            }}
          >
            <Scissors size={14} /> Split Wall in Half
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              eraseWallPart(wall.id, 0.35, 0.65);
              onSelectTarget('wall', null);
              onToast('Erased middle section of wall');
              onClose();
            }}
          >
            <Eraser size={14} /> Erase Middle Section
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              const nextOuter = !wall.isOuter;
              updateWall(
                wall.id,
                {
                  isOuter: nextOuter,
                  thicknessM: nextOuter
                    ? project.plot.outerWallThicknessM
                    : project.plot.innerWallThicknessM,
                },
                true
              );
              onToast(nextOuter ? 'Changed to Outer Wall' : 'Changed to Inner Wall');
              onClose();
            }}
          >
            <Sliders size={14} /> Switch to {wall.isOuter ? 'Inner' : 'Outer'} Thickness
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              const nid = duplicateWall(wall.id);
              if (nid) onSelectTarget('wall', nid);
              onClose();
            }}
          >
            <Copy size={14} /> Duplicate Wall
          </button>
          <div className="context-sep" />
          <button
            type="button"
            className="context-item danger"
            onClick={() => {
              deleteWall(wall.id);
              onSelectTarget('wall', null);
              onToast('Deleted wall segment');
              onClose();
            }}
          >
            <Trash2 size={14} /> Delete Wall Segment
          </button>
        </>
      )}

      {opening && (
        <>
          {opening.type === 'door' && (
            <button
              type="button"
              className="context-item"
              onClick={() => {
                updateOpening(
                  opening.id,
                  { swing: opening.swing === 'left' ? 'right' : 'left' },
                  true
                );
                onToast('Flipped door swing direction');
                onClose();
              }}
            >
              <FlipHorizontal size={14} /> Flip Opening Direction
            </button>
          )}
          {opening.type === 'window' && (
            <button
              type="button"
              className="context-item"
              onClick={() => {
                const nextType =
                  opening.styleVariant === 'casement'
                    ? 'fixed'
                    : opening.styleVariant === 'fixed'
                      ? 'sliding'
                      : 'casement';
                updateOpening(opening.id, { styleVariant: nextType }, true);
                onToast(`Window type: ${nextType}`);
                onClose();
              }}
            >
              <Sliders size={14} /> Cycle Window Type ({opening.styleVariant ?? 'sliding'})
            </button>
          )}
          <button
            type="button"
            className="context-item"
            onClick={() => {
              const nid = duplicateOpening(opening.id);
              if (nid) onSelectTarget(target.kind, nid);
              onClose();
            }}
          >
            <Copy size={14} /> Duplicate
          </button>
          <div className="context-sep" />
          <button
            type="button"
            className="context-item danger"
            onClick={() => {
              deleteOpening(opening.id);
              onSelectTarget(target.kind, null);
              onToast(`Deleted ${opening.type}`);
              onClose();
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </>
      )}

      {furn && (
        <>
          {[90, 180, 270].map((deg) => (
            <button
              key={deg}
              type="button"
              className="context-item"
              disabled={furn.locked}
              onClick={() => {
                updateFurniture(
                  furn.id,
                  { rotationDeg: (furn.rotationDeg + deg) % 360 },
                  true
                );
                onClose();
              }}
            >
              <RotateCw size={14} /> Rotate +{deg}°
            </button>
          ))}
          <button
            type="button"
            className="context-item"
            disabled={furn.locked}
            onClick={() => {
              snapFurnitureToWall(furn.id);
              onClose();
            }}
          >
            <Magnet size={14} /> Snap to Nearest Wall
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              updateFurniture(furn.id, { locked: !furn.locked }, true);
              onClose();
            }}
          >
            {furn.locked ? <Unlock size={14} /> : <Lock size={14} />}
            {furn.locked ? 'Unlock' : 'Lock Position'}
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              const nid = duplicateFurniture(furn.id);
              if (nid) onSelectTarget('furniture', nid);
              onClose();
            }}
          >
            <Copy size={14} /> Duplicate
          </button>
          <div className="context-sep" />
          <button
            type="button"
            className="context-item danger"
            onClick={() => {
              deleteFurniture(furn.id);
              onSelectTarget('furniture', null);
              onToast(`Deleted ${furn.name}`);
              onClose();
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </>
      )}

      {stair && (
        <>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              updateStair(stair.id, { rotationDeg: (stair.rotationDeg + 90) % 360 }, true);
              onClose();
            }}
          >
            <RotateCw size={14} /> Rotate 90°
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              onOpenStairCatalogue();
              onClose();
            }}
          >
            <Sliders size={14} /> Edit Style & Configuration
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              const nid = duplicateStair(stair.id);
              if (nid) onSelectTarget('stair', nid);
              onClose();
            }}
          >
            <Copy size={14} /> Duplicate Stairs
          </button>
          <div className="context-sep" />
          <button
            type="button"
            className="context-item danger"
            onClick={() => {
              deleteStair(stair.id);
              onSelectTarget('stair', null);
              onToast('Deleted staircase');
              onClose();
            }}
          >
            <Trash2 size={14} /> Delete Stairs
          </button>
        </>
      )}

      {balcony && (
        <>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              updateBalcony(balcony.id, { rotationDeg: (balcony.rotationDeg + 90) % 360 }, true);
              onClose();
            }}
          >
            <RotateCw size={14} /> Rotate 90°
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              const did = addBalconyDoor(balcony.id);
              onToast(did ? 'Added balcony sliding door' : 'No nearby wall found for door');
              onClose();
            }}
          >
            <FlipHorizontal size={14} /> Add Balcony Door
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              updateBalcony(balcony.id, { locked: !balcony.locked }, true);
              onToast(balcony.locked ? 'Unlocked balcony' : 'Locked balcony');
              onClose();
            }}
          >
            {balcony.locked ? <Unlock size={14} /> : <Lock size={14} />}
            {balcony.locked ? 'Unlock' : 'Lock'}
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              const nid = duplicateBalcony(balcony.id);
              if (nid) onSelectTarget('balcony', nid);
              onClose();
            }}
          >
            <Copy size={14} /> Duplicate Balcony
          </button>
          <div className="context-sep" />
          <button
            type="button"
            className="context-item danger"
            onClick={() => {
              deleteBalcony(balcony.id);
              onSelectTarget('balcony', null);
              onToast(`Deleted ${balcony.name}`);
              onClose();
            }}
          >
            <Trash2 size={14} /> Delete Balcony
          </button>
        </>
      )}

      {room && (
        <button
          type="button"
          className="context-item danger"
          onClick={() => {
            deleteRoom(room.id);
            onSelectTarget('room', null);
            onToast(`Deleted ${room.name}`);
            onClose();
          }}
        >
          <Trash2 size={14} /> Delete Room
        </button>
      )}
    </div>
  );
}
