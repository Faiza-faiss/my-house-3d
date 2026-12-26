import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, LayoutGrid } from 'lucide-react';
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
import { getBoundingBox } from './utils/geometry';
import { saveProjectToDB } from './utils/storage';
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

export function App() {
  const {
    project,
    activeStep,
    setActiveStep,
    theme,
    loadSampleHouse,
    undo,
    redo,
    addStair,
    updateStair,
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
  const [stairModalOpen, setStairModalOpen] = useState(false);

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
  });
  const [resetCamSignal, setResetCamSignal] = useState(0);
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null);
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

  // Autosave to IndexedDB
  useEffect(() => {
    const timer = setTimeout(() => {
      setSaveStatus('saving');
      void saveProjectToDB(project).then(() => setSaveStatus('saved'));
    }, 500);
    return () => clearTimeout(timer);
  }, [project]);

  // Global keyboard shortcuts (Undo / Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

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

  return (
    <div className={`app-shell theme-${theme}`}>
      <StudioHeader
        saveStatus={saveStatus}
        onOpenProjects={() => setProjectsModalOpen(true)}
        onLoadSample={() => {
          loadSampleHouse();
          setSelectedWallId(null);
          setSelectedRoomId(null);
          setSelectedOpeningId(null);
          setSelectedStairId(null);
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
              />
            )}
            {activeStep === 'view3d' && (
              <View3DSidebar
                options={view3DOptions}
                setOptions={setView3DOptions}
                onResetCamera={() => setResetCamSignal((n) => n + 1)}
                onExitToOutside={exitToOutside}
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
                onOpenStairCatalogue={() => setStairModalOpen(true)}
              />
            )}
            {activeStep === 'view3d' && <PlotRightInspector />}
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

      {toast && <div className="studio-toast">{toast}</div>}
    </div>
  );
}

export default App;
