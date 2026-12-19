import * as THREE from 'three';
import { ELEMENTS } from '../data/elements';
import { ROLES } from '../data/roles';
import { AttackVariant, FighterAnimState, FighterBuild, WeaponId } from '../types/game';
import {
  ArmorVeinPattern,
  createArmorClothTexture,
  createArmorVeinEmissiveTexture,
  createBrushedMetalTexture,
  createChainmailTexture,
  createClothWeaveTexture,
  createContactShadowTexture,
  createFaceEmissiveTexture,
  createFaceMaskTexture,
  FaceMaskStyle,
} from './CharacterTextures';
import { blendToReference, referenceArchetype, ReferenceArchetype, REFERENCE_ARMOR, GOLD_FILIGREE } from './ReferenceArmor';
import { getCachedBaseCharacterGltf, preloadBaseCharacterGltf, cloneBaseCharacterInstance } from './BaseModelLoader';
import { buildGltfFaceMaskOverlay, buildRedesignedRoleOverlay, ColossusRig, RoleArmorContext } from './RoleArmorBuilder';
import { buildSkinnedBody, SkinnedJoint, SkinnedPart } from './SkinnedBody';
import { AURA_COLOR, createAura, type AuraFx, type AuraQuality } from './AuraEffects';
import {
  WEAPON_GRIPS,
  resolveWeaponPose,
  splitArmPose,
  fingerCurlEuler,
  gripCurlAmount,
  solveArmIK,
  type ArmPose,
  type FingerName,
  type GripId,
  type ResolvedArmPose,
  type Seat,
  type WeaponGripSpec,
} from './WeaponGrips';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

// ---- Attack motion easing helpers (weighty realistic timing) ----
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInQuad = (p: number): number => p * p;
const easeOutCubic = (p: number): number => 1 - Math.pow(1 - p, 3);
const smoothstep = (p: number): number => { const c = clamp01(p); return c * c * (3 - 2 * c); };

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _mTarget = new THREE.Matrix4();
const _mParentInv = new THREE.Matrix4();
const _mLocal = new THREE.Matrix4();
const _mGroupInv = new THREE.Matrix4();
const _mWorldTarget = new THREE.Matrix4();
const _sTemp = new THREE.Vector3();

export interface FighterPose3D {
  x: number;
  y: number;
  facing: 1 | -1;
  anim: FighterAnimState;
  animTime: number;
  attackProgress?: number;
  attackPhase?: 'none' | 'windup' | 'active' | 'recovery';
  attackVariant?: AttackVariant;
  awakening?: boolean;
  hitFlash?: number;
  blocking?: boolean;
  counterStance?: boolean;
  grounded?: boolean;
}

interface LoftSlice {
  y: number;
  rx: number;
  rzFront: number;
  rzBack: number;
  offsetZ?: number;
  squareness?: number; // 0 = oval, 0.35 = sculpted angular/armored cross-section
}

// Builds true non-spherical sculpted anatomical human meshes from asymmetric cross-sections
function buildLoftedAnatomy(
  slices: LoftSlice[],
  radialSegs: number,
  mat: THREE.Material
): THREE.Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const minY = slices[0].y;
  const maxY = slices[slices.length - 1].y;
  const spanY = Math.max(0.001, maxY - minY);

  for (let i = 0; i < slices.length; i++) {
    const s = slices[i];
    const sq = s.squareness ?? 0.12;
    const offZ = s.offsetZ ?? 0;
    const v = (s.y - minY) / spanY;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Super-ellipse shaping gives crisp anatomical muscle/armor planes instead of round tubes
      const pow = 2 - sq;
      const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / pow);
      const sz = Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / pow);

      const x = sx * s.rx;
      const rz = sz >= 0 ? s.rzFront : s.rzBack;
      const z = sz * rz + offZ;

      positions.push(x, s.y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < slices.length - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeExtruded(
  shape: THREE.Shape,
  depth: number,
  mat: THREE.Material,
  bevel = 0.018
): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  });
  geo.translate(0, 0, -depth * 0.5);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds turned cylindrical hardware (pommels, hafts, tsubas, hammer drums)
 * with chamfered steps that catch rim & specular highlights.
 */
function makeLathe(
  profile: Array<[number, number]>,
  segments: number,
  mat: THREE.Material
): THREE.Mesh {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(pts, segments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildWeaponMesh3D(
  weapon: WeaponId,
  elemColor: string,
  glowColor: string
): THREE.Group {
  const g = new THREE.Group();
  const brushedTex = createBrushedMetalTexture();

  const steelMat = new THREE.MeshPhysicalMaterial({
    color: 0x4a4a4e, // brushed battle-worn steel
    metalness: 0.95,
    roughness: 0.26,
    clearcoat: 0.3,
    clearcoatRoughness: 0.16,
    anisotropy: 0.6,        // directional brushed-metal highlight
    anisotropyRotation: 0,
    envMapIntensity: 1.35,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.008,
  });
  const darkMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1a1e, // dark gunmetal
    metalness: 0.82,
    roughness: 0.4,
    clearcoat: 0.5,
    clearcoatRoughness: 0.22,
    anisotropy: 0.35,
    envMapIntensity: 1.2,
    roughnessMap: brushedTex,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3a734,
    metalness: 0.95,
    roughness: 0.18,
    clearcoat: 0.4,
    clearcoatRoughness: 0.14,
    anisotropy: 0.45,
    envMapIntensity: 1.4,
    roughnessMap: brushedTex,
  });
  const glowMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(glowColor),
    emissive: new THREE.Color(elemColor),
    emissiveIntensity: 0.5, // restrained energy, not neon
    metalness: 0.4,
    roughness: 0.22,
  });
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(glowColor),
    emissiveIntensity: 0.7, // realistic core glint
    roughness: 0.15,
    metalness: 0.3,
  });

  switch (weapon) {
    case 'colossal_greatsword': {
      const grip = buildLoftedAnatomy(
        [
          { y: -0.18, rx: 0.07, rzFront: 0.07, rzBack: 0.07, squareness: 0.3 },
          { y: -0.1, rx: 0.038, rzFront: 0.038, rzBack: 0.038 },
          { y: 0.36, rx: 0.044, rzFront: 0.044, rzBack: 0.044 },
        ],
        10,
        darkMetalMat
      );
      g.add(grip);

      const guardShape = new THREE.Shape();
      guardShape.moveTo(-0.34, 0.48);
      guardShape.quadraticCurveTo(-0.14, 0.38, 0, 0.4);
      guardShape.quadraticCurveTo(0.14, 0.38, 0.34, 0.48);
      guardShape.lineTo(0.24, 0.35);
      guardShape.lineTo(0, 0.34);
      guardShape.lineTo(-0.24, 0.35);
      guardShape.closePath();
      g.add(makeExtruded(guardShape, 0.08, steelMat, 0.015));

      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.08, 0.42);
      bladeShape.lineTo(-0.13, 0.62);
      bladeShape.lineTo(-0.11, 2.05);
      bladeShape.lineTo(0, 2.38);
      bladeShape.lineTo(0.11, 2.05);
      bladeShape.lineTo(0.13, 0.62);
      bladeShape.lineTo(0.08, 0.42);
      bladeShape.closePath();
      g.add(makeExtruded(bladeShape, 0.04, steelMat, 0.015));

      const edgeShape = new THREE.Shape();
      edgeShape.moveTo(-0.022, 0.48);
      edgeShape.lineTo(-0.028, 2.02);
      edgeShape.lineTo(0, 2.26);
      edgeShape.lineTo(0.028, 2.02);
      edgeShape.lineTo(0.022, 0.48);
      edgeShape.closePath();
      g.add(makeExtruded(edgeShape, 0.055, coreMat, 0.008));
      break;
    }

    case 'twin_daggers': {
      const grip = makeLathe(
        [
          [0.052, -0.04],
          [0.06, -0.01],
          [0.036, 0.02],
          [0.034, 0.24],
          [0.046, 0.26],
        ],
        14,
        darkMetalMat
      );
      g.add(grip);

      const tsuba = makeLathe(
        [
          [0.04, 0.26],
          [0.105, 0.27],
          [0.105, 0.295],
          [0.04, 0.305],
        ],
        16,
        goldMat
      );
      g.add(tsuba);

      const curveBlade = new THREE.Shape();
      curveBlade.moveTo(-0.035, 0.29);
      curveBlade.quadraticCurveTo(0.09, 0.72, 0.03, 1.25);
      curveBlade.lineTo(-0.04, 1.08);
      curveBlade.quadraticCurveTo(0.02, 0.7, -0.04, 0.29);
      curveBlade.closePath();
      g.add(makeExtruded(curveBlade, 0.025, steelMat, 0.008));

      const glowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.01, 0.3, 0),
        new THREE.Vector3(0.065, 0.75, 0),
        new THREE.Vector3(0.03, 1.24, 0),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(glowCurve, 14, 0.016, 6, false), coreMat));
      break;
    }

    case 'grappling_chain': {
      const gauntlet = buildLoftedAnatomy(
        [
          { y: -0.05, rx: 0.09, rzFront: 0.09, rzBack: 0.09, squareness: 0.35 },
          { y: 0.15, rx: 0.12, rzFront: 0.12, rzBack: 0.12, squareness: 0.35 },
          { y: 0.28, rx: 0.08, rzFront: 0.08, rzBack: 0.08 },
        ],
        10,
        darkMetalMat
      );
      g.add(gauntlet);

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.28, 0),
        new THREE.Vector3(0.06, 0.55, 0.04),
        new THREE.Vector3(-0.05, 0.85, -0.03),
        new THREE.Vector3(0, 1.12, 0),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.026, 8, false), steelMat));

      const hookShape = new THREE.Shape();
      hookShape.moveTo(0, 1.48);
      hookShape.lineTo(0.2, 1.14);
      hookShape.lineTo(0.06, 1.2);
      hookShape.lineTo(0.04, 1.08);
      hookShape.lineTo(-0.04, 1.08);
      hookShape.lineTo(-0.06, 1.2);
      hookShape.lineTo(-0.2, 1.14);
      hookShape.closePath();
      g.add(makeExtruded(hookShape, 0.04, coreMat, 0.01));
      break;
    }

    case 'cyber_railgun': {
      const gunShape = new THREE.Shape();
      gunShape.moveTo(-0.42, -0.06);
      gunShape.lineTo(-0.32, 0.14);
      gunShape.lineTo(0.18, 0.16);
      gunShape.lineTo(0.28, 0.24);
      gunShape.lineTo(1.18, 0.2);
      gunShape.lineTo(1.28, 0.11);
      gunShape.lineTo(0.72, 0.09);
      gunShape.lineTo(0.72, 0.01);
      gunShape.lineTo(1.22, -0.01);
      gunShape.lineTo(1.12, -0.1);
      gunShape.lineTo(0.22, -0.11);
      gunShape.lineTo(0.12, -0.26);
      gunShape.lineTo(-0.02, -0.26);
      gunShape.lineTo(0.03, -0.08);
      gunShape.closePath();
      g.add(makeExtruded(gunShape, 0.11, darkMetalMat, 0.015));

      const scope = makeLathe(
        [
          [0.056, -0.22],
          [0.062, -0.18],
          [0.038, -0.14],
          [0.038, 0.14],
          [0.052, 0.18],
          [0.048, 0.23],
        ],
        14,
        steelMat
      );
      scope.rotation.z = Math.PI * 0.5;
      scope.position.set(0.32, 0.29, 0);
      g.add(scope);

      const beamCore = makeLathe(
        [
          [0.024, -0.55],
          [0.03, 0],
          [0.024, 0.55],
        ],
        10,
        coreMat
      );
      beamCore.rotation.z = Math.PI * 0.5;
      beamCore.position.set(0.72, 0.05, 0);
      g.add(beamCore);

      g.rotation.y = Math.PI * 0.5;
      break;
    }

    case 'tower_shield': {
      const shieldShape = new THREE.Shape();
      shieldShape.moveTo(0, 0.82);
      shieldShape.lineTo(0.38, 0.62);
      shieldShape.lineTo(0.42, -0.12);
      shieldShape.lineTo(0, -0.62);
      shieldShape.lineTo(-0.42, -0.12);
      shieldShape.lineTo(-0.38, 0.62);
      shieldShape.closePath();
      g.add(makeExtruded(shieldShape, 0.09, steelMat, 0.02));

      const bossShape = new THREE.Shape();
      bossShape.moveTo(0, 0.24);
      bossShape.lineTo(0.14, 0.08);
      bossShape.lineTo(0, -0.14);
      bossShape.lineTo(-0.14, 0.08);
      bossShape.closePath();
      const boss = makeExtruded(bossShape, 0.05, coreMat, 0.01);
      boss.position.z = 0.06;
      g.add(boss);
      break;
    }

    case 'rocket_hammer': {
      const haft = buildLoftedAnatomy(
        [
          { y: -0.12, rx: 0.05, rzFront: 0.05, rzBack: 0.05 },
          { y: 0.7, rx: 0.04, rzFront: 0.04, rzBack: 0.04 },
          { y: 1.55, rx: 0.055, rzFront: 0.055, rzBack: 0.055 },
        ],
        10,
        darkMetalMat
      );
      g.add(haft);

      const head = makeLathe(
        [
          [0.18, -0.38],
          [0.25, -0.34],
          [0.25, -0.12],
          [0.21, 0],
          [0.25, 0.12],
          [0.26, 0.34],
          [0.2, 0.38],
        ],
        14,
        steelMat
      );
      head.rotation.z = Math.PI * 0.5;
      head.position.y = 1.52;
      g.add(head);

      const face = makeLathe(
        [
          [0.22, -0.05],
          [0.27, -0.02],
          [0.27, 0.02],
          [0.2, 0.06],
        ],
        12,
        coreMat
      );
      face.rotation.z = Math.PI * 0.5;
      face.position.set(0.39, 1.52, 0);
      g.add(face);

      const nozzle = makeLathe(
        [
          [0.17, -0.15],
          [0.14, 0],
          [0.06, 0.16],
        ],
        12,
        glowMat
      );
      nozzle.rotation.z = Math.PI * 0.5;
      nozzle.position.set(-0.48, 1.52, 0);
      g.add(nozzle);
      break;
    }

    case 'sudarshana_chakram': {
      // Anime chakram: golden-orange plasma rim with sawtooth light blades,
      // floating on the raised index finger
      const fingerGroup = new THREE.Group();
      fingerGroup.position.set(0.13, 0.52, 0.03);
      // Lay the disc flat (normal +Y) so the Y-spin rotates it like a disc
      // spinning on the fingertip instead of tumbling end-over-end.
      fingerGroup.rotation.x = -Math.PI * 0.5;

      // Plasma rim (glowing outer ring)
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.05, 10, 36), coreMat);
      rim.position.y = 0;
      fingerGroup.add(rim);

      // Inner plasma core
      const innerGlow = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.02, 8, 24), glowMat);
      innerGlow.position.y = 0;
      fingerGroup.add(innerGlow);

      // Hub
      const hub = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 16), goldMat);
      hub.position.y = 0;
      fingerGroup.add(hub);

      // Sawtooth light blades around the rim
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(-0.04, 0);
      bladeShape.quadraticCurveTo(0.08, 0.16, 0.02, 0.26);
      bladeShape.quadraticCurveTo(-0.02, 0.15, 0.04, 0);
      bladeShape.closePath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const b = makeExtruded(bladeShape, 0.025, glowMat, 0.005);
        b.position.set(Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0);
        b.rotation.z = a - Math.PI * 0.5;
        fingerGroup.add(b);
      }
      g.add(fingerGroup);
      (g as any).userData.chakramFinger = fingerGroup;
      break;
    }

    case 'colossal_gada': {
      const shaft = buildLoftedAnatomy(
        [
          { y: -0.1, rx: 0.07, rzFront: 0.07, rzBack: 0.07 },
          { y: 0.1, rx: 0.038, rzFront: 0.038, rzBack: 0.038 },
          { y: 1.25, rx: 0.048, rzFront: 0.048, rzBack: 0.048 },
          { y: 1.32, rx: 0.11, rzFront: 0.11, rzBack: 0.11 },
          { y: 1.38, rx: 0.06, rzFront: 0.06, rzBack: 0.06 },
        ],
        12,
        darkMetalMat
      );
      g.add(shaft);

      const maceHead = buildLoftedAnatomy(
        [
          { y: 1.36, rx: 0.08, rzFront: 0.08, rzBack: 0.08 },
          { y: 1.5, rx: 0.32, rzFront: 0.32, rzBack: 0.32 },
          { y: 1.68, rx: 0.39, rzFront: 0.39, rzBack: 0.39 },
          { y: 1.88, rx: 0.34, rzFront: 0.34, rzBack: 0.34 },
          { y: 2.02, rx: 0.14, rzFront: 0.14, rzBack: 0.14 },
          { y: 2.25, rx: 0.02, rzFront: 0.02, rzBack: 0.02 },
        ],
        14,
        goldMat
      );
      g.add(maceHead);

      for (let i = 0; i < 4; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.024, 6, 18), glowMat);
        rib.position.y = 1.69;
        rib.rotation.y = (i * Math.PI) / 4;
        g.add(rib);
      }
      break;
    }

    case 'vajra_trishul': {
      const pole = buildLoftedAnatomy(
        [
          { y: -0.25, rx: 0.055, rzFront: 0.055, rzBack: 0.055 },
          { y: 0, rx: 0.036, rzFront: 0.036, rzBack: 0.036 },
          { y: 1.48, rx: 0.04, rzFront: 0.04, rzBack: 0.04 },
          { y: 1.56, rx: 0.11, rzFront: 0.11, rzBack: 0.11 },
          { y: 1.65, rx: 0.05, rzFront: 0.05, rzBack: 0.05 },
        ],
        12,
        darkMetalMat
      );
      g.add(pole);

      const prongShape = new THREE.Shape();
      prongShape.moveTo(-0.34, 2.08);
      prongShape.bezierCurveTo(-0.38, 1.72, -0.18, 1.56, 0, 1.58);
      prongShape.bezierCurveTo(0.18, 1.56, 0.38, 1.72, 0.34, 2.08);
      prongShape.bezierCurveTo(0.29, 1.82, 0.15, 1.69, 0, 1.68);
      prongShape.bezierCurveTo(-0.15, 1.69, -0.29, 1.82, -0.34, 2.08);
      prongShape.closePath();
      g.add(makeExtruded(prongShape, 0.045, goldMat, 0.012));

      const spearShape = new THREE.Shape();
      spearShape.moveTo(0, 2.38);
      spearShape.quadraticCurveTo(0.11, 1.98, 0.045, 1.62);
      spearShape.lineTo(-0.045, 1.62);
      spearShape.quadraticCurveTo(-0.11, 1.98, 0, 2.38);
      spearShape.closePath();
      g.add(makeExtruded(spearShape, 0.045, coreMat, 0.012));
      break;
    }

    case 'urumi_whip': {
      const hiltShape = new THREE.Shape();
      hiltShape.moveTo(-0.09, -0.04);
      hiltShape.lineTo(-0.12, 0.24);
      hiltShape.lineTo(0.12, 0.24);
      hiltShape.lineTo(0.09, -0.04);
      hiltShape.closePath();
      g.add(makeExtruded(hiltShape, 0.08, steelMat, 0.01));

      const whipCurve1 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.24, 0),
        new THREE.Vector3(0.22, 0.65, 0.08),
        new THREE.Vector3(-0.24, 1.15, -0.06),
        new THREE.Vector3(0.18, 1.65, 0.05),
        new THREE.Vector3(-0.08, 2.05, 0),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(whipCurve1, 28, 0.026, 8, false), coreMat));

      const whipCurve2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.03, 0.24, 0),
        new THREE.Vector3(-0.18, 0.62, -0.06),
        new THREE.Vector3(0.2, 1.08, 0.07),
        new THREE.Vector3(-0.12, 1.56, -0.04),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(whipCurve2, 24, 0.02, 6, false), glowMat));
      break;
    }

    case 'bagh_nakh': {
      const bar = makeLathe(
        [
          [0.045, -0.12],
          [0.036, -0.09],
          [0.036, 0.09],
          [0.045, 0.12],
        ],
        12,
        darkMetalMat
      );
      bar.rotation.z = Math.PI * 0.5;
      bar.position.y = 0.08;
      g.add(bar);

      const clawShape = new THREE.Shape();
      clawShape.moveTo(0, 0);
      clawShape.quadraticCurveTo(0.06, 0.22, 0.01, 0.46);
      clawShape.quadraticCurveTo(-0.04, 0.22, -0.03, 0);
      clawShape.closePath();

      for (let i = -1.5; i <= 1.5; i += 1) {
        const claw = makeExtruded(clawShape, 0.02, coreMat, 0.004);
        claw.position.set(i * 0.055, 0.1, 0);
        claw.rotation.y = Math.PI * 0.5;
        g.add(claw);
      }
      break;
    }

    case 'gandiva_bow': {
      const bowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, 1.15, 0),
        new THREE.Vector3(-0.36, 0.85, 0),
        new THREE.Vector3(-0.04, 0.45, 0),
        new THREE.Vector3(-0.04, 0.15, 0),
        new THREE.Vector3(-0.36, -0.25, 0),
        new THREE.Vector3(-0.22, -0.55, 0),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 28, 0.038, 8, false), glowMat));

      const strCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, 1.15, 0),
        new THREE.Vector3(-0.32, 0.3, 0),
        new THREE.Vector3(-0.22, -0.55, 0),
      ]);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(strCurve, 8, 0.01, 4, false), coreMat));

      const arrowShaft = makeLathe(
        [
          [0.024, -0.52],
          [0.016, -0.45],
          [0.018, 0.52],
        ],
        8,
        coreMat
      );
      arrowShaft.rotation.z = Math.PI * 0.5;
      arrowShaft.position.set(0.22, 0.3, 0);
      g.add(arrowShaft);

      const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 4), coreMat);
      arrowHead.rotation.z = -Math.PI * 0.5;
      arrowHead.position.set(0.76, 0.3, 0);
      g.add(arrowHead);
      break;
    }
  }

  return g;
}

