import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Eye,
  EyeOff,
  Info,
  Layers,
  RotateCcw,
  AlertTriangle,
  Box,
} from 'lucide-react';
import { GLB_URL } from '../lib/api';
import { STATUS_META, VIEW_CONFIG } from '../lib/metadata';
import type { ManifestEntry, ManifestView } from '../types/awis';

interface AWISViewerProps {
  manifest: ManifestEntry[];
  manifestError: string | null;
  activeView: ManifestView;
  onViewChange: (view: ManifestView) => void;
  selectedComponentName: string | null;
  onSelectComponent: (name: string | null) => void;
}

interface OriginalMaterialSnapshot {
  emissive: THREE.Color;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
}

interface TooltipState {
  x: number;
  y: number;
  label: string;
  statusLabel: string;
  name: string;
}

const VIEW_ORDER: ManifestView[] = ['OnBody', 'Exploded', 'Removed'];

const CAMERA_DIRS: Record<ManifestView, THREE.Vector3> = {
  OnBody: new THREE.Vector3(0.45, 0.72, 0.85).normalize(),
  Exploded: new THREE.Vector3(0.58, 0.44, 0.92).normalize(),
  Removed: new THREE.Vector3(0.42, 0.76, 0.82).normalize(),
};

const SPECIAL_STATUS_NOTES: Partial<Record<ManifestEntry['status'], { tone: 'default' | 'info'; text: string }>> = {
  research_data_channel: {
    tone: 'info',
    text: 'This element represents a research-data channel used in the simulator, not a physical sensor on the current bandage design and not an RH measurement.',
  },
  conceptual_sensor: {
    tone: 'default',
    text: 'Conceptual sensing element only. Hardware implementation and human clinical output are not validated.',
  },
  future_placeholder: {
    tone: 'default',
    text: 'Reserved structural space for potential future research. No delivery mechanism is modelled.',
  },
  context_anatomy: {
    tone: 'default',
    text: 'Illustrative anatomical context only. Does not depict real patient data or indicate human clinical validation.',
  },
};

