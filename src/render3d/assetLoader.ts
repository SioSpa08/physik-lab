import * as THREE from 'three';

type ManifestEntry = { file?: string } | string;

let manifestCache: Set<string> | null = null;
let manifestPromise: Promise<Set<string>> | null = null;
const modelCache = new Map<string, THREE.Group | null>();
const inflightModels = new Map<string, Promise<THREE.Group | null>>();

async function getAvailableModelFiles(): Promise<Set<string>> {
  if (manifestCache) return manifestCache;
  if (!manifestPromise) {
    manifestPromise = fetch('./models/manifest.json', { cache: 'no-cache' })
      .then(async (res) => {
        if (!res.ok) return new Set<string>();
        const data = (await res.json()) as ManifestEntry[];
        const set = new Set<string>();
        if (Array.isArray(data)) {
          for (const item of data) {
            const name = typeof item === 'string' ? item : item?.file;
            if (typeof name === 'string' && name.length > 0) set.add(name);
          }
        }
        manifestCache = set;
        return set;
      })
      .catch(() => {
        manifestCache = new Set<string>();
        return manifestCache;
      });
  }
  return manifestPromise;
}

/**
 * Lazy-loads a Blender-authored `.glb` hero model ONLY if listed in `public/models/manifest.json`
 * (preventing 404 console errors when assets are not yet exported).
 * Enforces floor-flush auto-alignment (`min.y === 0`) and tags meshes for clipping & shadows.
 */
export async function loadHeroModel(modelFile: string, glassNodeNames: string[] = []): Promise<THREE.Group | null> {
  if (modelCache.has(modelFile)) {
    const cached = modelCache.get(modelFile) ?? null;
    return cached ? cached.clone(true) : null;
  }

  const existing = inflightModels.get(modelFile);
  if (existing) {
    const res = await existing;
    return res ? res.clone(true) : null;
  }

  const job = (async (): Promise<THREE.Group | null> => {
    const available = await getAvailableModelFiles();
    if (!available.has(modelFile)) {
      modelCache.set(modelFile, null);
      return null;
    }

    try {
      const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js'),
      ]);
      const loader = new GLTFLoader();
      const draco = new DRACOLoader();
      draco.setDecoderPath('./models/draco/');
      loader.setDRACOLoader(draco);

      const gltf = await loader.loadAsync(`./models/${modelFile}`);
      const root = gltf.scene;

      // Auto-align floor contact at y = 0 if slightly offset
      const box = new THREE.Box3().setFromObject(root);
      if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.02 && Math.abs(box.min.y) < 1.5) {
        root.position.y -= box.min.y;
      }

      const glassSet = new Set(glassNodeNames);
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          const isGlass = glassSet.has(obj.name) || obj.name.toLowerCase().includes('glass');
          const isEmissive = obj.name.includes('Filament') || obj.name.includes('Phosphor');
          obj.castShadow = !isGlass && !isEmissive;
          obj.receiveShadow = !isEmissive;
          obj.userData.isHeroAsset = true;
          obj.userData.isEmissiveHero = isEmissive;
          obj.userData.isGlassHero = isGlass;

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
            if (isGlass) {
              if (mat instanceof THREE.MeshPhysicalMaterial) {
                mat.transmission = 0;
              }
              mat.transparent = true;
              mat.opacity = 0.16;
              mat.roughness = 0.14;
              mat.metalness = 0.04;
              mat.envMapIntensity = 0.45;
              mat.side = THREE.FrontSide;
              mat.depthWrite = false;
              mat.color.setHex(0xd8e4ee);
            } else if (!isEmissive) {
              mat.normalMap = null;
              mat.bumpMap = null;
              mat.envMapIntensity = 1.45;
              mat.metalness = Math.min(mat.metalness, 0.78);
              mat.roughness = Math.max(mat.roughness, 0.24);
              mat.needsUpdate = true;
            }
          }
        }
      });

      draco.dispose();
      modelCache.set(modelFile, root);
      return root;
    } catch {
      modelCache.set(modelFile, null);
      return null;
    } finally {
      inflightModels.delete(modelFile);
    }
  })();

  inflightModels.set(modelFile, job);
  const loaded = await job;
  return loaded ? loaded.clone(true) : null;
}
