import * as THREE from 'three';
import {
  ACCENTS,
  getAccentHex,
  isLightTheme,
  THEMES,
  wavelengthToHex,
  type AccentToken,
  type MaterialToken,
  type ThemeId,
} from '../design/tokens';

/**
 * SINGLE SOURCE OF TRUTH FOR ALL 3D MATERIALS IN PHYSIK-LAB.
 * No other module in src/render3d/ may construct THREE materials directly.
 * Guarantees physical PBR realism, calibrated scientific colors, and seamless theme switching.
 */
export class MaterialRegistry {
  private meshMaterials = new Map<string, THREE.Material>();
  private opacityCache = new Map<string, THREE.Material>();
  private lineMaterials = new Map<string, THREE.LineBasicMaterial>();
  private beamGlowCache = new Map<string, THREE.MeshBasicMaterial>();
  private spectralCache = new Map<number, THREE.MeshStandardMaterial>();
  private spectralLineCache = new Map<number, THREE.LineBasicMaterial>();
  private activeClippingPlanes: THREE.Plane[] = [];
  private theme: ThemeId = 'obsidian';

  constructor(initialTheme: ThemeId = 'obsidian') {
    this.theme = initialTheme;
    this.initStructuralMaterials();
    this.initAccentMaterials();
  }

