import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Procedural skinned body assembly.
 *
 * The fighter rig is a hierarchy of joint Groups driven by FighterModel3D.updatePose.
 * This module bakes the rigid body segment meshes (pelvis, torso, arms, legs...) into
 * ONE continuous SkinnedMesh sharing a Bone hierarchy that mirrors those joint Groups.
 *
 * - Bind pose  : the construction pose (identity weights -> rest pose renders identically
 *                to the old rigid assembly).
 * - Per frame  : joint Group local transforms are copied onto the mirrored bones, so the
 *                skinned body follows every existing pose/hit-stop/attack animation.
 * - Blending   : vertices near a joint hinge receive dual weights (primary + neighbor
 *                bone) with a smoothstep falloff, so elbows/knees/waist/shoulders deform
 *                as continuous surfaces instead of disjoint tubes.
 *
 * Armor plates, belts, capes, hands, boots, head and weapons stay as rigid children of
 * the joint Groups — exactly like a real game character (skinned body + attached gear).
 */

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (p: number): number => {
  const c = clamp01(p);
  return c * c * (3 - 2 * c);
};

export interface SkinnedPart {
  /** Body segment mesh, still parented to its joint (bind pose) when passed in. */
  mesh: THREE.Mesh;
  /** Material for this segment (becomes one entry of the merged material array). */
  material: THREE.Material;
  /** Primary joint object (mesh's parent) — resolved to a bone via `joints`. */
  joint: THREE.Object3D;
  /** Local Y of the joint hinge axis in the mesh's own space. */
  hingeY: number;
  /** Falloff radius around the hinge for dual weighting (0 = rigid). */
  blendRadius: number;
  /** Neighbor joint across the hinge (receives partial weight near the hinge). */
  blendWith?: THREE.Object3D;
}

export interface SkinnedJoint {
  obj: THREE.Object3D;
  /** Parent joint (must appear earlier in the list); omitted for the root. */
  parent?: THREE.Object3D;
}

export interface SkinnedBody {
  skinned: THREE.SkinnedMesh;
  /** Copies current joint Group local transforms onto the mirrored bones. Call after posing. */
  sync: () => void;
}

export function buildSkinnedBody(
  root: THREE.Object3D,
  parts: SkinnedPart[],
  joints: SkinnedJoint[]
): SkinnedBody {
  if (parts.length === 0) throw new Error('buildSkinnedBody: no parts');
  if (joints.length === 0 || joints.length > 16) {
    throw new Error(`buildSkinnedBody: bad joint count ${joints.length}`);
  }

  // ---- 1. Mirrored bone hierarchy (same local transforms, same parenting) ----
  const boneOf = new Map<THREE.Object3D, THREE.Bone>();
  const boneRoot = new THREE.Bone();
  const bones: THREE.Bone[] = [];
  for (const j of joints) {
    if (boneOf.has(j.obj)) throw new Error('buildSkinnedBody: duplicate joint');
    const b = new THREE.Bone();
    b.position.copy(j.obj.position);
    b.quaternion.copy(j.obj.quaternion);
    b.scale.copy(j.obj.scale);
    boneOf.set(j.obj, b);
    bones.push(b);
    const parentBone = j.parent ? boneOf.get(j.parent) : undefined;
    if (j.parent && !parentBone) {
      throw new Error('buildSkinnedBody: parent joint must appear before child');
    }
    (parentBone ?? boneRoot).add(b);
  }

  // ---- 2. Bake every segment into SkinnedMesh space (root space at bind) ----
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const indexByJoint = new Map<THREE.Object3D, number>();
  joints.forEach((j, i) => indexByJoint.set(j.obj, i));

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  for (const part of parts) {
    const primary = indexByJoint.get(part.joint);
    if (primary === undefined) throw new Error('buildSkinnedBody: part joint not in joints list');
    let blend = -1;
    if (part.blendWith && part.blendRadius > 0) {
      const bi = indexByJoint.get(part.blendWith);
      if (bi === undefined) throw new Error('buildSkinnedBody: blendWith joint not in joints list');
      blend = bi;
    }

    const geo = part.mesh.geometry;
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    if (!geo.getAttribute('uv')) {
      const count = geo.getAttribute('position').count;
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }

    // Weights from ORIGINAL local positions (before baking to root space).
    const pos = geo.getAttribute('position');
    const count = pos.count;
    const skinIndex = new Float32Array(count * 4);
    const skinWeight = new Float32Array(count * 4);
    for (let v = 0; v < count; v++) {
      let wBlend = 0;
      if (blend >= 0) {
        const d = Math.abs(pos.getY(v) - part.hingeY) / part.blendRadius;
        wBlend = 0.5 * (1 - smoothstep(d)); // 0.5 at the hinge, 0 at radius edge
      }
      const o = v * 4;
      skinIndex[o] = primary;
      skinWeight[o] = 1 - wBlend;
      skinIndex[o + 1] = blend >= 0 ? blend : 0;
      skinWeight[o + 1] = wBlend;
    }
    geo.setAttribute('skinIndex', new THREE.Float32BufferAttribute(skinIndex, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));

    // Bake world (root-space) transform into the geometry.
    const bake = new THREE.Matrix4()
      .copy(rootInv)
      .multiply(part.mesh.matrixWorld);
    geo.applyMatrix4(bake);

    geometries.push(geo);
    materials.push(part.material);

    // Retire the rigid segment — it lives on inside the merged mesh now.
    part.mesh.removeFromParent();
  }

  const merged = mergeGeometries(geometries, true);
  if (!merged) throw new Error('buildSkinnedBody: mergeGeometries failed');

  const skinned = new THREE.SkinnedMesh(merged, materials);
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.frustumCulled = false; // poses can extend past the rest-pose bounds
  skinned.add(boneRoot);
  root.add(skinned);

  // Bind in the construction pose (bones already carry their mirrored local transforms).
  skinned.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  skinned.bind(skeleton);

  const sync = (): void => {
    for (let i = 0; i < joints.length; i++) {
      const src = joints[i].obj;
      const dst = bones[i];
      dst.position.copy(src.position);
      dst.quaternion.copy(src.quaternion);
      dst.scale.copy(src.scale);
    }
  };
  sync();

  return { skinned, sync };
}
