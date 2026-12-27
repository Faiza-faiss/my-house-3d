import { memo } from 'react';
import type { Opening } from '../../types/house';

interface DoorOrGate3DProps {
  op: Opening;
  wallThicknessM: number;
  positionX: number;
}

export const DoorOrGate3D = memo(function DoorOrGate3D({
  op,
  wallThicknessM,
  positionX,
}: DoorOrGate3DProps) {
  const cfg = op.doorConfig;
  const w = op.widthM;
  const h = op.heightM;
  const frameT = cfg?.frameThicknessM ?? 0.06;
  const leafT = cfg?.thicknessM ?? 0.04;
  const clearance = Math.max(0, cfg?.groundClearanceM ?? 0.01);
  const color = cfg?.color ?? '#92400e';
  const mat = cfg?.material ?? 'wood';
  const finish = cfg?.finish ?? 'matte';
  const panelCount = cfg?.panelCount ?? 1;
  const style = cfg?.style ?? 'standard';
  const openPct = Math.max(0, Math.min(100, cfg?.openPercent ?? 55)) / 100;
  const swingDir = op.swing === 'right' ? -1 : 1;

  const isMetal = mat === 'steel' || mat === 'iron' || mat === 'aluminium';
  const roughness = finish === 'glossy' ? 0.18 : finish === 'metallic' ? 0.28 : 0.65;
  const metalness = isMetal ? 0.78 : 0.08;

  const innerW = Math.max(0.2, w - frameT * 2);
  const leafH = Math.max(0.3, h - frameT - clearance);
  const leafCenterY = clearance + leafH / 2;

  const renderPanelContent = (pw: number, ph: number) => {
    const bars = Math.max(2, cfg?.barCount ?? 8);
    if (style === 'horizontal_slat') {
      return (
        <group>
          {/* Outer perimeter stiles */}
          <mesh position={[-pw / 2 + 0.025, 0, 0]} castShadow>
            <boxGeometry args={[0.05, ph, leafT]} />
            <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
          </mesh>
          <mesh position={[pw / 2 - 0.025, 0, 0]} castShadow>
            <boxGeometry args={[0.05, ph, leafT]} />
            <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
          </mesh>
          {Array.from({ length: bars }).map((_, idx) => {
            const y = -ph / 2 + ((idx + 0.5) * ph) / bars;
            return (
              <mesh key={idx} position={[0, y, 0]} castShadow>
                <boxGeometry args={[pw - 0.04, (ph / bars) * 0.62, leafT * 0.75]} />
                <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
              </mesh>
            );
          })}
        </group>
      );
    }

    if (style === 'vertical_bar' || style === 'decorative_iron') {
      return (
        <group>
          {/* Top and bottom rails */}
          <mesh position={[0, ph / 2 - 0.03, 0]} castShadow>
            <boxGeometry args={[pw, 0.06, leafT]} />
            <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
          </mesh>
          <mesh position={[0, -ph / 2 + 0.03, 0]} castShadow>
            <boxGeometry args={[pw, 0.06, leafT]} />
            <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
          </mesh>
          {Array.from({ length: bars }).map((_, idx) => {
            const x = -pw / 2 + ((idx + 0.5) * pw) / bars;
            return (
              <mesh key={idx} position={[x, 0, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.012, ph - 0.04, 8]} />
                <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
              </mesh>
            );
          })}
          {style === 'decorative_iron' && (
            <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
              <torusGeometry args={[Math.min(pw, ph) * 0.18, 0.016, 8, 18]} />
              <meshStandardMaterial color="#d97706" metalness={0.85} roughness={0.25} />
            </mesh>
          )}
        </group>
      );
    }

    return (
      <group>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[pw, ph, leafT]} />
          <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
        </mesh>
        {cfg?.hasGlassPanel && (
          <mesh position={[0, ph * 0.14, 0]}>
            <boxGeometry args={[pw * 0.52, ph * 0.42, leafT + 0.01]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.48} roughness={0.08} />
          </mesh>
        )}
        {/* Handle / Smart Lock */}
        <mesh position={[pw * 0.36, -ph * 0.04, leafT / 2 + 0.015]}>
          <boxGeometry
            args={[
              cfg?.handleStyle === 'pull_bar' ? 0.03 : 0.08,
              cfg?.handleStyle === 'pull_bar' ? 0.38 : 0.03,
              0.03,
            ]}
          />
          <meshStandardMaterial
            color={cfg?.handleStyle === 'smart_lock' ? '#0f172a' : '#e2e8f0'}
            metalness={0.9}
            roughness={0.2}
          />
        </mesh>
      </group>
    );
  };

  const renderLeaves = () => {
    if (style === 'sliding') {
      const slideW = panelCount === 2 ? innerW * 0.52 : innerW;
      const slideOffset = openPct * (slideW * 0.78) * swingDir;
      return (
        <group>
          {/* Top sliding rail */}
          <mesh position={[0, h - frameT * 0.4, leafT]} castShadow>
            <boxGeometry args={[w * 1.35, 0.045, 0.04]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.25} />
          </mesh>
          <group position={[slideOffset, leafCenterY, leafT * 0.6]}>
            {renderPanelContent(slideW, leafH)}
          </group>
          {panelCount === 2 && (
            <group position={[-slideOffset, leafCenterY, -leafT * 0.6]}>
              {renderPanelContent(slideW, leafH)}
            </group>
          )}
        </group>
      );
    }

    if (panelCount === 2) {
      const leafW = innerW / 2 - 0.01;
      const rotAngle = openPct * (Math.PI / 2.2);
      return (
        <group>
          {/* Left leaf pivoted at left jamb */}
          <group position={[-innerW / 2, leafCenterY, 0]} rotation={[0, rotAngle * swingDir, 0]}>
            <group position={[leafW / 2, 0, 0]}>{renderPanelContent(leafW, leafH)}</group>
          </group>
          {/* Right leaf pivoted at right jamb */}
          <group position={[innerW / 2, leafCenterY, 0]} rotation={[0, -rotAngle * swingDir, 0]}>
            <group position={[-leafW / 2, 0, 0]}>{renderPanelContent(leafW, leafH)}</group>
          </group>
        </group>
      );
    }

    // Single leaf pivoted at left or right jamb
    const pivotX = swingDir > 0 ? -innerW / 2 : innerW / 2;
    const leafOffset = swingDir > 0 ? innerW / 2 : -innerW / 2;
    const rotAngle = openPct * (Math.PI / 2.2) * swingDir;
    return (
      <group position={[pivotX, leafCenterY, 0]} rotation={[0, rotAngle, 0]}>
        <group position={[leafOffset, 0, 0]}>{renderPanelContent(innerW, leafH)}</group>
      </group>
    );
  };

  const frameColor = cfg?.category === 'outer_gate' ? '#334155' : '#78350f';

  return (
    <group position={[positionX, 0, 0]}>
      {/* Left & Right Frame Posts anchored at y = 0 */}
      <mesh position={[-w / 2 + frameT / 2, h / 2, 0]} castShadow>
        <boxGeometry args={[frameT, h, wallThicknessM + 0.03]} />
        <meshStandardMaterial color={frameColor} roughness={0.6} metalness={isMetal ? 0.5 : 0.1} />
      </mesh>
      <mesh position={[w / 2 - frameT / 2, h / 2, 0]} castShadow>
        <boxGeometry args={[frameT, h, wallThicknessM + 0.03]} />
        <meshStandardMaterial color={frameColor} roughness={0.6} metalness={isMetal ? 0.5 : 0.1} />
      </mesh>
      {/* Top Lintel (omitted for open-top outer gates unless framed) */}
      {cfg?.category !== 'outer_gate' && (
        <mesh position={[0, h - frameT / 2, 0]} castShadow>
          <boxGeometry args={[w, frameT, wallThicknessM + 0.03]} />
          <meshStandardMaterial color={frameColor} roughness={0.6} />
        </mesh>
      )}
      {renderLeaves()}
    </group>
  );
});
