import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
import { ContextMenu, type ContextTarget } from './components/ContextMenu';
import { ObjectExplorerPanel, type ExplorerKind } from './components/explorer/ObjectExplorerPanel';
import { PlotPreview2D } from './components/PlotPreview2D';
import { PlotRightInspector } from './components/PlotRightInspector';
import { PlotSetup } from './components/PlotSetup';
import { RoomsRightInspector } from './components/RoomsRightInspector';
import { RoomsSidebar, type DrawTool } from './components/RoomsSidebar';
import { View3DSidebar, type View3DOptions } from './components/View3DSidebar';
import { FurnitureCatalogue } from './components/furnish/FurnitureCatalogue';
import { FurnitureGridOverlay } from './components/furnish/FurnitureGridOverlay';
import { TabbedFurnitureInspector } from './components/furnish/TabbedFurnitureInspector';
import {
  InteriorDesignLeftPanel,
  InteriorDesignRightPanel,
} from './components/interior/InteriorDesignView';
import { StudioHeader } from './components/studio/StudioHeader';
import { WorkflowBar } from './components/studio/WorkflowBar';
import { useHouseStore } from './store/useHouseStore';
import type { Point2D } from './types/house';
import { distance2D, getBoundingBox } from './utils/geometry';
import { clampOpeningOffset, getNudgeStepMeters } from './utils/nudge';
import {
  getLastActiveProjectId,
  loadProjectFromDB,
  saveProjectToDB,
  setLastActiveProjectId,
} from './utils/storage';
import { formatLength } from './utils/units';
import './App.css';
import './styles/studio.css';

const RoomsEditor2D = lazy(() =>
  import('./components/RoomsEditor2D').then((m) => ({ default: m.RoomsEditor2D }))
);
const View3D = lazy(() => import('./components/View3D').then((m) => ({ default: m.View3D })));
const ReviewExportView = lazy(() =>
  import('./components/export/ReviewExportView').then((m) => ({ default: m.ReviewExportView }))
);
const ProjectManagerModal = lazy(() =>
  import('./components/ProjectManagerModal').then((m) => ({ default: m.ProjectManagerModal }))
);
const StaircaseCatalogueModal = lazy(() =>
  import('./components/stairs/StaircaseCatalogueModal').then((m) => ({
    default: m.StaircaseCatalogueModal,
  }))
);
const DoorGateLibraryModal = lazy(() =>
  import('./components/doors/DoorGateLibraryModal').then((m) => ({
    default: m.DoorGateLibraryModal,
  }))
);

