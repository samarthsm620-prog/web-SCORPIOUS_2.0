import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  Bloom,
  EffectComposer,
} from '@react-three/postprocessing';
import {
  ContactShadows,
  Environment,
  Lightformer,
  PerformanceMonitor,
  useGLTF,
} from '@react-three/drei';
import {
  Box3,
  Color,
  Group,
  Mesh,
  type Material,
  type MeshStandardMaterial,
  Shape,
  Vector3,
  type ShaderMaterial,
} from 'three';
import {
  SCANLINE_FRAGMENT_SHADER,
  SCANLINE_VERTEX_SHADER,
} from '../../shaders/scanline';
import { DRONE_CALLOUTS } from '../../data/droneCallouts';

export interface DroneSceneProps {
  /** Scroll-controlled assembly progress, normalized from assembled (0) to exploded (1). */
  progressRef: MutableRefObject<number>;
  /** DOM lane rendered by the hero outside the Canvas; the scene updates its projected anchors. */
  calloutLayerRef: MutableRefObject<HTMLDivElement | null>;
  /** Increment on each pipeline step change or X-Ray toggle. */
  scanTrigger: number;
  /** Whether X-Ray / exploded spec mode is on. */
  xrayRef: MutableRefObject<boolean>;
}

interface ModelManifest {
  model?: unknown;
  models?: unknown;
}

const EXPLODE = (progress: number) => {
  const clamped = Math.min(1, Math.max(0, progress));
  return clamped * clamped * (3 - 2 * clamped);
};

const metal = {
  metalness: 0.85,
  roughness: 0.25,
} as const;

const bladeShape = new Shape();
bladeShape.moveTo(-0.03, -0.035);
bladeShape.quadraticCurveTo(0.42, -0.12, 0.99, -0.055);
bladeShape.quadraticCurveTo(1.12, -0.005, 1.02, 0.065);
bladeShape.quadraticCurveTo(0.48, 0.11, 0.02, 0.045);
bladeShape.closePath();

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return reduced;
}

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 760px)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(max-width: 760px)');
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  return isMobile;
}

/** Pointer hover plus deliberate drag state for direct 3D inspection. */
function useWindowPointer() {
  const pointer = useRef({ x: 0, y: 0, dragX: 0, dragY: 0, dragging: false, lastX: 0, lastY: 0 });
  useEffect(() => {
    const move = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = 1 - (event.clientY / window.innerHeight) * 2;
      if (!pointer.current.dragging) return;
      pointer.current.dragX = Math.max(-1.6, Math.min(1.6, pointer.current.dragX + (event.clientX - pointer.current.lastX) / window.innerWidth * 2.4));
      pointer.current.dragY = Math.max(-1.1, Math.min(1.1, pointer.current.dragY + (event.clientY - pointer.current.lastY) / window.innerHeight * 1.8));
      pointer.current.lastX = event.clientX;
      pointer.current.lastY = event.clientY;
    };
    const down = (event: PointerEvent) => {
      if (!(event.target as Element | null)?.closest('canvas')) return;
      pointer.current.dragging = true;
      pointer.current.lastX = event.clientX;
      pointer.current.lastY = event.clientY;
    };
    const up = () => { pointer.current.dragging = false; };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', down, { passive: true });
    window.addEventListener('pointerup', up, { passive: true });
    window.addEventListener('pointercancel', up, { passive: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);
  return pointer;
}

/** Gives up on 3D only if it stays unwatchably slow after quality has been lowered. */
function LowFpsWatchdog({ onTooSlow }: { onTooSlow: () => void }) {
  const sample = useRef({ time: 0, frames: 0, slow: 0 });
  useFrame((_, delta) => {
    if (delta > 1) return; // The tab was hidden.
    const current = sample.current;
    current.time += delta;
    current.frames += 1;
    if (current.time < 3) return;
    current.slow = current.frames / current.time < 18 ? current.slow + 1 : 0;
    current.time = 0;
    current.frames = 0;
    if (current.slow >= 3) onTooSlow();
  });
  return null;
}

// Probed once: three.js needs WebGL2, and creating a renderer without it throws.
let webglSupport: boolean | undefined;
function hasWebGL(): boolean {
  if (webglSupport === undefined) {
    try {
      const context = document.createElement('canvas').getContext('webgl2');
      webglSupport = context !== null;
      context?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

function safeModelPath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  if (!value.startsWith('/models/') || value.includes('..') || !value.toLowerCase().endsWith('.glb')) {
    return null;
  }
  return value;
}

function useOptionalModelPath(): string | null {
  const [path, setPath] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/models/manifest.json', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
      .then((response) => {
        if (!response.ok) return null;
        return response.json() as Promise<ModelManifest>;
      })
      .then((manifest) => {
        if (!manifest || controller.signal.aborted) return;
        setPath(safeModelPath(manifest.model));
      })
      .catch(() => {
        // The manifest is an optional future enhancement; stay fully procedural on any failure.
        if (!controller.signal.aborted) setPath(null);
      });

    return () => controller.abort();
  }, []);

  return path;
}

/** Fades the shell meshes of a group so the parts inside read through in X-Ray mode. */
function useXrayFade(
  group: MutableRefObject<Group | null>,
  xrayAmount: MutableRefObject<number>,
  progressRef: MutableRefObject<number>,
) {
  const applied = useRef(1);
  useFrame(() => {
    // Slightly stronger once scroll is past 40%.
    const depth = progressRef.current >= 0.4 ? 0.85 : 0.72;
    const opacity = 1 - xrayAmount.current * depth;
    if (!group.current || Math.abs(opacity - applied.current) < 0.002) return;
    applied.current = opacity;
    group.current.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || mesh.userData.xrayKeep) return;
      const material = mesh.material as Material;
      const transparent = opacity < 0.999;
      if (material.transparent !== transparent) {
        material.transparent = transparent;
        material.depthWrite = !transparent;
        material.needsUpdate = true;
      }
      material.opacity = opacity;
    });
  });
}

