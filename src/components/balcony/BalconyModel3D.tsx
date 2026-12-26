import { memo, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { Balcony, BalconyFloorMaterial } from '../../types/house';
import { getBalconyRailingSegments, getLocalBalconyVertices } from '../../utils/balconyGeometry';
import { distance2D } from '../../utils/geometry';
import { getFinishMaterialProps } from '../../utils/proceduralTextures';

interface BalconyModel3DProps {
  balcony: Balcony;
  baseY: number;
  selected?: boolean;
  onSelect?: (id: string) => void;
}

function getBalconyFloorFinish(mat: BalconyFloorMaterial) {
  switch (mat) {
    case 'wooden_decking':
      return getFinishMaterialProps('wood', 0.72);
    case 'marble':
      return getFinishMaterialProps('marble', 0.18);
    case 'granite':
      return getFinishMaterialProps('marble', 0.35);
    case 'ceramic_tiles':
      return getFinishMaterialProps('glossy', 0.24);
    case 'outdoor_stone':
      return getFinishMaterialProps('matte', 0.92);
    case 'concrete':
    default:
      return getFinishMaterialProps('matte', 0.88);
  }
}

export const BalconyModel3D = memo(function BalconyModel3D({
  balcony,
  baseY,
  selected = false,
  onSelect,
}: BalconyModel3DProps) {
  if (balcony.hidden) return null;

  const localVerts = useMemo(() => getLocalBalconyVertices(balcony), [balcony]);
  const railSegs = useMemo(() => getBalconyRailingSegments(balcony), [balcony]);

  const slabGeo = useMemo(() => {
    const shape = new THREE.Shape();
    if (localVerts.length >= 3) {
      shape.moveTo(localVerts[0].x, -localVerts[0].y);
      for (let i = 1; i < localVerts.length; i++) {
        shape.lineTo(localVerts[i].x, -localVerts[i].y);
      }
      shape.closePath();
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: balcony.floorThicknessM,
      bevelEnabled: false,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }, [localVerts, balcony.floorThicknessM]);

  useEffect(() => {
    return () => slabGeo.dispose();
  }, [slabGeo]);

  const floorProps = getBalconyFloorFinish(balcony.floor.material);
  const rad = (-balcony.rotationDeg * Math.PI) / 180;
  const r = balcony.railing;
  const railY = balcony.floorThicknessM;

  const renderSegment = (
    seg: { edge: string; start: { x: number; y: number }; end: { x: number; y: number } },
    idx: number
  ) => {
    const len = distance2D(seg.start, seg.end);
    if (len < 0.08) return null;
    const mx = (seg.start.x + seg.end.x) / 2;
    const mz = (seg.start.y + seg.end.y) / 2;
    const angle = -Math.atan2(seg.end.y - seg.start.y, seg.end.x - seg.start.x);
    const h = r.heightM;
    const t = r.thicknessM;

    const isGlass = r.style === 'modern_glass' || r.style === 'frameless_glass';
    const isFrameless = r.style === 'frameless_glass';
    const isParapet = r.style === 'concrete_parapet';
    const isHoriz = r.style === 'horizontal_bars';
    const isVert = r.style === 'vertical_bars' || r.style === 'decorative_iron' || r.style === 'wooden';
    const isWood = r.style === 'wooden';

    const postCount = Math.max(2, Math.floor(len / 1.2) + 1);
    const barCount = Math.max(2, Math.min(8, r.barCount));
    const vertCount = Math.max(3, Math.floor(len / Math.max(0.08, r.barSpacingM)));

    return (
      <group key={`rail-${idx}`} position={[mx, railY, mz]} rotation={[0, angle, 0]}>
        {isParapet && (
          <>
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[len, h, Math.max(0.12, t)]} />
              <meshStandardMaterial color={r.color} roughness={0.88} />
            </mesh>
            <mesh position={[0, h + 0.025, 0]} castShadow>
              <boxGeometry args={[len + 0.02, 0.05, Math.max(0.16, t + 0.04)]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
            </mesh>
          </>
        )}

        {isGlass && (
          <>
            {isFrameless && (
              <mesh position={[0, 0.04, 0]}>
                <boxGeometry args={[len, 0.08, 0.06]} />
                <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
              </mesh>
            )}
            <mesh position={[0, h * 0.5, 0]}>
              <boxGeometry args={[len - 0.02, h - 0.06, Math.min(0.025, t)]} />
              <meshStandardMaterial
                color="#bae6fd"
                transparent
                opacity={r.glassOpacity}
                roughness={0.08}
                metalness={0.15}
              />
            </mesh>
          </>
        )}

        {/* Top Handrail (omitted for frameless glass & concrete parapet) */}
        {!isFrameless && !isParapet && (
          <mesh position={[0, h, 0]} castShadow>
            <boxGeometry args={[len + 0.04, 0.045, Math.max(0.045, t)]} />
            <meshStandardMaterial
              color={r.color}
              metalness={isWood ? 0.05 : 0.7}
              roughness={isWood ? 0.68 : 0.28}
            />
          </mesh>
        )}

        {/* Corner & Intermediate Support Posts */}
        {!isFrameless &&
          !isParapet &&
          Array.from({ length: postCount }).map((_, pi) => {
            const px = -len / 2 + (pi / (postCount - 1)) * len;
            return (
              <mesh key={`p-${pi}`} position={[px, h / 2, 0]} castShadow>
                {r.postStyle === 'round' ? (
                  <cylinderGeometry args={[0.022, 0.022, h, 8]} />
                ) : (
                  <boxGeometry args={[0.04, h, 0.04]} />
                )}
                <meshStandardMaterial
                  color={r.color}
                  metalness={isWood ? 0.05 : 0.75}
                  roughness={isWood ? 0.7 : 0.3}
                />
              </mesh>
            );
          })}

        {/* Horizontal Bars */}
        {isHoriz &&
          Array.from({ length: barCount }).map((_, bi) => {
            const by = ((bi + 1) / (barCount + 1)) * (h - 0.06);
            return (
              <mesh key={`hb-${bi}`} position={[0, by, 0]} castShadow>
                <boxGeometry args={[len, 0.018, 0.018]} />
                <meshStandardMaterial color={r.color} metalness={0.75} roughness={0.3} />
              </mesh>
            );
          })}

        {/* Vertical Balusters / Decorative Iron / Wooden Pickets */}
        {isVert &&
          Array.from({ length: vertCount }).map((_, vi) => {
            const vx = -len / 2 + ((vi + 0.5) / vertCount) * len;
            return (
              <mesh key={`vb-${vi}`} position={[vx, h / 2, 0]} castShadow>
                <boxGeometry args={[0.018, h - 0.04, 0.018]} />
                <meshStandardMaterial
                  color={r.color}
                  metalness={isWood ? 0.05 : 0.7}
                  roughness={isWood ? 0.7 : 0.35}
                />
              </mesh>
            );
          })}
      </group>
    );
  };

  const w = balcony.widthM;
  const d = balcony.shape === 'square' ? w : balcony.depthM;

  return (
    <group
      position={[balcony.position.x, baseY, balcony.position.y + balcony.wallOffsetM]}
      rotation={[0, rad, 0]}
      onClick={(e) => {
        if (onSelect) {
          e.stopPropagation();
          onSelect(balcony.id);
        }
      }}
    >
      {/* Balcony Floor Slab */}
      <mesh geometry={slabGeo} position={[0, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={balcony.floor.color} {...floorProps} />
      </mesh>

      {/* Railings */}
      {railSegs.map(renderSegment)}

      {/* Optional Privacy Screen */}
      {balcony.hasPrivacyScreen && (
        <group position={[balcony.privacySide === 'right' ? w / 2 - 0.03 : -w / 2 + 0.03, railY + 1.0, d / 2]}>
          {Array.from({ length: 8 }).map((_, si) => (
            <mesh key={si} position={[0, -0.7 + si * 0.2, 0]} castShadow>
              <boxGeometry args={[0.04, 0.14, d * 0.9]} />
              <meshStandardMaterial color="#78350f" roughness={0.75} />
            </mesh>
          ))}
        </group>
      )}

      {/* Optional Pergola */}
      {balcony.hasPergola && (
        <group position={[0, railY, d / 2]}>
          {[
            [-w / 2 + 0.06, -d / 2 + 0.06],
            [w / 2 - 0.06, -d / 2 + 0.06],
            [-w / 2 + 0.06, d / 2 - 0.06],
            [w / 2 - 0.06, d / 2 - 0.06],
          ].map(([px, pz], i) => (
            <mesh key={`pp-${i}`} position={[px, 1.25, pz]} castShadow>
              <boxGeometry args={[0.09, 2.5, 0.09]} />
              <meshStandardMaterial color="#5c3a21" roughness={0.75} />
            </mesh>
          ))}
          {Array.from({ length: 6 }).map((_, ri) => (
            <mesh key={`pr-${ri}`} position={[-w / 2 + ((ri + 0.5) / 6) * w, 2.5, 0]} castShadow>
              <boxGeometry args={[0.06, 0.1, d]} />
              <meshStandardMaterial color="#5c3a21" roughness={0.75} />
            </mesh>
          ))}
        </group>
      )}

      {selected && (
        <mesh position={[0, railY + 0.02, d / 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[Math.max(w, d) * 0.52, Math.max(w, d) * 0.58, 32]} />
          <meshBasicMaterial color="#2563eb" />
        </mesh>
      )}
    </group>
  );
});
