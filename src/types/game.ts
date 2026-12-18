export type RoleId =
  | 'heavy_knight'
  | 'colossus_tanker'
  | 'dual_swordist'
  | 'arcane_weaver'
  | 'mecha_gunner'
  | 'maharathi_warrior'
  | 'asura_titan'
  | 'kalari_assassin';

export type WeaponId =
  | 'colossal_greatsword'
  | 'twin_daggers'
  | 'grappling_chain'
  | 'cyber_railgun'
  | 'tower_shield'
  | 'rocket_hammer'
  | 'sudarshana_chakram'
  | 'colossal_gada'
  | 'vajra_trishul'
  | 'urumi_whip'
  | 'bagh_nakh'
  | 'gandiva_bow';

export type AbilityId =
  | 'flash_step'
  | 'meteor_drop'
  | 'gravity_well'
  | 'blade_tornado'
  | 'laser_barrage'
  | 'brahmastra_beam'
  | 'nagastra_serpent'
  | 'maya_clone'
  | 'berserk_roar'
  | 'counter_shield';

export type ElementId = 'agni' | 'indra' | 'vayu' | 'cryo' | 'kala';

export type AuraStyle =
  | 'cyber_circuit'
  | 'chakra_mandala'
  | 'ember_flare'
  | 'lightning_halo'
  | 'void_rift'
  | 'frost_mist';

export type CapeStyle = 'none' | 'cyber_scarf' | 'royal_cape' | 'energy_wings';

export type ArenaId = 'cyber_rooftop' | 'mythic_temple' | 'shattered_spire';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type ScreenId =
  | 'menu'
  | 'forge'
  | 'quick_fight'
  | 'daily_rift'
  | 'challenge'
  | 'my_fighters'
  | 'tutorial'
  | 'settings'
  | 'battle'
  | 'results'
  | 'campaign';

export interface FighterStatsAllocation {
  vitality: number; // 0..10
  agility: number;  // 0..10
  power: number;    // 0..10
}

export interface FighterColors {
  primary: string;
  secondary: string;
  glow: string;
  visor: string;
}

export interface FighterBuild {
  id: string;
  name: string;
  title?: string;
  role: RoleId;
  weapon: WeaponId;
  abilities: [AbilityId, AbilityId, AbilityId];
  element: ElementId;
  stats: FighterStatsAllocation;
  colors: FighterColors;
  aura: AuraStyle;
  cape: CapeStyle;
  createdAt?: number;
}

export interface ComputedStats {
  maxHp: number;
  moveSpeed: number;
  jumpForce: number;
  damageMultiplier: number;
  defenseReduction: number; // 0..0.35
  dashCooldown: number;
  weight: number;
}

export interface RoleDefinition {
  id: RoleId;
  name: string;
  archetype: string;
  description: string;
  passiveName: string;
  passiveDesc: string;
  baseHp: number;
  baseSpeed: number;
  baseDefense: number;
  basePower: number;
  jumpPower: number;
  width: number;
  height: number;
  silhouette: {
    shoulderWidth: number;
    torsoWidth: number;
    headScale: number;
    armThickness: number;
    legThickness: number;
    floatOffset: number;
    hornsOrCrest: 'visor_crest' | 'heavy_helm' | 'dual_band' | 'crown_halo' | 'mecha_pod' | 'maharathi_mukut' | 'asura_horns' | 'assassin_hood';
  };
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  category: 'cyber' | 'indian';
  description: string;
  damage: number;
  speedRating: number; // 1..10 display
  rangeRating: number; // 1..10 display
  damageRating: number; // 1..10 display
  windup: number;     // seconds
  active: number;     // seconds
  recovery: number;   // seconds
  cooldown: number;   // seconds
  reach: number;      // px
  knockbackX: number;
  knockbackY: number;
  hitstop: number;
  style:
    | 'heavy_sweep'
    | 'multi_slash'
    | 'chain_pull'
    | 'railgun'
    | 'shield_bash'
    | 'ground_slam'
    | 'boomerang_disc'
    | 'gada_smash'
    | 'trishul_thrust'
    | 'whip_spin'
    | 'claw_flurry'
    | 'energy_bow';
}

