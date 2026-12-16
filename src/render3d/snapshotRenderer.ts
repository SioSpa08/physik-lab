import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ACCENTS, type AccentToken } from '../design/tokens';
import type {
  ExperimentSnapshot,
  PrimitiveKind,
  ProceduralGeometryParams,
  SceneBody3D,
  Vec3,
  Vector3D,
  WaveSurface3D,
} from '../physics/simulations/types';
import type { VisualLayersState } from '../state/store';
import { HERO_REGISTRY, type HeroAssetSpec } from '../labs/heroRegistry';
import { loadHeroModel } from './assetLoader';
import type { MaterialRegistry } from './materials';

export interface ActiveVectorLabel {
  id: string;
  label: string;
  accent: AccentToken;
  worldPos: Vec3;
  layer: 'forceVectors' | 'fieldVectors' | 'kinematicVectors';
  description?: string;
  formula?: string;
  magnitudeText?: string;
}

const DEFAULT_LAYERS: VisualLayersState = {
  detailLevel: 'standard',
  cutawayMode: 'auto',
  cutawaySlice: 0,
  showForces: true,
  showFields: true,
  showKinematics: true,
  showTrajectories: true,
  showMicro: true,
  showMeasuring: true,
  showVectorLabels: true,
  showAnnotations: true,
  showLegend: true,
  hiddenVectorIds: [],
};

function inferVectorLayer(vec: Vector3D): 'forceVectors' | 'fieldVectors' | 'kinematicVectors' {
  if (vec.layer) return vec.layer;
  if (vec.accent === 'electric' || vec.accent === 'magnetic') return 'fieldVectors';
  if (vec.accent === 'motion') return 'kinematicVectors';
  return 'forceVectors';
}

function isBodyVisibleByLayer(body: SceneBody3D, layers: VisualLayersState): boolean {
  const layer = body.layer;
  if (!layer || layer === 'apparatus') return true;
  if (layer === 'housing') return layers.cutawayMode !== 'hidden';
  if (layer === 'micro') return layers.showMicro;
  if (layer === 'measuring') return layers.showMeasuring;
  if (layer === 'fieldVectors') return layers.showFields;
  if (layer === 'forceVectors') return layers.showForces;
  if (layer === 'kinematicVectors') return layers.showKinematics;
  if (layer === 'trajectory') return layers.showTrajectories;
  return true;
}

/**
 * Pure 3D Snapshot Renderer with cached procedural laboratory geometries,
 * granular layer filtering, and proximity-based automatic cutaway transparency.
 * ZERO physics formulas and ZERO direct THREE material constructions (100% MaterialRegistry).
 */
export class SnapshotRenderer {
  private readonly root: THREE.Group;
  private readonly materials: MaterialRegistry;
  private readonly baseGeometries: Record<
    'box' | 'sphere' | 'cylinder' | 'cone' | 'torus' | 'ring' | 'plane' | 'disc',
    THREE.BufferGeometry
  >;
  private readonly proceduralCache = new Map<string, THREE.BufferGeometry>();
  private readonly boxCache = new Map<string, { geom: THREE.BufferGeometry; qx: number; qy: number; qz: number }>();

  private meshPool = new Map<string, THREE.Mesh>();
  private arrowPool = new Map<string, { group: THREE.Group; shaft: THREE.Mesh; head: THREE.Mesh; progress: number }>();
  private linePool = new Map<string, THREE.Line>();
  private beamGlowPool = new Map<string, { mesh: THREE.Mesh; sig: string }>();
  private heroModels = new Map<string, { group: THREE.Group | null; loading: boolean; spec: HeroAssetSpec }>();
  private activeHeroExpId: string | null = null;
  private readonly onHeroLoaded?: () => void;
  private lastSyncMs = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly rayNdc = new THREE.Vector2();

  private waveMesh: THREE.Mesh | null = null;
  private cfdMesh: THREE.Mesh | null = null;
  private cfdTexture: THREE.CanvasTexture | null = null;
  private gpuFluidMod: typeof import('../vis2d/gpuFluid2d') | null = null;
  private gpuFluidPromise: Promise<void> | null = null;
  private waveSig = '';
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpFocus = new THREE.Vector3();
  private readonly colorCrest = new THREE.Color(ACCENTS.magnetic.hex);
  private readonly colorTrough = new THREE.Color(ACCENTS.electric.hex);
  private readonly colorCalm = new THREE.Color('#141c28');

