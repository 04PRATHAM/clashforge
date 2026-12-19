import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

let loadPromise: Promise<GLTF | null> | null = null;
let cachedGltf: GLTF | null = null;

function resolveModelUrl(): string {
  const metaEnv = (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env;
  const base = metaEnv?.BASE_URL ? metaEnv.BASE_URL : '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}models/quaternius_base.glb`;
}

function smoothGeometryNormals(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  if (!pos) return;
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  if (!norm) return;

  const accum = new Map<string, [number, number, number]>();
  const keyFor = (i: number) =>
    `${Math.round(pos.getX(i) * 2000)}_${Math.round(pos.getY(i) * 2000)}_${Math.round(pos.getZ(i) * 2000)}`;

  for (let i = 0; i < pos.count; i++) {
    const k = keyFor(i);
    let entry = accum.get(k);
    if (!entry) {
      entry = [0, 0, 0];
      accum.set(k, entry);
    }
    entry[0] += norm.getX(i);
    entry[1] += norm.getY(i);
    entry[2] += norm.getZ(i);
  }

  for (let i = 0; i < pos.count; i++) {
    const e = accum.get(keyFor(i))!;
    const len = Math.hypot(e[0], e[1], e[2]) || 1;
    norm.setXYZ(i, e[0] / len, e[1] / len, e[2] / len);
  }
  norm.needsUpdate = true;
}

/**
 * Loads and caches the CC0 Quaternius humanoid base glTF (quaternius_base.glb).
 * Safe to call repeatedly across screens and rapid role switches.
 */
export function preloadBaseCharacterGltf(): Promise<GLTF | null> {
  if (cachedGltf) return Promise.resolve(cachedGltf);
  if (!loadPromise) {
    const loader = new GLTFLoader();
    loadPromise = loader
      .loadAsync(resolveModelUrl())
      .then((gltf) => {
        // Pre-smooth low-poly facets once on load without altering UVs or skin weights
        gltf.scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.geometry) {
            smoothGeometryNormals(obj.geometry);
          }
        });
        cachedGltf = gltf;
        return gltf;
      })
      .catch(() => null);
  }
  return loadPromise;
}

export function getCachedBaseCharacterGltf(): GLTF | null {
  return cachedGltf;
}

export function cloneBaseCharacterInstance(gltf: GLTF): {
  root: THREE.Object3D;
  clips: THREE.AnimationClip[];
  bones: Map<string, THREE.Bone>;
} {
  const root = SkeletonUtils.clone(gltf.scene);
  const bones = new Map<string, THREE.Bone>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Bone) {
      bones.set(obj.name, obj);
      const clean = obj.name.replace(/\./g, '');
      if (!bones.has(clean)) bones.set(clean, obj);
    } else if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = false;
    }
  });
  return { root, clips: gltf.animations, bones };
}

// Defer network/glTF loading until first user interaction (or explicit Battle/Forge mount)
// so initial page paint and interactive readiness remain instant.
let interactionHooked = false;
if (typeof window !== 'undefined' && !interactionHooked) {
  interactionHooked = true;
  const kickPreload = () => {
    window.removeEventListener('pointerdown', kickPreload);
    window.removeEventListener('keydown', kickPreload);
    void preloadBaseCharacterGltf();
  };
  window.addEventListener('pointerdown', kickPreload, { once: true, passive: true });
  window.addEventListener('keydown', kickPreload, { once: true, passive: true });
}