export interface AbilityDefinition {
  id: AbilityId;
  name: string;
  shortName: string;
  description: string;
  cooldown: number;
  windup: number;
  duration: number;
  recovery: number;
  baseDamage: number;
  tag: 'Mobility' | 'Burst' | 'Control' | 'Projectile' | 'Defense' | 'Buff';
}

export interface ElementDefinition {
  id: ElementId;
  name: string;
  subtitle: string;
  color: string;
  secondaryColor: string;
  glowColor: string;
  description: string;
  statusName: string;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
}

export interface JumpPad {
  x: number;
  y: number;
  w: number;
  forceY: number;
}

export interface DestructibleProp {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: 'cyber_crate' | 'holo_pylon' | 'temple_pillar' | 'agni_brazier' | 'core_crystal';
}

export interface ArenaDefinition {
  id: ArenaId;
  name: string;
  subtitle: string;
  description: string;
  width: number;
  height: number;
  groundY: number;
  suddenDeathName: string;
  platforms: Platform[];
  jumpPads: JumpPad[];
  props: DestructibleProp[];
}

export type FighterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'crouch'
  | 'jump'
  | 'fall'
  | 'dash'
  | 'attack'
  | 'kick'
  | 'special'
  | 'block'
  | 'hit'
  | 'victory'
  | 'defeat';

export type AttackVariant =
  | 'neutral_1'
  | 'neutral_2'
  | 'neutral_3'
  | 'forward_lunge'
  | 'up_antier'
  | 'low_sweep'
  | 'heavy_breaker'
  | 'kick_snap'
  | 'kick_push'
  | 'kick_low'
  | 'kick_high';

export interface MatchSummary {
  winnerSide: 'p1' | 'p2' | 'draw';
  mode: 'quick' | 'daily' | 'challenge' | 'campaign';
  arena: ArenaId;
  difficulty: Difficulty;
  durationSeconds: number;
  p1Build: FighterBuild;
  p2Build: FighterBuild;
  p1RemainingHp: number;
  p1MaxHp: number;
  p2RemainingHp: number;
  p2MaxHp: number;
  p1HighestCombo: number;
  p2HighestCombo: number;
  p1DamageDealt: number;
  p2DamageDealt: number;
  suddenDeathTriggered: boolean;
  dailyDate?: string;
  isNewBest?: boolean;
}

export interface GameSettings {
  soundEnabled: boolean;
  volume: number; // 0..1
  defaultDifficulty: Difficulty;
  touchControls: 'auto' | 'always' | 'off';
  screenShake: boolean;
  inkOutline?: boolean;
  auraQuality?: 'low' | 'high';
}

export interface DailyRiftRecord {
  date: string;
  bestTimeSeconds: number | null;
  attempts: number;
  victories: number;
}

/**
 * Optional behavior overrides for the AI. Campaign encounters use this to give
 * each opponent a distinct, readable personality without touching core combat.
 * Everything here is scoped to the AIController instance it is passed to.
 */
export interface AITuning {
  /** Seconds between AI decisions (overrides difficulty default). */
  reactInterval?: number;
  blockChance?: number;
  dodgeChance?: number;
  specialChance?: number;
  /** 0..1 chance the AI prefers its heavy (guard-break) attack when in range. */
  heavyBias?: number;
  /** 0..1 chance to break off and re-position instead of pressing offense. */
  strafeChance?: number;
  /** 0..1 chance to enter a prolonged block stance (alternate defense). */
  holdBlockChance?: number;
  /** How long a held block lasts, seconds. */
  holdBlockDuration?: number;
  /** Extra pause after issuing an attack (creates committed counter windows). */
  attackPause?: number;
  /** Added/subtracted from preferred engagement range, px. */
  preferredRangeBias?: number;
  /** Dual-pattern fighters alternate between zone and rush every few seconds. */
  pattern?: 'dual';
}

export interface CampaignBossRules {
  /** HP fraction at which phase 2 triggers (e.g. 0.5). */
  phase2Threshold: number;
  /** Tuning swapped in when phase 2 triggers. */
  phase2Tuning: AITuning;
  /** Readable name of the signature move announced on phase change. */
  signatureMoveName: string;
}

export interface CampaignMatchRules {
  encounterId: string;
  aiTuning?: AITuning;
  boss?: CampaignBossRules;
}