/** Flight-controller layer, only visible in X-Ray mode. */
function ControlBoard({
  progressRef,
  xrayAmount,
}: {
  progressRef: MutableRefObject<number>;
  xrayAmount: MutableRefObject<number>;
}) {
  const board = useRef<Group>(null);

  useFrame(() => {
    if (!board.current) return;
    const amount = xrayAmount.current;
    board.current.visible = amount > 0.02;
    board.current.position.y = 0.2 + EXPLODE(progressRef.current) * 0.6;
    board.current.scale.setScalar(0.6 + amount * 0.4);
  });

  return (
    <group ref={board} visible={false}>
      <mesh>
        <boxGeometry args={[0.78, 0.035, 0.56]} />
        <meshStandardMaterial color="#24272E" metalness={0.35} roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.045, 0]}>
        <boxGeometry args={[0.2, 0.05, 0.2]} />
        <meshStandardMaterial color="#151b1f" {...metal} />
      </mesh>
      {[-0.19, -0.11, 0.13, 0.21].map((z) => (
        <mesh key={z} position={[0, 0.024, z]}>
          <boxGeometry args={[0.66, 0.008, 0.012]} />
          <meshStandardMaterial color="#d78143" {...metal} />
        </mesh>
      ))}
      {[-0.27, 0.27].map((x) => (
        <mesh key={x} position={[x, 0.045, 0.02]}>
          <boxGeometry args={[0.12, 0.045, 0.14]} />
          <meshStandardMaterial color="#879198" {...metal} />
        </mesh>
      ))}
    </group>
  );
}

function ArmStructure() {
  return (
    <group>
      {/* Carbon-fiber spar with hard-edged composite cladding and a center seam. */}
      <mesh position={[1.13, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.92, 0.17, 0.29]} />
        <meshStandardMaterial color="#20282d" metalness={0.72} roughness={0.31} />
      </mesh>
      <mesh position={[1.15, 0.088, 0]}>
        <boxGeometry args={[1.78, 0.012, 0.19]} />
        <meshStandardMaterial color="#66727a" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[1.13, -0.091, 0]}>
        <boxGeometry args={[1.72, 0.018, 0.22]} />
        <meshStandardMaterial color="#111619" metalness={0.46} roughness={0.38} />
      </mesh>
      {[0.43, 0.77, 1.12, 1.48, 1.83].map((x) => (
        <mesh key={x} position={[x, 0.099, 0]}>
          <boxGeometry args={[0.018, 0.009, 0.22]} />
          <meshStandardMaterial color="#a6b2b8" metalness={0.9} roughness={0.22} />
        </mesh>
      ))}
      {[-0.09, 0.09].map((z) => (
        <mesh key={z} position={[1.13, 0.105, z]} castShadow>
          <cylinderGeometry args={[0.034, 0.034, 0.025, 12]} />
          <meshStandardMaterial color="#bac2c7" {...metal} />
        </mesh>
      ))}
      <mesh position={[1.12, 0.115, 0]}>
        <boxGeometry args={[0.65, 0.012, 0.025]} />
        <meshStandardMaterial color="#FF4F00" emissive="#8A2100" emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
}

