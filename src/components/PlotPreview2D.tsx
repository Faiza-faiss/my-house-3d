import { useRef, useState } from 'react';
import { useHouseStore } from '../store/useHouseStore';
import {
  distance2D,
  getBoundingBox,
  getBuildableRect,
  getPlotAreaSqM,
  getPlotVertices,
} from '../utils/geometry';
import { formatArea, formatLength } from '../utils/units';

export function PlotPreview2D() {
  const { project, setPlotVertices } = useHouseStore();
  const { plot, units } = project;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const vertices = getPlotVertices(plot);
  const bbox = getBoundingBox(vertices);
  const totalAreaSqM = getPlotAreaSqM(plot);
  const buildable = getBuildableRect(plot);

  const padM = Math.max(2.5, Math.max(bbox.width, bbox.height) * 0.22);
  const viewMinX = bbox.minX - padM;
  const viewMinY = bbox.minY - padM;
  const viewW = Math.max(4, bbox.width + padM * 2);
  const viewH = Math.max(4, bbox.height + padM * 2);

  const pointsAttr = vertices.map((v) => `${v.x},${v.y}`).join(' ');

  const clientToMeters = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / viewW, rect.height / viewH);
    const renderedW = viewW * scale;
    const renderedH = viewH * scale;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;
    const x = viewMinX + (clientX - rect.left - offsetX) / scale;
    const y = viewMinY + (clientY - rect.top - offsetY) / scale;
    return {
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragIdx === null || plot.mode !== 'polygon') return;
    const pt = clientToMeters(e.clientX, e.clientY);
    if (!pt) return;
    const next = vertices.map((v, i) => (i === dragIdx ? pt : v));
    setPlotVertices(next);
  };

  const handlePointerUp = () => {
    setDragIdx(null);
  };

  const roadThickness = Math.max(1.2, Math.min(2.2, Math.max(bbox.width, bbox.height) * 0.1));
  const roadGap = 0.25;

  const renderRoad = () => {
    let rx = bbox.minX;
    let ry = bbox.maxY + roadGap;
    let rw = bbox.width;
    let rh = roadThickness;
    let lx = bbox.minX + bbox.width / 2;
    let ly = ry + rh / 2;
    let rotate = 0;

    if (plot.roadSide === 'N') {
      rx = bbox.minX;
      ry = bbox.minY - roadGap - roadThickness;
      rw = bbox.width;
      rh = roadThickness;
      lx = bbox.minX + bbox.width / 2;
      ly = ry + rh / 2;
    } else if (plot.roadSide === 'E') {
      rx = bbox.maxX + roadGap;
      ry = bbox.minY;
      rw = roadThickness;
      rh = bbox.height;
      lx = rx + rw / 2;
      ly = bbox.minY + bbox.height / 2;
      rotate = -90;
    } else if (plot.roadSide === 'W') {
      rx = bbox.minX - roadGap - roadThickness;
      ry = bbox.minY;
      rw = roadThickness;
      rh = bbox.height;
      lx = rx + rw / 2;
      ly = bbox.minY + bbox.height / 2;
      rotate = -90;
    }

    const fontSize = Math.max(0.45, Math.min(0.85, roadThickness * 0.45));

    return (
      <g>
        <rect x={rx} y={ry} width={rw} height={rh} rx={0.15} className="plot-road" />
        <text
          x={lx}
          y={ly}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          transform={rotate ? `rotate(${rotate} ${lx} ${ly})` : undefined}
          className="plot-road-label"
        >
          ROAD
        </text>
      </g>
    );
  };

  const labelFontSize = Math.max(0.4, Math.min(0.85, Math.max(bbox.width, bbox.height) * 0.04));
  const handleRadius = Math.max(0.25, Math.min(0.5, Math.max(bbox.width, bbox.height) * 0.025));

  return (
    <div className="preview-container">
      <div className="preview-stats-bar">
        <div className="stat-pill">
          <span className="stat-label">Total Plot Area</span>
          <strong className="stat-value">{formatArea(totalAreaSqM, units.area)}</strong>
        </div>
        <div className="stat-pill">
          <span className="stat-label">Buildable Area (after setbacks)</span>
          <strong className="stat-value">{formatArea(buildable.areaSqM, units.area)}</strong>
        </div>
        <div className="stat-pill">
          <span className="stat-label">Floors</span>
          <strong className="stat-value">
            {plot.defaultFloorsCount} × {formatLength(plot.defaultFloorHeightM, units.length)}
          </strong>
        </div>
      </div>

      <div className="svg-stage">
        <svg
          ref={svgRef}
          viewBox={`${viewMinX} ${viewMinY} ${viewW} ${viewH}`}
          className="plot-svg"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <defs>
            <pattern id="grid-1m" width="1" height="1" patternUnits="userSpaceOnUse">
              <path d="M 1 0 L 0 0 0 1" fill="none" className="grid-line" strokeWidth="0.03" />
            </pattern>
          </defs>

          <rect x={viewMinX} y={viewMinY} width={viewW} height={viewH} fill="url(#grid-1m)" />

          {/* Road */}
          {renderRoad()}

          {/* Plot Polygon */}
          <polygon points={pointsAttr} className="plot-polygon" strokeWidth={0.1} />

          {/* Buildable Setback Zone */}
          {buildable.width > 0 && buildable.length > 0 && (
            <rect
              x={buildable.x}
              y={buildable.y}
              width={buildable.width}
              height={buildable.length}
              className="buildable-rect"
              strokeWidth={0.07}
              strokeDasharray="0.3 0.2"
            />
          )}

          {/* Edge length labels */}
          {vertices.map((v, i) => {
            const next = vertices[(i + 1) % vertices.length];
            const midX = (v.x + next.x) / 2;
            const midY = (v.y + next.y) / 2;
            const len = distance2D(v, next);
            return (
              <g key={`edge-${i}`}>
                <rect
                  x={midX - labelFontSize * 2.1}
                  y={midY - labelFontSize * 0.75}
                  width={labelFontSize * 4.2}
                  height={labelFontSize * 1.5}
                  rx={0.15}
                  className="dim-pill-bg"
                />
                <text
                  x={midX}
                  y={midY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={labelFontSize}
                  className="dim-pill-text"
                >
                  {formatLength(len, units.length)}
                </text>
              </g>
            );
          })}

          {/* Polygon Corner Handles */}
          {plot.mode === 'polygon' &&
            vertices.map((v, i) => (
              <circle
                key={`handle-${i}`}
                cx={v.x}
                cy={v.y}
                r={handleRadius}
                className="corner-handle"
                strokeWidth={0.08}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.target as Element).setPointerCapture(e.pointerId);
                  setDragIdx(i);
                }}
              />
            ))}
        </svg>

        {/* Compass Overlay */}
        <div
          className="compass-badge"
          title={`North: ${plot.northAngleDeg}°`}
          aria-label={`North direction ${plot.northAngleDeg} degrees`}
        >
          <div
            className="compass-arrow"
            style={{ transform: `rotate(${plot.northAngleDeg}deg)` }}
          >
            <span className="compass-n">N</span>
            <div className="compass-needle" />
          </div>
        </div>
      </div>
    </div>
  );
}
