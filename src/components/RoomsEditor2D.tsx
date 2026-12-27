import { useEffect, useMemo, useRef, useState } from 'react';
import { Arc, Circle, Group, Label, Layer, Line, Rect, Stage, Tag, Text } from 'react-konva';
import type Konva from 'konva';
import { AlertTriangle, Maximize, Ruler, ZoomIn, ZoomOut } from 'lucide-react';
import { useHouseStore } from '../store/useHouseStore';
import type { Point2D } from '../types/house';
import { distance2D, getBoundingBox, getBuildableRect, getPlotVertices, polygonAreaSqM } from '../utils/geometry';
import { getBalconyRailingSegments, getLocalBalconyVertices } from '../utils/balconyGeometry';
import { formatArea, formatLength, parseLengthInput } from '../utils/units';
import { detectOverlappingWalls } from '../utils/wallOverlap';
import { simplifyFreehandToWalls, snapPoint, type SnapResult } from '../utils/wallGeometry';
import type { ContextTarget } from './ContextMenu';
import type { DrawTool } from './RoomsSidebar';

interface RoomsEditor2DProps {
  tool: DrawTool;
  snapEnabled: boolean;
  wallKind: 'outer' | 'inner';
  selectedWallId: string | null;
  setSelectedWallId: (id: string | null) => void;
  selectedRoomId: string | null;
  setSelectedRoomId: (id: string | null) => void;
  selectedOpeningId: string | null;
  setSelectedOpeningId: (id: string | null) => void;
  selectedStairId: string | null;
  setSelectedStairId: (id: string | null) => void;
  selectedFurnitureId?: string | null;
  setSelectedFurnitureId?: (id: string | null) => void;
  selectedBalconyId?: string | null;
  setSelectedBalconyId?: (id: string | null) => void;
  selectedWallEndpoint?: 'start' | 'end' | null;
  setSelectedWallEndpoint?: (ep: 'start' | 'end' | null) => void;
  selectedRoomVertexIdx?: number | null;
  setSelectedRoomVertexIdx?: (idx: number | null) => void;
  roomPreviewVertices?: Point2D[] | null;
  onRoomCreated?: (roomId: string) => void;
  onOpenContextMenu?: (target: ContextTarget) => void;
}

