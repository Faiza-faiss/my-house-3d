import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Billboard, OrbitControls, Text } from '@react-three/drei';
import {
  ArrowDown,
  ArrowUp,
  Armchair,
  Box,
  Compass,
  Eye,
  EyeOff,
  Footprints,
  Gauge,
  Home,
  LogOut,
  Maximize2,
  Moon,
  RotateCcw,
  Sun,
  Tag,
  Zap,
} from 'lucide-react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useHouseStore } from '../store/useHouseStore';
import type { FloorPlan, Opening, Point2D, Wall } from '../types/house';
import { checkFurnitureWarnings } from '../utils/furnitureCollision';
import { distance2D, getBoundingBox, getPlotVertices, polygonAreaSqM } from '../utils/geometry';
import { formatArea } from '../utils/units';
import { isInsideStair, resolveWalkCollision } from '../utils/walkCollision';
import { BalconyModel3D } from './balcony/BalconyModel3D';
import { FurnitureModel3D } from './furniture/FurnitureModel3D';
import { StaircaseModel3D } from './stairs/StaircaseModel3D';
import type { ContextTarget } from './ContextMenu';
import type { View3DOptions } from './View3DSidebar';

interface View3DProps {
  options: View3DOptions;
  setOptions?: React.Dispatch<React.SetStateAction<View3DOptions>>;
  resetSignal: number;
  onResetCamera?: () => void;
  onExitWalk: () => void;
  selectedFurnitureId?: string | null;
  onSelectFurniture?: (id: string | null) => void;
  selectedBalconyId?: string | null;
  onSelectBalcony?: (id: string | null) => void;
  onSelectRoomId?: (roomId: string, floorIndex: number) => void;
  onOpenContextMenu?: (target: ContextTarget) => void;
}