export class FighterModel3D {
  public group: THREE.Group;
  private pelvis: THREE.Group;
  private torsoPivot: THREE.Group;
  private headPivot: THREE.Group;
  private shoulderL: THREE.Group;
  private elbowL: THREE.Group;
  private shoulderR: THREE.Group;
  private elbowR: THREE.Group;
  private hipL: THREE.Group;
  private kneeL: THREE.Group;
  private hipR: THREE.Group;
  private kneeR: THREE.Group;
  private weaponMountR: THREE.Group;
  private weaponMountL: THREE.Group;
  /** Mount the main weapon mesh is parented to (seat enforcement reads its world frame). */
  private weaponMountMain: THREE.Group | null = null;
  /** Last resolveWeaponPose output; the seat block blends toward the spec'd carry axis with it. */
  private lastResolved: ResolvedArmPose | null = null;
  private weaponMainMesh: THREE.Group;
  private weaponTipAnchor: THREE.Object3D | null = null; // tracks the blade/head tip for weapon-led VFX
  private weaponScale = 1; // base construction scale (heavy weapons are larger)
  private weaponOffMesh: THREE.Group | null = null; // second mesh for dual-wield (left hand)
  private chakramFinger!: THREE.Group; // raised-index-finger mount for Sudarshana Chakram
  private forearmMountR: THREE.Group | null = null; // shield / chain style forearm mounts
  private forearmMountL: THREE.Group | null = null;
  // --- glTF per-weapon arm & hand override (docs/WEAPON_GRIPS.md §2.4) ---
  // Constant frames captured at attach so pose angles reproduce the procedural
  // joint convention (shX=0 → arm at rest reference) on the Quaternius bones.
  private armKU: Record<'R' | 'L', THREE.Quaternion> = { R: new THREE.Quaternion(), L: new THREE.Quaternion() };
  private armKL: Record<'R' | 'L', THREE.Quaternion> = { R: new THREE.Quaternion(), L: new THREE.Quaternion() };
  private armKW: Record<'R' | 'L', THREE.Quaternion> = { R: new THREE.Quaternion(), L: new THREE.Quaternion() };
  private fingerRestQ = new Map<string, THREE.Quaternion>();
  /** Rest-pose curl axis per finger phalanx (bone-local), sign-tested toward the palm. */
  private fingerCurlAxis = new Map<string, THREE.Vector3>();
  /** Numeric grip check (Step 2): fingertip→palm distance before/after a probe curl. */
  public fingerCurlEvidence: { bone: string; before: number; after: number; pass: boolean }[] = [];
  private armOverrideW = 0;
  private lastOverrideTime = -1;
  // Torso premultiply bookkeeping: clips don't animate Hips rotation (and may
  // skip other torso bones), so each frame's write must be undone before the
  // next one or the rotation accumulates and spins the fighter.
  private torsoBase = new Map<string, THREE.Quaternion>();
  private torsoApplied = new Map<string, THREE.Quaternion>();
  private capeGroup: THREE.Group;
  private capeSegments: THREE.Group[] = [];
  private hangingDetails: THREE.Group[] = [];
  private emissiveMats: THREE.MeshPhysicalMaterial[] = [];
  private awakenGroup: THREE.Group;
  private asuraSpectralGroup: THREE.Group | null = null;
  private asuraSpectralArms: Array<{ shoulder: THREE.Group; elbow: THREE.Group; basePitch: number; side: number }> = [];
  private arcaneRuneGroup: THREE.Group | null = null;
  private maharathiHalo: THREE.Group | null = null;
  private colossusRig: ColossusRig | null = null;
  private jetFlames: THREE.Mesh[] = [];
  private blockShield: THREE.Group;
  private blockRingMat: THREE.MeshPhysicalMaterial;
  private blockFillMat: THREE.MeshBasicMaterial;
  private slashArc: THREE.Mesh;
  private contactShadow: THREE.Mesh;
  private inkOutlineMat: THREE.MeshBasicMaterial | null = null;
  private inkOutlineMeshes: THREE.Object3D[] = [];
  // Per-style energy aura (shape + motion from AuraEffects) & dash afterimages
  private auraFx: AuraFx | null = null;
  private legLen: number;
  private torsoH = 0.96;
  private armorRoleMats!: RoleArmorContext['mats'];
  private proceduralHiddenParts: THREE.Object3D[] = [];
  private proceduralSkinnedMesh: THREE.SkinnedMesh | null = null;
  private gltfHeadMaskGroup: THREE.Group | null = null;
  private pelvisArmorGroup: THREE.Group | null = null;
  private torsoArmorGroup: THREE.Group | null = null;
  private shoulderCapGroupR: THREE.Group | null = null;
  private shoulderCapGroupL: THREE.Group | null = null;
  private elbowArmorGroupR: THREE.Group | null = null;
  private elbowArmorGroupL: THREE.Group | null = null;
  private hipArmorGroupR: THREE.Group | null = null;
  private hipArmorGroupL: THREE.Group | null = null;
  private kneeArmorGroupR: THREE.Group | null = null;
  private kneeArmorGroupL: THREE.Group | null = null;
  private gltfRoot: THREE.Object3D | null = null;
  private gltfBones = new Map<string, THREE.Bone>();
  private gltfMixer: THREE.AnimationMixer | null = null;
  private gltfActions = new Map<string, THREE.AnimationAction>();
  private gltfActiveAction: THREE.AnimationAction | null = null;
  private gltfScale = 1;
  private gltfMuscleFactor = 0;
  private roleSilhouetteScale = { torsoW: 1, shoulderW: 1, armT: 1, legT: 1 };
  private gltfInkOutlines: THREE.Object3D[] = [];
  private inkOutlineEnabled = false;
  private disposed = false;
  private afterimageGroup!: THREE.Group;
  private afterimageMats: THREE.MeshBasicMaterial[] = [];
  // Continuous skinned body: joint Groups -> mirrored Bones (assigned by buildSkinnedBody)
  private syncSkinnedBones: () => void = () => {};

  private veinArmorMat!: THREE.MeshPhysicalMaterial;
  private clothMats: THREE.MeshPhysicalMaterial[] = [];
  private baseGlowColor: THREE.Color;
  private prevX = 0;
  private prevY = 0;
  private build: FighterBuild;