  private initStructuralMaterials(): void {
    const t = THEMES[this.theme];

    this.meshMaterials.set(
      'brushedAlu',
      new THREE.MeshPhysicalMaterial({
        color: 0xc9d1da,
        metalness: 0.88,
        roughness: 0.24,
        clearcoat: 0.18,
        clearcoatRoughness: 0.22,
      })
    );

    this.meshMaterials.set(
      'enamelSilver',
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e7ee,
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 0.25,
        clearcoatRoughness: 0.12,
      })
    );

    this.meshMaterials.set(
      'darkSteel',
      new THREE.MeshPhysicalMaterial({
        color: 0x1d2127,
        metalness: 0.88,
        roughness: 0.32,
        clearcoat: 0.18,
        clearcoatRoughness: 0.26,
      })
    );

    this.meshMaterials.set(
      'ironCore',
      new THREE.MeshStandardMaterial({
        color: 0x454b54,
        metalness: 0.82,
        roughness: 0.48,
      })
    );

    this.meshMaterials.set(
      'matteObsidian',
      new THREE.MeshPhysicalMaterial({
        color: 0x1a1e25,
        metalness: 0.18,
        roughness: 0.74,
        clearcoat: 0.14,
        clearcoatRoughness: 0.42,
      })
    );

    this.meshMaterials.set(
      'bakeliteDark',
      new THREE.MeshPhysicalMaterial({
        color: 0x181311,
        metalness: 0.04,
        roughness: 0.26,
        clearcoat: 0.25,
        clearcoatRoughness: 0.18,
      })
    );

    this.meshMaterials.set(
      'rubberFoot',
      new THREE.MeshStandardMaterial({
        color: 0x111215,
        metalness: 0.02,
        roughness: 0.94,
      })
    );

    this.meshMaterials.set(
      'graphiteDark',
      new THREE.MeshStandardMaterial({
        color: 0x262930,
        metalness: 0.35,
        roughness: 0.58,
      })
    );

    this.meshMaterials.set(
      'brushedCopper',
      new THREE.MeshPhysicalMaterial({
        color: 0xb86b3b,
        metalness: 0.94,
        roughness: 0.22,
        clearcoat: 0.22,
        clearcoatRoughness: 0.18,
      })
    );

    this.meshMaterials.set(
      'brass',
      new THREE.MeshPhysicalMaterial({
        color: 0xb99652,
        metalness: 0.93,
        roughness: 0.25,
        clearcoat: 0.22,
        clearcoatRoughness: 0.18,
      })
    );

    this.meshMaterials.set(
      'ceramicWhite',
      new THREE.MeshPhysicalMaterial({
        color: 0xe6e1d6,
        metalness: 0.02,
        roughness: 0.16,
        clearcoat: 0.38,
        clearcoatRoughness: 0.15,
      })
    );

    // Incandescent tungsten cathode filament (Glühelektrischer Effekt!)
    this.meshMaterials.set(
      'tungstenHot',
      new THREE.MeshStandardMaterial({
        color: 0xffd79a,
        emissive: 0xff8c24,
        emissiveIntensity: 1.95,
        metalness: 0.2,
        roughness: 0.25,
      })
    );

    this.meshMaterials.set(
      'tungstenWarm',
      new THREE.MeshStandardMaterial({
        color: 0xd98045,
        emissive: 0xc84b18,
        emissiveIntensity: 0.72,
        metalness: 0.45,
        roughness: 0.35,
      })
    );

    // Authentic coated oscilloscope phosphor screen
    this.meshMaterials.set(
      'phosphorScreen',
      new THREE.MeshStandardMaterial({
        color: 0x142b1d,
        emissive: 0x081c10,
        emissiveIntensity: 0.32,
        metalness: 0.08,
        roughness: 0.44,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
      })
    );

    // Flush phosphor impact spot core + soft radial halo (crisp high-contrast visibility from overview & closeup)
    this.meshMaterials.set(
      'phosphorGlowCore',
      new THREE.MeshBasicMaterial({
        color: 0xdfffb8,
        transparent: true,
        opacity: 0.98,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    this.meshMaterials.set(
      'phosphorGlowHalo',
      new THREE.MeshBasicMaterial({
        color: 0x5ee870,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    // Laboratory painted steel poles & banana terminals (gloss baked enamel finish)
    this.meshMaterials.set(
      'enamelRed',
      new THREE.MeshPhysicalMaterial({
        color: 0xc03b4a,
        metalness: 0.22,
        roughness: 0.26,
        clearcoat: 0.55,
        clearcoatRoughness: 0.18,
      })
    );

    this.meshMaterials.set(
      'enamelBlue',
      new THREE.MeshPhysicalMaterial({
        color: 0x2d72ad,
        metalness: 0.22,
        roughness: 0.26,
        clearcoat: 0.55,
        clearcoatRoughness: 0.18,
      })
    );

    this.meshMaterials.set(
      'labGlass',
      new THREE.MeshPhysicalMaterial({
        color: 0xdbeeff,
        metalness: 0.02,
        roughness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        reflectivity: 0.9,
        transmission: 0.78,
        thickness: 0.16,
        ior: 1.48,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    // Subtle frosted glass rim/edge silhouette so zoomed glass walls remain unmistakably perceivable
    this.meshMaterials.set(
      'labGlassRim',
      new THREE.MeshPhysicalMaterial({
        color: 0xc8e4ff,
        emissive: 0x1a3048,
        emissiveIntensity: 0.28,
        metalness: 0.1,
        roughness: 0.16,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    // Translucent fusion / gas-discharge plasma glow
    this.meshMaterials.set(
      'plasmaGlow',
      new THREE.MeshStandardMaterial({
        color: 0xc574ff,
        emissive: 0xa84dff,
        emissiveIntensity: 1.55,
        metalness: 0.0,
        roughness: 0.2,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    this.meshMaterials.set(
      'dielectricPaper',
      new THREE.MeshStandardMaterial({
        color: 0xdec49e,
        roughness: 0.84,
        metalness: 0.02,
        transparent: true,
        opacity: 0.82,
      })
    );

    this.meshMaterials.set(
      'dielectricGlass',
      new THREE.MeshPhysicalMaterial({
        color: 0x62b4e5,
        roughness: 0.12,
        metalness: 0.05,
        transmission: 0.58,
        ior: 1.52,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      })
    );

    this.meshMaterials.set(
      'dielectricCeramic',
      new THREE.MeshStandardMaterial({
        color: 0x2eb886,
        roughness: 0.3,
        metalness: 0.14,
        transparent: true,
        opacity: 0.72,
      })
    );

    this.meshMaterials.set(
      'benchSurface',
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(t.bgCanvas),
        roughness: 0.92,
        metalness: 0.06,
      })
    );

    this.meshMaterials.set(
      'wireframeCage',
      new THREE.MeshBasicMaterial({
        color: 0x6a7280,
        wireframe: true,
        transparent: true,
        opacity: 0.28,
      })
    );
  }

  private initAccentMaterials(): void {
    for (const key of Object.keys(ACCENTS) as AccentToken[]) {
      const hex = new THREE.Color(ACCENTS[key].hex);

      this.meshMaterials.set(
        `accent:${key}`,
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.22,
          metalness: 0.3,
          roughness: 0.36,
        })
      );

      this.meshMaterials.set(
        `glow:${key}`,
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 1.65,
          metalness: 0.08,
          roughness: 0.22,
        })
      );

      this.meshMaterials.set(
        `translucent:${key}`,
        new THREE.MeshStandardMaterial({
          color: hex,
          emissive: hex,
          emissiveIntensity: 0.28,
          transparent: true,
          opacity: 0.18,
          roughness: 0.32,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );

      this.lineMaterials.set(
        key,
        new THREE.LineBasicMaterial({
          color: hex,
          transparent: true,
          opacity: 0.88,
        })
      );
    }
  }

  public get(token: MaterialToken): THREE.Material {
    const mat = this.meshMaterials.get(token);
    if (!mat) {
      throw new Error(`Unknown material token: ${token}`);
    }
    return mat;
  }

  /**
   * Returns a cached, opacity-modulated clone of any registered material token for smooth
   * proximity auto-cutaway / transparency without constructing materials outside MaterialRegistry.
   */
  public getWithOpacity(token: MaterialToken, opacity: number): THREE.Material {
    const clamped = Math.max(0.04, Math.min(1, opacity));
    const bucket = Math.round(clamped * 20) / 20;
    const base = this.get(token);
    const baseOp = 'opacity' in base && typeof base.opacity === 'number' ? base.opacity : 1;
    if (bucket >= baseOp - 0.025 && !('transparent' in base && base.transparent && bucket < baseOp)) {
      return base;
    }
    const key = `${token}@${bucket.toFixed(2)}`;
    let mat = this.opacityCache.get(key);
    if (!mat) {
      mat = base.clone();
      mat.transparent = true;
      mat.opacity = bucket;
      mat.depthWrite = false;
      if ('transmission' in mat && typeof (mat as THREE.MeshPhysicalMaterial).transmission === 'number') {
        (mat as THREE.MeshPhysicalMaterial).transmission = Math.min(0.92, bucket * 3.5);
      }
      this.opacityCache.set(key, mat);
    }
    return mat;
  }

  public line(accent: AccentToken): THREE.LineBasicMaterial {
    const mat = this.lineMaterials.get(accent);
    if (!mat) {
      throw new Error(`Unknown line accent token: ${accent}`);
    }
    return mat;
  }

  /** Cached emissive PBR material for physical optical/quantum wavelengths (nm). */
  public spectral(nm: number): THREE.MeshStandardMaterial {
    const bucket = Math.round(nm / 5) * 5;
    let mat = this.spectralCache.get(bucket);
    if (!mat) {
      const col = new THREE.Color(wavelengthToHex(bucket));
      mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.55,
        roughness: 0.2,
        metalness: 0.1,
      });
      this.spectralCache.set(bucket, mat);
    }
    return mat;
  }

  /** Cached line material for physical optical/quantum wavelengths (nm). */
  public spectralLine(nm: number): THREE.LineBasicMaterial {
    const bucket = Math.round(nm / 5) * 5;
    let mat = this.spectralLineCache.get(bucket);
    if (!mat) {
      mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(wavelengthToHex(bucket)),
        transparent: true,
        opacity: 0.92,
      });
      this.spectralLineCache.set(bucket, mat);
    }
    return mat;
  }

  /** Vertex-colored surface material for 3D wave ripple / quantum |psi|^2 mesh. */
  public getWaveSurfaceMaterial(): THREE.MeshStandardMaterial {
    let mat = this.meshMaterials.get('__waveSurface') as THREE.MeshStandardMaterial | undefined;
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.22,
        metalness: 0.3,
        side: THREE.DoubleSide,
      });
      this.meshMaterials.set('__waveSurface', mat);
    }
    return mat;
  }

  public setTheme(theme: ThemeId): void {
    this.theme = theme;
    const t = THEMES[theme];
    const light = isLightTheme(theme);
    const bench = this.meshMaterials.get('benchSurface') as THREE.MeshStandardMaterial | undefined;
    if (bench) {
      bench.color.set(t.bgCanvas);
    }
    const obs = this.meshMaterials.get('matteObsidian') as THREE.MeshStandardMaterial | undefined;
    if (obs) {
      obs.color.set(light ? 0x2f343f : 0x181b21);
    }
    // Synchronize calibrated accent colors (e.g. Okabe-Ito or Beamer) across all cached 3D accent & line materials
    for (const token of Object.keys(ACCENTS) as AccentToken[]) {
      const hex = getAccentHex(token, theme);
      const base = this.meshMaterials.get(`accent:${token}`) as THREE.MeshStandardMaterial | undefined;
      if (base) base.color.set(hex);
      const glow = this.meshMaterials.get(`glow:${token}`) as THREE.MeshStandardMaterial | undefined;
      if (glow) {
        glow.color.set(hex);
        glow.emissive.set(hex);
      }
      const tr = this.meshMaterials.get(`translucent:${token}`) as THREE.MeshStandardMaterial | undefined;
      if (tr) tr.color.set(hex);
      const ln = this.lineMaterials.get(token);
      if (ln) ln.color.set(hex);
      const bg = this.beamGlowCache.get(token);
      if (bg) bg.color.set(hex);
    }
  }

  /** Applies live cutaway clipping planes to structural/housing materials while keeping beams & vectors uncut. */
  public setClippingPlanes(planes: THREE.Plane[]): void {
    this.activeClippingPlanes = planes;
    const shouldClip = (key: string) =>
      !key.startsWith('glow:') &&
      !key.startsWith('phosphorGlow') &&
      key !== 'benchSurface' &&
      key !== '__waveSurface';

    for (const [key, mat] of this.meshMaterials) {
      if (shouldClip(key)) {
        mat.clippingPlanes = planes;
        mat.clipShadows = planes.length > 0;
        mat.needsUpdate = true;
      }
    }
    for (const [key, mat] of this.opacityCache) {
      if (shouldClip(key)) {
        mat.clippingPlanes = planes;
        mat.clipShadows = planes.length > 0;
        mat.needsUpdate = true;
      }
    }
  }

  public getActiveClippingPlanes(): THREE.Plane[] {
    return this.activeClippingPlanes;
  }

  /** Subtle volumetric additive halo material for luminous electron/laser beam tubes. */
  public getBeamGlowMaterial(accent: AccentToken): THREE.MeshBasicMaterial {
    let mat = this.beamGlowCache.get(accent);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        color: getAccentHex(accent, this.theme),
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.beamGlowCache.set(accent, mat);
    }
    return mat;
  }

  public createCfdPlaneMaterial(texture: THREE.CanvasTexture): THREE.MeshBasicMaterial {
    return new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
  }

  public dispose(): void {
    for (const m of this.meshMaterials.values()) m.dispose();
    for (const m of this.opacityCache.values()) m.dispose();
    for (const m of this.lineMaterials.values()) m.dispose();
    for (const m of this.beamGlowCache.values()) m.dispose();
    for (const m of this.spectralCache.values()) m.dispose();
    for (const m of this.spectralLineCache.values()) m.dispose();
    this.meshMaterials.clear();
    this.opacityCache.clear();
    this.lineMaterials.clear();
    this.beamGlowCache.clear();
    this.spectralCache.clear();
    this.spectralLineCache.clear();
  }
}
