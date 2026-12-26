import {
  CheckCircle2,
  Download,
  FolderOpen,
  HelpCircle,
  Home,
  ListTree,
  Moon,
  Redo2,
  Sparkles,
  Sun,
  Undo2,
} from 'lucide-react';
import { useHouseStore } from '../../store/useHouseStore';
import type { AreaUnit, LengthUnit } from '../../types/house';
import { AREA_UNIT_LABELS, LENGTH_UNIT_LABELS } from '../../utils/units';

interface StudioHeaderProps {
  saveStatus: 'saved' | 'saving';
  explorerOpen: boolean;
  onToggleExplorer: () => void;
  onOpenProjects: () => void;
  onLoadSample: () => void;
  onQuickExport: () => void;
}

export function StudioHeader({
  saveStatus,
  explorerOpen,
  onToggleExplorer,
  onOpenProjects,
  onLoadSample,
  onQuickExport,
}: StudioHeaderProps) {
  const {
    project,
    theme,
    showTips,
    undoStack,
    redoStack,
    undo,
    redo,
    toggleTheme,
    toggleTips,
    setLengthUnit,
    setAreaUnit,
    setProjectName,
  } = useHouseStore();

  return (
    <header className="studio-header">
      <div className="studio-brand">
        <div className="studio-logo">
          <Home size={17} />
        </div>
        <input
          type="text"
          className="studio-project-input"
          value={project.name}
          onChange={(e) => setProjectName(e.target.value)}
          aria-label="Project name"
        />
        <span className="save-badge" title="Autosaved in IndexedDB">
          <CheckCircle2 size={12} />
          {saveStatus === 'saving' ? 'Saving...' : 'Saved'}
        </span>
      </div>

      <div className="studio-header-actions">
        <button
          type="button"
          className="icon-btn"
          onClick={undo}
          disabled={undoStack.length === 0}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={redo}
          disabled={redoStack.length === 0}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
        >
          <Redo2 size={16} />
        </button>

        <div className="divider-v" />

        <button
          type="button"
          className={`btn-secondary icon-text-btn sample-btn ${explorerOpen ? 'btn-active-outline' : ''}`}
          onClick={onToggleExplorer}
          title="Open Object Explorer (Project Hierarchy)"
        >
          <ListTree size={14} /> Explorer
        </button>

        <button
          type="button"
          className="btn-secondary icon-text-btn sample-btn"
          onClick={onLoadSample}
          title="Load 2-floor sample house"
        >
          <Sparkles size={14} /> Sample House
        </button>

        <button
          type="button"
          className="btn-secondary icon-text-btn sample-btn"
          onClick={onOpenProjects}
          title="Saved Projects & Settings"
        >
          <FolderOpen size={14} /> Projects
        </button>

        <div className="divider-v" />

        <select
          className="unit-select"
          value={project.units.length}
          onChange={(e) => setLengthUnit(e.target.value as LengthUnit)}
          aria-label="Length unit"
        >
          {(Object.keys(LENGTH_UNIT_LABELS) as LengthUnit[]).map((u) => (
            <option key={u} value={u}>
              {LENGTH_UNIT_LABELS[u]}
            </option>
          ))}
        </select>

        <select
          className="unit-select"
          value={project.units.area}
          onChange={(e) => setAreaUnit(e.target.value as AreaUnit)}
          aria-label="Area unit"
        >
          {(Object.keys(AREA_UNIT_LABELS) as AreaUnit[]).map((u) => (
            <option key={u} value={u}>
              {AREA_UNIT_LABELS[u]}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`icon-btn ${showTips ? 'active' : ''}`}
          onClick={toggleTips}
          title="Toggle help tips"
          aria-label="Toggle help tips"
        >
          <HelpCircle size={16} />
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={toggleTheme}
          title="Toggle light/dark mode"
          aria-label="Toggle light/dark mode"
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>

        <button
          type="button"
          className="btn-primary icon-text-btn sample-btn"
          onClick={onQuickExport}
          title="Review & Export"
        >
          <Download size={14} /> Export
        </button>
      </div>
    </header>
  );
}
