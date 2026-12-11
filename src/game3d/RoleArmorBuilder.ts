import * as THREE from 'three';
import { FighterBuild } from '../types/game';
import { createCapeTrimTexture, createWeatheredMetalTexture } from './CharacterTextures';

export interface ColossusRig {
  chestGroup: THREE.Group;
  hexShield: THREE.Group;
  glowMats: Array<{ mat: THREE.MeshStandardMaterial; base: number }>;
  hexFillMats: THREE.MeshBasicMaterial[];
  hexEdgeMats: THREE.MeshBasicMaterial[];
}

export interface RoleArmorContext {
  build: FighterBuild;
  elemColor: string;
  torsoH: number;
  legLen: number;
  headR: number;
  s: {
    shoulderWidth: number;
    torsoWidth: number;
    headScale: number;
    armThickness: number;
    legThickness: number;
  };
  pelvis: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  shoulderR: THREE.Group;
  elbowR: THREE.Group;
  shoulderL: THREE.Group;
  elbowL: THREE.Group;
  hipR: THREE.Group;
  kneeR: THREE.Group;
  hipL: THREE.Group;
  kneeL: THREE.Group;
  capeGroup: THREE.Group;
  capeSegments: THREE.Group[];
  hangingDetails: THREE.Group[];
  emissiveMats: THREE.MeshPhysicalMaterial[];
  onMaharathiHalo?: (group: THREE.Group) => void;
  onJetFlames?: (flames: THREE.Mesh[]) => void;
  onArcaneRunes?: (group: THREE.Group) => void;
  onAsuraSpectral?: (
    group: THREE.Group,
    arms: Array<{ shoulder: THREE.Group; elbow: THREE.Group; basePitch: number; side: -1 | 1 }>
  ) => void;
  onColossusRig?: (rig: ColossusRig) => void;
  mats: {
    obsidianMat: THREE.MeshPhysicalMaterial;
    trimMat: THREE.MeshPhysicalMaterial;
    leatherMat: THREE.MeshPhysicalMaterial;
    glowMat: THREE.MeshPhysicalMaterial;
    sashClothMat: THREE.MeshPhysicalMaterial;
  };
}

export function makeBeveledExtrude(
  shape: THREE.Shape,
  depth: number,
  mat: THREE.Material,
  bevel = 0.014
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

export function makeLathedHardware(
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

/** Creates a buckled leather strap belt + separate brass buckle frame. */
export function makeBuckleClasp(metalMat: THREE.Material, leatherMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const buckleShape = new THREE.Shape();
  buckleShape.moveTo(-0.055, -0.042);
  buckleShape.lineTo(0.055, -0.042);
  buckleShape.lineTo(0.055, 0.042);
  buckleShape.lineTo(-0.055, 0.042);
  buckleShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-0.032, -0.022);
  hole.lineTo(0.032, -0.022);
  hole.lineTo(0.032, 0.022);
  hole.lineTo(-0.032, 0.022);
  hole.closePath();
  buckleShape.holes.push(hole);
  grp.add(makeBeveledExtrude(buckleShape, 0.022, metalMat, 0.004));

  const tongue = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.06, 6), metalMat);
  tongue.rotation.z = Math.PI * 0.5;
  grp.add(tongue);

  const keeper = makeBeveledExtrude(
    new THREE.Shape().moveTo(-0.015, -0.048).lineTo(0.015, -0.048).lineTo(0.015, 0.048).lineTo(-0.015, 0.048),
    0.026,
    leatherMat,
    0.004
  );
  keeper.position.x = -0.07;
  grp.add(keeper);
  return grp;
}

/** Creates a contoured belt pouch with flap + brass stud. */
export function makeLeatherPouch(leatherMat: THREE.Material, studMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const body = new THREE.Shape();
  body.moveTo(-0.055, 0.065);
  body.lineTo(0.055, 0.065);
  body.lineTo(0.06, -0.065);
  body.lineTo(0, -0.08);
  body.lineTo(-0.06, -0.065);
  body.closePath();
  grp.add(makeBeveledExtrude(body, 0.06, leatherMat, 0.008));

  const flap = new THREE.Shape();
  flap.moveTo(-0.058, 0.07);
  flap.lineTo(0.058, 0.07);
  flap.lineTo(0.052, 0.0);
  flap.lineTo(0, -0.018);
  flap.lineTo(-0.052, 0.0);
  flap.closePath();
  const flapMesh = makeBeveledExtrude(flap, 0.068, leatherMat, 0.006);
  flapMesh.position.z = 0.008;
  grp.add(flapMesh);

  const stud = makeLathedHardware([[0.014, -0.005], [0.016, 0.005], [0.004, 0.012]], 8, studMat);
  stud.rotation.x = Math.PI * 0.5;
  stud.position.set(0, -0.005, 0.044);
  grp.add(stud);
  return grp;
}

/** Small hanging seal tag / prayer talisman suspended on a cord ring. */
export function makeHangingTag(tagMat: THREE.Material, cordMat: THREE.Material, trimMat: THREE.Material): THREE.Group {
  const pivot = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 12), cordMat);
  pivot.add(ring);

  const tagShape = new THREE.Shape();
  tagShape.moveTo(-0.032, -0.015);
  tagShape.lineTo(0.032, -0.015);
  tagShape.lineTo(0.036, -0.15);
  tagShape.lineTo(0, -0.185);
  tagShape.lineTo(-0.036, -0.15);
  tagShape.closePath();
  const tag = makeBeveledExtrude(tagShape, 0.016, tagMat, 0.003);
  tag.position.z = 0.004;
  pivot.add(tag);

  const seal = makeBeveledExtrude(
    new THREE.Shape().moveTo(-0.014, -0.05).lineTo(0.014, -0.05).lineTo(0.014, -0.12).lineTo(-0.014, -0.12),
    0.02,
    trimMat,
    0.002
  );
  pivot.add(seal);
  return pivot;
}

/** Builds a multi-segment flowing cloth strip anchored to parentGroup. */
export function buildMultiSegmentCloth(
  parentGroup: THREE.Group,
  segmentsOut: THREE.Group[],
  clothMat: THREE.Material,
  trimMat: THREE.Material,
  opts: {
    segCount: number;
    segLen: number;
    baseWidth: number;
    taper: number;
    frayedTip?: boolean;
    asymmetricTiltZ?: number;
  }
): void {
  let parent = parentGroup;
  for (let idx = 0; idx < opts.segCount; idx++) {
    const segPivot = new THREE.Group();
    segPivot.position.set(0, idx === 0 ? 0 : -opts.segLen, 0);
    if (idx === 0 && opts.asymmetricTiltZ) {
      segPivot.rotation.z = opts.asymmetricTiltZ;
    }
    const wTop = opts.baseWidth * (1 + idx * opts.taper);
    const wBot = opts.baseWidth * (1 + (idx + 1) * opts.taper);
    const shape = new THREE.Shape();
    shape.moveTo(-wTop, 0);
    shape.lineTo(wTop, 0);
    shape.lineTo(wBot, -opts.segLen);
    if (opts.frayedTip && idx === opts.segCount - 1) {
      shape.lineTo(wBot * 0.55, -opts.segLen * 0.72);
      shape.lineTo(wBot * 0.1, -opts.segLen * 1.18);
      shape.lineTo(-wBot * 0.35, -opts.segLen * 0.76);
      shape.lineTo(-wBot * 0.85, -opts.segLen * 1.08);
    } else {
      shape.lineTo(-wBot, -opts.segLen);
    }
    shape.closePath();

    const segMesh = makeBeveledExtrude(shape, 0.022, clothMat, 0.004);
    segPivot.add(segMesh);

    const trimStrip = makeBeveledExtrude(shape, 0.01, trimMat, 0.002);
    trimStrip.scale.set(1.05, 1.02, 1);
    trimStrip.position.z = -0.008;
    segPivot.add(trimStrip);

    parent.add(segPivot);
    segmentsOut.push(segPivot);
    parent = segPivot;
  }
}

/**
 * Layered high-detail structural armor pass shared across all roles so chestplates,
 * backplates, flank ribs, thigh tassets, winged knee poleyns, and elbow/forearm
 * vambraces wrap proudly in 360° outside the character skeleton.
 */
function addRoleDetailedArmorPass(
  ctx: RoleArmorContext,
  plateMat: THREE.Material,
  trimMat: THREE.Material,
  glowMat: THREE.Material
): void {
  const { torsoH, legLen, s, torsoPivot, elbowR, elbowL, hipR, hipL, kneeR, kneeL, mats } = ctx;

  // 1. Raised Armored Gorget / Collar Plate around neck & clavicles
  const gorgetShape = new THREE.Shape();
  gorgetShape.moveTo(-0.26 * s.shoulderWidth, torsoH * 0.94);
  gorgetShape.lineTo(0.26 * s.shoulderWidth, torsoH * 0.94);
  gorgetShape.lineTo(0.2 * s.torsoWidth, torsoH * 0.79);
  gorgetShape.lineTo(0, torsoH * 0.73);
  gorgetShape.lineTo(-0.2 * s.torsoWidth, torsoH * 0.79);
  gorgetShape.closePath();
  const gorget = makeBeveledExtrude(gorgetShape, 0.055, plateMat, 0.011);
  gorget.position.z = 0.17;
  torsoPivot.add(gorget);

  const gorgetTrim = makeBeveledExtrude(gorgetShape, 0.022, trimMat, 0.005);
  gorgetTrim.scale.set(1.03, 0.94, 1);
  gorgetTrim.position.set(0, torsoH * 0.015, 0.196);
  torsoPivot.add(gorgetTrim);

  const gorgetGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), glowMat);
  gorgetGem.position.set(0, torsoH * 0.82, 0.22);
  torsoPivot.add(gorgetGem);

  // Contoured curved shoulder dome shells (outer silhouette rounding over slab plates)
  for (const [shGrp, scaleMul] of [[ctx.shoulderR, 1.05], [ctx.shoulderL, 0.72]] as const) {
    const capDome = makeLathedHardware(
      [
        [0.02, 0.135],
        [0.125 * s.armThickness * scaleMul, 0.11],
        [0.195 * s.armThickness * scaleMul, 0.02],
        [0.185 * s.armThickness * scaleMul, -0.06],
      ],
      14,
      plateMat
    );
    capDome.position.set(0.02, 0.02, 0);
    capDome.rotation.z = -0.3;
    shGrp.add(capDome);

    const rimBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.182 * s.armThickness * scaleMul, 0.014, 6, 16),
      trimMat
    );
    rimBand.rotation.x = Math.PI * 0.5;
    rimBand.rotation.y = -0.3;
    rimBand.position.set(0.02, -0.025, 0);
    shGrp.add(rimBand);
  }

  // 2. Sculpted Dorsal Back Cuirass + Segmented Spine Plates (360° back silhouette!)
  const backShellShape = new THREE.Shape();
  backShellShape.moveTo(-0.34 * s.shoulderWidth, torsoH * 0.92);
  backShellShape.lineTo(0.34 * s.shoulderWidth, torsoH * 0.92);
  backShellShape.lineTo(0.24 * s.torsoWidth, torsoH * 0.34);
  backShellShape.lineTo(0, torsoH * 0.24);
  backShellShape.lineTo(-0.24 * s.torsoWidth, torsoH * 0.34);
  backShellShape.closePath();
  const backShell = makeBeveledExtrude(backShellShape, 0.07, plateMat, 0.012);
  backShell.position.z = -0.185;
  torsoPivot.add(backShell);

  for (let i = 0; i < 4; i++) {
    const sy = torsoH * (0.34 + i * 0.14);
    const seg = makeBeveledExtrude(
      new THREE.Shape().moveTo(-0.075, sy + 0.05).lineTo(0.075, sy + 0.05).lineTo(0.055, sy - 0.045).lineTo(-0.055, sy - 0.045),
      0.04,
      trimMat,
      0.007
    );
    seg.position.z = -0.22;
    torsoPivot.add(seg);
  }

  // 3. Overlapping Side Oblique Rib Lames bridging front cuirass & backplate
  for (const side of [-1, 1] as const) {
    for (let r = 0; r < 3; r++) {
      const ry = torsoH * (0.32 + r * 0.12);
      const ribLame = makeBeveledExtrude(
        new THREE.Shape().moveTo(-0.12, ry + 0.045).lineTo(0.12, ry + 0.045).lineTo(0.1, ry - 0.04).lineTo(-0.1, ry - 0.04),
        0.036,
        r === 1 ? trimMat : plateMat,
        0.006
      );
      ribLame.rotation.y = side * (Math.PI * 0.44);
      ribLame.position.set(side * 0.245 * s.torsoWidth, 0, 0.015);
      torsoPivot.add(ribLame);
    }
  }

  // 4. Layered Outer-Front Thigh Cuisses & Riveted Hip Tassets
  for (const [hGrp, side] of [[hipR, 1], [hipL, -1]] as const) {
    const cuisse = new THREE.Shape();
    cuisse.moveTo(-0.095 * s.legThickness, -0.05);
    cuisse.lineTo(0.095 * s.legThickness, -0.05);
    cuisse.lineTo(0.072 * s.legThickness, -legLen * 0.46);
    cuisse.lineTo(0, -legLen * 0.52);
    cuisse.lineTo(-0.072 * s.legThickness, -legLen * 0.46);
    cuisse.closePath();
    const cMesh = makeBeveledExtrude(cuisse, 0.055, plateMat, 0.01);
    cMesh.position.set(side * 0.06 * s.legThickness, 0, 0.142 * s.legThickness);
    cMesh.rotation.y = side * 0.34;
    hGrp.add(cMesh);

    const trimLip = makeBeveledExtrude(
      new THREE.Shape().moveTo(-0.1 * s.legThickness, -0.04).lineTo(0.1 * s.legThickness, -0.04).lineTo(0.092 * s.legThickness, -0.1).lineTo(-0.092 * s.legThickness, -0.1),
      0.064,
      trimMat,
      0.005
    );
    trimLip.position.set(side * 0.06 * s.legThickness, 0, 0.145 * s.legThickness);
    trimLip.rotation.y = side * 0.34;
    hGrp.add(trimLip);
  }

  // 5. Winged Multi-Piece Knee Poleyns & Central Trim Crest (seated flush to knee joint)
  for (const [kGrp, side] of [[kneeR, 1], [kneeL, -1]] as const) {
    const domeShape = new THREE.Shape();
    domeShape.moveTo(0, 0.095);
    domeShape.lineTo(0.098 * s.legThickness, 0.02);
    domeShape.lineTo(0.072 * s.legThickness, -0.085);
    domeShape.lineTo(0, -0.105);
    domeShape.lineTo(-0.072 * s.legThickness, -0.085);
    domeShape.lineTo(-0.098 * s.legThickness, 0.02);
    domeShape.closePath();
    const poleyn = makeBeveledExtrude(domeShape, 0.048, plateMat, 0.01);
    poleyn.position.z = 0.098 * s.legThickness;
    kGrp.add(poleyn);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.045);
    wingShape.lineTo(side * 0.13 * s.legThickness, 0.015);
    wingShape.lineTo(side * 0.115 * s.legThickness, -0.055);
    wingShape.lineTo(0, -0.045);
    wingShape.closePath();
    const wing = makeBeveledExtrude(wingShape, 0.028, trimMat, 0.006);
    wing.position.z = 0.092 * s.legThickness;
    wing.rotation.y = side * -0.34;
    kGrp.add(wing);

    const kneeCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.022, 0), trimMat);
    kneeCrest.position.set(0, 0, 0.128 * s.legThickness);
    kGrp.add(kneeCrest);

    const backStrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.104 * s.legThickness, 0.014, 6, 12),
      mats.leatherMat
    );
    backStrap.rotation.x = Math.PI * 0.5;
    kGrp.add(backStrap);
  }

  // 6. Articulated Elbow Couters + Forearm Vambrace Shields with Trim Bezel
  for (const [eGrp, side] of [[elbowR, 1], [elbowL, -1]] as const) {
    const couter = makeBeveledExtrude(
      new THREE.Shape().moveTo(-0.055 * s.armThickness, 0.05).lineTo(0.055 * s.armThickness, 0.05).lineTo(0.045 * s.armThickness, -0.07).lineTo(-0.045 * s.armThickness, -0.07),
      0.048,
      trimMat,
      0.008
    );
    couter.position.set(side * 0.02, -0.02, -0.095 * s.armThickness);
    eGrp.add(couter);

    const vambrace = new THREE.Shape();
    vambrace.moveTo(-0.068 * s.armThickness, -0.08);
    vambrace.lineTo(0.068 * s.armThickness, -0.08);
    vambrace.lineTo(0.052 * s.armThickness, -0.37);
    vambrace.lineTo(-0.052 * s.armThickness, -0.37);
    vambrace.closePath();
    const vPlate = makeBeveledExtrude(vambrace, 0.052, plateMat, 0.009);
    vPlate.position.set(side * 0.035, 0, 0.092 * s.armThickness);
    vPlate.rotation.y = side * 0.35;
    eGrp.add(vPlate);

    const vRim = makeBeveledExtrude(vambrace, 0.02, trimMat, 0.004);
    vRim.scale.set(0.75, 0.82, 1);
    vRim.position.set(side * 0.045, -0.03, 0.114 * s.armThickness);
    vRim.rotation.y = side * 0.35;
    eGrp.add(vRim);
  }
}

