import * as THREE from 'three';
import { WeaponId } from '../types/game';

// ---------------------------------------------------------------------------
// WeaponGrips — per-weapon mount / seat / arm-pose / hand-grip data table.
// Pose angle convention (see docs/WEAPON_GRIPS.md §2.2):
//   shX / shLX : shoulder swing — 0 = arm hanging, NEGATIVE = arm forward/up
//   shZ        : abduction — right arm negative = out, left arm positive = out
//   elX / elLX : elbow — NEGATIVE = flexion (forearm forward/up)
// Phase poses are the END state of that attack phase; resolveWeaponPose lerps
// idle → windup → active → idle with eased progress (mirrors the procedural
// fallback tables in FighterModel3D).
// ---------------------------------------------------------------------------

export type GripId =
  | 'fist'
  | 'fist_tight'
  | 'claw_bar'
  | 'index_point'
  | 'palm_flat'
  | 'draw_pinch'
  | 'trigger'
  | 'guide_open';

export interface ArmPose {
  shX: number;
  shZ?: number;
  elX: number;
  shLX?: number;
  shLZ?: number;
  elLX?: number;
}

export interface Seat {
  pos: [number, number, number];
  rot: [number, number, number];
  scale?: number;
}

export type MountKind = 'right' | 'left' | 'dual' | 'forearmR' | 'forearmL';

/** Wrist target in arm-lengths from the same-side shoulder: f = forward, u = up (1.0 = fully extended). */
export interface CarryHand {
  f: number;
  u: number;
}

/** Carry (idle/run) pose solved as wrist IK targets. axis = grip→business-end, degrees: 0 fwd, 90 up, 180 back, -90 down. */
export interface CarryPose {
  r: CarryHand;
  l: CarryHand;
  axis: number;
}

/** Per-state torso lean/yaw in degrees (yaw + = turn left shoulder forward; lean + = lean forward). */
export interface TorsoPose {
  yaw?: number;
  lean?: number;
}

export interface WeaponGripSpec {
  /** Where the weapon mesh mounts. 'dual' = main mesh on right + off mesh on left. */
  mount: MountKind;
  seat: Seat;
  offhandSeat?: Seat;
  /**
   * Carry-axis enforcement (glTF path): weapon-local vector that must point
   * along the spec'd carry axis (0=fwd, 90=up…). Geometry business-end per
   * weapon: blade/haft/claw = +Y, muzzle/arrow = +X, shield face = +Z.
   * Defaults to [0, 1, 0].
   */
  aim?: [number, number, number];
  /** Weapon-local vector rolled onto `rollTo` once `aim` is aligned (default [0, 0, 1]). */
  roll?: [number, number, number];
  /** World reference `roll` aligns to: character forward or up (default 'fwd'). */
  rollTo?: 'fwd' | 'up';
  /** Secondary-hand IK target in weapon-local coords (two-handed / support grips). */
  grip2?: {
    local: [number, number, number];
    /** 'always' = attached in every state; 'attack' = attached during windup/active. */
    when: 'always' | 'attack';
    /** Extra target offset applied during windup (e.g. bow draw pulls back). */
    drawOffset?: [number, number, number];
  };
  grips: { right?: GripId; left?: GripId };
  poses: {
    idle: ArmPose;
    run: ArmPose;
    windup: ArmPose;
    active: ArmPose;
  };
  /** Blocking stance; falls back to idle when absent. */
  block?: ArmPose;
  /** Carry poses (Step 3): wrist IK targets for idle/run. Missing run falls back to idle. */
  carry?: { idle: CarryPose; run?: CarryPose };
  /** Per-state torso yaw/lean (degrees). */
  torso?: Partial<Record<'idle' | 'run' | 'windup' | 'active' | 'block', TorsoPose>>;
  /** High-frequency arm oscillation during the active phase (flurry weapons). */
  activeOsc?: { freq: number; ampR: number; ampL: number };
}

const GUARD_L: Pick<ArmPose, 'shLX' | 'elLX'> = { shLX: -1.3, elLX: -1.55 };
const SHZ_R = -0.14;
const SHZ_L = 0.18;

