import {
  AITuning,
  ArenaId,
  CampaignBossRules,
  Difficulty,
  FighterBuild,
} from '../types/game';

export interface CampaignEncounter {
  id: string;
  index: number; // 0-based position in the ladder
  name: string;
  subtitle: string;
  /** One-line tactical hint shown on the Campaign screen before the fight. */
  hint: string;
  /** Pre-fight control hint shown in-battle (uses the real mapped controls). */
  controlHint?: string;
  arenaId: ArenaId;
  difficulty: Difficulty;
  opponent: FighterBuild;
  aiTuning?: AITuning;
  boss?: CampaignBossRules;
  isBoss?: boolean;
}

/**
 * The six-encounter CLASHFORGE campaign ladder.
 * Encounters are hand-authored: real roles, real weapons, real abilities —
 * every id here is validated against src/data/{roles,weapons,abilities,elements}.
 */
export const CAMPAIGN_ENCOUNTERS: CampaignEncounter[] = [
  {
    id: 'trial_of_steel',
    index: 0,
    name: 'TRIAL OF STEEL',
    subtitle: 'THE WARDEN TESTS YOUR NERVE',
    hint: 'The Warden telegraphs heavy swings — punish the recovery after each one.',
    controlHint: 'J = Weapon • K = Kick • J+K = Heavy Break • Shift = Dash',
    arenaId: 'cyber_rooftop',
    difficulty: 'easy',
    opponent: {
      id: 'campaign_iron_warden',
      name: 'IRON WARDEN',
      title: 'THE TELEGRAPHED JUDGEMENT',
      role: 'heavy_knight',
      weapon: 'colossal_greatsword',
      abilities: ['berserk_roar', 'counter_shield', 'flash_step'],
      element: 'indra',
      stats: { vitality: 4, agility: 1, power: 3 },
      colors: {
        primary: '#8c1d2c',
        secondary: '#e8e6e3',
        glow: '#ff4d4d',
        visor: '#ffd166',
      },
      aura: 'ember_flare',
      cape: 'royal_cape',
    },
    aiTuning: {
      heavyBias: 0.6,
      attackPause: 0.5,
      reactInterval: 0.2,
      dodgeChance: 0.2,
    },
  },
  {
    id: 'whip_of_the_wild',
    index: 1,
    name: 'WHIP OF THE WILD',
    subtitle: 'THE STRIDER DANCES AROUND YOU',
    hint: 'The Strider keeps changing distance and flanks — chase only when she commits.',
    arenaId: 'mythic_temple',
    difficulty: 'normal',
    opponent: {
      id: 'campaign_shadow_strider',
      name: 'SHADOW STRIDER',
      title: 'THE GREEN GHOST',
      role: 'kalari_assassin',
      weapon: 'urumi_whip',
      abilities: ['flash_step', 'blade_tornado', 'maya_clone'],
      element: 'vayu',
      stats: { vitality: 2, agility: 5, power: 2 },
      colors: {
        primary: '#0e2a1c',
        secondary: '#06d6a0',
        glow: '#80ffdb',
        visor: '#80ffdb',
      },
      aura: 'cyber_circuit',
      cape: 'cyber_scarf',
    },
    aiTuning: {
      strafeChance: 0.5,
      dodgeChance: 0.5,
      preferredRangeBias: -24,
      reactInterval: 0.14,
    },
  },
  {
    id: 'oath_of_the_bastion',
    index: 2,
    name: 'OATH OF THE BASTION',
    subtitle: 'THE SECOND WARDEN HOLDS THE LINE',
    hint: 'The Bastion alternates defense and committed counters. Break the guard, then strike.',
    controlHint: 'Block: hold nothing near the opponent (auto-guard) • J+K = Heavy Break shatters guard',
    arenaId: 'cyber_rooftop',
    difficulty: 'normal',
    opponent: {
      id: 'campaign_bastion_oath',
      name: 'BASTION OATH',
      title: 'THE STEEL BULWARK',
      role: 'heavy_knight',
      weapon: 'tower_shield',
      abilities: ['counter_shield', 'berserk_roar', 'meteor_drop'],
      element: 'cryo',
      stats: { vitality: 5, agility: 1, power: 3 },
      colors: {
        primary: '#25354f',
        secondary: '#7dd3fc',
        glow: '#38bdf8',
        visor: '#e2e8f0',
      },
      aura: 'frost_mist',
      cape: 'royal_cape',
    },
    aiTuning: {
      holdBlockChance: 0.4,
      holdBlockDuration: 1.1,
      heavyBias: 0.45,
      attackPause: 0.55,
      blockChance: 0.6,
      reactInterval: 0.16,
    },
  },
  {
    id: 'pulse_sentinel',
    index: 3,
    name: 'PULSE SENTINEL',
    subtitle: 'THE SENTINEL PATTERNS ITS FIRE',
    hint: 'The Sentinel fires in bursts with recovery gaps — dash through the lull and close in.',
    arenaId: 'mythic_temple',
    difficulty: 'normal',
    opponent: {
      id: 'campaign_pulse_sentinel',
      name: 'PULSE SENTINEL',
      title: 'THE CYBER SENTINEL',
      role: 'mecha_gunner',
      weapon: 'cyber_railgun',
      abilities: ['laser_barrage', 'flash_step', 'gravity_well'],
      element: 'agni',
      stats: { vitality: 3, agility: 3, power: 3 },
      colors: {
        primary: '#dbe4ee',
        secondary: '#00f0ff',
        glow: '#00f0ff',
        visor: '#ff1e56',
      },
      aura: 'cyber_circuit',
      cape: 'none',
    },
    aiTuning: {
      attackPause: 0.6,
      specialChance: 0.5,
      reactInterval: 0.14,
      preferredRangeBias: 60,
      dodgeChance: 0.45,
    },
  },
  {
    id: 'neon_maharathi',
    index: 4,
    name: 'NEON MAHARATHI',
    subtitle: 'THE MAHARATHI SWITCHES STANCES',
    hint: 'The Maharathi alternates CHAKRA ZONE and WHEEL RUSH — read the stance, then answer it.',
    arenaId: 'cyber_rooftop',
    difficulty: 'hard',
    opponent: {
      id: 'campaign_neon_maharathi',
      name: 'NEON MAHARATHI',
      title: 'THE GOLDEN DISCIPLE',
      role: 'maharathi_warrior',
      weapon: 'sudarshana_chakram',
      abilities: ['gravity_well', 'counter_shield', 'laser_barrage'],
      element: 'agni',
      stats: { vitality: 3, agility: 3, power: 4 },
      colors: {
        primary: '#3b1442',
        secondary: '#ffd166',
        glow: '#ff4da6',
        visor: '#00f0ff',
      },
      aura: 'chakra_mandala',
      cape: 'royal_cape',
    },
    aiTuning: {
      pattern: 'dual',
      reactInterval: 0.12,
      specialChance: 0.55,
      dodgeChance: 0.5,
      attackPause: 0.35,
    },
  },
  {
    id: 'asura_incarnate',
    index: 5,
    name: 'ASURA INCARNATE',
    subtitle: 'THE FINAL BOSS AWAKENS',
    hint: 'The Asura Titan grows deadlier below half health. Survive Phase 2 — every slam leaves an opening.',
    controlHint: 'J+K = Heavy Break • Shift = Dash • Space = Awaken when your gauge is full',
    arenaId: 'mythic_temple',
    difficulty: 'hard',
    isBoss: true,
    opponent: {
      id: 'campaign_asura_incarnate',
      name: 'ASURA INCARNATE',
      title: 'THE CRIMSON TITAN',
      role: 'asura_titan',
      weapon: 'colossal_gada',
      abilities: ['berserk_roar', 'meteor_drop', 'brahmastra_beam'],
      element: 'indra',
      stats: { vitality: 5, agility: 2, power: 5 },
      colors: {
        primary: '#2b0a0f',
        secondary: '#ff1e56',
        glow: '#ff6b00',
        visor: '#ffd166',
      },
      aura: 'lightning_halo',
      cape: 'energy_wings',
    },
    aiTuning: {
      holdBlockChance: 0.3,
      holdBlockDuration: 0.9,
      heavyBias: 0.35,
      attackPause: 0.4,
      reactInterval: 0.15,
    },
    boss: {
      phase2Threshold: 0.5,
      signatureMoveName: 'VAJRA SLAM',
      phase2Tuning: {
        heavyBias: 0.8,
        attackPause: 0.7,
        reactInterval: 0.09,
        specialChance: 0.6,
        dodgeChance: 0.55,
      },
    },
  },
];

export function getCampaignEncounter(id: string): CampaignEncounter | undefined {
  return CAMPAIGN_ENCOUNTERS.find((e) => e.id === id);
}

export function getCampaignEncounterByIndex(index: number): CampaignEncounter | undefined {
  return CAMPAIGN_ENCOUNTERS.find((e) => e.index === index);
}