/**
 * Role-specific procedural armor & storytelling overlays.
 * Returns true if the role was handled by the redesigned builder.
 */
export function buildRedesignedRoleOverlay(ctx: RoleArmorContext): boolean {
  const {
    build,
    elemColor,
    torsoH,
    legLen,
    headR,
    s,
    pelvis,
    torsoPivot,
    headPivot,
    shoulderR,
    elbowR,
    elbowL,
    hipR,
    kneeR,
    kneeL,
    capeGroup,
    capeSegments,
    hangingDetails,
    emissiveMats,
    mats,
  } = ctx;

  if (build.role === 'kalari_assassin') {
    const metalTex = createWeatheredMetalTexture('#353c48', '#b53242');
    const darkMetalMat = new THREE.MeshPhysicalMaterial({
      map: metalTex,
      color: 0x525b6b,
      metalness: 0.84,
      roughness: 0.32,
      roughnessMap: metalTex,
      bumpMap: metalTex,
      bumpScale: 0.012,
    });
    const crimsonCordMat = new THREE.MeshPhysicalMaterial({
      color: 0xb82838,
      metalness: 0.08,
      roughness: 0.65,
      sheen: 0.55,
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xc29c54,
      metalness: 0.88,
      roughness: 0.28,
    });
    const scarfTex = createCapeTrimTexture('#181a22', '#9e2a2b', 'crimson_band');
    const scarfMat = new THREE.MeshPhysicalMaterial({
      map: scarfTex,
      color: 0xffffff,
      metalness: 0.0,
      roughness: 0.86,
      sheen: 0.55,
      bumpMap: scarfTex,
      bumpScale: 0.008,
    });
    const pulseMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(elemColor),
      emissive: new THREE.Color(elemColor),
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    emissiveMats.push(pulseMat);

    // 1. Mid Layer: Crossed dark leather chest harness + brass buckle
    const strapShape = new THREE.Shape();
    strapShape.moveTo(-0.34 * s.shoulderWidth, torsoH * 0.92);
    strapShape.lineTo(-0.22 * s.shoulderWidth, torsoH * 0.92);
    strapShape.lineTo(0.24 * s.torsoWidth, torsoH * 0.08);
    strapShape.lineTo(0.12 * s.torsoWidth, torsoH * 0.08);
    strapShape.closePath();
    const harness = makeBeveledExtrude(strapShape, 0.38 * s.torsoWidth, mats.leatherMat, 0.008);
    harness.position.z = 0.02;
    torsoPivot.add(harness);

    const chestBuckle = makeBuckleClasp(brassMat, mats.leatherMat);
    chestBuckle.position.set(0.06, torsoH * 0.48, 0.21);
    chestBuckle.rotation.z = -0.6;
    torsoPivot.add(chestBuckle);

    // Waist buckle + crimson sash accent + hanging seal tag + kunai pouches
    const waistBuckle = makeBuckleClasp(brassMat, mats.leatherMat);
    waistBuckle.position.set(0, 0.09, 0.19 * s.torsoWidth);
    pelvis.add(waistBuckle);

    const pouchL = makeLeatherPouch(mats.leatherMat, brassMat);
    pouchL.position.set(-0.26 * s.torsoWidth, 0.04, 0.06);
    pouchL.rotation.y = -0.6;
    pelvis.add(pouchL);

    const tagPivot = makeHangingTag(brassMat, crimsonCordMat, pulseMat);
    tagPivot.position.set(-0.14 * s.torsoWidth, 0.02, 0.18 * s.torsoWidth);
    pelvis.add(tagPivot);
    hangingDetails.push(tagPivot);

    // 2. Outer Layer (Asymmetric): Bone-ribbed shoulder guard (right lead side only)
    for (let i = 0; i < 3; i++) {
      const rib = new THREE.Shape();
      rib.moveTo(-0.12, 0.08 - i * 0.075);
      rib.lineTo(0.06, 0.14 - i * 0.075);
      rib.lineTo(0.24 * s.armThickness, -0.02 - i * 0.075);
      rib.lineTo(0.14 * s.armThickness, -0.09 - i * 0.075);
      rib.closePath();
      const plate = makeBeveledExtrude(rib, 0.26 * s.armThickness, darkMetalMat, 0.01);
      plate.position.set(0.02 + i * 0.02, 0.04, 0);
      shoulderR.add(plate);
    }

    // Bone-ribbed forearm vambrace on lead arm + crimson cord wraps on off-hand wrist
    for (let i = 0; i < 3; i++) {
      const band = makeLathedHardware(
        [
          [0.086 * s.armThickness, -0.02],
          [0.104 * s.armThickness, 0.01],
          [0.086 * s.armThickness, 0.04],
        ],
        10,
        darkMetalMat
      );
      band.position.y = -0.14 - i * 0.1;
      elbowR.add(band);
    }
    for (let i = 0; i < 4; i++) {
      const cord = new THREE.Mesh(
        new THREE.TorusGeometry(0.098 * s.armThickness, 0.013, 6, 12),
        crimsonCordMat
      );
      cord.rotation.x = Math.PI * 0.48;
      cord.position.y = -0.22 - i * 0.05;
      elbowL.add(cord);
    }

    // Asymmetric thigh garter + lead-leg beveled shin greave + red cord shin wraps on both calves
    const thighStrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.165 * s.legThickness, 0.016, 6, 14),
      mats.leatherMat
    );
    thighStrap.rotation.x = Math.PI * 0.5;
    thighStrap.position.y = -legLen * 0.45;
    hipR.add(thighStrap);

    const leadGreave = new THREE.Shape();
    leadGreave.moveTo(-0.07 * s.legThickness, -0.08);
    leadGreave.lineTo(0.07 * s.legThickness, -0.08);
    leadGreave.lineTo(0.05 * s.legThickness, -legLen * 0.84);
    leadGreave.lineTo(-0.05 * s.legThickness, -legLen * 0.84);
    leadGreave.closePath();
    const greaveMesh = makeBeveledExtrude(leadGreave, 0.045, darkMetalMat, 0.008);
    greaveMesh.position.z = 0.11 * s.legThickness;
    kneeR.add(greaveMesh);

    for (const kGroup of [kneeR, kneeL]) {
      for (let i = 0; i < 3; i++) {
        const cordWrap = new THREE.Mesh(
          new THREE.TorusGeometry(0.105 * s.legThickness, 0.015, 6, 14),
          i === 1 ? pulseMat : crimsonCordMat
        );
        cordWrap.rotation.x = Math.PI * 0.45;
        cordWrap.position.y = -legLen * (0.28 + i * 0.17);
        kGroup.add(cordWrap);
      }
    }

    // 3. Multi-segment frayed crimson-trimmed flowing scarf (anchored asymmetrically over left shoulder)
    const scarfAnchor = new THREE.Group();
    scarfAnchor.position.set(-0.14 * s.shoulderWidth, 0, -0.02);
    capeGroup.add(scarfAnchor);
    buildMultiSegmentCloth(scarfAnchor, capeSegments, scarfMat, crimsonCordMat, {
      segCount: 5,
      segLen: 0.3,
      baseWidth: 0.13,
      taper: 0.04,
      frayedTip: true,
      asymmetricTiltZ: -0.18,
    });

    addRoleDetailedArmorPass(ctx, darkMetalMat, crimsonCordMat, pulseMat);
    return true;
  }

  if (build.role === 'heavy_knight') {
    const steelTex = createWeatheredMetalTexture('#4a5260', '#c49d52');
    const brushedSteelMat = new THREE.MeshPhysicalMaterial({
      map: steelTex,
      color: 0x626c7d,
      metalness: 0.88,
      roughness: 0.28,
      roughnessMap: steelTex,
      bumpMap: steelTex,
      bumpScale: 0.014,
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      map: steelTex,
      color: 0xc8a156,
      metalness: 0.9,
      roughness: 0.26,
      roughnessMap: steelTex,
    });
    const capeTex = createCapeTrimTexture('#1f2c28', '#a68952', 'geometric');
    const warCapeMat = new THREE.MeshPhysicalMaterial({
      map: capeTex,
      color: 0xffffff,
      metalness: 0.0,
      roughness: 0.88,
      sheen: 0.45,
      bumpMap: capeTex,
      bumpScale: 0.01,
    });
    const pulseMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(elemColor),
      emissive: new THREE.Color(elemColor),
      emissiveIntensity: 0.9,
      roughness: 0.18,
    });
    emissiveMats.push(pulseMat);

    // 1. Mid Layer: Thick buckled leather chest baldric + waist belt buckle + hanging potion vials
    const baldricShape = new THREE.Shape();
    baldricShape.moveTo(0.36 * s.shoulderWidth, torsoH * 0.94);
    baldricShape.lineTo(0.2 * s.shoulderWidth, torsoH * 0.94);
    baldricShape.lineTo(-0.24 * s.torsoWidth, torsoH * 0.05);
    baldricShape.lineTo(-0.08 * s.torsoWidth, torsoH * 0.05);
    baldricShape.closePath();
    const baldric = makeBeveledExtrude(baldricShape, 0.44 * s.torsoWidth, mats.leatherMat, 0.01);
    baldric.position.z = 0.03;
    torsoPivot.add(baldric);

    const chestBuckle = makeBuckleClasp(brassMat, mats.leatherMat);
    chestBuckle.position.set(-0.04, torsoH * 0.45, 0.24);
    chestBuckle.rotation.z = 0.62;
    torsoPivot.add(chestBuckle);

    const waistBuckle = makeBuckleClasp(brassMat, mats.leatherMat);
    waistBuckle.position.set(0, 0.09, 0.2 * s.torsoWidth);
    pelvis.add(waistBuckle);

    // 2 small hanging oil/potion vials in a leather rack on the left hip
    const vialRack = new THREE.Group();
    vialRack.position.set(-0.26 * s.torsoWidth, 0.03, 0.1 * s.torsoWidth);
    for (const vx of [-0.032, 0.032]) {
      const vial = makeLathedHardware(
        [
          [0.018, -0.09],
          [0.022, -0.03],
          [0.012, 0.0],
          [0.014, 0.02],
        ],
        8,
        vx < 0 ? pulseMat : brassMat
      );
      vial.position.x = vx;
      vialRack.add(vial);
    }
    pelvis.add(vialRack);
    hangingDetails.push(vialRack);

    // 2. Outer Layer: 3-plate lamellar steel & brass cuirass
    for (let i = 0; i < 3; i++) {
      const yOff = torsoH * (0.34 + i * 0.18);
      const w = (0.32 + i * 0.045) * s.torsoWidth;
      const rib = new THREE.Shape();
      rib.moveTo(-w, yOff + 0.1);
      rib.lineTo(w, yOff + 0.1);
      rib.lineTo(w * 0.86, yOff - 0.035);
      rib.lineTo(-w * 0.86, yOff - 0.035);
      rib.closePath();
      const plate = makeBeveledExtrude(rib, 0.08, i === 1 ? brassMat : brushedSteelMat, 0.014);
      plate.position.z = 0.21 + i * 0.01;
      torsoPivot.add(plate);
    }

    // Asymmetric Lead Pauldron: 3 overlapping brushed brass/steel lames (Image 1!)
    for (let i = 0; i < 3; i++) {
      const pShape = new THREE.Shape();
      pShape.moveTo(-0.18, 0.09 - i * 0.09);
      pShape.lineTo(0.05, 0.21 - i * 0.09);
      pShape.lineTo(0.32 * s.armThickness, -0.05 - i * 0.09);
      pShape.lineTo(0.2 * s.armThickness, -0.17 - i * 0.09);
      pShape.lineTo(-0.08, -0.1 - i * 0.09);
      pShape.closePath();
      const lame = makeBeveledExtrude(
        pShape,
        (0.34 - i * 0.03) * s.armThickness,
        i === 0 ? brassMat : brushedSteelMat,
        0.014
      );
      lame.position.set(0.03 + i * 0.02, 0.03, 0);
      shoulderR.add(lame);
    }

    // Minimal leather shoulder strap & cuff on off-hand arm
    const offCap = new THREE.Mesh(
      new THREE.TorusGeometry(0.12 * s.armThickness, 0.024, 6, 12),
      mats.leatherMat
    );
    offCap.rotation.z = 0.4;
    ctx.shoulderL.add(offCap);

    // Heavy beveled steel gauntlets & knee/shin greave straps with buckles
    for (const kGroup of [kneeR, kneeL]) {
      const greave = new THREE.Shape();
      greave.moveTo(-0.078 * s.legThickness, -0.09);
      greave.lineTo(0.078 * s.legThickness, -0.09);
      greave.lineTo(0.055 * s.legThickness, -legLen * 0.86);
      greave.lineTo(-0.055 * s.legThickness, -legLen * 0.86);
      greave.closePath();
      const gMesh = makeBeveledExtrude(greave, 0.055, brassMat, 0.01);
      gMesh.position.z = 0.115 * s.legThickness;
      kGroup.add(gMesh);

      for (const strapY of [-legLen * 0.28, -legLen * 0.62]) {
        const strap = new THREE.Mesh(
          new THREE.TorusGeometry(0.112 * s.legThickness, 0.015, 6, 12),
          mats.leatherMat
        );
        strap.rotation.x = Math.PI * 0.5;
        strap.position.y = strapY;
        kGroup.add(strap);
      }
    }

    // Lead-thigh buckled garter + brass tasset
    const thighTasset = new THREE.Shape();
    thighTasset.moveTo(-0.095 * s.legThickness, -0.06);
    thighTasset.lineTo(0.095 * s.legThickness, -0.06);
    thighTasset.lineTo(0.07 * s.legThickness, -0.44);
    thighTasset.lineTo(-0.07 * s.legThickness, -0.44);
    thighTasset.closePath();
    const tMesh = makeBeveledExtrude(thighTasset, 0.06, brushedSteelMat, 0.01);
    tMesh.position.z = 0.155 * s.legThickness;
    hipR.add(tMesh);

    // 3. Frayed asymmetric war-cape pinned to lead shoulder with brass clasp
    const clasp = makeLathedHardware([[0.04, -0.01], [0.048, 0.01], [0.015, 0.02]], 10, brassMat);
    clasp.rotation.x = Math.PI * 0.5;
    clasp.position.set(0.2 * s.shoulderWidth, torsoH * 0.94, -0.12);
    torsoPivot.add(clasp);

    const knightCapeAnchor = new THREE.Group();
    knightCapeAnchor.position.set(0.12 * s.shoulderWidth, 0, -0.02);
    capeGroup.add(knightCapeAnchor);
    buildMultiSegmentCloth(knightCapeAnchor, capeSegments, warCapeMat, brassMat, {
      segCount: 4,
      segLen: 0.36,
      baseWidth: 0.38,
      taper: 0.08,
      frayedTip: true,
      asymmetricTiltZ: 0.14,
    });

    addRoleDetailedArmorPass(ctx, brushedSteelMat, brassMat, pulseMat);
    return true;
  }

  if (build.role === 'maharathi_warrior') {
    const elemCol = new THREE.Color(elemColor);
    const goldTex = createWeatheredMetalTexture('#e4b53c', '#9c6f18');
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#eab83c'),
      map: goldTex,
      roughnessMap: goldTex,
      bumpMap: goldTex,
      bumpScale: 0.014,
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.35,
    });
    const sunCrestMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ffe07a'),
      emissive: new THREE.Color('#ffaa1d'),
      emissiveIntensity: 0.42,
      metalness: 0.9,
      roughness: 0.16,
    });

    const obsidianHairMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#141115'),
      metalness: 0.06,
      roughness: 0.72,
    });

    const crimsonSilkMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c81418'),
      metalness: 0.0,
      roughness: 0.72,
      sheen: 0.65,
      sheenColor: new THREE.Color('#ff5544'),
      side: THREE.DoubleSide,
    });

    const mahaEmissiveMat = new THREE.MeshPhysicalMaterial({
      color: elemCol,
      emissive: elemCol,
      emissiveIntensity: 2.35,
      roughness: 0.2,
      metalness: 0.1,
    });
    emissiveMats.push(mahaEmissiveMat);

    // 1. Mid Layer: Diagonal quiver shoulder-strap + thick draped crimson dhoti waist belt & center knot
    const strapShape = new THREE.Shape();
    strapShape.moveTo(0.32 * s.shoulderWidth, torsoH * 0.94);
    strapShape.lineTo(0.22 * s.shoulderWidth, torsoH * 0.94);
    strapShape.lineTo(-0.3 * s.torsoWidth, torsoH * 0.06);
    strapShape.lineTo(-0.2 * s.torsoWidth, torsoH * 0.04);
    strapShape.closePath();
    const quiverStrap = makeBeveledExtrude(strapShape, 0.44 * s.torsoWidth, mats.leatherMat, 0.008);
    quiverStrap.position.z = 0.045;
    torsoPivot.add(quiverStrap);

    const waistWrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.245 * s.torsoWidth, 0.275 * s.torsoWidth, 0.16, 16),
      crimsonSilkMat
    );
    waistWrap.scale.set(1.06, 1, 0.78);
    waistWrap.position.y = 0.04;
    pelvis.add(waistWrap);

    // Crimson dhoti front gathered waist knot + gold-trimmed sash tails
    const waistKnot = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), crimsonSilkMat);
    waistKnot.scale.set(1.15, 0.95, 0.85);
    waistKnot.position.set(0, 0.055, 0.225 * s.torsoWidth);
    pelvis.add(waistKnot);

    for (const [side, len] of [[-1, 0.44], [1, 0.36]] as const) {
      const dhotiFlap = new THREE.Shape();
      dhotiFlap.moveTo(-0.14, 0);
      dhotiFlap.lineTo(0.14, 0);
      dhotiFlap.lineTo(0.12, -len);
      dhotiFlap.lineTo(-0.12, -len * 0.94);
      dhotiFlap.closePath();
      const flapMesh = makeBeveledExtrude(dhotiFlap, 0.05, crimsonSilkMat, 0.008);
      flapMesh.position.set(side * 0.23 * s.torsoWidth, 0.0, 0.08);
      flapMesh.rotation.z = side * -0.14;
      pelvis.add(flapMesh);
    }

    // Center cascading crimson front dhoti drape with gold border
    const centerDhoti = new THREE.Shape();
    centerDhoti.moveTo(-0.12, 0.02);
    centerDhoti.lineTo(0.12, 0.02);
    centerDhoti.lineTo(0.08, -0.46);
    centerDhoti.lineTo(0, -0.52);
    centerDhoti.lineTo(-0.08, -0.46);
    centerDhoti.closePath();
    const cdMesh = makeBeveledExtrude(centerDhoti, 0.04, crimsonSilkMat, 0.006);
    cdMesh.position.set(0, 0, 0.215 * s.torsoWidth);
    pelvis.add(cdMesh);

    // Hanging golden bell + temple charm at waist belt
    const bellAnchor = new THREE.Group();
    bellAnchor.position.set(-0.27 * s.torsoWidth, 0.02, 0.11);
    const bellBody = makeLathedHardware(
      [[0.008, 0.02], [0.022, 0.0], [0.032, -0.045], [0.048, -0.09], [0.022, -0.09], [0.014, -0.11]],
      12,
      goldMat
    );
    bellAnchor.add(bellBody);
    const prayerTag = makeHangingTag(crimsonSilkMat, goldMat, goldMat);
    prayerTag.position.set(0.055, -0.01, -0.02);
    prayerTag.scale.setScalar(0.95);
    bellAnchor.add(prayerTag);
    pelvis.add(bellAnchor);
    hangingDetails.push(bellAnchor);

    // 2. Outer Layer: Full Sculpted Anatomical Solar Gold Kavacha Breastplate + Sunburst Crest + Backplate
    const fullKavacha = new THREE.Shape();
    fullKavacha.moveTo(-0.34 * s.shoulderWidth, torsoH * 0.92);
    fullKavacha.lineTo(0.34 * s.shoulderWidth, torsoH * 0.92);
    fullKavacha.lineTo(0.27 * s.torsoWidth, torsoH * 0.42);
    fullKavacha.lineTo(0.22 * s.torsoWidth, torsoH * 0.08);
    fullKavacha.lineTo(-0.22 * s.torsoWidth, torsoH * 0.08);
    fullKavacha.lineTo(-0.27 * s.torsoWidth, torsoH * 0.42);
    fullKavacha.closePath();
    const kavaMesh = makeBeveledExtrude(fullKavacha, 0.09, goldMat, 0.018);
    kavaMesh.position.z = 0.2;
    torsoPivot.add(kavaMesh);

    const kavaBack = makeBeveledExtrude(fullKavacha, 0.07, goldMat, 0.014);
    kavaBack.position.z = -0.185;
    torsoPivot.add(kavaBack);

    // Sculpted Pectoral & 6-Pack Abdominal Anatomical Plates on chest front
    for (const side of [-1, 1] as const) {
      const pec = makeBeveledExtrude(
        new THREE.Shape().moveTo(0, torsoH * 0.56).lineTo(side * 0.25 * s.shoulderWidth, torsoH * 0.58).lineTo(side * 0.23 * s.shoulderWidth, torsoH * 0.84).lineTo(side * 0.03, torsoH * 0.82),
        0.04,
        sunCrestMat,
        0.012
      );
      pec.position.z = 0.245;
      torsoPivot.add(pec);
    }
    for (let row = 0; row < 3; row++) {
      for (const side of [-1, 1] as const) {
        const ay = torsoH * (0.43 - row * 0.115);
        const abPlate = makeBeveledExtrude(
          new THREE.Shape().moveTo(side * 0.015, ay + 0.04).lineTo(side * 0.13 * s.torsoWidth, ay + 0.035).lineTo(side * 0.12 * s.torsoWidth, ay - 0.04).lineTo(side * 0.015, ay - 0.035),
          0.035,
          goldMat,
          0.009
        );
        abPlate.position.z = 0.246;
        torsoPivot.add(abPlate);
      }
    }

    // Radiant Solar Sunburst Emblem embossed across upper chest sternum
    const sunDisk = makeLathedHardware(
      [[0.075, -0.01], [0.078, 0.015], [0.025, 0.036]],
      14,
      sunCrestMat
    );
    sunDisk.rotation.x = Math.PI * 0.5;
    sunDisk.position.set(0, torsoH * 0.72, 0.268);
    torsoPivot.add(sunDisk);
    for (let ray = -2; ray <= 2; ray++) {
      const ang = ray * 0.42;
      const rayMesh = makeBeveledExtrude(
        new THREE.Shape().moveTo(-0.016, 0).lineTo(0.016, 0).lineTo(0.008, 0.18).lineTo(-0.008, 0.18),
        0.02,
        sunCrestMat,
        0.003
      );
      rayMesh.position.set(0, torsoH * 0.72, 0.27);
      rayMesh.rotation.z = ang;
      torsoPivot.add(rayMesh);
    }

    // 3. Ornate Golden Bajubandh Upper Armlets (exposing muscular bronze arms!) + Flared Wrist Bracelets
    for (const [shGrp, elGrp] of [[ctx.shoulderR, ctx.elbowR], [ctx.shoulderL, ctx.elbowL]] as const) {
      for (const bandY of [-0.14, -0.19]) {
        const bajubandh = new THREE.Mesh(
          new THREE.TorusGeometry(0.116 * s.armThickness, 0.019, 8, 16),
          bandY > -0.16 ? sunCrestMat : goldMat
        );
        bajubandh.rotation.x = Math.PI * 0.5;
        bajubandh.position.y = bandY;
        shGrp.add(bajubandh);
      }
      const armletCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.032, 0), sunCrestMat);
      armletCrest.position.set(0, -0.125, 0.115 * s.armThickness);
      shGrp.add(armletCrest);

      // Flared ornate carved wrist cuff/bracelet with pointed finial tips
      const wristBand = makeLathedHardware(
        [
          [0.095 * s.armThickness, -0.4],
          [0.105 * s.armThickness, -0.32],
          [0.128 * s.armThickness, -0.22],
          [0.102 * s.armThickness, -0.22],
        ],
        12,
        goldMat
      );
      elGrp.add(wristBand);

      const wristWing = makeBeveledExtrude(
        new THREE.Shape().moveTo(-0.045, -0.36).lineTo(0.045, -0.36).lineTo(0.02, -0.14).lineTo(-0.02, -0.14),
        0.028,
        sunCrestMat,
        0.006
      );
      wristWing.position.z = 0.108 * s.armThickness;
      elGrp.add(wristWing);
    }

    // Golden knee bands & shin guards underneath Crimson Royal Dhoti
    for (const kGroup of [kneeR, kneeL]) {
      const kneeTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.104 * s.legThickness, 0.018, 8, 14),
        goldMat
      );
      kneeTrim.rotation.x = Math.PI * 0.5;
      kGroup.add(kneeTrim);

      const shin = new THREE.Shape();
      shin.moveTo(-0.068 * s.legThickness, -0.08);
      shin.lineTo(0.068 * s.legThickness, -0.08);
      shin.lineTo(0.045 * s.legThickness, -legLen * 0.84);
      shin.lineTo(-0.045 * s.legThickness, -legLen * 0.84);
      shin.closePath();
      const sMesh = makeBeveledExtrude(shin, 0.046, goldMat, 0.009);
      sMesh.position.z = 0.102 * s.legThickness;
      kGroup.add(sMesh);
    }

    // 4. Head Signature: Long Sweeping Black Warrior Locks + Glowing Golden Surya Tilak (no boxy crown!)
    for (const [side, rotY] of [[-1, -0.35], [1, 0.35]] as const) {
      const lockShape = new THREE.Shape();
      lockShape.moveTo(0, headR * 1.85);
      lockShape.quadraticCurveTo(side * headR * 1.45, headR * 1.35, side * headR * 1.28, headR * 0.15);
      lockShape.lineTo(side * headR * 0.72, headR * 0.45);
      lockShape.lineTo(side * headR * 0.82, headR * 1.55);
      lockShape.closePath();
      const lockMesh = makeBeveledExtrude(lockShape, headR * 0.9, obsidianHairMat, 0.015);
      lockMesh.position.set(0, 0, -headR * 0.25);
      lockMesh.rotation.y = rotY;
      headPivot.add(lockMesh);
    }
    const backMane = makeBeveledExtrude(
      new THREE.Shape().moveTo(-headR * 0.95, headR * 1.9).lineTo(headR * 0.95, headR * 1.9).lineTo(headR * 1.15, headR * 0.05).lineTo(-headR * 1.15, headR * 0.05),
      0.14,
      obsidianHairMat,
      0.014
    );
    backMane.position.set(0, 0, -headR * 0.92);
    headPivot.add(backMane);

    // 5. Golden Shoulder Quiver with Feathered Arrows rising cleanly past right shoulder!
    const quiverGrp = new THREE.Group();
    quiverGrp.position.set(0.24 * s.shoulderWidth, torsoH * 1.0, -0.17);
    quiverGrp.rotation.z = -0.44;
    const quiverTube = makeLathedHardware(
      [[0.042, -0.28], [0.056, 0.08], [0.068, 0.12], [0.05, 0.12]],
      12,
      mats.leatherMat
    );
    const quiverRim = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 6, 12), goldMat);
    quiverRim.rotation.x = Math.PI * 0.5;
    quiverRim.position.y = 0.11;
    quiverGrp.add(quiverTube, quiverRim);
    for (const [ax, az, rz] of [[-0.028, 0.015, 0.12], [0, -0.015, 0], [0.028, 0.015, -0.12]] as const) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.44, 6), goldMat);
      shaft.position.set(ax, 0.28, az);
      shaft.rotation.z = rz;
      const fletch = makeBeveledExtrude(
        new THREE.Shape().moveTo(-0.032, 0).lineTo(0.032, 0).lineTo(0.042, 0.16).lineTo(-0.042, 0.16),
        0.012,
        obsidianHairMat,
        0.002
      );
      fletch.position.set(ax, 0.4, az);
      fletch.rotation.z = rz;
      quiverGrp.add(shaft, fletch);
    }
    torsoPivot.add(quiverGrp);

    // 6. Back-Mounted Radiant Chakram Halo + Vivid Crimson Royal Mantle Cape!
    const haloGroup = new THREE.Group();
    haloGroup.position.set(0.08, torsoH * 0.72, -0.26);
    haloGroup.rotation.z = -0.14;
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.022, 8, 28), goldMat);
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.014, 6, 12), sunCrestMat);
    haloGroup.add(outerRing, innerRing);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), mahaEmissiveMat);
      node.position.set(Math.cos(ang) * 0.36, Math.sin(ang) * 0.36, 0);
      haloGroup.add(node);
    }
    torsoPivot.add(haloGroup);
    ctx.onMaharathiHalo?.(haloGroup);

    const mahaCapeAnchor = new THREE.Group();
    mahaCapeAnchor.position.set(0, 0.05, -0.02);
    capeGroup.add(mahaCapeAnchor);
    buildMultiSegmentCloth(mahaCapeAnchor, capeSegments, crimsonSilkMat, goldMat, {
      segCount: 4,
      segLen: 0.39,
      baseWidth: 0.62,
      taper: -0.05,
      frayedTip: false,
      asymmetricTiltZ: 0.04,
    });

    return true;
  }

  if (build.role === 'mecha_gunner') {
    const elemCol = new THREE.Color(elemColor);
    const gunmetalTex = createWeatheredMetalTexture('#3a4252', '#7e8fa8');
    const gunmetalMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#4b5568'),
      map: gunmetalTex,
      roughnessMap: gunmetalTex,
      bumpMap: gunmetalTex,
      bumpScale: 0.014,
      metalness: 0.84,
      roughness: 0.3,
    });

    const slateTex = createWeatheredMetalTexture('#7c8da6', '#3c4557');
    const slateArmorMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#7f90aa'),
      map: slateTex,
      roughnessMap: slateTex,
      bumpMap: slateTex,
      bumpScale: 0.012,
      metalness: 0.82,
      roughness: 0.32,
    });

    const corduraMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#20242c'),
      metalness: 0.08,
      roughness: 0.68,
    });

    const tacClothTex = createCapeTrimTexture('#1a1e26', '#6b7a8f', 'tactical');
    const tacClothMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ffffff'),
      map: tacClothTex,
      bumpMap: tacClothTex,
      bumpScale: 0.01,
      metalness: 0.0,
      roughness: 0.84,
      sheen: 0.35,
      side: THREE.DoubleSide,
    });

    const mechaGlowMat = new THREE.MeshPhysicalMaterial({
      color: elemCol,
      emissive: elemCol,
      emissiveIntensity: 2.35,
      roughness: 0.18,
      metalness: 0.1,
    });
    emissiveMats.push(mechaGlowMat);

    // 1. Mid Layer: Tactical webbing chest harness + 3 spare rail-capacitors in leather loops + thigh holster strap
    const harnessStrap = new THREE.Shape();
    harnessStrap.moveTo(0.32 * s.shoulderWidth, torsoH * 0.94);
    harnessStrap.lineTo(0.18 * s.shoulderWidth, torsoH * 0.94);
    harnessStrap.lineTo(-0.3 * s.torsoWidth, torsoH * 0.06);
    harnessStrap.lineTo(-0.16 * s.torsoWidth, torsoH * 0.06);
    harnessStrap.closePath();
    const strapMesh = makeBeveledExtrude(harnessStrap, 0.44 * s.torsoWidth, corduraMat, 0.008);
    strapMesh.position.z = 0.035;
    torsoPivot.add(strapMesh);

    const tacBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.245 * s.torsoWidth, 0.255 * s.torsoWidth, 0.12, 14),
      corduraMat
    );
    tacBelt.scale.set(1.06, 1, 0.78);
    tacBelt.position.y = 0.04;
    pelvis.add(tacBelt);

    const beltBuckle = makeBuckleClasp(slateArmorMat, corduraMat);
    beltBuckle.position.set(0, 0.04, 0.215 * s.torsoWidth);
    pelvis.add(beltBuckle);

    // Signature Detail 2: 3 cylindrical belt-mounted spare rail-capacitors
    const capRack = new THREE.Group();
    capRack.position.set(-0.26 * s.torsoWidth, 0.04, 0.12);
    for (let i = 0; i < 3; i++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 10), corduraMat);
      loop.rotation.x = Math.PI * 0.5;
      loop.position.set(0, 0.01, -0.055 + i * 0.055);
      capRack.add(loop);

      const cell = makeLathedHardware(
        [[0.018, -0.065], [0.022, -0.045], [0.022, 0.045], [0.014, 0.06]],
        10,
        i === 1 ? mechaGlowMat : slateArmorMat
      );
      cell.position.set(0, -0.005, -0.055 + i * 0.055);
      capRack.add(cell);
    }
    pelvis.add(capRack);

    // Thigh holster strap on off-hand leg
    const holsterStrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.165 * s.legThickness, 0.018, 6, 14),
      corduraMat
    );
    holsterStrap.rotation.x = Math.PI * 0.5;
    holsterStrap.position.y = -legLen * 0.42;
    ctx.hipL.add(holsterStrap);
    const holsterPod = makeLeatherPouch(corduraMat, slateArmorMat);
    holsterPod.position.set(-0.18 * s.legThickness, -legLen * 0.44, 0.02);
    ctx.hipL.add(holsterPod);

    // 2. Outer Layer: Beveled exo-chassis chest rig + telemetry bar
    const chestRig = new THREE.Shape();
    chestRig.moveTo(-0.34 * s.torsoWidth, torsoH * 0.85);
    chestRig.lineTo(0.34 * s.torsoWidth, torsoH * 0.85);
    chestRig.lineTo(0.28 * s.torsoWidth, torsoH * 0.44);
    chestRig.lineTo(0, torsoH * 0.34);
    chestRig.lineTo(-0.28 * s.torsoWidth, torsoH * 0.44);
    chestRig.closePath();
    const rigMesh = makeBeveledExtrude(chestRig, 0.11, gunmetalMat, 0.018);
    rigMesh.position.z = 0.21;
    torsoPivot.add(rigMesh);

    const hudSlot = new THREE.Shape();
    hudSlot.moveTo(-0.16, -0.024);
    hudSlot.lineTo(0.16, -0.024);
    hudSlot.lineTo(0.14, 0.024);
    hudSlot.lineTo(-0.14, 0.024);
    hudSlot.closePath();
    const hudBar = makeBeveledExtrude(hudSlot, 0.025, mechaGlowMat, 0.004);
    hudBar.position.set(0.03, torsoH * 0.72, 0.268);
    torsoPivot.add(hudBar);

    // Oversized Asymmetric Recoil Pauldron (side = 1) vs Sleek Off-Hand Servo Mount
    const recoilShape = new THREE.Shape();
    recoilShape.moveTo(-0.16, 0.14);
    recoilShape.lineTo(0.08, 0.23);
    recoilShape.lineTo(0.34 * s.armThickness, 0.02);
    recoilShape.lineTo(0.26 * s.armThickness, -0.18);
    recoilShape.lineTo(-0.12, -0.12);
    recoilShape.closePath();
    const recoilMain = makeBeveledExtrude(recoilShape, 0.32 * s.armThickness, slateArmorMat, 0.016);
    recoilMain.position.set(0.05, 0.02, 0);
    shoulderR.add(recoilMain);

    const recoilVent = new THREE.Mesh(
      new THREE.TorusGeometry(0.11 * s.armThickness, 0.014, 6, 12),
      mechaGlowMat
    );
    recoilVent.rotation.y = Math.PI * 0.5;
    recoilVent.position.set(0.2 * s.armThickness, 0.02, 0);
    shoulderR.add(recoilVent);

    const offCap = makeBeveledExtrude(
      new THREE.Shape().moveTo(-0.08, 0.05).lineTo(0.08, 0.09).lineTo(0.14, -0.08).lineTo(-0.09, -0.08),
      0.2 * s.armThickness,
      gunmetalMat,
      0.01
    );
    ctx.shoulderL.add(offCap);

    // Forearm stabilizer brace on gun-arm + articulated servo shin greaves
    const stabShape = new THREE.Shape();
    stabShape.moveTo(-0.075 * s.armThickness, -0.06);
    stabShape.lineTo(0.075 * s.armThickness, -0.06);
    stabShape.lineTo(0.065 * s.armThickness, -0.4);
    stabShape.lineTo(-0.065 * s.armThickness, -0.4);
    stabShape.closePath();
    const stabBrace = makeBeveledExtrude(stabShape, 0.075, slateArmorMat, 0.012);
    stabBrace.position.set(0.04, 0, 0.09 * s.armThickness);
    elbowR.add(stabBrace);

    for (const kGroup of [kneeR, kneeL]) {
      const servoGreave = new THREE.Shape();
      servoGreave.moveTo(-0.078 * s.legThickness, -0.08);
      servoGreave.lineTo(0.078 * s.legThickness, -0.08);
      servoGreave.lineTo(0.058 * s.legThickness, -legLen * 0.85);
      servoGreave.lineTo(-0.058 * s.legThickness, -legLen * 0.85);
      servoGreave.closePath();
      const sg = makeBeveledExtrude(servoGreave, 0.065, gunmetalMat, 0.01);
      sg.position.z = 0.115 * s.legThickness;
      kGroup.add(sg);
    }

    // 3. Twin Dorsal Jetpack Pods + Thruster Flaming Cones (wired to ctx.onJetFlames!)
    const flames: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const pod = makeLathedHardware(
        [
          [0.068, -0.24],
          [0.11, 0],
          [0.09, 0.22],
          [0.038, 0.27],
        ],
        12,
        side === 1 ? slateArmorMat : gunmetalMat
      );
      pod.position.set(side * 0.18, torsoH * 0.62, -0.25);
      pod.rotation.z = side * -0.17;
      torsoPivot.add(pod);

      const exhaust = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 8), mechaGlowMat);
      exhaust.position.set(side * 0.22, torsoH * 0.28, -0.25);
      exhaust.rotation.x = Math.PI;
      torsoPivot.add(exhaust);
      flames.push(exhaust);
    }
    ctx.onJetFlames?.(flames);

    // Signature Detail 1: Hanging braided comms-tag / flight-ribbon streamer clipped beneath left thruster pod
    const ribbonAnchor = new THREE.Group();
    ribbonAnchor.position.set(-0.22, torsoH * 0.42, -0.24);
    const ribbonTag = makeHangingTag(tacClothMat, slateArmorMat, mechaGlowMat);
    ribbonTag.scale.set(1.15, 1.35, 1);
    ribbonAnchor.add(ribbonTag);
    torsoPivot.add(ribbonAnchor);
    hangingDetails.push(ribbonAnchor);

    // Signature Detail 3: Asymmetric Targeting Antenna & Monocle Visor over right eye
    const antFin = makeBeveledExtrude(
      new THREE.Shape()
        .moveTo(-0.03, headR * 1.2)
        .lineTo(0.01, headR * 2.65)
        .lineTo(0.09, headR * 1.45),
      0.03,
      slateArmorMat,
      0.004
    );
    antFin.position.set(headR * 0.85, 0, -0.02);
    antFin.rotation.y = Math.PI * 0.5;
    headPivot.add(antFin);

    const antTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), mechaGlowMat);
    antTip.position.set(headR * 0.86, headR * 2.65, -0.02);
    headPivot.add(antTip);

    const monocleHousing = makeLathedHardware(
      [[0.048, -0.02], [0.052, 0.01], [0.035, 0.035]],
      10,
      slateArmorMat
    );
    monocleHousing.rotation.x = Math.PI * 0.5;
    monocleHousing.position.set(headR * 0.38, headR * 1.08, headR * 0.88);
    headPivot.add(monocleHousing);

    const monocleLens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), mechaGlowMat);
    monocleLens.rotation.x = Math.PI * 0.5;
    monocleLens.position.set(headR * 0.38, headR * 1.08, headR * 0.91);
    headPivot.add(monocleLens);

    // 4. Multi-segment Asymmetric Tactical Half-Cape / Wind-Scarf
    const mechaCapeAnchor = new THREE.Group();
    mechaCapeAnchor.position.set(-0.14 * s.shoulderWidth, -0.02, -0.04);
    capeGroup.add(mechaCapeAnchor);
    buildMultiSegmentCloth(mechaCapeAnchor, capeSegments, tacClothMat, slateArmorMat, {
      segCount: 4,
      segLen: 0.33,
      baseWidth: 0.24,
      taper: -0.02,
      frayedTip: true,
      asymmetricTiltZ: -0.22,
    });

    addRoleDetailedArmorPass(ctx, gunmetalMat, slateArmorMat, mechaGlowMat);
    return true;
  }

  if (build.role === 'asura_titan') {
    const elemCol = new THREE.Color(elemColor);
    const ironTex = createWeatheredMetalTexture('#35242d', '#8c3144');
    const obsidianIronMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#4a2f3d'),
      map: ironTex,
      roughnessMap: ironTex,
      bumpMap: ironTex,
      bumpScale: 0.018,
      metalness: 0.78,
      roughness: 0.34,
    });

    const boneTex = createWeatheredMetalTexture('#b89a90', '#5a2b36');
    const boneSteelMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#bfa49b'),
      map: boneTex,
      roughnessMap: boneTex,
      bumpMap: boneTex,
      bumpScale: 0.016,
      metalness: 0.65,
      roughness: 0.36,
    });

    const crimsonIronMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#b02b40'),
      map: ironTex,
      roughnessMap: ironTex,
      metalness: 0.76,
      roughness: 0.32,
    });

    const warClothTex = createCapeTrimTexture('#161218', '#8a2030', 'crimson_band');
    const warClothMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ffffff'),
      map: warClothTex,
      bumpMap: warClothTex,
      bumpScale: 0.014,
      metalness: 0.0,
      roughness: 0.88,
      sheen: 0.4,
      side: THREE.DoubleSide,
    });

    const asuraGlowMat = new THREE.MeshPhysicalMaterial({
      color: elemCol,
      emissive: elemCol,
      emissiveIntensity: 2.35,
      roughness: 0.18,
      metalness: 0.1,
    });
    emissiveMats.push(asuraGlowMat);

    // 1. Mid Layer: demon buckle + hanging bronze bells & demon-seal prayer tags + thigh straps
    const skullClasp = makeLathedHardware(
      [[0.095, -0.02], [0.105, 0.015], [0.04, 0.045]],
      10,
      crimsonIronMat
    );
    skullClasp.rotation.x = Math.PI * 0.5;
    skullClasp.position.set(0, 0.05, 0.21 * s.torsoWidth);
    pelvis.add(skullClasp);

    // Signature Detail 2: Hanging bronze bell & demon-seal prayer tags dangling from waist cord
    for (const [side, xOff] of [[-1, -0.25], [1, 0.25]] as const) {
      const charmAnchor = new THREE.Group();
      charmAnchor.position.set(xOff * s.torsoWidth, 0.02, 0.11);
      const sealTag = makeHangingTag(warClothMat, mats.leatherMat, crimsonIronMat);
      sealTag.scale.set(1.15, 1.25, 1);
      charmAnchor.add(sealTag);

      if (side === -1) {
        const fangBell = makeLathedHardware(
          [[0.01, 0.01], [0.03, -0.04], [0.044, -0.09], [0.018, -0.09], [0.012, -0.115]],
          10,
          boneSteelMat
        );
        fangBell.position.set(-0.055, 0, -0.02);
        charmAnchor.add(fangBell);
      }
      pelvis.add(charmAnchor);
      hangingDetails.push(charmAnchor);
    }

    // Thick buckled thigh straps
    for (const hGroup of [ctx.hipR, ctx.hipL]) {
      const thighStrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.175 * s.legThickness, 0.022, 6, 14),
        mats.leatherMat
      );
      thighStrap.rotation.x = Math.PI * 0.5;
      thighStrap.position.y = -legLen * 0.45;
      hGroup.add(thighStrap);
    }

    // Asymmetric hip kama tasset panels
    for (const [side, hLen] of [[-1, 0.36], [1, 0.24]] as const) {
      const kama = new THREE.Shape();
      kama.moveTo(-0.11, 0);
      kama.lineTo(0.11, 0);
      kama.lineTo(0.08, -hLen);
      kama.lineTo(0.02, -hLen * 0.8);
      kama.lineTo(-0.09, -hLen);
      kama.closePath();
      const kMesh = makeBeveledExtrude(kama, 0.04, warClothMat, 0.006);
      kMesh.position.set(side * 0.25 * s.torsoWidth, 0.0, 0.05);
      kMesh.rotation.z = side * -0.16;
      pelvis.add(kMesh);
    }

    // 2. Outer Layer: Notched obsidian chest collar + Signature Detail 1: Bone-like ribbed asymmetric shoulder guard (side = 1)
    const chestCollar = new THREE.Shape();
    chestCollar.moveTo(-0.36 * s.shoulderWidth, torsoH * 0.94);
    chestCollar.lineTo(-0.14 * s.torsoWidth, torsoH * 0.72);
    chestCollar.lineTo(0.14 * s.torsoWidth, torsoH * 0.72);
    chestCollar.lineTo(0.38 * s.shoulderWidth, torsoH * 0.96);
    chestCollar.lineTo(0.32 * s.torsoWidth, torsoH * 0.52);
    chestCollar.lineTo(0, torsoH * 0.38);
    chestCollar.lineTo(-0.32 * s.torsoWidth, torsoH * 0.52);
    chestCollar.closePath();
    const collarMesh = makeBeveledExtrude(chestCollar, 0.11, obsidianIronMat, 0.018);
    collarMesh.position.z = 0.21;
    torsoPivot.add(collarMesh);

    // Bone-like stacked ribbed arches over lead shoulder (Image 2 stylized ribbed plates!)
    for (let rib = 0; rib < 4; rib++) {
      const ribShape = new THREE.Shape();
      const scale = 1 - rib * 0.14;
      ribShape.moveTo(-0.14 * scale, 0.12);
      ribShape.quadraticCurveTo(0.06, 0.28 * scale, 0.32 * s.armThickness * scale, 0.04);
      ribShape.lineTo(0.24 * s.armThickness * scale, -0.14 * scale);
      ribShape.quadraticCurveTo(0.02, 0.06 * scale, -0.1 * scale, -0.08 * scale);
      ribShape.closePath();
      const ribMesh = makeBeveledExtrude(ribShape, 0.26 * s.armThickness * scale, rib % 2 === 0 ? boneSteelMat : crimsonIronMat, 0.014);
      ribMesh.position.set(0.04 + rib * 0.035, 0.06 - rib * 0.075, 0);
      ribMesh.rotation.z = -0.18 * rib;
      shoulderR.add(ribMesh);

      if (rib < 2) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.22, 6), boneSteelMat);
        spike.position.set(0.16 * s.armThickness, 0.2 - rib * 0.1, 0);
        spike.rotation.z = -0.6 - rib * 0.28;
        shoulderR.add(spike);
      }
    }

    // Off-hand scarred wrap & dark iron ring
    const offIronRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.135 * s.armThickness, 0.024, 8, 14),
      obsidianIronMat
    );
    offIronRing.rotation.z = 0.38;
    ctx.shoulderL.add(offIronRing);

    // Spiked gauntlets & heavy shin greaves
    for (const [eGroup, side] of [[elbowR, 1], [elbowL, -1]] as const) {
      const gauntShape = new THREE.Shape();
      gauntShape.moveTo(-0.08 * s.armThickness, -0.06);
      gauntShape.lineTo(0.08 * s.armThickness, -0.06);
      gauntShape.lineTo(0.068 * s.armThickness, -0.4);
      gauntShape.lineTo(-0.068 * s.armThickness, -0.4);
      gauntShape.closePath();
      const gMesh = makeBeveledExtrude(gauntShape, 0.072, obsidianIronMat, 0.012);
      gMesh.position.z = 0.095 * s.armThickness;
      eGroup.add(gMesh);

      const knuckleSpike = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.16, 5), crimsonIronMat);
      knuckleSpike.position.set(side * 0.11 * s.armThickness, -0.18, 0);
      knuckleSpike.rotation.z = side * -Math.PI * 0.5;
      eGroup.add(knuckleSpike);
    }

    for (const kGroup of [kneeR, kneeL]) {
      const greaveShape = new THREE.Shape();
      greaveShape.moveTo(-0.082 * s.legThickness, -0.08);
      greaveShape.lineTo(0.082 * s.legThickness, -0.08);
      greaveShape.lineTo(0.06 * s.legThickness, -legLen * 0.86);
      greaveShape.lineTo(-0.06 * s.legThickness, -legLen * 0.86);
      greaveShape.closePath();
      const gMesh = makeBeveledExtrude(greaveShape, 0.065, obsidianIronMat, 0.012);
      gMesh.position.z = 0.12 * s.legThickness;
      kGroup.add(gMesh);
    }

    // 3. Signature Detail 3: Swept Twin Horns tipped with pulsing elemental energy
    for (const side of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.15, headR * 1.5, 0.05),
        new THREE.Vector3(side * 0.34, headR * 2.35, 0.14),
        new THREE.Vector3(side * 0.24, headR * 3.05, -0.06),
      ]);
      headPivot.add(new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 12, 0.046, 8, false), boneSteelMat));
      const hornTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.18, 6), asuraGlowMat);
      hornTip.position.set(side * 0.24, headR * 3.1, -0.06);
      headPivot.add(hornTip);
    }

    // 4. 4 Spectral Awaken Arms (wired to FighterModel3D.asuraSpectralGroup & asuraSpectralArms!)
    const specGroup = new THREE.Group();
    specGroup.visible = false;
    const specMat = new THREE.MeshPhysicalMaterial({
      color: elemCol,
      emissive: elemCol,
      emissiveIntensity: 2.35,
      transparent: true,
      opacity: 0.68,
      roughness: 0.15,
    });
    const specArms: Array<{ shoulder: THREE.Group; elbow: THREE.Group; basePitch: number; side: -1 | 1 }> = [];
    for (const tier of [0, 1]) {
      for (const side of [-1, 1] as const) {
        const sSh = new THREE.Group();
        sSh.position.set(side * (0.46 + tier * 0.12) * s.shoulderWidth, torsoH * (0.94 - tier * 0.28), -0.18 - tier * 0.08);
        sSh.rotation.z = side * (0.45 + tier * 0.38);

        const up = makeLathedHardware(
          [[0.065, -0.46], [0.1, -0.22], [0.088, 0]],
          10,
          specMat
        );
        sSh.add(up);

        const sEl = new THREE.Group();
        sEl.position.y = -0.46;
        sSh.add(sEl);

        const low = makeLathedHardware(
          [[0.05, -0.44], [0.085, -0.22], [0.07, 0]],
          10,
          specMat
        );
        sEl.add(low);

        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 5), specMat);
        claw.position.y = -0.56;
        claw.rotation.x = Math.PI;
        sEl.add(claw);

        specGroup.add(sSh);
        specArms.push({
          shoulder: sSh,
          elbow: sEl,
          basePitch: -0.65 - tier * 0.3,
          side,
        });
      }
    }
    torsoPivot.add(specGroup);
    ctx.onAsuraSpectral?.(specGroup, specArms);

    // 5. Multi-segment Tattered War-Cape / Back Loincloth
    const asuraCapeAnchor = new THREE.Group();
    asuraCapeAnchor.position.set(0.06 * s.shoulderWidth, -0.02, -0.04);
    capeGroup.add(asuraCapeAnchor);
    buildMultiSegmentCloth(asuraCapeAnchor, capeSegments, warClothMat, crimsonIronMat, {
      segCount: 4,
      segLen: 0.36,
      baseWidth: 0.38,
      taper: 0.08,
      frayedTip: true,
      asymmetricTiltZ: 0.12,
    });

    addRoleDetailedArmorPass(ctx, obsidianIronMat, boneSteelMat, asuraGlowMat);
    return true;
  }

  if (build.role === 'arcane_weaver') {
    const elemCol = new THREE.Color(elemColor);
    const bronzeTex = createWeatheredMetalTexture('#7e59a6', '#563d6e');
    const violetBronzeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#8c6ab0'),
      map: bronzeTex,
      roughnessMap: bronzeTex,
      bumpMap: bronzeTex,
      bumpScale: 0.014,
      metalness: 0.86,
      roughness: 0.26,
    });

    const robeTex = createCapeTrimTexture('#14121d', '#6c4a8c', 'arcane');
    const velvetRobeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ffffff'),
      map: robeTex,
      bumpMap: robeTex,
      bumpScale: 0.012,
      metalness: 0.0,
      roughness: 0.86,
      sheen: 0.62,
      sheenColor: new THREE.Color('#9f7ec2'),
      side: THREE.DoubleSide,
    });

    const parchmentMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#cbb994'),
      metalness: 0.0,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });

    const arcaneGlowMat = new THREE.MeshPhysicalMaterial({
      color: elemCol,
      emissive: elemCol,
      emissiveIntensity: 2.35,
      roughness: 0.18,
      metalness: 0.1,
    });
    emissiveMats.push(arcaneGlowMat);

    // 1. Mid Layer: Asymmetric draped ceremonial stole/sash + leather scroll-belt + hip scroll-case
    const stoleShape = new THREE.Shape();
    stoleShape.moveTo(0.28 * s.shoulderWidth, torsoH * 0.92);
    stoleShape.lineTo(0.12 * s.shoulderWidth, torsoH * 0.92);
    stoleShape.lineTo(-0.34 * s.torsoWidth, -0.26);
    stoleShape.lineTo(-0.18 * s.torsoWidth, -0.32);
    stoleShape.closePath();
    const stoleMesh = makeBeveledExtrude(stoleShape, 0.42 * s.torsoWidth, velvetRobeMat, 0.008);
    stoleMesh.position.z = 0.035;
    torsoPivot.add(stoleMesh);

    const scrollBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24 * s.torsoWidth, 0.25 * s.torsoWidth, 0.1, 14),
      mats.leatherMat
    );
    scrollBelt.scale.set(1.04, 1, 0.78);
    scrollBelt.position.y = 0.04;
    pelvis.add(scrollBelt);

    const beltClasp = makeBuckleClasp(violetBronzeMat, mats.leatherMat);
    beltClasp.position.set(0, 0.04, 0.21 * s.torsoWidth);
    pelvis.add(beltClasp);

    // Left hip leather scroll-case cylinder + Signature Detail 2: hanging parchment mantra charms
    const scrollCase = makeLathedHardware(
      [[0.038, -0.14], [0.042, 0.12], [0.048, 0.14], [0.02, 0.16]],
      12,
      mats.leatherMat
    );
    scrollCase.position.set(-0.27 * s.torsoWidth, 0.0, 0.04);
    scrollCase.rotation.z = 0.35;
    pelvis.add(scrollCase);

    const charmAnchor = new THREE.Group();
    charmAnchor.position.set(-0.29 * s.torsoWidth, -0.02, 0.1);
    for (const [cx, cy] of [[-0.02, 0], [0.035, -0.03]]) {
      const mantraPaper = makeHangingTag(parchmentMat, mats.leatherMat, arcaneGlowMat);
      mantraPaper.position.set(cx, cy, 0);
      mantraPaper.scale.set(0.95, 1.25, 1);
      charmAnchor.add(mantraPaper);
    }
    pelvis.add(charmAnchor);
    hangingDetails.push(charmAnchor);

    // Pleated robe skirt drapes on pelvis (front & side panels)
    for (const [side, len] of [[-1, 0.44], [1, 0.32]] as const) {
      const skirtPanel = new THREE.Shape();
      skirtPanel.moveTo(-0.12, 0);
      skirtPanel.lineTo(0.12, 0);
      skirtPanel.lineTo(0.15, -len);
      skirtPanel.lineTo(-0.15, -len * 0.94);
      skirtPanel.closePath();
      const spMesh = makeBeveledExtrude(skirtPanel, 0.04, velvetRobeMat, 0.006);
      spMesh.position.set(side * 0.22 * s.torsoWidth, 0.01, 0.07);
      spMesh.rotation.z = side * -0.1;
      pelvis.add(spMesh);
    }

    // 2. Outer Layer: Asymmetric rune-etched violet-bronze shoulder mantle (side = 1) + wrist cuffs + shin guards
    const mantleShape = new THREE.Shape();
    mantleShape.moveTo(-0.14, 0.08);
    mantleShape.lineTo(0.06, 0.2);
    mantleShape.lineTo(0.3 * s.armThickness, -0.02);
    mantleShape.lineTo(0.2 * s.armThickness, -0.18);
    mantleShape.lineTo(-0.1, -0.1);
    mantleShape.closePath();
    const mantle = makeBeveledExtrude(mantleShape, 0.28 * s.armThickness, violetBronzeMat, 0.014);
    mantle.position.set(0.04, 0.02, 0);
    shoulderR.add(mantle);

    const offClothWrap = makeBeveledExtrude(
      new THREE.Shape().moveTo(-0.08, 0.04).lineTo(0.06, 0.09).lineTo(0.14, -0.07).lineTo(-0.08, -0.07),
      0.2 * s.armThickness,
      velvetRobeMat,
      0.008
    );
    ctx.shoulderL.add(offClothWrap);

    for (const eGroup of [elbowR, elbowL]) {
      const cuff = makeLathedHardware(
        [[0.095 * s.armThickness, -0.38], [0.115 * s.armThickness, -0.26], [0.09 * s.armThickness, -0.14]],
        12,
        violetBronzeMat
      );
      eGroup.add(cuff);
    }

    for (const kGroup of [kneeR, kneeL]) {
      const shinGuard = new THREE.Shape();
      shinGuard.moveTo(-0.068 * s.legThickness, -0.08);
      shinGuard.lineTo(0.068 * s.legThickness, -0.08);
      shinGuard.lineTo(0.046 * s.legThickness, -legLen * 0.84);
      shinGuard.lineTo(-0.046 * s.legThickness, -legLen * 0.84);
      shinGuard.closePath();
      const sgMesh = makeBeveledExtrude(shinGuard, 0.05, violetBronzeMat, 0.009);
      sgMesh.position.z = 0.115 * s.legThickness;
      kGroup.add(sgMesh);
    }

    // 3. Signature Detail 3: Deep asymmetric cowl peak shadowing brow + Glowing overhead Halo ring
    const cowlBrim = new THREE.Shape();
    cowlBrim.moveTo(-headR * 1.15, headR * 0.95);
    cowlBrim.quadraticCurveTo(0, headR * 1.85, headR * 1.2, headR * 1.15);
    cowlBrim.lineTo(headR * 0.92, headR * 1.65);
    cowlBrim.lineTo(0, headR * 2.45);
    cowlBrim.lineTo(-headR * 0.95, headR * 1.55);
    cowlBrim.closePath();
    const brimMesh = makeBeveledExtrude(cowlBrim, 0.18, velvetRobeMat, 0.01);
    brimMesh.position.set(0.02, 0, headR * 0.55);
    brimMesh.rotation.z = -0.1;
    headPivot.add(brimMesh);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.024, 8, 24), arcaneGlowMat);
    halo.rotation.x = Math.PI * 0.5;
    halo.position.y = headR * 2.52;
    headPivot.add(halo);

    // 4. Signature Detail 1: 4 orbiting carved diamond mantra talismans around torso (wired to ctx.onArcaneRunes!)
    const runeGroup = new THREE.Group();
    runeGroup.position.set(0, torsoH * 0.56, 0);
    const diamondShape = new THREE.Shape();
    diamondShape.moveTo(0, 0.15);
    diamondShape.lineTo(0.085, 0);
    diamondShape.lineTo(0, -0.15);
    diamondShape.lineTo(-0.085, 0);
    diamondShape.closePath();
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const talisman = new THREE.Group();
      const frame = makeBeveledExtrude(diamondShape, 0.026, violetBronzeMat, 0.006);
      const core = makeBeveledExtrude(diamondShape, 0.032, arcaneGlowMat, 0.003);
      core.scale.set(0.62, 0.62, 1);
      talisman.add(frame, core);
      talisman.position.set(Math.cos(ang) * 0.72, i % 2 === 0 ? 0.12 : -0.12, Math.sin(ang) * 0.72);
      talisman.rotation.y = -ang;
      runeGroup.add(talisman);
    }
    torsoPivot.add(runeGroup);
    ctx.onArcaneRunes?.(runeGroup);

    // 5. Multi-segment Draped Scholar-Cape (arcane runes border)
    const weaverCapeAnchor = new THREE.Group();
    weaverCapeAnchor.position.set(-0.08 * s.shoulderWidth, 0, -0.02);
    capeGroup.add(weaverCapeAnchor);
    buildMultiSegmentCloth(weaverCapeAnchor, capeSegments, velvetRobeMat, violetBronzeMat, {
      segCount: 4,
      segLen: 0.36,
      baseWidth: 0.36,
      taper: 0.08,
      frayedTip: true,
      asymmetricTiltZ: -0.12,
    });

    addRoleDetailedArmorPass(ctx, violetBronzeMat, parchmentMat, arcaneGlowMat);
    return true;
  }

  if (build.role === 'dual_swordist') {
    const elemCol = new THREE.Color(elemColor);
    const carbonTex = createWeatheredMetalTexture('#3b4252', '#a83468');
    const darkTitaniumMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#545f73'),
      map: carbonTex,
      roughnessMap: carbonTex,
      bumpMap: carbonTex,
      bumpScale: 0.014,
      metalness: 0.86,
      roughness: 0.28,
    });

    const crimsonSteelMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ba366c'),
      map: carbonTex,
      roughnessMap: carbonTex,
      bumpMap: carbonTex,
      bumpScale: 0.012,
      metalness: 0.84,
      roughness: 0.28,
    });

    const lacqueredLeatherMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#16141b'),
      metalness: 0.16,
      roughness: 0.48,
    });

    const cordMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#b91c1c'),
      metalness: 0.05,
      roughness: 0.72,
    });

    const scarfTex = createCapeTrimTexture('#151821', '#9b2c5c', 'crimson_band');
    const battleScarfMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#ffffff'),
      map: scarfTex,
      bumpMap: scarfTex,
      bumpScale: 0.012,
      metalness: 0.0,
      roughness: 0.84,
      sheen: 0.5,
      sheenColor: new THREE.Color('#9b2c5c'),
      side: THREE.DoubleSide,
    });

    const duelistGlowMat = new THREE.MeshPhysicalMaterial({
      color: elemCol,
      emissive: elemCol,
      emissiveIntensity: 2.35,
      roughness: 0.18,
      metalness: 0.1,
    });
    emissiveMats.push(duelistGlowMat);

    // 1. Mid Layer: Crossed chest leather harness straps + buckled waist belt + pleated hakama side panels
    for (const dir of [-1, 1] as const) {
      const strapShape = new THREE.Shape();
      strapShape.moveTo(dir * 0.32 * s.shoulderWidth, torsoH * 0.94);
      strapShape.lineTo(dir * 0.21 * s.shoulderWidth, torsoH * 0.94);
      strapShape.lineTo(-dir * 0.26 * s.torsoWidth, torsoH * 0.06);
      strapShape.lineTo(-dir * 0.15 * s.torsoWidth, torsoH * 0.06);
      strapShape.closePath();
      const crossStrap = makeBeveledExtrude(strapShape, 0.43 * s.torsoWidth, lacqueredLeatherMat, 0.006);
      crossStrap.position.z = 0.025;
      torsoPivot.add(crossStrap);
    }

    const waistBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23 * s.torsoWidth, 0.24 * s.torsoWidth, 0.1, 14),
      lacqueredLeatherMat
    );
    waistBelt.scale.set(1.05, 1, 0.76);
    waistBelt.position.y = 0.04;
    pelvis.add(waistBelt);

    const buckle = makeBuckleClasp(crimsonSteelMat, lacqueredLeatherMat);
    buckle.position.set(0, 0.04, 0.2 * s.torsoWidth);
    pelvis.add(buckle);

    // Pleated hakama hip flaps
    for (const [side, fLen] of [[-1, 0.3], [1, 0.36]] as const) {
      const flap = new THREE.Shape();
      flap.moveTo(-0.1, 0);
      flap.lineTo(0.1, 0);
      flap.lineTo(0.12, -fLen);
      flap.lineTo(-0.12, -fLen * 0.92);
      flap.closePath();
      const flapMesh = makeBeveledExtrude(flap, 0.04, battleScarfMat, 0.005);
      flapMesh.position.set(side * 0.23 * s.torsoWidth, 0.0, 0.06);
      flapMesh.rotation.z = side * -0.14;
      pelvis.add(flapMesh);
    }

    // 2. Signature Details 1 & 2: Crossed Twin Back Scabbards projecting in an X + Hanging Red Cord Hilt-Tassels
    for (const side of [-1, 1] as const) {
      const scabbardGrp = new THREE.Group();
      scabbardGrp.position.set(side * 0.05, torsoH * 0.66, -0.23);
      scabbardGrp.rotation.z = side * 0.52;

      const sheathShape = new THREE.Shape();
      sheathShape.moveTo(-0.028, -0.52);
      sheathShape.lineTo(0.028, -0.52);
      sheathShape.lineTo(0.036, 0.62);
      sheathShape.lineTo(-0.036, 0.62);
      sheathShape.closePath();
      const sheathMesh = makeBeveledExtrude(sheathShape, 0.038, lacqueredLeatherMat, 0.008);
      scabbardGrp.add(sheathMesh);

      const collarRing = makeBeveledExtrude(
        new THREE.Shape().moveTo(-0.042, 0.42).lineTo(0.042, 0.42).lineTo(0.042, 0.49).lineTo(-0.042, 0.49),
        0.048,
        crimsonSteelMat,
        0.005
      );
      scabbardGrp.add(collarRing);

      // Hilt handle + red cord tassel dangling from pommel above shoulder
      const hilt = makeLathedHardware([[0.018, 0.62], [0.022, 0.82], [0.03, 0.85]], 8, cordMat);
      scabbardGrp.add(hilt);

      const hiltTassel = new THREE.Group();
      hiltTassel.position.set(side * 0.02, 0.84, -0.01);
      const cordKnot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), cordMat);
      const tasselTail = makeBeveledExtrude(
        new THREE.Shape().moveTo(-0.016, 0).lineTo(0.016, 0).lineTo(0.028, -0.18).lineTo(-0.028, -0.18),
        0.018,
        cordMat,
        0.003
      );
      hiltTassel.add(cordKnot, tasselTail);
      scabbardGrp.add(hiltTassel);
      hangingDetails.push(hiltTassel);

      torsoPivot.add(scabbardGrp);
    }

    // Waist belt hanging red cord tassels (off-hand side)
    const beltTasselAnchor = new THREE.Group();
    beltTasselAnchor.position.set(-0.26 * s.torsoWidth, 0.02, 0.12);
    const beltTag = makeHangingTag(cordMat, lacqueredLeatherMat, crimsonSteelMat);
    beltTag.scale.set(1.05, 1.3, 1);
    beltTasselAnchor.add(beltTag);
    pelvis.add(beltTasselAnchor);
    hangingDetails.push(beltTasselAnchor);

    // 3. Outer Layer: Asymmetric Angled Cyber-Samurai Lead Shoulder Guard + Ribbed Bracers + Lead Thigh Tasset + Shin Greaves
    for (let plateIdx = 0; plateIdx < 2; plateIdx++) {
      const samShape = new THREE.Shape();
      samShape.moveTo(-0.12, 0.1 - plateIdx * 0.08);
      samShape.lineTo(0.08, 0.22 - plateIdx * 0.08);
      samShape.lineTo(0.3 * s.armThickness, 0.04 - plateIdx * 0.08);
      samShape.lineTo(0.24 * s.armThickness, -0.12 - plateIdx * 0.08);
      samShape.lineTo(-0.08, -0.06 - plateIdx * 0.08);
      samShape.closePath();
      const sPlate = makeBeveledExtrude(
        samShape,
        (0.26 - plateIdx * 0.03) * s.armThickness,
        plateIdx === 0 ? crimsonSteelMat : darkTitaniumMat,
        0.012
      );
      sPlate.position.set(0.04 + plateIdx * 0.03, 0.04 - plateIdx * 0.05, 0);
      sPlate.rotation.z = -0.14 * plateIdx;
      shoulderR.add(sPlate);
    }

    // Sleek asymmetrical cord wrap on off-hand shoulder
    const offWrap = new THREE.Mesh(
      new THREE.TorusGeometry(0.11 * s.armThickness, 0.02, 6, 12),
      cordMat
    );
    offWrap.rotation.z = 0.45;
    ctx.shoulderL.add(offWrap);

    // Ribbed forearm bracers + blade-guard fin on off-hand forearm
    for (const [eGroup, isLead] of [[elbowR, true], [elbowL, false]] as const) {
      for (let r = 0; r < 2; r++) {
        const rib = new THREE.Mesh(
          new THREE.TorusGeometry((0.095 - r * 0.008) * s.armThickness, 0.015, 6, 12),
          r === 0 ? darkTitaniumMat : crimsonSteelMat
        );
        rib.rotation.x = Math.PI * 0.5;
        rib.position.y = -0.14 - r * 0.14;
        eGroup.add(rib);
      }
      if (!isLead) {
        const bladeGuard = makeBeveledExtrude(
          new THREE.Shape().moveTo(0, -0.06).lineTo(0.08, -0.16).lineTo(0.06, -0.42).lineTo(0, -0.36),
          0.028,
          crimsonSteelMat,
          0.006
        );
        bladeGuard.position.set(-0.095 * s.armThickness, 0, 0.02);
        eGroup.add(bladeGuard);
      }
    }

    // Lead thigh tasset + compact armored shin greaves
    const thighTasset = new THREE.Shape();
    thighTasset.moveTo(-0.085 * s.legThickness, -0.06);
    thighTasset.lineTo(0.085 * s.legThickness, -0.06);
    thighTasset.lineTo(0.06 * s.legThickness, -0.38);
    thighTasset.lineTo(-0.06 * s.legThickness, -0.38);
    thighTasset.closePath();
    const ttMesh = makeBeveledExtrude(thighTasset, 0.05, crimsonSteelMat, 0.009);
    ttMesh.position.z = 0.145 * s.legThickness;
    hipR.add(ttMesh);

    for (const kGroup of [kneeR, kneeL]) {
      const greave = new THREE.Shape();
      greave.moveTo(-0.068 * s.legThickness, -0.08);
      greave.lineTo(0.068 * s.legThickness, -0.08);
      greave.lineTo(0.048 * s.legThickness, -legLen * 0.84);
      greave.lineTo(-0.048 * s.legThickness, -legLen * 0.84);
      greave.closePath();
      const gMesh = makeBeveledExtrude(greave, 0.052, darkTitaniumMat, 0.009);
      gMesh.position.z = 0.11 * s.legThickness;
      kGroup.add(gMesh);
    }

    // 4. Signature Detail 3: Cyber-Samurai V-Crest over Asymmetric Half-Face Mask
    const vFinShape = new THREE.Shape();
    vFinShape.moveTo(0, headR * 1.54);
    vFinShape.lineTo(-0.23, headR * 2.3);
    vFinShape.lineTo(-0.05, headR * 1.74);
    vFinShape.lineTo(0.05, headR * 1.74);
    vFinShape.lineTo(0.23, headR * 2.3);
    vFinShape.closePath();
    const crestFrame = makeBeveledExtrude(vFinShape, 0.026, crimsonSteelMat, 0.006);
    crestFrame.position.z = headR * 0.86;
    headPivot.add(crestFrame);

    const crestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), duelistGlowMat);
    crestCore.position.set(0, headR * 1.72, headR * 0.92);
    headPivot.add(crestCore);

    // 5. Multi-segment Whipping Battle Scarf
    const scarfAnchor = new THREE.Group();
    scarfAnchor.position.set(-0.08 * s.shoulderWidth, 0.02, 0.0);
    capeGroup.add(scarfAnchor);
    buildMultiSegmentCloth(scarfAnchor, capeSegments, battleScarfMat, crimsonSteelMat, {
      segCount: 4,
      segLen: 0.35,
      baseWidth: 0.19,
      taper: -0.02,
      frayedTip: true,
      asymmetricTiltZ: -0.2,
    });

    addRoleDetailedArmorPass(ctx, darkTitaniumMat, crimsonSteelMat, duelistGlowMat);
    return true;
  }

  if (build.role === 'colossus_tanker') {
    // Sci-fi power armor: bone-white plates over charcoal undersuit, selective teal glow
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.6, metalness: 0.3 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.6, metalness: 0.3 });
    const charcoalMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.8, metalness: 0.1 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2228, roughness: 0.75, metalness: 0.25 });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0x4fe3c1,
      emissive: 0x4fe3c1,
      emissiveIntensity: 2.35,
      roughness: 0.4,
      metalness: 0.0,
    });
    const glowMats: ColossusRig['glowMats'] = [{ mat: glowMat, base: 2.35 }];

    // ---- HELMET (headPivot): dome + brow ridge + crest plate + teardrop visor + collar + throat core ----
    const helmetDome = makeLathedHardware(
      [
        [headR * 1.02, headR * 0.5],
        [headR * 1.1, headR * 1.05],
        [headR * 1.08, headR * 1.68],
        [headR * 0.82, headR * 2.14],
        [0.03, headR * 2.3],
      ],
      16,
      plateMat
    );
    headPivot.add(helmetDome);

    const jawShell = new THREE.Mesh(
      new THREE.CylinderGeometry(headR * 1.0, headR * 0.85, headR * 0.85, 14, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
      plateMat
    );
    jawShell.position.y = headR * 0.52;
    headPivot.add(jawShell);

    const browRidge = new THREE.Mesh(
      new THREE.TorusGeometry(headR * 1.04, headR * 0.085, 8, 26, Math.PI * 0.86),
      steelMat
    );
    browRidge.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.07);
    browRidge.position.y = headR * 1.32;
    headPivot.add(browRidge);

    const crestShape = new THREE.Shape();
    crestShape.moveTo(-headR * 0.9, headR * 2.15);
    crestShape.quadraticCurveTo(0, headR * 2.46, headR * 0.9, headR * 2.15);
    crestShape.lineTo(headR * 0.86, headR * 2.0);
    crestShape.quadraticCurveTo(0, headR * 2.28, -headR * 0.86, headR * 2.0);
    crestShape.closePath();
    const crest = makeBeveledExtrude(crestShape, headR * 0.14, steelMat, 0.006);
    crest.rotation.y = -Math.PI * 0.5;
    headPivot.add(crest);

    const visorBand = new THREE.Mesh(
      new THREE.TorusGeometry(headR * 1.12, headR * 0.05, 8, 26, Math.PI * 0.5),
      glowMat
    );
    visorBand.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.25);
    visorBand.position.y = headR * 1.1;
    headPivot.add(visorBand);
    const visorLobe = new THREE.Mesh(new THREE.SphereGeometry(headR * 0.085, 10, 8), glowMat);
    visorLobe.position.set(headR * 0.8, headR * 1.1, headR * 0.8);
    headPivot.add(visorLobe);

    const neckCollar = makeLathedHardware(
      [
        [headR * 0.86, -headR * 0.34],
        [headR * 0.98, -headR * 0.14],
        [headR * 0.9, headR * 0.06],
      ],
      14,
      steelMat
    );
    headPivot.add(neckCollar);

    const throatCore = new THREE.Mesh(new THREE.CylinderGeometry(headR * 0.14, headR * 0.14, headR * 0.1, 6), glowMat);
    throatCore.rotation.x = Math.PI * 0.5;
    throatCore.position.set(0, -headR * 0.14, headR * 0.98);
    headPivot.add(throatCore);

    // ---- PAULDRONS: 3 stacked rounded plates + rivets + torus hook (left slightly bigger) ----
    for (const [shGrp, side, sizeMul] of [
      [shoulderR, 1, 0.95],
      [ctx.shoulderL, -1, 1.05],
    ] as const) {
      const armT = s.armThickness;
      const pauldron = new THREE.Group();
      pauldron.scale.x = side;
      shGrp.add(pauldron);
      for (let tier = 0; tier < 3; tier++) {
        const reach = (0.29 + (tier === 1 ? 0.05 : 0)) * armT * sizeMul;
        const topY = 0.17 - tier * 0.115;
        const botY = topY - 0.14;
        const tierShape = new THREE.Shape();
        tierShape.moveTo(-0.13, topY - 0.02);
        tierShape.quadraticCurveTo(reach * 0.5, topY + 0.05, reach, topY - 0.05);
        tierShape.quadraticCurveTo(reach * 1.06, (topY + botY) * 0.5, reach * 0.92, botY);
        tierShape.lineTo(-0.12, botY + 0.02);
        tierShape.closePath();
        const tierMesh = makeBeveledExtrude(
          tierShape,
          0.26 * armT * sizeMul,
          tier === 1 ? steelMat : plateMat,
          0.016
        );
        tierMesh.position.x = 0.03;
        pauldron.add(tierMesh);

        for (const rz of [-1, 1]) {
          const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), steelMat);
          rivet.position.set(reach * 0.78, topY - 0.07, rz * (0.13 * armT * sizeMul + 0.012));
          pauldron.add(rivet);
        }
      }
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.013, 6, 14), steelMat);
      hook.rotation.y = Math.PI * 0.5;
      hook.position.set(0.36 * armT * sizeMul + 0.04, -0.03, 0);
      pauldron.add(hook);
    }

    // ---- ARMS: left glowing pod / right box module; plated forearms + dark gloves ----
    const podShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085 * s.armThickness, 0.085 * s.armThickness, 0.17 * s.armThickness, 12),
      plateMat
    );
    podShell.rotation.z = Math.PI * 0.5;
    podShell.position.set(-0.17 * s.armThickness, -0.17, 0);
    ctx.shoulderL.add(podShell);
    const podGlow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055 * s.armThickness, 0.055 * s.armThickness, 0.03, 12),
      glowMat
    );
    podGlow.rotation.z = Math.PI * 0.5;
    podGlow.position.set(-0.27 * s.armThickness, -0.17, 0);
    ctx.shoulderL.add(podGlow);

    const boxModShape = new THREE.Shape();
    boxModShape.moveTo(-0.06, 0.09);
    boxModShape.lineTo(0.06, 0.09);
    boxModShape.lineTo(0.06, -0.09);
    boxModShape.lineTo(-0.06, -0.09);
    boxModShape.closePath();
    const boxMod = makeBeveledExtrude(boxModShape, 0.11, steelMat, 0.012);
    boxMod.position.set(0.16 * s.armThickness, -0.16, 0);
    shoulderR.add(boxMod);

    for (const [elGrp, side] of [
      [elbowR, 1],
      [elbowL, -1],
    ] as const) {
      const forearmShape = new THREE.Shape();
      forearmShape.moveTo(-0.1 * s.armThickness, -0.03);
      forearmShape.lineTo(0.1 * s.armThickness, -0.03);
      forearmShape.lineTo(0.075 * s.armThickness, -0.4);
      forearmShape.lineTo(-0.075 * s.armThickness, -0.4);
      forearmShape.closePath();
      const forearmPlate = makeBeveledExtrude(forearmShape, 0.09, plateMat, 0.014);
      forearmPlate.position.set(side * 0.02, 0, 0.1 * s.armThickness);
      elGrp.add(forearmPlate);

      const glove = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085 * s.armThickness, 0.095 * s.armThickness, 0.15, 10),
        charcoalMat
      );
      glove.position.set(0, -0.42, 0);
      elGrp.add(glove);

      if (side === -1) {
        const forearmGlow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.03), glowMat);
        forearmGlow.position.set(-0.07 * s.armThickness, -0.2, 0.145 * s.armThickness);
        elGrp.add(forearmGlow);
      }
    }

    // ---- LEGS: rounded half-cylinder knees, vertical shins + glow strips, wedge boots ----
    for (const kGrp of [kneeR, kneeL]) {
      const kneeGuard = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.125 * s.legThickness,
          0.11 * s.legThickness,
          0.19,
          14,
          1,
          true,
          -Math.PI * 0.55,
          Math.PI * 1.1
        ),
        plateMat
      );
      kneeGuard.position.set(0, 0.015, 0.008);
      kGrp.add(kneeGuard);

      const shinShape = new THREE.Shape();
      shinShape.moveTo(-0.105 * s.legThickness, -0.05);
      shinShape.lineTo(0.105 * s.legThickness, -0.05);
      shinShape.lineTo(0.08 * s.legThickness, -legLen * 0.8);
      shinShape.lineTo(-0.08 * s.legThickness, -legLen * 0.8);
      shinShape.closePath();
      const shinPlate = makeBeveledExtrude(shinShape, 0.085, plateMat, 0.014);
      shinPlate.position.z = 0.105 * s.legThickness;
      kGrp.add(shinPlate);

      const shinStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, legLen * 0.5, 0.028), glowMat);
      shinStrip.position.set(0, -legLen * 0.4, 0.163 * s.legThickness);
      kGrp.add(shinStrip);

      // Wedge boot — sole at -legLen - 0.11 matches computeLowestBootY (feet flush on platform)
      const bootShape = new THREE.Shape();
      bootShape.moveTo(-0.12, 0.06);
      bootShape.lineTo(0.1, 0.06);
      bootShape.quadraticCurveTo(0.2, 0.0, 0.33, -0.05);
      bootShape.lineTo(0.34, -0.09);
      bootShape.lineTo(-0.13, -0.09);
      bootShape.closePath();
      const boot = makeBeveledExtrude(bootShape, 0.17 * s.legThickness, plateMat, 0.014);
      boot.rotation.y = -Math.PI * 0.5;
      boot.position.set(0, -legLen - 0.02, 0.02);
      kGrp.add(boot);

      const toeCap = makeBeveledExtrude(
        new THREE.Shape()
          .moveTo(0.16, -0.012)
          .lineTo(0.33, -0.052)
          .lineTo(0.34, -0.09)
          .lineTo(0.16, -0.09),
        0.19 * s.legThickness,
        steelMat,
        0.01
      );
      toeCap.rotation.y = -Math.PI * 0.5;
      toeCap.position.set(0, -legLen - 0.02, 0.02);
      kGrp.add(toeCap);

      const toeLight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.035), glowMat);
      toeLight.position.set(0, -legLen - 0.075, 0.365);
      kGrp.add(toeLight);
    }

    // ---- THIGHS: three-band pouch (right) ----
    const pouchGrp = new THREE.Group();
    pouchGrp.position.set(0.14 * s.legThickness, -legLen * 0.4, 0.11 * s.legThickness);
    pouchGrp.rotation.y = 0.35;
    hipR.add(pouchGrp);
    const pouchBody = makeBeveledExtrude(
      new THREE.Shape()
        .moveTo(-0.075, 0.11)
        .lineTo(0.075, 0.11)
        .lineTo(0.075, -0.11)
        .lineTo(-0.075, -0.11),
      0.09,
      darkMat,
      0.014
    );
    pouchGrp.add(pouchBody);
    for (let b = 0; b < 3; b++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.1), steelMat);
      band.position.set(0, 0.07 - b * 0.07, 0.012);
      pouchGrp.add(band);
    }

    // ---- CHEST: angular plate + hex glow emblem + vertical power cable ----
    const chestGroup = new THREE.Group();
    torsoPivot.add(chestGroup);

    const chestShape = new THREE.Shape();
    chestShape.moveTo(-0.44 * s.torsoWidth, torsoH * 0.9);
    chestShape.lineTo(0.44 * s.torsoWidth, torsoH * 0.9);
    chestShape.lineTo(0.36 * s.torsoWidth, torsoH * 0.52);
    chestShape.lineTo(0.15 * s.torsoWidth, torsoH * 0.4);
    chestShape.lineTo(-0.15 * s.torsoWidth, torsoH * 0.4);
    chestShape.lineTo(-0.36 * s.torsoWidth, torsoH * 0.52);
    chestShape.closePath();
    const chestPlate = makeBeveledExtrude(chestShape, 0.15, plateMat, 0.022);
    chestPlate.position.z = 0.235;
    chestGroup.add(chestPlate);

    const badgeBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.035, 6), steelMat);
    badgeBezel.rotation.x = Math.PI * 0.5;
    badgeBezel.position.set(0, torsoH * 0.7, 0.33);
    chestGroup.add(badgeBezel);
    const chestEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.045, 6), glowMat);
    chestEmblem.rotation.x = Math.PI * 0.5;
    chestEmblem.position.set(0, torsoH * 0.7, 0.338);
    chestGroup.add(chestEmblem);

    // ---- ABDOMEN: 4 segmented ribs ----
    for (let i = 0; i < 4; i++) {
      const ry = torsoH * (0.36 - i * 0.072);
      const rw = (0.3 - i * 0.028) * s.torsoWidth;
      const ribShape = new THREE.Shape();
      ribShape.moveTo(-rw, ry + 0.032);
      ribShape.lineTo(rw, ry + 0.032);
      ribShape.lineTo(rw * 0.9, ry - 0.032);
      ribShape.lineTo(-rw * 0.9, ry - 0.032);
      ribShape.closePath();
      const rib = makeBeveledExtrude(ribShape, 0.1, i % 2 === 1 ? steelMat : plateMat, 0.012);
      rib.position.z = 0.19 + i * 0.008;
      torsoPivot.add(rib);
    }

    // ---- PELVIS: belt plate + hex buckle + groin guard ----
    const beltPlate = makeBeveledExtrude(
      new THREE.Shape()
        .moveTo(-0.32 * s.torsoWidth, 0.115)
        .lineTo(0.32 * s.torsoWidth, 0.115)
        .lineTo(0.3 * s.torsoWidth, -0.02)
        .lineTo(-0.3 * s.torsoWidth, -0.02),
      0.1,
      steelMat,
      0.014
    );
    beltPlate.position.z = 0.2;
    pelvis.add(beltPlate);

    const beltBuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), plateMat);
    beltBuckle.rotation.x = Math.PI * 0.5;
    beltBuckle.position.set(0, 0.05, 0.265);
    pelvis.add(beltBuckle);

    const groinGuard = makeBeveledExtrude(
      new THREE.Shape()
        .moveTo(-0.14 * s.torsoWidth, 0.03)
        .lineTo(0.14 * s.torsoWidth, 0.03)
        .lineTo(0.1 * s.torsoWidth, -0.2)
        .lineTo(0, -0.26)
        .lineTo(-0.1 * s.torsoWidth, -0.2),
      0.09,
      plateMat,
      0.014
    );
    groinGuard.position.z = 0.17;
    pelvis.add(groinGuard);

    // ---- BACKPACK: plate + glow slot + C-III decal + hose to waist ----
    const packShape = new THREE.Shape();
    packShape.moveTo(-0.3 * s.torsoWidth, torsoH * 0.9);
    packShape.lineTo(0.3 * s.torsoWidth, torsoH * 0.9);
    packShape.lineTo(0.26 * s.torsoWidth, torsoH * 0.46);
    packShape.lineTo(-0.26 * s.torsoWidth, torsoH * 0.46);
    packShape.closePath();
    const backpack = makeBeveledExtrude(packShape, 0.16, plateMat, 0.02);
    backpack.position.z = -0.26;
    torsoPivot.add(backpack);

    const packSlot = new THREE.Mesh(new THREE.BoxGeometry(0.05, torsoH * 0.3, 0.03), glowMat);
    packSlot.position.set(0.13 * s.torsoWidth, torsoH * 0.66, -0.35);
    torsoPivot.add(packSlot);

    const ciiiCanvas = document.createElement('canvas');
    ciiiCanvas.width = 128;
    ciiiCanvas.height = 64;
    const cctx = ciiiCanvas.getContext('2d');
    if (cctx) {
      cctx.fillStyle = '#23262c';
      cctx.fillRect(0, 0, 128, 64);
      cctx.strokeStyle = '#4fe3c1';
      cctx.lineWidth = 3;
      cctx.strokeRect(4, 4, 120, 56);
      cctx.fillStyle = '#d9d6cf';
      cctx.font = 'bold 30px monospace';
      cctx.textAlign = 'center';
      cctx.textBaseline = 'middle';
      cctx.fillText('C-III', 64, 34);
    }
    const ciiiTex = new THREE.CanvasTexture(ciiiCanvas);
    ciiiTex.colorSpace = THREE.SRGBColorSpace;
    const ciiiDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16 * s.torsoWidth, 0.08 * s.torsoWidth),
      new THREE.MeshStandardMaterial({ map: ciiiTex, roughness: 0.7, metalness: 0.1 })
    );
    ciiiDecal.position.set(-0.11 * s.torsoWidth, torsoH * 0.58, -0.348);
    ciiiDecal.rotation.y = Math.PI;
    torsoPivot.add(ciiiDecal);

    // ---- HEX SHIELD: holographic hex panels floating behind the backpack ----
    const hexFillMat = new THREE.MeshBasicMaterial({
      color: 0x4fe3c1,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const hexEdgeMat = new THREE.MeshBasicMaterial({
      color: 0x4fe3c1,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const hexShield = new THREE.Group();
    hexShield.position.set(0, torsoH * 0.6, -0.46);
    torsoPivot.add(hexShield);
    for (const [hx, hy, hr] of [
      [0, 0, 0.3],
      [-0.36, 0.16, 0.19],
      [0.36, 0.16, 0.19],
    ] as const) {
      const panel = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, 0.02, 6), hexFillMat);
      panel.rotation.x = Math.PI * 0.5;
      panel.position.set(hx, hy, 0);
      hexShield.add(panel);
      const edge = new THREE.Mesh(new THREE.RingGeometry(hr * 0.84, hr, 6), hexEdgeMat);
      edge.rotation.z = Math.PI / 6;
      edge.position.set(hx, hy, 0.016);
      hexShield.add(edge);
    }

    ctx.onColossusRig?.({
      chestGroup,
      hexShield,
      glowMats,
      hexFillMats: [hexFillMat],
      hexEdgeMats: [hexEdgeMat],
    });
    return true;
  }

  return false;
}