export const WEAPON_GRIPS: Record<WeaponId, WeaponGripSpec> = {
  // ------------------------------------------------------------------ 1. chakram
  sudarshana_chakram: {
    mount: 'right',
    seat: { pos: [-0.04, 0.14, 0.06], rot: [Math.PI * 0.08, 0, 0] },
    grips: { right: 'index_point', left: 'fist' },
    poses: {
      idle: { shX: -1.15, shZ: SHZ_R, elX: -0.65, shLX: -1.32, elLX: -1.6 },
      run: { shX: -1.15, shZ: SHZ_R, elX: -0.7, shLX: -1.3, elLX: -1.55 },
      windup: { shX: -2.15, shZ: SHZ_R, elX: -1.05, shLX: -1.32, elLX: -1.6 },
      active: { shX: 0.0, shZ: SHZ_R, elX: -0.65, shLX: -1.32, elLX: -1.6 },
    },
    carry: { idle: { r: { f: 0.05, u: 1.0 }, l: { f: 0.05, u: -0.95 }, axis: 90 } },
  },

  // ------------------------------------------------------------------ 2. bagh nakh
  bagh_nakh: {
    mount: 'dual',
    seat: { pos: [0, -0.005, -0.084], rot: [Math.PI * 0.48, Math.PI * 0.5, 0], scale: 0.92 },
    offhandSeat: { pos: [0, -0.005, -0.084], rot: [Math.PI * 0.48, Math.PI * 0.5, 0], scale: 0.92 },
    grips: { right: 'claw_bar', left: 'claw_bar' },
    poses: {
      idle: { shX: -0.82, shZ: SHZ_R, elX: -0.78, shLX: -1.18, shLZ: SHZ_L, elLX: -1.24 },
      run: { shX: -0.85, shZ: SHZ_R, elX: -0.75, shLX: -1.15, shLZ: SHZ_L, elLX: -1.2 },
      windup: { shX: -1.4, shZ: SHZ_R, elX: -0.6, shLX: -1.95, shLZ: SHZ_L, elLX: -0.6 },
      active: { shX: -0.8, shZ: SHZ_R, elX: -0.5, shLX: -1.4, shLZ: SHZ_L, elLX: -0.5 },
    },
    carry: { idle: { r: { f: 0.5, u: 0.25 }, l: { f: 0.65, u: 0.1 }, axis: 15 } },
    torso: { idle: { lean: 10 } },
    activeOsc: { freq: Math.PI * 5, ampR: 0.5, ampL: 0.5 },
  },

  // ------------------------------------------------------------------ 3. greatsword
  colossal_greatsword: {
    mount: 'right',
    seat: { pos: [0, 0.14, 0], rot: [Math.PI * 0.16, 0, 0], scale: 0.9 },
    grip2: { local: [0, 0.04, 0], when: 'always' },
    grips: { right: 'fist', left: 'fist' },
    poses: {
      idle: { shX: -0.68, shZ: SHZ_R, elX: -1.18, shLX: -1.12, shLZ: SHZ_L, elLX: -1.42 },
      run: { shX: -0.88, shZ: SHZ_R, elX: -1.08, shLX: -1.1, shLZ: SHZ_L, elLX: -1.38 },
      windup: { shX: -2.25, shZ: SHZ_R, elX: -0.75, shLX: -1.75, shLZ: SHZ_L, elLX: -0.85 },
      active: { shX: 0.28, shZ: SHZ_R, elX: -0.25, shLX: -0.7, shLZ: SHZ_L, elLX: -0.85 },
    },
    carry: { idle: { r: { f: 0.48, u: -0.14 }, l: { f: 0.56, u: -0.02 }, axis: 68 } },
    torso: { idle: { yaw: 14 }, windup: { yaw: -16 }, active: { yaw: 24, lean: 10 } },
  },

  // ------------------------------------------------------------------ 4. bow (left hand)
  gandiva_bow: {
    mount: 'left',
    seat: { pos: [0.042, 0, 0.315], rot: [-Math.PI * 0.5, 0, 0], scale: 0.92 },
    roll: [1, 0, 0],
    rollTo: 'fwd',
    grip2: { local: [-0.27, 0.3, 0], when: 'attack', drawOffset: [-0.5, 0, 0] },
    grips: { right: 'draw_pinch', left: 'fist' },
    poses: {
      idle: { shX: -1.18, shZ: SHZ_R, elX: -1.52, shLX: -1.42, shLZ: SHZ_L, elLX: -0.38 },
      run: { shX: -1.1, shZ: SHZ_R, elX: -1.4, shLX: -1.35, shLZ: SHZ_L, elLX: -0.5 },
      windup: { shX: -1.52, shZ: SHZ_R, elX: -2.1, shLX: -1.45, shLZ: SHZ_L, elLX: -0.28 },
      active: { shX: -0.92, shZ: SHZ_R, elX: -1.3, shLX: -1.25, shLZ: SHZ_L, elLX: -0.08 },
    },
    carry: { idle: { r: { f: 0.15, u: -0.75 }, l: { f: 0.1, u: -0.8 }, axis: 90 } },
    torso: { windup: { yaw: -70 } },
  },

  // ------------------------------------------------------------------ 5. trishul
  vajra_trishul: {
    mount: 'right',
    seat: { pos: [0, -0.101, -0.159], rot: [Math.PI * 0.32, 0, 0], scale: 0.92 },
    grip2: { local: [0, 0.95, 0], when: 'attack' },
    grips: { right: 'fist', left: 'guide_open' },
    poses: {
      idle: { shX: -0.92, shZ: SHZ_R, elX: -1.12, shLX: -1.32, shLZ: SHZ_L, elLX: -1.55 },
      run: { shX: -0.95, shZ: SHZ_R, elX: -1.1, shLX: -1.3, shLZ: SHZ_L, elLX: -1.5 },
      windup: { shX: -1.62, shZ: SHZ_R, elX: -1.32, shLX: -1.47, shLZ: SHZ_L, elLX: -1.65 },
      active: { shX: 1.1, shZ: SHZ_R, elX: -0.12, shLX: -1.25, shLZ: SHZ_L, elLX: -1.45 },
    },
    carry: { idle: { r: { f: 0.35, u: -0.15 }, l: { f: 0.55, u: 0.2 }, axis: 60 } },
  },

  // ------------------------------------------------------------------ 6. gada
  colossal_gada: {
    mount: 'right',
    seat: { pos: [0, -0.151, -0.083], rot: [Math.PI * 0.16, 0, 0], scale: 0.9 },
    grip2: { local: [0, 0.85, 0], when: 'attack' },
    grips: { right: 'fist', left: 'guide_open' },
    poses: {
      idle: { shX: -2.22, shZ: SHZ_R, elX: -1.72, shLX: -1.28, shLZ: SHZ_L, elLX: -1.58 },
      run: { shX: -2.2, shZ: SHZ_R, elX: -1.7, shLX: -1.25, shLZ: SHZ_L, elLX: -1.55 },
      windup: { shX: -2.8, shZ: SHZ_R, elX: -1.9, shLX: -1.5, shLZ: SHZ_L, elLX: -1.65 },
      active: { shX: -0.25, shZ: SHZ_R, elX: -1.7, shLX: -1.1, shLZ: SHZ_L, elLX: -1.55 },
    },
    carry: { idle: { r: { f: 0.25, u: 0.25 }, l: { f: 0.4, u: 0.1 }, axis: 120 } },
  },

  // ------------------------------------------------------------------ 7. rocket hammer
  rocket_hammer: {
    mount: 'right',
    seat: { pos: [0, -0.05, 0], rot: [Math.PI * 0.16, 0, 0], scale: 0.9 },
    grip2: { local: [0, 0.55, 0], when: 'attack' },
    grips: { right: 'fist', left: 'fist' },
    poses: {
      idle: { shX: -2.22, shZ: SHZ_R, elX: -1.72, shLX: -1.28, shLZ: SHZ_L, elLX: -1.58 },
      run: { shX: -2.2, shZ: SHZ_R, elX: -1.7, shLX: -1.25, shLZ: SHZ_L, elLX: -1.55 },
      windup: { shX: -2.7, shZ: SHZ_R, elX: -1.8, shLX: -1.5, shLZ: SHZ_L, elLX: -1.65 },
      active: { shX: 0.2, shZ: SHZ_R, elX: -1.7, shLX: -1.1, shLZ: SHZ_L, elLX: -1.55 },
    },
    carry: { idle: { r: { f: 0.25, u: 0.25 }, l: { f: 0.4, u: 0.1 }, axis: 125 } },
  },

  // ------------------------------------------------------------------ 8. railgun
  cyber_railgun: {
    mount: 'right',
    seat: { pos: [0, 0.052, 0.157], rot: [0, -Math.PI * 0.5, -Math.PI * 0.5], scale: 0.92 },
    aim: [1, 0, 0],
    roll: [0, 1, 0],
    rollTo: 'up',
    grip2: { local: [0.25, -0.15, 0], when: 'always' },
    grips: { right: 'trigger', left: 'palm_flat' },
    poses: {
      idle: { shX: -1.42, shZ: SHZ_R, elX: -0.3, shLX: -1.18, shLZ: SHZ_L, elLX: -0.78 },
      run: { shX: -1.35, shZ: SHZ_R, elX: -0.45, shLX: -1.15, shLZ: SHZ_L, elLX: -0.85 },
      windup: { shX: -1.58, shZ: SHZ_R, elX: -0.38, shLX: -1.3, shLZ: SHZ_L, elLX: -0.82 },
      active: { shX: -1.48, shZ: SHZ_R, elX: -0.28, shLX: -1.2, shLZ: SHZ_L, elLX: -0.72 },
    },
    carry: {
      idle: { r: { f: 0.25, u: -0.05 }, l: { f: 0.75, u: -0.1 }, axis: -25 },
      run: { r: { f: 0.25, u: -0.05 }, l: { f: 0.75, u: -0.1 }, axis: 40 },
    },
    torso: { active: { yaw: -60 } },
  },

  // ------------------------------------------------------------------ 9. tower shield (left forearm)
  tower_shield: {
    mount: 'forearmL',
    seat: { pos: [0, 0.08, 0.1], rot: [Math.PI * 0.44, Math.PI * 0.5, 0], scale: 0.92 },
    aim: [0, 0, 1],
    roll: [0, 1, 0],
    rollTo: 'up',
    grips: { right: 'fist', left: 'fist' },
    poses: {
      idle: { shX: -1.32, shZ: SHZ_R, elX: -1.42, shLX: -1.25, shLZ: SHZ_L, elLX: -1.55 },
      run: { shX: -1.2, shZ: SHZ_R, elX: -1.3, shLX: -1.3, shLZ: SHZ_L, elLX: -1.5 },
      windup: { shX: -1.6, shZ: -0.2, elX: -1.0, shLX: -1.6, shLZ: SHZ_L, elLX: -1.0 },
      active: { shX: -1.6, shZ: -0.2, elX: -1.0, shLX: -1.0, shLZ: SHZ_L, elLX: -0.5 },
    },
    carry: { idle: { r: { f: 0.45, u: 0.35 }, l: { f: 0.45, u: 0.05 }, axis: 0 } },
  },

  // ------------------------------------------------------------------ 10. twin daggers
  twin_daggers: {
    mount: 'dual',
    seat: { pos: [0, -0.05, -0.092], rot: [Math.PI * 0.34, 0, 0], scale: 0.92 },
    offhandSeat: { pos: [0, -0.067, -0.081], rot: [Math.PI * 0.28, 0, 0], scale: 0.92 },
    grips: { right: 'fist', left: 'fist' },
    poses: {
      idle: { shX: -0.82, shZ: SHZ_R, elX: -0.78, shLX: -1.18, shLZ: SHZ_L, elLX: -1.24 },
      run: { shX: -0.85, shZ: SHZ_R, elX: -0.75, shLX: -1.15, shLZ: SHZ_L, elLX: -1.2 },
      windup: { shX: -0.85, shZ: SHZ_R, elX: -0.35, shLX: -1.3, shLZ: SHZ_L, elLX: -0.35 },
      active: { shX: -0.7, shZ: SHZ_R, elX: -0.3, shLX: -1.2, shLZ: SHZ_L, elLX: -0.3 },
    },
    carry: {
      idle: { r: { f: 0.55, u: 0.05 }, l: { f: 0.65, u: 0.0 }, axis: 20 },
      run: { r: { f: 0.55, u: 0.05 }, l: { f: 0.65, u: 0.0 }, axis: 180 },
    },
    activeOsc: { freq: Math.PI * 5, ampR: 0.5, ampL: 0.45 },
  },

  // ------------------------------------------------------------------ 11. urumi
  urumi_whip: {
    mount: 'right',
    seat: { pos: [0, -0.062, -0.112], rot: [Math.PI * 0.34, 0, 0] },
    grips: { right: 'fist', left: 'fist' },
    poses: {
      idle: { shX: -0.82, shZ: SHZ_R, elX: -0.95, ...GUARD_L },
      run: { shX: -0.85, shZ: SHZ_R, elX: -0.9, shLX: -1.3, shLZ: SHZ_L, elLX: -1.55 },
      windup: { shX: -1.95, shZ: SHZ_R, elX: -0.32, shLX: -1.3, shLZ: SHZ_L, elLX: -0.45 },
      active: { shX: -1.55, shZ: SHZ_R, elX: -0.12, shLX: -1.1, shLZ: SHZ_L, elLX: -0.25 },
    },
    carry: { idle: { r: { f: 0.4, u: -0.25 }, l: { f: 0.2, u: -0.5 }, axis: -80 } },
  },

  // ------------------------------------------------------------------ 12. grappling chain (right forearm)
  grappling_chain: {
    mount: 'forearmR',
    seat: { pos: [0, 0.05, 0.06], rot: [Math.PI * 0.34, 0, 0], scale: 0.92 },
    grips: { right: 'fist_tight', left: 'fist' },
    poses: {
      idle: { shX: -0.82, shZ: SHZ_R, elX: -0.95, ...GUARD_L },
      run: { shX: -0.85, shZ: SHZ_R, elX: -0.9, shLX: -1.3, shLZ: SHZ_L, elLX: -1.55 },
      windup: { shX: -1.18, shZ: SHZ_R, elX: -0.12, shLX: -1.15, shLZ: SHZ_L, elLX: -1.55 },
      active: { shX: -0.45, shZ: SHZ_R, elX: -1.85, shLX: -0.95, shLZ: SHZ_L, elLX: -1.5 },
    },
    carry: { idle: { r: { f: 0.45, u: -0.2 }, l: { f: 0.3, u: -0.35 }, axis: 10 } },
  },
};

