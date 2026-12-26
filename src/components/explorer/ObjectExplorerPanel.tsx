import { useMemo, useState } from 'react';
import {
  AppWindow,
  Armchair,
  ChevronDown,
  ChevronRight,
  Copy,
  DoorOpen,
  Edit3,
  Eye,
  EyeOff,
  Footprints,
  Layers,
  ListTree,
  Lock,
  Minus,
  Search,
  Square,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { useHouseStore } from '../../store/useHouseStore';

export type ExplorerKind =
  | 'wall'
  | 'door'
  | 'window'
  | 'opening'
  | 'room'
  | 'stair'
  | 'balcony'
  | 'furniture';

export interface ExplorerEntry {
  floorIndex: number;
  kind: ExplorerKind;
  id: string;
  name: string;
  hidden: boolean;
  locked: boolean;
}

interface ObjectExplorerPanelProps {
  open: boolean;
  onClose: () => void;
  selectedId: string | null;
  onSelectObject: (floorIndex: number, kind: ExplorerKind, id: string) => void;
  onToast: (msg: string) => void;
}

export function ObjectExplorerPanel({
  open,
  onClose,
  selectedId,
  onSelectObject,
  onToast,
}: ObjectExplorerPanelProps) {
  const {
    project,
    renameObject,
    toggleObjectHidden,
    toggleCategoryHidden,
    toggleObjectLocked,
    moveObjectToFloor,
    bulkExplorerAction,
    duplicateWall,
    duplicateOpening,
    duplicateStair,
    duplicateBalcony,
    duplicateFurniture,
    deleteWall,
    deleteOpening,
    deleteRoom,
    deleteStair,
    deleteBalcony,
    deleteFurniture,
    setActiveFloor,
  } = useHouseStore();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<ExplorerKind | 'all'>('all');
  const [collapsedNodes, setCollapsedNodes] = useState<Record<string, boolean>>({});
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [multiSelected, setMultiSelected] = useState<ExplorerEntry[]>([]);
  const [ctxMenu, setCtxMenu] = useState<{
    entry: ExplorerEntry;
    x: number;
    y: number;
  } | null>(null);

  const toggleCollapse = (key: string) => {
    setCollapsedNodes((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const q = search.trim().toLowerCase();

  const floorTrees = useMemo(() => {
    return project.floors.map((floor, floorIndex) => {
      const walls: ExplorerEntry[] = floor.walls.map((w, i) => ({
        floorIndex,
        kind: 'wall',
        id: w.id,
        name: w.name || `Wall ${String(i + 1).padStart(3, '0')}`,
        hidden: Boolean(w.hidden),
        locked: Boolean(w.locked),
      }));

      const doors: ExplorerEntry[] = floor.openings
        .filter((o) => o.type === 'door')
        .map((o, i) => ({
          floorIndex,
          kind: 'door',
          id: o.id,
          name: o.name || `Door ${String(i + 1).padStart(3, '0')}`,
          hidden: Boolean(o.hidden),
          locked: Boolean(o.locked),
        }));

      const windows: ExplorerEntry[] = floor.openings
        .filter((o) => o.type === 'window')
        .map((o, i) => ({
          floorIndex,
          kind: 'window',
          id: o.id,
          name: o.name || `Window ${String(i + 1).padStart(3, '0')}`,
          hidden: Boolean(o.hidden),
          locked: Boolean(o.locked),
        }));

      const openings: ExplorerEntry[] = floor.openings
        .filter((o) => o.type === 'opening')
        .map((o, i) => ({
          floorIndex,
          kind: 'opening',
          id: o.id,
          name: o.name || `Opening ${String(i + 1).padStart(3, '0')}`,
          hidden: Boolean(o.hidden),
          locked: Boolean(o.locked),
        }));

      const rooms: ExplorerEntry[] = floor.rooms.map((r) => ({
        floorIndex,
        kind: 'room',
        id: r.id,
        name: r.name,
        hidden: Boolean(r.hidden),
        locked: Boolean(r.locked),
      }));

      const furniture: ExplorerEntry[] = floor.furniture.map((f) => ({
        floorIndex,
        kind: 'furniture',
        id: f.id,
        name: f.name,
        hidden: Boolean(f.hidden),
        locked: Boolean(f.locked),
      }));

      const stairs: ExplorerEntry[] = floor.stairs.map((st, i) => ({
        floorIndex,
        kind: 'stair',
        id: st.id,
        name: st.name || `Staircase ${String(i + 1).padStart(3, '0')}`,
        hidden: Boolean(st.hidden),
        locked: Boolean(st.locked),
      }));

      const balconies: ExplorerEntry[] = (floor.balconies ?? []).map((b, i) => ({
        floorIndex,
        kind: 'balcony',
        id: b.id,
        name: b.name || `Balcony ${String(i + 1).padStart(3, '0')}`,
        hidden: Boolean(b.hidden),
        locked: Boolean(b.locked),
      }));

      const groups = [
        { kind: 'wall' as const, label: 'Walls', items: walls },
        { kind: 'door' as const, label: 'Doors', items: doors },
        { kind: 'window' as const, label: 'Windows', items: windows },
        ...(openings.length > 0
          ? [{ kind: 'opening' as const, label: 'Openings', items: openings }]
          : []),
        { kind: 'room' as const, label: 'Rooms', items: rooms },
        { kind: 'furniture' as const, label: 'Furniture', items: furniture },
        { kind: 'stair' as const, label: 'Staircases', items: stairs },
        { kind: 'balcony' as const, label: 'Balconies', items: balconies },
      ]
        .filter((g) => catFilter === 'all' || g.kind === catFilter)
        .map((g) => ({
          ...g,
          items: q
            ? g.items.filter(
                (it) =>
                  it.name.toLowerCase().includes(q) ||
                  g.label.toLowerCase().includes(q) ||
                  floor.name.toLowerCase().includes(q)
              )
            : g.items,
        }))
        .filter((g) => !q || g.items.length > 0);

      return { floor, floorIndex, groups };
    });
  }, [project.floors, q, catFilter]);

  if (!open) return null;

  const getKindIcon = (kind: ExplorerKind) => {
    switch (kind) {
      case 'wall':
        return <Minus size={13} />;
      case 'door':
        return <DoorOpen size={13} />;
      case 'window':
        return <AppWindow size={13} />;
      case 'opening':
        return <Minus size={13} />;
      case 'room':
        return <Square size={13} />;
      case 'stair':
        return <Footprints size={13} />;
      case 'balcony':
        return <Layers size={13} />;
      case 'furniture':
        return <Armchair size={13} />;
    }
  };

  const handleRowClick = (e: React.MouseEvent, entry: ExplorerEntry) => {
    setCtxMenu(null);
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      setMultiSelected((prev) =>
        prev.some((x) => x.id === entry.id)
          ? prev.filter((x) => x.id !== entry.id)
          : [...prev, entry]
      );
      return;
    }
    setMultiSelected([]);
    onSelectObject(entry.floorIndex, entry.kind, entry.id);
  };

  const startRename = (entry: ExplorerEntry) => {
    setRenamingKey(entry.id);
    setRenameText(entry.name);
  };

  const commitRename = (entry: ExplorerEntry) => {
    if (renameText.trim()) {
      renameObject(entry.floorIndex, entry.kind, entry.id, renameText.trim());
    }
    setRenamingKey(null);
  };

  const handleDeleteEntry = (entry: ExplorerEntry) => {
    if (entry.locked) {
      onToast('Unlock object before deleting');
      return;
    }
    setActiveFloor(entry.floorIndex);
    if (entry.kind === 'wall') deleteWall(entry.id);
    else if (entry.kind === 'door' || entry.kind === 'window' || entry.kind === 'opening')
      deleteOpening(entry.id);
    else if (entry.kind === 'room') deleteRoom(entry.id);
    else if (entry.kind === 'stair') deleteStair(entry.id);
    else if (entry.kind === 'balcony') deleteBalcony(entry.id);
    else deleteFurniture(entry.id);
    onToast(`Deleted ${entry.name}`);
  };

  const handleDuplicateEntry = (entry: ExplorerEntry) => {
    setActiveFloor(entry.floorIndex);
    if (entry.kind === 'wall') duplicateWall(entry.id);
    else if (entry.kind === 'door' || entry.kind === 'window' || entry.kind === 'opening')
      duplicateOpening(entry.id);
    else if (entry.kind === 'stair') duplicateStair(entry.id);
    else if (entry.kind === 'balcony') duplicateBalcony(entry.id);
    else if (entry.kind === 'furniture') duplicateFurniture(entry.id);
  };

  return (
    <aside className="explorer-panel" aria-label="Object Explorer">
      <div className="sidebar-header">
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <ListTree size={14} /> Object Explorer
        </span>
        <button
          type="button"
          className="icon-btn"
          style={{ width: 26, height: 26 }}
          onClick={onClose}
          title="Close Object Explorer"
          aria-label="Close Object Explorer"
        >
          <X size={14} />
        </button>
      </div>

      {/* Search & Category Filter */}
      <div className="explorer-controls">
        <div className="search-input-wrap">
          <Search size={13} className="search-icon" />
          <input
            type="text"
            className="text-input search-input"
            style={{ minHeight: 32, fontSize: 12 }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search objects, rooms, floors..."
            aria-label="Search Object Explorer"
          />
        </div>

        <div className="btn-row wrap">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'wall', label: 'Walls' },
              { id: 'door', label: 'Doors' },
              { id: 'window', label: 'Windows' },
              { id: 'room', label: 'Rooms' },
              { id: 'furniture', label: 'Furniture' },
              { id: 'stair', label: 'Stairs' },
              { id: 'balcony', label: 'Balconies' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              className={`chip-btn ${catFilter === f.id ? 'active' : ''}`}
              style={{ minHeight: 24, fontSize: 11, padding: '2px 7px' }}
              onClick={() => setCatFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Multi-Selection Bulk Actions */}
        {multiSelected.length > 0 && (
          <div className="explorer-bulk-bar">
            <span>{multiSelected.length} selected</span>
            <div className="btn-row">
              <button
                type="button"
                className="chip-btn"
                onClick={() => bulkExplorerAction(multiSelected, 'hide')}
                title="Hide selected"
              >
                <EyeOff size={11} />
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => bulkExplorerAction(multiSelected, 'show')}
                title="Show selected"
              >
                <Eye size={11} />
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => bulkExplorerAction(multiSelected, 'lock')}
                title="Lock selected"
              >
                <Lock size={11} />
              </button>
              <button
                type="button"
                className="chip-btn"
                onClick={() => bulkExplorerAction(multiSelected, 'unlock')}
                title="Unlock selected"
              >
                <Unlock size={11} />
              </button>
              <button
                type="button"
                className="chip-btn"
                style={{ color: '#ef4444' }}
                onClick={() => {
                  if (
                    window.confirm(
                      `Delete ${multiSelected.length} selected object(s)? (Locked items are kept)`
                    )
                  ) {
                    bulkExplorerAction(multiSelected, 'delete');
                    setMultiSelected([]);
                  }
                }}
                title="Delete selected"
              >
                <Trash2 size={11} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hierarchy Tree */}
      <div className="explorer-tree">
        <div className="explorer-root-label">{project.name}</div>

        {floorTrees.map(({ floor, floorIndex, groups }) => {
          const floorKey = `fl-${floor.id}`;
          const floorCollapsed = Boolean(collapsedNodes[floorKey]);

          return (
            <div key={floor.id} className="explorer-floor-group">
              <button
                type="button"
                className="explorer-node-btn"
                onClick={() => toggleCollapse(floorKey)}
              >
                {floorCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                <Layers size={13} />
                <strong>{floor.name}</strong>
              </button>

              {!floorCollapsed &&
                groups.map((grp) => {
                  const grpKey = `${floor.id}-${grp.kind}`;
                  const grpCollapsed = Boolean(collapsedNodes[grpKey]);
                  const allHidden = grp.items.length > 0 && grp.items.every((i) => i.hidden);

                  return (
                    <div key={grpKey} className="explorer-cat-group">
                      <div className="explorer-cat-row">
                        <button
                          type="button"
                          className="explorer-node-btn"
                          style={{ flex: 1 }}
                          onClick={() => toggleCollapse(grpKey)}
                        >
                          {grpCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                          <span>
                            {grp.label} ({grp.items.length})
                          </span>
                        </button>
                        {grp.items.length > 0 && (
                          <button
                            type="button"
                            className="explorer-mini-btn"
                            onClick={() => toggleCategoryHidden(floorIndex, grp.kind)}
                            title={allHidden ? `Show all ${grp.label}` : `Hide all ${grp.label}`}
                          >
                            {allHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                        )}
                      </div>

                      {!grpCollapsed &&
                        grp.items.map((entry) => {
                          const isSelected =
                            entry.id === selectedId ||
                            multiSelected.some((m) => m.id === entry.id);

                          return (
                            <div
                              key={entry.id}
                              className={`explorer-item-row ${isSelected ? 'selected' : ''} ${
                                entry.hidden ? 'is-hidden' : ''
                              }`}
                              onClick={(e) => handleRowClick(e, entry)}
                              onDoubleClick={() => startRename(entry)}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                setCtxMenu({ entry, x: e.clientX, y: e.clientY });
                              }}
                            >
                              <span className="explorer-item-icon">{getKindIcon(entry.kind)}</span>

                              {renamingKey === entry.id ? (
                                <input
                                  type="text"
                                  className="explorer-rename-input"
                                  value={renameText}
                                  autoFocus
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => setRenameText(e.target.value)}
                                  onBlur={() => commitRename(entry)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') commitRename(entry);
                                    if (e.key === 'Escape') setRenamingKey(null);
                                  }}
                                />
                              ) : (
                                <span className="explorer-item-name" title="Double-click to rename">
                                  {entry.name}
                                </span>
                              )}

                              <div
                                className="explorer-item-actions"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  className="explorer-mini-btn"
                                  onClick={() =>
                                    toggleObjectHidden(entry.floorIndex, entry.kind, entry.id)
                                  }
                                  title={entry.hidden ? 'Show' : 'Hide'}
                                >
                                  {entry.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                                </button>
                                <button
                                  type="button"
                                  className={`explorer-mini-btn ${entry.locked ? 'locked' : ''}`}
                                  onClick={() =>
                                    toggleObjectLocked(entry.floorIndex, entry.kind, entry.id)
                                  }
                                  title={entry.locked ? 'Unlock' : 'Lock'}
                                >
                                  {entry.locked ? <Lock size={12} /> : <Unlock size={12} />}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  );
                })}
            </div>
          );
        })}
      </div>

      {/* Explorer Right-Click Context Menu */}
      {ctxMenu && (
        <div
          className="context-menu"
          style={{
            left: Math.min(ctxMenu.x, window.innerWidth - 210),
            top: Math.min(ctxMenu.y, window.innerHeight - 280),
          }}
          onMouseLeave={() => setCtxMenu(null)}
        >
          <div className="context-menu-header">{ctxMenu.entry.name}</div>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              onSelectObject(ctxMenu.entry.floorIndex, ctxMenu.entry.kind, ctxMenu.entry.id);
              setCtxMenu(null);
            }}
          >
            Select &amp; Focus
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              startRename(ctxMenu.entry);
              setCtxMenu(null);
            }}
          >
            <Edit3 size={13} /> Rename
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              toggleObjectHidden(ctxMenu.entry.floorIndex, ctxMenu.entry.kind, ctxMenu.entry.id);
              setCtxMenu(null);
            }}
          >
            {ctxMenu.entry.hidden ? <Eye size={13} /> : <EyeOff size={13} />}
            {ctxMenu.entry.hidden ? 'Show' : 'Hide'}
          </button>
          <button
            type="button"
            className="context-item"
            onClick={() => {
              toggleObjectLocked(ctxMenu.entry.floorIndex, ctxMenu.entry.kind, ctxMenu.entry.id);
              setCtxMenu(null);
            }}
          >
            {ctxMenu.entry.locked ? <Unlock size={13} /> : <Lock size={13} />}
            {ctxMenu.entry.locked ? 'Unlock' : 'Lock'}
          </button>
          {ctxMenu.entry.kind !== 'room' && (
            <button
              type="button"
              className="context-item"
              onClick={() => {
                handleDuplicateEntry(ctxMenu.entry);
                setCtxMenu(null);
              }}
            >
              <Copy size={13} /> Duplicate
            </button>
          )}
          {(ctxMenu.entry.kind === 'furniture' ||
            ctxMenu.entry.kind === 'stair' ||
            ctxMenu.entry.kind === 'balcony') &&
            project.floors.length > 1 &&
            project.floors.map(
              (fl, idx) =>
                idx !== ctxMenu.entry.floorIndex && (
                  <button
                    key={fl.id}
                    type="button"
                    className="context-item"
                    onClick={() => {
                      moveObjectToFloor(
                        ctxMenu.entry.floorIndex,
                        ctxMenu.entry.kind as 'furniture' | 'stair' | 'balcony',
                        ctxMenu.entry.id,
                        idx
                      );
                      onToast(`Moved to ${fl.name}`);
                      setCtxMenu(null);
                    }}
                  >
                    <Layers size={13} /> Move to {fl.name}
                  </button>
                )
            )}
          <div className="context-sep" />
          <button
            type="button"
            className="context-item danger"
            onClick={() => {
              handleDeleteEntry(ctxMenu.entry);
              setCtxMenu(null);
            }}
          >
            <Trash2 size={13} /> Delete
          </button>
        </div>
      )}
    </aside>
  );
}