  constructor(root: THREE.Group, materials: MaterialRegistry, onHeroLoaded?: () => void) {
    this.root = root;
    this.materials = materials;
    this.onHeroLoaded = onHeroLoaded;

    // Precision CNC-turned chamfered cylinder profile (flat caps + crisp 45° beveled shoulders!)
    const cylProfile = [
      new THREE.Vector2(0.0, -0.5),
      new THREE.Vector2(0.94, -0.5),
      new THREE.Vector2(0.955, -0.498),
      new THREE.Vector2(0.998, -0.472),
      new THREE.Vector2(1.0, -0.455),
      new THREE.Vector2(1.0, 0.455),
      new THREE.Vector2(0.998, 0.472),
      new THREE.Vector2(0.955, 0.498),
      new THREE.Vector2(0.94, 0.5),
      new THREE.Vector2(0.0, 0.5),
    ];
    const isLite =
      typeof window !== 'undefined' &&
      ((window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
        (navigator.maxTouchPoints ?? 0) > 1 ||
        window.innerWidth <= 1194);

    const machinedCyl = new THREE.LatheGeometry(cylProfile, isLite ? 24 : 44);
    machinedCyl.computeVertexNormals();

    this.baseGeometries = {
      box: new RoundedBoxGeometry(1, 1, 1, isLite ? 1 : 3, 0.055),
      sphere: new THREE.SphereGeometry(1, isLite ? 20 : 36, isLite ? 14 : 24),
      cylinder: machinedCyl,
      cone: new THREE.ConeGeometry(1, 1, isLite ? 18 : 32),
      torus: new THREE.TorusGeometry(1, 0.085, isLite ? 12 : 20, isLite ? 36 : 64),
      ring: new THREE.RingGeometry(0.68, 1, isLite ? 28 : 48),
      plane: new THREE.PlaneGeometry(1, 1),
      disc: new THREE.CircleGeometry(1, 48),
    };
  }

  private getBeveledBox(sx: number, sy: number, sz: number): {
    geom: THREE.BufferGeometry;
    qx: number;
    qy: number;
    qz: number;
    sig: string;
  } {
    const q = (v: number) => {
      const av = Math.max(0.015, Math.abs(v));
      if (av < 0.2) return Math.round(av * 50) / 50;
      if (av < 1.5) return Math.round(av * 10) / 10;
      return Math.round(av * 4) / 4;
    };
    const qx = q(sx);
    const qy = q(sy);
    const qz = q(sz);
    const sig = `${qx}x${qy}x${qz}`;
    const hit = this.boxCache.get(sig);
    if (hit) return { ...hit, sig };

    // Prevent unbounded growth for continuously animating boxes
    if (this.boxCache.size >= 180) {
      return { geom: this.baseGeometries.box, qx: 1, qy: 1, qz: 1, sig: 'unit' };
    }
    const minDim = Math.min(qx, qy, qz);
    const bevel = Math.min(0.044, Math.max(0.005, minDim * 0.15));
    const geom = new RoundedBoxGeometry(qx, qy, qz, 3, bevel);
    const entry = { geom, qx, qy, qz };
    this.boxCache.set(sig, entry);
    return { ...entry, sig };
  }

  private getGeometry(kind: PrimitiveKind, geo?: ProceduralGeometryParams): THREE.BufferGeometry {
    if (
      kind === 'box' ||
      kind === 'sphere' ||
      kind === 'cylinder' ||
      kind === 'cone' ||
      kind === 'torus' ||
      kind === 'ring' ||
      kind === 'plane' ||
      kind === 'disc'
    ) {
      return this.baseGeometries[kind];
    }

    if (kind === 'helix') {
      const turns = Math.max(1, Math.min(28, Math.round(geo?.turns ?? 8)));
      const tubeR = Math.max(0.006, Math.min(0.28, Number((geo?.tubeRadius ?? 0.075).toFixed(3))));
      const key = `helix:${turns}:${tubeR}`;
      let g = this.proceduralCache.get(key);
      if (!g) {
        const pts: THREE.Vector3[] = [];
        const samples = turns * 36;
        for (let i = 0; i <= samples; i++) {
          const u = i / samples;
          const angle = u * turns * Math.PI * 2;
          const y = u - 0.5;
          pts.push(new THREE.Vector3(Math.cos(angle), y, Math.sin(angle)));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        g = new THREE.TubeGeometry(curve, samples, tubeR, 12, false);
        this.proceduralCache.set(key, g);
      }
      return g;
    }

    if (kind === 'hollowCylinder') {
      const innerR = Math.max(0.15, Math.min(0.96, Number((geo?.innerRadius ?? 0.88).toFixed(2))));
      const cutaway = Boolean(geo?.cutaway);
      const key = `hollowCyl:${innerR}:${cutaway ? 'cut' : 'full'}`;
      let g = this.proceduralCache.get(key);
      if (!g) {
        const wall = Math.max(0.01, (1.0 - innerR) * 0.22);
        const profile = [
          new THREE.Vector2(innerR + wall, -0.5),
          new THREE.Vector2(1.0 - wall, -0.5),
          new THREE.Vector2(1.0, -0.475),
          new THREE.Vector2(1.0, 0.475),
          new THREE.Vector2(1.0 - wall, 0.5),
          new THREE.Vector2(innerR + wall, 0.5),
          new THREE.Vector2(innerR, 0.475),
          new THREE.Vector2(innerR, -0.475),
          new THREE.Vector2(innerR + wall, -0.5),
        ];
        g = cutaway
          ? new THREE.LatheGeometry(profile, 44, Math.PI * 0.35, Math.PI * 1.3)
          : new THREE.LatheGeometry(profile, 48);
        g.computeVertexNormals();
        this.proceduralCache.set(key, g);
      }
      return g;
    }

    if (kind === 'apertureDisk') {
      const innerR = Math.max(0.08, Math.min(0.88, Number((geo?.innerRadius ?? 0.24).toFixed(2))));
      const key = `aperture:${innerR}`;
      let g = this.proceduralCache.get(key);
      if (!g) {
        const lip = Math.min(0.035, (1.0 - innerR) * 0.14);
        const profile = [
          new THREE.Vector2(innerR + lip, -0.5),
          new THREE.Vector2(1.0 - lip, -0.5),
          new THREE.Vector2(1.0, -0.42),
          new THREE.Vector2(1.0, 0.42),
          new THREE.Vector2(1.0 - lip, 0.5),
          new THREE.Vector2(innerR + lip, 0.5),
          new THREE.Vector2(innerR, 0.42),
          new THREE.Vector2(innerR, -0.42),
          new THREE.Vector2(innerR + lip, -0.5),
        ];
        g = new THREE.LatheGeometry(profile, 48);
        g.computeVertexNormals();
        this.proceduralCache.set(key, g);
      }
      return g;
    }

    // 'dome': hemisphere / vacuum faceplate cap
    const arc = Math.max(0.15, Math.min(0.95, Number((geo?.arc ?? 0.5).toFixed(2))));
    const key = `dome:${arc}`;
    let g = this.proceduralCache.get(key);
    if (!g) {
      g = new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * arc);
      this.proceduralCache.set(key, g);
    }
    return g;
  }

  private resolveBodyMaterial(
    body: SceneBody3D,
    layers: VisualLayersState,
    cameraPos?: THREE.Vector3
  ): THREE.Material {
    if (typeof body.spectralNm === 'number') {
      return this.materials.spectral(body.spectralNm);
    }

    const base = this.materials.get(body.material);
    const baseOp = 'opacity' in base && typeof base.opacity === 'number' ? base.opacity : 1.0;
    let targetOp = typeof body.opacity === 'number' ? body.opacity : baseOp;

    const isHousing =
      body.layer === 'housing' ||
      body.material === 'labGlass' ||
      body.material === 'labGlassRim' ||
      Boolean(body.autoFade);
    if (isHousing) {
      if (layers.cutawayMode === 'transparent') {
        const floorOp = body.material === 'labGlassRim' ? 0.24 : body.material === 'labGlass' ? 0.11 : 0.2;
        targetOp = Math.min(targetOp, floorOp);
      } else if (layers.cutawayMode === 'auto' && cameraPos) {
        if (body.autoFade) {
          this.tmpFocus.set(
            body.autoFade.focusPoint[0],
            body.autoFade.focusPoint[1],
            body.autoFade.focusPoint[2]
          );
          const dist = cameraPos.distanceTo(this.tmpFocus);
          if (dist < body.autoFade.farDist) {
            const frac = THREE.MathUtils.clamp(
              (dist - body.autoFade.nearDist) / Math.max(0.1, body.autoFade.farDist - body.autoFade.nearDist),
              0,
              1
            );
            // Keep subtle glass/rim silhouette perceivable even at close macro zoom!
            const safeMin =
              body.material === 'labGlassRim'
                ? Math.max(0.22, body.autoFade.minOpacity)
                : body.material === 'labGlass'
                  ? Math.max(0.1, body.autoFade.minOpacity)
                  : Math.max(0.12, body.autoFade.minOpacity);
            const faded = safeMin + frac * (baseOp - safeMin);
            targetOp = Math.min(targetOp, faded);
          }
        } else if (body.layer === 'housing' || body.material === 'labGlass' || body.material === 'labGlassRim') {
          this.tmpFocus.set(body.position[0], body.position[1], body.position[2]);
          const dist = cameraPos.distanceTo(this.tmpFocus);
          if (dist < 4.5) {
            const frac = THREE.MathUtils.clamp((dist - 1.2) / 3.3, 0, 1);
            const minOp = body.material === 'labGlassRim' ? 0.24 : body.material === 'labGlass' ? 0.1 : 0.16;
            targetOp = Math.min(targetOp, minOp + frac * (baseOp - minOp));
          }
        }
      }
    }

    if (targetOp < baseOp - 0.03) {
      return this.materials.getWithOpacity(body.material, targetOp);
    }
    return base;
  }

  public sync(
    snapshot: ExperimentSnapshot,
    layers: VisualLayersState = DEFAULT_LAYERS,
    cameraPos?: THREE.Vector3,
    selectedVectorId: string | null = null
  ): ActiveVectorLabel[] {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dtAnim = this.lastSyncMs > 0 ? Math.min(0.08, Math.max(0.008, (nowMs - this.lastSyncMs) / 1000)) : 0.016;
    this.lastSyncMs = nowMs;

    // 0. Optional Blender-authored Hero Asset Bridge (non-blocking, zero-change fallback if absent)
    const heroSpec = HERO_REGISTRY[snapshot.experimentId];
    let activeHeroGroup: THREE.Group | null = null;
    if (heroSpec) {
      let entry = this.heroModels.get(snapshot.experimentId);
      if (!entry) {
        entry = { group: null, loading: true, spec: heroSpec };
        this.heroModels.set(snapshot.experimentId, entry);
        void loadHeroModel(heroSpec.modelFile, heroSpec.glassNodes).then((grp) => {
          if (grp) {
            grp.visible = this.activeHeroExpId === snapshot.experimentId;
            this.root.add(grp);
            this.onHeroLoaded?.();
          }
          entry!.group = grp;
          entry!.loading = false;
        });
      }
      if (this.activeHeroExpId !== snapshot.experimentId) {
        for (const [id, item] of this.heroModels) {
          if (item.group) item.group.visible = id === snapshot.experimentId;
        }
        this.activeHeroExpId = snapshot.experimentId;
      }
      activeHeroGroup = entry.group;
      if (activeHeroGroup) {
        activeHeroGroup.visible = true;
        this.syncHeroAssetNodes(activeHeroGroup, heroSpec, snapshot, layers, cameraPos);
      }
    } else if (this.activeHeroExpId) {
      for (const item of this.heroModels.values()) {
        if (item.group) item.group.visible = false;
      }
      this.activeHeroExpId = null;
    }

    // 1. Bodies
    const activeBodyKeys = new Set<string>();
    for (const body of snapshot.bodies) {
      if (
        activeHeroGroup &&
        heroSpec?.hideProceduralPrefixes.some((pref) => body.id.startsWith(pref))
      ) {
        continue;
      }
      if (!isBodyVisibleByLayer(body, layers)) continue;
      const geoSig = body.geo
        ? `${body.geo.turns ?? ''}_${body.geo.tubeRadius ?? ''}_${body.geo.innerRadius ?? ''}_${body.geo.arc ?? ''}_${body.geo.cutaway ? 'c' : ''}`
        : '';
      const key = `${body.kind}:${geoSig}:${body.id}`;
      activeBodyKeys.add(key);

      let mesh = this.meshPool.get(key);
      if (!mesh) {
        const geom = this.getGeometry(body.kind, body.geo);
        mesh = new THREE.Mesh(geom, this.materials.get(body.material));
        const isTranslucent =
          body.material === 'labGlass' ||
          body.material === 'labGlassRim' ||
          body.material === 'plasmaGlow' ||
          body.material === 'dielectricGlass' ||
          body.material === 'phosphorGlowCore' ||
          body.material === 'phosphorGlowHalo' ||
          body.material.startsWith('translucent:') ||
          body.layer === 'housing';
        mesh.castShadow = body.castShadow ?? !isTranslucent;
        mesh.receiveShadow = !isTranslucent;
        mesh.renderOrder =
          body.material === 'phosphorGlowCore' || body.material === 'phosphorGlowHalo'
            ? 6
            : body.material === 'labGlassRim'
              ? 5
              : isTranslucent
                ? 4
                : 1;
        this.root.add(mesh);
        this.meshPool.set(key, mesh);
      }

      mesh.visible = true;
      mesh.position.set(body.position[0], body.position[1], body.position[2]);
      if (body.rotation) {
        mesh.rotation.set(body.rotation[0], body.rotation[1], body.rotation[2]);
      } else {
        mesh.rotation.set(0, 0, 0);
      }
      if (body.kind === 'box') {
        const bev = this.getBeveledBox(body.scale[0], body.scale[1], body.scale[2]);
        if (mesh.userData.boxSig !== bev.sig) {
          mesh.geometry = bev.geom;
          mesh.userData.boxSig = bev.sig;
        }
        mesh.scale.set(body.scale[0] / bev.qx, body.scale[1] / bev.qy, body.scale[2] / bev.qz);
      } else {
        mesh.scale.set(body.scale[0], body.scale[1], body.scale[2]);
      }
      mesh.material = this.resolveBodyMaterial(body, layers, cameraPos);
    }

    for (const [key, mesh] of this.meshPool) {
      if (!activeBodyKeys.has(key)) {
        mesh.visible = false;
      }
    }

    // 2. Vectors (Sleek, smoothly flowing-in, individually clickable & toggleable 3D arrows)
    const activeVecKeys = new Set<string>();
    const activeLabels: ActiveVectorLabel[] = [];
    const hiddenSet = new Set(layers.hiddenVectorIds ?? []);

    for (const vec of snapshot.vectors) {
      if (vec.length < 0.03) continue;
      if (vec.detailOnly && layers.detailLevel !== 'maximal') continue;
      if (hiddenSet.has(vec.id)) continue;
      const vLayer = inferVectorLayer(vec);
      if (vLayer === 'forceVectors' && !layers.showForces) continue;
      if (vLayer === 'fieldVectors' && !layers.showFields) continue;
      if (vLayer === 'kinematicVectors' && !layers.showKinematics) continue;

      activeVecKeys.add(vec.id);

      let entry = this.arrowPool.get(vec.id);
      if (!entry) {
        const group = new THREE.Group();
        const shaft = new THREE.Mesh(this.baseGeometries.cylinder, this.materials.get(`accent:${vec.accent}`));
        const head = new THREE.Mesh(this.baseGeometries.cone, this.materials.get(`glow:${vec.accent}`));
        shaft.userData.vectorId = vec.id;
        head.userData.vectorId = vec.id;
        shaft.renderOrder = 3;
        head.renderOrder = 3;
        group.add(shaft, head);
        this.root.add(group);
        entry = { group, shaft, head, progress: 0.04 };
        this.arrowPool.set(vec.id, entry);
      }

      if (!entry.group.visible) {
        // Freshly appearing -> flow in smoothly from origin!
        entry.progress = 0.04;
      } else {
        entry.progress = Math.min(1, entry.progress + dtAnim * 4.2);
      }
      const easeOut = 1 - Math.pow(1 - entry.progress, 3);

      this.tmpDir.set(vec.dir[0], vec.dir[1], vec.dir[2]);
      if (this.tmpDir.lengthSq() < 1e-8) {
        entry.group.visible = false;
        continue;
      }
      this.tmpDir.normalize();
      this.tmpQuat.setFromUnitVectors(this.upAxis, this.tmpDir);

      const isSelected = selectedVectorId === vec.id;
      const thick = (vec.thickness ?? (vLayer === 'fieldVectors' ? 0.78 : 1.0)) * (isSelected ? 1.4 : 1.0);
      const curLen = vec.length * easeOut;
      const headLen = Math.min(0.155 * thick, curLen * 0.28);
      const shaftLen = Math.max(0.02, curLen - headLen);
      const shaftR = 0.0115 * thick;
      const headR = 0.032 * thick;

      entry.group.visible = true;
      entry.group.position.set(vec.origin[0], vec.origin[1], vec.origin[2]);
      entry.group.quaternion.copy(this.tmpQuat);

      entry.shaft.scale.set(shaftR, shaftLen, shaftR);
      entry.shaft.position.set(0, shaftLen * 0.5, 0);
      entry.shaft.material = this.materials.get(isSelected ? `glow:${vec.accent}` : `accent:${vec.accent}`);

      entry.head.scale.set(headR, headLen, headR);
      entry.head.position.set(0, shaftLen + headLen * 0.5, 0);
      entry.head.material = this.materials.get(`glow:${vec.accent}`);

      if (vec.label && layers.showVectorLabels && easeOut > 0.35) {
        activeLabels.push({
          id: vec.id,
          label: vec.label,
          accent: vec.accent,
          layer: vLayer,
          description: vec.description,
          formula: vec.formula,
          magnitudeText: vec.magnitudeText,
          worldPos: [
            vec.origin[0] + this.tmpDir.x * (curLen + 0.14),
            vec.origin[1] + this.tmpDir.y * (curLen + 0.14),
            vec.origin[2] + this.tmpDir.z * (curLen + 0.14),
          ],
        });
      }
    }

    for (const [key, entry] of this.arrowPool) {
      if (!activeVecKeys.has(key)) {
        entry.group.visible = false;
        entry.progress = 0.04;
      }
    }

    // 3. Trails (field lines, rays, particle trajectories, reticles)
    const activeLineKeys = new Set<string>();
    for (const trail of snapshot.trails) {
      if (trail.points.length < 2) continue;
      if (trail.detailOnly && layers.detailLevel !== 'maximal') continue;
      const tLayer = trail.layer ?? 'trajectory';
      if (tLayer === 'trajectory' && !layers.showTrajectories) continue;
      if (tLayer === 'fieldVectors' && !layers.showFields) continue;
      if (tLayer === 'measuring' && !layers.showMeasuring) continue;

      activeLineKeys.add(trail.id);

      let line = this.linePool.get(trail.id);
      if (!line) {
        const geom = new THREE.BufferGeometry();
        line = new THREE.Line(geom, this.materials.line(trail.accent));
        line.renderOrder = 2;
        this.root.add(line);
        this.linePool.set(trail.id, line);
      }

      const needed = trail.points.length * 3;
      let attr = line.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!attr || attr.array.length !== needed) {
        attr = new THREE.BufferAttribute(new Float32Array(needed), 3);
        line.geometry.setAttribute('position', attr);
      }
      const arr = attr.array as Float32Array;
      for (let i = 0; i < trail.points.length; i++) {
        const p = trail.points[i];
        arr[i * 3] = p[0];
        arr[i * 3 + 1] = p[1];
        arr[i * 3 + 2] = p[2];
      }
      attr.needsUpdate = true;
      line.geometry.computeBoundingSphere();
      line.material =
        typeof trail.spectralNm === 'number'
          ? this.materials.spectralLine(trail.spectralNm)
          : this.materials.line(trail.accent);
      line.visible = true;
    }

    for (const [key, line] of this.linePool) {
      if (!activeLineKeys.has(key)) {
        line.visible = false;
      }
    }

    // 3b. Subtle Volumetric Beam Halo on luminous electron/laser trajectories
    const activeGlowKeys = new Set<string>();
    for (const trail of snapshot.trails) {
      const isBeam =
        (trail.id.includes('beam') || trail.id.includes('faden') || trail.id.includes('ray')) &&
        trail.points.length >= 2 &&
        layers.showTrajectories;
      if (!isBeam) continue;
      activeGlowKeys.add(trail.id);
      const first = trail.points[0];
      const last = trail.points[trail.points.length - 1];
      const sig = `${trail.points.length}:${first[0].toFixed(2)},${first[1].toFixed(2)}:${last[0].toFixed(2)},${last[1].toFixed(2)}`;
      let entry = this.beamGlowPool.get(trail.id);
      if (!entry || entry.sig !== sig) {
        if (entry) {
          entry.mesh.geometry.dispose();
          this.root.remove(entry.mesh);
        }
        const pts = trail.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
        const curve = new THREE.CatmullRomCurve3(pts);
        const segs = Math.min(48, Math.max(8, trail.points.length * 2));
        const geom = new THREE.TubeGeometry(curve, segs, 0.032, 6, false);
        const mesh = new THREE.Mesh(geom, this.materials.getBeamGlowMaterial(trail.accent));
        mesh.renderOrder = 5;
        this.root.add(mesh);
        entry = { mesh, sig };
        this.beamGlowPool.set(trail.id, entry);
      }
      entry.mesh.material = this.materials.getBeamGlowMaterial(trail.accent);
      entry.mesh.visible = true;
    }
    for (const [key, entry] of this.beamGlowPool) {
      if (!activeGlowKeys.has(key)) {
        entry.mesh.visible = false;
      }
    }

    // 4. Optional 3D Wave Surface (Wellenwanne / |psi|^2)
    if (snapshot.waveSurface) {
      this.syncWaveSurface(snapshot.waveSurface);
    } else if (this.waveMesh) {
      this.waveMesh.visible = false;
    }

    return activeLabels;
  }