export function RoomsEditor2D({
  tool,
  snapEnabled,
  wallKind,
  selectedWallId,
  setSelectedWallId,
  selectedRoomId,
  setSelectedRoomId,
  selectedOpeningId,
  setSelectedOpeningId,
  selectedStairId,
  setSelectedStairId,
  selectedFurnitureId,
  setSelectedFurnitureId,
  selectedBalconyId,
  setSelectedBalconyId,
  selectedWallEndpoint,
  setSelectedWallEndpoint,
  selectedRoomVertexIdx,
  setSelectedRoomVertexIdx,
  roomPreviewVertices,
  onRoomCreated,
  onOpenContextMenu,
}: RoomsEditor2DProps) {
  const {
    project,
    addWall,
    addRoomWithWalls,
    updateWall,
    addOpening,
    addStair,
    updateStair,
    updateFurniture,
    updateBalcony,
    updateRoomVertices,
    pushHistory,
  } = useHouseStore();
  const floor = project.floors[project.activeFloorIndex] ?? project.floors[0];
  const { plot, units } = project;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 });

  // Pixels per meter & pan offset
  const [ppm, setPpm] = useState(32);
  const [pan, setPan] = useState({ x: 80, y: 60 });

  // Drawing state
  const [drawStart, setDrawStart] = useState<Point2D | null>(null);
  const [cursorM, setCursorM] = useState<Point2D | null>(null);
  const [snapInfo, setSnapInfo] = useState<SnapResult | null>(null);
  const [freehandPts, setFreehandPts] = useState<Point2D[]>([]);
  const [isPanning, setIsPanning] = useState(false);
  const lastPanPointer = useRef<{ x: number; y: number } | null>(null);

  // Exact length quick-entry when drawing a wall
  const [exactLenText, setExactLenText] = useState('');
  const [showMeasurements, setShowMeasurements] = useState(true);
  const [hoveredWallId, setHoveredWallId] = useState<string | null>(null);
  const [hoverPx, setHoverPx] = useState<{ x: number; y: number } | null>(null);
  const [overlapInspectIdx, setOverlapInspectIdx] = useState(0);

  const overlapResult = useMemo(() => detectOverlappingWalls(floor.walls), [floor.walls]);
  const overlappingList = useMemo(
    () => Array.from(overlapResult.overlappingWallIds),
    [overlapResult.overlappingWallIds]
  );

  const plotVertices = getPlotVertices(plot);
  const buildable = getBuildableRect(plot);

  // Fit plot in view on mount or stage resize
  const fitToPlot = (w = stageSize.width, h = stageSize.height) => {
    const bbox = getBoundingBox(plotVertices);
    const padPx = 80;
    const scaleX = (w - padPx * 2) / Math.max(1, bbox.width);
    const scaleY = (h - padPx * 2) / Math.max(1, bbox.height);
    const nextPpm = Math.max(12, Math.min(80, Math.min(scaleX, scaleY)));
    const nextPanX = (w - bbox.width * nextPpm) / 2 - bbox.minX * nextPpm;
    const nextPanY = (h - bbox.height * nextPpm) / 2 - bbox.minY * nextPpm;
    setPpm(nextPpm);
    setPan({ x: nextPanX, y: nextPanY });
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 50 && height > 50) {
          setStageSize({ width, height });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    fitToPlot(stageSize.width, stageSize.height);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plot.widthM, plot.lengthM]);

  const gridSizeM =
    units.length === 'ft_in' || units.length === 'ft_dec' || units.length === 'in'
      ? 0.3048 // 1 ft grid
      : 0.5; // 0.5 m grid

  const stageToMeters = (sx: number, sy: number): Point2D => ({
    x: (sx - pan.x) / ppm,
    y: (sy - pan.y) / ppm,
  });

  const getSnappedFromPointer = (stage: Konva.Stage): SnapResult | null => {
    const pos = stage.getPointerPosition();
    if (!pos) return null;
    const raw = stageToMeters(pos.x, pos.y);
    return snapPoint(raw, floor.walls, plotVertices, gridSizeM, snapEnabled, 0.35);
  };

  const handlePointerDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;

    if (tool === 'select') {
      // Pan if clicking on empty stage background
      if (e.target === stage) {
        setSelectedWallId(null);
        setSelectedRoomId(null);
        setSelectedOpeningId(null);
        setSelectedStairId(null);
        setSelectedFurnitureId?.(null);
        setSelectedBalconyId?.(null);
        setSelectedWallEndpoint?.(null);
        setSelectedRoomVertexIdx?.(null);
        const pos = stage.getPointerPosition();
        if (pos) {
          setIsPanning(true);
          lastPanPointer.current = pos;
        }
      }
      return;
    }

    const snapped = getSnappedFromPointer(stage);
    if (!snapped) return;

    if (tool === 'stair') {
      const id = addStair(snapped.point);
      setSelectedWallId(null);
      setSelectedRoomId(null);
      setSelectedOpeningId(null);
      setSelectedStairId(id);
      return;
    }

    if (tool === 'door' || tool === 'window' || tool === 'opening') {
      const pos = stage.getPointerPosition();
      if (!pos) return;
      const raw = stageToMeters(pos.x, pos.y);
      // Find closest wall within 0.6 m
      let bestWallId: string | null = null;
      let bestDist = 0.6;
      let bestOffset = 0;
      for (const w of floor.walls) {
        const len = distance2D(w.start, w.end);
        if (len < 0.5) continue;
        const dx = (w.end.x - w.start.x) / len;
        const dy = (w.end.y - w.start.y) / len;
        const t = Math.max(0, Math.min(len, (raw.x - w.start.x) * dx + (raw.y - w.start.y) * dy));
        const px = w.start.x + t * dx;
        const py = w.start.y + t * dy;
        const d = distance2D(raw, { x: px, y: py });
        if (d < bestDist) {
          bestDist = d;
          bestWallId = w.id;
          bestOffset = t;
        }
      }
      if (bestWallId) {
        const id = addOpening(bestWallId, tool, bestOffset);
        if (id) {
          setSelectedWallId(null);
          setSelectedRoomId(null);
          setSelectedStairId(null);
          setSelectedOpeningId(id);
        }
      }
      return;
    }

    if (tool === 'freehand') {
      setFreehandPts([snapped.point]);
      return;
    }

    if (tool === 'rect_room' || tool === 'wall') {
      if (!drawStart) {
        setDrawStart(snapped.point);
        setCursorM(snapped.point);
        setExactLenText('');
      } else {
        // Second click completes shape
        if (tool === 'rect_room') {
          const w = Math.abs(snapped.point.x - drawStart.x);
          const h = Math.abs(snapped.point.y - drawStart.y);
          if (w >= 0.3 && h >= 0.3) {
            const minX = Math.min(drawStart.x, snapped.point.x);
            const maxX = Math.max(drawStart.x, snapped.point.x);
            const minY = Math.min(drawStart.y, snapped.point.y);
            const maxY = Math.max(drawStart.y, snapped.point.y);
            const id = addRoomWithWalls(
              [
                { x: minX, y: minY },
                { x: maxX, y: minY },
                { x: maxX, y: maxY },
                { x: minX, y: maxY },
              ],
              undefined,
              wallKind === 'outer'
            );
            setSelectedWallId(null);
            setSelectedOpeningId(null);
            setSelectedStairId(null);
            setSelectedFurnitureId?.(null);
            setSelectedBalconyId?.(null);
            setSelectedRoomId(id);
            onRoomCreated?.(id);
          }
        } else {
          if (distance2D(drawStart, snapped.point) >= 0.1) {
            addWall(drawStart, snapped.point, wallKind === 'outer');
          }
        }
        setDrawStart(null);
        setCursorM(null);
        setExactLenText('');
      }
    }
  };

  const handlePointerMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;

    if (isPanning && lastPanPointer.current) {
      const pos = stage.getPointerPosition();
      if (pos) {
        setPan((prev) => ({
          x: prev.x + (pos.x - lastPanPointer.current!.x),
          y: prev.y + (pos.y - lastPanPointer.current!.y),
        }));
        lastPanPointer.current = pos;
      }
      return;
    }

    const pos = stage.getPointerPosition();
    if (!pos) return;
    setHoverPx(pos);
    const raw = stageToMeters(pos.x, pos.y);

    if (tool === 'freehand' && freehandPts.length > 0) {
      const last = freehandPts[freehandPts.length - 1];
      if (distance2D(last, raw) > 0.12) {
        setFreehandPts((pts) => [...pts, raw]);
      }
      return;
    }

    if (tool !== 'select') {
      const snapped = snapPoint(raw, floor.walls, plotVertices, gridSizeM, snapEnabled, 0.35);
      setSnapInfo(snapped);
      setCursorM(snapped.point);
    } else {
      setSnapInfo(null);
    }
  };

  const handlePointerUp = () => {
    setIsPanning(false);
    lastPanPointer.current = null;

    if (tool === 'freehand' && freehandPts.length >= 2) {
      const { vertices, closed } = simplifyFreehandToWalls(freehandPts, 0.25);
      if (closed && vertices.length >= 3) {
        const id = addRoomWithWalls(vertices, undefined, wallKind === 'outer');
        setSelectedWallId(null);
        setSelectedOpeningId(null);
        setSelectedStairId(null);
        setSelectedFurnitureId?.(null);
        setSelectedBalconyId?.(null);
        setSelectedRoomId(id);
        onRoomCreated?.(id);
      } else if (vertices.length >= 2) {
        for (let i = 0; i < vertices.length - 1; i++) {
          addWall(vertices[i], vertices[i + 1], wallKind === 'outer');
        }
      }
      setFreehandPts([]);
    }
  };

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const factor = e.evt.deltaY < 0 ? 1.12 : 1 / 1.12;
    const nextPpm = Math.max(10, Math.min(120, ppm * factor));
    const worldX = (pointer.x - pan.x) / ppm;
    const worldY = (pointer.y - pan.y) / ppm;
    setPpm(nextPpm);
    setPan({
      x: pointer.x - worldX * nextPpm,
      y: pointer.y - worldY * nextPpm,
    });
  };

  const applyExactWallLength = (e: React.FormEvent) => {
    e.preventDefault();
    if (!drawStart || !cursorM || tool !== 'wall') return;
    const lenM = parseLengthInput(exactLenText, units.length);
    if (!lenM || lenM < 0.1) return;
    const dist = distance2D(drawStart, cursorM);
    const dx = dist > 0.01 ? (cursorM.x - drawStart.x) / dist : 1;
    const dy = dist > 0.01 ? (cursorM.y - drawStart.y) / dist : 0;
    addWall(drawStart, { x: drawStart.x + dx * lenM, y: drawStart.y + dy * lenM }, wallKind === 'outer');
    setDrawStart(null);
    setCursorM(null);
    setExactLenText('');
  };

  // Grid lines covering visible canvas (memoized so cursor moves don't rebuild the array)
  const gridLines = useMemo(() => {
    const minGridX = Math.floor((-pan.x / ppm) / gridSizeM) * gridSizeM;
    const maxGridX = Math.ceil(((stageSize.width - pan.x) / ppm) / gridSizeM) * gridSizeM;
    const minGridY = Math.floor((-pan.y / ppm) / gridSizeM) * gridSizeM;
    const maxGridY = Math.ceil(((stageSize.height - pan.y) / ppm) / gridSizeM) * gridSizeM;

    const lines: number[][] = [];
    for (let x = minGridX; x <= maxGridX; x += gridSizeM) {
      lines.push([x * ppm + pan.x, 0, x * ppm + pan.x, stageSize.height]);
    }
    for (let y = minGridY; y <= maxGridY; y += gridSizeM) {
      lines.push([0, y * ppm + pan.y, stageSize.width, y * ppm + pan.y]);
    }
    return lines;
  }, [pan.x, pan.y, ppm, gridSizeM, stageSize.width, stageSize.height]);

  const toPx = (pt: Point2D) => ({ x: pt.x * ppm + pan.x, y: pt.y * ppm + pan.y });
  const plotPxPts = plotVertices.flatMap((v) => [v.x * ppm + pan.x, v.y * ppm + pan.y]);

  const selectedWall = floor.walls.find((w) => w.id === selectedWallId) ?? null;

  return (
    <div className="konva-wrap" ref={containerRef}>
      {/* Floating Top-Right Zoom Toolbar */}
      <div className="canvas-toolbar">
        <button
          type="button"
          className="toolbar-btn"
          onClick={() => setPpm((p) => Math.min(120, p * 1.2))}
          title="Zoom in"
        >
          <ZoomIn size={16} />
        </button>
        <button
          type="button"
          className="toolbar-btn"
          onClick={() => setPpm((p) => Math.max(10, p / 1.2))}
          title="Zoom out"
        >
          <ZoomOut size={16} />
        </button>
        <button
          type="button"
          className="toolbar-btn"
          onClick={() => fitToPlot()}
          title="Fit plot to screen"
        >
          <Maximize size={16} />
        </button>
        <button
          type="button"
          className={`toolbar-btn ${showMeasurements ? 'btn-active-outline' : ''}`}
          onClick={() => setShowMeasurements((v) => !v)}
          title={showMeasurements ? 'Hide measurement labels' : 'Show measurement labels'}
          aria-label="Toggle measurement labels"
        >
          <Ruler size={16} />
        </button>
      </div>

      {/* Overlapping Walls Warning & Inspector Pill */}
      {overlappingList.length > 0 && !(tool === 'wall' && drawStart) && (
        <div className="exact-length-bar" style={{ background: '#fef2f2', borderColor: '#fecaca', color: '#991b1b' }}>
          <AlertTriangle size={15} />
          <span>
            <strong>{overlappingList.length}</strong> overlapping wall(s)
          </span>
          <button
            type="button"
            className="chip-btn active"
            onClick={() => {
              const idx = overlapInspectIdx % overlappingList.length;
              const targetId = overlappingList[idx];
              setSelectedRoomId(null);
              setSelectedOpeningId(null);
              setSelectedStairId(null);
              setSelectedFurnitureId?.(null);
              setSelectedWallId(targetId);
              setOverlapInspectIdx(idx + 1);
            }}
          >
            Inspect Next
          </button>
        </div>
      )}

      {/* Exact Length Input Bar when drawing a Wall */}
      {tool === 'wall' && drawStart && (
        <form className="exact-length-bar" onSubmit={applyExactWallLength}>
          <span>Exact length:</span>
          <input
            type="text"
            className="exact-length-input"
            value={exactLenText}
            onChange={(e) => setExactLenText(e.target.value)}
            placeholder={`e.g. 12'6" or 3.8 m`}
            autoFocus
          />
          <button type="submit" className="btn-primary">
            Place
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setDrawStart(null);
              setCursorM(null);
              setExactLenText('');
            }}
          >
            Cancel
          </button>
        </form>
      )}

      <Stage
        ref={stageRef}
        width={stageSize.width}
        height={stageSize.height}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        style={{ cursor: tool === 'select' ? (isPanning ? 'grabbing' : 'default') : 'crosshair' }}
      >
        {/* Background Grid (non-interactive layer for fast hit-testing) */}
        <Layer listening={false}>
          {gridLines.map((pts, i) => (
            <Line
              key={`g-${i}`}
              points={pts}
              stroke="rgba(148, 163, 184, 0.22)"
              strokeWidth={1}
              perfectDrawEnabled={false}
            />
          ))}
        </Layer>

        {/* Plot Boundary & Setbacks */}
        <Layer listening={false}>
          <Line
            points={plotPxPts}
            closed
            fill="rgba(37, 99, 235, 0.06)"
            stroke="#2563eb"
            strokeWidth={2}
          />

          {/* Buildable Setback Box */}
          {buildable.width > 0 && buildable.length > 0 && (
            <Rect
              x={buildable.x * ppm + pan.x}
              y={buildable.y * ppm + pan.y}
              width={buildable.width * ppm}
              height={buildable.length * ppm}
              stroke="#059669"
              strokeWidth={1.5}
              dash={[6, 4]}
            />
          )}
        </Layer>

        {/* Rooms & Walls */}
        <Layer>
          {floor.rooms.map((room) => {
            if (room.hidden) return null;
            const pts = room.vertices.flatMap((v) => [v.x * ppm + pan.x, v.y * ppm + pan.y]);
            const box = getBoundingBox(room.vertices);
            const cx = (box.minX + box.width / 2) * ppm + pan.x;
            const cy = (box.minY + box.height / 2) * ppm + pan.y;
            const isSel = room.id === selectedRoomId;
            return (
              <Group
                key={room.id}
                onClick={() => {
                  if (tool === 'select') {
                    setSelectedWallId(null);
                    setSelectedOpeningId(null);
                    setSelectedStairId(null);
                    setSelectedFurnitureId?.(null);
                    setSelectedRoomId(room.id);
                  }
                }}
                onContextMenu={(ev) => {
                  ev.evt.preventDefault();
                  ev.cancelBubble = true;
                  setSelectedWallId(null);
                  setSelectedOpeningId(null);
                  setSelectedStairId(null);
                  setSelectedFurnitureId?.(null);
                  setSelectedRoomId(room.id);
                  onOpenContextMenu?.({
                    kind: 'room',
                    id: room.id,
                    x: ev.evt.clientX,
                    y: ev.evt.clientY,
                  });
                }}
              >
                <Line
                  points={pts}
                  closed
                  fill={isSel ? 'rgba(37, 99, 235, 0.18)' : 'rgba(226, 232, 240, 0.45)'}
                  stroke={isSel ? '#2563eb' : 'transparent'}
                  strokeWidth={2}
                />
                <Text
                  x={cx - 65}
                  y={cy - 16}
                  width={130}
                  align="center"
                  text={`${room.name}\n${formatArea(polygonAreaSqM(room.vertices), units.area)}`}
                  fontSize={12}
                  fontStyle="bold"
                  fill="#0f172a"
                />
              </Group>
            );
          })}

          {/* Stairs in 2D */}
          {floor.stairs.map((st) => {
            if (st.hidden) return null;
            const cx = st.position.x * ppm + pan.x;
            const cy = st.position.y * ppm + pan.y;
            const wPx = st.widthM * ppm;
            const lPx = st.lengthM * ppm;
            const isSel = st.id === selectedStairId;
            return (
              <Group
                key={st.id}
                x={cx}
                y={cy}
                rotation={st.rotationDeg}
                draggable={tool === 'select' && !st.locked}
                onDragStart={() => pushHistory()}
                onDragEnd={(ev) => {
                  const pt = stageToMeters(ev.target.x(), ev.target.y());
                  const snapped = snapPoint(pt, floor.walls, plotVertices, gridSizeM, snapEnabled, 0.35);
                  updateStair(st.id, { position: snapped.point }, false);
                }}
                onClick={(ev) => {
                  if (tool === 'select') {
                    ev.cancelBubble = true;
                    setSelectedWallId(null);
                    setSelectedRoomId(null);
                    setSelectedOpeningId(null);
                    setSelectedFurnitureId?.(null);
                    setSelectedStairId(st.id);
                  }
                }}
                onContextMenu={(ev) => {
                  ev.evt.preventDefault();
                  ev.cancelBubble = true;
                  setSelectedWallId(null);
                  setSelectedRoomId(null);
                  setSelectedOpeningId(null);
                  setSelectedFurnitureId?.(null);
                  setSelectedStairId(st.id);
                  onOpenContextMenu?.({
                    kind: 'stair',
                    id: st.id,
                    x: ev.evt.clientX,
                    y: ev.evt.clientY,
                  });
                }}
              >
                <Rect
                  x={-wPx / 2}
                  y={-lPx / 2}
                  width={wPx}
                  height={lPx}
                  fill={isSel ? 'rgba(37, 99, 235, 0.25)' : 'rgba(148, 163, 184, 0.35)'}
                  stroke={isSel ? '#2563eb' : '#475569'}
                  strokeWidth={isSel ? 2.5 : 1.5}
                />
                {Array.from({ length: 6 }).map((_, idx) => {
                  const yOff = -lPx / 2 + ((idx + 1) * lPx) / 7;
                  return (
                    <Line
                      key={idx}
                      points={[-wPx / 2, yOff, wPx / 2, yOff]}
                      stroke="#64748b"
                      strokeWidth={1}
                    />
                  );
                })}
                <Text
                  x={-wPx / 2}
                  y={-7}
                  width={wPx}
                  align="center"
                  text="STAIRS"
                  fontSize={9}
                  fontStyle="bold"
                  fill="#334155"
                />
              </Group>
            );
          })}

          {/* Balconies in 2D */}
          {(floor.balconies ?? []).map((bal) => {
            if (bal.hidden) return null;
            const cx = bal.position.x * ppm + pan.x;
            const cy = bal.position.y * ppm + pan.y;
            const localVerts = getLocalBalconyVertices(bal);
            const flatPts = localVerts.flatMap((v) => [v.x * ppm, v.y * ppm]);
            const railSegs = getBalconyRailingSegments(bal);
            const isSel = bal.id === selectedBalconyId;
            return (
              <Group
                key={bal.id}
                x={cx}
                y={cy}
                rotation={bal.rotationDeg}
                draggable={tool === 'select' && !bal.locked}
                onDragStart={() => pushHistory()}
                onDragEnd={(ev) => {
                  const pt = stageToMeters(ev.target.x(), ev.target.y());
                  const snapped = snapPoint(pt, floor.walls, plotVertices, gridSizeM, snapEnabled, 0.35);
                  updateBalcony(bal.id, { position: snapped.point }, false);
                }}
                onClick={(ev) => {
                  if (tool === 'select') {
                    ev.cancelBubble = true;
                    setSelectedWallId(null);
                    setSelectedRoomId(null);
                    setSelectedOpeningId(null);
                    setSelectedStairId(null);
                    setSelectedFurnitureId?.(null);
                    setSelectedBalconyId?.(bal.id);
                  }
                }}
                onContextMenu={(ev) => {
                  ev.evt.preventDefault();
                  ev.cancelBubble = true;
                  setSelectedWallId(null);
                  setSelectedRoomId(null);
                  setSelectedOpeningId(null);
                  setSelectedStairId(null);
                  setSelectedFurnitureId?.(null);
                  setSelectedBalconyId?.(bal.id);
                  onOpenContextMenu?.({
                    kind: 'balcony',
                    id: bal.id,
                    x: ev.evt.clientX,
                    y: ev.evt.clientY,
                  });
                }}
              >
                <Line
                  points={flatPts}
                  closed
                  fill={isSel ? 'rgba(14, 165, 233, 0.25)' : 'rgba(203, 213, 225, 0.45)'}
                  stroke={isSel ? '#0284c7' : '#64748b'}
                  strokeWidth={isSel ? 2.5 : 1.2}
                />
                {railSegs.map((seg, idx) => (
                  <Line
                    key={idx}
                    points={[seg.start.x * ppm, seg.start.y * ppm, seg.end.x * ppm, seg.end.y * ppm]}
                    stroke={isSel ? '#0369a1' : bal.railing.color}
                    strokeWidth={3}
                  />
                ))}
                <Text
                  x={-(bal.widthM * ppm) / 2}
                  y={-7}
                  width={bal.widthM * ppm}
                  align="center"
                  text={bal.name}
                  fontSize={10}
                  fontStyle="bold"
                  fill="#0f172a"
                />
              </Group>
            );
          })}

          {/* Furniture Footprints in 2D (synced with 3D) */}
          {floor.furniture.map((item) => {
            if (item.hidden) return null;
            const fx = item.position.x * ppm + pan.x;
            const fz = item.position.z * ppm + pan.y;
            const fw = item.sizeM.width * ppm;
            const fd = item.sizeM.depth * ppm;
            const isSel = item.id === selectedFurnitureId;
            return (
              <Group
                key={item.id}
                x={fx}
                y={fz}
                rotation={item.rotationDeg}
                draggable={tool === 'select' && !item.locked}
                onDragStart={() => pushHistory()}
                onDragEnd={(ev) => {
                  const pt = stageToMeters(ev.target.x(), ev.target.y());
                  updateFurniture(
                    item.id,
                    {
                      position: {
                        x: Math.round(pt.x * 20) / 20,
                        y: 0,
                        z: Math.round(pt.y * 20) / 20,
                      },
                    },
                    false
                  );
                }}
                onClick={(ev) => {
                  if (tool === 'select') {
                    ev.cancelBubble = true;
                    setSelectedWallId(null);
                    setSelectedRoomId(null);
                    setSelectedOpeningId(null);
                    setSelectedStairId(null);
                    setSelectedFurnitureId?.(item.id);
                  }
                }}
                onContextMenu={(ev) => {
                  ev.evt.preventDefault();
                  ev.cancelBubble = true;
                  setSelectedWallId(null);
                  setSelectedRoomId(null);
                  setSelectedOpeningId(null);
                  setSelectedStairId(null);
                  setSelectedFurnitureId?.(item.id);
                  onOpenContextMenu?.({
                    kind: 'furniture',
                    id: item.id,
                    x: ev.evt.clientX,
                    y: ev.evt.clientY,
                  });
                }}
              >
                <Rect
                  x={-fw / 2}
                  y={-fd / 2}
                  width={fw}
                  height={fd}
                  cornerRadius={
                    item.archetype === 'bathtub' || item.archetype === 'jacuzzi' ? 8 : 3
                  }
                  fill={isSel ? 'rgba(37, 99, 235, 0.28)' : 'rgba(100, 116, 139, 0.22)'}
                  stroke={isSel ? '#2563eb' : '#475569'}
                  strokeWidth={isSel ? 2 : 1}
                />
                {(item.archetype === 'toilet_western' || item.archetype === 'toilet_wall') && (
                  <>
                    <Rect
                      x={-fw * 0.4}
                      y={-fd * 0.45}
                      width={fw * 0.8}
                      height={fd * 0.26}
                      stroke="#334155"
                      strokeWidth={1}
                    />
                    <Circle
                      x={0}
                      y={fd * 0.12}
                      radius={Math.min(fw, fd) * 0.34}
                      stroke="#334155"
                      strokeWidth={1}
                    />
                  </>
                )}
                {(item.archetype === 'bathtub' || item.archetype === 'jacuzzi') && (
                  <Rect
                    x={-fw * 0.42}
                    y={-fd * 0.38}
                    width={fw * 0.84}
                    height={fd * 0.76}
                    cornerRadius={10}
                    stroke="#0284c7"
                    strokeWidth={1}
                  />
                )}
                {(item.archetype === 'shower_enclosure' ||
                  item.archetype === 'shower_cubicle' ||
                  item.archetype === 'shower_walkin' ||
                  item.archetype === 'shower_tray' ||
                  item.archetype === 'shower_standard' ||
                  item.archetype === 'shower_rain') && (
                  <>
                    <Line
                      points={[-fw / 2, -fd / 2, fw / 2, fd / 2]}
                      stroke="#64748b"
                      strokeWidth={0.8}
                    />
                    <Line
                      points={[fw / 2, -fd / 2, -fw / 2, fd / 2]}
                      stroke="#64748b"
                      strokeWidth={0.8}
                    />
                    <Circle x={0} y={0} radius={3} stroke="#0284c7" strokeWidth={1} />
                  </>
                )}
                {(item.archetype === 'wash_basin' ||
                  item.archetype === 'pedestal_sink' ||
                  item.archetype === 'countertop_basin' ||
                  item.archetype === 'wall_basin' ||
                  item.archetype === 'vanity') && (
                  <Circle
                    x={0}
                    y={0}
                    radius={Math.min(fw, fd) * 0.28}
                    stroke="#0284c7"
                    strokeWidth={1}
                  />
                )}
                <Text
                  x={-fw / 2}
                  y={-5}
                  width={fw}
                  align="center"
                  text={item.name}
                  fontSize={9}
                  fill="#0f172a"
                />
              </Group>
            );
          })}

          {floor.walls.map((wall) => {
            if (wall.hidden) return null;
            const s = toPx(wall.start);
            const e = toPx(wall.end);
            const isSel = wall.id === selectedWallId;
            const isHov = wall.id === hoveredWallId;
            const overlapColor = overlapResult.colorByWallId.get(wall.id);
            const len = distance2D(wall.start, wall.end);
            const midX = (s.x + e.x) / 2;
            const midY = (s.y + e.y) / 2;
            const dx = len > 0.01 ? (wall.end.x - wall.start.x) / len : 1;
            const dy = len > 0.01 ? (wall.end.y - wall.start.y) / len : 0;
            const wallOpenings = floor.openings.filter((o) => o.wallId === wall.id);
            const strokeColor =
              overlapColor ??
              (isSel ? '#2563eb' : isHov ? '#0ea5e9' : wall.isOuter ? '#1e293b' : '#475569');

            return (
              <Group key={wall.id}>
                <Line
                  points={[s.x, s.y, e.x, e.y]}
                  stroke={strokeColor}
                  strokeWidth={Math.max(4, wall.thicknessM * ppm) + (isSel || isHov ? 2 : 0)}
                  lineCap="round"
                  hitStrokeWidth={18}
                  onMouseEnter={() => setHoveredWallId(wall.id)}
                  onMouseLeave={() => setHoveredWallId((curr) => (curr === wall.id ? null : curr))}
                  onClick={(ev) => {
                    if (tool === 'select') {
                      ev.cancelBubble = true;
                      setSelectedRoomId(null);
                      setSelectedOpeningId(null);
                      setSelectedStairId(null);
                      setSelectedFurnitureId?.(null);
                      setSelectedWallId(wall.id);
                    }
                  }}
                  onContextMenu={(ev) => {
                    ev.evt.preventDefault();
                    ev.cancelBubble = true;
                    setSelectedRoomId(null);
                    setSelectedOpeningId(null);
                    setSelectedStairId(null);
                    setSelectedFurnitureId?.(null);
                    setSelectedWallId(wall.id);
                    onOpenContextMenu?.({
                      kind: 'wall',
                      id: wall.id,
                      x: ev.evt.clientX,
                      y: ev.evt.clientY,
                    });
                  }}
                />
                {wallOpenings.map((op) => {
                  if (op.hidden) return null;
                  const ox1 = (wall.start.x + dx * op.offsetM) * ppm + pan.x;
                  const oy1 = (wall.start.y + dy * op.offsetM) * ppm + pan.y;
                  const ox2 = (wall.start.x + dx * (op.offsetM + op.widthM)) * ppm + pan.x;
                  const oy2 = (wall.start.y + dy * (op.offsetM + op.widthM)) * ppm + pan.y;
                  const isOpSel = op.id === selectedOpeningId;
                  const wallAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
                  const swingRot =
                    op.swing === 'right' ? wallAngleDeg + 90 : wallAngleDeg;
                  return (
                    <Group key={op.id}>
                      <Line
                        points={[ox1, oy1, ox2, oy2]}
                        stroke={
                          isOpSel
                            ? '#2563eb'
                            : op.doorConfig?.category === 'outer_gate'
                              ? '#0f766e'
                              : op.type === 'door'
                                ? '#b45309'
                                : op.type === 'window'
                                  ? '#0284c7'
                                  : '#10b981'
                        }
                        strokeWidth={Math.max(6, wall.thicknessM * ppm + 2)}
                        hitStrokeWidth={18}
                        onClick={(ev) => {
                          if (tool === 'select') {
                            ev.cancelBubble = true;
                            setSelectedWallId(null);
                            setSelectedRoomId(null);
                            setSelectedStairId(null);
                            setSelectedFurnitureId?.(null);
                            setSelectedOpeningId(op.id);
                          }
                        }}
                        onContextMenu={(ev) => {
                          ev.evt.preventDefault();
                          ev.cancelBubble = true;
                          setSelectedWallId(null);
                          setSelectedRoomId(null);
                          setSelectedStairId(null);
                          setSelectedFurnitureId?.(null);
                          setSelectedOpeningId(op.id);
                          onOpenContextMenu?.({
                            kind: op.type,
                            id: op.id,
                            x: ev.evt.clientX,
                            y: ev.evt.clientY,
                          });
                        }}
                      />
                      {op.type === 'door' && (
                        <Arc
                          x={op.swing === 'right' ? ox2 : ox1}
                          y={op.swing === 'right' ? oy2 : oy1}
                          innerRadius={0}
                          outerRadius={op.widthM * ppm}
                          angle={90}
                          rotation={swingRot}
                          stroke={isOpSel ? '#2563eb' : 'rgba(180, 83, 9, 0.55)'}
                          strokeWidth={1.2}
                          dash={[3, 3]}
                          listening={false}
                        />
                      )}
                    </Group>
                  );
                })}
                {showMeasurements && (
                  <Label x={midX} y={midY - 10} listening={false}>
                    <Tag fill="rgba(15, 23, 42, 0.88)" cornerRadius={4} stroke="#334155" strokeWidth={1} />
                    <Text
                      text={formatLength(len, units.length)}
                      fontSize={11}
                      padding={3}
                      fill="#f8fafc"
                    />
                  </Label>
                )}
              </Group>
            );
          })}

          {/* Highlight Exact Overlapping Wall Sub-Segments */}
          {overlapResult.overlapSegments.map((seg, idx) => (
            <Line
              key={`ov-${idx}`}
              points={[
                seg.start.x * ppm + pan.x,
                seg.start.y * ppm + pan.y,
                seg.end.x * ppm + pan.x,
                seg.end.y * ppm + pan.y,
              ]}
              stroke="#ffffff"
              strokeWidth={3}
              dash={[6, 4]}
              listening={false}
            />
          ))}

          {/* Live Cursor Measurement Tooltip when hovering over an existing wall */}
          {showMeasurements &&
            hoveredWallId &&
            hoverPx &&
            !drawStart &&
            (() => {
              const hw = floor.walls.find((w) => w.id === hoveredWallId);
              if (!hw) return null;
              const hLen = distance2D(hw.start, hw.end);
              const angleDeg = Math.round(
                ((Math.atan2(hw.end.y - hw.start.y, hw.end.x - hw.start.x) * 180) / Math.PI + 360) %
                  180
              );
              const isDiag = angleDeg !== 0 && angleDeg !== 90;
              return (
                <Label x={hoverPx.x + 14} y={hoverPx.y - 26} listening={false}>
                  <Tag fill="#0f172a" cornerRadius={5} stroke="#38bdf8" strokeWidth={1} />
                  <Text
                    text={`${hw.name || 'Wall'}: ${formatLength(hLen, units.length)}${
                      isDiag ? ` (${angleDeg}°)` : ''
                    }`}
                    fontSize={12}
                    padding={5}
                    fill="#ffffff"
                  />
                </Label>
              );
            })()}

          {/* Draggable Endpoint Handles for Selected Wall */}
          {tool === 'select' && selectedWall && !selectedWall.locked && (
            <>
              {(['start', 'end'] as const).map((endKey) => {
                const pt = toPx(selectedWall[endKey]);
                const isEpSel = selectedWallEndpoint === endKey;
                return (
                  <Circle
                    key={endKey}
                    x={pt.x}
                    y={pt.y}
                    radius={isEpSel ? 9 : 7}
                    fill={isEpSel ? '#2563eb' : '#ffffff'}
                    stroke="#2563eb"
                    strokeWidth={3}
                    draggable
                    onClick={(ev) => {
                      ev.cancelBubble = true;
                      setSelectedWallEndpoint?.(isEpSel ? null : endKey);
                    }}
                    onDragStart={() => {
                      setSelectedWallEndpoint?.(endKey);
                      pushHistory();
                    }}
                    onDragMove={(ev) => {
                      const raw = stageToMeters(ev.target.x(), ev.target.y());
                      const other = floor.walls.filter((w) => w.id !== selectedWall.id);
                      const snapped = snapPoint(raw, other, plotVertices, gridSizeM, snapEnabled, 0.35);
                      updateWall(selectedWall.id, { [endKey]: snapped.point }, false);
                    }}
                  />
                );
              })}
            </>
          )}

          {/* Draggable Vertex Handles for Selected Room */}
          {tool === 'select' &&
            selectedRoomId &&
            (() => {
              const selRoom = floor.rooms.find((r) => r.id === selectedRoomId);
              if (!selRoom || selRoom.locked) return null;
              return selRoom.vertices.map((v, vIdx) => {
                const pt = toPx(v);
                const isVSel = selectedRoomVertexIdx === vIdx;
                return (
                  <Circle
                    key={`rv-${vIdx}`}
                    x={pt.x}
                    y={pt.y}
                    radius={isVSel ? 9 : 7}
                    fill={isVSel ? '#059669' : '#ffffff'}
                    stroke="#059669"
                    strokeWidth={2.5}
                    draggable
                    onClick={(ev) => {
                      ev.cancelBubble = true;
                      setSelectedRoomVertexIdx?.(isVSel ? null : vIdx);
                    }}
                    onDragStart={() => {
                      setSelectedRoomVertexIdx?.(vIdx);
                      pushHistory();
                    }}
                    onDragMove={(ev) => {
                      const raw = stageToMeters(ev.target.x(), ev.target.y());
                      const snapped = snapPoint(raw, floor.walls, plotVertices, gridSizeM, snapEnabled, 0.35);
                      const nextVerts = selRoom.vertices.map((vert, idx) =>
                        idx === vIdx ? snapped.point : vert
                      );
                      updateRoomVertices(selRoom.id, nextVerts, false);
                    }}
                  />
                );
              });
            })()}

          {/* Live Drawing Previews */}
          {tool === 'rect_room' && drawStart && cursorM && (
            <>
              <Rect
                x={Math.min(drawStart.x, cursorM.x) * ppm + pan.x}
                y={Math.min(drawStart.y, cursorM.y) * ppm + pan.y}
                width={Math.abs(cursorM.x - drawStart.x) * ppm}
                height={Math.abs(cursorM.y - drawStart.y) * ppm}
                fill="rgba(37, 99, 235, 0.15)"
                stroke="#2563eb"
                strokeWidth={2}
                dash={[6, 4]}
              />
              <Label x={cursorM.x * ppm + pan.x + 12} y={cursorM.y * ppm + pan.y - 24}>
                <Tag fill="#1e293b" cornerRadius={5} />
                <Text
                  text={`${formatLength(Math.abs(cursorM.x - drawStart.x), units.length)} × ${formatLength(
                    Math.abs(cursorM.y - drawStart.y),
                    units.length
                  )} (${formatArea(
                    Math.abs(cursorM.x - drawStart.x) * Math.abs(cursorM.y - drawStart.y),
                    units.area
                  )})`}
                  fontSize={12}
                  padding={5}
                  fill="#ffffff"
                />
              </Label>
            </>
          )}

          {tool === 'wall' && drawStart && cursorM && (
            <>
              <Line
                points={[
                  drawStart.x * ppm + pan.x,
                  drawStart.y * ppm + pan.y,
                  cursorM.x * ppm + pan.x,
                  cursorM.y * ppm + pan.y,
                ]}
                stroke="#2563eb"
                strokeWidth={4}
                dash={[6, 4]}
              />
              <Label x={cursorM.x * ppm + pan.x + 12} y={cursorM.y * ppm + pan.y - 24}>
                <Tag fill="#1e293b" cornerRadius={5} />
                <Text
                  text={formatLength(distance2D(drawStart, cursorM), units.length)}
                  fontSize={12}
                  padding={5}
                  fill="#ffffff"
                />
              </Label>
            </>
          )}

          {tool === 'freehand' && freehandPts.length >= 2 && (
            <Line
              points={freehandPts.flatMap((p) => [p.x * ppm + pan.x, p.y * ppm + pan.y])}
              stroke="#2563eb"
              strokeWidth={3}
              tension={0.2}
            />
          )}

          {/* Live Exact Room Dimension Preview */}
          {roomPreviewVertices && roomPreviewVertices.length >= 3 && (
            <Group listening={false}>
              <Line
                points={roomPreviewVertices.flatMap((p) => [p.x * ppm + pan.x, p.y * ppm + pan.y])}
                closed
                fill="rgba(14, 165, 233, 0.16)"
                stroke="#0284c7"
                strokeWidth={2.5}
                dash={[8, 4]}
              />
              {roomPreviewVertices.map((v, i) => {
                const next = roomPreviewVertices[(i + 1) % roomPreviewVertices.length];
                const mx = ((v.x + next.x) / 2) * ppm + pan.x;
                const my = ((v.y + next.y) / 2) * ppm + pan.y;
                const len = distance2D(v, next);
                return (
                  <Label key={`rp-${i}`} x={mx} y={my - 10}>
                    <Tag fill="#0284c7" cornerRadius={4} />
                    <Text text={formatLength(len, units.length)} fontSize={11} padding={3} fill="#ffffff" />
                  </Label>
                );
              })}
            </Group>
          )}

          {/* Snap Indicator */}
          {snapInfo && snapInfo.snapType !== 'none' && (
            <Circle
              x={snapInfo.point.x * ppm + pan.x}
              y={snapInfo.point.y * ppm + pan.y}
              radius={6}
              stroke={
                snapInfo.snapType === 'corner'
                  ? '#10b981'
                  : snapInfo.snapType === 'wall'
                    ? '#f59e0b'
                    : '#3b82f6'
              }
              strokeWidth={2}
            />
          )}
        </Layer>
      </Stage>
    </div>
  );
}
