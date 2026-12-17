import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ErrorInfo,
  type CSSProperties,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Bloom,
  EffectComposer,
} from '@react-three/postprocessing';
import {
  ContactShadows,
  Environment,
  Html,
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

export interface DroneSceneProps {
  /** Scroll-controlled assembly progress, normalized from assembled (0) to exploded (1). */
  progressRef: MutableRefObject<number>;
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

interface DroneCallout {
  index: string;
  material: string;
  title: string;
  detail: string;
  anchor: [number, number, number];
  lane: 'left' | 'right';
  laneTop: string;
}

const DRONE_CALLOUTS: DroneCallout[] = [
  { index: '01', material: 'CFRP', title: 'Carbon Arm', detail: 'Torsion spar', anchor: [1.32, 0.16, 0.06], lane: 'left', laneTop: '24%' },
  { index: '02', material: 'BLDC', title: 'Rotor', detail: 'Rotor stack', anchor: [2.2, 0.66, 0.16], lane: 'right', laneTop: '18%' },
  { index: '03', material: 'Cu', title: 'Stator Winding', detail: 'Laminated core', anchor: [2.35, 0.45, 0.08], lane: 'right', laneTop: '42%' },
  { index: '04', material: 'ACTUATOR', title: 'Actuator Core', detail: 'Precision stack', anchor: [0.16, 0.36, 0.28], lane: 'left', laneTop: '62%' },
  { index: '05', material: 'LiDAR', title: 'LiDAR', detail: '360° optical sweep', anchor: [0.02, 0.82, 0.72], lane: 'right', laneTop: '70%' },
];

function CalloutBadge({ callout, activeRef }: { callout: DroneCallout; activeRef: MutableRefObject<number> }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useFrame(() => {
    const root = rootRef.current;
    if (!root) return;
    const active = activeRef.current >= 0.38;
    root.classList.toggle('is-active', active);
    root.setAttribute('aria-hidden', active ? 'false' : 'true');
  });

  return (
    <div
      ref={rootRef}
      className={`drone-callout drone-callout--${callout.lane}`}
      style={{ '--lane-top': callout.laneTop } as CSSProperties}
      role="note"
      aria-label={`${callout.index} ${callout.title}: ${callout.detail}`}
      aria-hidden="true"
    >
      <span className="drone-callout__anchor" aria-hidden="true" />
      <span className="drone-callout__leader" aria-hidden="true" />
      <span className="drone-callout__badge">
        <span className="drone-callout__tag">{callout.index} · {callout.material}</span>
        <strong>{callout.title}</strong>
        <small>{callout.detail}</small>
      </span>
    </div>
  );
}

function DroneCalloutOverlay({ activeRef, rigRef }: { activeRef: MutableRefObject<number>; rigRef: MutableRefObject<Group | null> }) {
  const { camera, size } = useThree();
  const layerRef = useRef<HTMLDivElement>(null);
  const points = useMemo(() => DRONE_CALLOUTS.map(() => new Vector3()), []);
  const projected = useMemo(() => DRONE_CALLOUTS.map(() => ({ x: 0, y: 0 })), []);

  useFrame(() => {
    const layer = layerRef.current;
    const rig = rigRef.current;
    if (!layer || !rig) return;
    const active = activeRef.current >= 0.38;
    layer.classList.toggle('is-active', active);
    DRONE_CALLOUTS.forEach((callout, index) => {
      const node = layer.children[index] as HTMLElement | undefined;
      if (!node) return;
      points[index].set(...callout.anchor);
      rig.localToWorld(points[index]);
      points[index].project(camera);
      projected[index].x = (points[index].x * 0.5 + 0.5) * size.width;
      projected[index].y = (-points[index].y * 0.5 + 0.5) * size.height;
      node.style.setProperty('--anchor-x', `${projected[index].x}px`);
      node.style.setProperty('--anchor-y', `${projected[index].y}px`);
    });
  });

  return (
    <Html fullscreen zIndexRange={[30, 0]}>
      <div ref={layerRef} className="drone-callout-layer" aria-label="Exploded-view part callouts">
        {DRONE_CALLOUTS.map((callout) => <CalloutBadge key={callout.index} callout={callout} activeRef={activeRef} />)}
      </div>
    </Html>
  );
}

function MobileCalloutOverlay({ progressRef }: { progressRef: MutableRefObject<number> }) {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let frame = 0;
    const sync = () => {
      layerRef.current?.classList.toggle('is-active', progressRef.current >= 0.38);
      frame = requestAnimationFrame(sync);
    };
    frame = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(frame);
  }, [progressRef]);

  return (
    <div ref={layerRef} className="drone-callout-layer drone-callout-layer--mobile" aria-label="Exploded-view part callouts">
      {DRONE_CALLOUTS.map((callout) => (
        <div
          className={`drone-callout drone-callout--${callout.lane}`}
          style={{ '--lane-top': callout.laneTop } as CSSProperties}
          role="note"
          aria-label={`${callout.index} ${callout.title}: ${callout.detail}`}
          aria-hidden="true"
          key={callout.index}
        >
          <span className="drone-callout__anchor" aria-hidden="true" />
          <span className="drone-callout__leader" aria-hidden="true" />
          <span className="drone-callout__badge">
            <span className="drone-callout__tag">{callout.index} · {callout.material}</span>
            <strong>{callout.title}</strong>
            <small>{callout.detail}</small>
          </span>
        </div>
      ))}
    </div>
  );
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
  modelPath,
  bloomEnabled,
  xrayRef,
}: {
  xrayRef: MutableRefObject<boolean>;
  progressRef: MutableRefObject<number>;
  scanTrigger: number;
  reducedMotion: boolean;
  modelPath: string | null;
  bloomEnabled: boolean;
}) {
  const rig = useRef<Group>(null);
  const floorRing = useRef<Mesh>(null);
  const pointer = useWindowPointer();
  const xrayAmount = useRef(0);
  const calloutProgress = useRef(0);
  const elapsed = useRef(0);
  /** Scroll progress, pushed toward the exploded state while X-Ray is on. */
  const assemblyRef = useRef(1);

  useFrame((_, delta) => {
    elapsed.current += Math.min(delta, 0.1);
    const t = elapsed.current;
    const target = xrayRef.current ? 1 : 0;
    xrayAmount.current += (target - xrayAmount.current) * (1 - Math.exp(-delta * 4));
    if (Math.abs(target - xrayAmount.current) < 0.001) xrayAmount.current = target;
    const scroll = progressRef.current;
    calloutProgress.current = Math.max(scroll, xrayAmount.current);
    const opened = scroll + (Math.max(scroll, 0.85) - scroll) * xrayAmount.current;
    // On load the parts fly in and dock.
    const intro = reducedMotion ? 0 : 1 - Math.min(1, Math.max(0, (t - 0.4) / 2));
    assemblyRef.current = Math.max(opened, intro);

    if (!rig.current) return;
    const damping = 1 - Math.exp(-delta * 4.5);
    const live = reducedMotion ? 0 : 1;
    // Scroll chooses the engineering state; hover and drag let the user inspect the model.
    const targetYaw = live * (scroll * Math.PI * 1.1 + pointer.current.x * 0.12 + pointer.current.dragX * 0.72);
    const targetPitch = live * (scroll * 0.08 - pointer.current.y * 0.05 - pointer.current.dragY * 0.42);
    const targetRoll = live * (-pointer.current.x * 0.025 - pointer.current.dragX * 0.06);
    rig.current.position.y = live * (-pointer.current.dragY * 0.035);
    rig.current.rotation.y += (targetYaw - rig.current.rotation.y) * damping;
    rig.current.rotation.x += (targetPitch - rig.current.rotation.x) * damping;
    rig.current.rotation.z += (targetRoll - rig.current.rotation.z) * damping;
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
      <DroneCalloutOverlay activeRef={calloutProgress} rigRef={rig} />
      {bloomEnabled && (
        <EffectComposer multisampling={0}>
          <Bloom intensity={0.22} luminanceThreshold={1.2} luminanceSmoothing={0.18} mipmapBlur />
        </EffectComposer>
      )}
    </>
  );
}

export function DroneScene({ progressRef, scanTrigger, xrayRef }: DroneSceneProps) {
  const isMobile = useIsMobile();
  const reducedMotion = useReducedMotion();
  const modelPath = useOptionalModelPath();
  const [qualityDegraded, setQualityDegraded] = useState(false);
  const [staticAfterDecline, setStaticAfterDecline] = useState(false);

  const showStatic = isMobile || reducedMotion || staticAfterDecline || !hasWebGL();

  return (
    <div
      className="drone-canvas-frame"
      role="img"
      aria-label="SCORPIOUS_2.0 autonomous quad drone and BLDC actuator assembly, with interactive exploded view on larger screens"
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
      {isMobile && <MobileCalloutOverlay progressRef={progressRef} />}
      {!isMobile && !reducedMotion && !staticAfterDecline && hasWebGL() && (
        <Canvas
          dpr={qualityDegraded ? 1 : [1, 2]}
          camera={{ position: [4.6, 4.2, 6.4], fov: 42, near: 0.1, far: 60 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          shadows
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            opacity: showStatic ? 0 : 1,
            transition: 'opacity 650ms ease',
            pointerEvents: 'auto',
            touchAction: 'none',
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
                modelPath={modelPath}
                bloomEnabled={!qualityDegraded}
              />
            </Suspense>
          </PerformanceMonitor>
        </Canvas>
      )}
    </div>
  );
}

export default DroneScene;