// ---------------------------------------------------------------------------
// Pose resolution
// ---------------------------------------------------------------------------

export interface ResolvedArmPose {
  /** null = let the glTF clip drive the arms (weight 0 states). */
  pose: ArmPose | null;
  /** Wrist-IK carry targets for idle/run (glTF path); null = Euler FK states (attack/block). */
  carry: CarryPose | null;
  /** Active carry axis in degrees (0=fwd, 90=up…); null when no carry applies. */
  axis: number | null;
  /** Per-state torso yaw/lean (degrees) applied before the arm FK. */
  torso: TorsoPose;
  /** 1 = full carry-IK orientation, 0 = full Euler FK. Ramps through attack phases so carry→attack never pops. */
  ikBlend: number;
  /** Secondary hand's progress from its carry wrist to the grip2 point (0..1). */
  reach: number;
  /** Blend weight target for the bone override (0 or 1, smoothed by caller). */
  weight: number;
  /** Phase progress 0..1 inside windup/active (for osc / draw offsets). */
  phaseProg: number;
  phase: 'idle' | 'windup' | 'active' | 'recovery';
  /** Bow-style draw amount 0..1 (peaks at end of windup, releases during active). */
  draw: number;
}

const easeInQuad = (t: number) => t * t;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const smoothstep = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