function createPolygonGeometry(vertices: Point2D[], depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  if (vertices.length >= 3) {
    shape.moveTo(vertices[0].x, -vertices[0].y);
    for (let i = 1; i < vertices.length; i++) {
      shape.lineTo(vertices[i].x, -vertices[i].y);
    }
    shape.closePath();
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

const _wallPos = new THREE.Vector3();
const _camToCenter = new THREE.Vector3();
const _wallToCenter = new THREE.Vector3();
const EMPTY_OPENINGS: Opening[] = [];

/** Wall with real cutouts for doors, windows, and openings, plus smooth cutaway lowering when near camera. */
const WallWithOpenings3D = memo(function WallWithOpenings3D({
  wall,
  openings,
  baseY,
  heightM,
  plotCenter,
  cutawayNearWalls,
}: {
  wall: Wall;
  openings: Opening[];
  baseY: number;
  heightM: number;
  plotCenter: THREE.Vector3;
  cutawayNearWalls: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const len = distance2D(wall.start, wall.end);
  const midX = (wall.start.x + wall.end.x) / 2;
  const midZ = (wall.start.y + wall.end.y) / 2;
  const angle = -Math.atan2(wall.end.y - wall.start.y, wall.end.x - wall.start.x);

  useFrame(({ camera }) => {
    if (!groupRef.current) return;
    if (!cutawayNearWalls) {
      if (Math.abs(groupRef.current.scale.y - 1) > 0.005) {
        groupRef.current.scale.y = THREE.MathUtils.lerp(groupRef.current.scale.y, 1, 0.25);
      } else {
        groupRef.current.scale.y = 1;
      }
      return;
    }
    _wallPos.set(midX, baseY + heightM / 2, midZ);
    _camToCenter.copy(plotCenter).sub(camera.position);
    _wallToCenter.copy(plotCenter).sub(_wallPos);
    const camDistSq = camera.position.distanceToSquared(plotCenter);
    const wallCamDistSq = camera.position.distanceToSquared(_wallPos);
    const isNear = wallCamDistSq < camDistSq && _camToCenter.dot(_wallToCenter) > 0.2;
    const targetScaleY = isNear ? 0.14 : 1;
    if (Math.abs(groupRef.current.scale.y - targetScaleY) > 0.005) {
      groupRef.current.scale.y = THREE.MathUtils.lerp(groupRef.current.scale.y, targetScaleY, 0.25);
    }
  });

  if (len < 0.05) return null;

  const sorted = [...openings]
    .filter((o) => o.offsetM < len && o.offsetM + o.widthM > 0)
    .sort((a, b) => a.offsetM - b.offsetM);

  const solidSegments: Array<{ x: number; y: number; w: number; h: number }> = [];
  let cursor = 0;

  for (const op of sorted) {
    const start = Math.max(0, op.offsetM);
    const end = Math.min(len, op.offsetM + op.widthM);
    if (start > cursor + 0.02) {
      const segW = start - cursor;
      solidSegments.push({ x: cursor + segW / 2 - len / 2, y: heightM / 2, w: segW, h: heightM });
    }
    const opW = end - start;
    if (opW > 0.02) {
      // Sill below window
      if (op.sillHeightM > 0.02) {
        solidSegments.push({
          x: start + opW / 2 - len / 2,
          y: op.sillHeightM / 2,
          w: opW,
          h: op.sillHeightM,
        });
      }
      // Header above door/window
      const topY = op.sillHeightM + op.heightM;
      if (heightM - topY > 0.02) {
        const headerH = heightM - topY;
        solidSegments.push({
          x: start + opW / 2 - len / 2,
          y: topY + headerH / 2,
          w: opW,
          h: headerH,
        });
      }
    }
    cursor = Math.max(cursor, end);
  }

  if (cursor < len - 0.02) {
    const segW = len - cursor;
    solidSegments.push({ x: cursor + segW / 2 - len / 2, y: heightM / 2, w: segW, h: heightM });
  }

  return (
    <group ref={groupRef} position={[wall.start.x, baseY, wall.start.y]} rotation={[0, angle, 0]}>
      <group position={[len / 2, 0, 0]}>
        {solidSegments.map((seg, i) => (
          <mesh key={`seg-${i}`} position={[seg.x, seg.y, 0]} castShadow receiveShadow>
            <boxGeometry args={[seg.w, seg.h, wall.thicknessM]} />
            <meshStandardMaterial color={wall.paintColor || '#f1f5f9'} roughness={0.85} />
          </mesh>
        ))}

        {/* Door & Window Frames */}
        {sorted.map((op) => {
          const cx = op.offsetM + op.widthM / 2 - len / 2;
          if (op.type === 'door') {
            return (
              <group key={op.id} position={[cx, op.heightM / 2, 0]}>
                {/* Door frame */}
                <mesh position={[-op.widthM / 2 + 0.03, 0, 0]}>
                  <boxGeometry args={[0.06, op.heightM, wall.thicknessM + 0.02]} />
                  <meshStandardMaterial color="#78350f" roughness={0.7} />
                </mesh>
                <mesh position={[op.widthM / 2 - 0.03, 0, 0]}>
                  <boxGeometry args={[0.06, op.heightM, wall.thicknessM + 0.02]} />
                  <meshStandardMaterial color="#78350f" roughness={0.7} />
                </mesh>
                <mesh position={[0, op.heightM / 2 - 0.03, 0]}>
                  <boxGeometry args={[op.widthM, 0.06, wall.thicknessM + 0.02]} />
                  <meshStandardMaterial color="#78350f" roughness={0.7} />
                </mesh>
                {/* Open door leaf */}
                <mesh position={[-op.widthM / 2 + 0.04, 0, op.widthM * 0.42]} rotation={[0, Math.PI / 3, 0]} castShadow>
                  <boxGeometry args={[op.widthM * 0.9, op.heightM - 0.06, 0.04]} />
                  <meshStandardMaterial color="#92400e" roughness={0.65} />
                </mesh>
              </group>
            );
          }
          if (op.type === 'window') {
            return (
              <group key={op.id} position={[cx, op.sillHeightM + op.heightM / 2, 0]}>
                <mesh>
                  <boxGeometry args={[op.widthM - 0.06, op.heightM - 0.06, 0.02]} />
                  <meshStandardMaterial color="#bae6fd" transparent opacity={0.45} roughness={0.1} metalness={0.2} />
                </mesh>
                <mesh position={[0, op.heightM / 2 - 0.025, 0]}>
                  <boxGeometry args={[op.widthM, 0.05, wall.thicknessM + 0.02]} />
                  <meshStandardMaterial color="#475569" />
                </mesh>
                <mesh position={[0, -op.heightM / 2 + 0.025, 0]}>
                  <boxGeometry args={[op.widthM, 0.05, wall.thicknessM + 0.02]} />
                  <meshStandardMaterial color="#475569" />
                </mesh>
              </group>
            );
          }
          return null;
        })}
      </group>
    </group>
  );
});

const Floor3D = memo(function Floor3D({
  floor,
  baseY,
  showCeiling,
  isNight,
  plotCenter,
  cutawayNearWalls,
  showLabels,
  showFurniture = true,
  areaUnit,
  onSelectRoom,
  selectedFurnitureId,
  onSelectFurniture,
  selectedBalconyId,
  onSelectBalcony,
  onStartDragFurniture,
  onStartRotateFurniture,
  onOpenContextMenu,
}: {
  floor: FloorPlan;
  baseY: number;
  showCeiling: boolean;
  isNight: boolean;
  plotCenter: THREE.Vector3;
  cutawayNearWalls: boolean;
  showLabels: boolean;
  showFurniture?: boolean;
  areaUnit: ReturnType<typeof useHouseStore.getState>['project']['units']['area'];
  onSelectRoom: (center: Point2D, roomId: string) => void;
  selectedFurnitureId?: string | null;
  onSelectFurniture?: (id: string | null) => void;
  selectedBalconyId?: string | null;
  onSelectBalcony?: (id: string | null) => void;
  onStartDragFurniture?: (id: string, hit: { x: number; z: number }, baseY: number) => void;
  onStartRotateFurniture?: (id: string, baseY: number) => void;
  onOpenContextMenu?: (target: ContextTarget) => void;
}) {
  const slabGeos = useMemo(
    () =>
      floor.rooms
        .filter((r) => !r.hidden)
        .map((r) => ({
          id: r.id,
          name: r.name,
          areaSqM: polygonAreaSqM(r.vertices),
          color: r.floorColor || '#e2e8f0',
          ceilingColor: r.ceilingColor || '#ffffff',
          geo: createPolygonGeometry(r.vertices, 0.12),
          center: getBoundingBox(r.vertices),
        })),
    [floor.rooms]
  );

  useEffect(() => {
    return () => {
      for (const s of slabGeos) s.geo.dispose();
    };
  }, [slabGeos]);

  const openingsByWall = useMemo(() => {
    const map = new Map<string, Opening[]>();
    for (const op of floor.openings) {
      if (op.hidden) continue;
      const list = map.get(op.wallId);
      if (list) list.push(op);
      else map.set(op.wallId, [op]);
    }
    return map;
  }, [floor.openings]);

  const warningIds = useMemo(() => {
    const set = new Set<string>();
    for (const item of floor.furniture) {
      if (checkFurnitureWarnings(item, floor).messages.length > 0) {
        set.add(item.id);
      }
    }
    return set;
  }, [floor]);

  return (
    <group>
      {slabGeos.map((s) => {
        const cx = s.center.minX + s.center.width / 2;
        const cz = s.center.minY + s.center.height / 2;
        return (
          <group key={s.id}>
            <mesh
              geometry={s.geo}
              position={[0, baseY, 0]}
              receiveShadow
              onClick={(e) => {
                e.stopPropagation();
                onSelectRoom({ x: cx, y: cz }, s.id);
              }}
            >
              <meshStandardMaterial color={s.color} roughness={0.7} />
            </mesh>
            {showCeiling && (
              <mesh geometry={s.geo} position={[0, baseY + floor.heightM - 0.04, 0]} castShadow>
                <meshStandardMaterial color={s.ceilingColor} roughness={0.9} />
              </mesh>
            )}
            {showLabels && (
              <Billboard position={[cx, baseY + 0.55, cz]}>
                <mesh
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectRoom({ x: cx, y: cz }, s.id);
                  }}
                >
                  <planeGeometry args={[1.9, 0.62]} />
                  <meshBasicMaterial color="#ffffff" transparent opacity={0.88} />
                </mesh>
                <Text
                  position={[0, 0.1, 0.01]}
                  fontSize={0.2}
                  color="#0f172a"
                  anchorX="center"
                  anchorY="middle"
                >
                  {s.name}
                </Text>
                <Text
                  position={[0, -0.14, 0.01]}
                  fontSize={0.15}
                  color="#475569"
                  anchorX="center"
                  anchorY="middle"
                >
                  {formatArea(s.areaSqM, areaUnit)}
                </Text>
              </Billboard>
            )}
            {isNight && (
              <pointLight
                position={[cx, baseY + floor.heightM - 0.35, cz]}
                intensity={4}
                distance={8}
                color="#fde68a"
              />
            )}
          </group>
        );
      })}

      {floor.walls
        .filter((w) => !w.hidden)
        .map((w) => (
          <WallWithOpenings3D
            key={w.id}
            wall={w}
            openings={openingsByWall.get(w.id) ?? EMPTY_OPENINGS}
            baseY={baseY}
            heightM={floor.heightM}
            plotCenter={plotCenter}
            cutawayNearWalls={cutawayNearWalls}
          />
        ))}

      {floor.stairs
        .filter((s) => !s.hidden)
        .map((s) => (
          <StaircaseModel3D key={s.id} stair={s} baseY={baseY} floorHeightM={floor.heightM} />
        ))}

      {(floor.balconies ?? [])
        .filter((b) => !b.hidden)
        .map((b) => (
          <BalconyModel3D
            key={b.id}
            balcony={b}
            baseY={baseY}
            selected={b.id === selectedBalconyId}
            onSelect={(id) => onSelectBalcony?.(id)}
          />
        ))}

      {showFurniture &&
        floor.furniture.map((item) => (
          <FurnitureModel3D
            key={item.id}
            item={item}
            baseY={baseY}
            selected={item.id === selectedFurnitureId}
            hasWarning={warningIds.has(item.id)}
            onSelect={(id) => onSelectFurniture?.(id)}
            onStartDrag={onStartDragFurniture}
            onStartRotate={onStartRotateFurniture}
            onContextMenu={(id, cx, cy) => {
              onSelectFurniture?.(id);
              onOpenContextMenu?.({ kind: 'furniture', id, x: cx, y: cy });
            }}
          />
        ))}
    </group>
  );
});

function CompoundWallAndGate({
  vertices,
  roadSide,
  heightM,
  thicknessM,
  gateWidthM,
}: {
  vertices: Point2D[];
  roadSide: 'N' | 'S' | 'E' | 'W';
  heightM: number;
  thicknessM: number;
  gateWidthM: number;
}) {
  const bbox = getBoundingBox(vertices);
  const edgeMidIsRoad = (a: Point2D, b: Point2D) => {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    if (roadSide === 'N') return Math.abs(my - bbox.minY) < 0.5;
    if (roadSide === 'S') return Math.abs(my - bbox.maxY) < 0.5;
    if (roadSide === 'E') return Math.abs(mx - bbox.maxX) < 0.5;
    return Math.abs(mx - bbox.minX) < 0.5;
  };

  return (
    <group>
      {vertices.map((a, i) => {
        const b = vertices[(i + 1) % vertices.length];
        const len = distance2D(a, b);
        if (len < 0.1) return null;
        const angle = -Math.atan2(b.y - a.y, b.x - a.x);
        const dx = (b.x - a.x) / len;
        const dy = (b.y - a.y) / len;

        if (edgeMidIsRoad(a, b) && len > gateWidthM + 0.5) {
          const sideLen = (len - gateWidthM) / 2;
          return (
            <group key={`cw-${i}`}>
              <mesh
                position={[a.x + dx * (sideLen / 2), heightM / 2, a.y + dy * (sideLen / 2)]}
                rotation={[0, angle, 0]}
                castShadow
              >
                <boxGeometry args={[sideLen, heightM, thicknessM]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
              </mesh>
              <mesh
                position={[b.x - dx * (sideLen / 2), heightM / 2, b.y - dy * (sideLen / 2)]}
                rotation={[0, angle, 0]}
                castShadow
              >
                <boxGeometry args={[sideLen, heightM, thicknessM]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
              </mesh>
              <mesh
                position={[(a.x + b.x) / 2, heightM * 0.45, (a.y + b.y) / 2]}
                rotation={[0, angle, 0]}
                castShadow
              >
                <boxGeometry args={[gateWidthM, heightM * 0.85, thicknessM * 0.45]} />
                <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.4} />
              </mesh>
            </group>
          );
        }

        return (
          <mesh
            key={`cw-${i}`}
            position={[(a.x + b.x) / 2, heightM / 2, (a.y + b.y) / 2]}
            rotation={[0, angle, 0]}
            castShadow
          >
            <boxGeometry args={[len, heightM, thicknessM]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
          </mesh>
        );
      })}
    </group>
  );
}

function RoofAndParapet({ floor, baseY }: { floor: FloorPlan; baseY: number }) {
  const allPts = floor.walls.flatMap((w) => [w.start, w.end]);
  if (allPts.length < 2) return null;
  const box = getBoundingBox(allPts);
  const overhang = floor.roof.overhangM;
  const w = Math.max(1, box.width + overhang * 2);
  const l = Math.max(1, box.height + overhang * 2);
  const cx = box.minX + box.width / 2;
  const cz = box.minY + box.height / 2;
  const roofY = baseY + floor.heightM;

  if (floor.roof.type === 'sloped') {
    const ridgeH = Math.min(2.8, Math.max(1.2, Math.min(w, l) * 0.25));
    return (
      <mesh position={[cx, roofY + ridgeH / 2, cz]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[Math.max(w, l) * 0.72, ridgeH, 4]} />
        <meshStandardMaterial color="#9a3412" roughness={0.8} />
      </mesh>
    );
  }

  const pH = floor.roof.parapetHeightM;
  const pT = 0.15;

  return (
    <group>
      <mesh position={[cx, roofY + 0.08, cz]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.16, l]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.85} />
      </mesh>
      {pH > 0.05 && (
        <>
          <mesh position={[cx, roofY + 0.16 + pH / 2, cz - l / 2 + pT / 2]} castShadow>
            <boxGeometry args={[w, pH, pT]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
          </mesh>
          <mesh position={[cx, roofY + 0.16 + pH / 2, cz + l / 2 - pT / 2]} castShadow>
            <boxGeometry args={[w, pH, pT]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
          </mesh>
          <mesh position={[cx - w / 2 + pT / 2, roofY + 0.16 + pH / 2, cz]} castShadow>
            <boxGeometry args={[pT, pH, l]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
          </mesh>
          <mesh position={[cx + w / 2 - pT / 2, roofY + 0.16 + pH / 2, cz]} castShadow>
            <boxGeometry args={[pT, pH, l]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
          </mesh>
        </>
      )}
    </group>
  );
}

function OrbitCameraRig({
  target,
  resetSignal,
  cameraPreset = 'perspective',
  focusTarget,
  onFocusDone,
  enabled = true,
}: {
  target: THREE.Vector3;
  resetSignal: number;
  cameraPreset?: View3DOptions['cameraPreset'];
  focusTarget: { pos: THREE.Vector3; look: THREE.Vector3 } | null;
  onFocusDone: () => void;
  enabled?: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const prevSignal = useRef(resetSignal);
  const prevPreset = useRef(cameraPreset);

  useFrame(() => {
    if (prevPreset.current !== cameraPreset && controlsRef.current) {
      prevPreset.current = cameraPreset;
      if (cameraPreset === 'top') {
        camera.position.set(target.x, 22, target.z + 0.01);
      } else if (cameraPreset === 'front') {
        camera.position.set(target.x, 4.5, target.z + 18);
      } else if (cameraPreset === 'side') {
        camera.position.set(target.x + 18, 4.5, target.z);
      } else {
        camera.position.set(target.x + 14, 12, target.z + 16);
      }
      controlsRef.current.target.copy(target);
      controlsRef.current.update();
    }
    if (prevSignal.current !== resetSignal && controlsRef.current) {
      prevSignal.current = resetSignal;
      camera.position.set(target.x + 14, 12, target.z + 16);
      controlsRef.current.target.copy(target);
      controlsRef.current.update();
    }
    if (focusTarget && controlsRef.current) {
      camera.position.lerp(focusTarget.pos, 0.12);
      controlsRef.current.target.lerp(focusTarget.look, 0.14);
      controlsRef.current.update();
      if (camera.position.distanceTo(focusTarget.pos) < 0.08) {
        onFocusDone();
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      target={target}
      enabled={enabled}
      enableDamping
      dampingFactor={0.08}
    />
  );
}

function FirstPersonController({
  floor,
  baseY,
  joystickRef,
  lookDeltaRef,
  onStairStatus,
}: {
  floor: FloorPlan;
  baseY: number;
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
  lookDeltaRef: React.MutableRefObject<{ dx: number; dy: number }>;
  onStairStatus: (onStair: boolean) => void;
}) {
  const { camera } = useThree();
  const keys = useRef<Record<string, boolean>>({});
  const yaw = useRef(0);
  const pitch = useRef(-0.05);
  const initializedFloor = useRef<string | null>(null);
  const prevOnStair = useRef(false);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
    };
    const onUp = (e: KeyboardEvent) => {
      keys.current[e.code] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  useEffect(() => {
    const firstRoom = floor.rooms[0];
    if (initializedFloor.current !== floor.id) {
      initializedFloor.current = floor.id;
      if (firstRoom) {
        const box = getBoundingBox(firstRoom.vertices);
        camera.position.set(box.minX + box.width / 2, baseY + 1.65, box.minY + box.height / 2);
      } else {
        camera.position.set(4, baseY + 1.65, 6);
      }
    } else {
      camera.position.y = baseY + 1.65;
    }
  }, [floor.id, floor.rooms, baseY, camera]);

  useFrame((_, delta) => {
    // Apply look delta (mouse drag or touch swipe)
    if (lookDeltaRef.current.dx !== 0 || lookDeltaRef.current.dy !== 0) {
      yaw.current -= lookDeltaRef.current.dx * 0.004;
      pitch.current = Math.max(-1.1, Math.min(1.1, pitch.current - lookDeltaRef.current.dy * 0.004));
      lookDeltaRef.current.dx = 0;
      lookDeltaRef.current.dy = 0;
    }

    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw.current;
    camera.rotation.x = pitch.current;

    let fwd = 0;
    let strafe = 0;
    if (keys.current['KeyW'] || keys.current['ArrowUp']) fwd += 1;
    if (keys.current['KeyS'] || keys.current['ArrowDown']) fwd -= 1;
    if (keys.current['KeyD'] || keys.current['ArrowRight']) strafe += 1;
    if (keys.current['KeyA'] || keys.current['ArrowLeft']) strafe -= 1;

    fwd += -joystickRef.current.y;
    strafe += joystickRef.current.x;

    if (Math.abs(fwd) > 0.01 || Math.abs(strafe) > 0.01) {
      const speed = 3.6 * Math.min(delta, 0.05);
      const sinY = Math.sin(yaw.current);
      const cosY = Math.cos(yaw.current);

      const moveX = (-sinY * fwd + cosY * strafe) * speed;
      const moveZ = (-cosY * fwd - sinY * strafe) * speed;

      const nextPos = resolveWalkCollision(
        { x: camera.position.x, y: camera.position.z },
        { x: camera.position.x + moveX, y: camera.position.z + moveZ },
        floor.walls,
        floor.openings,
        0.25
      );
      camera.position.x = nextPos.x;
      camera.position.z = nextPos.y;
    }

    camera.position.y = baseY + 1.65;
    const nowOnStair = isInsideStair({ x: camera.position.x, y: camera.position.z }, floor.stairs) !== null;
    if (nowOnStair !== prevOnStair.current) {
      prevOnStair.current = nowOnStair;
      onStairStatus(nowOnStair);
    }
  });

  return null;
}

export function View3D({
  options,
  setOptions,
  resetSignal,
  onResetCamera,
  onExitWalk,
  selectedFurnitureId,
  onSelectFurniture,
  selectedBalconyId,
  onSelectBalcony,
  onSelectRoomId,
  onOpenContextMenu,
}: View3DProps) {
  const { project, setActiveFloor, updateFurniture, pushHistory } = useHouseStore();
  const wrapRef = useRef<HTMLDivElement>(null);
  const { plot, floors, activeFloorIndex, units } = project;
  const plotVerts = getPlotVertices(plot);
  const bbox = getBoundingBox(plotVerts);

  const [focusTarget, setFocusTarget] = useState<{ pos: THREE.Vector3; look: THREE.Vector3 } | null>(null);
  const [onStair, setOnStair] = useState(false);
  const [perfStats, setPerfStats] = useState<{ fps: number; frameMs: number }>({ fps: 0, frameMs: 0 });
  const isHighFps = options.performanceMode === 'high_fps';

  useEffect(() => {
    if (!options.showPerfHud) return;
    let rafId = 0;
    let frames = 0;
    let lastSample = performance.now();
    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - lastSample;
      if (elapsed >= 500) {
        const fps = Math.round((frames * 1000) / elapsed);
        const frameMs = Number((elapsed / frames).toFixed(2));
        setPerfStats({ fps, frameMs });
        frames = 0;
        lastSample = now;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [options.showPerfHud]);
  const [dragState, setDragState] = useState<{
    mode: 'move' | 'rotate';
    id: string;
    offsetX: number;
    offsetZ: number;
    centerX: number;
    centerZ: number;
    planeY: number;
  } | null>(null);

  useEffect(() => {
    if (!dragState) return;
    const stop = () => setDragState(null);
    window.addEventListener('pointerup', stop);
    return () => window.removeEventListener('pointerup', stop);
  }, [dragState]);

  // Walk-mode refs for joystick & look drag
  const joystickRef = useRef({ x: 0, y: 0 });
  const lookDeltaRef = useRef({ dx: 0, dy: 0 });
  const draggingLook = useRef<{ x: number; y: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });

  const plotCenter = useMemo(
    () => new THREE.Vector3(bbox.minX + bbox.width / 2, 1.5, bbox.minY + bbox.height / 2),
    [bbox.minX, bbox.minY, bbox.width, bbox.height]
  );

  const plotGeo = useMemo(() => createPolygonGeometry(plotVerts, 0.06), [plotVerts]);

  useEffect(() => {
    return () => {
      plotGeo.dispose();
    };
  }, [plotGeo]);

  // Determine which floors to render based on Look Inside / Floor Selector
  const visibleCount =
    typeof options.selectedLevel === 'number'
      ? Math.min(floors.length, options.selectedLevel + 1)
      : floors.length;

  const floorEntries = useMemo(() => {
    const visibleFloors = floors.slice(0, visibleCount);
    return visibleFloors.reduce<Array<{ floor: FloorPlan; baseY: number }>>((acc, floor) => {
      const prev = acc[acc.length - 1];
      const baseY = prev ? prev.baseY + prev.floor.heightM : 0.06;
      acc.push({ floor, baseY });
      return acc;
    }, []);
  }, [floors, visibleCount]);

  const topEntry = floorEntries[floorEntries.length - 1];
  const isNight = options.lighting === 'night';
  const showTopRoof =
    !options.walkMode &&
    options.showRoof &&
    (options.selectedLevel === 'all' || options.selectedLevel === 'terrace');
  const cutawayActive =
    !options.walkMode && (options.hideNearWalls || typeof options.selectedLevel === 'number');

  const activeWalkEntry = floorEntries[activeFloorIndex] ?? floorEntries[0];

  const handleSelectRoom = (center: Point2D, baseY: number, roomId: string, floorIndex: number) => {
    onSelectRoomId?.(roomId, floorIndex);
    setFocusTarget({
      pos: new THREE.Vector3(center.x + 3.8, baseY + 5.2, center.y + 4.4),
      look: new THREE.Vector3(center.x, baseY + 0.5, center.y),
    });
  };

  const handleStartDragFurniture = (
    id: string,
    hit: { x: number; z: number },
    baseY: number
  ) => {
    if (options.walkMode) return;
    const floor = floors[activeFloorIndex] ?? floors[0];
    const item = floor.furniture.find((f) => f.id === id) ??
      floors.flatMap((f) => f.furniture).find((f) => f.id === id);
    if (!item || item.locked) return;
    onSelectFurniture?.(id);
    pushHistory();
    setDragState({
      mode: 'move',
      id,
      offsetX: item.position.x - hit.x,
      offsetZ: item.position.z - hit.z,
      centerX: item.position.x,
      centerZ: item.position.z,
      planeY: baseY + 0.12 + (item.elevationM ?? 0),
    });
  };

  const handleStartRotateFurniture = (id: string, baseY: number) => {
    if (options.walkMode) return;
    const floor = floors[activeFloorIndex] ?? floors[0];
    const item =
      floor.furniture.find((f) => f.id === id) ??
      floors.flatMap((f) => f.furniture).find((f) => f.id === id);
    if (!item || item.locked) return;
    onSelectFurniture?.(id);
    pushHistory();
    setDragState({
      mode: 'rotate',
      id,
      offsetX: 0,
      offsetZ: 0,
      centerX: item.position.x,
      centerZ: item.position.z,
      planeY: baseY + 0.12 + (item.elevationM ?? 0),
    });
  };

  const roadStrip = () => {
    const rw = 2.6;
    const gap = 0.3;
    if (plot.roadSide === 'N') {
      return { x: bbox.minX + bbox.width / 2, z: bbox.minY - gap - rw / 2, w: bbox.width, d: rw };
    }
    if (plot.roadSide === 'E') {
      return { x: bbox.maxX + gap + rw / 2, z: bbox.minY + bbox.height / 2, w: rw, d: bbox.height };
    }
    if (plot.roadSide === 'W') {
      return { x: bbox.minX - gap - rw / 2, z: bbox.minY + bbox.height / 2, w: rw, d: bbox.height };
    }
    return { x: bbox.minX + bbox.width / 2, z: bbox.maxY + gap + rw / 2, w: bbox.width, d: rw };
  };

  const road = roadStrip();
  const hasAnyStructure = floors.some((f) => f.walls.length > 0 || f.rooms.length > 0);

  return (
    <div
      ref={wrapRef}
      className="view3d-wrap"
      onPointerDown={(e) => {
        if (!options.walkMode) return;
        draggingLook.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        if (!options.walkMode || !draggingLook.current) return;
        lookDeltaRef.current.dx += e.clientX - draggingLook.current.x;
        lookDeltaRef.current.dy += e.clientY - draggingLook.current.y;
        draggingLook.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={() => {
        draggingLook.current = null;
      }}
    >
      {!hasAnyStructure && (
        <div className="view3d-empty-hint">
          No rooms drawn yet — draw in <strong>2. Rooms</strong> or click{' '}
          <strong>Sample House</strong> in the top bar!
        </div>
      )}

      {/* Walk Mode HUD */}
      {options.walkMode && (
        <>
          <div className="walk-hud-top">
            <span className="walk-floor-badge">
              Walking on: <strong>{activeWalkEntry.floor.name}</strong>
            </span>
            {onStair && (
              <div className="stair-prompt">
                <span>On Stairs:</span>
                {activeFloorIndex < floors.length - 1 && (
                  <button
                    type="button"
                    className="chip-btn active"
                    onClick={() => setActiveFloor(activeFloorIndex + 1)}
                  >
                    <ArrowUp size={13} /> Go Up
                  </button>
                )}
                {activeFloorIndex > 0 && (
                  <button
                    type="button"
                    className="chip-btn active"
                    onClick={() => setActiveFloor(activeFloorIndex - 1)}
                  >
                    <ArrowDown size={13} /> Go Down
                  </button>
                )}
              </div>
            )}
            <button type="button" className="btn-danger walk-exit-btn" onClick={onExitWalk}>
              <LogOut size={15} /> Exit
            </button>
          </div>

          {/* Mobile/Touch Virtual Joystick */}
          <div
            className="walk-joystick"
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.target as Element).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 0 && e.pointerType === 'mouse') return;
              const rect = e.currentTarget.getBoundingClientRect();
              const cx = rect.left + rect.width / 2;
              const cy = rect.top + rect.height / 2;
              const maxR = rect.width / 2 - 14;
              const dx = Math.max(-maxR, Math.min(maxR, e.clientX - cx));
              const dy = Math.max(-maxR, Math.min(maxR, e.clientY - cy));
              setJoyKnob({ x: dx, y: dy });
              joystickRef.current = { x: dx / maxR, y: dy / maxR };
            }}
            onPointerUp={() => {
              setJoyKnob({ x: 0, y: 0 });
              joystickRef.current = { x: 0, y: 0 };
            }}
          >
            <div
              className="walk-joystick-knob"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>
        </>
      )}

      {options.showPerfHud && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            zIndex: 22,
            background: 'rgba(15, 23, 42, 0.85)',
            color: perfStats.fps >= 90 ? '#4ade80' : perfStats.fps >= 50 ? '#facc15' : '#f87171',
            padding: '5px 10px',
            borderRadius: 8,
            fontSize: 12,
            fontWeight: 700,
            fontFamily: 'monospace',
          }}
        >
          {perfStats.fps} FPS • {perfStats.frameMs} ms {isHighFps ? '(Fast)' : '(Quality)'}
        </div>
      )}

      <Canvas
        shadows={!isHighFps}
        dpr={isHighFps ? [1, 1] : [1, 1.5]}
        gl={{ preserveDrawingBuffer: true, powerPreference: 'high-performance' }}
        camera={{
          position: [plotCenter.x + 14, 12, plotCenter.z + 16],
          fov: 50,
          near: 0.1,
          far: 400,
        }}
      >
        <color attach="background" args={[isNight ? '#0f172a' : '#bae6fd']} />

        <ambientLight intensity={isNight ? 0.25 : 0.65} />
        <hemisphereLight
          args={[isNight ? '#334155' : '#e0f2fe', isNight ? '#0f172a' : '#86efac', isNight ? 0.35 : 0.5]}
        />
        <directionalLight
          position={[plotCenter.x + 18, 26, plotCenter.z + 14]}
          intensity={isNight ? 0.35 : 1.25}
          color={isNight ? '#93c5fd' : '#fffbeb'}
          castShadow
          shadow-mapSize-width={1024}
          shadow-mapSize-height={1024}
        />

        {/* Ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[plotCenter.x, -0.01, plotCenter.z]} receiveShadow>
          <planeGeometry args={[160, 160]} />
          <meshStandardMaterial color={isNight ? '#1e293b' : '#86efac'} roughness={1} />
        </mesh>

        {/* Plot Pad */}
        <mesh geometry={plotGeo} position={[0, 0, 0]} receiveShadow>
          <meshStandardMaterial color={isNight ? '#334155' : '#d6d3d1'} roughness={0.95} />
        </mesh>

        {/* Road */}
        <mesh position={[road.x, 0.01, road.z]} receiveShadow>
          <boxGeometry args={[road.w, 0.04, road.d]} />
          <meshStandardMaterial color="#334155" roughness={0.9} />
        </mesh>

        {/* Compound Wall & Gate */}
        {plot.compoundWall.enabled && (
          <CompoundWallAndGate
            vertices={plotVerts}
            roadSide={plot.roadSide}
            heightM={plot.compoundWall.heightM}
            thicknessM={plot.compoundWall.thicknessM}
            gateWidthM={plot.compoundWall.gateWidthM}
          />
        )}

        {/* Floors */}
        {floorEntries.map(({ floor, baseY }, idx) => {
          const isTopRendered = idx === floorEntries.length - 1;
          const hideFloorCeiling = !options.walkMode && !showTopRoof && isTopRendered;
          return (
            <Floor3D
              key={floor.id}
              floor={floor}
              baseY={baseY}
              showCeiling={!hideFloorCeiling && (options.walkMode || !isTopRendered || showTopRoof)}
              isNight={isNight}
              plotCenter={plotCenter}
              cutawayNearWalls={cutawayActive && isTopRendered}
              showLabels={options.showRoomLabels && !options.walkMode && isTopRendered}
              showFurniture={options.showFurniture}
              areaUnit={units.area}
              onSelectRoom={(center, roomId) => handleSelectRoom(center, baseY, roomId, floor.index)}
              selectedFurnitureId={selectedFurnitureId}
              onSelectFurniture={onSelectFurniture}
              selectedBalconyId={selectedBalconyId}
              onSelectBalcony={onSelectBalcony}
              onStartDragFurniture={handleStartDragFurniture}
              onStartRotateFurniture={handleStartRotateFurniture}
              onOpenContextMenu={onOpenContextMenu}
            />
          );
        })}

        {/* Roof & Parapet */}
        {showTopRoof && topEntry && <RoofAndParapet floor={topEntry.floor} baseY={topEntry.baseY} />}

        {/* Invisible 3D Drag/Rotate Plane for moving & rotating furniture directly in 3D */}
        {dragState && (
          <mesh
            rotation={[-Math.PI / 2, 0, 0]}
            position={[plotCenter.x, dragState.planeY, plotCenter.z]}
            onPointerMove={(e) => {
              e.stopPropagation();
              if (dragState.mode === 'rotate') {
                const dx = e.point.x - dragState.centerX;
                const dz = e.point.z - dragState.centerZ;
                const angleDeg = Math.round(((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360);
                updateFurniture(dragState.id, { rotationDeg: angleDeg }, false);
              } else {
                updateFurniture(
                  dragState.id,
                  {
                    position: {
                      x: Math.round((e.point.x + dragState.offsetX) * 20) / 20,
                      y: 0,
                      z: Math.round((e.point.z + dragState.offsetZ) * 20) / 20,
                    },
                  },
                  false
                );
              }
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              setDragState(null);
            }}
          >
            <planeGeometry args={[200, 200]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}

        {options.walkMode ? (
          <FirstPersonController
            floor={activeWalkEntry.floor}
            baseY={activeWalkEntry.baseY}
            joystickRef={joystickRef}
            lookDeltaRef={lookDeltaRef}
            onStairStatus={setOnStair}
          />
        ) : (
          <OrbitCameraRig
            target={plotCenter}
            resetSignal={resetSignal}
            cameraPreset={options.cameraPreset}
            focusTarget={focusTarget}
            onFocusDone={() => setFocusTarget(null)}
            enabled={!dragState}
          />
        )}
      </Canvas>

      {/* Compact Floating 3D Viewport Toolbar */}
      {!options.walkMode && setOptions && (
        <div className="floating-3d-bar" role="toolbar" aria-label="3D Viewport Controls">
          <button
            type="button"
            className={`float-btn ${options.lighting === 'day' ? 'active' : ''}`}
            onClick={() =>
              setOptions((o) => ({ ...o, lighting: o.lighting === 'day' ? 'night' : 'day' }))
            }
            title="Toggle Day / Night"
          >
            {options.lighting === 'day' ? <Sun size={14} /> : <Moon size={14} />}
            <span>{options.lighting === 'day' ? 'Day' : 'Night'}</span>
          </button>

          <div className="divider-v" />

          {(
            [
              { id: 'perspective', label: '3D', icon: <Box size={13} /> },
              { id: 'top', label: 'Top', icon: <Compass size={13} /> },
              { id: 'front', label: 'Front', icon: null },
              { id: 'side', label: 'Side', icon: null },
            ] as const
          ).map((cam) => (
            <button
              key={cam.id}
              type="button"
              className={`float-btn ${options.cameraPreset === cam.id ? 'active' : ''}`}
              onClick={() => setOptions((o) => ({ ...o, cameraPreset: cam.id }))}
            >
              {cam.icon}
              <span>{cam.label}</span>
            </button>
          ))}

          <button
            type="button"
            className="float-btn"
            onClick={() =>
              setOptions((o) => ({
                ...o,
                walkMode: true,
                selectedLevel:
                  typeof o.selectedLevel === 'number' ? o.selectedLevel : project.activeFloorIndex,
              }))
            }
            title="First-person walkthrough"
          >
            <Footprints size={13} />
            <span>Walk</span>
          </button>

          <div className="divider-v" />

          <button
            type="button"
            className={`float-btn ${!options.showRoof ? 'active' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, showRoof: !o.showRoof }))}
            title="Show/Hide Roof"
          >
            <Home size={13} />
            <span>Roof</span>
          </button>

          <button
            type="button"
            className={`float-btn ${options.hideNearWalls ? 'active' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, hideNearWalls: !o.hideNearWalls }))}
            title="Cutaway Near Walls"
          >
            {options.hideNearWalls ? <EyeOff size={13} /> : <Eye size={13} />}
            <span>Walls</span>
          </button>

          <button
            type="button"
            className={`float-btn ${options.showFurniture ? 'active' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, showFurniture: !o.showFurniture }))}
            title="Show/Hide Furniture"
          >
            <Armchair size={13} />
          </button>

          <button
            type="button"
            className={`float-btn ${options.showRoomLabels ? 'active' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, showRoomLabels: !o.showRoomLabels }))}
            title="Show/Hide Room Labels"
          >
            <Tag size={13} />
          </button>

          {onResetCamera && (
            <button
              type="button"
              className="float-btn"
              onClick={onResetCamera}
              title="Reset Camera"
            >
              <RotateCcw size={13} />
            </button>
          )}

          <button
            type="button"
            className={`float-btn ${isHighFps ? 'active' : ''}`}
            onClick={() =>
              setOptions((o) => ({
                ...o,
                performanceMode: isHighFps ? 'balanced' : 'high_fps',
              }))
            }
            title="Toggle High-FPS Performance Mode vs Balanced Quality"
          >
            <Zap size={13} />
            <span>{isHighFps ? 'Fast' : 'HQ'}</span>
          </button>

          <button
            type="button"
            className={`float-btn ${options.showPerfHud ? 'active' : ''}`}
            onClick={() => setOptions((o) => ({ ...o, showPerfHud: !o.showPerfHud }))}
            title="Toggle Live FPS & Frame Time Monitor"
          >
            <Gauge size={13} />
          </button>

          <button
            type="button"
            className="float-btn"
            onClick={() => {
              if (!document.fullscreenElement) {
                void wrapRef.current?.requestFullscreen?.();
              } else {
                void document.exitFullscreen?.();
              }
            }}
            title="Fullscreen"
          >
            <Maximize2 size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