export function AWISViewer({
  manifest,
  manifestError,
  activeView,
  onViewChange,
  selectedComponentName,
  onSelectComponent,
}: AWISViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const viewGroupsRef = useRef<Record<ManifestView, THREE.Object3D | null>>({
    OnBody: null,
    Exploded: null,
    Removed: null,
  });
  const meshMapRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const originalMatsRef = useRef<Map<string, OriginalMaterialSnapshot>>(new Map());
  const activeViewRef = useRef<ManifestView>(activeView);
  const selectedRef = useRef<string | null>(selectedComponentName);
  const hoveredRef = useRef<string | null>(null);
  const onSelectRef = useRef(onSelectComponent);
  const manifestRef = useRef<ManifestEntry[]>(manifest);

  const [glbLoading, setGlbLoading] = useState(true);
  const [glbError, setGlbError] = useState<string | null>(null);
  const [assetNote, setAssetNote] = useState<string | null>(null);
  const [meshCount, setMeshCount] = useState<number>(0);
  const [hiddenLayers, setHiddenLayers] = useState<Set<string>>(() => new Set());
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [outerXray, setOuterXray] = useState(false);

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  useEffect(() => {
    selectedRef.current = selectedComponentName;
  }, [selectedComponentName]);

  useEffect(() => {
    onSelectRef.current = onSelectComponent;
  }, [onSelectComponent]);

  useEffect(() => {
    manifestRef.current = manifest;
  }, [manifest]);

  const manifestByName = useMemo(() => {
    const map = new Map<string, ManifestEntry>();
    for (const item of manifest) {
      map.set(item.name, item);
    }
    return map;
  }, [manifest]);

  const viewComponents = useMemo(
    () => manifest.filter((item) => item.view === activeView),
    [manifest, activeView],
  );

  const viewCounts = useMemo(() => {
    const counts: Record<ManifestView, number> = {
      OnBody: 0,
      Exploded: 0,
      Removed: 0,
    };
    for (const item of manifest) {
      counts[item.view] += 1;
    }
    return counts;
  }, [manifest]);

  const selectedEntry = selectedComponentName
    ? manifestByName.get(selectedComponentName) ?? null
    : null;

  const hasWvfInCurrentView = activeView === 'Exploded';

  const frameActiveView = (view: ManifestView) => {
    const group = viewGroupsRef.current[view];
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!group || !camera || !controls) return;

    group.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z);
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    const fitHeightDistance = maxDim / (2 * Math.tan(fovRad / 2));
    const fitWidthDistance = fitHeightDistance / Math.max(camera.aspect, 0.75);
    const distance = Math.max(fitHeightDistance, fitWidthDistance) * (view === 'Exploded' ? 1.18 : 1.05);

    const dir = CAMERA_DIRS[view];
    camera.position.copy(center).addScaledVector(dir, distance);
    camera.near = Math.max(0.05, distance / 100);
    camera.far = Math.max(200, distance * 12);
    camera.updateProjectionMatrix();

    controls.target.copy(center);
    controls.minDistance = Math.max(2.5, maxDim * 0.2);
    controls.maxDistance = Math.max(60, maxDim * 4.5);
    controls.update();

    if (gridRef.current) {
      gridRef.current.position.set(center.x, box.min.y - 0.15, center.z);
    }
  };

  const applyMaterialHighlights = () => {
    const selected = selectedRef.current;
    const hovered = hoveredRef.current;

    meshMapRef.current.forEach((mesh, name) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const snap = originalMatsRef.current.get(name);
      if (!mat || !snap) return;

      const isOuterOnBody = name === 'AWIS_Outer_Layer_OnBody';
      const baseOpacity =
        outerXray && isOuterOnBody ? Math.min(snap.opacity, 0.14) : snap.opacity;
      const baseTransparent =
        outerXray && isOuterOnBody ? true : snap.transparent;

      if (name === selected) {
        mat.emissive.set('#F2C200');
        mat.emissiveIntensity = 0.58;
        mat.opacity = Math.max(baseOpacity, snap.transparent ? 0.72 : 1.0);
        mat.transparent = snap.transparent && mat.opacity < 1.0;
        mat.depthWrite = snap.depthWrite;
      } else if (name === hovered) {
        mat.emissive.set('#F2C200');
        mat.emissiveIntensity = 0.30;
        mat.opacity = Math.max(baseOpacity, snap.transparent ? 0.55 : 1.0);
        mat.transparent = baseTransparent;
        mat.depthWrite = snap.depthWrite;
      } else {
        mat.emissive.copy(snap.emissive);
        mat.emissiveIntensity = snap.emissiveIntensity;
        mat.opacity = baseOpacity;
        mat.transparent = baseTransparent;
        mat.depthWrite = outerXray && isOuterOnBody ? false : snap.depthWrite;
      }
      mat.needsUpdate = true;
    });
  };

  // Initialize Three.js scene and load GLB once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 520;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#f4f4f0');
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 300);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.45;

    // Bright, crisp scientific studio lighting
    const hemiLight = new THREE.HemisphereLight('#ffffff', '#e4e2da', 1.1);
    hemiLight.position.set(0, 30, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fffdf8', 1.35);
    keyLight.position.set(14, 24, 18);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#eef4f8', 0.65);
    fillLight.position.set(-16, 10, -12);
    scene.add(fillLight);

    const grid = new THREE.GridHelper(48, 48, '#d4d4cc', '#e5e5de');
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    for (const gm of gridMats) {
      gm.transparent = true;
      gm.opacity = 0.65;
    }
    scene.add(grid);
    gridRef.current = grid;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI * 0.92;
    controlsRef.current = controls;

    // Load GLB model
    const loader = new GLTFLoader();
    let cancelled = false;

    loader.load(
      GLB_URL,
      (gltf) => {
        if (cancelled) return;

        const root = gltf.scene;
        const assetExtras = (gltf.asset as { extras?: { note?: string } })?.extras;
        if (assetExtras?.note) {
          setAssetNote(assetExtras.note);
        }

        const groups: Record<ManifestView, THREE.Object3D | null> = {
          OnBody: root.getObjectByName(VIEW_CONFIG.OnBody.nodeName) ?? null,
          Exploded: root.getObjectByName(VIEW_CONFIG.Exploded.nodeName) ?? null,
          Removed: root.getObjectByName(VIEW_CONFIG.Removed.nodeName) ?? null,
        };
        viewGroupsRef.current = groups;

        let count = 0;
        const meshMap = new Map<string, THREE.Mesh>();
        const origMats = new Map<string, OriginalMaterialSnapshot>();

        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            count += 1;
            const nodeName = obj.name || obj.parent?.name || `mesh_${count}`;
            if (obj.material && !Array.isArray(obj.material)) {
              const cloned = obj.material.clone() as THREE.MeshStandardMaterial;
              // Improve visual sorting for translucent film layers and wound decal
              if (nodeName.includes('Wound_')) {
                cloned.transparent = true;
                cloned.depthWrite = false;
                obj.renderOrder = 2;
              } else if (nodeName.includes('Contact_Layer')) {
                obj.renderOrder = 3;
                cloned.depthWrite = false;
              } else if (nodeName.includes('Sensor_Layer')) {
                obj.renderOrder = 4;
                cloned.depthWrite = false;
              } else if (nodeName.includes('Absorbent_Pad')) {
                obj.renderOrder = 5;
              } else if (nodeName.includes('Outer_Layer')) {
                obj.renderOrder = 8;
                cloned.depthWrite = false;
              } else if (nodeName.includes('Drug_Delivery_Reserved')) {
                obj.renderOrder = 6;
                cloned.depthWrite = false;
              } else if (nodeName.includes('Water_Vapor_Flux_Channel')) {
                obj.renderOrder = 7;
              }

              obj.material = cloned;
              origMats.set(nodeName, {
                emissive: cloned.emissive ? cloned.emissive.clone() : new THREE.Color('#000000'),
                emissiveIntensity: cloned.emissiveIntensity ?? 0,
                opacity: cloned.opacity ?? 1,
                transparent: cloned.transparent ?? false,
                depthWrite: cloned.depthWrite ?? true,
              });
            }
            meshMap.set(nodeName, obj);
          }
        });

        meshMapRef.current = meshMap;
        originalMatsRef.current = origMats;
        setMeshCount(count);

        scene.add(root);

        // Apply initial visibility
        for (const view of VIEW_ORDER) {
          const g = groups[view];
          if (g) g.visible = view === activeViewRef.current;
        }

        frameActiveView(activeViewRef.current);
        applyMaterialHighlights();
        setGlbLoading(false);
        setGlbError(null);
      },
      undefined,
      () => {
        if (cancelled) return;
        setGlbLoading(false);
        setGlbError(
          'Could not load assets/spline/AWIS_1_0.glb. Confirm the asset server middleware is active.',
        );
      },
    );

    // Raycasting for hover and click selection
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos: { x: number; y: number } | null = null;

    const getHitMesh = (clientX: number, clientY: number): THREE.Mesh | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

      const activeGroup = viewGroupsRef.current[activeViewRef.current];
      if (!activeGroup) return null;

      raycaster.setFromCamera(pointer, camera);
      const targets: THREE.Object3D[] = [];
      activeGroup.traverse((child) => {
        if (child instanceof THREE.Mesh && child.visible) {
          targets.push(child);
        }
      });

      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length === 0) return null;
      return hits[0].object as THREE.Mesh;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const hit = getHitMesh(e.clientX, e.clientY);
      const hitName = hit ? hit.name || null : null;

      if (hoveredRef.current !== hitName) {
        hoveredRef.current = hitName;
        applyMaterialHighlights();
      }

      if (hitName) {
        renderer.domElement.style.cursor = 'pointer';
        const rect = container.getBoundingClientRect();
        const entry = manifestRef.current.find((m) => m.name === hitName);
        setTooltip({
          x: Math.min(rect.width - 210, e.clientX - rect.left + 14),
          y: Math.max(10, e.clientY - rect.top - 10),
          label: entry?.label ?? hitName,
          statusLabel: entry ? STATUS_META[entry.status].label : 'Model Part',
          name: hitName,
        });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setTooltip(null);
      }
    };

    const handlePointerLeave = () => {
      hoveredRef.current = null;
      setTooltip(null);
      applyMaterialHighlights();
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!pointerDownPos) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      pointerDownPos = null;
      if (dist > 5) return; // Was an orbit drag, not a click

      const hit = getHitMesh(e.clientX, e.clientY);
      if (hit && hit.name) {
        onSelectRef.current(hit.name);
      } else {
        onSelectRef.current(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Intentionally initialize WebGL scene once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch active view group visibility and re-frame camera
  useEffect(() => {
    for (const view of VIEW_ORDER) {
      const group = viewGroupsRef.current[view];
      if (group) {
        group.visible = view === activeView;
      }
    }
    setTooltip(null);
    hoveredRef.current = null;
    if (!glbLoading) {
      frameActiveView(activeView);
      applyMaterialHighlights();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeView, glbLoading]);

  // Update layer visibility
  useEffect(() => {
    meshMapRef.current.forEach((mesh, name) => {
      mesh.visible = !hiddenLayers.has(name);
    });
  }, [hiddenLayers, glbLoading]);

  // Update selection and X-ray highlight
  useEffect(() => {
    applyMaterialHighlights();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedComponentName, outerXray, glbLoading]);

  const toggleLayerVisibility = (name: string) => {
    setHiddenLayers((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };

  const handleViewSwitch = (nextView: ManifestView) => {
    if (nextView === activeView) return;
    // Try to keep the equivalent base_component selected across views
    if (selectedEntry) {
      const match = manifest.find(
        (item) => item.view === nextView && item.base_component === selectedEntry.base_component,
      );
      onSelectComponent(match ? match.name : null);
    }
    onViewChange(nextView);
  };

  const hiddenInCurrentView = viewComponents.filter((c) => hiddenLayers.has(c.name)).length;

  return (
    <div className="viewer-workspace">
      {/* Main 3D Viewport */}
      <section className="viewport-panel" aria-label="AWIS 1.0 3D Model Viewer">
        <div className="viewport-toolbar">
          <div className="view-switcher" role="tablist" aria-label="3D Model View">
            {VIEW_ORDER.map((view) => (
              <button
                key={view}
                type="button"
                role="tab"
                aria-selected={activeView === view}
                className={`view-btn ${activeView === view ? 'active' : ''}`}
                onClick={() => handleViewSwitch(view)}
              >
                {VIEW_CONFIG[view].shortLabel}
                <span className="view-btn-count">{viewCounts[view]}</span>
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            {activeView === 'OnBody' && (
              <button
                type="button"
                className={`btn btn-sm ${outerXray ? 'btn-primary' : ''}`}
                onClick={() => setOuterXray((v) => !v)}
                title="Make outer film translucent to inspect internal conceptual sensors"
              >
                <Layers size={13} />
                Outer Film: {outerXray ? 'Ghost' : 'Normal'}
              </button>
            )}
            {hiddenInCurrentView > 0 && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  setHiddenLayers((prev) => {
                    const next = new Set(prev);
                    for (const item of viewComponents) next.delete(item.name);
                    return next;
                  })
                }
              >
                <Eye size={13} />
                Show All ({hiddenInCurrentView} hidden)
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => frameActiveView(activeView)}
              title="Reset camera angle for the current view"
            >
              <RotateCcw size={13} />
              Reset View
            </button>
          </div>
        </div>

        <div className="viewport-canvas-wrap" ref={containerRef}>
          {tooltip && (
            <div
              className="viewport-tooltip"
              style={{ left: tooltip.x, top: tooltip.y }}
            >
              <div className="viewport-tooltip-label">{tooltip.label}</div>
              <div className="viewport-tooltip-meta">
                {tooltip.statusLabel} · {tooltip.name}
              </div>
            </div>
          )}

          {!glbLoading && !glbError && (
            <>
              <div className="viewport-overlay-tr">
                <div style={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#141411' }}>
                  {VIEW_CONFIG[activeView].label}
                </div>
                <div style={{ marginTop: 2 }}>{VIEW_CONFIG[activeView].description}</div>
              </div>

              <div className="viewport-overlay-bl">
                <span>GLB: AWIS_1_0.glb</span>
                <span>·</span>
                <span>{meshCount} meshes</span>
                <span>·</span>
                <span>1 unit = 1 cm (illustrative)</span>
              </div>
            </>
          )}

          {glbLoading && (
            <div className="viewport-loading">
              <Box size={20} />
              <div>Loading AWIS_1_0.glb ({activeView} view)…</div>
            </div>
          )}

          {glbError && (
            <div className="viewport-error">
              <AlertTriangle size={22} color="#a42c28" />
              <div style={{ maxWidth: 420, color: '#a42c28', fontWeight: 500 }}>{glbError}</div>
            </div>
          )}
        </div>

        <div className="viewport-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Info size={13} color="#707068" />
            <span>
              Drag to orbit · Scroll to zoom · Click any component to inspect its manifest metadata.
            </span>
          </div>
          {!hasWvfInCurrentView ? (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => handleViewSwitch('Exploded')}
            >
              Inspect WVF data glyph in Exploded View
            </button>
          ) : (
            <span className="tag status-data-channel">
              WVF Glyph = Research Data Channel (Not Physical Sensor)
            </span>
          )}
        </div>
        {assetNote && (
          <div
            style={{
              padding: '7px 14px',
              borderTop: '1px solid #e2e2dc',
              background: '#ffffff',
              fontSize: 11,
              color: '#5c5c54',
            }}
          >
            <strong style={{ color: '#141411' }}>Asset metadata note:</strong> {assetNote}
          </div>
        )}
      </section>

      {/* Right Column: Component Inspector + Manifest Layer List */}
      <aside className="inspector-column" aria-label="Component Inspector">
        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">Component Inspector</div>
            {selectedEntry && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onSelectComponent(null)}
              >
                Clear
              </button>
            )}
          </div>
          <div className="panel-body">
            {manifestError && (
              <div className="callout callout-danger" style={{ marginBottom: 10 }}>
                Manifest error: {manifestError}
              </div>
            )}

            {!selectedEntry ? (
              <div className="inspector-detail-empty">
                Select a component directly in the 3D scene or from the manifest list below to
                view its technical name, function, and development status.
              </div>
            ) : (
              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2 }}>
                      {selectedEntry.label}
                    </div>
                    <div className="mono" style={{ fontSize: 11, color: '#707068', marginTop: 2 }}>
                      {selectedEntry.name}
                    </div>
                  </div>
                  <span className={`tag ${STATUS_META[selectedEntry.status].className}`}>
                    {STATUS_META[selectedEntry.status].label}
                  </span>
                </div>

                <dl className="inspector-kv" style={{ margin: 0 }}>
                  <dt>View</dt>
                  <dd className="mono">{selectedEntry.view}</dd>
                  <dt>Base ID</dt>
                  <dd className="mono">{selectedEntry.base_component}</dd>
                  <dt>Status Key</dt>
                  <dd className="mono">{selectedEntry.status}</dd>
                  <dt>Function</dt>
                  <dd>{selectedEntry.function}</dd>
                </dl>

                {SPECIAL_STATUS_NOTES[selectedEntry.status] && (
                  <div
                    className={`callout ${
                      SPECIAL_STATUS_NOTES[selectedEntry.status]?.tone === 'info'
                        ? 'callout-info'
                        : ''
                    }`}
                    style={{ marginTop: 10 }}
                  >
                    {SPECIAL_STATUS_NOTES[selectedEntry.status]?.text}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div className="panel-title">
              Manifest Components · {VIEW_CONFIG[activeView].shortLabel}
            </div>
            <span className="mono" style={{ fontSize: 11, color: '#707068' }}>
              {viewComponents.length} items
            </span>
          </div>
          <div className="component-list" role="list">
            {viewComponents.map((entry) => {
              const isSelected = selectedComponentName === entry.name;
              const isHidden = hiddenLayers.has(entry.name);
              return (
                <div
                  key={entry.name}
                  role="listitem"
                  className={`component-row ${isSelected ? 'selected' : ''}`}
                  style={{ opacity: isHidden ? 0.55 : 1, cursor: 'pointer' }}
                  onClick={() => onSelectComponent(entry.name)}
                >
                  <div className="component-row-main">
                    <span className="component-row-label">{entry.label}</span>
                    <span className="component-row-name">{entry.name}</span>
                  </div>
                  <div className="component-row-actions">
                    <span className={`tag ${STATUS_META[entry.status].className}`}>
                      {STATUS_META[entry.status].label}
                    </span>
                    <button
                      type="button"
                      className={`eye-btn ${isHidden ? 'hidden-layer' : ''}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLayerVisibility(entry.name);
                      }}
                      title={isHidden ? 'Show layer in 3D view' : 'Hide layer in 3D view'}
                      aria-label={isHidden ? `Show ${entry.label}` : `Hide ${entry.label}`}
                    >
                      {isHidden ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div
            style={{
              padding: '8px 12px',
              background: '#fafaf7',
              borderTop: '1px solid #e2e2dc',
              fontSize: 10.5,
              color: '#707068',
            }}
          >
            Source of truth: <span className="mono">assets/spline/AWIS_1_0_component_manifest.json</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