function lerpPose(a: ArmPose, b: ArmPose, t: number): ArmPose {
  return {
    shX: lerp(a.shX, b.shX, t),
    shZ: lerp(a.shZ ?? SHZ_R, b.shZ ?? SHZ_R, t),
    elX: lerp(a.elX, b.elX, t),
    shLX: lerp(a.shLX ?? -1.3, b.shLX ?? -1.3, t),
    shLZ: lerp(a.shLZ ?? SHZ_L, b.shLZ ?? SHZ_L, t),
    elLX: lerp(a.elLX ?? -1.55, b.elLX ?? -1.55, t),
  };
}

function torsoLerp(a: TorsoPose, b: TorsoPose, t: number): TorsoPose {
  return { yaw: lerp(a.yaw ?? 0, b.yaw ?? 0, t), lean: lerp(a.lean ?? 0, b.lean ?? 0, t) };
}

export interface SidePose {
  shX: number;
  shZ: number;
  elX: number;
}

/** Normalizes an ArmPose into concrete per-side shoulder swing/abduction/elbow angles. */
export function splitArmPose(arm: ArmPose): { R: SidePose; L: SidePose } {
  return {
    R: { shX: arm.shX, shZ: arm.shZ ?? SHZ_R, elX: arm.elX },
    L: { shX: arm.shLX ?? -1.3, shZ: arm.shLZ ?? SHZ_L, elX: arm.elLX ?? -1.55 },
  };
}