  private syncWaveSurface(ws: WaveSurface3D): void {
    const sig = `${ws.gridX}x${ws.gridZ}:${ws.width}x${ws.depth}`;
    if (!this.waveMesh || this.waveSig !== sig) {
      if (this.waveMesh) {
        this.root.remove(this.waveMesh);
        this.waveMesh.geometry.dispose();
      }
      const geom = new THREE.PlaneGeometry(ws.width, ws.depth, ws.gridX - 1, ws.gridZ - 1);
      geom.rotateX(-Math.PI / 2);
      const count = ws.gridX * ws.gridZ;
      geom.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      this.waveMesh = new THREE.Mesh(geom, this.materials.getWaveSurfaceMaterial());
      this.waveMesh.receiveShadow = true;
      this.root.add(this.waveMesh);
      this.waveSig = sig;
    }

    this.waveMesh.visible = true;
    this.waveMesh.position.y = ws.yOffset ?? 0.4;

    const posAttr = this.waveMesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = this.waveMesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const posArr = posAttr.array as Float32Array;
    const colArr = colAttr.array as Float32Array;

    const count = Math.min(posAttr.count, ws.heights.length);
    const tmpCol = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const h = ws.heights[i];
      posArr[i * 3 + 1] = h;
      const norm = Math.max(-1, Math.min(1, h / 0.35));
      if (norm >= 0) {
        tmpCol.copy(this.colorCalm).lerp(this.colorCrest, norm);
      } else {
        tmpCol.copy(this.colorCalm).lerp(this.colorTrough, -norm * 0.72);
      }
      colArr[i * 3] = tmpCol.r;
      colArr[i * 3 + 1] = tmpCol.g;
      colArr[i * 3 + 2] = tmpCol.b;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    this.waveMesh.geometry.computeVertexNormals();
  }

