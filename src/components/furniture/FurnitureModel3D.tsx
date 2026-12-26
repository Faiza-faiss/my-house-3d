import { memo } from 'react';
import type { FurnitureItem } from '../../types/house';
import { getFinishMaterialProps } from '../../utils/proceduralTextures';

interface FurnitureModel3DProps {
  item: FurnitureItem;
  baseY: number;
  selected?: boolean;
  hasWarning?: boolean;
  onSelect?: (id: string) => void;
  onStartDrag?: (id: string, hitPoint: { x: number; z: number }, baseY: number) => void;
  onStartRotate?: (id: string, baseY: number) => void;
  onContextMenu?: (id: string, clientX: number, clientY: number) => void;
}

function inferArchetype(item: FurnitureItem): string {
  if (item.archetype) return item.archetype;
  const cid = item.catalogId;
  if (cid.includes('bed')) return 'bed';
  if (cid.includes('sofa')) return 'sofa';
  if (cid.includes('desk')) return 'desk';
  if (cid.includes('dining')) return 'dining_set';
  if (cid.includes('wardrobe')) return 'wardrobe';
  return 'table';
}

export const FurnitureModel3D = memo(function FurnitureModel3D({
  item,
  baseY,
  selected = false,
  hasWarning = false,
  onSelect,
  onStartDrag,
  onStartRotate,
  onContextMenu,
}: FurnitureModel3DProps) {
  if (item.hidden) return null;

  const { width: w, depth: d, height: h } = item.sizeM;
  const rad = (-item.rotationDeg * Math.PI) / 180;
  const px = item.position.x;
  const pz = item.position.z;
  const py = baseY + 0.12 + (item.elevationM ?? 0);

  const arch = inferArchetype(item);
  const matProps = getFinishMaterialProps(item.finish, item.roughness);
  const mainColor = item.color || '#64748b';
  const secColor = item.secondaryColor || '#d6d3d1';

  const handleClick = (e: { stopPropagation: () => void }) => {
    if (onSelect) {
      e.stopPropagation();
      onSelect(item.id);
    }
  };

  const handlePointerDown = (e: {
    stopPropagation: () => void;
    point: { x: number; z: number };
  }) => {
    if (onStartDrag && !item.locked) {
      e.stopPropagation();
      onStartDrag(item.id, { x: e.point.x, z: e.point.z }, baseY);
    }
  };

  const renderLegs = (lx: number, lz: number, legH: number, r = 0.028) => (
    <>
      {[
        [-lx, -lz],
        [lx, -lz],
        [-lx, lz],
        [lx, lz],
      ].map(([x, z], i) => (
        <mesh key={i} position={[x, legH / 2, z]} castShadow>
          <cylinderGeometry args={[r, r * 0.85, legH, 8]} />
          <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
    </>
  );

  const renderBody = () => {
    switch (arch) {
      case 'sofa':
      case 'armchair': {
        const legH = 0.1;
        const baseH = h * 0.34;
        const armW = Math.min(0.16, w * 0.12);
        const backD = Math.min(0.18, d * 0.22);
        return (
          <group>
            {renderLegs(w / 2 - 0.08, d / 2 - 0.08, legH, 0.025)}
            {/* Seat frame */}
            <mesh position={[0, legH + baseH / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, baseH, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {/* Seat cushion */}
            <mesh position={[0, legH + baseH + 0.05, 0.04]} castShadow receiveShadow>
              <boxGeometry args={[w - armW * 2 - 0.02, 0.1, d - backD - 0.04]} />
              <meshStandardMaterial color={secColor} roughness={0.9} />
            </mesh>
            {/* Backrest */}
            <mesh position={[0, legH + h * 0.52, -d / 2 + backD / 2]} castShadow>
              <boxGeometry args={[w, h * 0.65, backD]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {/* Armrests */}
            <mesh position={[-w / 2 + armW / 2, legH + h * 0.38, 0]} castShadow>
              <boxGeometry args={[armW, h * 0.45, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            <mesh position={[w / 2 - armW / 2, legH + h * 0.38, 0]} castShadow>
              <boxGeometry args={[armW, h * 0.45, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
          </group>
        );
      }

      case 'sofa_l':
      case 'sofa_u': {
        const legH = 0.08;
        const seatH = h * 0.42;
        const armD = Math.min(0.88, d * 0.48);
        return (
          <group>
            {/* Main horizontal run */}
            <mesh position={[0, legH + seatH / 2, -d / 2 + armD / 2]} castShadow receiveShadow>
              <boxGeometry args={[w, seatH, armD]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            <mesh position={[0, legH + h * 0.58, -d / 2 + 0.1]} castShadow>
              <boxGeometry args={[w, h * 0.62, 0.18]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {/* Chaise / L extension */}
            <mesh position={[-w / 2 + armD * 0.5, legH + seatH / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[armD, seatH, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {arch === 'sofa_u' && (
              <mesh position={[w / 2 - armD * 0.5, legH + seatH / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[armD, seatH, d]} />
                <meshStandardMaterial color={mainColor} {...matProps} />
              </mesh>
            )}
          </group>
        );
      }

      case 'ottoman':
      case 'pouffe': {
        if (arch === 'pouffe') {
          return (
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[w / 2, w / 2 * 0.92, h, 20]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
          );
        }
        return (
          <group>
            {renderLegs(w / 2 - 0.06, d / 2 - 0.06, 0.08, 0.022)}
            <mesh position={[0, 0.08 + (h - 0.08) / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h - 0.08, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
          </group>
        );
      }

      case 'bed':
      case 'bed_canopy':
      case 'bed_bunk': {
        const frameH = 0.24;
        const mattH = 0.22;
        const headH = Math.min(h, 1.05);
        return (
          <group>
            {/* Frame */}
            <mesh position={[0, frameH / 2 + 0.06, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, frameH, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {/* Mattress */}
            <mesh position={[0, 0.06 + frameH + mattH / 2, 0.03]} castShadow receiveShadow>
              <boxGeometry args={[w - 0.08, mattH, d - 0.12]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.9} />
            </mesh>
            {/* Duvet */}
            <mesh position={[0, 0.06 + frameH + mattH + 0.015, d * 0.14]} castShadow>
              <boxGeometry args={[w - 0.06, 0.04, d * 0.62]} />
              <meshStandardMaterial color={secColor} roughness={0.88} />
            </mesh>
            {/* Pillows */}
            <mesh position={[-w * 0.22, 0.06 + frameH + mattH + 0.05, -d / 2 + 0.3]} castShadow>
              <boxGeometry args={[w * 0.34, 0.1, 0.32]} />
              <meshStandardMaterial color="#ffffff" roughness={0.9} />
            </mesh>
            {w > 1.2 && (
              <mesh position={[w * 0.22, 0.06 + frameH + mattH + 0.05, -d / 2 + 0.3]} castShadow>
                <boxGeometry args={[w * 0.34, 0.1, 0.32]} />
                <meshStandardMaterial color="#ffffff" roughness={0.9} />
              </mesh>
            )}
            {/* Headboard */}
            <mesh position={[0, headH / 2, -d / 2 + 0.05]} castShadow>
              <boxGeometry args={[w, headH, 0.09]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {arch === 'bed_canopy' && renderLegs(w / 2 - 0.05, d / 2 - 0.05, h, 0.035)}
            {arch === 'bed_bunk' && (
              <>
                {renderLegs(w / 2 - 0.05, d / 2 - 0.05, h, 0.035)}
                <mesh position={[0, h * 0.68, 0]} castShadow>
                  <boxGeometry args={[w - 0.04, 0.18, d - 0.06]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.9} />
                </mesh>
              </>
            )}
          </group>
        );
      }

      case 'wardrobe':
      case 'wardrobe_sliding': {
        return (
          <group>
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {/* Center seam + handles */}
            <mesh position={[0, h / 2, d / 2 + 0.005]}>
              <boxGeometry args={[0.015, h - 0.08, 0.01]} />
              <meshStandardMaterial color="#1e293b" />
            </mesh>
            <mesh position={[-0.08, h * 0.5, d / 2 + 0.02]}>
              <boxGeometry args={[0.025, 0.28, 0.025]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
            </mesh>
            <mesh position={[0.08, h * 0.5, d / 2 + 0.02]}>
              <boxGeometry args={[0.025, 0.28, 0.025]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        );
      }

      case 'dining_set':
      case 'dining_round': {
        const topThick = 0.05;
        return (
          <group>
            {arch === 'dining_round' ? (
              <>
                <mesh position={[0, h - topThick / 2, 0]} castShadow receiveShadow>
                  <cylinderGeometry args={[w / 2, w / 2, topThick, 28]} />
                  <meshStandardMaterial color={mainColor} {...matProps} />
                </mesh>
                <mesh position={[0, (h - topThick) / 2, 0]} castShadow>
                  <cylinderGeometry args={[0.09, 0.24, h - topThick, 16]} />
                  <meshStandardMaterial color={mainColor} {...matProps} />
                </mesh>
              </>
            ) : (
              <>
                {renderLegs(w / 2 - 0.08, d / 2 - 0.08, h - topThick, 0.032)}
                <mesh position={[0, h - topThick / 2, 0]} castShadow receiveShadow>
                  <boxGeometry args={[w, topThick, d]} />
                  <meshStandardMaterial color={mainColor} {...matProps} />
                </mesh>
              </>
            )}
            {/* Tucked chairs on two sides */}
            {[-w * 0.26, w * 0.26].map((cx, i) => (
              <group key={`ch-${i}`}>
                <mesh position={[cx, 0.44, -d / 2 - 0.16]} castShadow>
                  <boxGeometry args={[0.42, 0.05, 0.42]} />
                  <meshStandardMaterial color={secColor} roughness={0.8} />
                </mesh>
                <mesh position={[cx, 0.68, -d / 2 - 0.35]} castShadow>
                  <boxGeometry args={[0.42, 0.45, 0.05]} />
                  <meshStandardMaterial color={mainColor} {...matProps} />
                </mesh>
                <mesh position={[cx, 0.44, d / 2 + 0.16]} castShadow>
                  <boxGeometry args={[0.42, 0.05, 0.42]} />
                  <meshStandardMaterial color={secColor} roughness={0.8} />
                </mesh>
                <mesh position={[cx, 0.68, d / 2 + 0.35]} castShadow>
                  <boxGeometry args={[0.42, 0.45, 0.05]} />
                  <meshStandardMaterial color={mainColor} {...matProps} />
                </mesh>
              </group>
            ))}
          </group>
        );
      }

      case 'table':
      case 'console':
      case 'desk':
      case 'desk_l': {
        const topThick = 0.045;
        return (
          <group>
            {renderLegs(w / 2 - 0.06, d / 2 - 0.06, h - topThick, 0.028)}
            <mesh position={[0, h - topThick / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, topThick, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
          </group>
        );
      }

      case 'chair':
      case 'office_chair':
      case 'stool':
      case 'bench': {
        const seatY = arch === 'stool' ? h * 0.88 : Math.min(0.46, h * 0.52);
        return (
          <group>
            {arch === 'office_chair' ? (
              <mesh position={[0, seatY / 2, 0]} castShadow>
                <cylinderGeometry args={[0.04, 0.25, seatY, 10]} />
                <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.3} />
              </mesh>
            ) : (
              renderLegs(w / 2 - 0.05, d / 2 - 0.05, seatY, 0.022)
            )}
            <mesh position={[0, seatY, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, 0.06, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {arch !== 'stool' && arch !== 'bench' && (
              <mesh position={[0, seatY + (h - seatY) / 2, -d / 2 + 0.03]} castShadow>
                <boxGeometry args={[w * 0.92, h - seatY, 0.05]} />
                <meshStandardMaterial color={mainColor} {...matProps} />
              </mesh>
            )}
          </group>
        );
      }

      case 'tv_unit': {
        return (
          <group>
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {/* TV screen sitting on top */}
            <mesh position={[0, h + 0.42, 0]} castShadow>
              <boxGeometry args={[w * 0.72, 0.72, 0.04]} />
              <meshStandardMaterial color="#0f172a" roughness={0.15} metalness={0.3} />
            </mesh>
          </group>
        );
      }

      case 'kitchen_base':
      case 'kitchen_sink':
      case 'island':
      case 'vanity': {
        const counterH = 0.05;
        return (
          <group>
            <mesh position={[0, (h - counterH) / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h - counterH, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            <mesh position={[0, h - counterH / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w + 0.02, counterH, d + 0.02]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.2} metalness={0.1} />
            </mesh>
            {(arch === 'kitchen_sink' || arch === 'vanity') && (
              <>
                <mesh position={[0, h + 0.005, 0]}>
                  <boxGeometry args={[w * 0.5, 0.02, d * 0.55]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.2} />
                </mesh>
                <mesh position={[0, h + 0.14, -d * 0.25]}>
                  <cylinderGeometry args={[0.02, 0.02, 0.26, 8]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.15} />
                </mesh>
              </>
            )}
          </group>
        );
      }

      case 'shelf': {
        const levels = Math.max(2, Math.round(h / 0.4));
        return (
          <group>
            <mesh position={[-w / 2 + 0.02, h / 2, 0]} castShadow>
              <boxGeometry args={[0.04, h, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            <mesh position={[w / 2 - 0.02, h / 2, 0]} castShadow>
              <boxGeometry args={[0.04, h, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {Array.from({ length: levels }).map((_, i) => (
              <mesh key={i} position={[0, (i / (levels - 1)) * (h - 0.04) + 0.02, 0]} castShadow>
                <boxGeometry args={[w - 0.04, 0.03, d]} />
                <meshStandardMaterial color={mainColor} {...matProps} />
              </mesh>
            ))}
          </group>
        );
      }

      case 'pooja_mandir': {
        return (
          <group>
            <mesh position={[0, h * 0.22, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h * 0.44, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            <mesh position={[-w / 2 + 0.05, h * 0.62, d / 2 - 0.05]} castShadow>
              <cylinderGeometry args={[0.03, 0.03, h * 0.4, 10]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            <mesh position={[w / 2 - 0.05, h * 0.62, d / 2 - 0.05]} castShadow>
              <cylinderGeometry args={[0.03, 0.03, h * 0.4, 10]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            <mesh position={[0, h * 0.88, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[Math.max(w, d) * 0.58, h * 0.28, 4]} />
              <meshStandardMaterial color="#b45309" roughness={0.5} />
            </mesh>
          </group>
        );
      }

      case 'plant': {
        return (
          <group>
            <mesh position={[0, h * 0.16, 0]} castShadow>
              <cylinderGeometry args={[w * 0.36, w * 0.26, h * 0.32, 14]} />
              <meshStandardMaterial color="#b45309" roughness={0.85} />
            </mesh>
            <mesh position={[0, h * 0.62, 0]} castShadow>
              <dodecahedronGeometry args={[Math.min(w, d) * 0.45, 1]} />
              <meshStandardMaterial color="#16a34a" roughness={0.85} />
            </mesh>
          </group>
        );
      }

      case 'pool_table':
      case 'foosball': {
        return (
          <group>
            {renderLegs(w / 2 - 0.12, d / 2 - 0.12, h - 0.2, 0.045)}
            <mesh position={[0, h - 0.1, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, 0.2, d]} />
              <meshStandardMaterial color="#78350f" roughness={0.6} />
            </mesh>
            <mesh position={[0, h + 0.005, 0]} receiveShadow>
              <boxGeometry args={[w - 0.18, 0.02, d - 0.18]} />
              <meshStandardMaterial color={mainColor} roughness={0.95} />
            </mesh>
          </group>
        );
      }

      case 'toilet_western':
      case 'toilet_wall': {
        const isWall = arch === 'toilet_wall';
        const seatH = isWall ? h * 0.72 : h * 0.52;
        return (
          <group>
            {/* Pedestal base (floor-mounted) or wall-mount plate */}
            {!isWall ? (
              <mesh position={[0, seatH * 0.45, 0.04]} castShadow receiveShadow>
                <cylinderGeometry args={[w * 0.34, w * 0.28, seatH * 0.9, 16]} />
                <meshStandardMaterial color={mainColor} roughness={0.15} metalness={0.05} />
              </mesh>
            ) : (
              <mesh position={[0, h * 0.55, -d / 2 + 0.03]} castShadow>
                <boxGeometry args={[w * 0.92, h * 0.85, 0.06]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.3} metalness={0.4} />
              </mesh>
            )}
            {/* Porcelain bowl */}
            <mesh position={[0, seatH * 0.82, 0.08]} castShadow receiveShadow>
              <cylinderGeometry args={[w * 0.44, w * 0.32, seatH * 0.42, 18]} />
              <meshStandardMaterial color={mainColor} roughness={0.12} metalness={0.05} />
            </mesh>
            {/* Seat lid */}
            <mesh position={[0, seatH + 0.025, 0.08]} castShadow>
              <cylinderGeometry args={[w * 0.42, w * 0.42, 0.03, 18]} />
              <meshStandardMaterial color={mainColor} roughness={0.2} />
            </mesh>
            {/* Cistern tank (Western floor toilet) */}
            {!isWall && (
              <group>
                <mesh position={[0, h * 0.68, -d * 0.28]} castShadow receiveShadow>
                  <boxGeometry args={[w * 0.9, h * 0.58, d * 0.34]} />
                  <meshStandardMaterial color={mainColor} roughness={0.15} />
                </mesh>
                <mesh position={[0, h * 0.98, -d * 0.28]}>
                  <cylinderGeometry args={[0.022, 0.022, 0.02, 12]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.15} />
                </mesh>
              </group>
            )}
          </group>
        );
      }

      case 'toilet_indian': {
        return (
          <group>
            {/* Ceramic squatting pan base */}
            <mesh position={[0, h * 0.45, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h * 0.9, d]} />
              <meshStandardMaterial color={mainColor} roughness={0.18} />
            </mesh>
            {/* Inner recessed pan */}
            <mesh position={[0, h * 0.92, 0.02]}>
              <boxGeometry args={[w * 0.42, 0.03, d * 0.68]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.25} />
            </mesh>
            {/* Textured footrest pads */}
            <mesh position={[-w * 0.32, h * 0.95, 0.05]}>
              <boxGeometry args={[w * 0.2, 0.02, d * 0.46]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
            </mesh>
            <mesh position={[w * 0.32, h * 0.95, 0.05]}>
              <boxGeometry args={[w * 0.2, 0.02, d * 0.46]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.6} />
            </mesh>
          </group>
        );
      }

      case 'wash_basin':
      case 'pedestal_sink':
      case 'countertop_basin':
      case 'wall_basin': {
        const isPedestal = arch === 'pedestal_sink';
        const isCountertop = arch === 'countertop_basin';
        const isWallBasin = arch === 'wall_basin';
        const basinY = isCountertop || isWallBasin ? h * 0.5 : h - 0.12;
        return (
          <group>
            {/* Pedestal or legs */}
            {isPedestal && (
              <mesh position={[0, (h - 0.18) / 2, -d * 0.06]} castShadow receiveShadow>
                <cylinderGeometry args={[w * 0.18, w * 0.24, h - 0.18, 14]} />
                <meshStandardMaterial color={mainColor} roughness={0.15} />
              </mesh>
            )}
            {arch === 'wash_basin' && (
              <mesh position={[0, (h - 0.18) / 2, -d * 0.1]} castShadow receiveShadow>
                <boxGeometry args={[w * 0.7, h - 0.18, d * 0.65]} />
                <meshStandardMaterial color={secColor} roughness={0.4} />
              </mesh>
            )}
            {/* Ceramic basin bowl */}
            <mesh position={[0, basinY, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, isCountertop ? h : 0.18, d]} />
              <meshStandardMaterial color={mainColor} roughness={0.12} metalness={0.05} />
            </mesh>
            {/* Inner basin drain well */}
            <mesh position={[0, basinY + (isCountertop ? h * 0.5 : 0.095), 0.02]}>
              <cylinderGeometry args={[w * 0.3, w * 0.24, 0.02, 16]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.2} metalness={0.3} />
            </mesh>
            {/* Chrome Faucet */}
            <mesh position={[0, basinY + (isCountertop ? h * 0.5 : 0.09) + 0.09, -d * 0.32]} castShadow>
              <cylinderGeometry args={[0.016, 0.02, 0.18, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.12} />
            </mesh>
            <mesh position={[0, basinY + (isCountertop ? h * 0.5 : 0.09) + 0.17, -d * 0.24]} castShadow>
              <boxGeometry args={[0.024, 0.024, 0.14]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.12} />
            </mesh>
          </group>
        );
      }

      case 'urinal': {
        return (
          <group>
            <mesh position={[0, h * 0.5, -d * 0.38]} castShadow>
              <boxGeometry args={[w * 0.9, h, d * 0.24]} />
              <meshStandardMaterial color={mainColor} roughness={0.15} />
            </mesh>
            <mesh position={[0, h * 0.36, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[w * 0.42, w * 0.24, h * 0.6, 14]} />
              <meshStandardMaterial color={mainColor} roughness={0.15} />
            </mesh>
            <mesh position={[0, h * 0.88, -d * 0.2]}>
              <cylinderGeometry args={[0.025, 0.025, 0.08, 10]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.15} />
            </mesh>
          </group>
        );
      }

      case 'mirror':
      case 'medicine_cabinet': {
        const shape = String(item.customProps?.mirrorShape ?? 'rectangular');
        const isMed = arch === 'medicine_cabinet';
        return (
          <group>
            {isMed && (
              <mesh position={[0, h / 2, -0.02]} castShadow receiveShadow>
                <boxGeometry args={[w, h, Math.max(0.08, d - 0.02)]} />
                <meshStandardMaterial color={secColor} {...matProps} />
              </mesh>
            )}
            {shape === 'round' || shape === 'oval' ? (
              <mesh
                position={[0, h / 2, isMed ? d / 2 : 0]}
                scale={[1, shape === 'oval' ? h / w : 1, 1]}
                rotation={[Math.PI / 2, 0, 0]}
                castShadow
              >
                <cylinderGeometry args={[w / 2, w / 2, 0.025, 24]} />
                <meshStandardMaterial color="#bae6fd" metalness={0.92} roughness={0.06} />
              </mesh>
            ) : (
              <mesh position={[0, h / 2, isMed ? d / 2 : 0]} castShadow>
                <boxGeometry args={[w, h, 0.025]} />
                <meshStandardMaterial color="#bae6fd" metalness={0.92} roughness={0.06} />
              </mesh>
            )}
            {/* Outer frame */}
            <mesh position={[0, h / 2, isMed ? d / 2 - 0.01 : -0.01]}>
              <boxGeometry args={[w + 0.03, h + 0.03, 0.015]} />
              <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
            </mesh>
          </group>
        );
      }

      case 'shower_standard':
      case 'shower_rain':
      case 'shower_wall':
      case 'shower_handheld':
      case 'shower_panel': {
        const isRain = arch === 'shower_rain';
        const isPanel = arch === 'shower_panel';
        return (
          <group>
            {/* Vertical riser or panel */}
            <mesh position={[0, h * 0.5, -d * 0.35]} castShadow>
              <boxGeometry args={[isPanel ? w * 0.75 : 0.035, h, isPanel ? 0.07 : 0.035]} />
              <meshStandardMaterial
                color={isPanel ? mainColor : '#cbd5e1'}
                metalness={0.85}
                roughness={0.2}
              />
            </mesh>
            {/* Overhead arm & showerhead */}
            <mesh position={[0, h - 0.04, -d * 0.12]} castShadow>
              <boxGeometry args={[0.03, 0.03, d * 0.5]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.18} />
            </mesh>
            <mesh position={[0, h - 0.07, d * 0.1]} castShadow>
              {isRain ? (
                <boxGeometry args={[0.28, 0.025, 0.28]} />
              ) : (
                <cylinderGeometry args={[0.07, 0.09, 0.04, 14]} />
              )}
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
            </mesh>
            {/* Mixer valve */}
            <mesh position={[0, h * 0.48, -d * 0.28]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.045, 0.045, 0.06, 12]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
            </mesh>
          </group>
        );
      }

      case 'shower_enclosure':
      case 'shower_cubicle':
      case 'shower_walkin':
      case 'shower_tray': {
        const glassOpacity = Number(item.customProps?.glassOpacity ?? 0.32);
        const encStyle = String(item.customProps?.enclosureStyle ?? 'frameless');
        const trayH = 0.08;
        const isTrayOnly = arch === 'shower_tray';
        const frameCol = encStyle === 'framed' ? '#1e293b' : '#cbd5e1';
        return (
          <group>
            {/* Shower Tray */}
            <mesh position={[0, trayH / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, trayH, d]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.22} />
            </mesh>
            {/* Drain */}
            <mesh position={[0, trayH + 0.004, 0]}>
              <cylinderGeometry args={[0.055, 0.055, 0.008, 12]} />
              <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.25} />
            </mesh>
            {!isTrayOnly && (
              <group>
                {/* Glass panels (left, back, partial/full front) */}
                <mesh position={[-w / 2 + 0.01, h / 2, 0]}>
                  <boxGeometry args={[0.02, h - trayH, d]} />
                  <meshStandardMaterial
                    color={mainColor}
                    transparent
                    opacity={glassOpacity}
                    roughness={0.08}
                    metalness={0.15}
                  />
                </mesh>
                {arch !== 'shower_walkin' && (
                  <mesh position={[w / 2 - 0.01, h / 2, 0]}>
                    <boxGeometry args={[0.02, h - trayH, d]} />
                    <meshStandardMaterial
                      color={mainColor}
                      transparent
                      opacity={glassOpacity}
                      roughness={0.08}
                      metalness={0.15}
                    />
                  </mesh>
                )}
                <mesh position={[0, h / 2, -d / 2 + 0.01]}>
                  <boxGeometry args={[w, h - trayH, 0.02]} />
                  <meshStandardMaterial
                    color={mainColor}
                    transparent
                    opacity={glassOpacity}
                    roughness={0.08}
                    metalness={0.15}
                  />
                </mesh>
                {/* Top frame bar if framed/sliding */}
                {encStyle !== 'frameless' && (
                  <mesh position={[0, h - 0.015, d / 2 - 0.01]}>
                    <boxGeometry args={[w, 0.03, 0.03]} />
                    <meshStandardMaterial color={frameCol} metalness={0.8} roughness={0.25} />
                  </mesh>
                )}
                {/* Internal rain showerhead */}
                <mesh position={[0, h - 0.14, -d / 2 + 0.18]}>
                  <boxGeometry args={[0.24, 0.02, 0.24]} />
                  <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
                </mesh>
              </group>
            )}
          </group>
        );
      }

      case 'bathtub':
      case 'jacuzzi': {
        const isJacuzzi = arch === 'jacuzzi';
        return (
          <group>
            {/* Outer acrylic/stone tub */}
            <mesh position={[0, h * 0.45, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h * 0.9, d]} />
              <meshStandardMaterial color={mainColor} roughness={0.15} metalness={0.05} />
            </mesh>
            {/* Inner water surface */}
            <mesh position={[0, h * 0.88, 0]}>
              <boxGeometry args={[w - 0.16, 0.03, d - 0.16]} />
              <meshStandardMaterial color="#7dd3fc" transparent opacity={0.65} roughness={0.1} />
            </mesh>
            {/* Rim */}
            <mesh position={[0, h * 0.92, -d / 2 + 0.05]} castShadow>
              <boxGeometry args={[w, 0.05, 0.1]} />
              <meshStandardMaterial color={mainColor} roughness={0.15} />
            </mesh>
            {/* Chrome Filler Faucet */}
            <mesh position={[0, h + 0.08, -d / 2 + 0.06]} castShadow>
              <cylinderGeometry args={[0.02, 0.024, 0.16, 10]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.12} />
            </mesh>
            {isJacuzzi && (
              <>
                <mesh position={[-w * 0.35, h * 0.96, 0]}>
                  <boxGeometry args={[0.14, 0.06, 0.28]} />
                  <meshStandardMaterial color="#334155" roughness={0.6} />
                </mesh>
                <mesh position={[w * 0.35, h * 0.96, 0]}>
                  <boxGeometry args={[0.14, 0.06, 0.28]} />
                  <meshStandardMaterial color="#334155" roughness={0.6} />
                </mesh>
              </>
            )}
          </group>
        );
      }

      case 'towel_rack':
      case 'towel_holder': {
        return (
          <group>
            <mesh position={[-w * 0.42, h * 0.5, -d * 0.35]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.015, 0.015, d * 0.6, 8]} />
              <meshStandardMaterial color={mainColor} metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[w * 0.42, h * 0.5, -d * 0.35]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.015, 0.015, d * 0.6, 8]} />
              <meshStandardMaterial color={mainColor} metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0, h * 0.5, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.012, 0.012, w * 0.92, 10]} />
              <meshStandardMaterial color={mainColor} metalness={0.9} roughness={0.18} />
            </mesh>
            {/* Draped towel */}
            <mesh position={[0, h * 0.3, 0.01]} castShadow>
              <boxGeometry args={[w * 0.62, h * 1.4, 0.035]} />
              <meshStandardMaterial color={secColor} roughness={0.9} />
            </mesh>
          </group>
        );
      }

      case 'tp_holder': {
        return (
          <group>
            <mesh position={[0, h * 0.5, -d * 0.3]} castShadow>
              <boxGeometry args={[w * 0.3, h * 0.45, 0.03]} />
              <meshStandardMaterial color={mainColor} metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0, h * 0.5, 0.02]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.048, 0.048, w * 0.72, 14]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.85} />
            </mesh>
          </group>
        );
      }

      case 'soap_dispenser':
      case 'soap_dish':
      case 'toothbrush_holder': {
        return (
          <group>
            <mesh position={[0, h * 0.45, 0]} castShadow>
              <cylinderGeometry args={[w * 0.42, w * 0.45, h * 0.75, 14]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
            {arch === 'soap_dispenser' && (
              <mesh position={[0, h * 0.9, 0]}>
                <cylinderGeometry args={[0.014, 0.014, h * 0.25, 8]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.15} />
              </mesh>
            )}
          </group>
        );
      }

      case 'hook_rack': {
        return (
          <group>
            <mesh position={[0, h * 0.5, -d * 0.3]} castShadow>
              <boxGeometry args={[w, h * 0.55, 0.025]} />
              <meshStandardMaterial color={mainColor} metalness={0.75} roughness={0.3} />
            </mesh>
            {[-0.35, -0.12, 0.12, 0.35].map((off, idx) => (
              <mesh key={idx} position={[w * off, h * 0.45, 0.01]}>
                <cylinderGeometry args={[0.012, 0.012, 0.04, 8]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
              </mesh>
            ))}
          </group>
        );
      }

      case 'bathroom_bin': {
        return (
          <group>
            <mesh position={[0, h * 0.48, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[w * 0.46, w * 0.42, h * 0.92, 16]} />
              <meshStandardMaterial color={mainColor} metalness={0.6} roughness={0.3} />
            </mesh>
            <mesh position={[0, h * 0.96, 0]} castShadow>
              <cylinderGeometry args={[w * 0.47, w * 0.47, 0.03, 16]} />
              <meshStandardMaterial color="#1e293b" roughness={0.4} />
            </mesh>
          </group>
        );
      }

      case 'exhaust_fan': {
        return (
          <group>
            <mesh position={[0, h * 0.5, 0]} castShadow>
              <boxGeometry args={[w, h, d * 0.5]} />
              <meshStandardMaterial color={mainColor} roughness={0.35} />
            </mesh>
            <mesh position={[0, h * 0.5, d * 0.26]}>
              <cylinderGeometry args={[w * 0.35, w * 0.35, 0.02, 16]} />
              <meshStandardMaterial color="#334155" roughness={0.5} />
            </mesh>
          </group>
        );
      }

      default: {
        // Cabinet, dresser, fridge, mirror, chest, swing, lounger, trolley, etc.
        return (
          <group>
            <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[w, h, d]} />
              <meshStandardMaterial color={mainColor} {...matProps} />
            </mesh>
          </group>
        );
      }
    }
  };

  return (
    <group
      position={[px, py, pz]}
      rotation={[0, rad, 0]}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onContextMenu={(e) => {
        if (onContextMenu) {
          e.stopPropagation();
          e.nativeEvent.preventDefault();
          onContextMenu(item.id, e.nativeEvent.clientX, e.nativeEvent.clientY);
        }
      }}
    >
      {renderBody()}
      {(selected || hasWarning) && (
        <group>
          <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[Math.max(w, d) * 0.55, Math.max(w, d) * 0.62, 32]} />
            <meshBasicMaterial color={hasWarning ? '#ef4444' : '#2563eb'} />
          </mesh>
          {selected && !item.locked && onStartRotate && (
            <mesh
              position={[0, 0.08, Math.max(w, d) * 0.65]}
              onPointerDown={(e) => {
                e.stopPropagation();
                onStartRotate(item.id, baseY);
              }}
            >
              <sphereGeometry args={[0.11, 14, 14]} />
              <meshStandardMaterial color="#2563eb" emissive="#1d4ed8" emissiveIntensity={0.4} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
});