export function resolveWeaponPose(
  weapon: WeaponId,
  anim: string,
  attackPhase: 'none' | 'windup' | 'active' | 'recovery',
  attackProgress: number,
  animTime: number
): ResolvedArmPose {
  const spec = WEAPON_GRIPS[weapon];
  const idle = spec.poses.idle;
  const g2Always = spec.grip2?.when === 'always';

  // States where the clip keeps full control of the arms.
  if (
    anim === 'kick' ||
    anim === 'hit' ||
    anim === 'victory' ||
    anim === 'defeat' ||
    anim === 'jump' ||
    anim === 'fall'
  ) {
    return {
      pose: null,
      carry: null,
      axis: null,
      torso: {},
      ikBlend: 0,
      reach: 0,
      weight: 0,
      phaseProg: 0,
      phase: 'idle',
      draw: 0,
    };
  }

  let pose: ArmPose;
  let carry: CarryPose | null = null;
  let torso: TorsoPose = {};
  let ikBlend = 0;
  let reach = g2Always ? 1 : 0;
  let weight = 1;
  let phase: ResolvedArmPose['phase'] = 'idle';
  let phaseProg = 0;
  let draw = 0;

  const tIdle = spec.torso?.idle ?? {};
  const tWindup = spec.torso?.windup ?? {};
  const tActive = spec.torso?.active ?? {};

  if (anim === 'attack') {
    // Same phase split as the combat engine / procedural fallback:
    // windup 0–0.3, active 0.3–0.7, recovery 0.7–1.
    let p: number;
    if (attackPhase === 'windup') {
      phase = 'windup';
      p = clamp01(attackProgress / 0.3);
    } else if (attackPhase === 'active') {
      phase = 'active';
      p = clamp01((attackProgress - 0.3) / 0.4);
    } else if (attackPhase === 'recovery') {
      phase = 'recovery';
      p = clamp01((attackProgress - 0.7) / 0.3);
    } else if (attackProgress > 0) {
      if (attackProgress < 0.3) {
        phase = 'windup';
        p = attackProgress / 0.3;
      } else if (attackProgress < 0.7) {
        phase = 'active';
        p = (attackProgress - 0.3) / 0.4;
      } else {
        phase = 'recovery';
        p = clamp01((attackProgress - 0.7) / 0.3);
      }
    } else {
      phase = 'idle';
      p = 0;
    }

    carry = spec.carry?.idle ?? null;

    if (phase === 'windup') {
      pose = lerpPose(idle, spec.poses.windup, easeInQuad(p));
      torso = torsoLerp(tIdle, tWindup, easeInQuad(p));
      draw = p;
      ikBlend = 1 - easeInQuad(p);
      reach = g2Always ? 1 : easeInQuad(p);
    } else if (phase === 'active') {
      pose = lerpPose(spec.poses.windup, spec.poses.active, easeOutCubic(p));
      torso = torsoLerp(tWindup, tActive, easeOutCubic(p));
      draw = 1 - easeOutCubic(p);
      ikBlend = 0;
      reach = 1;
    } else if (phase === 'recovery') {
      pose = lerpPose(spec.poses.active, idle, smoothstep(p));
      torso = torsoLerp(tActive, tIdle, smoothstep(p));
      draw = 0;
      ikBlend = smoothstep(p);
      reach = g2Always ? 1 : 1 - smoothstep(p);
    } else {
      pose = idle;
      torso = tIdle;
      ikBlend = carry ? 1 : 0;
      reach = g2Always ? 1 : 0;
    }
    phaseProg = p;
  } else if (anim === 'run' || anim === 'walk' || anim === 'dash') {
    const isWalk = anim === 'walk';
    const swing = Math.sin(animTime * (anim === 'run' ? 12.5 : isWalk ? 8.5 : 15)) * (isWalk ? 0.2 : 0.35);
    const base = spec.poses.run;
    pose = {
      ...base,
      shX: base.shX + swing,
      shLX: (base.shLX ?? -1.3) - swing,
    };
    carry = spec.carry?.run ?? spec.carry?.idle ?? null;
    torso = spec.torso?.run ?? {};
    ikBlend = carry ? 1 : 0;
    reach = g2Always ? 1 : 0;
  } else if (anim === 'block') {
    if (spec.block) {
      pose = spec.block;
    } else {
      // No authored block yet: guard with the idle carry instead of stale Euler.
      pose = idle;
      carry = spec.carry?.idle ?? null;
    }
    torso = spec.torso?.block ?? {};
    ikBlend = carry ? 1 : 0;
    reach = g2Always ? 1 : 0;
  } else {
    // idle / crouch / special → idle carry pose with breathing
    const b = Math.sin(animTime * 3.5);
    pose = {
      ...idle,
      shX: idle.shX + b * 0.05,
      shLX: (idle.shLX ?? -1.3) - b * 0.04,
    };
    carry = spec.carry?.idle ?? null;
    torso = spec.torso?.idle ?? {};
    ikBlend = carry ? 1 : 0;
    reach = g2Always ? 1 : 0;
  }

  // Flurry oscillation during the active phase
  if (spec.activeOsc && phase === 'active') {
    const o = spec.activeOsc;
    const s = Math.sin(phaseProg * o.freq);
    pose = {
      ...pose,
      shX: pose.shX + s * o.ampR,
      shLX: (pose.shLX ?? -1.3) - s * o.ampL,
    };
  }

  return { pose, carry, axis: carry?.axis ?? null, torso, ikBlend, reach, weight, phaseProg, phase, draw };
}