  constructor(build: FighterBuild, options?: { inkOutline?: boolean; auraQuality?: AuraQuality }) {
    this.build = build;
    this.baseGlowColor = new THREE.Color(build.colors.glow);
    this.group = new THREE.Group();

    const role = ROLES[build.role];
    const elem = ELEMENTS[build.element];
    // Reference archetype silhouette tuning (see ReferenceArmor)
    const archetype: ReferenceArchetype = referenceArchetype(build.role);
    const baseS = role.silhouette;
    const s: typeof baseS =
      archetype === 'vanguard'
        ? { ...baseS, shoulderWidth: baseS.shoulderWidth * 1.12, torsoWidth: baseS.torsoWidth * 1.06, armThickness: baseS.armThickness * 1.08, legThickness: baseS.legThickness * 1.08, headScale: baseS.headScale * 0.94 }
        : archetype === 'brawler'
        ? { ...baseS, shoulderWidth: baseS.shoulderWidth * 1.06, torsoWidth: baseS.torsoWidth * 1.1, armThickness: baseS.armThickness * 1.18, legThickness: baseS.legThickness * 1.12, headScale: baseS.headScale * 0.92 }
        : { ...baseS, torsoWidth: baseS.torsoWidth * 0.94, armThickness: baseS.armThickness * 0.97, legThickness: baseS.legThickness * 0.98 };
    this.roleSilhouetteScale = {
      torsoW: s.torsoWidth,
      shoulderW: s.shoulderWidth,
      armT: s.armThickness,
      legT: s.legThickness,
    };

    const clothTex = createArmorClothTexture(
      blendToReference(build.colors.primary, 0.22),
      REFERENCE_ARMOR.steel,
      REFERENCE_ARMOR.trimWarm
    );
    const brushedTex = createBrushedMetalTexture();
    const weaveTex = createClothWeaveTexture();
    const chainmailTex = createChainmailTexture();

    const isHeavyArchetype =
      build.role === 'colossus_tanker' || build.role === 'heavy_knight' || build.role === 'asura_titan';
    const isDuelistArchetype =
      build.role === 'maharathi_warrior' || build.role === 'dual_swordist' || build.role === 'kalari_assassin';
    const isHoodedArchetype =
      build.role === 'kalari_assassin' || build.role === 'dual_swordist' || build.role === 'arcane_weaver';

    const faceStyle: FaceMaskStyle =
      build.role === 'asura_titan'
        ? 'asura_mask'
        : build.role === 'colossus_tanker'
        ? 'cyclops_helm'
        : build.role === 'mecha_gunner' || build.role === 'heavy_knight'
        ? 'single_eye_visor'
        : isHeavyArchetype
        ? 'armored_helm'
        : build.role === 'kalari_assassin' || build.role === 'arcane_weaver'
        ? 'hooded_single_eye'
        : build.role === 'dual_swordist'
        ? 'half_mask_single_eye'
        : isHoodedArchetype
        ? 'masked_nomad'
        : 'human_warrior';

    const veinPattern: ArmorVeinPattern =
      build.role === 'asura_titan'
        ? 'war_markings'
        : build.role === 'maharathi_warrior' || build.role === 'arcane_weaver'
        ? 'kavacha'
        : build.role === 'kalari_assassin' || build.role === 'dual_swordist'
        ? 'wraps'
        : 'circuit';

    const faceTex = createFaceMaskTexture(build.colors.primary, elem.color, faceStyle);
    const faceEmissiveTex = createFaceEmissiveTexture(elem.color, faceStyle);
    const veinTex = createArmorVeinEmissiveTexture(elem.color, veinPattern);

    // Distinct Physical PBR materials: metallic anodized armor + emissive energy veins vs sheen cloth vs leather
    const tunicMat = new THREE.MeshPhysicalMaterial({
      map: clothTex,
      emissive: new THREE.Color(REFERENCE_ARMOR.trimWarm),
      emissiveMap: veinTex,
      emissiveIntensity: 0.16,
      metalness: isHeavyArchetype || build.role === 'mecha_gunner' ? 0.72 : 0.14,
      roughness: isHeavyArchetype || build.role === 'mecha_gunner' ? 0.32 : 0.72,
      clearcoat: isHeavyArchetype || build.role === 'mecha_gunner' ? 0.65 : 0.08,
      clearcoatRoughness: 0.2,
      sheen: isHeavyArchetype ? 0 : 0.52,
      sheenRoughness: 0.58,
      roughnessMap: isHeavyArchetype ? brushedTex : weaveTex,
      bumpMap: isHeavyArchetype ? brushedTex : weaveTex,
      bumpScale: 0.008,
    });
    const trousersMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(REFERENCE_ARMOR.cloth),
      metalness: 0.0,
      roughness: 0.85,
      sheen: 0.5,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(build.colors.secondary),
      bumpMap: weaveTex,
      bumpScale: 0.007,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(
        build.role === 'maharathi_warrior' ? '#e6a825' : archetype === 'duelist' ? GOLD_FILIGREE : REFERENCE_ARMOR.steel
      ),
      emissive: new THREE.Color(REFERENCE_ARMOR.trimWarm),
      emissiveIntensity: 0.1,
      metalness: 0.86,
      roughness: 0.24,
      clearcoat: 0.55,
      clearcoatRoughness: 0.18,
      roughnessMap: brushedTex,
    });
    // Dark matte obsidian / battle-worn gunmetal layered armor plates
    const obsidianMat = new THREE.MeshPhysicalMaterial({
      color: isHeavyArchetype ? REFERENCE_ARMOR.plateDark : isDuelistArchetype ? REFERENCE_ARMOR.obsidian : REFERENCE_ARMOR.plateDark,
      metalness: isHeavyArchetype ? 0.62 : 0.44,
      roughness: isHeavyArchetype ? 0.46 : 0.54,
      clearcoat: isDuelistArchetype ? 0.35 : 0.24,
      clearcoatRoughness: 0.32,
      roughnessMap: brushedTex,
      bumpMap: brushedTex,
      bumpScale: 0.011,
    });
    // Articulated dark chainmail & padded undersuit material for flexible joint gaps
    const chainmailMat = new THREE.MeshPhysicalMaterial({
      map: chainmailTex,
      color: REFERENCE_ARMOR.joint,
      metalness: 0.78,
      roughness: 0.44,
      bumpMap: chainmailTex,
      bumpScale: 0.016,
    });
    // Carved molten-gold / neon-rune trim strips edging plates, gauntlets, belt, and knees
    const trimColor =
      build.role === 'maharathi_warrior'
        ? '#ffd166'
        : archetype === 'duelist'
        ? GOLD_FILIGREE // subtle gold filigree trim (duelist)
        : archetype === 'brawler'
        ? blendToReference(build.colors.secondary, 0.55) // color-blocked accent (brawler)
        : REFERENCE_ARMOR.steelLight; // neutral gray steel (vanguard)
    const moltenTrimMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(trimColor),
      emissive: new THREE.Color(build.role === 'maharathi_warrior' ? '#ff9e00' : REFERENCE_ARMOR.trimWarm),
      emissiveIntensity: build.role === 'maharathi_warrior' ? 1.38 : 0.12,
      metalness: 0.88,
      roughness: 0.2,
    });
    const furCollarMat = new THREE.MeshPhysicalMaterial({
      color: REFERENCE_ARMOR.warmShadow,
      metalness: 0.0,
      roughness: 0.92,
      sheen: 0.72,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(build.colors.secondary),
      bumpMap: weaveTex,
      bumpScale: 0.014,
    });
    const sashClothMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(
        build.role === 'kalari_assassin' || build.role === 'maharathi_warrior' ? '#a61c3c' : REFERENCE_ARMOR.warmShadow
      ).multiplyScalar(0.82),
      metalness: 0.0,
      roughness: 0.82,
      sheen: 0.58,
      sheenRoughness: 0.58,
      bumpMap: weaveTex,
      bumpScale: 0.008,
    });
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: REFERENCE_ARMOR.leather,
      metalness: 0.12,
      roughness: 0.6,
      clearcoat: 0.18,
      clearcoatRoughness: 0.45,
      bumpMap: weaveTex,
      bumpScale: 0.006,
    });
    const headMat = new THREE.MeshPhysicalMaterial({
      map: faceTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: faceEmissiveTex,
      emissiveIntensity: 1.65,
      metalness: isHeavyArchetype || build.role === 'mecha_gunner' ? 0.68 : 0.06,
      roughness: isHeavyArchetype || build.role === 'mecha_gunner' ? 0.3 : 0.62,
      clearcoat: isHeavyArchetype || build.role === 'mecha_gunner' ? 0.6 : 0.0,
    });
    const glowMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(elem.color),
      emissive: new THREE.Color(elem.color),
      emissiveIntensity: 1.55,
      roughness: 0.15,
      transparent: true,
      opacity: 0.92,
    });
    this.veinArmorMat = tunicMat;
    this.clothMats.push(trousersMat, obsidianMat, sashClothMat);

    // Body segments destined for the single continuous skinned mesh (see SkinnedBody.ts)
    const skinnedParts: SkinnedPart[] = [];
    // Flexible joint-gap material (waist/elbow/knee sleeves)
    const jointMat = isDuelistArchetype ? leatherMat : chainmailMat;

    // Ground Contact Shadow anchoring the fighter's feet to pedestal/stage floor
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), shadowMat);
    this.contactShadow.rotation.x = -Math.PI * 0.5;
    this.contactShadow.position.y = 0.015;
    this.group.add(this.contactShadow);

    const hScale = role.height / 92;
    const legLen = (isDuelistArchetype ? 0.82 : isHeavyArchetype ? 0.74 : 0.76) * hScale;
    this.legLen = legLen;
    const torsoH = 0.96 * hScale;
    this.torsoH = torsoH;
    this.armorRoleMats = {
      obsidianMat,
      trimMat,
      leatherMat,
      glowMat,
      sashClothMat,
    };

    // Per-style energy aura (distinct shape + motion per pattern) & dash afterimages
    this.initEnergySystem(build, elem.color, options?.auraQuality ?? 'high');

    // 1. Pelvis + Draped Coat / Nomad Split Skirt Tails (zero round donuts!)
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = legLen * 2;
    this.group.add(this.pelvis);

    const pelvisMesh = buildLoftedAnatomy(
      [
        { y: -0.16, rx: 0.17 * s.torsoWidth, rzFront: 0.13, rzBack: 0.14, squareness: 0.26 },
        { y: 0.0, rx: 0.24 * s.torsoWidth, rzFront: 0.15, rzBack: 0.16, squareness: 0.25 },
        { y: 0.14, rx: 0.2 * s.torsoWidth, rzFront: 0.13, rzBack: 0.14, squareness: 0.22 },
      ],
      14,
      obsidianMat
    );
    this.pelvis.add(pelvisMesh);

    const isRedesignedRole =
      build.role === 'kalari_assassin' ||
      build.role === 'heavy_knight' ||
      build.role === 'maharathi_warrior' ||
      build.role === 'mecha_gunner' ||
      build.role === 'asura_titan' ||
      build.role === 'arcane_weaver' ||
      build.role === 'dual_swordist' ||
      build.role === 'colossus_tanker';

    if (!isRedesignedRole) {
      // Sculpted Obsidian Belt + Molten/Neon Carved Edge Trim + Buckle (legacy roles only)
      const beltShape = new THREE.Shape();
      beltShape.moveTo(-0.24 * s.torsoWidth, 0.055);
      beltShape.lineTo(0.24 * s.torsoWidth, 0.055);
      beltShape.lineTo(0.25 * s.torsoWidth, -0.055);
      beltShape.lineTo(-0.25 * s.torsoWidth, -0.055);
      beltShape.closePath();
      const belt = makeExtruded(beltShape, 0.34 * s.torsoWidth, obsidianMat, 0.012);
      belt.position.y = 0.09;
      this.pelvis.add(belt);

      const beltTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.51 * s.torsoWidth, 0.022, 0.36 * s.torsoWidth),
        moltenTrimMat
      );
      beltTrim.position.y = 0.135;
      this.pelvis.add(beltTrim);

      // Layered Obsidian Armored Waist Tassets (Skirt Plates) with Glowing Trim Edge
      for (const side of [-1, 1]) {
        const tassetPlate = new THREE.Shape();
        tassetPlate.moveTo(0, 0.04);
        tassetPlate.lineTo(side * 0.22 * s.torsoWidth, 0.02);
        tassetPlate.lineTo(side * 0.28 * s.torsoWidth, -0.46);
        tassetPlate.lineTo(side * 0.06 * s.torsoWidth, -0.38);
        tassetPlate.closePath();
        const plateMesh = makeExtruded(tassetPlate, 0.22, obsidianMat, 0.01);
        plateMesh.position.set(side * 0.1 * s.torsoWidth, 0.02, 0);
        plateMesh.rotation.z = side * -0.14;
        this.pelvis.add(plateMesh);

        const trimEdge = makeExtruded(tassetPlate, 0.235, moltenTrimMat, 0.004);
        trimEdge.position.set(side * 0.1 * s.torsoWidth, 0.0, 0);
        trimEdge.scale.set(1.03, 0.96, 1);
        trimEdge.rotation.z = side * -0.14;
        this.pelvis.add(trimEdge);
      }

      // Diagonal Cloth Waist Kamarbandh Sash
      const tabardShape = new THREE.Shape();
      tabardShape.moveTo(-0.14 * s.torsoWidth, 0.07);
      tabardShape.lineTo(0.14 * s.torsoWidth, 0.07);
      tabardShape.quadraticCurveTo(0.18 * s.torsoWidth, -0.34, 0.08 * s.torsoWidth, -0.72);
      tabardShape.lineTo(-0.14 * s.torsoWidth, -0.6);
      tabardShape.closePath();
      const tabard = makeExtruded(tabardShape, 0.032, sashClothMat, 0.006);
      tabard.position.z = 0.165 * s.torsoWidth;
      this.pelvis.add(tabard);
    }

    // 2. Heroic V-Tapered Athletic Torso + Articulated Chainmail Waist Gap
    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.y = 0.14;
    this.pelvis.add(this.torsoPivot);

    skinnedParts.push({
      mesh: pelvisMesh,
      material: obsidianMat,
      joint: this.pelvis,
      hingeY: 0.14, // torsoPivot hinge sits at pelvis-local y = 0.14
      blendRadius: 0.18,
      blendWith: this.torsoPivot,
    });

    // Deliberate dark chainmail / leather undersuit gap at the waist hinge for clean articulation
    const waistMail = buildLoftedAnatomy(
      [
        { y: -0.08, rx: 0.175 * s.torsoWidth, rzFront: 0.125, rzBack: 0.13, squareness: 0.18 },
        { y: 0.16, rx: 0.185 * s.torsoWidth, rzFront: 0.13, rzBack: 0.135, squareness: 0.18 },
      ],
      14,
      jointMat
    );
    this.torsoPivot.add(waistMail);
    skinnedParts.push({
      mesh: waistMail,
      material: jointMat,
      joint: this.torsoPivot,
      hingeY: 0, // waist hinge = torsoPivot origin
      blendRadius: 0.16,
      blendWith: this.pelvis,
    });

    const chestMesh = buildLoftedAnatomy(
      [
        { y: torsoH * 0.1, rx: (isDuelistArchetype ? 0.16 : 0.19) * s.torsoWidth, rzFront: 0.13, rzBack: 0.135, squareness: 0.22 },
        { y: torsoH * 0.3, rx: 0.245 * s.torsoWidth, rzFront: 0.17, rzBack: 0.155, squareness: 0.28 },
        { y: torsoH * 0.65, rx: (isHeavyArchetype ? 0.44 : 0.39) * s.shoulderWidth, rzFront: 0.24, rzBack: 0.2, squareness: 0.34 },
        { y: torsoH * 0.88, rx: (isHeavyArchetype ? 0.52 : 0.46) * s.shoulderWidth, rzFront: 0.23, rzBack: 0.21, squareness: 0.32 },
        { y: torsoH, rx: 0.22 * s.shoulderWidth, rzFront: 0.145, rzBack: 0.145, squareness: 0.18 },
      ],
      16,
      tunicMat
    );
    this.torsoPivot.add(chestMesh);
    skinnedParts.push({
      mesh: chestMesh,
      material: tunicMat,
      joint: this.torsoPivot,
      hingeY: 0, // spine hinge at the waist
      blendRadius: 0.24,
      blendWith: this.pelvis,
    });

    if (!isRedesignedRole) {
      // Matte Obsidian Chestplate Base + Glowing Molten Trim Border (legacy non-redesigned fallback)
      const breastShape = new THREE.Shape();
      breastShape.moveTo(-0.34 * s.shoulderWidth, torsoH * 0.86);
      breastShape.lineTo(0.34 * s.shoulderWidth, torsoH * 0.86);
      breastShape.lineTo(0.22 * s.torsoWidth, torsoH * 0.36);
      breastShape.lineTo(0, torsoH * 0.28);
      breastShape.lineTo(-0.22 * s.torsoWidth, torsoH * 0.36);
      breastShape.closePath();
      const breastTrim = makeExtruded(breastShape, 0.05, moltenTrimMat, 0.008);
      breastTrim.position.z = 0.2;
      this.torsoPivot.add(breastTrim);
      const breastPlate = makeExtruded(breastShape, 0.07, obsidianMat, 0.015);
      breastPlate.scale.set(0.92, 0.92, 1);
      breastPlate.position.set(0, torsoH * 0.03, 0.205);
      this.torsoPivot.add(breastPlate);
    }

    // Role-Distinct Silhouettes & Armor Sets (all 8 roles are structurally unique!)
    if (!isRedesignedRole && build.role === 'colossus_tanker') {
      // COLOSSUS TANKER: Massive wide chest housing + multi-ring glowing Arc Reactor
      const chassisShape = new THREE.Shape();
      chassisShape.moveTo(-0.46 * s.torsoWidth, torsoH * 0.88);
      chassisShape.lineTo(0.46 * s.torsoWidth, torsoH * 0.88);
      chassisShape.lineTo(0.36 * s.torsoWidth, torsoH * 0.35);
      chassisShape.lineTo(0, torsoH * 0.24);
      chassisShape.lineTo(-0.36 * s.torsoWidth, torsoH * 0.35);
      chassisShape.closePath();
      const chassis = makeExtruded(chassisShape, 0.14, trimMat, 0.024);
      chassis.position.z = 0.23;
      this.torsoPivot.add(chassis);

      const reactorFrame = makeLathe(
        [
          [0.18, -0.02],
          [0.19, 0.01],
          [0.14, 0.04],
          [0.09, 0.02],
        ],
        16,
        leatherMat
      );
      reactorFrame.rotation.x = Math.PI * 0.5;
      reactorFrame.position.set(0, torsoH * 0.62, 0.3);
      this.torsoPivot.add(reactorFrame);

      const reactorCore = makeLathe(
        [
          [0.11, 0],
          [0.12, 0.02],
          [0.07, 0.045],
        ],
        14,
        glowMat
      );
      reactorCore.rotation.x = Math.PI * 0.5;
      reactorCore.position.set(0, torsoH * 0.62, 0.31);
      this.torsoPivot.add(reactorCore);
    } else if (!isRedesignedRole && build.role === 'heavy_knight') {
      // HEAVY KNIGHT: Segmented medieval-cyber lamellar chest plate armor
      for (let i = 0; i < 3; i++) {
        const yOff = torsoH * (0.34 + i * 0.19);
        const w = (0.31 + i * 0.05) * s.torsoWidth;
        const ribShape = new THREE.Shape();
        ribShape.moveTo(-w, yOff + 0.11);
        ribShape.lineTo(w, yOff + 0.11);
        ribShape.lineTo(w * 0.86, yOff - 0.03);
        ribShape.lineTo(-w * 0.86, yOff - 0.03);
        ribShape.closePath();
        const rib = makeExtruded(ribShape, 0.08, trimMat, 0.015);
        rib.position.z = 0.21 + i * 0.01;
        this.torsoPivot.add(rib);
      }
    } else if (!isRedesignedRole && build.role === 'maharathi_warrior') {
      // MAHARATHI WARRIOR: Layered golden Kavacha chestplate + central Surya jewel
      for (const side of [-1, 1]) {
        const kavaShape = new THREE.Shape();
        kavaShape.moveTo(0, torsoH * 0.45);
        kavaShape.lineTo(side * 0.36 * s.shoulderWidth, torsoH * 0.88);
        kavaShape.lineTo(side * 0.32 * s.torsoWidth, torsoH * 0.44);
        kavaShape.lineTo(0, torsoH * 0.25);
        kavaShape.closePath();
        const kavaPlate = makeExtruded(kavaShape, 0.07, trimMat, 0.016);
        kavaPlate.position.z = 0.2;
        this.torsoPivot.add(kavaPlate);
      }
      const suryaGem = makeLathe(
        [
          [0.085, -0.02],
          [0.09, 0.02],
          [0.03, 0.05],
        ],
        8,
        glowMat
      );
      suryaGem.rotation.x = Math.PI * 0.5;
      suryaGem.position.set(0, torsoH * 0.64, 0.25);
      this.torsoPivot.add(suryaGem);
    } else if (!isRedesignedRole && build.role === 'asura_titan') {
      // ASURA TITAN: Fierce spiked chest collar + extra spectral arms (visible during Awaken!)
      const skullBelt = makeLathe(
        [
          [0.1, -0.02],
          [0.11, 0.02],
          [0.04, 0.04],
        ],
        10,
        glowMat
      );
      skullBelt.rotation.x = Math.PI * 0.5;
      skullBelt.position.set(0, 0.06, 0.22);
      this.pelvis.add(skullBelt);

      this.asuraSpectralGroup = new THREE.Group();
      this.asuraSpectralGroup.visible = false;
      const specMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(elem.color),
        emissive: new THREE.Color(build.colors.glow),
        emissiveIntensity: 2.35,
        transparent: true,
        opacity: 0.68,
        roughness: 0.15,
      });

      for (const tier of [0, 1]) {
        for (const side of [-1, 1]) {
          const sSh = new THREE.Group();
          sSh.position.set(side * (0.46 + tier * 0.12) * s.shoulderWidth, torsoH * (0.94 - tier * 0.28), -0.18 - tier * 0.08);
          sSh.rotation.z = side * (0.45 + tier * 0.38);

          const up = buildLoftedAnatomy(
            [
              { y: -0.46, rx: 0.065, rzFront: 0.07, rzBack: 0.07 },
              { y: -0.22, rx: 0.095, rzFront: 0.105, rzBack: 0.105 },
              { y: 0, rx: 0.085, rzFront: 0.09, rzBack: 0.09 },
            ],
            10,
            specMat
          );
          sSh.add(up);

          const sEl = new THREE.Group();
          sEl.position.y = -0.46;
          sSh.add(sEl);

          const low = buildLoftedAnatomy(
            [
              { y: -0.44, rx: 0.045, rzFront: 0.055, rzBack: 0.055 },
              { y: -0.22, rx: 0.08, rzFront: 0.09, rzBack: 0.09 },
              { y: 0, rx: 0.068, rzFront: 0.07, rzBack: 0.07 },
            ],
            10,
            specMat
          );
          sEl.add(low);

          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 5), specMat);
          claw.position.y = -0.56;
          claw.rotation.x = Math.PI;
          sEl.add(claw);

          this.asuraSpectralGroup.add(sSh);
          this.asuraSpectralArms.push({
            shoulder: sSh,
            elbow: sEl,
            basePitch: -0.65 - tier * 0.3,
            side,
          });
        }
      }
      this.torsoPivot.add(this.asuraSpectralGroup);
    } else if (!isRedesignedRole && build.role === 'mecha_gunner') {
      // MECHA GUNNER: Jet-Pack Twin Thrusters + Flickering Flame Cones + Chest Telemetry Bar
      const hudBar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.05), glowMat);
      hudBar.position.set(0, torsoH * 0.7, 0.21);
      this.torsoPivot.add(hudBar);

      for (const side of [-1, 1]) {
        const pod = makeLathe(
          [
            [0.065, -0.24],
            [0.105, 0],
            [0.085, 0.22],
            [0.035, 0.27],
          ],
          12,
          trimMat
        );
        pod.position.set(side * 0.17, torsoH * 0.62, -0.25);
        pod.rotation.z = side * -0.16;
        this.torsoPivot.add(pod);

        const exhaust = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.26, 8), glowMat);
        exhaust.position.set(side * 0.2, torsoH * 0.28, -0.25);
        exhaust.rotation.x = Math.PI;
        this.torsoPivot.add(exhaust);
        this.jetFlames.push(exhaust);
      }
    } else if (!isRedesignedRole && build.role === 'dual_swordist') {
      // DUAL SWORDIST: Crossed Cyber-Katana Back Scabbards + Angular Speed Vanes
      for (const side of [-1, 1]) {
        const sheathShape = new THREE.Shape();
        sheathShape.moveTo(-0.026, -0.5);
        sheathShape.lineTo(0.026, -0.5);
        sheathShape.lineTo(0.034, 0.54);
        sheathShape.lineTo(-0.034, 0.54);
        sheathShape.closePath();
        const sheath = makeExtruded(sheathShape, 0.035, leatherMat, 0.008);
        sheath.position.set(side * 0.04, torsoH * 0.62, -0.22);
        sheath.rotation.z = side * 0.52;
        this.torsoPivot.add(sheath);
      }
    } else if (!isRedesignedRole && build.role === 'arcane_weaver') {
      // ARCANE WEAVER: Orbiting 3D Floating Glowing Mantra Runes around torso
      this.arcaneRuneGroup = new THREE.Group();
      this.arcaneRuneGroup.position.set(0, torsoH * 0.55, 0);
      const runeShape = new THREE.Shape();
      runeShape.moveTo(0, 0.14);
      runeShape.lineTo(0.08, 0);
      runeShape.lineTo(0, -0.14);
      runeShape.lineTo(-0.08, 0);
      runeShape.closePath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const rune = makeExtruded(runeShape, 0.022, glowMat, 0.005);
        rune.position.set(Math.cos(a) * 0.72, (i % 2 === 0 ? 0.12 : -0.12), Math.sin(a) * 0.72);
        rune.rotation.y = -a;
        this.arcaneRuneGroup.add(rune);
      }
      this.torsoPivot.add(this.arcaneRuneGroup);
    } else {
      // KALARI ASSASSIN: Waist Kunai Pouches & Sleek Wrapped Chest Sash
      for (const side of [-1, 1]) {
        const pouchShape = new THREE.Shape();
        pouchShape.moveTo(-0.045, -0.06);
        pouchShape.lineTo(0.045, -0.06);
        pouchShape.lineTo(0.05, 0.06);
        pouchShape.lineTo(-0.05, 0.06);
        pouchShape.closePath();
        const pouch = makeExtruded(pouchShape, 0.065, leatherMat, 0.008);
        pouch.position.set(side * 0.24 * s.torsoWidth, 0.04, 0.06);
        this.pelvis.add(pouch);
      }
    }

    // Asymmetric Diagonal Cloth Sash Across Chest (Hades / Arcane style!)
    if (!isRedesignedRole) {
      const diagSash = new THREE.Shape();
      diagSash.moveTo(0.4 * s.shoulderWidth, torsoH * 0.94);
      diagSash.lineTo(0.21 * s.shoulderWidth, torsoH * 0.94);
      diagSash.lineTo(-0.24 * s.torsoWidth, torsoH * 0.04);
      diagSash.lineTo(-0.08 * s.torsoWidth, torsoH * 0.04);
      diagSash.closePath();
      const chestSash = makeExtruded(diagSash, 0.44 * s.torsoWidth, sashClothMat, 0.009);
      chestSash.position.z = 0.03;
      this.torsoPivot.add(chestSash);
    }

    // Sculpted Fur-Lined / Feathered Neck Collar (removed giant arch behind head!)
    const collarGroup = new THREE.Group();
    collarGroup.position.set(0, torsoH * 0.96, -0.02);
    for (let t = -3; t <= 3; t++) {
      const ang = t * 0.42;
      const tuft = new THREE.Shape();
      tuft.moveTo(-0.065, -0.04);
      tuft.lineTo(0.065, -0.04);
      tuft.lineTo(0.04, 0.13);
      tuft.lineTo(0, 0.17);
      tuft.lineTo(-0.04, 0.13);
      tuft.closePath();
      const furPiece = makeExtruded(tuft, 0.08, furCollarMat, 0.012);
      furPiece.position.set(Math.sin(ang) * 0.22 * s.shoulderWidth, 0, -Math.cos(ang) * 0.16 - 0.02);
      furPiece.rotation.y = ang;
      furPiece.rotation.x = -0.35;
      collarGroup.add(furPiece);
    }
    this.torsoPivot.add(collarGroup);

    // Secondary Back-Mounted Emblem / Aura Crest Behind Shoulders (clear of head silhouette!)
    if (!isRedesignedRole && build.role !== 'mecha_gunner' && build.role !== 'dual_swordist' && build.role !== 'arcane_weaver') {
      const backCrest = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 6, 6), moltenTrimMat);
      backCrest.position.set(0, torsoH * 0.66, -0.26);
      this.torsoPivot.add(backCrest);
    }

    // Flowing Tattered Concept-Art Cape / Scarf with Glowing Energy Edge
    this.capeGroup = new THREE.Group();
    this.capeGroup.position.set(0, torsoH * 0.95, -0.21);
    this.torsoPivot.add(this.capeGroup);
    const showScarfOrCape =
      !isRedesignedRole &&
      (build.cape === 'royal_cape' ||
        build.cape === 'cyber_scarf' ||
        build.cape === 'none'); // Stylized warriors sport flowing tattered cape or kalari scarf cleanly!
    if (showScarfOrCape) {
      const isScarf = build.cape === 'cyber_scarf' || build.role === 'kalari_assassin' || build.cape === 'none';
      const capeCloth = build.role === 'kalari_assassin' ? sashClothMat : obsidianMat;
      let parentSeg: THREE.Group = this.capeGroup;
      const segLen = 0.34;
      const baseW = isScarf ? 0.16 : 0.42;
      for (let idx = 0; idx < 4; idx++) {
        const segPivot = new THREE.Group();
        segPivot.position.set(0, idx === 0 ? 0 : -segLen, 0);
        const wTop = baseW * (1 + idx * 0.05);
        const wBot = baseW * (1 + (idx + 1) * 0.08);
        const segShape = new THREE.Shape();
        segShape.moveTo(-wTop, 0);
        segShape.lineTo(wTop, 0);
        segShape.lineTo(wBot, -segLen);
        if (idx === 3) {
          // Serrated tattered fangs at cape hem
          segShape.lineTo(wBot * 0.45, -segLen * 0.72);
          segShape.lineTo(0, -segLen * 1.15);
          segShape.lineTo(-wBot * 0.42, -segLen * 0.78);
        }
        segShape.lineTo(-wBot * (isScarf && idx === 3 ? 0.55 : 1), -segLen);
        segShape.closePath();
        const segMesh = makeExtruded(segShape, 0.025, capeCloth, 0.005);
        segPivot.add(segMesh);

        // Thin glowing energy edge running along tattered cape border
        const edgeGlow = makeExtruded(segShape, 0.012, moltenTrimMat, 0.002);
        edgeGlow.scale.set(1.06, 1.03, 1);
        edgeGlow.position.z = -0.01;
        segPivot.add(edgeGlow);

        parentSeg.add(segPivot);
        this.capeSegments.push(segPivot);
        parentSeg = segPivot;
      }
    } else if (!isRedesignedRole && build.cape === 'energy_wings') {
      for (const side of [-1, 1]) {
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0, 0);
        wingShape.quadraticCurveTo(side * 0.55, 0.35, side * 1.05, 0.22);
        wingShape.quadraticCurveTo(side * 0.55, -0.08, 0, -0.15);
        wingShape.closePath();
        const wing = makeExtruded(wingShape, 0.025, glowMat, 0.005);
        wing.position.set(side * 0.18, 0.05, -0.06);
        this.capeGroup.add(wing);
      }
    }

    // 3. Sculpted Muscular Neck (Short & thick for Vanguard; agile for Duelists) + Head/Helm
    const neckR = (isHeavyArchetype ? 0.145 : 0.105) * s.headScale;
    const neck = buildLoftedAnatomy(
      [
        { y: torsoH - 0.02, rx: neckR * 1.12, rzFront: neckR, rzBack: neckR * 1.1 },
        { y: torsoH + (isHeavyArchetype ? 0.12 : 0.16), rx: neckR * 0.92, rzFront: neckR * 0.9, rzBack: neckR },
      ],
      10,
      leatherMat
    );
    this.torsoPivot.add(neck);

    this.headPivot = new THREE.Group();
    this.headPivot.position.y = torsoH + 0.09;
    this.torsoPivot.add(this.headPivot);

    skinnedParts.push({
      mesh: neck,
      material: leatherMat,
      joint: this.torsoPivot,
      hingeY: torsoH + 0.09, // headPivot hinge
      blendRadius: 0.2,
      blendWith: this.headPivot,
    });

    const headR = 0.2 * s.headScale;
    // Sculpted jaw -> cheekbones -> brow -> cranium (non-spherical human head!)
    const headMesh = buildLoftedAnatomy(
      [
        { y: 0.0, rx: headR * 0.42, rzFront: headR * 0.72, rzBack: headR * 0.4, offsetZ: 0.03, squareness: 0.28 }, // chin/jaw
        { y: headR * 0.55, rx: headR * 0.72, rzFront: headR * 0.88, rzBack: headR * 0.65, offsetZ: 0.02, squareness: 0.25 }, // cheekbones
        { y: headR * 1.25, rx: headR * 0.78, rzFront: headR * 0.92, rzBack: headR * 0.92, squareness: 0.22 }, // brow/cranium
        { y: headR * 1.85, rx: headR * 0.62, rzFront: headR * 0.72, rzBack: headR * 0.85, squareness: 0.15 },
        { y: headR * 2.1, rx: 0.02, rzFront: 0.02, rzBack: 0.02 },
      ],
      14,
      headMat
    );
    // Rotate head mesh so face UV aligns cleanly forward (+Z)
    headMesh.rotation.y = Math.PI * 0.5;
    this.headPivot.add(headMesh);
    this.proceduralHiddenParts.push(headMesh);

    if (isHoodedArchetype) {
      // Pointed Draped Nomad / Assassin Hood Cowl (extruded sculpted mantle, NOT a ball!)
      const hoodMesh = buildLoftedAnatomy(
        [
          { y: -0.04, rx: headR * 1.15, rzFront: headR * 0.95, rzBack: headR * 1.25, offsetZ: -0.03, squareness: 0.25 },
          { y: headR * 1.1, rx: headR * 1.1, rzFront: headR * 0.92, rzBack: headR * 1.45, offsetZ: -0.05, squareness: 0.28 },
          { y: headR * 2.15, rx: headR * 0.55, rzFront: headR * 0.45, rzBack: headR * 1.2, offsetZ: -0.14, squareness: 0.3 },
          { y: headR * 2.45, rx: 0.03, rzFront: 0.03, rzBack: 0.08, offsetZ: -0.22 },
        ],
        12,
        tunicMat
      );
      this.headPivot.add(hoodMesh);
    } else if (!isHeavyArchetype) {
      // Warrior Prince Sculpted Hair + Topknot / Swept Locks (Image 6!)
      const hairCap = buildLoftedAnatomy(
        [
          { y: headR * 1.25, rx: headR * 0.82, rzFront: headR * 0.86, rzBack: headR * 1.02, offsetZ: -0.02, squareness: 0.2 },
          { y: headR * 1.95, rx: headR * 0.72, rzFront: headR * 0.78, rzBack: headR * 0.92, offsetZ: -0.03, squareness: 0.25 },
          { y: headR * 2.2, rx: 0.04, rzFront: 0.04, rzBack: 0.06, offsetZ: -0.05 },
        ],
        12,
        leatherMat
      );
      this.headPivot.add(hairCap);
      this.proceduralHiddenParts.push(hairCap);
    }

    if (!isRedesignedRole && build.role === 'asura_titan') {
      // Sweeping dark-metallic + glowing tip Asura Demon Horns
      for (const side of [-1, 1]) {
        const hornCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 0.15, headR * 1.55, 0.05),
          new THREE.Vector3(side * 0.32, headR * 2.3, 0.12),
          new THREE.Vector3(side * 0.22, headR * 2.9, -0.05),
        ]);
        this.headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 12, 0.042, 8, false), trimMat));
        const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.16, 6), glowMat);
        hornTip.position.set(side * 0.22, headR * 2.95, -0.05);
        this.headPivot.add(hornTip);
      }
    } else if (!isRedesignedRole && build.role === 'maharathi_warrior') {
      // Ornate Golden Tiered Indian Royal Crown (Mukut) + Surya Gem + Glowing Chakra Halo
      const mukutBase = makeLathe(
        [
          [headR * 0.92, headR * 1.68],
          [headR * 0.96, headR * 1.92],
          [headR * 0.72, headR * 2.25],
          [headR * 0.45, headR * 2.55],
          [0.03, headR * 3.05],
        ],
        12,
        trimMat
      );
      this.headPivot.add(mukutBase);

      const mukutWing = new THREE.Shape();
      mukutWing.moveTo(-0.24, headR * 1.75);
      mukutWing.lineTo(-0.14, headR * 2.35);
      mukutWing.lineTo(0, headR * 2.6);
      mukutWing.lineTo(0.14, headR * 2.35);
      mukutWing.lineTo(0.24, headR * 1.75);
      mukutWing.closePath();
      const crest = makeExtruded(mukutWing, 0.08, trimMat, 0.012);
      crest.position.z = 0.08;
      this.headPivot.add(crest);

      // Back-mounted Golden Chakra Emblem behind shoulders (clear of crown/head!)
      this.maharathiHalo = new THREE.Group();
      this.maharathiHalo.position.set(0, torsoH * 0.68, -0.28);
      const outerChakra = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.024, 8, 28), moltenTrimMat);
      const innerChakra = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.016, 6, 8), trimMat);
      this.maharathiHalo.add(outerChakra, innerChakra);
      this.torsoPivot.add(this.maharathiHalo);
    } else if (build.role === 'heavy_knight') {
      // Medieval-Cyber Horned Helm + Segmented Dorsal Energy Crest
      const crestShape = new THREE.Shape();
      crestShape.moveTo(-0.04, headR * 1.95);
      crestShape.lineTo(-0.16, headR * 2.7);
      crestShape.lineTo(0.2, headR * 2.5);
      crestShape.lineTo(0.14, headR * 1.95);
      crestShape.closePath();
      const crest = makeExtruded(crestShape, 0.045, glowMat, 0.01);
      crest.rotation.y = Math.PI * 0.5;
      this.headPivot.add(crest);

      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.28, 6), trimMat);
        horn.position.set(side * 0.19, headR * 2.05, 0.04);
        horn.rotation.z = side * -0.58;
        horn.rotation.x = 0.25;
        this.headPivot.add(horn);
      }
    } else if (!isRedesignedRole && build.role === 'mecha_gunner') {
      // Cyber Comms Fin Antenna
      const fin = makeExtruded(
        new THREE.Shape().moveTo(0, headR * 1.3).lineTo(0.04, headR * 2.65).lineTo(0.12, headR * 1.45),
        0.025,
        glowMat,
        0.004
      );
      fin.position.set(headR * 0.82, 0, -0.02);
      fin.rotation.y = Math.PI * 0.5;
      this.headPivot.add(fin);
    } else if (!isRedesignedRole && build.role === 'dual_swordist') {
      // Cyber-Ninja Samurai Forehead Crest
      const vFin = new THREE.Shape();
      vFin.moveTo(0, headR * 1.55);
      vFin.lineTo(-0.22, headR * 2.25);
      vFin.lineTo(-0.05, headR * 1.72);
      vFin.lineTo(0.05, headR * 1.72);
      vFin.lineTo(0.22, headR * 2.25);
      vFin.closePath();
      const cyberCrest = makeExtruded(vFin, 0.025, glowMat, 0.005);
      cyberCrest.position.z = headR * 0.86;
      this.headPivot.add(cyberCrest);
    } else if (!isRedesignedRole && build.role === 'arcane_weaver') {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 6, 20), glowMat);
      halo.rotation.x = Math.PI * 0.5;
      halo.position.y = headR * 2.45;
      this.headPivot.add(halo);
    }

    // 4. Sculpted Muscular Human Arms + Asymmetric Oversized Lead Pauldron + Heavy Gauntlets!
    const makeArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.48 * s.shoulderWidth, torsoH * 0.87, 0);
      this.torsoPivot.add(shoulder);

      if (!isRedesignedRole && side === 1) {
        // ASYMMETRIC LEAD ARM: Oversized 2-layer obsidian shoulder pauldron + molten rune trim
        const pShape = new THREE.Shape();
        pShape.moveTo(-0.16, 0.06);
        pShape.lineTo(0.02, 0.18);
        pShape.lineTo(0.28 * s.armThickness, -0.06);
        pShape.lineTo(0.2 * s.armThickness, -0.22);
        pShape.lineTo(-0.08, -0.14);
        pShape.closePath();
        shoulder.add(makeExtruded(pShape, 0.28 * s.armThickness, obsidianMat, 0.015));

        const pTrim = makeExtruded(pShape, 0.29 * s.armThickness, moltenTrimMat, 0.004);
        pTrim.position.y = -0.02;
        pTrim.scale.set(1.04, 0.94, 1);
        shoulder.add(pTrim);

        const tier2 = makeExtruded(pShape, 0.26 * s.armThickness, obsidianMat, 0.012);
        tier2.position.set(0.08, -0.11, 0);
        tier2.scale.multiplyScalar(0.84);
        shoulder.add(tier2);
      } else if (!isRedesignedRole) {
        // ASYMMETRIC OFFHAND: Sleek minimal strapped cloth/leather shoulder wrap
        const capShape = new THREE.Shape();
        capShape.moveTo(-0.1, 0.02);
        capShape.lineTo(0, 0.09);
        capShape.lineTo(0.14 * s.armThickness, -0.04);
        capShape.lineTo(0.08 * s.armThickness, -0.1);
        capShape.closePath();
        const cap = makeExtruded(capShape, 0.18 * s.armThickness, leatherMat, 0.01);
        cap.scale.x = -1;
        shoulder.add(cap);
      }

      if (!isRedesignedRole && build.role === 'colossus_tanker') {
        const armPiston = makeLathe(
          [
            [0.025, -0.44],
            [0.03, -0.26],
            [0.045, -0.24],
            [0.045, -0.08],
            [0.03, -0.06],
          ],
          8,
          trimMat
        );
        armPiston.position.set(side * 0.1 * s.armThickness, 0, 0);
        shoulder.add(armPiston);
      }

      // Muscular Sculpted Bicep / Tricep Loft
      const upperArm = buildLoftedAnatomy(
        [
          { y: -0.48, rx: 0.082 * s.armThickness, rzFront: 0.085 * s.armThickness, rzBack: 0.085 * s.armThickness, squareness: 0.22 },
          { y: -0.26, rx: 0.118 * s.armThickness, rzFront: 0.132 * s.armThickness, rzBack: 0.122 * s.armThickness, squareness: 0.24 },
          { y: -0.04, rx: 0.11 * s.armThickness, rzFront: 0.12 * s.armThickness, rzBack: 0.115 * s.armThickness, squareness: 0.22 },
        ],
        12,
        tunicMat
      );
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.y = -0.48;
      shoulder.add(elbow);

      skinnedParts.push({
        mesh: upperArm,
        material: tunicMat,
        joint: shoulder,
        hingeY: -0.48, // elbow hinge
        blendRadius: 0.2,
        blendWith: elbow,
      });

      // Deliberate dark chainmail / leather undersuit joint sleeve at elbow crease
      const elbowJoint = buildLoftedAnatomy(
        [
          { y: -0.07, rx: 0.068 * s.armThickness, rzFront: 0.072 * s.armThickness, rzBack: 0.072 * s.armThickness, squareness: 0.12 },
          { y: 0.06, rx: 0.072 * s.armThickness, rzFront: 0.075 * s.armThickness, rzBack: 0.075 * s.armThickness, squareness: 0.12 },
        ],
        10,
        jointMat
      );
      elbow.add(elbowJoint);
      skinnedParts.push({
        mesh: elbowJoint,
        material: jointMat,
        joint: elbow,
        hingeY: 0,
        blendRadius: 0.15,
        blendWith: shoulder,
      });

      // Oversized Heavy Obsidian Forearm Gauntlet starting below elbow gap + Glowing Trim Cuff
      const foreArm = buildLoftedAnatomy(
        [
          { y: -0.46, rx: 0.095 * s.armThickness, rzFront: 0.105 * s.armThickness, rzBack: 0.105 * s.armThickness, squareness: 0.36 },
          { y: -0.24, rx: 0.112 * s.armThickness, rzFront: 0.122 * s.armThickness, rzBack: 0.122 * s.armThickness, squareness: 0.35 },
          { y: -0.05, rx: 0.086 * s.armThickness, rzFront: 0.092 * s.armThickness, rzBack: 0.092 * s.armThickness, squareness: 0.3 },
        ],
        12,
        obsidianMat
      );
      elbow.add(foreArm);
      skinnedParts.push({
        mesh: foreArm,
        material: obsidianMat,
        joint: elbow,
        hingeY: 0, // elbow hinge (forearm top sits just below it)
        blendRadius: 0.15,
        blendWith: shoulder,
      });

      const gauntletCuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.098 * s.armThickness, 0.015, 6, 14),
        moltenTrimMat
      );
      gauntletCuff.rotation.x = Math.PI * 0.5;
      gauntletCuff.position.y = -0.38;
      elbow.add(gauntletCuff);

      // Sculpted Gauntleted Fist gripping weapon
      const handShape = new THREE.Shape();
      handShape.moveTo(-0.05, 0);
      handShape.lineTo(0.06, 0);
      handShape.lineTo(0.085, -0.07);
      handShape.lineTo(0.065, -0.15);
      handShape.lineTo(-0.045, -0.14);
      handShape.lineTo(-0.07, -0.05);
      handShape.closePath();
      const handMesh = makeExtruded(handShape, 0.082 * s.armThickness, obsidianMat, 0.008);
      handMesh.position.y = -0.45;
      handMesh.rotation.y = Math.PI * 0.5;
      elbow.add(handMesh);
      this.proceduralHiddenParts.push(handMesh);

      const mount = new THREE.Group();
      mount.position.set(0, -0.5, 0.02);
      elbow.add(mount);

      // Mid-forearm mount for strapped styles (tower shield, grappling chain).
      const forearmMount = new THREE.Group();
      forearmMount.position.set(0, -0.26, 0.03);
      elbow.add(forearmMount);

      return { shoulder, elbow, mount, forearmMount };
    };

    const armR = makeArm(1);
    const armL = makeArm(-1);
    this.shoulderR = armR.shoulder;
    this.elbowR = armR.elbow;
    this.weaponMountR = armR.mount;
    this.forearmMountR = armR.forearmMount;
    this.shoulderL = armL.shoulder;
    this.elbowL = armL.elbow;
    this.weaponMountL = armL.mount;
    this.forearmMountL = armL.forearmMount;

    // Scale up heavy weapons so they look massive and imposing in character hands!
    const heavyScaleWeapons: WeaponId[] = [
      'colossal_greatsword',
      'colossal_gada',
      'rocket_hammer',
      'vajra_trishul',
      'urumi_whip',
    ];
    const wpnScale = heavyScaleWeapons.includes(build.weapon) ? 1.28 : 1.14;
    this.weaponMainMesh = buildWeaponMesh3D(build.weapon, elem.color, build.colors.glow);
    this.weaponScale = wpnScale;
    // Tip anchor: locate the farthest point along the weapon's build axis (+Y) before rotating,
    // so slash ribbons & sparks trail from the actual blade/head tip instead of the hand.
    this.weaponMainMesh.updateMatrixWorld(true);
    const tipBox = new THREE.Box3().setFromObject(this.weaponMainMesh);
    const tipY = Math.max(0.2, tipBox.max.y);
    this.weaponTipAnchor = new THREE.Object3D();
    this.weaponTipAnchor.position.set(0, tipY * 0.94, 0);
    this.weaponMainMesh.add(this.weaponTipAnchor);

    // Mount routing + base seat from the data table (docs/WEAPON_GRIPS.md §4).
    // Both render paths overwrite this every frame; it seeds construction-time
    // transforms (tip anchor, procedural fallback resets).
    const gripSpec = WEAPON_GRIPS[build.weapon];
    const mainMount =
      gripSpec.mount === 'left'
        ? this.weaponMountL
        : gripSpec.mount === 'forearmR'
          ? this.forearmMountR!
          : gripSpec.mount === 'forearmL'
            ? this.forearmMountL!
            : this.weaponMountR;
    const seat = gripSpec.seat;
    this.weaponMainMesh.rotation.set(seat.rot[0], seat.rot[1], seat.rot[2]);
    this.weaponMainMesh.position.set(seat.pos[0], seat.pos[1], seat.pos[2]);
    this.weaponMainMesh.scale.setScalar(wpnScale * (seat.scale ?? 1));
    if (build.weapon === 'sudarshana_chakram') {
      this.chakramFinger = (this.weaponMainMesh as any).userData.chakramFinger;
    }
    mainMount.add(this.weaponMainMesh);
    this.weaponMountMain = mainMount;

    if (gripSpec.mount === 'dual' && gripSpec.offhandSeat) {
      const offSeat = gripSpec.offhandSeat;
      const offWeapon = buildWeaponMesh3D(build.weapon, elem.color, build.colors.glow);
      offWeapon.rotation.set(offSeat.rot[0], offSeat.rot[1], offSeat.rot[2]);
      offWeapon.position.set(offSeat.pos[0], offSeat.pos[1], offSeat.pos[2]);
      offWeapon.scale.setScalar(wpnScale * (offSeat.scale ?? 1));
      this.weaponMountL.add(offWeapon);
      this.weaponOffMesh = offWeapon;
    }

    // 5. Muscular Legs + Obsidian Knee Trim + Layered Armored Shin Greaves + Martial Boots!
    const makeLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.2 * s.torsoWidth, -0.04, 0);
      this.pelvis.add(hip);

      const thigh = buildLoftedAnatomy(
        [
          { y: -legLen, rx: 0.105 * s.legThickness, rzFront: 0.11 * s.legThickness, rzBack: 0.1 * s.legThickness, squareness: 0.22 },
          { y: -legLen * 0.5, rx: 0.17 * s.legThickness, rzFront: 0.185 * s.legThickness, rzBack: 0.145 * s.legThickness, squareness: 0.26 },
          { y: -0.04, rx: 0.175 * s.legThickness, rzFront: 0.17 * s.legThickness, rzBack: 0.16 * s.legThickness, squareness: 0.24 },
        ],
        12,
        trousersMat
      );
      hip.add(thigh);
      skinnedParts.push({
        mesh: thigh,
        material: trousersMat,
        joint: hip,
        hingeY: 0, // hip hinge at the thigh top
        blendRadius: 0.2,
        blendWith: this.pelvis,
      });

      const knee = new THREE.Group();
      knee.position.y = -legLen;
      hip.add(knee);

      // Deliberate dark chainmail / gambeson undersuit joint sleeve at knee bend
      const kneeJoint = buildLoftedAnatomy(
        [
          { y: -0.08, rx: 0.088 * s.legThickness, rzFront: 0.09 * s.legThickness, rzBack: 0.09 * s.legThickness, squareness: 0.14 },
          { y: 0.07, rx: 0.096 * s.legThickness, rzFront: 0.098 * s.legThickness, rzBack: 0.098 * s.legThickness, squareness: 0.14 },
        ],
        10,
        jointMat
      );
      knee.add(kneeJoint);
      skinnedParts.push({
        mesh: kneeJoint,
        material: jointMat,
        joint: knee,
        hingeY: 0,
        blendRadius: 0.15,
        blendWith: hip,
      });

      const isLegacyLegRole =
        build.role !== 'kalari_assassin' &&
        build.role !== 'heavy_knight' &&
        build.role !== 'maharathi_warrior' &&
        build.role !== 'mecha_gunner' &&
        build.role !== 'asura_titan' &&
        build.role !== 'arcane_weaver' &&
        build.role !== 'dual_swordist' &&
        build.role !== 'colossus_tanker';

      if (isLegacyLegRole) {
        // Floating Dark Obsidian Knee Cop inlaid with Thin Glowing Trim Edge
        const kShape = new THREE.Shape();
        kShape.moveTo(0, 0.095);
        kShape.lineTo(0.105 * s.legThickness, 0.035);
        kShape.lineTo(0.08 * s.legThickness, -0.095);
        kShape.lineTo(-0.08 * s.legThickness, -0.095);
        kShape.lineTo(-0.105 * s.legThickness, 0.035);
        kShape.closePath();
        const kTrim = makeExtruded(kShape, 0.06, moltenTrimMat, 0.004);
        kTrim.position.z = 0.098 * s.legThickness;
        knee.add(kTrim);
        const kneePlate = makeExtruded(kShape, 0.075, obsidianMat, 0.01);
        kneePlate.scale.set(0.88, 0.88, 1);
        kneePlate.position.z = 0.108 * s.legThickness;
        knee.add(kneePlate);
      }

      // Sculpted Calf + Front Armored Shin Greave Plate below knee gap
      const shin = buildLoftedAnatomy(
        [
          { y: -legLen, rx: 0.082 * s.legThickness, rzFront: 0.085 * s.legThickness, rzBack: 0.085 * s.legThickness, squareness: 0.28 },
          { y: -legLen * 0.36, rx: 0.118 * s.legThickness, rzFront: 0.105 * s.legThickness, rzBack: 0.155 * s.legThickness, squareness: 0.32 },
          { y: -0.06, rx: 0.102 * s.legThickness, rzFront: 0.102 * s.legThickness, rzBack: 0.102 * s.legThickness, squareness: 0.26 },
        ],
        12,
        obsidianMat
      );
      knee.add(shin);
      skinnedParts.push({
        mesh: shin,
        material: obsidianMat,
        joint: knee,
        hingeY: 0, // knee hinge (shin top sits just below it)
        blendRadius: 0.15,
        blendWith: hip,
      });

      if (isLegacyLegRole) {
        const greaveShape = new THREE.Shape();
        greaveShape.moveTo(-0.065 * s.legThickness, -0.1);
        greaveShape.lineTo(0.065 * s.legThickness, -0.1);
        greaveShape.lineTo(0.045 * s.legThickness, -legLen * 0.88);
        greaveShape.lineTo(-0.045 * s.legThickness, -legLen * 0.88);
        greaveShape.closePath();
        const greaveTrim = makeExtruded(greaveShape, 0.03, moltenTrimMat, 0.004);
        greaveTrim.position.z = 0.095 * s.legThickness;
        knee.add(greaveTrim);
        const greavePlate = makeExtruded(greaveShape, 0.04, obsidianMat, 0.008);
        greavePlate.scale.set(0.84, 0.94, 1);
        greavePlate.position.z = 0.105 * s.legThickness;
        knee.add(greavePlate);
      }

      if (!isRedesignedRole && build.role === 'colossus_tanker') {
        const legPiston = makeLathe(
          [
            [0.026, -legLen * 0.85],
            [0.028, -legLen * 0.5],
            [0.048, -legLen * 0.45],
            [0.048, -0.12],
          ],
          8,
          trimMat
        );
        legPiston.position.set(side * 0.11 * s.legThickness, 0, -0.02);
        knee.add(legPiston);
      } else if (!isRedesignedRole && (isHeavyArchetype || isDuelistArchetype)) {
        const tassetShape = new THREE.Shape();
        tassetShape.moveTo(-0.085 * s.legThickness, -0.06);
        tassetShape.lineTo(0.085 * s.legThickness, -0.06);
        tassetShape.lineTo(0.065 * s.legThickness, -0.4);
        tassetShape.lineTo(-0.065 * s.legThickness, -0.4);
        tassetShape.closePath();
        const tasset = makeExtruded(
          tassetShape,
          0.055,
          isDuelistArchetype ? trimMat : obsidianMat,
          0.01
        );
        tasset.position.z = 0.145 * s.legThickness;
        hip.add(tasset);
      }
      if (!isRedesignedRole && build.role === 'kalari_assassin') {
        for (const wrapY of [-legLen * 0.3, -legLen * 0.58]) {
          const wrapRing = new THREE.Mesh(
            new THREE.TorusGeometry(0.095 * s.legThickness, 0.016, 6, 12),
            glowMat
          );
          wrapRing.rotation.x = Math.PI * 0.44;
          wrapRing.position.y = wrapY;
          knee.add(wrapRing);
        }
      }

      // Sculpted Martial Boot + Armored Vanguard Steel Sabatons
      const bootShape = new THREE.Shape();
      bootShape.moveTo(-0.1, 0.045);
      bootShape.lineTo(0.09, 0.045);
      bootShape.quadraticCurveTo(0.16, -0.01, 0.3, -0.035);
      bootShape.lineTo(0.31, -0.09);
      bootShape.lineTo(-0.11, -0.09);
      bootShape.closePath();
      const bootMesh = makeExtruded(
        bootShape,
        0.16 * s.legThickness,
        isHeavyArchetype ? obsidianMat : leatherMat,
        0.012
      );
      bootMesh.rotation.y = -Math.PI * 0.5;
      bootMesh.position.set(0, -legLen - 0.02, 0.02);
      knee.add(bootMesh);
      this.proceduralHiddenParts.push(bootMesh);

      if (isHeavyArchetype) {
        // Layered steel sabaton toe cap over boot front
        const sabShape = new THREE.Shape();
        sabShape.moveTo(0.08, 0.05);
        sabShape.quadraticCurveTo(0.2, 0.01, 0.32, -0.03);
        sabShape.lineTo(0.32, -0.06);
        sabShape.lineTo(0.07, -0.05);
        sabShape.closePath();
        const sabaton = makeExtruded(sabShape, 0.18 * s.legThickness, trimMat, 0.008);
        sabaton.rotation.y = -Math.PI * 0.5;
        sabaton.position.set(0, -legLen - 0.015, 0.02);
        knee.add(sabaton);
        this.proceduralHiddenParts.push(sabaton);
      }

      return { hip, knee };
    };

    const lLeg = makeLeg(-1);
    const rLeg = makeLeg(1);
    this.hipL = lLeg.hip;
    this.kneeL = lLeg.knee;
    this.hipR = rLeg.hip;
    this.kneeR = rLeg.knee;

    if (isRedesignedRole) {
      buildRedesignedRoleOverlay({
        build,
        elemColor: elem.color,
        torsoH,
        legLen,
        headR,
        s,
        pelvis: this.pelvis,
        torsoPivot: this.torsoPivot,
        headPivot: this.headPivot,
        shoulderR: this.shoulderR,
        elbowR: this.elbowR,
        shoulderL: this.shoulderL,
        elbowL: this.elbowL,
        hipR: this.hipR,
        kneeR: this.kneeR,
        hipL: this.hipL,
        kneeL: this.kneeL,
        capeGroup: this.capeGroup,
        capeSegments: this.capeSegments,
        hangingDetails: this.hangingDetails,
        emissiveMats: this.emissiveMats,
        onMaharathiHalo: (group) => {
          this.maharathiHalo = group;
        },
        onJetFlames: (flames) => {
          this.jetFlames.push(...flames);
        },
        onArcaneRunes: (group) => {
          this.arcaneRuneGroup = group;
        },
        onAsuraSpectral: (group, arms) => {
          this.asuraSpectralGroup = group;
          this.asuraSpectralArms.push(...arms);
        },
        onColossusRig: (rig) => {
          this.colossusRig = rig;
        },
        mats: {
          obsidianMat,
          trimMat,
          leatherMat,
          glowMat,
          sashClothMat,
        },
      });
    }

    // Fuse all rigid body segments into ONE continuous SkinnedMesh sharing a Bone
    // hierarchy that mirrors the joint Groups (armor/head/hands/boots stay attached).
    const jointRig: SkinnedJoint[] = [
      { obj: this.pelvis },
      { obj: this.torsoPivot, parent: this.pelvis },
      { obj: this.headPivot, parent: this.torsoPivot },
      { obj: this.shoulderR, parent: this.torsoPivot },
      { obj: this.elbowR, parent: this.shoulderR },
      { obj: this.shoulderL, parent: this.torsoPivot },
      { obj: this.elbowL, parent: this.shoulderL },
      { obj: this.hipR, parent: this.pelvis },
      { obj: this.kneeR, parent: this.hipR },
      { obj: this.hipL, parent: this.pelvis },
      { obj: this.kneeL, parent: this.hipL },
    ];
    const skinnedRes = buildSkinnedBody(this.group, skinnedParts, jointRig);
    this.syncSkinnedBones = skinnedRes.sync;
    this.proceduralSkinnedMesh = skinnedRes.skinned;

    // Wrap each joint's armor/cosmetic children in dedicated leaf containers so they can scale
    // and orient cleanly onto Quaternius glTF skeleton bones without distorting child joints.
    const wrapArmor = (parentJoint: THREE.Group, skipChildren: THREE.Object3D[]): THREE.Group => {
      const armorGrp = new THREE.Group();
      const skip = new Set(skipChildren);
      const toMove = parentJoint.children.filter((c) => !skip.has(c));
      for (const child of toMove) armorGrp.add(child);
      parentJoint.add(armorGrp);
      return armorGrp;
    };
    this.pelvisArmorGroup = wrapArmor(this.pelvis, [this.torsoPivot, this.hipR, this.hipL]);
    this.torsoArmorGroup = wrapArmor(this.torsoPivot, [
      this.headPivot,
      this.shoulderR,
      this.shoulderL,
      this.capeGroup,
      ...(this.colossusRig ? [this.colossusRig.hexShield] : []),
    ]);
    this.shoulderCapGroupR = wrapArmor(this.shoulderR, [this.elbowR]);
    this.shoulderCapGroupL = wrapArmor(this.shoulderL, [this.elbowL]);
    this.elbowArmorGroupR = wrapArmor(this.elbowR, [this.weaponMountR]);
    this.elbowArmorGroupL = wrapArmor(this.elbowL, [this.weaponMountL]);
    this.hipArmorGroupR = wrapArmor(this.hipR, [this.kneeR]);
    this.hipArmorGroupL = wrapArmor(this.hipL, [this.kneeL]);
    this.kneeArmorGroupR = wrapArmor(this.kneeR, []);
    this.kneeArmorGroupL = wrapArmor(this.kneeL, []);

    this.gltfHeadMaskGroup = buildGltfFaceMaskOverlay(
      build.role,
      headR,
      elem.color,
      this.armorRoleMats,
      this.emissiveMats
    );
    this.gltfHeadMaskGroup.visible = false;
    this.headPivot.add(this.gltfHeadMaskGroup);

    // Radiant AWAKEN Halo & Chakra Ring
    this.awakenGroup = new THREE.Group();
    this.awakenGroup.position.set(0, torsoH * 1.1, -0.32);
    this.awakenGroup.visible = false;
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.045, 8, 36), glowMat);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.03, 6, 8), glowMat);
    const awakenLight = new THREE.PointLight(new THREE.Color(elem.color), 1.65, 6.5);
    awakenLight.position.set(0, 0, 0.6);
    this.awakenGroup.add(outerRing, innerRing, awakenLight);
    this.pelvis.add(this.awakenGroup);

    // Sculpted Hexagonal Holographic Aegis Barrier
    this.blockShield = new THREE.Group();
    this.blockShield.position.set(0, legLen * 1.48, 0.78);
    this.blockShield.visible = false;
    this.blockRingMat = new THREE.MeshPhysicalMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 1.65,
      roughness: 0.15,
      side: THREE.DoubleSide,
    });
    this.blockFillMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const hexOuter = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.88, 6), this.blockRingMat);
    const hexInner = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.5, 6), this.blockRingMat);
    const hexCore = new THREE.Mesh(new THREE.CircleGeometry(0.76, 6), this.blockFillMat);
    this.blockShield.add(hexOuter, hexInner, hexCore);
    this.group.add(this.blockShield);

    // Dynamic 3D Elemental Slash Crescent Arc
    const arcGeo = new THREE.RingGeometry(0.95, 1.62, 24, 1, -0.85, 1.9);
    const arcMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(build.colors.glow),
      emissive: new THREE.Color(elem.color),
      emissiveIntensity: 1.75,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slashArc = new THREE.Mesh(arcGeo, arcMat);
    this.slashArc.position.set(0.12, torsoH * 0.65, 0.35);
    this.slashArc.visible = false;
    this.torsoPivot.add(this.slashArc);

    this.inkOutlineEnabled = !!options?.inkOutline;
    this.initInkOutlines(this.inkOutlineEnabled);

    const cachedGltf = getCachedBaseCharacterGltf();
    if (cachedGltf) {
      this.attachGltfBase(cachedGltf);
    } else {
      void preloadBaseCharacterGltf().then((gltf) => {
        if (gltf && !this.disposed) {
          this.attachGltfBase(gltf);
        }
      });
    }
  }

  /** Attaches the CC0 Quaternius humanoid base glTF, themes its materials, and wires bone animations. */
  private attachGltfBase(gltf: GLTF): void {
    if (this.gltfRoot || this.disposed) return;

    const cloned = cloneBaseCharacterInstance(gltf);
    this.gltfRoot = cloned.root;
    this.gltfBones = cloned.bones;

    // Capture rest frames for the per-weapon arm/hand override
    // (docs/WEAPON_GRIPS.md §2.4). Runs before any mixer update, so bone
    // transforms are still the bind pose.
    cloned.root.updateMatrixWorld(true);
    const restWorldQ = (name: string): THREE.Quaternion | null => {
      const b = this.gltfBones.get(name) ?? this.gltfBones.get(name.replace(/\./g, ''));
      return b ? b.getWorldQuaternion(new THREE.Quaternion()) : null;
    };
    const chestRest = restWorldQ('Chest');
    if (chestRest) {
      for (const side of ['R', 'L'] as const) {
        const up = restWorldQ(`UpperArm.${side}`);
        const lo = restWorldQ(`LowerArm.${side}`);
        const wr = restWorldQ(`Wrist.${side}`);
        if (up && lo && wr) {
          this.armKU[side].copy(chestRest).invert().multiply(up);
          this.armKL[side].copy(up).invert().multiply(lo);
          this.armKW[side].copy(lo).invert().multiply(wr);
        }
      }
    }
    for (const b of this.gltfBones.values()) {
      if (/^(Index|Middle|Ring|Pinky)[1-4]\.[RL]$|^Thumb[1-3]\.[RL]$/.test(b.name)) {
        this.fingerRestQ.set(b.name, b.quaternion.clone());
      }
    }

    // Step 2 — per-finger curl axis from the REST frames (never assume a fixed
    // local axis): axis = fingerDir × palmNormal, sign-tested so the distal
    // fingertip moves toward the palm center under a probe curl. Evidence is
    // kept as the numeric grip check (fingerCurlEvidence).
    const boneOf = (name: string): THREE.Bone | undefined =>
      this.gltfBones.get(name) ?? this.gltfBones.get(name.replace(/\./g, ''));
    const restPos = (name: string): THREE.Vector3 | null => {
      const b = boneOf(name);
      return b ? b.getWorldPosition(new THREE.Vector3()) : null;
    };
    const PHALANX_N: Record<string, number> = { Index: 4, Middle: 4, Ring: 4, Pinky: 4, Thumb: 3 };
    this.fingerCurlEvidence = [];
    for (const side of ['R', 'L'] as const) {
      const bases: THREE.Vector3[] = [];
      for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
        const p = restPos(`${f}1.${side}`);
        if (!p) break;
        bases.push(p);
      }
      if (bases.length !== 4) continue;
      const palmCenter = bases[0].clone().add(bases[1]).add(bases[2]).add(bases[3]).multiplyScalar(0.25);
      const across = new THREE.Vector3().subVectors(bases[0], bases[2]); // index − ring
      const along = new THREE.Vector3().subVectors(bases[1], restPos(`Wrist.${side}`)!); // mid1 − wrist
      const palmN = new THREE.Vector3().crossVectors(across, along);
      if (palmN.lengthSq() < 1e-10) continue;
      palmN.normalize();
      for (const finger of Object.keys(PHALANX_N)) {
        const nPhal = PHALANX_N[finger];
        const base = restPos(`${finger}1.${side}`);
        const tipB = boneOf(`${finger}${nPhal}.${side}`);
        if (!base || !tipB) continue;
        const tip = tipB.getWorldPosition(new THREE.Vector3());
        const fDir = new THREE.Vector3().subVectors(tip, base);
        if (fDir.lengthSq() < 1e-10) continue;
        fDir.normalize();
        const axis = new THREE.Vector3().crossVectors(fDir, palmN);
        if (axis.lengthSq() < 1e-10) continue;
        axis.normalize();
        // Probe both signs about the base joint; keep the one that closes the gap.
        const lever = new THREE.Vector3().subVectors(tip, base);
        const probe = 0.6;
        const tPos = lever.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axis, probe)).add(base);
        const axisNeg = axis.clone().negate();
        const tNeg = lever.clone().applyQuaternion(new THREE.Quaternion().setFromAxisAngle(axisNeg, probe)).add(base);
        const d0 = tip.distanceTo(palmCenter);
        const dPos = tPos.distanceTo(palmCenter);
        const dNeg = tNeg.distanceTo(palmCenter);
        const usePos = dPos <= dNeg;
        const dAfter = usePos ? dPos : dNeg;
        if (!usePos) axis.copy(axisNeg);
        this.fingerCurlEvidence.push({ bone: `${finger}.${side}`, before: d0, after: dAfter, pass: dAfter < d0 });
        // Same world axis, converted into each phalanx's own rest frame.
        for (let i = 1; i <= nPhal; i++) {
          const pb = boneOf(`${finger}${i}.${side}`);
          if (!pb) continue;
          const inv = pb.getWorldQuaternion(new THREE.Quaternion()).invert();
          this.fingerCurlAxis.set(pb.name, axis.clone().applyQuaternion(inv));
        }
      }
    }

    const role = this.build.role;
    const muscleFactor =
      role === 'colossus_tanker'
        ? 1.2
        : role === 'asura_titan'
        ? 1.1
        : role === 'heavy_knight'
        ? 0.85
        : role === 'maharathi_warrior' || role === 'mecha_gunner'
        ? 0.35
        : 0;
    const statureBoost =
      role === 'colossus_tanker'
        ? 1.07
        : role === 'asura_titan'
        ? 1.05
        : role === 'heavy_knight'
        ? 1.04
        : role === 'kalari_assassin' || role === 'dual_swordist'
        ? 0.97
        : 1.0;

    this.gltfMuscleFactor = muscleFactor;
    if (muscleFactor > 0) {
      // Inflate muscle-bearing torso, shoulder, bicep, forearm, thigh, and calf
      // vertices along smoothed normals using skin weights — hands, fingers, head,
      // and boots remain 0.0 so proportions stay crisp and bones never shear.
      const BONE_BULK: Record<string, number> = {
        Chest: 0.036,
        'Shoulder.L': 0.034,
        'Shoulder.R': 0.034,
        Torso: 0.03,
        Abdomen: 0.022,
        Hips: 0.022,
        Body: 0.02,
        'UpperArm.L': 0.024,
        'UpperArm.R': 0.024,
        'LowerArm.L': 0.015,
        'LowerArm.R': 0.015,
        'UpperLeg.L': 0.028,
        'UpperLeg.R': 0.028,
        'LowerLeg.L': 0.018,
        'LowerLeg.R': 0.018,
      };
      this.gltfRoot.traverse((obj) => {
        if (!(obj instanceof THREE.SkinnedMesh) || !obj.geometry || !obj.skeleton) return;
        const geo = obj.geometry.clone();
        const pos = geo.attributes.position;
        const norm = geo.attributes.normal;
        const skinIdx = geo.attributes.skinIndex;
        const skinWgt = geo.attributes.skinWeight;
        if (!pos || !norm || !skinIdx || !skinWgt) return;
        const bones = obj.skeleton.bones;
        for (let v = 0; v < pos.count; v++) {
          let inflate = 0;
          for (let k = 0; k < 4; k++) {
            const w =
              k === 0
                ? skinWgt.getX(v)
                : k === 1
                ? skinWgt.getY(v)
                : k === 2
                ? skinWgt.getZ(v)
                : skinWgt.getW(v);
            if (w <= 0) continue;
            const bi = Math.round(
              k === 0
                ? skinIdx.getX(v)
                : k === 1
                ? skinIdx.getY(v)
                : k === 2
                ? skinIdx.getZ(v)
                : skinIdx.getW(v)
            );
            const bName = bones[bi]?.name;
            if (bName && BONE_BULK[bName]) {
              inflate += w * BONE_BULK[bName];
            }
          }
          if (inflate > 0) {
            const d = inflate * muscleFactor;
            pos.setXYZ(
              v,
              pos.getX(v) + norm.getX(v) * d,
              pos.getY(v) + norm.getY(v) * d,
              pos.getZ(v) + norm.getZ(v) * d
            );
          }
        }
        pos.needsUpdate = true;
        geo.computeBoundingSphere();
        geo.computeBoundingBox();
        obj.geometry = geo;
      });
    }

    const targetHeight = (this.legLen * 2 + this.torsoH) * statureBoost;
    this.gltfScale = targetHeight / 1.85;
    // Keep uniform root scaling and unit bone scales so rotated limbs, hands,
    // and head never shear or elongate during skeletal animation.
    this.gltfRoot.scale.setScalar(this.gltfScale);

    // Hide primitive fallback geometry (and any ink outline clones attached to them!)
    const hiddenSet = new Set<THREE.Object3D>(this.proceduralHiddenParts);
    if (this.proceduralSkinnedMesh) {
      this.proceduralSkinnedMesh.visible = false;
      hiddenSet.add(this.proceduralSkinnedMesh);
    }
    for (const part of this.proceduralHiddenParts) {
      part.visible = false;
    }
    for (const outline of this.inkOutlineMeshes) {
      const src = outline.userData?.sourceMesh as THREE.Object3D | undefined;
      if (src && hiddenSet.has(src)) {
        outline.visible = false;
      }
    }
    if (this.gltfHeadMaskGroup) {
      this.gltfHeadMaskGroup.visible = true;
    }

    // Flip lead/off shoulder pauldron wrappers outward on Quaternius (UpperArm.R sits on -X, UpperArm.L on +X)
    if (this.shoulderCapGroupR) this.shoulderCapGroupR.rotation.y = Math.PI;
    if (this.shoulderCapGroupL) this.shoulderCapGroupL.rotation.y = Math.PI;

    // Theme Quaternius base materials with role charcoal / weave + user Style dyes for live customization
    const elem = ELEMENTS[this.build.element];
    const weaveTex = createClothWeaveTexture();
    const brushedTex = createBrushedMetalTexture();
    const isArmoredSuit = role === 'heavy_knight' || role === 'mecha_gunner' || role === 'colossus_tanker';
    const isHideHair =
      isArmoredSuit || role === 'kalari_assassin' || role === 'arcane_weaver';

    const dyePrimary = new THREE.Color(this.build.colors.primary);
    const dyeSecondary = new THREE.Color(this.build.colors.secondary);
    const roleBaseDark = new THREE.Color(
      role === 'heavy_knight'
        ? 0x1c2026
        : role === 'mecha_gunner'
        ? 0x1a1e26
        : role === 'colossus_tanker'
        ? 0x2a2d33
        : role === 'asura_titan'
        ? 0x19131c
        : role === 'arcane_weaver'
        ? 0x171422
        : 0x181a21
    );
    const shirtCol =
      role === 'colossus_tanker'
        ? new THREE.Color(0x2a2d33)
        : role === 'maharathi_warrior'
        ? new THREE.Color(0xdca832)
        : roleBaseDark.clone().lerp(dyePrimary, 0.34);
    const pantsCol =
      role === 'colossus_tanker'
        ? new THREE.Color(0x2a2d33)
        : role === 'maharathi_warrior'
        ? new THREE.Color(0x9e161a)
        : new THREE.Color(0x14161c).lerp(dyeSecondary, 0.24);
    const skinCol = role === 'colossus_tanker'
      ? 0x2a2d33
      : isArmoredSuit
      ? roleBaseDark.clone().lerp(dyePrimary, 0.2).getHex()
      : role === 'kalari_assassin' || role === 'arcane_weaver'
      ? 0x1c1820
      : role === 'asura_titan'
      ? 0x3b2128
      : role === 'maharathi_warrior'
      ? 0xc98c68
      : 0xa67c62;

    this.gltfRoot.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const mapped = mats.map((orig) => {
        const name = orig?.name ?? '';
        if (name === 'Hair') {
          if (isHideHair) return new THREE.MeshBasicMaterial({ visible: false });
          if (role === 'maharathi_warrior') {
            return new THREE.MeshPhysicalMaterial({ color: 0x141115, roughness: 0.72, metalness: 0.08 });
          }
        }
        if (name === 'Eye') {
          const eyeColor = new THREE.Color(this.build.colors.visor || elem.color);
          return new THREE.MeshPhysicalMaterial({
            color: eyeColor,
            emissive: eyeColor,
            emissiveIntensity: 1.7,
            roughness: 0.2,
          });
        }
        if (name === 'Skin' || name === 'Skin_Darker') {
          return new THREE.MeshPhysicalMaterial({
            color: name === 'Skin_Darker' ? new THREE.Color(skinCol).multiplyScalar(0.84) : skinCol,
            roughness: isArmoredSuit ? 0.42 : 0.58,
            metalness: isArmoredSuit ? 0.55 : 0.04,
            roughnessMap: isArmoredSuit ? brushedTex : weaveTex,
            bumpMap: isArmoredSuit ? brushedTex : weaveTex,
            bumpScale: isArmoredSuit ? 0.012 : 0.004,
          });
        }
        if (name === 'LightBrown') {
          const isKavachaTorso = role === 'maharathi_warrior';
          return new THREE.MeshPhysicalMaterial({
            color: isKavachaTorso ? shirtCol : shirtCol.clone().multiplyScalar(0.82),
            map: isKavachaTorso ? brushedTex : weaveTex,
            roughnessMap: isKavachaTorso ? brushedTex : weaveTex,
            bumpMap: isKavachaTorso ? brushedTex : weaveTex,
            bumpScale: isKavachaTorso ? 0.012 : 0.014,
            roughness: isKavachaTorso ? 0.24 : 0.88,
            metalness: isKavachaTorso ? 0.88 : 0.02,
            clearcoat: isKavachaTorso ? 0.3 : 0,
            sheen: isKavachaTorso ? 0 : 0.45,
          });
        }
        if (name === 'LightBlue') {
          const isCrimsonDhoti = role === 'maharathi_warrior';
          return new THREE.MeshPhysicalMaterial({
            color: isCrimsonDhoti ? pantsCol : pantsCol.clone().multiplyScalar(0.84),
            map: weaveTex,
            roughnessMap: weaveTex,
            bumpMap: weaveTex,
            bumpScale: 0.014,
            roughness: isCrimsonDhoti ? 0.78 : 0.9,
            metalness: 0.02,
            sheen: isCrimsonDhoti ? 0.65 : 0.35,
            sheenColor: new THREE.Color(isCrimsonDhoti ? 0xe0aa38 : 0x94a3b8),
          });
        }
        if (name === 'Red_Dark' || name === 'White') {
          return new THREE.MeshPhysicalMaterial({
            color: name === 'White' ? 0x262930 : 0x1a1716,
            roughness: 0.54,
            metalness: 0.26,
            bumpMap: brushedTex,
            bumpScale: 0.008,
          });
        }
        return new THREE.MeshPhysicalMaterial({
          color: 0x17181f,
          roughness: 0.75,
        });
      });
      obj.material = Array.isArray(obj.material) ? mapped : mapped[0];
    });

    this.group.add(this.gltfRoot);

    this.gltfMixer = new THREE.AnimationMixer(this.gltfRoot);
    for (const clip of cloned.clips) {
      const action = this.gltfMixer.clipAction(clip);
      this.gltfActions.set(clip.name, action);
    }

    // Build optional ink-outline SkinnedMesh clones on the Quaternius meshes
    if (this.inkOutlineMat) {
      this.gltfRoot.traverse((obj) => {
        if (obj instanceof THREE.SkinnedMesh && obj.parent && !obj.userData?.isInkOutline) {
          const outline = new THREE.SkinnedMesh(obj.geometry, this.inkOutlineMat!);
          outline.bind(obj.skeleton, obj.bindMatrix);
          outline.position.copy(obj.position);
          outline.rotation.copy(obj.rotation);
          outline.scale.copy(obj.scale);
          outline.castShadow = false;
          outline.receiveShadow = false;
          outline.visible = this.inkOutlineEnabled;
          outline.userData.isInkOutline = true;
          obj.parent.add(outline);
          this.gltfInkOutlines.push(outline);
        }
      });
    }
  }

  /** Build inverted-hull ink outline sibling meshes for both static parts and SkinnedMesh. */
  private initInkOutlines(initialEnabled: boolean): void {
    const skipRoots = new Set<THREE.Object3D>([
      this.blockShield,
      this.slashArc,
      this.awakenGroup,
      ...(this.auraFx ? [this.auraFx.group] : []),
      this.afterimageGroup,
      this.contactShadow,
      ...this.jetFlames,
      ...(this.asuraSpectralGroup ? [this.asuraSpectralGroup] : []),
    ]);

    const targets: THREE.Mesh[] = [];
    const visit = (obj: THREE.Object3D) => {
      if (skipRoots.has(obj) || obj.userData?.isInkOutline) return;
      if (obj instanceof THREE.Mesh && obj.geometry) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        const hasTransparentOrAdd = mats.some(
          (m) => (m as THREE.Material & { transparent?: boolean }).transparent ||
                 m.blending === THREE.AdditiveBlending
        );
        if (!hasTransparentOrAdd) {
          targets.push(obj);
        }
      }
      for (const child of obj.children) visit(child);
    };
    visit(this.group);

    this.inkOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x05060a,
      side: THREE.BackSide,
    });
    this.inkOutlineMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  transformed += normalize(objectNormal) * 0.022;'
      );
    };

    for (const src of targets) {
      if (!src.parent) continue;
      let outlineMesh: THREE.Mesh;
      if (src instanceof THREE.SkinnedMesh) {
        const skinnedOutline = new THREE.SkinnedMesh(src.geometry, this.inkOutlineMat);
        skinnedOutline.bind(src.skeleton, src.bindMatrix);
        outlineMesh = skinnedOutline;
      } else {
        outlineMesh = new THREE.Mesh(src.geometry, this.inkOutlineMat);
      }
      outlineMesh.position.copy(src.position);
      outlineMesh.rotation.copy(src.rotation);
      outlineMesh.scale.copy(src.scale);
      outlineMesh.castShadow = false;
      outlineMesh.receiveShadow = false;
      outlineMesh.visible = initialEnabled;
      outlineMesh.userData.isInkOutline = true;
      outlineMesh.userData.sourceMesh = src;
      src.parent.add(outlineMesh);
      this.inkOutlineMeshes.push(outlineMesh);
    }
  }

  public setInkOutline(enabled: boolean): void {
    this.inkOutlineEnabled = enabled;
    const hiddenSet = this.gltfRoot
      ? new Set<THREE.Object3D>([
          ...this.proceduralHiddenParts,
          ...(this.proceduralSkinnedMesh ? [this.proceduralSkinnedMesh] : []),
        ])
      : null;
    for (const m of this.inkOutlineMeshes) {
      const src = m.userData?.sourceMesh as THREE.Object3D | undefined;
      if (hiddenSet && src && hiddenSet.has(src)) {
        m.visible = false;
      } else {
        m.visible = enabled;
      }
    }
    for (const m of this.gltfInkOutlines) {
      m.visible = enabled;
    }
  }

  /**
   * Per-style energy aura + dash afterimages.
   *  - Distinct floor shape & particle motion per AuraStyle (see AuraEffects)
   *  - Floating translucent afterimage silhouettes during dash
   * Everything is additive & translucent so the warrior's body & weapon stay 100% visible.
   */
  private initEnergySystem(build: FighterBuild, elemColor: string, quality: AuraQuality): void {
    // ---- Per-style aura (floor shape + particles), flush on the deck ----
    this.auraFx = createAura(build.aura, AURA_COLOR[build.aura], quality, elemColor);
    this.group.add(this.auraFx.group);

    // ---- Afterimage silhouettes (dash) ----
    this.afterimageGroup = new THREE.Group();
    this.afterimageGroup.visible = false;
    // Translucent body ghost that trails during dash / attack
    const ghostMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(AURA_COLOR[build.aura]),
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.afterimageMats = [ghostMat];
    const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.0, 4, 8), ghostMat);
    ghost.position.y = 0.6;
    this.afterimageGroup.add(ghost);
    this.group.add(this.afterimageGroup);
  }

  /** Update per-model VFX tick (kept for BattleRenderer compatibility; swings use natural weapon motion). */
  public syncVFX(_dt: number): void {}

  public updatePose(pose: FighterPose3D): void {
    const role = ROLES[this.build.role];
    const legLen = this.legLen;
    const {
      x,
      y,
      facing,
      anim,
      animTime,
      attackProgress = 0,
      attackPhase = 'none',
      attackVariant = 'neutral_1',
      grounded = true,
    } = pose;

    // Fighters render at z = 0.4 cleanly in front of one-way platforms (z <= -0.05) so jumping
    // through platforms never slices the chest/head; exact pelvisY ground clamping anchors soles on y.
    this.group.position.set(x, y, 0.4);
    this.group.rotation.y = facing === 1 ? Math.PI * 0.4 : -Math.PI * 0.4;

    // Anchor contact shadow to the surface under the feet (floor when airborne, deck/platform when grounded)
    const surfaceY = grounded ? y : 0;
    this.contactShadow.position.y = surfaceY - y + 0.008;
    const groundOffset = Math.max(0, y);
    const shadowScale = Math.max(0.42, 1 - groundOffset * 0.12);
    this.contactShadow.scale.set(shadowScale, shadowScale, 1);
    (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
      0.18,
      0.85 - groundOffset * 0.16
    );

    const floatOffset = role.silhouette.floatOffset > 0 ? Math.sin(animTime * 3.5) * 0.14 + 0.18 : 0;
    const wpn = this.build.weapon;
    const isHeavyMace = wpn === 'rocket_hammer' || wpn === 'colossal_gada';
    const isHeavyWpn = wpn === 'colossal_greatsword' || isHeavyMace;
    const isDualWpn = wpn === 'twin_daggers' || wpn === 'bagh_nakh';

    // When CC0 Quaternius glTF base is active, evaluate skeletal animation, clamp soles flush
    // on surface, and lock procedural armor/weapon/cape overlays directly onto its bones.
    if (this.gltfRoot && this.gltfMixer && this.gltfBones.size > 0) {
      this.updateGltfPose(pose, floatOffset);
      return;
    }

    let pelvisY = legLen * 1.76 + floatOffset;
    let torsoX = 0.2;
    let torsoY = 0.34;
    let headX = -0.1;

    // Wide Grounded Martial-Arts Combat Stance Legs (both feet firmly planted)
    let hipRX = -0.52;
    let hipRZ = -0.16;
    let kneeRX = 0.68;
    let hipLX = 0.38;
    let hipLZ = 0.16;
    let kneeLX = 0.14;

    // Body mechanics for weighty attacks: hip yaw + root lunge (forward drive)
    let pelvisYaw = 0;   // hips fire first, torso whips after (applied to pelvis.rotation.y)
    let rootLungeX = 0;  // local +X forward shift toward facing for lunges/drive

    let shRX = -0.82;
    let shRZ = -0.14;
    let elRX = -0.95;
    let shLX = -1.32;
    let shLZ = 0.18;
    let elLX = -1.62;

    if (anim === 'idle') {
      const b = Math.sin(animTime * 3.5);
      pelvisY += b * 0.04;
      if (wpn === 'cyber_railgun') {
        torsoY = 0.44;
        shRX = -1.42 + b * 0.03;
        elRX = -0.3;
        shLX = -1.18 + b * 0.03;
        elLX = -0.78;
      } else if (wpn === 'gandiva_bow') {
        torsoY = 0.48;
        shLX = -1.42 + b * 0.03;
        elLX = -0.38;
        shRX = -1.18;
        elRX = -1.52;
      } else if (wpn === 'tower_shield') {
        torsoY = 0.32;
        shRX = -1.32 + b * 0.04;
        shRZ = -0.32;
        elRX = -1.42;
        shLX = -1.25;
        elLX = -1.55;
      } else if (isHeavyMace) {
        // Rests heavy Colossal Gada / Rocket Hammer over shoulder + offhand guard raised!
        torsoY = 0.36;
        shRX = -2.22 + b * 0.04;
        elRX = -1.72;
        shLX = -1.28 - b * 0.04;
        elLX = -1.58;
      } else if (wpn === 'colossal_greatsword') {
        // Heroic wide stance diagonal heavy guard + raised offhand fighting guard
        torsoY = 0.36;
        shRX = -0.62 + b * 0.05;
        elRX = -1.25;
        shLX = -1.28 - b * 0.04;
        elLX = -1.56;
      } else if (wpn === 'vajra_trishul') {
        torsoY = 0.4;
        shRX = -0.92 + b * 0.05;
        elRX = -1.12;
        shLX = -1.32 - b * 0.04;
        elLX = -1.55;
      } else if (wpn === 'sudarshana_chakram') {
        torsoY = 0.34;
        shRX = -1.15 + b * 0.06;
        elRX = -0.65;
        shLX = -1.32;
        elLX = -1.6;
      } else if (isDualWpn || this.build.role === 'kalari_assassin') {
        // Extra low agile crouched martial prowler stance (both feet grounded)
        pelvisY -= 0.14;
        torsoX = 0.28;
        hipRX = -0.68;
        kneeRX = 0.96;
        hipLX = 0.44;
        kneeLX = 0.14;
        shRX = -0.82 + b * 0.05;
        elRX = -0.78;
        shLX = -1.18 - b * 0.05;
        elLX = -1.24;
      } else {
        shRX = -0.82 + b * 0.06;
        shLX = -1.32 - b * 0.05;
        elLX = -1.62;
      }
    } else if (anim === 'walk' || anim === 'run') {
      hipRZ = -0.05;
      hipLZ = 0.05;
      shLZ = 0;
      const freq = anim === 'run' ? 12.5 : 8.5;
      const amp = anim === 'run' ? 0.78 : 0.48;
      const p = animTime * freq;
      torsoX = anim === 'run' ? 0.34 : 0.18;
      hipRX = -Math.sin(p) * amp - 0.1;
      kneeRX = 0.4 + Math.max(0, Math.cos(p)) * 0.65;
      hipLX = Math.sin(p) * amp - 0.1;
      kneeLX = 0.4 + Math.max(0, -Math.cos(p)) * 0.65;
      shRX = Math.sin(p) * 0.45 - 0.5;
      shLX = -Math.sin(p) * 0.45 - 0.5;
    } else if (anim === 'crouch') {
      pelvisY = legLen * 1.32;
      torsoX = 0.42;
      hipRX = -1.05;
      kneeRX = 1.45;
      hipLX = 0.25;
      kneeLX = 1.15;
    } else if (anim === 'jump') {
      torsoX = 0.14;
      hipRX = -0.9;
      kneeRX = 1.15;
      hipLX = 0.35;
      kneeLX = 0.75;
      shRX = -1.4;
      shLX = -1.2;
    } else if (anim === 'fall') {
      hipRX = -0.35;
      kneeRX = 0.45;
      hipLX = 0.45;
      kneeLX = 0.38;
      shRX = -1.9;
      shLX = -1.6;
    } else if (anim === 'dash') {
      torsoX = 0.55;
      hipRX = -0.92;
      kneeRX = 0.95;
      hipLX = 0.78;
      kneeLX = 0.22;
      shRX = 0.5;
      shLX = 0.65;
    } else if (anim === 'kick') {
      const ext =
        attackProgress < 0.3
          ? attackProgress / 0.3
          : attackProgress < 0.75
          ? 1
          : 1 - (attackProgress - 0.75) / 0.25;
      torsoX = -0.22 * ext;
      hipRX =
        attackVariant === 'kick_high'
          ? -2.05 * ext
          : attackVariant === 'kick_low'
          ? -1.3 * ext
          : -1.65 * ext;
      kneeRX = attackVariant === 'kick_push' ? 1.1 * (1 - ext) : 0.18;
      hipLX = 0.25;
      kneeLX = 0.28;
    } else if (anim === 'attack') {
      // ========================================================================
      // Phase progress: 0 = start of wind-up, 1 = end of active / recovery
      // attackPhase comes from the combat engine (windup / active / recovery).
      // ========================================================================
      let phaseProg = 0;
      let phase = 'none';
      if (attackPhase === 'windup') {
        phase = 'windup';
        phaseProg = Math.max(0, Math.min(1, attackProgress / 0.3));
      } else if (attackPhase === 'active') {
        phase = 'active';
        phaseProg = Math.max(0, Math.min(1, (attackProgress - 0.3) / 0.4));
      } else if (attackPhase === 'recovery') {
        phase = 'recovery';
        phaseProg = Math.max(0, Math.min(1, (attackProgress - 0.7) / 0.3));
      } else if (attackProgress > 0) {
        if (attackProgress < 0.3) {
          phase = 'windup';
          phaseProg = attackProgress / 0.3;
        } else if (attackProgress < 0.7) {
          phase = 'active';
          phaseProg = (attackProgress - 0.3) / 0.4;
        } else {
          phase = 'recovery';
          phaseProg = Math.min(1, (attackProgress - 0.7) / 0.3);
        }
      }
      const isW = phase === 'windup';  // winding up
      const isA = phase === 'active';  // striking
      // Eased phase timing: slow loaded windup, explosive strike, soft settle recovery.
      const p = isW ? easeInQuad(phaseProg) : isA ? easeOutCubic(phaseProg) : smoothstep(phaseProg);
      const swing = Math.sin(p * Math.PI);   // 0 -> 1 -> 0 across a phase
      const easeOut = easeOutCubic(p);       // fast finish

      // Per-weapon weapon-mesh animation (applied after the switch)
      let wSpinY = 0;
      let wBopY = 0;
      let wScale = 1;
      let wRotX = 0;
      let wRotZ = 0;

      // -----------------------------------------------------------------------
      // 1. COLOSSAL GREATSWORD — heavy two-handed cleave
      // -----------------------------------------------------------------------
      if (wpn === 'colossal_greatsword') {
        if (isW) {
          torsoX = -0.44 * p;                 // spine arches backward ~25°
          headX = 0.30 * p;                   // head tilts back
          kneeRX = 1.02 + 0.35 * p;           // knees bend deeper
          kneeLX = 0.68 + 0.35 * p;
          hipRX = -0.68 - 0.15 * p;
          hipLX = 0.66 + 0.15 * p;
          shRX = -0.55 - 2.6 * p;             // both arms lift sword overhead behind neck
          elRX = -0.20 - 0.4 * p;
          shLX = shRX + 0.14;
          elLX = -0.30 - 0.4 * p;
          wRotZ = -1.4 * p;                   // blade tilts back behind neck
          wBopY = p * 0.15;                   // lift slightly
        } else if (isA) {
          torsoX = 0.62 * p;                  // torso snaps forward ~35° into slam
          headX = -0.25 * p;                  // head snaps forward with torso
          shRX = -2.95 + 3.25 * p;            // crushing vertical downward slam
          elRX = -0.20;
          shLX = shRX + 0.14;
          elLX = -0.30;
          wRotZ = -1.4 + 2.35 * p;            // blade strikes down to ground level cleanly
          wBopY = -0.16 * easeOut;            // kiss surface without burying underground
          kneeRX = 1.02 + 0.2 * p;
          kneeLX = 0.68 + 0.2 * p;
        } else {
          const r = 1 - p;                    // heavy two-handed heave back to guard
          torsoX = 0.35 * r;
          headX = -0.25 * r;
          kneeRX = 1.22 * r;
          kneeLX = 0.88 * r;
          shRX = -1.35 * r;
          elRX = -0.25;
          shLX = shRX + 0.14;
          elLX = -0.30;
          wRotZ = -1.4 * r;
        }
      }
      // -----------------------------------------------------------------------
      // 2. TWIN DAGGERS — 5-hit hyper-blitz flurry
      // -----------------------------------------------------------------------
      else if (wpn === 'twin_daggers') {
        const flurry = p * Math.PI * 5;       // 5 rapid micro-strikes across the phase
        const hitPhase = Math.floor(p * 5) % 5; // 0..4 distinct hit micro-phases
        pelvisY -= 0.14 * (1 - p * 0.5);      // low forward-leaning cyber-assassin crouch
        kneeRX = 1.16 + 0.15 * Math.sin(flurry);
        kneeLX = 0.76 + 0.15 * Math.sin(flurry);
        torsoX = 0.38 + 0.12 * Math.sin(flurry); // torso pitched forward ~20°
        headX = -0.15 * Math.sin(flurry);     // head weaves with strikes
        if (isW) {
          shRX = -0.85 + Math.sin(flurry) * 1.0;
          elRX = -0.35 + Math.cos(flurry) * 0.4;
          shLX = -1.30 - Math.sin(flurry) * 1.0;
          elLX = -0.35 - Math.cos(flurry) * 0.4;
        } else if (isA) {
          // 5 distinct alternating strikes with independent left/right arm animation
          if (hitPhase === 0) {               // Hit 1: Left upward diagonal slash
            shRX = -0.5 + Math.sin(flurry) * 1.2;
            elRX = -0.3 + Math.cos(flurry) * 0.6;
            shLX = -1.4 - Math.sin(flurry) * 0.8;
            elLX = -0.3 - Math.cos(flurry) * 0.5;
          } else if (hitPhase === 1) {        // Hit 2: Right horizontal reverse-grip hook
            shRX = -1.1 + Math.cos(flurry) * 0.9;
            elRX = -0.2 + Math.sin(flurry) * 0.7;
            shLX = -0.9 - Math.cos(flurry) * 0.9;
            elLX = -0.2 - Math.sin(flurry) * 0.7;
          } else if (hitPhase === 2) {        // Hit 3: Spinning mid-step double backhand slash
            shRX = -0.4 + Math.sin(flurry * 2) * 1.4;
            elRX = -0.1 + Math.cos(flurry * 2) * 0.8;
            shLX = -1.5 - Math.sin(flurry * 2) * 1.4;
            elLX = -0.1 - Math.cos(flurry * 2) * 0.8;
            torsoY = flurry * 0.5;
          } else if (hitPhase === 3) {        // Hit 4: Left thrusting stab with torso twist
            shRX = -0.3 + Math.sin(flurry) * 1.6;
            elRX = -0.4 + Math.cos(flurry) * 0.5;
            shLX = -1.6 - Math.sin(flurry) * 0.6;
            elLX = -0.4 - Math.cos(flurry) * 0.5;
            headX = 0.2 * Math.sin(flurry);
          } else {                            // Hit 5: Twin scissor X-slash crossing both blades
            shRX = -0.7 + Math.cos(flurry) * 1.5;
            elRX = -0.2 + Math.sin(flurry) * 0.8;
            shLX = -1.1 - Math.cos(flurry) * 1.5;
            elLX = -0.2 - Math.sin(flurry) * 0.8;
            torsoY = Math.sin(flurry) * 0.6;
          }
          wSpinY = flurry * 3;                // daggers blur in hand
        } else {
          // Recovery: quick acrobatic back-step into low crouch
          const r = 1 - p;
          torsoX = 0.38 * r;
          headX = 0;
          torsoY = 0;
          kneeRX = 1.16 * r;
          kneeLX = 0.76 * r;
          shRX = -0.85 * r;
          shLX = -1.30 * r;
          elRX = -0.35;
          elLX = -0.35;
        }
      }
      // -----------------------------------------------------------------------
      // 3. BAGH NAKH — feral 5-hit leaping predator flurry
      // -----------------------------------------------------------------------
      else if (wpn === 'bagh_nakh') {
        const leap = isA ? Math.sin(p * Math.PI) : 0; // airborne pounce arc
        const hitPhase = isA ? Math.floor(p * 5) % 5 : 0;
        if (isW) {
          pelvisY = legLen * 1.32 - 0.14 * p; // drop hips low into coiled crouch
          kneeRX = 1.16 + 0.25 * p;           // right knee low
          kneeLX = 0.72 + 0.25 * p;
          torsoX = 0.28 * p;
          headX = 0.12 * p;                   // beast-like focus forward
          shRX = -0.8 - p * 0.6;              // clawed hands held wide
          elRX = -0.4 - p * 0.2;
          shLX = -1.35 - p * 0.6;
          elLX = -0.4 - p * 0.2;
        } else if (isA) {
          pelvisY = legLen * 1.32 - 0.10 + leap * 0.6; // launch into low airborne pounce
          torsoX = 0.28 + swing * 0.5;
          headX = -0.15 * swing;
          // 5 feral claw strikes with independent left/right arm animation
          if (hitPhase === 0 || hitPhase === 1) { // Hit 1 & 2: Left-right downward tiger claw rakes
            shRX = -1.0 + swing * 1.4;
            elRX = -0.4 + swing * 0.7;
            shLX = -1.5 - swing * 1.4;
            elLX = -0.4 - swing * 0.7;
          } else if (hitPhase === 2) {          // Hit 3: Mid-air corkscrew spin slash
            shRX = -0.6 + Math.sin(swing * Math.PI * 4) * 1.6;
            elRX = -0.2 + Math.cos(swing * Math.PI * 4) * 0.9;
            shLX = -1.4 - Math.sin(swing * Math.PI * 4) * 1.6;
            elLX = -0.2 - Math.cos(swing * Math.PI * 4) * 0.9;
            torsoY = swing * Math.PI * 2;       // corkscrew spin
          } else {                              // Hit 4 & 5: Double-handed overhead predatory slam
            shRX = -0.4 + swing * 2.0;
            elRX = -0.3 + swing * 0.8;
            shLX = -1.2 + swing * 2.0;
            elLX = -0.3 + swing * 0.8;
            torsoY = Math.sin(swing * Math.PI) * 0.4;
          }
          wSpinY = swing * 4;                   // claw blur
        } else {
          const r = 1 - p;                      // land softly on toes in crouched hunter stance
          pelvisY = legLen * 1.32 - 0.10 * r;
          torsoX = 0.28 * r;
          headX = 0;
          torsoY = 0;
          kneeRX = 1.16 * r;
          kneeLX = 0.72 * r;
          shRX = -0.8 * r;
          shLX = -1.32 * r;
          elRX = -0.4;
          elLX = -0.4;
        }
      }
      // -----------------------------------------------------------------------
      // 4. SUDARSHANA CHAKRAM — orbital finger spin & homing boomerang
      // -----------------------------------------------------------------------
      else if (wpn === 'sudarshana_chakram') {
        if (isW) {
          torsoX = -0.22 * p;                 // pull right arm back across chest
          headX = -0.1 * p;                   // head tracks the disc
          shRX = -1.15 - p * 1.0;             // right arm winds back across chest
          elRX = -0.65 - p * 0.4;
          shLX = -1.32;
          elLX = -1.6;
          wSpinY = p * 14;                    // chakram revs to hyper-speed
          wScale = 1 + p * 0.35;              // expands 1.3x
        } else if (isA) {
          torsoX = 0.38 * p;                  // whip arm forward to hurl
          headX = 0.15 * p;
          shRX = -1.8 + p * 1.8;              // hurl throw release
          elRX = -0.65;
          shLX = -1.32;
          elLX = -1.6;
          wSpinY = p * 20 + 4;                // hyper-speed spin in flight
          wScale = 1.3 - p * 0.3;             // disc leaves hand, contracts in flight
        } else {
          const r = 1 - p;                    // catch back at raised index fingertip
          torsoX = 0.38 * r;
          headX = 0.15 * r;
          shRX = -1.15 * r;
          elRX = -0.65;
          shLX = -1.32 * r;
          elLX = -1.6 * r;
          wSpinY = 8 * r;
          wScale = 1 + 0.3 * r;
        }
      }
      // -----------------------------------------------------------------------
      // 5. COLOSSAL GADA — shoulder-rested seismic earth-shatter
      // -----------------------------------------------------------------------
      else if (wpn === 'colossal_gada') {
        if (isW) {
          torsoX = -0.22 * p;
          headX = 0.1 * p;                    // proud chin up
          kneeRX = 1.02 + 0.15 * p;           // slight hop coil
          kneeLX = 0.68 + 0.15 * p;
          shRX = -2.2 - p * 0.6;              // both hands grip shaft, raise mace overhead
          elRX = -1.7 - p * 0.2;
          shLX = -1.2 - p * 0.3;              // left fist at hip then rises
          elLX = -1.55 - p * 0.1;
          wRotZ = p * 2.2;                    // lift mace head high overhead
          wBopY = p * 0.45;                   // hop slightly off ground
        } else if (isA) {
          torsoX = 0.48 * p;                  // slam straight down onto floor
          headX = -0.15 * p;
          shRX = -2.45 + p * 2.2;
          elRX = -1.7;
          shLX = -1.1;
          elLX = -1.55;
          wRotZ = 2.2 - p * 3.9;              // mace head crashes down cleanly
          wBopY = Math.max(-0.18, 0.45 - p * 0.62); // ground-shake slam without burying head in floor
          kneeRX = 1.17 + p * 0.2;
          kneeLX = 0.83 + p * 0.2;
        } else {
          const r = 1 - p;                    // lever mace back to shoulder, chest-out pose
          torsoX = 0.32 * r;
          headX = 0.1 * r;
          shRX = -2.2 * r;
          elRX = -1.7;
          shLX = -1.2 * r;
          elLX = -1.55;
          wRotZ = r * 2.2;
        }
      }
      // -----------------------------------------------------------------------
      // 6. ROCKET HAMMER — thruster-propelled skyward launcher
      // -----------------------------------------------------------------------
      else if (wpn === 'rocket_hammer') {
        if (isW) {
          torsoX = -0.28 * p;                 // thrusters pull upper body backward
          headX = 0.12 * p;
          kneeRX = 1.02 + 0.12 * p;
          kneeLX = 0.68 + 0.12 * p;
          shRX = -2.2 - p * 0.5;
          elRX = -1.7 - p * 0.1;
          shLX = -1.2 - p * 0.3;
          elLX = -1.55 - p * 0.1;
          wRotZ = p * 1.6;                    // hammer tilts back as thrusters ignite
        } else if (isA) {
          torsoX = 0.52 * p;                  // rocket thrust forward
          headX = -0.1 * p;
          torsoY = p * Math.PI * 1.5;         // airborne front-flip somersault smash
          shRX = -2.4 + p * 2.6;
          elRX = -1.7;
          shLX = -1.1;
          elLX = -1.55;
          wRotZ = 1.6 - p * 3.8;              // hammer comes down in arc
          wBopY = p * 0.7;                    // rocket propels forward/up
          kneeRX = 0.6 + p * 0.5;             // legs tuck during flip
          kneeLX = 0.2 + p * 0.5;
        } else {
          const r = 1 - p;
          torsoX = 0.38 * r;
          headX = 0;
          torsoY = 0;
          shRX = -2.2 * r;
          elRX = -1.7;
          shLX = -1.2 * r;
          elLX = -1.55;
          wRotZ = r * 1.6;
        }
      }
      // -----------------------------------------------------------------------
      // 7. VAJRA TRISHUL — long-range chain-lightning spear lunge
      // -----------------------------------------------------------------------
      else if (wpn === 'vajra_trishul') {
        if (isW) {
          torsoX = -0.18 * p;
          headX = 0.08 * p;                   // focus down the spear line
          hipRX = -0.78 + p * 0.35;           // coil right hip like a spring
          kneeRX = 1.05 + p * 0.25;
          kneeLX = 0.72 + p * 0.15;
          shRX = -0.92 - p * 0.7;             // draw trishul backward
          elRX = -1.12 - p * 0.2;
          shLX = -1.32 - p * 0.15;            // left hand guides middle of shaft forward
          elLX = -1.55 - p * 0.1;
        } else if (isA) {
          torsoX = 0.5 * p;                   // deep sliding lunge
          headX = -0.08 * p;
          hipRX = -0.48;
          kneeRX = 1.3;
          shRX = -1.3 + p * 2.4;              // thrust forward at maximum reach
          elRX = -1.12 + p * 1.0;
          shLX = -1.25;
          elLX = -1.45;
        } else {
          const r = 1 - p;
          torsoX = 0.42 * r;
          headX = 0.08 * r;
          hipRX = -0.78 * r;
          kneeRX = 1.05 * r;
          kneeLX = 0.72 * r;
          shRX = -0.92 * r;
          elRX = -1.12;
          shLX = -1.32 * r;
          elLX = -1.55;
        }
      }
      // -----------------------------------------------------------------------
      // 8. URUMI WHIP-SWORD — 360° Kalaripayattu blade tornado
      // -----------------------------------------------------------------------
      else if (wpn === 'urumi_whip') {
        const spin = p * Math.PI * 4;         // 360° dervish rotation
        if (isW) {
          torsoX = 0.15 * p;                  // sharp wrist snap whips blade backward
          headX = -0.1 * p;
          hipRX = -0.68 - p * 0.1;
          kneeRX = 1.02 + p * 0.1;
          kneeLX = 0.68 + p * 0.1;
          shRX = -1.55 - p * 0.4;
          elRX = -0.12 - p * 0.2;
          shLX = -1.1 - p * 0.2;
          elLX = -0.25 - p * 0.2;
          wSpinY = p * 8;                     // blade begins to whirl
        } else if (isA) {
          torsoX = 0.25;                      // pivot into dervish spin
          headX = Math.sin(spin) * 0.1;       // head whips with rotation
          torsoY = spin;                      // full 360° body rotation
          shRX = -1.55;
          elRX = -0.12;
          shLX = -1.1;
          elLX = -0.25;
          wSpinY = spin * 2;                  // 2-3 concentric whip-blade rings swirl
          kneeRX = 0.85;
          kneeLX = 0.55;                      // light on feet during spin
        } else {
          const r = 1 - p;
          torsoX = 0.15 * r;
          headX = 0;
          torsoY = 0;
          shRX = -1.55 * r;
          elRX = -0.12;
          shLX = -1.1 * r;
          elLX = -0.25;
          wSpinY = spin * r;
        }
      }
      // -----------------------------------------------------------------------
      // 9. GRAPPLING CHAIN — live tethered hook & yank
      // -----------------------------------------------------------------------
      else if (wpn === 'grappling_chain') {
        const yank = p >= 0.55;
        if (isW) {
          torsoX = 0.38;                      // spin hook in tight vertical loop beside arm
          headX = 0.05 * p;
          hipRX = -0.7 + p * 0.05;
          kneeRX = 0.95;
          kneeLX = 0.72;
          shRX = -1.58 + p * 0.4;
          elRX = -0.12;
          shLX = -1.15;
          elLX = -1.55;
          wSpinY = p * 10;                    // hook spins tight loop
        } else if (isA) {
          torsoX = yank ? -0.32 : 0.38;       // lean back 30° planting both heels
          headX = yank ? 0.2 : 0.05;
          hipRX = yank ? -0.35 : -0.7;        // heels planted, braced
          kneeRX = yank ? 1.4 : 0.95;
          kneeLX = yank ? 1.0 : 0.72;
          shRX = yank ? -0.45 : -1.58;
          elRX = yank ? -1.85 : -0.12;        // arms brace against the yank
          shLX = yank ? -0.95 : -1.15;
          elLX = yank ? -1.5 : -1.55;
          wBopY = yank ? -0.18 : 0;
        } else {
          const r = 1 - p;
          torsoX = 0.38 * r;
          headX = 0.05 * r;
          hipRX = -0.7 * r;
          kneeRX = 0.95 * r;
          kneeLX = 0.72 * r;
          shRX = -1.58 * r;
          elRX = -0.12;
          shLX = -1.15 * r;
          elLX = -1.55;
        }
      }
      // -----------------------------------------------------------------------
      // 10. CYBER RAILGUN — precision charge & recoil laser beam
      // -----------------------------------------------------------------------
      else if (wpn === 'cyber_railgun') {
        const recoil = p >= 0.32 && p <= 0.7 ? Math.sin(((p - 0.32) / 0.38) * Math.PI) * 0.34 : 0;
        torsoY = 0.42;
        if (isW) {
          torsoX = -0.1 * p;                  // knees lock into wide braced stance
          headX = 0.05 * p;                   // eye down the targeting laser
          kneeRX = 1.02 + 0.15 * p;           // braced wide stance
          kneeLX = 0.68 + 0.15 * p;
          shRX = -1.48 - p * 0.1;
          elRX = -0.28 - p * 0.1;
          shLX = -1.2 - p * 0.1;
          elLX = -0.72 - p * 0.1;
        } else if (isA) {
          torsoX = -recoil * 0.6;             // sliding boot-skid recoil pushes warrior back
          headX = recoil * 0.3;
          shRX = -1.48 - recoil;
          elRX = -0.28 - recoil * 0.5;
          shLX = -1.2 - recoil * 0.8;
          elLX = -0.72 - recoil * 0.5;
          // glowing heat vents open on the gun during fire
        } else {
          const r = 1 - p;
          torsoX = -0.1 * r;
          headX = 0.05 * r;
          kneeRX = (1.02 + 0.15) * r;
          kneeLX = (0.68 + 0.15) * r;
          shRX = -1.48 * r;
          elRX = -0.28 * r;
          shLX = -1.2 * r;
          elLX = -0.72 * r;
        }
      }
      // -----------------------------------------------------------------------
      // 11. GANDIVA ENERGY BOW — celestial archer draw & triple volley
      // -----------------------------------------------------------------------
      else if (wpn === 'gandiva_bow') {
        const draw = p < 0.42 ? p / 0.42 : 1 - (p - 0.42) / 0.58;
        torsoY = 0.54;
        headX = -0.08 * draw;                 // sight along the arrow
        if (isW) {
          shLX = -1.45;                       // left arm extended holding bow vertically
          elLX = -0.28;
          shRX = -1.12 - draw * 0.4;          // right hand draws bowstring to cheek
          elRX = -1.65 - draw * 0.45;
          torsoX = 0.25 * draw;
        } else if (isA) {
          shLX = -1.45 + draw * 0.2;          // release string with crisp snap
          elLX = -0.28 + draw * 0.2;
          shRX = -1.52 + draw * 0.6;          // right hand snaps back after release
          elRX = -2.1 + draw * 0.8;
          torsoX = 0.25 - draw * 0.2;
        } else {
          const r = 1 - p;
          shLX = -1.45 * r;
          elLX = -0.28 * r;
          shRX = -1.12 * r;
          elRX = -1.65 * r;
          torsoX = 0.25 * r;
        }
      }
      // -----------------------------------------------------------------------
      // 12. TOWER SHIELD — hex-barrier guard & wall-slam bash
      // -----------------------------------------------------------------------
      else if (wpn === 'tower_shield') {
        if (isW) {
          torsoX = 0.48;                      // tuck chin and shoulder tightly behind shield
          headX = 0.1 * p;                    // eyes peeking over shield rim
          torsoY = 0.16;
          hipRX = -0.75;
          kneeRX = 1.05;                      // plant back foot
          kneeLX = 0.8;
          shRX = -1.6;
          shRZ = -0.2;
          elRX = -1.0;
          shLX = -1.05;                       // left arm braces the shield
          elLX = -1.5;
        } else if (isA) {
          torsoX = 0.48 + p * 0.35;           // charge forward heavy shield-ram bash
          headX = 0.1;
          torsoY = 0.16 + p * 0.25;
          hipRX = -0.75;
          kneeRX = 1.05 - p * 0.2;
          kneeLX = 0.8 - p * 0.1;
          shRX = -1.6 + p * 0.6;
          elRX = -1.0 + p * 0.5;
          shLX = -1.05;
          elLX = -1.5 + p * 0.2;
        } else {
          const r = 1 - p;                    // return to fortress guard stance
          torsoX = 0.48 * r;
          headX = 0.1 * r;
          torsoY = 0.16 * r;
          hipRX = -0.75 * r;
          kneeRX = 1.05 * r;
          kneeLX = 0.8 * r;
          shRX = -1.6 * r;
          shRZ = -0.2 * r;
          elRX = -1.0 * r;
          shLX = -1.05 * r;
          elLX = -1.5 * r;
        }
      }
      // -----------------------------------------------------------------------
      // Shared weighty body mechanics — hip drive, root lunge & variant shaping.
      // Hips lead the swing (pelvis yaw), torso whips after, weight drives the
      // root forward on the strike and settles on the recovery.
      // -----------------------------------------------------------------------
      {
        const heavyW = isHeavyWpn || wpn === 'tower_shield' || wpn === 'grappling_chain';
        const lightW = isDualWpn || wpn === 'urumi_whip';
        const yawAmp = heavyW ? 0.5 : lightW ? 0.26 : 0.38;
        const lungeAmp = heavyW ? 0.26 : lightW ? 0.4 : 0.32;
        const easeIn = p * p;
        const easeFinish = 1 - (1 - p) * (1 - p);

        if (isW) {
          pelvisYaw -= yawAmp * easeIn;          // coil hips away from the strike
          rootLungeX -= lungeAmp * 0.35 * easeIn; // sink weight onto the back foot
          pelvisY -= 0.06 * easeIn;               // load the legs
        } else if (isA) {
          pelvisYaw += yawAmp * (2 * easeFinish - 1); // explode hips through the swing
          rootLungeX += lungeAmp * easeFinish;        // drive the root forward into the hit
          pelvisY -= 0.05 * swing;                    // drop into the strike
        } else {
          const settle = 1 - easeFinish;
          pelvisYaw += yawAmp * settle;               // unwind back to neutral
          rootLungeX += lungeAmp * 0.5 * settle;      // recover stance
        }

        // Attack-variant shaping on top of the base swing
        if (attackVariant === 'low_sweep') {
          pelvisY -= 0.16 * swing;                    // drop low through the sweep
          pelvisYaw *= 1.15;
        } else if (attackVariant === 'up_antier') {
          pelvisY += 0.14 * swing;                    // rise with the rising slash
        } else if (attackVariant === 'forward_lunge') {
          rootLungeX += (isA ? 0.16 * easeFinish : 0); // extra forward drive
        } else if (attackVariant === 'heavy_breaker') {
          pelvisYaw *= 1.3;                           // widest hip rotation
          pelvisY -= 0.08 * swing;
        } else if (attackVariant === 'neutral_3') {
          pelvisYaw *= 1.12;                          // finishing combo hit drives harder
        }

        // Variant limb shaping — makes combo swings / sweeps / lunges read differently.
        const vs = swing; // 0..1..0 within the phase
        if (attackVariant === 'neutral_2') {
          shRX -= 0.34 * vs; shRZ -= 0.2 * vs; torsoX -= 0.12 * vs;  // higher diagonal arc
        } else if (attackVariant === 'neutral_3') {
          shRX += 0.22 * vs; torsoX += 0.16 * vs; torsoY += 0.2 * vs; // heavier finisher
        } else if (attackVariant === 'low_sweep') {
          shRX += 0.42 * vs; shRZ += 0.24 * vs; elRX += 0.2 * vs;      // low wide sweep
        } else if (attackVariant === 'up_antier') {
          shRX -= 0.5 * vs; shRZ -= 0.26 * vs;                         // rising anti-air slash
        } else if (attackVariant === 'forward_lunge') {
          elRX += 0.4 * vs; shRX -= 0.15 * vs;                         // extended thrust reach
        } else if (attackVariant === 'heavy_breaker') {
          shRX += 0.3 * vs; elRX += 0.2 * vs;                          // committed heavy
        }
      }
      // -----------------------------------------------------------------------
      // Shared weapon-mesh transform (applied after the switch).
      // Base = WEAPON_GRIPS seat; w* values are additive deltas on top.
      // -----------------------------------------------------------------------
      if (this.weaponMainMesh) {
        const seat = WEAPON_GRIPS[wpn].seat;
        this.weaponMainMesh.rotation.set(
          seat.rot[0] + wRotX,
          seat.rot[1] + wSpinY,
          seat.rot[2] + wRotZ
        );
        this.weaponMainMesh.position.set(seat.pos[0], seat.pos[1] + wBopY, seat.pos[2]);
        this.weaponMainMesh.scale.setScalar(this.weaponScale * (seat.scale ?? 1) * wScale);
      }
      // Dual-wield: animate left-hand weapon mesh independently (opposed/mirrored to right)
      if (this.weaponOffMesh && WEAPON_GRIPS[wpn].offhandSeat) {
        const os = WEAPON_GRIPS[wpn].offhandSeat!;
        this.weaponOffMesh.rotation.set(
          os.rot[0] + wRotX * 0.5,
          os.rot[1] - wSpinY * 0.75,
          os.rot[2] - wRotZ * 0.75
        );
        this.weaponOffMesh.position.set(os.pos[0], os.pos[1] + wBopY * 0.6, os.pos[2]);
        this.weaponOffMesh.scale.setScalar(this.weaponScale * (os.scale ?? 1) * wScale);
      }
    } else if (anim === 'special') {
      torsoY = Math.sin(animTime * 12) * 0.4;
      shRX = -1.9 + Math.sin(animTime * 14) * 0.3;
      shLX = -1.7;
    } else if (anim === 'block') {
      torsoX = -0.05;
      shRX = -1.35;
      elRX = -1.45;
      shLX = -1.15;
      elLX = -1.45;
    } else if (anim === 'hit') {
      torsoX = -0.42;
      headX = -0.25;
      shRX = 0.35;
      shLX = 0.5;
    } else if (anim === 'victory') {
      shRX = -2.6;
      elRX = -0.25;
      shLX = -0.45;
    } else if (anim === 'defeat') {
      pelvisY = legLen * 0.72;
      torsoX = -0.95;
      hipRX = -1.2;
      kneeRX = 1.65;
      hipLX = -0.4;
      kneeLX = 1.5;
    }

    // Prevent boot soles/toes from ever sinking through the floor or floating off it when grounded.
    const minBootY = this.computeLowestBootY(legLen, hipRX, hipRZ, kneeRX, hipLX, hipLZ, kneeLX);
    const isJumpingOrFalling = anim === 'jump' || anim === 'fall' || !grounded;
    if (isJumpingOrFalling) {
      // Mid-air poses still clamp against the world floor plane (y = 0)
      pelvisY = Math.max(pelvisY, -y - minBootY + floatOffset);
    } else {
      // Grounded stances & attacks keep the lowest boot sole flush ON y (plus any intentional hover/leap)
      const exactRestY = floatOffset - minBootY;
      pelvisY =
        anim === 'idle' || anim === 'walk' || anim === 'run' || anim === 'crouch' || anim === 'block' || anim === 'victory' || anim === 'hit' || anim === 'defeat' || anim === 'dash'
          ? Math.max(exactRestY, pelvisY < exactRestY ? exactRestY : Math.min(pelvisY, exactRestY + 0.08))
          : Math.max(pelvisY, exactRestY);
    }

    this.pelvis.position.y = pelvisY;
    this.pelvis.rotation.y = pelvisYaw;
    this.pelvis.position.x = rootLungeX * 0.35;  // partial root drive (hips follow torso)
    this.torsoPivot.rotation.set(torsoX, torsoY, 0);
    this.headPivot.rotation.set(headX, -torsoY * 0.72, 0);

    this.hipR.rotation.x = hipRX;
    this.hipR.rotation.z = hipRZ;
    this.kneeR.rotation.x = kneeRX;
    this.hipL.rotation.x = hipLX;
    this.hipL.rotation.z = hipLZ;
    this.kneeL.rotation.x = kneeLX;

    this.shoulderR.rotation.x = shRX;
    this.shoulderR.rotation.z = shRZ;
    this.elbowR.rotation.x = elRX;
    this.shoulderL.rotation.x = shLX;
    this.shoulderL.rotation.z = shLZ;
    this.elbowL.rotation.x = elLX;

    if (wpn === 'sudarshana_chakram') {
      // Idle / run: floats on the raised index finger, spins rapidly like a coin (horizontal Y-spin)
      // Wind-up: revs to hyper-speed, expands slightly
      const isWindup = attackPhase === 'windup';
      const spinSpeed = isWindup ? 44 : anim === 'idle' || anim === 'run' ? 16 : 6;
      const cs = WEAPON_GRIPS[wpn].seat;
      this.weaponMainMesh.rotation.set(cs.rot[0], animTime * spinSpeed, cs.rot[2]);
      this.weaponMainMesh.position.set(cs.pos[0], cs.pos[1], cs.pos[2]);
      // Finger float bob
      if (this.chakramFinger) {
        const bob = Math.sin(animTime * (isWindup ? 7 : 4)) * (isWindup ? 0.1 : 0.05);
        this.chakramFinger.position.y = 0.52 + bob;
      }
      // Wind-up: expand + pulse
      if (isWindup) {
        const wind = Math.min(1, attackProgress / 0.4);
        this.weaponMainMesh.scale.setScalar(this.weaponScale * (1 + wind * 0.4));
      } else {
        this.weaponMainMesh.scale.setScalar(this.weaponScale);
      }
    } else if (anim !== 'attack') {
      // Reset to the WEAPON_GRIPS seat + neutral scale when not attacking
      // (during attacks, the shared block already applied seat + w* deltas)
      const seat = WEAPON_GRIPS[wpn].seat;
      this.weaponMainMesh.rotation.set(seat.rot[0], seat.rot[1], seat.rot[2]);
      this.weaponMainMesh.position.set(seat.pos[0], seat.pos[1], seat.pos[2]);
      this.weaponMainMesh.scale.setScalar(this.weaponScale * (seat.scale ?? 1));
      if (this.weaponOffMesh && WEAPON_GRIPS[wpn].offhandSeat) {
        const os = WEAPON_GRIPS[wpn].offhandSeat!;
        this.weaponOffMesh.rotation.set(os.rot[0], os.rot[1], os.rot[2]);
        this.weaponOffMesh.position.set(os.pos[0], os.pos[1], os.pos[2]);
        this.weaponOffMesh.scale.setScalar(this.weaponScale * (os.scale ?? 1));
      }
    }

    // Multi-segment physics-driven cloth cape / scarf flutter
    this.updateSharedPostPoseFx(pose, torsoX, pelvisY);

    // Mirror the posed joint Groups onto the skinned body's bones (after ALL joint
    // transforms for this frame are final).
    this.syncSkinnedBones();
  }

  /** Evaluates Quaternius glTF clip, clamps boot soles flush to floor, and syncs procedural armor onto bones. */
  private updateGltfPose(pose: FighterPose3D, floatOffset: number): void {
    const gltfRoot = this.gltfRoot!;
    const mixer = this.gltfMixer!;
    const {
      anim,
      animTime,
      attackProgress = 0,
      attackPhase = 'none',
      grounded = true,
      y,
    } = pose;
    const wpn = this.build.weapon;

    let clipName = 'Idle_Sword';
    let loopMode = true;
    let speed = 1;
    if (anim === 'idle') {
      clipName =
        wpn === 'cyber_railgun' || wpn === 'gandiva_bow'
          ? 'Idle_Gun_Pointing'
          : this.build.role === 'arcane_weaver'
          ? 'Idle'
          : 'Idle_Sword';
    } else if (anim === 'walk') {
      clipName = 'Walk';
      speed = 1.15;
    } else if (anim === 'run' || anim === 'dash') {
      clipName = 'Run';
      speed = anim === 'dash' ? 1.5 : 1.05;
    } else if (anim === 'attack') {
      clipName =
        wpn === 'cyber_railgun'
          ? 'Gun_Shoot'
          : wpn === 'bagh_nakh'
          ? 'Punch_Right'
          : 'Sword_Slash';
      loopMode = false;
    } else if (anim === 'kick') {
      clipName = 'Kick_Right';
      loopMode = false;
    } else if (anim === 'special') {
      clipName = this.build.role === 'arcane_weaver' ? 'Wave' : 'Sword_Slash';
    } else if (anim === 'block') {
      clipName = 'Idle_Sword';
    } else if (anim === 'hit') {
      clipName = 'HitRecieve';
      loopMode = false;
    } else if (anim === 'victory') {
      clipName = 'Wave';
    } else if (anim === 'defeat') {
      clipName = 'Death';
      loopMode = false;
    } else if (anim === 'jump' || anim === 'fall' || anim === 'crouch') {
      clipName = 'Idle_Neutral';
    }

    const action = this.gltfActions.get(clipName) ?? this.gltfActions.get('Idle_Sword') ?? this.gltfActions.values().next().value;
    if (action) {
      if (this.gltfActiveAction !== action) {
        if (this.gltfActiveAction) this.gltfActiveAction.stop();
        action.reset();
        action.setEffectiveWeight(1);
        action.play();
        this.gltfActiveAction = action;
      }
      const dur = Math.max(0.05, action.getClip().duration);
      const t = loopMode
        ? (animTime * speed) % dur
        : anim === 'defeat'
        ? dur * 0.92
        : Math.min(dur * 0.99, attackProgress * dur);
      action.time = t;
      mixer.update(0);
    }

    // Clamp boot soles strictly to surface y = 0 (no sinking or hover gaps)
    gltfRoot.position.set(0, 0, 0);
    this.group.updateMatrixWorld(true);
    _mGroupInv.copy(this.group.matrixWorld).invert();

    const getBone = (name: string): THREE.Bone | undefined =>
      this.gltfBones.get(name) ?? this.gltfBones.get(name.replace(/\./g, ''));

    const boneLocalPos = (name: string, out: THREE.Vector3): THREE.Vector3 => {
      const b = getBone(name);
      if (b) b.getWorldPosition(out);
      else out.set(0, 0, 0);
      return out.applyMatrix4(_mGroupInv);
    };

    const footL = boneLocalPos('Foot.L', _vA);
    const footR = boneLocalPos('Foot.R', _vB);
    const soleDrop = 0.0244 * this.gltfScale;
    const minFootLocalY = Math.min(footL.y, footR.y) - soleDrop;
    const isJumpingOrFalling = anim === 'jump' || anim === 'fall' || !grounded;
    if (isJumpingOrFalling) {
      gltfRoot.position.y = Math.max(0, -y - minFootLocalY + floatOffset);
    } else {
      gltfRoot.position.y = floatOffset - minFootLocalY;
    }
    this.group.updateMatrixWorld(true);
    _mGroupInv.copy(this.group.matrixWorld).invert();

    // Per-weapon arm/hand override (docs/WEAPON_GRIPS.md §2.4). Runs between the
    // clip evaluation and ALL bone-position reads below so mounts, armor and the
    // weapon seat see the overridden skeleton. May refresh world matrices once.
    this.applyGltfWeaponOverride(pose, getBone);

    // Sync armor & weapon pivots onto Quaternius bone world transforms
    const pHips = boneLocalPos('Hips', new THREE.Vector3());
    const pAbd = boneLocalPos('Abdomen', new THREE.Vector3());
    const pNeck = boneLocalPos('Neck', new THREE.Vector3());
    const pHead = boneLocalPos('Head', new THREE.Vector3());
    const pShL = boneLocalPos('Shoulder.L', new THREE.Vector3());
    const pShR = boneLocalPos('Shoulder.R', new THREE.Vector3());
    const pUpArmR = boneLocalPos('UpperArm.R', new THREE.Vector3());
    const pLoArmR = boneLocalPos('LowerArm.R', new THREE.Vector3());
    const pWristR = boneLocalPos('Wrist.R', new THREE.Vector3());
    const pMid1R = boneLocalPos('Middle1.R', new THREE.Vector3());
    const pMid2R = boneLocalPos('Middle2.R', new THREE.Vector3());
    const pHandR = pMid1R.clone().lerp(pMid2R, 0.35);
    const pUpArmL = boneLocalPos('UpperArm.L', new THREE.Vector3());
    const pLoArmL = boneLocalPos('LowerArm.L', new THREE.Vector3());
    const pWristL = boneLocalPos('Wrist.L', new THREE.Vector3());
    const pMid1L = boneLocalPos('Middle1.L', new THREE.Vector3());
    const pMid2L = boneLocalPos('Middle2.L', new THREE.Vector3());
    const pHandL = pMid1L.clone().lerp(pMid2L, 0.35);
    const pHipR = boneLocalPos('UpperLeg.R', new THREE.Vector3());
    const pKneeR = boneLocalPos('LowerLeg.R', new THREE.Vector3());
    const pFootR = boneLocalPos('Foot.R', new THREE.Vector3());
    const pHipL = boneLocalPos('UpperLeg.L', new THREE.Vector3());
    const pKneeL = boneLocalPos('LowerLeg.L', new THREE.Vector3());
    const pFootL = boneLocalPos('Foot.L', new THREE.Vector3());

    const torsoXVec = _vC.subVectors(pShL, pShR).normalize();
    const torsoUp = new THREE.Vector3().subVectors(pNeck, pAbd).normalize();
    const torsoFwd = new THREE.Vector3().crossVectors(torsoXVec, torsoUp);
    if (torsoFwd.lengthSq() < 1e-5) torsoFwd.set(0, 0, 1);
    torsoFwd.normalize();

    const placeBasis = (
      joint: THREE.Group,
      originLocal: THREE.Vector3,
      upAxisLocal: THREE.Vector3,
      fwdHintLocal: THREE.Vector3
    ) => {
      _yAxis.copy(upAxisLocal).normalize();
      _zAxis.copy(fwdHintLocal);
      _xAxis.crossVectors(_yAxis, _zAxis);
      if (_xAxis.lengthSq() < 1e-5) _xAxis.set(1, 0, 0);
      _xAxis.normalize();
      _zAxis.crossVectors(_xAxis, _yAxis).normalize();
      _mTarget.makeBasis(_xAxis, _yAxis, _zAxis);
      _mTarget.setPosition(originLocal);

      _mWorldTarget.multiplyMatrices(this.group.matrixWorld, _mTarget);
      if (joint.parent) {
        _mParentInv.copy(joint.parent.matrixWorld).invert();
        _mLocal.multiplyMatrices(_mParentInv, _mWorldTarget);
      } else {
        _mLocal.copy(_mTarget);
      }
      _mLocal.decompose(joint.position, joint.quaternion, _sTemp);
      joint.updateMatrixWorld(false);
    };

    // Limb basis helper where -Y points from startBone -> endBone
    const downDir = new THREE.Vector3();
    const placeDownLimb = (
      joint: THREE.Group,
      pStart: THREE.Vector3,
      pEnd: THREE.Vector3,
      fwdHint: THREE.Vector3
    ) => {
      downDir.subVectors(pStart, pEnd); // +Y = pStart - pEnd so -Y = pEnd - pStart
      placeBasis(joint, pStart, downDir, fwdHint);
    };

    placeBasis(this.pelvis, pHips, torsoUp, torsoFwd);
    placeBasis(this.torsoPivot, pAbd, torsoUp, torsoFwd);

    // Sync Head directly with Head bone world matrix so visors/crowns/horns follow nods & turns
    const headBone = this.gltfBones.get('Head');
    if (headBone && this.torsoPivot) {
      const hOrigin = pHead.clone().addScaledVector(torsoUp, -0.02 * this.gltfScale);
      const qHeadWorld = headBone.getWorldQuaternion(new THREE.Quaternion());
      const headUp = new THREE.Vector3(0, 1, 0).applyQuaternion(qHeadWorld).transformDirection(_mGroupInv).normalize();
      const headFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(qHeadWorld).transformDirection(_mGroupInv).normalize();
      placeBasis(this.headPivot, hOrigin, headUp, headFwd);
      this.headPivot.scale.setScalar(0.74 * this.gltfScale);
    }

    // Anchor shoulder pauldrons slightly upright blended between torsoUp and upperArm so they
    // drape smoothly over the deltoids instead of pitching sharply behind the neck on arm bends.
    const armUpBlendR = _vA.subVectors(pUpArmR, pLoArmR).normalize().lerp(torsoUp, 0.45).normalize();
    const armUpBlendL = _vB.subVectors(pUpArmL, pLoArmL).normalize().lerp(torsoUp, 0.45).normalize();
    placeBasis(this.shoulderR, pUpArmR, armUpBlendR, torsoFwd);
    placeDownLimb(this.elbowR, pLoArmR, pWristR, torsoFwd);
    placeDownLimb(this.weaponMountR, pHandR, pHandR.clone().addScaledVector(downDir.subVectors(pLoArmR, pWristR), -1), torsoFwd);

    placeBasis(this.shoulderL, pUpArmL, armUpBlendL, torsoFwd);
    placeDownLimb(this.elbowL, pLoArmL, pWristL, torsoFwd);
    placeDownLimb(this.weaponMountL, pHandL, pHandL.clone().addScaledVector(downDir.subVectors(pLoArmL, pWristL), -1), torsoFwd);

    placeDownLimb(this.hipR, pHipR, pKneeR, torsoFwd);
    placeDownLimb(this.kneeR, pKneeR, pFootR, torsoFwd);
    placeDownLimb(this.hipL, pHipL, pKneeL, torsoFwd);
    placeDownLimb(this.kneeL, pKneeL, pFootL, torsoFwd);

    // Match ALL armor layer dimensions cleanly to the un-distorted Quaternius skeleton
    const torsoLen = Math.max(0.25, pAbd.distanceTo(pNeck));
    const upperArmLenR = Math.max(0.12, pUpArmR.distanceTo(pLoArmR));
    const foreArmLenR = Math.max(0.12, pLoArmR.distanceTo(pWristR));
    const upperArmLenL = Math.max(0.12, pUpArmL.distanceTo(pLoArmL));
    const foreArmLenL = Math.max(0.12, pLoArmL.distanceTo(pWristL));
    const thighLen = Math.max(0.2, pHipR.distanceTo(pKneeR));
    const shinLen = Math.max(0.2, pKneeR.distanceTo(pFootR));

    const gS = this.gltfScale;
    const bulkGain = 1 + this.gltfMuscleFactor * 0.22;
    const torsoS = torsoLen / this.torsoH;
    const chestW = Math.max(
      0.56,
      Math.min(1.06, ((0.2 * gS) / (0.31 * this.roleSilhouetteScale.shoulderW)) * bulkGain)
    );
    const hipW = Math.max(
      0.58,
      Math.min(1.08, ((0.17 * gS) / (0.24 * this.roleSilhouetteScale.torsoW)) * bulkGain)
    );
    const chestD = Math.max(0.54, Math.min(1.02, ((0.135 * gS) / 0.21) * bulkGain));
    const armW = Math.max(0.46, Math.min(0.95, ((0.58 * gS) / this.roleSilhouetteScale.armT) * bulkGain));
    const legW = Math.max(0.48, Math.min(0.96, ((0.58 * gS) / this.roleSilhouetteScale.legT) * bulkGain));
    if (this.pelvisArmorGroup) this.pelvisArmorGroup.scale.set(hipW, torsoS, chestD);
    if (this.torsoArmorGroup) this.torsoArmorGroup.scale.set(chestW, torsoS * 1.04, chestD);
    if (this.shoulderCapGroupR) {
      this.shoulderCapGroupR.scale.set(
        Math.max(0.56, Math.min(1.08, (upperArmLenR / 0.48) * 1.65 * bulkGain)),
        Math.max(0.54, Math.min(1.02, (upperArmLenR / 0.48) * 1.58 * bulkGain)),
        Math.max(0.56, Math.min(1.06, (upperArmLenR / 0.48) * 1.62 * bulkGain))
      );
    }
    if (this.shoulderCapGroupL) {
      this.shoulderCapGroupL.scale.setScalar(
        Math.max(0.5, Math.min(0.96, (upperArmLenL / 0.48) * 1.5 * bulkGain))
      );
    }
    if (this.elbowArmorGroupR) this.elbowArmorGroupR.scale.set(armW, foreArmLenR / 0.46, armW * 1.02);
    if (this.elbowArmorGroupL) this.elbowArmorGroupL.scale.set(armW, foreArmLenL / 0.46, armW * 1.02);
    if (this.hipArmorGroupR) this.hipArmorGroupR.scale.set(legW, thighLen / this.legLen, legW);
    if (this.hipArmorGroupL) this.hipArmorGroupL.scale.set(legW, thighLen / this.legLen, legW);
    if (this.kneeArmorGroupR) this.kneeArmorGroupR.scale.set(legW, (shinLen / this.legLen) * 0.94, legW);
    if (this.kneeArmorGroupL) this.kneeArmorGroupL.scale.set(legW, (shinLen / this.legLen) * 0.94, legW);
    this.capeGroup.position.set(0, torsoLen * 0.92, -0.105 * gS);
    this.slashArc.position.set(0.1, torsoLen * 0.65, 0.3);

    // Exact in-hand grip placement from the WEAPON_GRIPS seat table
    // (docs/WEAPON_GRIPS.md §4). Chakram keeps its fingertip spin/bob animation.
    const gripSeat = WEAPON_GRIPS[wpn];
    // Carry-axis enforcement: the spec'd weapon angle (0=fwd, 90=up…) was
    // never wired to the mesh — orientation used to emerge from the forearm
    // direction alone. While ikBlend is active, blend the seat toward a frame
    // whose `aim` vector hits that angle, pivoting about the seat's design
    // point so the palm stays on the grip; fades out through attack phases.
    const res = this.lastResolved;
    const wgt = res ? Math.max(0, Math.min(1, res.ikBlend)) : 0;
    let rw: THREE.Quaternion | null = null;
    if (res && res.axis != null && wgt > 0.001) {
      const aRad = THREE.MathUtils.degToRad(res.axis);
      const aimW = new THREE.Vector3()
        .copy(torsoFwd)
        .multiplyScalar(Math.cos(aRad))
        .addScaledVector(torsoUp, Math.sin(aRad))
        .normalize();
      const rollW = new THREE.Vector3().copy((gripSeat.rollTo ?? 'fwd') === 'up' ? torsoUp : torsoFwd);
      const aimL = new THREE.Vector3().fromArray(gripSeat.aim ?? [0, 1, 0]).normalize();
      const rollL = new THREE.Vector3().fromArray(gripSeat.roll ?? [0, 0, 1]);
      rollL.addScaledVector(aimL, -rollL.dot(aimL));
      if (rollL.lengthSq() < 1e-8) rollL.set(1, 0, 0).addScaledVector(aimL, -aimL.x);
      rollL.normalize();
      rollW.addScaledVector(aimW, -rollW.dot(aimW));
      if (rollW.lengthSq() < 1e-8) rollW.set(1, 0, 0).addScaledVector(aimW, -aimW.x);
      rollW.normalize();
      const mE = new THREE.Matrix4().makeBasis(
        aimL,
        rollL,
        new THREE.Vector3().crossVectors(aimL, rollL)
      );
      const mF = new THREE.Matrix4().makeBasis(
        aimW,
        rollW,
        new THREE.Vector3().crossVectors(aimW, rollW)
      );
      rw = new THREE.Quaternion().setFromRotationMatrix(mF.multiply(mE.transpose()));
    }
    const seatMesh = (mesh: THREE.Group, seat: Seat, mount: THREE.Group | null) => {
      const seatQ = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(seat.rot[0], seat.rot[1], seat.rot[2], 'XYZ')
      );
      const seatP = new THREE.Vector3(seat.pos[0], seat.pos[1], seat.pos[2]);
      if (rw && mount) {
        // rw and the seat offsets are group-local (torsoFwd/up come from
        // boneLocalPos), but the mount frame is true-world — premultiply by the
        // group's world rotation so a rotated model root (preview sway, battle
        // facing ±72°) can't skew the enforced orientation or slide the grip
        // pivot off the palm.
        const groupQ = this.group.getWorldQuaternion(new THREE.Quaternion());
        const rwWorld = rw.clone().premultiply(groupQ);
        const invMount = mount.getWorldQuaternion(new THREE.Quaternion()).invert();
        const localQ = invMount.clone().multiply(rwWorld);
        const localP = seatP
          .clone()
          .applyQuaternion(seatQ.clone().invert())
          .applyQuaternion(rwWorld)
          .applyQuaternion(invMount);
        mesh.quaternion.copy(seatQ.slerp(localQ, wgt));
        mesh.position.copy(seatP.lerp(localP, wgt));
      } else {
        mesh.quaternion.copy(seatQ);
        mesh.position.copy(seatP);
      }
      mesh.scale.setScalar(this.weaponScale * (seat.scale ?? 1));
    };
    if (wpn === 'sudarshana_chakram') {
      const isWindup = attackPhase === 'windup';
      const spinSpeed = isWindup ? 44 : anim === 'idle' || anim === 'run' ? 16 : 6;
      const cs = gripSeat.seat;
      // Flat disc (geometry pre-rotated in buildWeaponMesh3D) with a slight
      // tip: the Y-spin now reads as a disc spinning, not a vertical tumble.
      this.weaponMainMesh.rotation.set(cs.rot[0], animTime * spinSpeed, cs.rot[2]);
      this.weaponMainMesh.position.set(cs.pos[0], cs.pos[1], cs.pos[2]);
      if (this.chakramFinger) {
        const bob = Math.sin(animTime * (isWindup ? 7 : 4)) * (isWindup ? 0.1 : 0.05);
        this.chakramFinger.position.set(0, -0.22 + bob, 0);
      }
      const wind = isWindup ? Math.min(1, attackProgress / 0.4) : 0;
      this.weaponMainMesh.scale.setScalar(this.weaponScale * (1 + wind * 0.4) * (cs.scale ?? 1));
    } else {
      seatMesh(this.weaponMainMesh, gripSeat.seat, this.weaponMountMain);
    }
    if (this.weaponOffMesh && gripSeat.offhandSeat) {
      seatMesh(this.weaponOffMesh, gripSeat.offhandSeat, this.weaponMountL);
    }

    this.updateSharedPostPoseFx(pose, 0.12, pHips.y + gltfRoot.position.y);
  }

  /**
   * Analytic per-weapon arm, wrist & finger override for the glTF path
   * (docs/WEAPON_GRIPS.md §2.4). Runs after mixer evaluation + world-matrix
   * refresh and BEFORE any bone-position reads; refreshes world matrices when
   * applied so mounts / armor / weapon seat see the overridden skeleton.
   */
  private applyGltfWeaponOverride(
    pose: FighterPose3D,
    getBone: (name: string) => THREE.Bone | undefined
  ): void {
    const spec: WeaponGripSpec = WEAPON_GRIPS[this.build.weapon];
    const tNow = pose.animTime ?? 0;
    let dt = this.lastOverrideTime >= 0 ? tNow - this.lastOverrideTime : 0.016;
    if (dt < 0) dt = 0.016;
    dt = Math.min(0.1, Math.max(0.001, dt));
    this.lastOverrideTime = tNow;

    const resolved = resolveWeaponPose(
      this.build.weapon,
      pose.anim ?? 'idle',
      pose.attackPhase ?? 'none',
      pose.attackProgress ?? 0,
      pose.animTime ?? 0
    );
    this.lastResolved = resolved;

    // Smooth the clip↔override blend so state changes (kick, hit, …) don't pop.
    this.armOverrideW += (resolved.weight - this.armOverrideW) * (1 - Math.exp(-dt * 14));
    const w = this.armOverrideW;

    // Per-weapon torso yaw/lean (degrees): yaw on hips, lean split abdomen/chest.
    // Applied before the chest frame is read so the arm FK inherits the turn.
    // Clips don't animate Hips rotation, so undo our previous write when the
    // mixer didn't overwrite the bone — otherwise the yaw accumulates per frame.
    const tYaw = resolved.torso.yaw ?? 0;
    const tLean = resolved.torso.lean ?? 0;
    const yawQ =
      tYaw !== 0
        ? new THREE.Quaternion().setFromEuler(new THREE.Euler(0, THREE.MathUtils.degToRad(tYaw), 0, 'YXZ'))
        : null;
    const leanQ =
      tLean !== 0
        ? new THREE.Quaternion().setFromEuler(new THREE.Euler(THREE.MathUtils.degToRad(tLean) * 0.5, 0, 0, 'YXZ'))
        : null;
    let torsoDirty = false;
    const setTorso = (name: string, delta: THREE.Quaternion | null) => {
      const bone = getBone(name);
      const applied = this.torsoApplied.get(name);
      if (!bone) {
        if (applied) {
          this.torsoApplied.delete(name);
          this.torsoBase.delete(name);
        }
        return;
      }
      if (applied) {
        if (bone.quaternion.angleTo(applied) < 1e-3) {
          const base = this.torsoBase.get(name);
          if (base) {
            bone.quaternion.copy(base);
            torsoDirty = true;
          }
        }
        this.torsoApplied.delete(name);
        this.torsoBase.delete(name);
      }
      if (delta) {
        this.torsoBase.set(name, bone.quaternion.clone());
        bone.quaternion.premultiply(delta);
        this.torsoApplied.set(name, bone.quaternion.clone());
        torsoDirty = true;
      }
    };
    setTorso('Hips', yawQ);
    setTorso('Abdomen', leanQ);
    setTorso('Chest', leanQ);
    if (torsoDirty) this.group.updateMatrixWorld(true);

    if (w < 0.002) return;

    // Fall back to the carry pose while the clip owns the arms (kick/hit/…).
    const arm: ArmPose = resolved.pose ?? spec.poses.idle;
    const sides = splitArmPose(arm);
    const chest = getBone('Chest');
    if (!chest) return;

    const chestWorldQ = chest.getWorldQuaternion(new THREE.Quaternion());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(chestWorldQ);

    const secondary: 'R' | 'L' | null =
      spec.mount === 'right' ? 'L' : spec.mount === 'left' ? 'R' : null;
    const grip2 = spec.grip2;
    const useGrip2 =
      !!grip2 && secondary !== null && (grip2.when === 'always' || resolved.phase !== 'idle');

    const eul = new THREE.Euler();
    const qEul = new THREE.Quaternion();
    const qA = new THREE.Quaternion();
    const qB = new THREE.Quaternion();
    const qTmp = new THREE.Quaternion();
    const qEuU = new THREE.Quaternion();
    const qEuL = new THREE.Quaternion();
    const qEuW = new THREE.Quaternion();
    const qIkU = new THREE.Quaternion();
    const qIkL = new THREE.Quaternion();
    const qIkW = new THREE.Quaternion();
    const ikOut = { upperDir: new THREE.Vector3(), foreDir: new THREE.Vector3() };
    const vU = new THREE.Vector3();
    const vL = new THREE.Vector3();
    const vW = new THREE.Vector3();
    const vG = new THREE.Vector3();
    const vO = new THREE.Vector3();
    const vD = new THREE.Vector3();
    const vE = new THREE.Vector3();
    const vUp = new THREE.Vector3();
    const vCarry = new THREE.Vector3();
    const carry = resolved.carry;
    const ikBlend = resolved.ikBlend;
    const reach = resolved.reach;

    for (const side of ['R', 'L'] as const) {
      const upper = getBone(`UpperArm.${side}`);
      const lower = getBone(`LowerArm.${side}`);
      const wrist = getBone(`Wrist.${side}`);
      if (!upper || !lower || !wrist) continue;

      const sp = sides[side];

      // Desired world orientations from the chest FK (rest-exact at shX/elX = 0,
      // both shoulder and elbow rotations evaluated in Chest space).
      const qSh = qEul.setFromEuler(eul.set(sp.shX, 0, sp.shZ, 'XYZ'));
      const targetU = new THREE.Quaternion()
        .copy(chestWorldQ)
        .multiply(qSh)
        .multiply(this.armKU[side]);
      const qEl = qA.setFromEuler(eul.set(sp.elX, 0, 0, 'XYZ'));
      const targetL = new THREE.Quaternion()
        .copy(chestWorldQ)
        .multiply(qSh)
        .multiply(qEl)
        .multiply(this.armKU[side])
        .multiply(this.armKL[side]);
      const targetW = new THREE.Quaternion().copy(targetL).multiply(this.armKW[side]);
      qEuU.copy(targetU);
      qEuL.copy(targetL);
      qEuW.copy(targetW);

      const pU = upper.getWorldPosition(vU);
      const pL = lower.getWorldPosition(vL);
      const pW = wrist.getWorldPosition(vW);
      const upperLen = pU.distanceTo(pL);
      const foreLen = pL.distanceTo(pW);
      const outward = vO.set(side === 'R' ? -1 : 1, 0, 0).applyQuaternion(chestWorldQ);

      // IK target: carry wrist (f,u from the shoulder), the grip2 point
      // (pommel / foregrip / bow string), or a blend between them via `reach`.
      const isSec = !!grip2 && useGrip2 && side === secondary;
      let handBlend = 0;
      let ikTarget: THREE.Vector3 | null = null;
      const hand = side === 'R' ? carry?.r : carry?.l;
      const up = vUp.set(0, 1, 0).applyQuaternion(chestWorldQ);
      const armLen = upperLen + foreLen;

      if (isSec && grip2) {
        handBlend = 1;
        const gPos = vG.set(grip2.local[0], grip2.local[1], grip2.local[2]);
        if (grip2.drawOffset && resolved.draw > 0) {
          gPos.x += grip2.drawOffset[0] * resolved.draw;
          gPos.y += grip2.drawOffset[1] * resolved.draw;
          gPos.z += grip2.drawOffset[2] * resolved.draw;
        }
        // Weapon matrix is one frame old (seat applies at the end of this pass) — fine.
        gPos.applyMatrix4(this.weaponMainMesh.matrixWorld);
        if (carry && hand && reach < 1) {
          ikTarget = vCarry
            .copy(pU)
            .addScaledVector(fwd, hand.f * armLen)
            .addScaledVector(up, hand.u * armLen)
            .lerp(gPos, reach);
        } else {
          ikTarget = gPos;
        }
      } else if (carry && hand) {
        handBlend = ikBlend;
        ikTarget = vCarry
          .copy(pU)
          .addScaledVector(fwd, hand.f * armLen)
          .addScaledVector(up, hand.u * armLen);
      }

      if (ikTarget && handBlend > 0) {
        const ik = solveArmIK(pU, ikTarget, upperLen, foreLen, fwd, outward, ikOut);
        if (ik) {
          // Minimal-arc aim: rotate the FK frame so its bone axis (+Y) lines up
          // with the IK direction, preserving twist.
          vD.set(0, 1, 0).applyQuaternion(qEuU);
          qA.setFromUnitVectors(vD, ik.upperDir);
          qIkU.copy(qA).multiply(qEuU);
          qTmp
            .copy(qIkU)
            .multiply(qB.copy(this.armKU[side]).invert())
            .multiply(qEul.setFromEuler(eul.set(sp.elX, 0, 0, 'XYZ')))
            .multiply(this.armKU[side])
            .multiply(this.armKL[side]);
          vE.set(0, 1, 0).applyQuaternion(qTmp);
          qB.setFromUnitVectors(vE, ik.foreDir);
          qIkL.copy(qB).multiply(qTmp);
          qIkW.copy(qIkL).multiply(this.armKW[side]);
          targetU.copy(qEuU).slerp(qIkU, handBlend);
          targetL.copy(qEuL).slerp(qIkL, handBlend);
          targetW.copy(qEuW).slerp(qIkW, handBlend);
        }
      }

      // Blend world targets against the clip's evaluated pose, then write locals.
      const clipU = upper.getWorldQuaternion(new THREE.Quaternion());
      const clipL = lower.getWorldQuaternion(new THREE.Quaternion());
      const clipW = wrist.getWorldQuaternion(new THREE.Quaternion());
      const blendU = clipU.slerp(targetU, w);
      const blendL = clipL.slerp(targetL, w);
      const blendW = clipW.slerp(targetW, w);

      if (upper.parent) {
        upper.quaternion.copy(upper.parent.getWorldQuaternion(qA).invert().multiply(blendU));
      }
      upper.updateMatrixWorld(false); // refresh subtree so children get fresh parents

      if (lower.parent) {
        lower.quaternion.copy(lower.parent.getWorldQuaternion(qA).invert().multiply(blendL));
      }
      lower.updateMatrixWorld(false);

      if (wrist.parent) {
        wrist.quaternion.copy(wrist.parent.getWorldQuaternion(qA).invert().multiply(blendW));
      }
      wrist.updateMatrixWorld(false);
    }

    // Finger curls (per-grip), blended in each phalanx's local frame.
    const FINGER_BY_BONE: Record<string, FingerName> = {
      Index: 'index',
      Middle: 'middle',
      Ring: 'ring',
      Pinky: 'pinky',
      Thumb: 'thumb',
    };
    const PHALANX_SHARE: Record<FingerName, number[]> = {
      index: [0.4, 0.3, 0.2, 0.1],
      middle: [0.4, 0.3, 0.2, 0.1],
      ring: [0.4, 0.3, 0.2, 0.1],
      pinky: [0.4, 0.3, 0.2, 0.1],
      thumb: [0.55, 0.3, 0.15],
    };
    for (const b of this.gltfBones.values()) {
      const m = /^([A-Za-z]+)([1-4])\.([RL])$/.exec(b.name);
      if (!m) continue;
      const finger = FINGER_BY_BONE[m[1]];
      if (!finger) continue;
      const side = m[3] as 'R' | 'L';
      const grip: GripId | undefined = side === 'R' ? spec.grips.right : spec.grips.left;
      if (!grip) continue;
      const shares = PHALANX_SHARE[finger];
      const share = shares[Math.min(parseInt(m[2], 10) - 1, shares.length - 1)];
      let curlQ: THREE.Quaternion;
      const axis = this.fingerCurlAxis.get(b.name);
      if (axis) {
        // Rest-pose-computed axis (Step 2): rotate by the grip's curl amount.
        curlQ = new THREE.Quaternion().setFromAxisAngle(axis, gripCurlAmount(grip, finger) * share);
      } else {
        // Legacy Euler fallback when the axis wasn't captured.
        const [ex, ey, ez] = fingerCurlEuler(grip, finger, side);
        curlQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(ex * share, ey, ez * share, 'XYZ'));
      }
      const rest = this.fingerRestQ.get(b.name);
      const targetLocal = rest ? rest.clone().multiply(curlQ) : curlQ;
      b.quaternion.slerp(targetLocal, w);
    }

    // One refresh so every bone-position read below sees the override.
    this.group.updateMatrixWorld(true);
  }

  private updateSharedPostPoseFx(pose: FighterPose3D, torsoX: number, pelvisY: number): void {
    const legLen = this.legLen;
    const {
      x,
      y,
      facing,
      anim,
      animTime,
      attackProgress = 0,
      awakening = false,
      hitFlash = 0,
      blocking = false,
      counterStance = false,
    } = pose;

    const vxEst = (x - this.prevX) * facing;
    const vyEst = y - this.prevY;
    this.prevX = x;
    this.prevY = y;

    const windLift =
      anim === 'dash' ? 0.55 : anim === 'run' ? 0.38 : anim === 'jump' ? 0.3 : Math.max(-0.1, Math.min(0.5, vxEst * 1.3 - vyEst * 0.7));
    if (this.capeSegments.length > 0) {
      const backLeanComp = Math.max(0, -torsoX * 1.1);
      const floorHoverLift = this.gltfRoot ? 0.0 : Math.max(0, 1.38 - (pelvisY + legLen * 0.15)) * 0.58;
      const baseTilt = this.gltfRoot
        ? Math.max(0.03, 0.04 + windLift * 0.28)
        : Math.max(0.08, 0.06 + windLift * 0.38) + backLeanComp + floorHoverLift;
      this.capeGroup.rotation.x = baseTilt;
      for (let idx = 0; idx < this.capeSegments.length; idx++) {
        const wave = Math.sin(animTime * (anim === 'run' || anim === 'dash' ? 13 : 5.5) - idx * 0.95);
        const drapeBias = this.gltfRoot ? (idx === 0 ? 0.06 : 0.01) : idx === 0 ? 0.12 : 0.04;
        this.capeSegments[idx].rotation.x = Math.max(0.01, drapeBias + windLift * 0.14 + wave * (0.05 + windLift * 0.08) + floorHoverLift * 0.2);
        this.capeSegments[idx].rotation.z = Math.cos(animTime * 4.2 - idx * 0.8) * 0.04;
      }
    } else {
      this.capeGroup.rotation.x = anim === 'dash' || anim === 'run' ? 0.55 : 0.14 + Math.max(0, -torsoX * 1.1) + Math.sin(animTime * 5) * 0.08;
    }

    for (const h of this.hangingDetails) {
      h.rotation.x = Math.max(-0.15, windLift * 0.45) + Math.sin(animTime * 4.5) * 0.08;
      h.rotation.z = Math.cos(animTime * 3.4) * 0.07;
    }

    const pulse = (awakening ? 1.55 : 0.78) + Math.sin(animTime * 2.4) * 0.24;
    for (const mat of this.emissiveMats) {
      mat.emissiveIntensity = hitFlash > 0.2 ? 2.0 : pulse;
    }
    if (this.colossusRig) {
      const rig = this.colossusRig;
      // Slow chest breathing under the plate stack
      rig.chestGroup.scale.y = 1 + Math.sin(animTime * 1.6) * 0.015;
      // Glow pulse 0.8–1.4x base (spec) with hit-flash override
      const glowMul =
        hitFlash > 0.2 ? 1.9 : awakening ? 1.4 : 1.1 + Math.sin(animTime * 2.4) * 0.3;
      for (const g of rig.glowMats) g.mat.emissiveIntensity = g.base * glowMul;
      // Hex shield: slow idle spin + brighter flash while blocking / special
      rig.hexShield.rotation.y = animTime * 0.35;
      const hexFlash =
        blocking || anim === 'special' ? 1 : 0.12 + Math.sin(animTime * 1.7) * 0.12;
      for (const m of rig.hexFillMats) m.opacity = 0.25 + hexFlash * 0.3;
      for (const m of rig.hexEdgeMats) m.opacity = 0.55 + hexFlash * 0.4;
    }
    if (this.maharathiHalo) {
      this.maharathiHalo.rotation.y = animTime * (awakening ? 3.2 : 1.1);
    }
    if (this.arcaneRuneGroup) {
      this.arcaneRuneGroup.rotation.y = animTime * (awakening ? 3.5 : 1.6);
      this.arcaneRuneGroup.position.y = 0.56 + Math.sin(animTime * 3.0) * 0.08;
    }
    if (this.jetFlames.length > 0) {
      const thrusterPower =
        anim === 'jump' || anim === 'dash' || awakening
          ? 1.55 + Math.sin(animTime * 32) * 0.35
          : 0.65 + Math.sin(animTime * 20) * 0.15;
      for (const flame of this.jetFlames) {
        flame.scale.set(1, thrusterPower, 1);
      }
    }
    if (this.asuraSpectralGroup) {
      this.asuraSpectralGroup.visible = awakening;
      if (awakening) {
        for (const sa of this.asuraSpectralArms) {
          const strikeBoost = anim === 'attack' ? Math.sin(attackProgress * Math.PI) * 1.15 : 0;
          sa.shoulder.rotation.x = sa.basePitch - strikeBoost + Math.sin(animTime * 5 + sa.side) * 0.22;
          sa.elbow.rotation.x = -0.85 - strikeBoost * 0.4;
        }
      }
    }

    this.awakenGroup.visible = awakening;
    if (awakening) {
      this.awakenGroup.rotation.z = animTime * 1.8;
      this.awakenGroup.children[1].rotation.z = -animTime * 3.1;
    }

    // Per-style energy aura: distinct shape + motion, intensity from anim state
    const isAwake = awakening;
    const isDashing = anim === 'dash';

    this.auraFx?.update({
      t: animTime,
      awake: isAwake,
      anim,
      attackProgress,
      hitFlash,
      vx: vxEst,
    });

    // Afterimage silhouettes during dash only (attacks animate cleanly without ghost indicators)
    if (this.afterimageGroup) {
      const showAfter = isDashing;
      this.afterimageGroup.visible = showAfter;
      if (showAfter) {
        // place afterimage slightly behind the fighter
        this.afterimageGroup.position.set(-facing * 0.5, 0, 0.15);
        this.afterimageGroup.rotation.y = -facing * 0.4;
        const aOpacity = isAwake ? 0.55 : 0.35;
        for (const mat of this.afterimageMats) {
          mat.opacity = aOpacity;
        }
      }
    }

    if (hitFlash > 0.2) {
      this.veinArmorMat.emissive.setHex(0xffffff);
      this.veinArmorMat.emissiveIntensity = 1.9;
      for (const mat of this.clothMats) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 1.6;
      }
    } else {
      this.veinArmorMat.emissive.copy(this.baseGlowColor);
      this.veinArmorMat.emissiveIntensity = awakening ? 1.45 : 0.16;
      for (const mat of this.clothMats) {
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    }

    // Keep natural weapon swing animations free of geometric crescent arc indicators (matches kick)
    this.slashArc.visible = false;

    this.blockShield.visible = blocking || counterStance;
    if (this.blockShield.visible) {
      const hexHex = counterStance ? 0xffd166 : 0x00f0ff;
      this.blockRingMat.color.setHex(hexHex);
      this.blockRingMat.emissive.setHex(hexHex);
      this.blockFillMat.color.setHex(hexHex);
      this.blockShield.rotation.z = animTime * (counterStance ? 2.6 : 0.9);
      const pulse = 1 + Math.sin(animTime * 9) * 0.04;
      this.blockShield.scale.set(pulse, pulse, 1);
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.gltfMixer?.stopAllAction();
    this.auraFx?.dispose();
    this.auraFx = null;
  }

  /**
   * Computes the lowest pelvis-relative Y coordinate across both boots (heel and toe)
   * given hip and knee rotations, keeping soles flush on y = 0 without sinking or hovering.
   */
  private computeLowestBootY(
    legLen: number,
    hipRX: number,
    hipRZ: number,
    kneeRX: number,
    hipLX: number,
    hipLZ: number,
    kneeLX: number
  ): number {
    const bootLocalY = -legLen - 0.11;
    const calcLegMinY = (hx: number, hz: number, kx: number): number => {
      const cosK = Math.cos(kx);
      const sinK = Math.sin(kx);
      const cosHx = Math.cos(hx);
      const sinHx = Math.sin(hx);
      const cosHz = Math.cos(hz);
      const edgeDrop = Math.abs(Math.sin(hz)) * 0.09;
      let lowest = Infinity;
      for (const zFoot of [-0.09, 0.33]) {
        const yKnee = bootLocalY * cosK - zFoot * sinK - legLen;
        const zKnee = bootLocalY * sinK + zFoot * cosK;
        const yPelvis = -0.04 + yKnee * cosHz * cosHx - zKnee * sinHx - edgeDrop;
        if (yPelvis < lowest) lowest = yPelvis;
      }
      return lowest;
    };
    return Math.min(calcLegMinY(hipRX, hipRZ, kneeRX), calcLegMinY(hipLX, hipLZ, kneeLX));
  }
}