function MotorAssembly({
  angle,
  progressRef,
  reducedMotion,
  xrayAmount,
}: {
  xrayAmount: MutableRefObject<number>;
  angle: number;
  progressRef: MutableRefObject<number>;
  reducedMotion: boolean;
}) {
  const root = useRef<Group>(null);
  const coilStack = useRef<Group>(null);
  const motorShell = useRef<Group>(null);
  const rotor = useRef<Group>(null);
  const rotorAssembly = useRef<Group>(null);
  const spin = useRef<Group>(null);
  // Opposite pairs turn the same way, neighbours counter-rotate, like a real quad.
  const direction = Math.abs(Math.sin(angle)) > 0.5 ? -1 : 1;
  useXrayFade(motorShell, xrayAmount, progressRef);

  useFrame((_, delta) => {
    const e = EXPLODE(progressRef.current);
    if (root.current) root.current.position.x = e * 0.14;
    if (coilStack.current) coilStack.current.position.y = 0.13 + e * 0.17;
    if (motorShell.current) motorShell.current.position.y = 0.12 + e * 0.24;
    if (rotor.current) {
      rotor.current.position.y = 0.3 + e * 0.43;
    }
    // Slower in X-Ray so the parts stay readable.
    if (spin.current && !reducedMotion) spin.current.rotation.y += delta * direction * (11 - xrayAmount.current * 9.5);
    if (rotorAssembly.current) rotorAssembly.current.position.y = 0.32 + e * 0.49;
  });

  return (
    <group rotation={[0, angle, 0]}>
      <group ref={root}>
        <ArmStructure />
        <group ref={coilStack} position={[2.2, 0.13, 0]}>
          {[0, 1, 2].map((ring) => (
            <mesh key={ring} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.285 - ring * 0.018, 0.035, 10, 32]} />
              <meshStandardMaterial color={ring === 1 ? '#d78143' : '#b46030'} {...metal} />
            </mesh>
          ))}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.205, 0.045, 10, 32]} />
            <meshStandardMaterial color="#f1a35f" metalness={0.86} roughness={0.22} />
          </mesh>
        </group>
        <group ref={motorShell} position={[2.2, 0.12, 0]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[0.31, 0.34, 0.2, 32]} />
            <meshStandardMaterial color="#879198" {...metal} />
          </mesh>
          <mesh position={[0, 0.11, 0]}>
            <cylinderGeometry args={[0.25, 0.29, 0.045, 32]} />
            <meshStandardMaterial color="#303a40" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.115, 0]}>
            <cylinderGeometry args={[0.27, 0.27, 0.035, 32]} />
            <meshStandardMaterial color="#d2d8da" {...metal} />
          </mesh>
          {Array.from({ length: 12 }, (_, index) => {
            const a = (index / 12) * Math.PI * 2;
            return (
              <mesh key={index} position={[Math.cos(a) * 0.26, 0.02, Math.sin(a) * 0.26]}>
                <boxGeometry args={[0.035, 0.15, 0.035]} />
                <meshStandardMaterial color="#525d63" metalness={0.82} roughness={0.27} />
              </mesh>
            );
          })}
        </group>
        <group ref={rotor} position={[2.2, 0.3, 0]}>
          <group ref={spin}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.31, 0.022, 8, 32]} />
            <meshStandardMaterial color="#f0f2f2" {...metal} />
          </mesh>
          {[0, 1].map((blade) => (
            <mesh
              key={blade}
              position={[0, 0.11, 0]}
              rotation={[-Math.PI / 2, 0, blade * Math.PI]}
              castShadow
            >
              <shapeGeometry args={[bladeShape]} />
              <meshStandardMaterial color="#182126" metalness={0.78} roughness={0.3} side={2} />
            </mesh>
          ))}
          </group>
          <mesh position={[0, 0.11, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.2, 1.08, 48]} />
            <meshBasicMaterial color="#8B92A0" transparent opacity={0.028} side={2} depthWrite={false} />
          </mesh>
        </group>
        <group ref={rotorAssembly} position={[2.2, 0.32, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.105, 0.14, 0.16, 24]} />
            <meshStandardMaterial color="#aeb8bc" {...metal} />
          </mesh>
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.067, 0.067, 0.035, 20]} />
            <meshStandardMaterial color="#8B92A0" emissive="#8B92A0" emissiveIntensity={0.3} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function ProceduralCore() {
  return (
    <group>
      <mesh position={[0, -0.2, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.78, 0.88, 0.36, 48]} />
        <meshStandardMaterial color="#303b42" {...metal} />
      </mesh>
      <mesh position={[0, -0.4, 0]} castShadow>
        <cylinderGeometry args={[0.91, 0.91, 0.075, 48]} />
        <meshStandardMaterial color="#9da7ac" {...metal} />
      </mesh>
      <mesh position={[0, 0.02, 0]} castShadow>
        <cylinderGeometry args={[0.57, 0.67, 0.16, 40]} />
        <meshStandardMaterial color="#12191d" metalness={0.9} roughness={0.23} />
      </mesh>
      <mesh position={[0, 0.13, 0]} userData={{ xrayKeep: true }}>
        <torusGeometry args={[0.63, 0.045, 12, 48]} />
        <meshStandardMaterial color="#b9703b" metalness={0.9} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0.2, 0]} castShadow>
        <cylinderGeometry args={[0.46, 0.5, 0.12, 40]} />
        <meshStandardMaterial color="#727d83" {...metal} />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <torusGeometry args={[0.42, 0.025, 10, 48]} />
        <meshStandardMaterial color="#d1d8da" {...metal} />
      </mesh>
      {Array.from({ length: 16 }, (_, index) => {
        const angle = (index / 16) * Math.PI * 2;
        return (
          <mesh key={index} position={[Math.cos(angle) * 0.78, -0.16, Math.sin(angle) * 0.78]}>
            <boxGeometry args={[0.11, 0.18, 0.13]} />
            <meshStandardMaterial color="#58636a" metalness={0.84} roughness={0.27} />
          </mesh>
        );
      })}
      {Array.from({ length: 8 }, (_, index) => {
        const angle = (index / 8) * Math.PI * 2;
        return (
          <mesh key={index} position={[Math.cos(angle) * 0.74, -0.43, Math.sin(angle) * 0.74]}>
            <cylinderGeometry args={[0.045, 0.045, 0.045, 12]} />
            <meshStandardMaterial color="#d7dfe1" {...metal} />
          </mesh>
        );
      })}
    </group>
  );
}