// ---------------------------------------------------------------------------
// Finger grips
// ---------------------------------------------------------------------------

export type FingerName = 'index' | 'middle' | 'ring' | 'pinky' | 'thumb';

/** Curl amounts (radians) per grip; applied about the rest-pose curl axis computed in FighterModel3D. */
const GRIP_CURLS: Record<GripId, Record<FingerName, number>> = {
  fist: { index: 0.95, middle: 1.25, ring: 1.3, pinky: 1.35, thumb: 1.0 },
  fist_tight: { index: 1.3, middle: 1.55, ring: 1.6, pinky: 1.65, thumb: 1.25 },
  claw_bar: { index: 0.8, middle: 0.95, ring: 1.0, pinky: 1.05, thumb: 1.15 },
  index_point: { index: 0.15, middle: 1.3, ring: 1.35, pinky: 1.4, thumb: 0.8 },
  palm_flat: { index: 0.2, middle: 0.2, ring: 0.22, pinky: 0.25, thumb: 0.3 },
  draw_pinch: { index: 0.45, middle: 1.2, ring: 1.25, pinky: 1.3, thumb: 0.55 },
  trigger: { index: 0.4, middle: 1.3, ring: 1.35, pinky: 1.4, thumb: 0.9 },
  guide_open: { index: 0.5, middle: 0.5, ring: 0.55, pinky: 0.6, thumb: 0.45 },
};