export function App() {
  const {
    project,
    activeStep,
    setActiveStep,
    theme,
    loadSampleHouse,
    loadProject,
    setActiveFloor,
    undo,
    redo,
    addStair,
    updateStair,
    deleteWall,
    deleteRoom,
    deleteOpening,
    deleteStair,
    deleteBalcony,
    deleteFurniture,
    duplicateWall,
    duplicateOpening,
    duplicateStair,
    duplicateBalcony,
    duplicateFurniture,
    updateWall,
    updateOpening,
    updateRoomVertices,
    updateBalcony,
    updateFurniture,
    copyToClipboard,
    pasteFromClipboard,
  } = useHouseStore();

  const [leftOpen, setLeftOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 960 : true
  );
  const [rightOpen, setRightOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1100 : true
  );
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [toast, setToast] = useState<string | null>(null);

  // 2D Rooms state
  const [tool, setTool] = useState<DrawTool>('rect_room');
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [wallKind, setWallKind] = useState<'outer' | 'inner'>('outer');
  const [selectedWallId, setSelectedWallId] = useState<string | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [selectedOpeningId, setSelectedOpeningId] = useState<string | null>(null);
  const [selectedStairId, setSelectedStairId] = useState<string | null>(null);
  const [selectedBalconyId, setSelectedBalconyId] = useState<string | null>(null);
  const [selectedWallEndpoint, setSelectedWallEndpoint] = useState<'start' | 'end' | null>(null);
  const [selectedRoomVertexIdx, setSelectedRoomVertexIdx] = useState<number | null>(null);
  const [roomPreviewVertices, setRoomPreviewVertices] = useState<Point2D[] | null>(null);
  const [stairModalOpen, setStairModalOpen] = useState(false);
  const [doorModalOpen, setDoorModalOpen] = useState(false);

  // 3D & Furnish state
  const [view3DOptions, setView3DOptions] = useState<View3DOptions>({
    lighting: 'day',
    lookInside: false,
    selectedLevel: 'all',
    showRoof: true,
    hideNearWalls: false,
    showRoomLabels: true,
    showFurniture: true,
    cameraPreset: 'perspective',
    walkMode: false,
    performanceMode: 'balanced',
    showPerfHud: false,
  });
  const [resetCamSignal, setResetCamSignal] = useState(0);
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null);
  const [contextMenuTarget, setContextMenuTarget] = useState<ContextTarget | null>(null);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [visualGridOpen, setVisualGridOpen] = useState(false);
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const hydratedRef = useRef(false);

  // Restore last active project from IndexedDB on startup
  useEffect(() => {
    const lastId = getLastActiveProjectId();
    if (!lastId) {
      hydratedRef.current = true;
      return;
    }
    void loadProjectFromDB(lastId).then((saved) => {
      if (saved && saved.plot && Array.isArray(saved.floors)) {
        loadProject(saved);
      }
      hydratedRef.current = true;
    });
  }, [loadProject]);

  // Autosave to IndexedDB
  useEffect(() => {
    if (!hydratedRef.current) return;
    const timer = setTimeout(() => {
      setSaveStatus('saving');
      setLastActiveProjectId(project.id);
      void saveProjectToDB(project).then(() => setSaveStatus('saved'));
    }, 500);
    return () => clearTimeout(timer);
  }, [project]);

  // Global keyboard shortcuts (Arrows precision nudge / Undo / Redo / Delete / Copy / Paste / Duplicate / Rotate / Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      // Arrow-key precision movement (disabled during first-person Walk Inside)
      if (
        !view3DOptions.walkMode &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        const hasSelection =
          selectedFurnitureId ||
          selectedOpeningId ||
          selectedStairId ||
          selectedBalconyId ||
          selectedWallId ||
          selectedRoomId;
        if (!hasSelection) return;

        e.preventDefault();
        const stepM = getNudgeStepMeters(project.units.length, e.shiftKey, e.ctrlKey || e.metaKey);
        const dx = e.key === 'ArrowRight' ? stepM : e.key === 'ArrowLeft' ? -stepM : 0;
        const dz = e.key === 'ArrowDown' ? stepM : e.key === 'ArrowUp' ? -stepM : 0;
        const recordHistory = !e.repeat;
        const activeFloor = project.floors[project.activeFloorIndex];
        if (!activeFloor) return;

        if (selectedFurnitureId) {
          const item = activeFloor.furniture.find((f) => f.id === selectedFurnitureId);
          if (item && !item.locked) {
            const nx = item.position.x + dx;
            const nz = item.position.z + dz;
            updateFurniture(item.id, { position: { ...item.position, x: nx, z: nz } }, recordHistory);
            showToast(
              `Nudged ${formatLength(stepM, project.units.length)} → (${formatLength(
                nx,
                project.units.length
              )}, ${formatLength(nz, project.units.length)})`
            );
          }
        } else if (selectedStairId) {
          const st = activeFloor.stairs.find((s) => s.id === selectedStairId);
          if (st && !st.locked) {
            const nx = st.position.x + dx;
            const ny = st.position.y + dz;
            updateStair(st.id, { position: { x: nx, y: ny } }, recordHistory);
            showToast(
              `Nudged ${formatLength(stepM, project.units.length)} → (${formatLength(
                nx,
                project.units.length
              )}, ${formatLength(ny, project.units.length)})`
            );
          }
        } else if (selectedBalconyId) {
          const bal = (activeFloor.balconies ?? []).find((b) => b.id === selectedBalconyId);
          if (bal && !bal.locked) {
            const nx = bal.position.x + dx;
            const ny = bal.position.y + dz;
            updateBalcony(bal.id, { position: { x: nx, y: ny } }, recordHistory);
            showToast(
              `Nudged ${formatLength(stepM, project.units.length)} → (${formatLength(
                nx,
                project.units.length
              )}, ${formatLength(ny, project.units.length)})`
            );
          }
        } else if (selectedOpeningId) {
          const op = activeFloor.openings.find((o) => o.id === selectedOpeningId);
          const wall = op ? activeFloor.walls.find((w) => w.id === op.wallId) : null;
          if (op && wall && !op.locked) {
            const wallLen = distance2D(wall.start, wall.end);
            const delta =
              e.key === 'ArrowRight' || e.key === 'ArrowDown' ? stepM : -stepM;
            const nextOff = clampOpeningOffset(op.offsetM, delta, op.widthM, wallLen);
            updateOpening(op.id, { offsetM: nextOff }, recordHistory);
            showToast(`Slid opening → ${formatLength(nextOff, project.units.length)}`);
          }
        } else if (selectedWallId) {
          const w = activeFloor.walls.find((x) => x.id === selectedWallId);
          if (w && !w.locked) {
            if (selectedWallEndpoint === 'start') {
              const ns = { x: w.start.x + dx, y: w.start.y + dz };
              updateWall(w.id, { start: ns }, recordHistory);
              showToast(
                `Start endpoint → (${formatLength(ns.x, project.units.length)}, ${formatLength(
                  ns.y,
                  project.units.length
                )})`
              );
            } else if (selectedWallEndpoint === 'end') {
              const ne = { x: w.end.x + dx, y: w.end.y + dz };
              updateWall(w.id, { end: ne }, recordHistory);
              showToast(
                `End endpoint → (${formatLength(ne.x, project.units.length)}, ${formatLength(
                  ne.y,
                  project.units.length
                )})`
              );
            } else {
              updateWall(
                w.id,
                {
                  start: { x: w.start.x + dx, y: w.start.y + dz },
                  end: { x: w.end.x + dx, y: w.end.y + dz },
                },
                recordHistory
              );
              showToast(`Moved wall ${formatLength(stepM, project.units.length)}`);
            }
          }
        } else if (selectedRoomId) {
          const r = activeFloor.rooms.find((x) => x.id === selectedRoomId);
          if (r && !r.locked) {
            if (selectedRoomVertexIdx !== null && r.vertices[selectedRoomVertexIdx]) {
              const nextVerts = r.vertices.map((v, idx) =>
                idx === selectedRoomVertexIdx ? { x: v.x + dx, y: v.y + dz } : v
              );
              updateRoomVertices(r.id, nextVerts, recordHistory);
              const nv = nextVerts[selectedRoomVertexIdx];
              showToast(
                `Corner ${selectedRoomVertexIdx + 1} → (${formatLength(
                  nv.x,
                  project.units.length
                )}, ${formatLength(nv.y, project.units.length)})`
              );
            } else {
              const nextVerts = r.vertices.map((v) => ({ x: v.x + dx, y: v.y + dz }));
              updateRoomVertices(r.id, nextVerts, recordHistory);
              showToast(`Moved room ${formatLength(stepM, project.units.length)}`);
            }
          }
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key === 'Escape') {
        setContextMenuTarget(null);
        setSelectedWallId(null);
        setSelectedRoomId(null);
        setSelectedOpeningId(null);
        setSelectedStairId(null);
        setSelectedBalconyId(null);
        setSelectedFurnitureId(null);
        setSelectedWallEndpoint(null);
        setSelectedRoomVertexIdx(null);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedFurnitureId) {
          deleteFurniture(selectedFurnitureId);
          setSelectedFurnitureId(null);
          showToast('Deleted furniture');
        } else if (selectedOpeningId) {
          deleteOpening(selectedOpeningId);
          setSelectedOpeningId(null);
          showToast('Deleted opening');
        } else if (selectedStairId) {
          deleteStair(selectedStairId);
          setSelectedStairId(null);
          showToast('Deleted stairs');
        } else if (selectedBalconyId) {
          deleteBalcony(selectedBalconyId);
          setSelectedBalconyId(null);
          showToast('Deleted balcony');
        } else if (selectedWallId) {
          deleteWall(selectedWallId);
          setSelectedWallId(null);
          showToast('Deleted wall');
        } else if (selectedRoomId) {
          deleteRoom(selectedRoomId);
          setSelectedRoomId(null);
          showToast('Deleted room');
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedFurnitureId) copyToClipboard('furniture', selectedFurnitureId);
        else if (selectedOpeningId) copyToClipboard('opening', selectedOpeningId);
        else if (selectedStairId) copyToClipboard('stair', selectedStairId);
        else if (selectedWallId) copyToClipboard('wall', selectedWallId);
        showToast('Copied selection');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        const res = pasteFromClipboard();
        if (res) {
          if (res.kind === 'furniture') setSelectedFurnitureId(res.id);
          if (res.kind === 'stair') setSelectedStairId(res.id);
          if (res.kind === 'wall') setSelectedWallId(res.id);
          if (res.kind === 'opening') setSelectedOpeningId(res.id);
          showToast('Pasted');
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedFurnitureId) {
          const nid = duplicateFurniture(selectedFurnitureId);
          if (nid) setSelectedFurnitureId(nid);
        } else if (selectedOpeningId) {
          const nid = duplicateOpening(selectedOpeningId);
          if (nid) setSelectedOpeningId(nid);
        } else if (selectedStairId) {
          const nid = duplicateStair(selectedStairId);
          if (nid) setSelectedStairId(nid);
        } else if (selectedBalconyId) {
          const nid = duplicateBalcony(selectedBalconyId);
          if (nid) setSelectedBalconyId(nid);
        } else if (selectedWallId) {
          const nid = duplicateWall(selectedWallId);
          if (nid) setSelectedWallId(nid);
        }
        return;
      }
      if (e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey) {
        if (selectedFurnitureId) {
          const f = project.floors[project.activeFloorIndex]?.furniture.find(
            (x) => x.id === selectedFurnitureId
          );
          if (f && !f.locked) {
            updateFurniture(f.id, { rotationDeg: (f.rotationDeg + 90) % 360 }, true);
          }
        } else if (selectedStairId) {
          const st = project.floors[project.activeFloorIndex]?.stairs.find(
            (x) => x.id === selectedStairId
          );
          if (st) {
            updateStair(st.id, { rotationDeg: (st.rotationDeg + 90) % 360 }, true);
          }
        } else if (selectedBalconyId) {
          const bal = (project.floors[project.activeFloorIndex]?.balconies ?? []).find(
            (x) => x.id === selectedBalconyId
          );
          if (bal && !bal.locked) {
            updateBalcony(bal.id, { rotationDeg: (bal.rotationDeg + 90) % 360 }, true);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    undo,
    redo,
    selectedFurnitureId,
    selectedOpeningId,
    selectedStairId,
    selectedBalconyId,
    selectedWallId,
    selectedRoomId,
    project.floors,
    project.activeFloorIndex,
    deleteFurniture,
    deleteOpening,
    deleteStair,
    deleteWall,
    deleteRoom,
    copyToClipboard,
    pasteFromClipboard,
    duplicateFurniture,
    duplicateOpening,
    duplicateStair,
    duplicateWall,
    updateWall,
    updateOpening,
    updateRoomVertices,
    updateFurniture,
    updateStair,
    view3DOptions.walkMode,
    project.units.length,
    selectedWallEndpoint,
    selectedRoomVertexIdx,
  ]);

  const exitToOutside = () => {
    setView3DOptions((o) => ({
      ...o,
      lookInside: false,
      selectedLevel: 'all',
      walkMode: false,
    }));
  };

  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const selectedStair = floor.stairs.find((s) => s.id === selectedStairId) ?? null;

  const leftTitle =
    activeStep === 'plot'
      ? 'Plot Setup'
      : activeStep === 'rooms'
        ? 'Rooms & Structure'
        : activeStep === 'view3d'
          ? '3D Controls'
          : activeStep === 'furnish'
            ? 'Furniture Library'
            : 'Finishes & Paint';

  const rightTitle =
    activeStep === 'plot'
      ? 'Plot Inspector'
      : activeStep === 'rooms'
        ? 'Selection Properties'
        : activeStep === 'view3d'
          ? 'Structure & Floor'
          : activeStep === 'furnish'
            ? 'Item Inspector'
            : 'Smart Assistant';

  const is3DStep = activeStep === 'view3d' || activeStep === 'furnish' || activeStep === 'interior';
  const activeSelectedId =
    selectedFurnitureId ??
    selectedOpeningId ??
    selectedStairId ??
    selectedBalconyId ??
    selectedWallId ??
    selectedRoomId;

  const handleSelectFromExplorer = (floorIndex: number, kind: ExplorerKind, id: string) => {
    setActiveFloor(floorIndex);
    setSelectedWallId(kind === 'wall' ? id : null);
    setSelectedRoomId(kind === 'room' ? id : null);
    setSelectedOpeningId(
      kind === 'door' || kind === 'window' || kind === 'opening' ? id : null
    );
    setSelectedStairId(kind === 'stair' ? id : null);
    setSelectedBalconyId(kind === 'balcony' ? id : null);
    setSelectedFurnitureId(kind === 'furniture' ? id : null);
    setRightOpen(true);

    if (kind === 'furniture' && activeStep !== 'rooms' && activeStep !== 'view3d' && activeStep !== 'furnish') {
      setActiveStep('furnish');
    } else if (kind !== 'furniture' && (activeStep === 'plot' || activeStep === 'export')) {
      setActiveStep('rooms');
    }
  };

  return (
    <div className={`app-shell theme-${theme}`}>
      <StudioHeader
        saveStatus={saveStatus}
        explorerOpen={explorerOpen}
        onToggleExplorer={() => setExplorerOpen((v) => !v)}
        onOpenProjects={() => setProjectsModalOpen(true)}
        onLoadSample={() => {
          loadSampleHouse();
          setSelectedWallId(null);
          setSelectedRoomId(null);
          setSelectedOpeningId(null);
          setSelectedStairId(null);
          setSelectedBalconyId(null);
          setSelectedFurnitureId(null);
          showToast('Loaded 2-Floor Sample Villa');
        }}
        onQuickExport={() => setActiveStep('export')}
      />

      <WorkflowBar activeStep={activeStep} onSelectStep={setActiveStep} />

      {/* Main 3-Pane Studio Workspace */}
      {activeStep === 'export' ? (
        <main className="studio-workspace">
          <Suspense fallback={<div className="panel-scroll">Loading Review &amp; Export...</div>}>
            <ReviewExportView onOpenProjectsModal={() => setProjectsModalOpen(true)} />
          </Suspense>
        </main>
      ) : (
        <main className="studio-workspace">
          <ObjectExplorerPanel
            open={explorerOpen}
            onClose={() => setExplorerOpen(false)}
            selectedId={activeSelectedId}
            onSelectObject={handleSelectFromExplorer}
            onToast={showToast}
          />
          {/* Left Sidebar */}
          <aside className={`studio-sidebar left ${leftOpen ? '' : 'collapsed'}`}>
            <div className="sidebar-header">
              <span>{leftTitle}</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setLeftOpen(false)}
                title="Collapse left panel"
              >
                <ChevronLeft size={14} />
              </button>
            </div>
            {activeStep === 'plot' && <PlotSetup />}
            {activeStep === 'rooms' && (
              <RoomsSidebar
                tool={tool}
                setTool={setTool}
                snapEnabled={snapEnabled}
                setSnapEnabled={setSnapEnabled}
                wallKind={wallKind}
                setWallKind={setWallKind}
                selectedWallId={selectedWallId}
                setSelectedWallId={setSelectedWallId}
                selectedRoomId={selectedRoomId}
                setSelectedRoomId={setSelectedRoomId}
                selectedOpeningId={selectedOpeningId}
                setSelectedOpeningId={setSelectedOpeningId}
                selectedStairId={selectedStairId}
                setSelectedStairId={setSelectedStairId}
                onOpenStairCatalogue={() => setStairModalOpen(true)}
                onOpenDoorLibrary={() => setDoorModalOpen(true)}
                onSelectBalcony={setSelectedBalconyId}
                onRoomPreview={setRoomPreviewVertices}
              />
            )}
            {activeStep === 'view3d' && (
              <View3DSidebar
                options={view3DOptions}
                setOptions={setView3DOptions}
                onResetCamera={() => setResetCamSignal((n) => n + 1)}
                onExitToOutside={exitToOutside}
                selectedRoomId={selectedRoomId}
                setSelectedRoomId={setSelectedRoomId}
              />
            )}
            {activeStep === 'furnish' && <FurnitureCatalogue />}
            {activeStep === 'interior' && <InteriorDesignLeftPanel />}
          </aside>

          {/* Center Viewport */}
          <section className="studio-viewport">
            {!leftOpen && (
              <button
                type="button"
                className="sidebar-toggle-fab left"
                onClick={() => setLeftOpen(true)}
                title="Expand left panel"
              >
                <ChevronRight size={15} />
              </button>
            )}
            {!rightOpen && (
              <button
                type="button"
                className="sidebar-toggle-fab right"
                onClick={() => setRightOpen(true)}
                title="Expand right inspector"
              >
                <ChevronLeft size={15} />
              </button>
            )}

            {activeStep === 'furnish' && (
              <div style={{ position: 'absolute', top: 18, left: leftOpen ? 18 : 54, zIndex: 22 }}>
                <button
                  type="button"
                  className="btn-secondary icon-text-btn"
                  style={{ boxShadow: 'var(--shadow-md)' }}
                  onClick={() => setVisualGridOpen((v) => !v)}
                >
                  <LayoutGrid size={14} /> {visualGridOpen ? 'Hide Visual Grid' : 'Visual Catalogue Grid'}
                </button>
              </div>
            )}

            {activeStep === 'plot' && <PlotPreview2D />}
            {activeStep === 'rooms' && (
              <Suspense fallback={<div className="panel-scroll">Loading 2D Floor Plan...</div>}>
                <RoomsEditor2D
                  tool={tool}
                  snapEnabled={snapEnabled}
                  wallKind={wallKind}
                  selectedWallId={selectedWallId}
                  setSelectedWallId={setSelectedWallId}
                  selectedRoomId={selectedRoomId}
                  setSelectedRoomId={setSelectedRoomId}
                  selectedOpeningId={selectedOpeningId}
                  setSelectedOpeningId={setSelectedOpeningId}
                  selectedStairId={selectedStairId}
                  setSelectedStairId={setSelectedStairId}
                  selectedFurnitureId={selectedFurnitureId}
                  setSelectedFurnitureId={setSelectedFurnitureId}
                  selectedBalconyId={selectedBalconyId}
                  setSelectedBalconyId={setSelectedBalconyId}
                  selectedWallEndpoint={selectedWallEndpoint}
                  setSelectedWallEndpoint={setSelectedWallEndpoint}
                  selectedRoomVertexIdx={selectedRoomVertexIdx}
                  setSelectedRoomVertexIdx={setSelectedRoomVertexIdx}
                  roomPreviewVertices={roomPreviewVertices}
                  onRoomCreated={() => {
                    setTool('select');
                    setRightOpen(true);
                  }}
                  onOpenContextMenu={setContextMenuTarget}
                />
              </Suspense>
            )}
            {is3DStep && (
              <Suspense fallback={<div className="panel-scroll">Loading 3D Viewport...</div>}>
                <View3D
                  options={
                    activeStep === 'furnish' || activeStep === 'interior'
                      ? {
                          ...view3DOptions,
                          lookInside: true,
                          selectedLevel: project.activeFloorIndex,
                        }
                      : view3DOptions
                  }
                  setOptions={setView3DOptions}
                  resetSignal={resetCamSignal}
                  onResetCamera={() => setResetCamSignal((n) => n + 1)}
                  onExitWalk={exitToOutside}
                  selectedFurnitureId={selectedFurnitureId}
                  onSelectFurniture={setSelectedFurnitureId}
                  selectedBalconyId={selectedBalconyId}
                  onSelectBalcony={(id) => {
                    setSelectedBalconyId(id);
                    if (id) setRightOpen(true);
                  }}
                  onSelectRoomId={(roomId, floorIdx) => {
                    setActiveFloor(floorIdx);
                    setSelectedWallId(null);
                    setSelectedOpeningId(null);
                    setSelectedStairId(null);
                    setSelectedBalconyId(null);
                    setSelectedFurnitureId(null);
                    setSelectedRoomId(roomId);
                    setLeftOpen(true);
                  }}
                  onOpenContextMenu={setContextMenuTarget}
                />
              </Suspense>
            )}

            {activeStep === 'furnish' && (
              <FurnitureGridOverlay
                open={visualGridOpen}
                onClose={() => setVisualGridOpen(false)}
                onPlaced={(id, name) => {
                  setSelectedFurnitureId(id);
                  showToast(`Placed ${name}`);
                }}
              />
            )}
          </section>

          {/* Right Property Inspector */}
          <aside className={`studio-sidebar right ${rightOpen ? '' : 'collapsed'}`}>
            <div className="sidebar-header">
              <span>{rightTitle}</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setRightOpen(false)}
                title="Collapse right inspector"
              >
                <ChevronRight size={14} />
              </button>
            </div>
            {activeStep === 'plot' && <PlotRightInspector />}
            {activeStep === 'rooms' && (
              <RoomsRightInspector
                selectedWallId={selectedWallId}
                setSelectedWallId={setSelectedWallId}
                selectedRoomId={selectedRoomId}
                setSelectedRoomId={setSelectedRoomId}
                selectedOpeningId={selectedOpeningId}
                setSelectedOpeningId={setSelectedOpeningId}
                selectedStairId={selectedStairId}
                setSelectedStairId={setSelectedStairId}
                selectedBalconyId={selectedBalconyId}
                setSelectedBalconyId={setSelectedBalconyId}
                onOpenStairCatalogue={() => setStairModalOpen(true)}
                onOpenDoorLibrary={() => setDoorModalOpen(true)}
                onRoomPreview={setRoomPreviewVertices}
              />
            )}
            {activeStep === 'view3d' &&
              (selectedFurnitureId ? (
                <TabbedFurnitureInspector
                  selectedFurnitureId={selectedFurnitureId}
                  setSelectedFurnitureId={setSelectedFurnitureId}
                />
              ) : selectedBalconyId ||
                selectedRoomId ||
                selectedStairId ||
                selectedWallId ||
                selectedOpeningId ? (
                <RoomsRightInspector
                  selectedWallId={selectedWallId}
                  setSelectedWallId={setSelectedWallId}
                  selectedRoomId={selectedRoomId}
                  setSelectedRoomId={setSelectedRoomId}
                  selectedOpeningId={selectedOpeningId}
                  setSelectedOpeningId={setSelectedOpeningId}
                  selectedStairId={selectedStairId}
                  setSelectedStairId={setSelectedStairId}
                  selectedBalconyId={selectedBalconyId}
                  setSelectedBalconyId={setSelectedBalconyId}
                  onOpenStairCatalogue={() => setStairModalOpen(true)}
                  onOpenDoorLibrary={() => setDoorModalOpen(true)}
                  onRoomPreview={setRoomPreviewVertices}
                />
              ) : (
                <PlotRightInspector />
              ))}
            {activeStep === 'furnish' && (
              <TabbedFurnitureInspector
                selectedFurnitureId={selectedFurnitureId}
                setSelectedFurnitureId={setSelectedFurnitureId}
              />
            )}
            {activeStep === 'interior' && <InteriorDesignRightPanel />}
          </aside>
        </main>
      )}

      <Suspense fallback={null}>
        {projectsModalOpen && (
          <ProjectManagerModal
            open={projectsModalOpen}
            onClose={() => setProjectsModalOpen(false)}
          />
        )}
        {doorModalOpen && (
          <DoorGateLibraryModal
            open={doorModalOpen}
            onClose={() => setDoorModalOpen(false)}
            selectedWallId={selectedWallId}
            selectedOpeningId={selectedOpeningId}
            onPlacedOpening={(id) => {
              setSelectedWallId(null);
              setSelectedRoomId(null);
              setSelectedStairId(null);
              setSelectedBalconyId(null);
              setSelectedOpeningId(id);
            }}
            onToast={showToast}
          />
        )}
        {stairModalOpen && (
          <StaircaseCatalogueModal
            open={stairModalOpen}
            onClose={() => setStairModalOpen(false)}
            editingStair={selectedStair}
            onAddStair={(item, custom) => {
              const center =
                floor.rooms.length > 0
                  ? (() => {
                      const b = getBoundingBox(floor.rooms[0].vertices);
                      return { x: b.minX + b.width / 2, y: b.minY + b.height / 2 };
                    })()
                  : { x: project.plot.widthM / 2, y: project.plot.lengthM / 2 };
              const id = addStair(center, item.category, {
                widthM: item.defaultWidthM,
                lengthM: item.defaultLengthM,
                styleId: item.id,
                name: item.name,
                variant: item.variant,
                material: custom.material,
                color: custom.color,
                railingStyle: custom.railingStyle,
                stepDesign: custom.stepDesign,
              });
              setSelectedWallId(null);
              setSelectedRoomId(null);
              setSelectedOpeningId(null);
              setSelectedStairId(id);
              setTool('select');
              showToast(`Added ${item.name}`);
            }}
            onApplyToSelected={(stairId, item, custom) => {
              updateStair(
                stairId,
                {
                  type: item.category,
                  styleId: item.id,
                  name: item.name,
                  variant: item.variant,
                  widthM: item.defaultWidthM,
                  lengthM: item.defaultLengthM,
                  material: custom.material,
                  color: custom.color,
                  railingStyle: custom.railingStyle,
                  stepDesign: custom.stepDesign,
                },
                true
              );
              showToast(`Updated to ${item.name}`);
            }}
          />
        )}
      </Suspense>

      <ContextMenu
        target={contextMenuTarget}
        onClose={() => setContextMenuTarget(null)}
        onSelectTarget={(kind, id) => {
          setSelectedWallId(kind === 'wall' ? id : null);
          setSelectedRoomId(kind === 'room' ? id : null);
          setSelectedOpeningId(
            kind === 'door' || kind === 'window' || kind === 'opening' ? id : null
          );
          setSelectedStairId(kind === 'stair' ? id : null);
          setSelectedBalconyId(kind === 'balcony' ? id : null);
          setSelectedFurnitureId(kind === 'furniture' ? id : null);
        }}
        onOpenStairCatalogue={() => setStairModalOpen(true)}
        onToast={showToast}
      />

      {toast && <div className="studio-toast">{toast}</div>}
    </div>
  );
}

export default App;
