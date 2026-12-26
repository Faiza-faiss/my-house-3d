import * as THREE from 'three';
import type { FurnitureMaterialFinish } from '../types/house';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createWoodTexture(): THREE.CanvasTexture {
  const key = 'wood';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d4d4d8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 128; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(42, y + 3, 86, y - 3, 128, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

function createFabricTexture(): THREE.CanvasTexture {
  const key = 'fabric';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e4e4e7';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let y = 0; y < 64; y += 4) {
      ctx.fillRect(0, y, 64, 1);
    }
    for (let x = 0; x < 64; x += 4) {
      ctx.fillRect(x, 0, 1, 64);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  textureCache.set(key, tex);
  return tex;
}

function createMarbleTexture(): THREE.CanvasTexture {
  const key = 'marble';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.25)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 24);
      ctx.bezierCurveTo(40, i * 24 + 12, 85, i * 24 - 10, 128, i * 24 + 8);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  textureCache.set(key, tex);
  return tex;
}

export function getFinishMaterialProps(
  finish: FurnitureMaterialFinish = 'wood',
  roughnessOverride?: number
): {
  roughness: number;
  metalness: number;
  transparent: boolean;
  opacity: number;
  map: THREE.CanvasTexture | null;
} {
  switch (finish) {
    case 'wood':
      return {
        roughness: roughnessOverride ?? 0.68,
        metalness: 0.05,
        transparent: false,
        opacity: 1,
        map: typeof document !== 'undefined' ? createWoodTexture() : null,
      };
    case 'fabric':
      return {
        roughness: roughnessOverride ?? 0.92,
        metalness: 0.0,
        transparent: false,
        opacity: 1,
        map: typeof document !== 'undefined' ? createFabricTexture() : null,
      };
    case 'leather':
      return {
        roughness: roughnessOverride ?? 0.48,
        metalness: 0.08,
        transparent: false,
        opacity: 1,
        map: null,
      };
    case 'metal':
      return {
        roughness: roughnessOverride ?? 0.28,
        metalness: 0.8,
        transparent: false,
        opacity: 1,
        map: null,
      };
    case 'glass':
      return {
        roughness: roughnessOverride ?? 0.1,
        metalness: 0.15,
        transparent: true,
        opacity: 0.48,
        map: null,
      };
    case 'marble':
      return {
        roughness: roughnessOverride ?? 0.22,
        metalness: 0.08,
        transparent: false,
        opacity: 1,
        map: typeof document !== 'undefined' ? createMarbleTexture() : null,
      };
    case 'glossy':
      return {
        roughness: roughnessOverride ?? 0.18,
        metalness: 0.12,
        transparent: false,
        opacity: 1,
        map: null,
      };
    case 'matte':
    default:
      return {
        roughness: roughnessOverride ?? 0.85,
        metalness: 0.02,
        transparent: false,
        opacity: 1,
        map: null,
      };
  }
}
