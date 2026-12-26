import type { Balcony, Point2D } from '../types/house';
import { polygonAreaSqM } from './geometry';

/**
 * Return local 2D polygon vertices (centered on X: [-w/2..w/2], Y: [0..depth])
 * for any balcony shape.
 */
export function getLocalBalconyVertices(balcony: Balcony): Point2D[] {
  const w = Math.max(0.6, balcony.widthM);
  const d = balcony.shape === 'square' ? w : Math.max(0.6, balcony.depthM);
  const hw = w / 2;

  if (balcony.shape === 'custom' && balcony.vertices && balcony.vertices.length >= 3) {
    return balcony.vertices;
  }

  if (balcony.shape === 'l_shape') {
    const cutW = w * 0.4;
    const cutD = d * 0.45;
    return [
      { x: -hw, y: 0 },
      { x: hw, y: 0 },
      { x: hw, y: d - cutD },
      { x: hw - cutW, y: d - cutD },
      { x: hw - cutW, y: d },
      { x: -hw, y: d },
    ];
  }

  if (balcony.shape === 'semi_circular' || balcony.shape === 'curved') {
    const segments = 12;
    const pts: Point2D[] = [
      { x: -hw, y: 0 },
      { x: hw, y: 0 },
    ];
    const arcDepth = balcony.shape === 'semi_circular' ? hw : d * 0.55;
    const baseZ = balcony.shape === 'semi_circular' ? Math.max(0, d - arcDepth) : d - arcDepth;
    if (baseZ > 0.05) {
      pts.push({ x: hw, y: baseZ });
    }
    for (let i = 0; i <= segments; i++) {
      const t = (i / segments) * Math.PI;
      const x = Math.cos(t) * hw;
      const y = baseZ + Math.sin(t) * arcDepth;
      pts.push({ x, y });
    }
    if (baseZ > 0.05) {
      pts.push({ x: -hw, y: baseZ });
    }
    return pts;
  }

  // Rectangular or Square
  return [
    { x: -hw, y: 0 },
    { x: hw, y: 0 },
    { x: hw, y: d },
    { x: -hw, y: d },
  ];
}

/** Transform local balcony vertices into world 2D coordinates. */
export function getWorldBalconyVertices(balcony: Balcony): Point2D[] {
  const local = getLocalBalconyVertices(balcony);
  const rad = (balcony.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return local.map((p) => ({
    x: balcony.position.x + p.x * cos - p.y * sin,
    y: balcony.position.y + balcony.wallOffsetM + p.x * sin + p.y * cos,
  }));
}

export function getBalconyAreaSqM(balcony: Balcony): number {
  return polygonAreaSqM(getLocalBalconyVertices(balcony));
}

export interface BalconyRailingSegment {
  edge: 'front' | 'left' | 'right' | 'back';
  start: Point2D;
  end: Point2D;
}

/** Compute local-space railing segments for all enabled edges of a balcony. */
export function getBalconyRailingSegments(balcony: Balcony): BalconyRailingSegment[] {
  const verts = getLocalBalconyVertices(balcony);
  const { edges } = balcony.railing;
  const segs: BalconyRailingSegment[] = [];

  if (balcony.shape === 'curved' || balcony.shape === 'semi_circular') {
    for (let i = 0; i < verts.length; i++) {
      const a = verts[i];
      const b = verts[(i + 1) % verts.length];
      // Edge 0 is the back edge (y === 0)
      if (i === 0) {
        if (edges.back) segs.push({ edge: 'back', start: a, end: b });
      } else if (edges.front) {
        segs.push({ edge: 'front', start: a, end: b });
      }
    }
    return segs;
  }

  // Rect / Square / L-shape / Custom
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    let edgeKind: 'front' | 'left' | 'right' | 'back' = 'front';
    if (i === 0) edgeKind = 'back';
    else if (i === 1) edgeKind = 'right';
    else if (i === verts.length - 1) edgeKind = 'left';
    else edgeKind = 'front';

    if (edges[edgeKind]) {
      segs.push({ edge: edgeKind, start: a, end: b });
    }
  }
  return segs;
}
