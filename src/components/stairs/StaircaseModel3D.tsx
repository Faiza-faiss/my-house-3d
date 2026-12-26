import { memo } from 'react';
import type {
  Stair,
  StairMaterial,
  StairRailingStyle,
  StairStepDesign,
} from '../../types/house';
import { getFinishMaterialProps } from '../../utils/proceduralTextures';

interface StaircaseModel3DProps {
  stair: Stair;
  baseY: number;
  floorHeightM: number;
}

function getStairMatProps(material: StairMaterial = 'Wood') {
  switch (material) {
    case 'Wood':
      return getFinishMaterialProps('wood', 0.65);
    case 'Marble':
      return getFinishMaterialProps('marble', 0.18);
    case 'Granite':
      return getFinishMaterialProps('marble', 0.35);
    case 'Concrete':
      return getFinishMaterialProps('matte', 0.9);
    case 'Glass':
      return getFinishMaterialProps('glass', 0.08);
    case 'Stainless steel':
      return getFinishMaterialProps('metal', 0.22);
    case 'Black metal':
      return { ...getFinishMaterialProps('metal', 0.42), metalness: 0.75 };
    case 'Ceramic tiles':
      return getFinishMaterialProps('glossy', 0.22);
  }
}

function getRailingAppearance(railing: StairRailingStyle = 'Wooden railing') {
  switch (railing) {
    case 'Glass railing':
      return { color: '#93c5fd', postColor: '#94a3b8', isGlass: true, metalness: 0.6, balusters: false, horizontal: false };
    case 'Stainless steel railing':
      return { color: '#cbd5e1', postColor: '#94a3b8', isGlass: false, metalness: 0.85, balusters: false, horizontal: false };
    case 'Black metal railing':
      return { color: '#1e293b', postColor: '#0f172a', isGlass: false, metalness: 0.7, balusters: false, horizontal: false };
    case 'Vertical balusters':
      return { color: '#78350f', postColor: '#451a03', isGlass: false, metalness: 0.2, balusters: true, horizontal: false };
    case 'Horizontal railing':
      return { color: '#475569', postColor: '#334155', isGlass: false, metalness: 0.75, balusters: false, horizontal: true };
    case 'Minimalist railing':
      return { color: '#334155', postColor: '#334155', isGlass: false, metalness: 0.6, balusters: false, horizontal: false };
    case 'Wooden railing':
    default:
      return { color: '#78350f', postColor: '#5c3a21', isGlass: false, metalness: 0.05, balusters: false, horizontal: false };
  }
}