/**
 * Builds sculpted 3D helmets, face masks, fangs, and asymmetric single-eye visors
 * layered directly over the Quaternius glTF Head bone so each role preserves its
 * dark-fantasy / cyber-mythic silhouette rather than exposing bare base faces.
 */
export function buildGltfFaceMaskOverlay(
  role: FighterBuild['role'],
  headR: number,
  elemColor: string,
  mats: RoleArmorContext['mats'],
  emissiveMats: THREE.MeshPhysicalMaterial[]
): THREE.Group {
  const grp = new THREE.Group();
  if (role === 'colossus_tanker') return grp; // full custom helmet built by the role overlay
  const elemCol = new THREE.Color(elemColor);
  const eyeGlow = new THREE.MeshPhysicalMaterial({
    color: elemCol,
    emissive: elemCol,
    emissiveIntensity: 2.35,
    roughness: 0.16,
  });
  emissiveMats.push(eyeGlow);

  const maskMetal = new THREE.MeshPhysicalMaterial({
    color:
      role === 'heavy_knight'
        ? 0x20242c
        : role === 'mecha_gunner'
        ? 0x2a313d
        : role === 'asura_titan'
        ? 0x241218
        : 0x151821,
    metalness: role === 'kalari_assassin' || role === 'arcane_weaver' ? 0.15 : 0.84,
    roughness: role === 'kalari_assassin' || role === 'arcane_weaver' ? 0.78 : 0.32,
  });

  const accentMetal = new THREE.MeshPhysicalMaterial({
    color:
      role === 'heavy_knight'
        ? 0xa68952
        : role === 'maharathi_warrior'
        ? 0xc49a45
        : role === 'dual_swordist'
        ? 0x9b2c5c
        : role === 'asura_titan'
        ? 0x8a2030
        : role === 'arcane_weaver'
        ? 0x6c4a8c
        : 0x6b7a8f,
    metalness: 0.86,
    roughness: 0.3,
  });

  if (role === 'maharathi_warrior') {
    // Exposes noble warrior face, golden Kundala ear-rings & glowing solar forehead tilak (like Karna ref)
    const sunGold = new THREE.MeshPhysicalMaterial({
      color: 0xeab83c,
      emissive: 0xffaa1d,
      emissiveIntensity: 0.32,
      metalness: 0.92,
      roughness: 0.2,
    });
    for (const side of [-1, 1] as const) {
      const kundala = new THREE.Mesh(
        new THREE.TorusGeometry(headR * 0.22, 0.014, 8, 16),
        sunGold
      );
      kundala.position.set(side * headR * 0.96, headR * 0.62, headR * 0.06);
      kundala.rotation.y = Math.PI * 0.5;
      grp.add(kundala);
    }
    const tilak = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), sunGold);
    tilak.position.set(0, headR * 1.24, headR * 0.96);
    grp.add(tilak);
    return grp;
  }

  // Lower jaw / ninja / knight faceplate for all masked/helmeted roles
  const lowerMask = makeBeveledExtrude(
    new THREE.Shape()
      .moveTo(-headR * 0.68, headR * 0.12)
      .lineTo(headR * 0.68, headR * 0.12)
      .lineTo(headR * 0.78, headR * 0.88)
      .lineTo(0, headR * 1.02)
      .lineTo(-headR * 0.78, headR * 0.88),
    headR * 0.65,
    maskMetal,
    0.012
  );
  lowerMask.position.set(0, 0, headR * 0.62);
  grp.add(lowerMask);

  if (role === 'dual_swordist' || role === 'kalari_assassin' || role === 'arcane_weaver') {
    if (role === 'kalari_assassin' || role === 'arcane_weaver') {
      // Full ninja cowl dome & brow wrap so zero bare forehead peeks through hood
      const cowlCap = makeLathedHardware(
        [
          [headR * 1.04, headR * 1.05],
          [headR * 1.06, headR * 1.55],
          [headR * 0.82, headR * 2.02],
          [0.03, headR * 2.25],
        ],
        14,
        maskMetal
      );
      grp.add(cowlCap);
    }

    // Upper shadow veil leaving ONE glowing cyber/mystic eye shining through!
    const singleEye = new THREE.Mesh(
      new THREE.BoxGeometry(headR * 0.36, 0.026, 0.03),
      eyeGlow
    );
    singleEye.position.set(-headR * 0.3, headR * 1.05, headR * 0.94);
    singleEye.rotation.z = 0.12;
    grp.add(singleEye);

    if (role === 'dual_swordist') {
      const noseBar = makeBeveledExtrude(
        new THREE.Shape().moveTo(-0.025, headR * 0.78).lineTo(0.025, headR * 0.78).lineTo(0.02, headR * 1.32).lineTo(-0.02, headR * 1.32),
        0.04,
        accentMetal,
        0.006
      );
      noseBar.position.set(0, 0, headR * 0.94);
      grp.add(noseBar);
    }
  } else {
    // Full armored helmet shell (heavy_knight, mecha_gunner, asura_titan)
    const upperVisor = makeBeveledExtrude(
      new THREE.Shape()
        .moveTo(-headR * 0.84, headR * 0.86)
        .lineTo(headR * 0.84, headR * 0.86)
        .lineTo(headR * 0.76, headR * 1.65)
        .lineTo(-headR * 0.76, headR * 1.65),
      headR * 0.95,
      maskMetal,
      0.014
    );
    upperVisor.position.set(0, 0, headR * 0.5);
    grp.add(upperVisor);

    if (role === 'asura_titan') {
      for (const side of [-1, 1] as const) {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.095, 5), mats.trimMat);
        fang.position.set(side * headR * 0.38, headR * 0.42, headR * 0.98);
        grp.add(fang);

        const oniEye = new THREE.Mesh(new THREE.BoxGeometry(headR * 0.34, 0.026, 0.03), eyeGlow);
        oniEye.position.set(side * headR * 0.34, headR * 1.08, headR * 1.0);
        oniEye.rotation.z = side * -0.22;
        grp.add(oniEye);
      }
      const thirdEye = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), eyeGlow);
      thirdEye.position.set(0, headR * 1.42, headR * 1.02);
      grp.add(thirdEye);
    } else {
      // Heavy Knight & Mecha Gunner asymmetric single glowing visor slit
      const visorSlit = new THREE.Mesh(
        new THREE.BoxGeometry(headR * 0.46, 0.028, 0.032),
        eyeGlow
      );
      visorSlit.position.set(-headR * 0.24, headR * 1.08, headR * 1.01);
      grp.add(visorSlit);

      const browTrim = makeBeveledExtrude(
        new THREE.Shape().moveTo(-headR * 0.78, headR * 1.24).lineTo(headR * 0.78, headR * 1.24).lineTo(headR * 0.72, headR * 1.38).lineTo(-headR * 0.72, headR * 1.38),
        0.04,
        accentMetal,
        0.006
      );
      browTrim.position.set(0, 0, headR * 1.01);
      grp.add(browTrim);
    }
  }

  return grp;
}