function ExternalCore({ path }: { path: string }) {
  const { scene } = useGLTF(path, true, true);
  const normalized = useMemo(() => {
    const clone = scene.clone(true);
    clone.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(clone);
    const center = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z) || 1;
    return {
      clone,
      scale: 1.75 / maxDimension,
      offset: [-center.x, -center.y, -center.z] as [number, number, number],
    };
  }, [scene]);

  useEffect(() => () => {
    normalized.clone.traverse((object) => {
      const mesh = object as Mesh & { material?: ShaderMaterial | ShaderMaterial[] };
      mesh.geometry?.dispose();
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
      materials.forEach((material) => material.dispose());
    });
  }, [normalized.clone]);

  return (
    <group scale={normalized.scale}>
      <primitive object={normalized.clone} position={normalized.offset} />
    </group>
  );
}

class OptionalModelBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // An unavailable or malformed future GLB must not take down the procedural scene.
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function CentralBody({ modelPath }: { modelPath: string | null }) {
  if (!modelPath) return <ProceduralCore />;
  return (
    <OptionalModelBoundary fallback={<ProceduralCore />}>
      <Suspense fallback={<ProceduralCore />}>
        <ExternalCore path={modelPath} />
      </Suspense>
    </OptionalModelBoundary>
  );
}