function FlightRailing({
  start,
  end,
  sideX,
  railing,
}: {
  start: [number, number, number];
  end: [number, number, number];
  sideX: number;
  railing: StairRailingStyle;
}) {
  if (railing === 'No railing') return null;
  const app = getRailingAppearance(railing);
  const railH = 0.88;

  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const dz = end[2] - start[2];
  const len = Math.hypot(dx, dy, dz);
  const horizLen = Math.hypot(dx, dz);
  const pitch = Math.atan2(dy, horizLen);
  const yaw = Math.atan2(dx, dz);

  const mx = (start[0] + end[0]) / 2 + sideX;
  const my = (start[1] + end[1]) / 2 + railH;
  const mz = (start[2] + end[2]) / 2;

  const postCount = app.balusters ? 8 : 3;

  return (
    <group>
      {/* Top Handrail */}
      <group position={[mx, my, mz]} rotation={[0, yaw, 0]}>
        <mesh rotation={[-pitch, 0, 0]} castShadow>
          <boxGeometry args={[0.045, 0.045, len]} />
          <meshStandardMaterial color={app.color} metalness={app.metalness} roughness={0.35} />
        </mesh>

        {app.isGlass && (
          <mesh position={[0, -railH * 0.42, 0]} rotation={[-pitch, 0, 0]}>
            <boxGeometry args={[0.02, railH * 0.78, len]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.4} roughness={0.1} />
          </mesh>
        )}

        {app.horizontal &&
          [0.25, 0.5].map((off, idx) => (
            <mesh key={idx} position={[0, -off, 0]} rotation={[-pitch, 0, 0]}>
              <boxGeometry args={[0.018, 0.018, len]} />
              <meshStandardMaterial color={app.color} metalness={0.8} roughness={0.3} />
            </mesh>
          ))}
      </group>

      {/* Posts / Balusters */}
      {Array.from({ length: postCount }).map((_, i) => {
        const t = i / (postCount - 1);
        const px = start[0] + dx * t + sideX;
        const py = start[1] + dy * t + railH / 2;
        const pz = start[2] + dz * t;
        return (
          <mesh key={i} position={[px, py, pz]} castShadow>
            <cylinderGeometry args={[app.balusters ? 0.012 : 0.022, app.balusters ? 0.012 : 0.022, railH, 8]} />
            <meshStandardMaterial color={app.postColor} metalness={app.metalness} roughness={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}

function Tread({
  pos,
  rotY = 0,
  w,
  d,
  riseH,
  stepDesign,
  color,
  matProps,
  closedRiser,
}: {
  pos: [number, number, number];
  rotY?: number;
  w: number;
  d: number;
  riseH: number;
  stepDesign: StairStepDesign;
  color: string;
  matProps: ReturnType<typeof getStairMatProps>;
  closedRiser: boolean;
}) {
  const thick =
    stepDesign === 'Thick slab steps'
      ? 0.09
      : stepDesign === 'Thin minimalist steps'
        ? 0.03
        : 0.055;

  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <mesh position={[0, -thick / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, thick, d]} />
        <meshStandardMaterial color={color} {...matProps} />
      </mesh>
      {stepDesign === 'Rounded edges' && (
        <mesh position={[0, -thick / 2, d / 2]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[thick / 2, thick / 2, w, 10]} />
          <meshStandardMaterial color={color} {...matProps} />
        </mesh>
      )}
      {closedRiser && (
        <mesh position={[0, -riseH / 2, -d / 2 + 0.015]} castShadow receiveShadow>
          <boxGeometry args={[w, riseH, 0.03]} />
          <meshStandardMaterial color={color} {...matProps} />
        </mesh>
      )}
    </group>
  );
}

export const StaircaseModel3D = memo(function StaircaseModel3D({
  stair,
  baseY,
  floorHeightM,
}: StaircaseModel3DProps) {
  const material: StairMaterial = stair.material ?? 'Wood';
  const color = stair.color ?? '#92400e';
  const railing: StairRailingStyle = stair.railingStyle ?? 'Wooden railing';
  const stepDesign: StairStepDesign = stair.stepDesign ?? 'Closed riser';
  const variant = stair.variant ?? 'standard';
  const matProps = getStairMatProps(material);

  const closedRiser =
    stepDesign === 'Closed riser' &&
    variant !== 'floating' &&
    variant !== 'cantilever';

  const rad = (-stair.rotationDeg * Math.PI) / 180;
  const w = stair.widthM;
  const l = stair.lengthM;
  const h = floorHeightM;

  // 1. SPIRAL STAIRCASE
  if (stair.type === 'spiral') {
    const steps = 12;
    const radius = Math.max(0.55, Math.min(w, l) / 2);
    const stepH = h / steps;
    const sweep = (Math.PI * 1.75) / steps;
    const app = getRailingAppearance(railing);

    return (
      <group position={[stair.position.x, baseY, stair.position.y]} rotation={[0, rad, 0]}>
        {/* Central Column */}
        <mesh position={[0, h / 2, 0]} castShadow>
          <cylinderGeometry args={[0.09, 0.1, h, 16]} />
          <meshStandardMaterial color="#334155" metalness={0.7} roughness={0.3} />
        </mesh>
        {Array.from({ length: steps }).map((_, i) => {
          const angle = i * sweep;
          const y = stepH * (i + 1);
          const treadD = radius * 0.88;
          const treadW = radius * 0.45;
          const cx = Math.sin(angle) * (radius * 0.52);
          const cz = Math.cos(angle) * (radius * 0.52);
          const ox = Math.sin(angle) * (radius * 0.92);
          const oz = Math.cos(angle) * (radius * 0.92);
          return (
            <group key={i}>
              <Tread
                pos={[cx, y, cz]}
                rotY={angle}
                w={treadW}
                d={treadD}
                riseH={stepH}
                stepDesign={stepDesign}
                color={color}
                matProps={matProps}
                closedRiser={false}
              />
              {railing !== 'No railing' && (
                <mesh position={[ox, y + 0.42, oz]} castShadow>
                  <cylinderGeometry args={[0.015, 0.015, 0.84, 8]} />
                  <meshStandardMaterial color={app.postColor} metalness={app.metalness} roughness={0.35} />
                </mesh>
              )}
            </group>
          );
        })}
      </group>
    );
  }

  // 2. CURVED STAIRCASE
  if (stair.type === 'curved') {
    const steps = 12;
    const stepH = h / steps;
    const sweepTotal = variant === 'semi' ? Math.PI * 0.95 : Math.PI * 0.6;
    const arcRadius = Math.max(1.2, l * 0.7);
    const treadW = Math.min(1.4, w * 0.58);
    const treadD = (arcRadius * sweepTotal) / steps;
    const app = getRailingAppearance(railing);

    return (
      <group position={[stair.position.x, baseY, stair.position.y]} rotation={[0, rad, 0]}>
        {Array.from({ length: steps }).map((_, i) => {
          const angle = -sweepTotal / 2 + (i + 0.5) * (sweepTotal / steps);
          const y = stepH * (i + 1);
          const cx = Math.sin(angle) * (arcRadius * 0.6) - arcRadius * 0.2;
          const cz = Math.cos(angle) * (arcRadius * 0.6) - arcRadius * 0.35;
          const ox = cx + Math.sin(angle) * (treadW * 0.46);
          const oz = cz + Math.cos(angle) * (treadW * 0.46);
          return (
            <group key={i}>
              <Tread
                pos={[cx, y, cz]}
                rotY={angle + Math.PI / 2}
                w={treadW}
                d={treadD * 1.05}
                riseH={stepH}
                stepDesign={stepDesign}
                color={color}
                matProps={matProps}
                closedRiser={closedRiser}
              />
              {railing !== 'No railing' && (
                <mesh position={[ox, y + 0.44, oz]} castShadow>
                  <cylinderGeometry args={[0.018, 0.018, 0.88, 8]} />
                  <meshStandardMaterial color={app.postColor} metalness={app.metalness} roughness={0.35} />
                </mesh>
              )}
            </group>
          );
        })}
      </group>
    );
  }

  // 3. L-SHAPED STAIRCASE
  if (stair.type === 'l_shape') {
    const halfSteps = 5;
    const flightW = Math.min(1.1, w * 0.48);
    const stepH = h / (halfSteps * 2 + 1);
    const run1Len = l - flightW;
    const stepD1 = run1Len / halfSteps;
    const run2Len = w - flightW;
    const stepD2 = run2Len / halfSteps;
    const landY = stepH * (halfSteps + 1);

    return (
      <group position={[stair.position.x, baseY, stair.position.y]} rotation={[0, rad, 0]}>
        {/* Lower flight along +Z */}
        {Array.from({ length: halfSteps }).map((_, i) => (
          <Tread
            key={`l1-${i}`}
            pos={[-w / 2 + flightW / 2, stepH * (i + 1), -l / 2 + stepD1 * (i + 0.5)]}
            w={flightW}
            d={stepD1}
            riseH={stepH}
            stepDesign={stepDesign}
            color={color}
            matProps={matProps}
            closedRiser={closedRiser}
          />
        ))}
        {/* Corner Landing */}
        <mesh position={[-w / 2 + flightW / 2, landY - 0.04, l / 2 - flightW / 2]} castShadow receiveShadow>
          <boxGeometry args={[flightW, 0.08, flightW]} />
          <meshStandardMaterial color={color} {...matProps} />
        </mesh>
        {/* Upper flight turning +X */}
        {Array.from({ length: halfSteps }).map((_, i) => (
          <Tread
            key={`l2-${i}`}
            pos={[-w / 2 + flightW + stepD2 * (i + 0.5), landY + stepH * (i + 1), l / 2 - flightW / 2]}
            rotY={Math.PI / 2}
            w={flightW}
            d={stepD2}
            riseH={stepH}
            stepDesign={stepDesign}
            color={color}
            matProps={matProps}
            closedRiser={closedRiser}
          />
        ))}
        <FlightRailing
          start={[-w / 2 + flightW, 0, -l / 2]}
          end={[-w / 2 + flightW, landY, l / 2 - flightW]}
          sideX={-0.03}
          railing={railing}
        />
      </group>
    );
  }

  // 4. U-SHAPED STAIRCASE
  if (stair.type === 'u_shape') {
    const halfSteps = 5;
    const gap = variant === 'central_open' ? 0.35 : 0.1;
    const flightW = (w - gap) / 2;
    const stepH = h / (halfSteps * 2 + 1);
    const flightLen = l * 0.65;
    const landLen = l - flightLen;
    const stepD = flightLen / halfSteps;
    const landY = stepH * (halfSteps + 1);

    return (
      <group position={[stair.position.x, baseY, stair.position.y]} rotation={[0, rad, 0]}>
        {/* Lower flight */}
        {Array.from({ length: halfSteps }).map((_, i) => (
          <Tread
            key={`u1-${i}`}
            pos={[-w / 2 + flightW / 2, stepH * (i + 1), -l / 2 + stepD * (i + 0.5)]}
            w={flightW}
            d={stepD}
            riseH={stepH}
            stepDesign={stepDesign}
            color={color}
            matProps={matProps}
            closedRiser={closedRiser}
          />
        ))}
        {/* Half Landing */}
        <mesh position={[0, landY - 0.04, l / 2 - landLen / 2]} castShadow receiveShadow>
          <boxGeometry args={[w, 0.08, landLen]} />
          <meshStandardMaterial color={color} {...matProps} />
        </mesh>
        {/* Upper return flight */}
        {Array.from({ length: halfSteps }).map((_, i) => (
          <Tread
            key={`u2-${i}`}
            pos={[w / 2 - flightW / 2, landY + stepH * (i + 1), l / 2 - landLen - stepD * (i + 0.5)]}
            rotY={Math.PI}
            w={flightW}
            d={stepD}
            riseH={stepH}
            stepDesign={stepDesign}
            color={color}
            matProps={matProps}
            closedRiser={closedRiser}
          />
        ))}
        <FlightRailing
          start={[-w / 2 + flightW, 0, -l / 2]}
          end={[-w / 2 + flightW, landY, l / 2 - landLen]}
          sideX={-0.02}
          railing={railing}
        />
      </group>
    );
  }

  // 5. GRAND & BIFURCATED STAIRCASE
  if (stair.type === 'grand' && variant !== 'flared') {
    const lowerSteps = 5;
    const upperSteps = 5;
    const stepH = h / (lowerSteps + upperSteps + 1);
    const landY = stepH * (lowerSteps + 1);
    const centerW = w * 0.44;
    const wingW = w * 0.28;
    const lowerLen = l * 0.48;
    const landD = l * 0.28;
    const stepD1 = lowerLen / lowerSteps;
    const stepD2 = (w * 0.34) / upperSteps;

    return (
      <group position={[stair.position.x, baseY, stair.position.y]} rotation={[0, rad, 0]}>
        {Array.from({ length: lowerSteps }).map((_, i) => (
          <Tread
            key={`g1-${i}`}
            pos={[0, stepH * (i + 1), l / 2 - stepD1 * (i + 0.5)]}
            rotY={Math.PI}
            w={centerW * (1 + (lowerSteps - i) * 0.06)}
            d={stepD1}
            riseH={stepH}
            stepDesign={stepDesign}
            color={color}
            matProps={matProps}
            closedRiser={closedRiser}
          />
        ))}
        <mesh position={[0, landY - 0.05, -l / 2 + landD / 2]} castShadow receiveShadow>
          <boxGeometry args={[centerW * 1.15, 0.1, landD]} />
          <meshStandardMaterial color={color} {...matProps} />
        </mesh>
        {/* Left & Right Split Wings */}
        {[-1, 1].map((dir) =>
          Array.from({ length: upperSteps }).map((_, i) => (
            <Tread
              key={`gw-${dir}-${i}`}
              pos={[
                dir * (centerW * 0.55 + stepD2 * (i + 0.5)),
                landY + stepH * (i + 1),
                -l / 2 + landD / 2,
              ]}
              rotY={dir > 0 ? Math.PI / 2 : -Math.PI / 2}
              w={wingW}
              d={stepD2}
              riseH={stepH}
              stepDesign={stepDesign}
              color={color}
              matProps={matProps}
              closedRiser={closedRiser}
            />
          ))
        )}
      </group>
    );
  }

  // 6. STRAIGHT / FLOATING / EXTERIOR / FLARED GRAND
  const steps = 11;
  const stepH = h / steps;
  const stepD = l / steps;
  const stringerLen = Math.hypot(l, h);
  const stringerPitch = Math.atan2(h, l);

  return (
    <group position={[stair.position.x, baseY, stair.position.y]} rotation={[0, rad, 0]}>
      {Array.from({ length: steps }).map((_, i) => {
        const flare = variant === 'flared' && i < 3 ? 1 + (3 - i) * 0.14 : 1;
        return (
          <Tread
            key={i}
            pos={[0, stepH * (i + 1), -l / 2 + stepD * (i + 0.5)]}
            w={w * flare}
            d={stepD}
            riseH={stepH}
            stepDesign={stepDesign}
            color={color}
            matProps={matProps}
            closedRiser={closedRiser}
          />
        );
      })}

      {/* Mono-stringer central spine */}
      {variant === 'mono' && (
        <mesh position={[0, h / 2 - 0.08, 0]} rotation={[-stringerPitch, 0, 0]} castShadow>
          <boxGeometry args={[0.14, 0.16, stringerLen]} />
          <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
        </mesh>
      )}

      {/* Twin / Industrial Side Stringers */}
      {(variant === 'twin' || variant === 'industrial' || variant === 'zigzag') &&
        [-w / 2 + 0.03, w / 2 - 0.03].map((sx, idx) => (
          <mesh key={idx} position={[sx, h / 2 - 0.04, 0]} rotation={[-stringerPitch, 0, 0]} castShadow>
            <boxGeometry args={[0.05, 0.18, stringerLen]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
          </mesh>
        ))}

      {/* Garden / Stone Planters on Exterior */}
      {(variant === 'garden' || variant === 'stone') && (
        <>
          <mesh position={[-w / 2 - 0.15, 0.2, 0]} castShadow>
            <boxGeometry args={[0.25, 0.4, l * 0.85]} />
            <meshStandardMaterial color="#78716c" roughness={0.95} />
          </mesh>
          <mesh position={[w / 2 + 0.15, 0.2, 0]} castShadow>
            <boxGeometry args={[0.25, 0.4, l * 0.85]} />
            <meshStandardMaterial color="#78716c" roughness={0.95} />
          </mesh>
        </>
      )}

      {/* Railings on left & right */}
      <FlightRailing start={[0, 0, -l / 2]} end={[0, h, l / 2]} sideX={-w / 2 + 0.04} railing={railing} />
      <FlightRailing start={[0, 0, -l / 2]} end={[0, h, l / 2]} sideX={w / 2 - 0.04} railing={railing} />
    </group>
  );
});