/** Full curl amount (radians) for a grip/finger; phalanx shares are applied by the caller. */
export function gripCurlAmount(grip: GripId, finger: FingerName): number {
  return GRIP_CURLS[grip][finger];
}

/**
 * Legacy Euler fallback (bone-local) used only when a finger's rest-pose curl
 * axis wasn't captured: curl = NEGATIVE rotation about local X, thumb opposes
 * about local Z. The glTF path uses the computed axis + gripCurlAmount instead.
 */
export function fingerCurlEuler(grip: GripId, finger: FingerName, side: 'R' | 'L'): [number, number, number] {
  const amount = GRIP_CURLS[grip][finger];
  if (finger === 'thumb') {
    const oppose = amount * 0.45;
    return [-amount * 0.8, 0, side === 'R' ? -oppose : oppose];
  }
  return [-amount, 0, 0];
}

// ---------------------------------------------------------------------------
// Two-bone arm IK (secondary hand → weapon grip2)
// ---------------------------------------------------------------------------

const _ikDir = new THREE.Vector3();
const _ikAxis = new THREE.Vector3();
const _ikTmp = new THREE.Vector3();

export interface ArmIkResult {
  upperDir: THREE.Vector3;
  foreDir: THREE.Vector3;
}

/**
 * Analytic 2-bone IK. Returns desired world-space upper-arm and forearm
 * directions from `shoulder` to `target`. `outward` biases the elbow toward a
 * natural bend (pass the character's lateral direction for that side).
 */