  /** Raycasts visible 3D vector arrows from viewport NDC coordinates (-1..1). */
  public pickVector(ndcX: number, ndcY: number, camera: THREE.Camera): string | null {
    const targets: THREE.Object3D[] = [];
    for (const entry of this.arrowPool.values()) {
      if (entry.group.visible) {
        targets.push(entry.shaft, entry.head);
      }
    }
    if (targets.length === 0) return null;
    this.rayNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this.rayNdc, camera);
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0 && typeof hits[0].object.userData.vectorId === 'string') {
      return hits[0].object.userData.vectorId;
    }
    return null;
  }

  private syncHeroAssetNodes(
    heroGroup: THREE.Group,
    spec: HeroAssetSpec,
    snapshot: ExperimentSnapshot,
    layers: VisualLayersState,
    cameraPos?: THREE.Vector3
  ): void {
    const planes = this.materials.getActiveClippingPlanes();
    for (const gName of spec.glassNodes) {
      const node = heroGroup.getObjectByName(gName);
      if (node) {
        node.visible = layers.cutawayMode !== 'hidden';
        let targetOp = 0.22;
        if (layers.cutawayMode === 'transparent') {
          targetOp = 0.09;
        } else if (layers.cutawayMode === 'solid') {
          targetOp = 0.24;
        } else if (cameraPos) {
          node.getWorldPosition(this.tmpFocus);
          const dist = cameraPos.distanceTo(this.tmpFocus);
          const frac = THREE.MathUtils.clamp((dist - 1.4) / 3.0, 0, 1);
          targetOp = THREE.MathUtils.lerp(0.09, 0.22, frac);
        }
        node.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (m && 'opacity' in m) {
                m.transparent = true;
                m.opacity = targetOp;
                m.depthWrite = false;
              }
            }
          }
        });
      }
    }
    if (spec.filamentNode) {
      const fil = heroGroup.getObjectByName(spec.filamentNode);
      if (fil instanceof THREE.Mesh) {
        const mat = fil.material as THREE.MeshStandardMaterial;
        const uHeat = typeof snapshot.metrics.heaterV === 'number' ? snapshot.metrics.heaterV : 6.3;
        const glow = Math.max(0, Math.min(1.8, (uHeat / 6.3) * 1.45));
        if (mat && 'emissiveIntensity' in mat) {
          mat.emissive.setHex(0xff8c24);
          mat.emissiveIntensity = glow;
        }
      }
    }
    if (spec.movableNodes) {
      if (spec.movableNodes.plateTop) {
        const pt = heroGroup.getObjectByName(spec.movableNodes.plateTop);
        const bodyTop = snapshot.bodies.find((b) => b.id === 'crt-plate-top' || b.id === 'mil-plate-top');
        if (pt && bodyTop) pt.position.y = bodyTop.position[1];
      }
      if (spec.movableNodes.plateBottom) {
        const pb = heroGroup.getObjectByName(spec.movableNodes.plateBottom);
        const bodyBot = snapshot.bodies.find((b) => b.id === 'crt-plate-bot' || b.id === 'mil-plate-bot');
        if (pb && bodyBot) pb.position.y = bodyBot.position[1];
      }
    }
    if (snapshot.experimentId === 'cap-highspeed-train' || snapshot.experimentId === 'app-ice-brake') {
      const distM = typeof snapshot.metrics.distM === 'number' ? snapshot.metrics.distM : snapshot.time * 40;
      const fEddyKn = typeof snapshot.metrics.fEddyKn === 'number' ? snapshot.metrics.fEddyKn : 0;
      const railTempC = typeof snapshot.metrics.railTempC === 'number' ? snapshot.metrics.railTempC : 22;

      const sleepers = heroGroup.getObjectByName('ICE_Sleepers_Loop');
      if (sleepers) sleepers.position.x = -(distM % 0.65);

      for (const wName of ['ICE_Wheelset_1', 'ICE_Wheelset_2', 'ICE_Wheelset_3', 'ICE_Wheelset_4']) {
        const w = heroGroup.getObjectByName(wName);
        if (w) w.rotation.z = -(distM / 0.44);
      }

      for (const rName of ['ICE_Rail_HeatGlow_Left', 'ICE_Rail_HeatGlow_Right']) {
        const rg = heroGroup.getObjectByName(rName);
        if (rg) {
          rg.visible = railTempC > 32;
          if (rg instanceof THREE.Mesh && rg.material && 'emissiveIntensity' in rg.material) {
            (rg.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.min(2.2, Math.max(0.2, (railTempC - 22) / 140));
          }
        }
      }

      for (const fxName of ['ICE_Brake_Sparks_FX', 'ICE_Eddy_Vortex_FX', 'ICE_Brake_Lights']) {
        const fx = heroGroup.getObjectByName(fxName);
        if (fx) fx.visible = fEddyKn > 5;
      }
    }
    if (snapshot.experimentId === 'cap-highspeed-train' && snapshot.metrics.cfdShowFlow === 1) {
      if (!this.gpuFluidMod && !this.gpuFluidPromise) {
        this.gpuFluidPromise = import('../vis2d/gpuFluid2d').then((m) => {
          this.gpuFluidMod = m;
        });
      }
      if (this.gpuFluidMod) {
        const visIdx = Number(snapshot.metrics.cfdVisModeIndex ?? 0);
        const visMode: 'dye' | 'vorticity' | 'speed' | 'pressure' =
          visIdx === 1 ? 'vorticity' : visIdx === 2 ? 'speed' : visIdx === 3 ? 'pressure' : 'dye';
        const gpuCanvas = this.gpuFluidMod.renderGpuFluid2D({
          obstacle: { kind: 'trainSide', cwFactor: Number(snapshot.metrics.cfdCw ?? 0.26) },
          flowSpeed: Number(snapshot.metrics.cfdFlowSpeed ?? 1.0),
          vorticity: Number(snapshot.metrics.cfdTurbulence ?? 6.5),
          visMode,
          lightTheme: false,
          simKey: 'cap-train-side',
        });
        if (gpuCanvas) {
          if (!this.cfdTexture || this.cfdTexture.image !== gpuCanvas) {
            this.cfdTexture?.dispose();
            this.cfdTexture = new THREE.CanvasTexture(gpuCanvas);
            this.cfdTexture.wrapS = THREE.RepeatWrapping;
            this.cfdTexture.repeat.set(-1, 1);
            this.cfdTexture.offset.set(1, 0);
            if (!this.cfdMesh) {
              const geom = new THREE.PlaneGeometry(38.5, 7.04);
              const mat = this.materials.createCfdPlaneMaterial(this.cfdTexture);
              this.cfdMesh = new THREE.Mesh(geom, mat);
              this.cfdMesh.position.set(-6.75, 3.68, 0);
              this.cfdMesh.renderOrder = 3;
              this.root.add(this.cfdMesh);
            } else {
              (this.cfdMesh.material as THREE.MeshBasicMaterial).map = this.cfdTexture;
              (this.cfdMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
            }
          }
          this.cfdTexture.needsUpdate = true;
          if (this.cfdMesh) this.cfdMesh.visible = true;
        }
      }
    } else if (this.cfdMesh) {
      this.cfdMesh.visible = false;
    }
    heroGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh && !obj.userData.isEmissiveHero) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && m.clippingPlanes !== planes) {
            m.clippingPlanes = planes;
            m.clipShadows = planes.length > 0;
            m.needsUpdate = true;
          }
        }
      }
    });
  }

  public dispose(): void {
    for (const g of Object.values(this.baseGeometries)) g.dispose();
    for (const g of this.proceduralCache.values()) g.dispose();
    for (const e of this.boxCache.values()) e.geom.dispose();
    for (const line of this.linePool.values()) line.geometry.dispose();
    for (const e of this.beamGlowPool.values()) e.mesh.geometry.dispose();
    if (this.waveMesh) this.waveMesh.geometry.dispose();
    if (this.cfdMesh) {
      this.cfdMesh.geometry.dispose();
      (this.cfdMesh.material as THREE.Material).dispose();
    }
    this.cfdTexture?.dispose();
    this.proceduralCache.clear();
    this.boxCache.clear();
    this.meshPool.clear();
    this.arrowPool.clear();
    this.linePool.clear();
    this.beamGlowPool.clear();
    this.heroModels.clear();
  }
}
