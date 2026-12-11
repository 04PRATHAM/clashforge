import { AbilityId, AttackVariant, ComputedStats, ElementId, FighterAnimState, FighterBuild } from '../types/game';

export interface FighterRuntime {
  side: 'p1' | 'p2';
  build: FighterBuild;
  stats: ComputedStats;

  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  onPlatform: boolean;
  crouching: boolean;

  hp: number;
  ultimate: number; // 0..100
  awakeningTimer: number;

  jumpsUsed: number;
  airDashesUsed: number;
  dashTimer: number;
  dashCooldown: number;
  dashDir: 1 | -1;

  blocking: boolean;
  autoGuarding: boolean;
  blockHoldTime: number;

  // Weapon & directional martial attack state
  attackPhase: 'none' | 'windup' | 'active' | 'recovery';
  attackTimer: number;
  attackCooldown: number;
  attackSerial: number;
  attackHitTargets: Set<string>;
  multiHitTick: number;
  consecutiveHits: number;
  comboStep: number;
  comboResetTimer: number;
  attackVariant: AttackVariant;
  isKickAttack: boolean;
  isUnblockable: boolean;
  isLowAttack: boolean;

  // Special move state
  abilityCooldowns: [number, number, number];
  activeAbilityIdx: number | null;
  activeAbilityId: AbilityId | null;
  abilityPhase: 'none' | 'windup' | 'active' | 'recovery';
  abilityTimer: number;
  abilitySerial: number;
  abilityHitTargets: Set<string>;
  meteorSlamming: boolean;
  counterStanceTimer: number;
  rageTimer: number;

  // Status & combat telemetry
  hitStunTimer: number;
  hitFlash: number;
  comboReceived: number;
  comboDealt: number;
  comboDealtTimer: number;
  highestCombo: number;
  damageDealt: number;
  lastHitTimer: number;

  // Elemental status effects
  burnTimer: number;
  burnTick: number;
  burnSourceSide: 'p1' | 'p2' | null;
  slowTimer: number;
  shockLockout: number; // prevents infinite lightning stun loops
  voidTimer: number;

  anim: FighterAnimState;
  animTime: number;
}

export interface Projectile {
  id: string;
  owner: 'p1' | 'p2';
  element: ElementId;
  kind:
    | 'railgun_beam'
    | 'chakram'
    | 'arrow'
    | 'chain_hook'
    | 'laser_bolt'
    | 'nagastra'
    | 'shockwave'
    | 'brahmastra';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  width?: number;
  height?: number;
  damage: number;
  knockbackX: number;
  knockbackY: number;
  life: number;
  maxLife: number;
  piercing: boolean;
  homing?: boolean;
  returning?: boolean;
  returnPhase?: boolean;
  originX?: number;
  originY?: number;
  hitTargets: Set<string>;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

export interface ArenaZone {
  id: string;
  owner: 'p1' | 'p2';
  element: ElementId;
  kind: 'gravity_well' | 'maya_clone';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
  damage: number;
  color: string;
  cloneBuild?: FighterBuild;
  cloneFacing?: 1 | -1;
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  crouchHeld: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dashPressed: boolean;
  attackPressed: boolean;
  kickPressed: boolean;
  heavyPressed: boolean;
  special1Pressed: boolean;
  special2Pressed: boolean;
  special3Pressed: boolean;
  blockHeld: boolean;
  awakeningPressed: boolean;
}

export interface HudSnapshot {
  timeRemaining: number;
  elapsed: number;
  suddenDeath: boolean;
  suddenDeathCountdown: number | null;
  p1Hp: number;
  p1MaxHp: number;
  p1Ult: number;
  p1Awakening: number;
  p1Combo: number;
  p1HighestCombo: number;
  p1Cooldowns: [number, number, number];
  p1Statuses: string[];
  p2Hp: number;
  p2MaxHp: number;
  p2Ult: number;
  p2Awakening: number;
  p2Combo: number;
  p2HighestCombo: number;
  p2Cooldowns: [number, number, number];
  p2Statuses: string[];
  koBanner: string | null;
  p1LastHit: number;
  p2LastHit: number;
}