function CentralSubsystems({
  progressRef,
  modelPath,
  xrayAmount,
}: {
  progressRef: MutableRefObject<number>;
  modelPath: string | null;
  xrayAmount: MutableRefObject<number>;
}) {
  const body = useRef<Group>(null);
  const stator = useRef<Group>(null);
  const lidar = useRef<Group>(null);
  const sweep = useRef<Group>(null);
  useXrayFade(body, xrayAmount, progressRef);

  useFrame((_, delta) => {
    const e = EXPLODE(progressRef.current);
    if (sweep.current) sweep.current.rotation.y += delta * 0.9;
    if (body.current) body.current.position.y = -0.11 * e;
    if (stator.current) stator.current.position.y = 0.16 + e * 0.28;
    if (lidar.current) lidar.current.position.y = 0.53 + e * 0.66;
  });

  return (
    <>
      <group ref={body}>
        <CentralBody modelPath={modelPath} />
      </group>
      <group ref={stator}>
        {[0, 1, 2].map((index) => (
          <mesh key={index} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.59 - index * 0.064, 0.037, 10, 48]} />
            <meshStandardMaterial color={index === 1 ? '#e09154' : '#aa5c2c'} metalness={0.9} roughness={0.22} />
          </mesh>
        ))}
      </group>
      <group ref={lidar}>
        <group ref={sweep}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.91, 0.027, 12, 96]} />
          <meshBasicMaterial color="#8B92A0" transparent opacity={0.9} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.98, 0.008, 8, 96]} />
          <meshBasicMaterial color="#C3C7CE" transparent opacity={0.44} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.91, 0.91, 0.026, 96, 1, true]} />
          <meshBasicMaterial
            color="#8B92A0"
            transparent
            opacity={0.13}
            side={2}
            depthWrite={false}
          />
        </mesh>
        {Array.from({ length: 24 }, (_, index) => {
          const angle = (index / 24) * Math.PI * 2;
          return (
            <mesh key={index} position={[Math.cos(angle) * 0.91, 0, Math.sin(angle) * 0.91]}>
              <sphereGeometry args={[index % 3 === 0 ? 0.035 : 0.018, 8, 8]} />
              <meshBasicMaterial color="#C3C7CE" transparent opacity={index % 3 === 0 ? 0.9 : 0.55} />
            </mesh>
          );
        })}
        </group>
      </group>
    </>
  );
}

const SWEEP_MS = 1100;
const SWEEP_HEIGHT = 3.5;