export function solveArmIK(
  shoulder: THREE.Vector3,
  target: THREE.Vector3,
  upperLen: number,
  foreLen: number,
  fwd: THREE.Vector3,
  outward: THREE.Vector3,
  out?: ArmIkResult
): ArmIkResult | null {
  const result = out ?? { upperDir: new THREE.Vector3(), foreDir: new THREE.Vector3() };
  _ikDir.subVectors(target, shoulder);
  let d = _ikDir.length();
  const minD = Math.abs(upperLen - foreLen) + 1e-3;
  const maxD = upperLen + foreLen - 1e-3;
  if (d < 1e-5) return null;
  if (d > maxD) {
    // Target out of reach: point straight at it, elbow nearly straight.
    _ikDir.normalize();
    d = maxD;
  } else if (d < minD) {
    _ikDir.normalize();
    d = minD;
  } else {
    _ikDir.normalize();
  }

  // Angle between upper arm and the shoulder→target line (law of cosines).
  const cosA = (upperLen * upperLen + d * d - foreLen * foreLen) / (2 * upperLen * d);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));

  // Bend axis: perpendicular to the aim line, biased outward from the body.
  _ikAxis.crossVectors(_ikDir, outward);
  if (_ikAxis.lengthSq() < 1e-6) {
    _ikAxis.crossVectors(_ikDir, fwd);
    if (_ikAxis.lengthSq() < 1e-6) _ikAxis.set(1, 0, 0);
  }
  _ikAxis.normalize();

  // Rotate the aim line by `a` around the bend axis → upper-arm direction.
  result.upperDir
    .copy(_ikDir)
    .multiplyScalar(Math.cos(a))
    .addScaledVector(_ikTmp.crossVectors(_ikAxis, _ikDir), Math.sin(a))
    .normalize();

  // elbow = shoulder + upperDir * upperLen ; foreDir = normalize(target - elbow)
  result.foreDir.copy(target).sub(_ikTmp.copy(shoulder).addScaledVector(result.upperDir, upperLen));
  if (result.foreDir.lengthSq() < 1e-8) result.foreDir.copy(_ikDir);
  else result.foreDir.normalize();

  return result;
}
