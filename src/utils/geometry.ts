import type { PlotConfig, Point2D } from '../types/house';

/** Area of a simple polygon using the Shoelace formula, in square meters. */
export function polygonAreaSqM(vertices: Point2D[]): number {
  if (vertices.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < vertices.length; i++) {
    const curr = vertices[i];
    const next = vertices[(i + 1) % vertices.length];
    sum += curr.x * next.y - next.x * curr.y;
  }
  return Math.abs(sum) / 2;
}

/** Area of a rectangle in square meters. */
export function rectAreaSqM(widthM: number, lengthM: number): number {
  if (widthM <= 0 || lengthM <= 0) return 0;
  return widthM * lengthM;
}

/** Distance between two 2D points in meters. */
export function distance2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Get the outer plot vertices in meters. */
export function getPlotVertices(plot: PlotConfig): Point2D[] {
  if (plot.mode === 'polygon' && plot.vertices.length >= 3) {
    return plot.vertices;
  }
  return [
    { x: 0, y: 0 },
    { x: plot.widthM, y: 0 },
    { x: plot.widthM, y: plot.lengthM },
    { x: 0, y: plot.lengthM },
  ];
}

/** Total plot area in square meters. */
export function getPlotAreaSqM(plot: PlotConfig): number {
  if (plot.mode === 'rect') {
    return rectAreaSqM(plot.widthM, plot.lengthM);
  }
  return polygonAreaSqM(plot.vertices);
}

/** Bounding box of a list of 2D points. */
export function getBoundingBox(vertices: Point2D[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
} {
  if (vertices.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const v of vertices) {
    if (v.x < minX) minX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.x > maxX) maxX = v.x;
    if (v.y > maxY) maxY = v.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/** Compute the buildable rectangle inside setbacks for rectangular plots (and bounding-box approximation for polygons). */
export function getBuildableRect(plot: PlotConfig): {
  x: number;
  y: number;
  width: number;
  length: number;
  areaSqM: number;
} {
  const verts = getPlotVertices(plot);
  const box = getBoundingBox(verts);
  const x = box.minX + plot.setbacksM.west;
  const y = box.minY + plot.setbacksM.north;
  const width = Math.max(0, box.width - plot.setbacksM.west - plot.setbacksM.east);
  const length = Math.max(0, box.height - plot.setbacksM.north - plot.setbacksM.south);
  return {
    x,
    y,
    width,
    length,
    areaSqM: rectAreaSqM(width, length),
  };
}
