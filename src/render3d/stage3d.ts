import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { isLightTheme, THEMES, type ThemeId } from '../design/tokens';
import type { Vec3 } from '../physics/simulations/types';
import { MaterialRegistry } from './materials';

/**
 * Native Three.js 3D Precision Stage (pure TypeScript + Three.js, zero React/R3F).
 * Features micro-zoom inspection (down to 0.55 units), smooth camera focus presets,
 * studio PMREM lighting, selective subtle bloom strictly on luminous physics objects,
 * and 3D->2D world projection for crisp Apple-style component callout pins.
 */
export type StudioLightingPreset = 'oppenheimer' | 'daylight' | 'darkroom';

const HDRI_FILE_MAP: Record<StudioLightingPreset, string> = {
  oppenheimer: 'studio_oppenheimer.hdr',
  daylight: 'studio_daylight.hdr',
  darkroom: 'studio_darkroom.hdr',
};

export class Stage3D {
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly controls: OrbitControls;
  public readonly materials: MaterialRegistry;
  public readonly contentRoot: THREE.Group;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private useBloom = false;
  private readonly isLiteGpu: boolean;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private readonly cutawayPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 100);
  private cutawaySliceFrac = 0;
  private gridHelper: THREE.GridHelper;
  private floorMesh: THREE.Mesh;
  private container: HTMLElement;
  private defaultPos = new THREE.Vector3(7.2, 4.6, 8.0);
  private defaultTarget = new THREE.Vector3(0, 1.45, 0);
  private animTargetPos: THREE.Vector3 | null = null;
  private animTargetLook: THREE.Vector3 | null = null;
  private tmpProj = new THREE.Vector3();
  private theme: ThemeId;
  private dirty = true;
  private slowFrameStreak = 0;
  private contextLost = false;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private onContextStatus?: (status: 'lost' | 'restored') => void;
  private readonly onWebglLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.onContextStatus?.('lost');
  };
  private readonly onWebglRestored = () => {
    this.contextLost = false;
    this.envRT.dispose();
    this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.dirty = true;
    this.resize();
    this.onContextStatus?.('restored');
  };

  constructor(
    container: HTMLElement,
    initialTheme: ThemeId = 'obsidian',
    onContextStatus?: (status: 'lost' | 'restored') => void
  ) {
    this.container = container;
    this.theme = initialTheme;
    this.onContextStatus = onContextStatus;
    this.isLiteGpu =
      (typeof window !== 'undefined' &&
        ((window.matchMedia?.('(pointer: coarse)').matches ?? false) ||
          (navigator.maxTouchPoints ?? 0) > 1 ||
          window.innerWidth <= 1194)) ||
      false;
    this.materials = new MaterialRegistry(initialTheme);

    this.scene = new THREE.Scene();
    const t = THEMES[initialTheme];
    this.scene.background = new THREE.Color(t.bgCanvas);
    this.scene.fog = new THREE.Fog(t.bgCanvas, 15, 36);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 140);
    this.camera.position.copy(this.defaultPos);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const maxPr = this.isLiteGpu ? 1.35 : 1.75;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPr));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = this.isLiteGpu ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.localClippingEnabled = true;
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebglLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onWebglRestored, false);
    container.appendChild(this.renderer.domElement);

    // Studio PMREM lighting for authentic brushed aluminum, copper, brass & glass
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = initialTheme === 'obsidian' ? 1.05 : 0.82;

    // Precision 3-point photographic Oppenheimer lab studio lighting
    this.hemiLight = new THREE.HemisphereLight(0xf5f0e6, 0x1c1a18, 0.75);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff0d8, 1.85);
    this.keyLight.position.set(7.5, 12.5, 8.5);
    this.keyLight.castShadow = true;
    const shadowSize = this.isLiteGpu ? 1024 : 1536;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.radius = this.isLiteGpu ? 1.0 : 2.2;
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 38;
    this.keyLight.shadow.camera.left = -9.5;
    this.keyLight.shadow.camera.right = 9.5;
    this.keyLight.shadow.camera.top = 9.5;
    this.keyLight.shadow.camera.bottom = -9.5;
    this.keyLight.shadow.bias = -0.00035;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xc4defa, 0.92);
    this.rimLight.position.set(-8.5, 7.2, -7.5);
    this.scene.add(this.rimLight);

    this.fillLight = new THREE.DirectionalLight(0xf2e8da, 0.62);
    this.fillLight.position.set(-5.5, 4.0, 8.5);
    this.scene.add(this.fillLight);
    void this.tryLoadStudioHdri();

    // Seamless lab bench floor flush at y = 0
    this.floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 54),
      this.materials.get('benchSurface')
    );
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = -0.004;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    this.gridHelper = new THREE.GridHelper(24, 24, t.gridMajor, t.gridMinor);
    this.gridHelper.position.y = 0.001;
    this.scene.add(this.gridHelper);

    this.contentRoot = new THREE.Group();
    this.scene.add(this.contentRoot);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.075;
    this.controls.target.copy(this.defaultTarget);
    // Micro-zoom enabled so students can inspect glowing heater filaments & apertures up close!
    this.controls.minDistance = 0.55;
    this.controls.maxDistance = 28;
    this.controls.maxPolarAngle = Math.PI * 0.496;
    this.controls.update();

    // Cancel camera glide & mark dirty when user orbits/zooms
    this.controls.addEventListener('start', () => {
      this.animTargetPos = null;
      this.animTargetLook = null;
      this.dirty = true;
    });
    this.controls.addEventListener('change', () => {
      this.dirty = true;
    });

    // Selective bloom ONLY on full desktop GPUs; iPad/touch uses crisp direct MSAA rendering (3-4x faster!)
    if (!this.isLiteGpu) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.35, 0.72);
      this.composer.addPass(this.bloomPass);
      this.useBloom = true;
    }
  }

  public setTheme(theme: ThemeId): void {
    this.theme = theme;
    // Simulation stage stays on dark studio calibration across Dark, Light, and Beamer modes
    const t = THEMES.obsidian;
    this.scene.background = new THREE.Color(t.bgCanvas);
    this.scene.fog = new THREE.Fog(t.bgCanvas, 15, 36);
    this.scene.environmentIntensity = 0.88;
    this.materials.setTheme('obsidian');

    this.scene.remove(this.gridHelper);
    this.gridHelper.geometry.dispose();
    this.gridHelper = new THREE.GridHelper(24, 24, t.gridMajor, t.gridMinor);
    this.gridHelper.position.y = 0.001;
    this.scene.add(this.gridHelper);

    if (this.bloomPass) {
      this.bloomPass.strength = 0.24;
    }
    void this.setLightingPreset('oppenheimer');
    this.dirty = true;
  }

  public markDirty(): void {
    this.dirty = true;
  }

  /** Sets live front-to-back cutaway slice plane (0 = off, 0.01..1 = slice from +Z to -Z). */
  public setCutawaySlice(frac: number): void {
    const clamped = Math.max(0, Math.min(1, frac));
    if (Math.abs(clamped - this.cutawaySliceFrac) < 0.004) return;
    this.cutawaySliceFrac = clamped;
    if (clamped <= 0.01) {
      this.materials.setClippingPlanes([]);
    } else {
      this.cutawayPlane.constant = THREE.MathUtils.lerp(2.2, -1.8, clamped);
      this.materials.setClippingPlanes([this.cutawayPlane]);
    }
    const planes = this.materials.getActiveClippingPlanes();
    this.contentRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.userData.isHeroAsset) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !obj.userData.isEmissiveHero) {
            m.clippingPlanes = planes;
            m.clipShadows = planes.length > 0;
            m.needsUpdate = true;
          }
        }
      }
    });
    this.dirty = true;
  }

  private async tryLoadStudioHdri(): Promise<void> {
    await this.setLightingPreset(isLightTheme(this.theme) ? 'daylight' : 'oppenheimer');
  }

  public async setLightingPreset(preset: StudioLightingPreset): Promise<void> {
    if (preset === 'daylight') {
      this.scene.environmentIntensity = 0.82;
      this.renderer.toneMappingExposure = 1.02;
      this.hemiLight.intensity = 0.92;
      this.keyLight.color.setHex(0xffffff);
      this.keyLight.intensity = 1.18;
      this.rimLight.color.setHex(0xe4f0ff);
      this.rimLight.intensity = 0.45;
      this.fillLight.color.setHex(0xf8f8f6);
      this.fillLight.intensity = 0.42;
    } else if (preset === 'darkroom') {
      this.scene.environmentIntensity = 0.42;
      this.renderer.toneMappingExposure = 1.08;
      this.hemiLight.intensity = 0.14;
      this.keyLight.color.setHex(0xffe4bd);
      this.keyLight.intensity = 0.52;
      this.rimLight.color.setHex(0x9cc8ff);
      this.rimLight.intensity = 0.95;
      this.fillLight.color.setHex(0xffd7a8);
      this.fillLight.intensity = 0.10;
    } else {
      this.scene.environmentIntensity = 1.05;
      this.renderer.toneMappingExposure = 1.12;
      this.hemiLight.color.setHex(0xf5f0e6);
      this.hemiLight.groundColor.setHex(0x1c1a18);
      this.hemiLight.intensity = 0.75;
      this.keyLight.color.setHex(0xfff0d8);
      this.keyLight.intensity = 1.85;
      this.rimLight.color.setHex(0xc4defa);
      this.rimLight.intensity = 0.92;
      this.fillLight.color.setHex(0xf2e8da);
      this.fillLight.intensity = 0.62;
    }
    this.dirty = true;

    const targetFile = HDRI_FILE_MAP[preset] ?? 'studio_oppenheimer.hdr';
    try {
      const mRes = await fetch('./models/manifest.json', { cache: 'no-cache' });
      if (!mRes.ok) return;
      const entries = (await mRes.json()) as Array<{ file?: string } | string>;
      const hasFile = (name: string) =>
        Array.isArray(entries) &&
        entries.some((e) => (typeof e === 'string' ? e : e?.file) === name);
      const chosen = hasFile(targetFile) ? targetFile : hasFile('studio_oppenheimer.hdr') ? 'studio_oppenheimer.hdr' : null;
      if (!chosen) return;

      const { RGBELoader } = await import('three/examples/jsm/loaders/RGBELoader.js');
      const loader = new RGBELoader();
      const tex = await loader.loadAsync(`./models/${chosen}`);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      const nextEnv = this.pmremGenerator.fromEquirectangular(tex);
      tex.dispose();
      if (!this.contextLost) {
        this.envRT.dispose();
        this.envRT = nextEnv;
        this.scene.environment = nextEnv.texture;
        this.dirty = true;
      } else {
        nextEnv.dispose();
      }
    } catch {
      // Keep procedural RoomEnvironment silently when HDRI is not yet exported
    }
  }

  public needsRender(isPlaying: boolean): boolean {
    if (isPlaying || this.dirty || this.animTargetPos !== null) return true;
    // Allow OrbitControls damping to settle smoothly
    return this.controls.update();
  }

  public animateTo(position: Vec3, target: Vec3): void {
    this.animTargetPos = new THREE.Vector3(position[0], position[1], position[2]);
    this.animTargetLook = new THREE.Vector3(target[0], target[1], target[2]);
    this.dirty = true;
  }

  public zoomBy(factor: number): void {
    this.animTargetPos = null;
    this.animTargetLook = null;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const nextDist = THREE.MathUtils.clamp(
      offset.length() * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    offset.setLength(nextDist);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  public getZoomPercent(): number {
    const baseDist = this.defaultPos.distanceTo(this.defaultTarget);
    const curDist = this.camera.position.distanceTo(this.controls.target);
    return Math.round((baseDist / Math.max(0.25, curDist)) * 100);
  }

  public fitView(customPos?: Vec3, customTarget?: Vec3): void {
    const p = customPos ?? [this.defaultPos.x, this.defaultPos.y, this.defaultPos.z];
    const t = customTarget ?? [this.defaultTarget.x, this.defaultTarget.y, this.defaultTarget.z];
    this.animateTo(p, t);
  }

  public followPoint(target: Vec3, offset: Vec3, alpha = 0.14): void {
    this.controls.target.lerp(new THREE.Vector3(target[0], target[1], target[2]), alpha);
    this.camera.position.lerp(
      new THREE.Vector3(target[0] + offset[0], target[1] + offset[1], target[2] + offset[2]),
      alpha
    );
    this.controls.update();
    this.dirty = true;
  }

  /** Projects a 3D world point onto viewport CSS pixel coordinates for Callout Pins. */
  public projectToScreen(pos: Vec3): { x: number; y: number; visible: boolean; distance: number } {
    this.tmpProj.set(pos[0], pos[1], pos[2]);
    const distance = this.camera.position.distanceTo(this.tmpProj);
    this.tmpProj.project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const visible =
      this.tmpProj.z >= -1 &&
      this.tmpProj.z <= 1 &&
      this.tmpProj.x >= -0.96 &&
      this.tmpProj.x <= 0.96 &&
      this.tmpProj.y >= -0.94 &&
      this.tmpProj.y <= 0.94;
    return {
      x: (this.tmpProj.x * 0.5 + 0.5) * w,
      y: (-this.tmpProj.y * 0.5 + 0.5) * h,
      visible,
      distance,
    };
  }

  public resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer && this.useBloom) {
      this.composer.setSize(w, h);
    }
    this.dirty = true;
    this.drawFrame();
  }

  private drawFrame(): void {
    if (this.contextLost) return;
    if (this.useBloom && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.dirty = false;
  }

  public render(frameDeltaMs?: number): void {
    // Adaptive FPS watchdog: if GPU drops below ~26fps consistently, switch to crisp direct rendering
    if (this.useBloom && frameDeltaMs !== undefined) {
      if (frameDeltaMs > 38) {
        this.slowFrameStreak++;
        if (this.slowFrameStreak >= 40) {
          this.useBloom = false;
          this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
          this.resize();
        }
      } else {
        this.slowFrameStreak = Math.max(0, this.slowFrameStreak - 2);
      }
    }

    if (this.animTargetPos && this.animTargetLook) {
      this.camera.position.lerp(this.animTargetPos, 0.14);
      this.controls.target.lerp(this.animTargetLook, 0.14);
      this.dirty = true;
      if (
        this.camera.position.distanceTo(this.animTargetPos) < 0.02 &&
        this.controls.target.distanceTo(this.animTargetLook) < 0.02
      ) {
        this.camera.position.copy(this.animTargetPos);
        this.controls.target.copy(this.animTargetLook);
        this.animTargetPos = null;
        this.animTargetLook = null;
      }
    }
    this.controls.update();
    this.drawFrame();
  }

  public getTheme(): ThemeId {
    return this.theme;
  }

  /** Renders a fresh WebGL frame synchronously and captures a lossless PNG DataURL. */
  public capturePng(): string | null {
    if (this.contextLost) return null;
    this.drawFrame();
    try {
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public dispose(): void {
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebglLost, false);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onWebglRestored, false);
    this.controls.dispose();
    this.materials.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.floorMesh.geometry.dispose();
    this.gridHelper.geometry.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