function ScanlineSweep({ scanTrigger, reducedMotion }: { scanTrigger: number; reducedMotion: boolean }) {
  const mesh = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const lastTrigger = useRef(scanTrigger);
  const startedAt = useRef(0);
  const active = useRef(false);
  const uniforms = useMemo(
    () => ({
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new Color('#FF4F00') },
    }),
    [],
  );

  useEffect(() => {
    if (lastTrigger.current === scanTrigger) return;
    lastTrigger.current = scanTrigger;
    if (reducedMotion) {
      active.current = false;
      if (mesh.current) mesh.current.visible = false;
      return;
    }
    startedAt.current = performance.now();
    active.current = true;
    if (mesh.current) mesh.current.visible = true;
  }, [scanTrigger, reducedMotion]);

  const point = useMemo(() => new Vector3(), []);

  useFrame(() => {
    if (!active.current || !material.current || !mesh.current) return;
    const amount = Math.min(1, (performance.now() - startedAt.current) / SWEEP_MS);
    const fade = Math.sin(Math.PI * amount);
    material.current.uniforms.uProgress.value = amount;
    material.current.uniforms.uOpacity.value = fade * 0.32;

    // Parts above the scan line render as wireframe and turn solid as it passes.
    const rig = mesh.current.parent;
    if (rig) {
      const line = mesh.current.position.y + (amount - 0.5) * SWEEP_HEIGHT;
      rig.traverse((object) => {
        const part = object as Mesh;
        if (!part.isMesh) return;
        const surface = part.material as MeshStandardMaterial;
        if (!surface.isMeshStandardMaterial) return;
        surface.wireframe = amount < 1 && rig.worldToLocal(part.getWorldPosition(point)).y > line;
      });
    }
    if (amount >= 1) {
      active.current = false;
      mesh.current.visible = false;
      material.current.uniforms.uOpacity.value = 0;
    }
  });

  return (
    <mesh ref={mesh} visible={false} position={[0, 0.02, 0]}>
      <planeGeometry args={[4.9, SWEEP_HEIGHT]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={SCANLINE_VERTEX_SHADER}
        fragmentShader={SCANLINE_FRAGMENT_SHADER}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

function StudioLighting() {
  return (
    <>
      <ambientLight intensity={0.42} />
      <directionalLight position={[5, 7, 4]} intensity={3.2} color="#F2F4F7" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0002} />
      <pointLight position={[-4, 1, -3]} intensity={18} distance={10} color="#8B92A0" />
      <pointLight position={[3, -1, -4]} intensity={14} distance={9} color="#FF4F00" />
      <spotLight position={[-2, 4, 5]} angle={0.42} penumbra={0.7} intensity={18} distance={12} color="#FF4F00" castShadow />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={5} color="#ffffff" position={[0, 5, 2]} scale={[8, 1.3, 1]} />
        <Lightformer form="rect" intensity={3.5} color="#D7DADE" position={[-5, 1, 0]} rotation={[0, Math.PI / 3, 0]} scale={[1.2, 6, 1]} />
        <Lightformer form="rect" intensity={4} color="#ffffff" position={[5, 2, -2]} rotation={[0, -Math.PI / 4, 0]} scale={[1, 5, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#C3C7CE" position={[0, -3, -4]} rotation={[Math.PI / 2, 0, 0]} scale={[6, 1, 1]} />
      </Environment>
    </>
  );
}

function DroneAssembly({
  progressRef,
  scanTrigger,
  reducedMotion,
  isMobile,
  modelPath,
  bloomEnabled,
  xrayRef,
  calloutLayerRef,
}: {
  xrayRef: MutableRefObject<boolean>;
  calloutLayerRef: MutableRefObject<HTMLDivElement | null>;
  progressRef: MutableRefObject<number>;
  scanTrigger: number;
  reducedMotion: boolean;
  isMobile: boolean;
  modelPath: string | null;
  bloomEnabled: boolean;
}) {
  const rig = useRef<Group>(null);
  const floorRing = useRef<Mesh>(null);
  const pointer = useWindowPointer();
  const xrayAmount = useRef(0);
  const elapsed = useRef(0);
  /** Scroll chooses the engineering state; X-Ray pushes the model toward its exploded state. */
  const assemblyRef = useRef(1);
  const calloutPoints = useMemo(() => DRONE_CALLOUTS.map(({ anchor }) => new Vector3(...anchor)), []);

  useFrame((state, delta) => {
    elapsed.current += Math.min(delta, 0.1);
    const t = elapsed.current;
    const target = xrayRef.current ? 1 : 0;
    xrayAmount.current += (target - xrayAmount.current) * (1 - Math.exp(-delta * 4));
    if (Math.abs(target - xrayAmount.current) < 0.001) xrayAmount.current = target;
    const scroll = progressRef.current;
    const opened = scroll + (Math.max(scroll, 0.85) - scroll) * xrayAmount.current;
    // On load the parts fly in and dock.
    const intro = reducedMotion ? 0 : 1 - Math.min(1, Math.max(0, (t - 0.4) / 2));
    assemblyRef.current = Math.max(opened, intro);

    if (!rig.current) return;
    const damping = 1 - Math.exp(-delta * 4.5);
    const live = reducedMotion ? 0 : 1;
    if (!pointer.current.dragging) {
      const settle = 1 - Math.exp(-delta * 2.8);
      pointer.current.dragX += (0 - pointer.current.dragX) * settle;
      pointer.current.dragY += (0 - pointer.current.dragY) * settle;
    }
    // Scroll chooses the engineering state; hover and drag let the user inspect the model.
    const targetYaw = live * (scroll * Math.PI * 1.1 + pointer.current.x * 0.12 + pointer.current.dragX * 0.72);
    const targetPitch = live * (scroll * 0.08 - pointer.current.y * 0.05 - pointer.current.dragY * 0.42);
    const targetRoll = live * (-pointer.current.x * 0.025 - pointer.current.dragX * 0.06);
    rig.current.position.y = live * (-pointer.current.dragY * 0.035);
    rig.current.rotation.y += (targetYaw - rig.current.rotation.y) * damping;
    rig.current.rotation.x += (targetPitch - rig.current.rotation.x) * damping;
    rig.current.rotation.z += (targetRoll - rig.current.rotation.z) * damping;
    const calloutLayer = calloutLayerRef.current;
    if (calloutLayer) {
      const canvasRect = state.gl.domElement.getBoundingClientRect();
      const layerRect = calloutLayer.getBoundingClientRect();
      const wireLayer = calloutLayer.querySelector<SVGSVGElement>('.drone-callout-wires');
      const active = progressRef.current >= 0.38 || xrayRef.current;
      calloutLayer.classList.toggle('is-active', active);
      calloutLayer.setAttribute('aria-hidden', String(!active));
      if (wireLayer) wireLayer.setAttribute('viewBox', `0 0 ${layerRect.width} ${layerRect.height}`);

      const projected = DRONE_CALLOUTS.map((callout, index) => {
        const point = calloutPoints[index].set(...callout.anchor);
        rig.current!.localToWorld(point);
        point.project(state.camera);
        const x = canvasRect.left - layerRect.left + (point.x * 0.5 + 0.5) * canvasRect.width;
        const y = canvasRect.top - layerRect.top + (-point.y * 0.5 + 0.5) * canvasRect.height;
        const visible = active && point.z >= -1 && point.z <= 1 && point.x >= -1.03 && point.x <= 1.03 && point.y >= -1.03 && point.y <= 1.03;
        const node = calloutLayer.querySelector<HTMLElement>(`[data-callout-index="${callout.index}"]`);
        const badge = node?.querySelector<HTMLElement>('.drone-callout__badge');
        if (node) {
          node.style.setProperty('--anchor-x', `${x}px`);
          node.style.setProperty('--anchor-y', `${y}px`);
          node.dataset.visible = String(visible);
          node.setAttribute('aria-hidden', String(!visible));
        }
        return { callout, node, badge, x, y, visible };
      }).filter((item) => item.visible && item.node && item.badge).sort((a, b) => a.y - b.y);

      const gutter = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--page-gutter')) || 20;
      const badgeWidth = Math.min(232, Math.max(150, layerRect.width * (isMobile ? 0.42 : 0.21)));
      const badgeLeft = Math.max(8, layerRect.width - gutter - badgeWidth);
      const safeTop = Math.max(isMobile ? 162 : 142, layerRect.top + (isMobile ? 160 : 140));
      const safeBottom = Math.min(window.innerHeight - 62, layerRect.bottom - 62);
      const gap = isMobile ? 7 : 10;
      const heights = projected.map(({ badge }) => badge!.getBoundingClientRect().height || (isMobile ? 46 : 54));
      const available = Math.max(0, safeBottom - safeTop);
      const totalHeight = heights.reduce((sum, height) => sum + height, 0);
      const actualGap = projected.length > 1 ? Math.max(2, Math.min(gap, (available - totalHeight) / (projected.length - 1))) : 0;
      const centers = projected.map(({ y }, index) => Math.max(safeTop + heights[index] / 2, Math.min(safeBottom - heights[index] / 2, layerRect.top + y)));
      for (let index = 1; index < centers.length; index += 1) {
        centers[index] = Math.max(centers[index], centers[index - 1] + heights[index - 1] / 2 + actualGap + heights[index] / 2);
      }
      if (centers.length && centers[centers.length - 1] + heights[heights.length - 1] / 2 > safeBottom) {
        centers[centers.length - 1] = safeBottom - heights[heights.length - 1] / 2;
        for (let index = centers.length - 2; index >= 0; index -= 1) {
          centers[index] = Math.min(centers[index], centers[index + 1] - heights[index + 1] / 2 - actualGap - heights[index] / 2);
        }
      }

      projected.forEach(({ callout, badge, x, y }, index) => {
        const centerY = centers[index] ?? layerRect.top + y;
        badge!.style.setProperty('--badge-top', `${centerY}px`);
        badge!.style.setProperty('--badge-left', `${badgeLeft}px`);
        const anchorX = x;
        const anchorY = y;
        const badgeLocalY = centerY - layerRect.top;
        const elbowX = Math.min(badgeLeft - 8, Math.max(anchorX + 12, badgeLeft - 42));
        const path = calloutLayer.querySelector<SVGPathElement>(`[data-callout-wire="${callout.index}"]`);
        path?.setAttribute('d', `M ${anchorX.toFixed(1)} ${anchorY.toFixed(1)} L ${elbowX.toFixed(1)} ${anchorY.toFixed(1)} L ${elbowX.toFixed(1)} ${badgeLocalY.toFixed(1)} L ${badgeLeft.toFixed(1)} ${badgeLocalY.toFixed(1)}`);
      });
      const visibleIds = new Set(projected.map(({ callout }) => callout.index));
      DRONE_CALLOUTS.forEach((callout) => {
        if (visibleIds.has(callout.index)) return;
        calloutLayer.querySelector<SVGPathElement>(`[data-callout-wire="${callout.index}"]`)?.setAttribute('d', '');
      });
    }
    if (floorRing.current) {
      floorRing.current.rotation.z += delta * 0.12;
      floorRing.current.scale.setScalar(1 + Math.sin(t * 1.1) * 0.012);
    }
  });

  return (
    <>
      <StudioLighting />
      <ContactShadows position={[0, -0.92, 0]} opacity={0.42} scale={7} blur={0.65} far={4.5} resolution={512} color="#000000" />
      <group ref={rig}>
        <CentralSubsystems progressRef={assemblyRef} modelPath={modelPath} xrayAmount={xrayAmount} />
        <ControlBoard progressRef={assemblyRef} xrayAmount={xrayAmount} />
        <MotorAssembly angle={0} progressRef={assemblyRef} reducedMotion={reducedMotion} xrayAmount={xrayAmount} />
        <MotorAssembly angle={Math.PI} progressRef={assemblyRef} reducedMotion={reducedMotion} xrayAmount={xrayAmount} />
        <MotorAssembly angle={-Math.PI / 2} progressRef={assemblyRef} reducedMotion={reducedMotion} xrayAmount={xrayAmount} />
        <MotorAssembly angle={Math.PI / 2} progressRef={assemblyRef} reducedMotion={reducedMotion} xrayAmount={xrayAmount} />
        <mesh position={[0, -0.88, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.85, 64]} />
          <meshBasicMaterial color="#10171a" transparent opacity={0.62} />
        </mesh>
        <mesh ref={floorRing} position={[0, -0.865, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[2.5, 2.515, 96]} />
          <meshBasicMaterial color="#62747b" transparent opacity={0.34} />
        </mesh>
        <ScanlineSweep scanTrigger={scanTrigger} reducedMotion={reducedMotion} />
      </group>
      {bloomEnabled && (
        <EffectComposer multisampling={0}>
          <Bloom intensity={0.22} luminanceThreshold={1.2} luminanceSmoothing={0.18} mipmapBlur />
        </EffectComposer>
      )}
    </>
  );
}

export function DroneScene({ progressRef, scanTrigger, xrayRef, calloutLayerRef }: DroneSceneProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const isMobile = useIsMobile();
  const reducedMotion = useReducedMotion();
  const modelPath = useOptionalModelPath();
  const [qualityDegraded, setQualityDegraded] = useState(false);
  const [staticAfterDecline, setStaticAfterDecline] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(() => typeof document === 'undefined' || !document.hidden);

  useEffect(() => {
    const element = frameRef.current;
    const visibilityChanged = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', visibilityChanged);
    const observer = element && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), { rootMargin: '100px 0px' })
      : null;
    if (element) observer?.observe(element);
    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, []);

  const showStatic = reducedMotion || staticAfterDecline || !hasWebGL();
  const sceneActive = inView && pageVisible;

  return (
    <div
      ref={frameRef}
      className="drone-canvas-frame"
      role="img"
      aria-label="SCORPIOUS_2.0 autonomous quad drone and BLDC actuator assembly, with a drag-to-inspect exploded view"
      style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}
    >
      <img
        className="drone-static-fallback"
        src="/drone-static.svg"
        alt=""
        aria-hidden={!showStatic}
        style={{
          position: 'absolute',
          inset: 0,
          display: 'block',
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          opacity: showStatic ? 1 : 0,
          transition: 'opacity 650ms ease',
          pointerEvents: 'none',
        }}
      />
      {!reducedMotion && !staticAfterDecline && hasWebGL() && (
        <Canvas
          dpr={qualityDegraded ? 1 : isMobile ? [1, 1.35] : [1, 1.75]}
          frameloop={sceneActive ? 'always' : 'never'}
          camera={{ position: [4.6, 4.2, 6.4], fov: 42, near: 0.1, far: 60 }}
          gl={{ antialias: !isMobile, alpha: true, powerPreference: 'high-performance' }}
          shadows={!isMobile}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: showStatic ? 0 : 1,
            transition: 'opacity 650ms ease',
            pointerEvents: 'auto',
            touchAction: isMobile ? 'pan-y' : 'none',
          }}
        >
          <color attach="background" args={['#0A0B0D']} />
          <fog attach="fog" args={['#0A0B0D', 8, 18]} />
          <PerformanceMonitor
            bounds={() => [45, 120]}
            onDecline={() => setQualityDegraded(true)}
          >
            {qualityDegraded && <LowFpsWatchdog onTooSlow={() => setStaticAfterDecline(true)} />}
            <Suspense fallback={null}>
              <DroneAssembly
                progressRef={progressRef}
                xrayRef={xrayRef}
                scanTrigger={scanTrigger}
                reducedMotion={reducedMotion}
                isMobile={isMobile}
                modelPath={modelPath}
                bloomEnabled={!qualityDegraded && !isMobile}
                calloutLayerRef={calloutLayerRef}
              />
            </Suspense>
          </PerformanceMonitor>
        </Canvas>
      )}
    </div>
  );
}

export default DroneScene;
