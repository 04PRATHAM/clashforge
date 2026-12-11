import { ComputedStats, FighterBuild, Difficulty } from '../types/game';
import { ROLES } from './roles';

export const MAX_STAT_POINTS = 10;

export function computeFighterStats(build: FighterBuild, difficulty: Difficulty = 'normal'): ComputedStats {
  const role = ROLES[build.role];
  const vit = Math.max(0, Math.min(10, build.stats.vitality));
  const agi = Math.max(0, Math.min(10, build.stats.agility));
  const pow = Math.max(0, Math.min(10, build.stats.power));

  // Difficulty damage scaling: easy 0.9, normal 1.0, hard 1.15
  const difficultyMult = difficulty === 'hard' ? 1.15 : difficulty === 'easy' ? 0.9 : 1.0;

  return {
    maxHp: Math.round(role.baseHp + vit * 16),
    moveSpeed: Math.round(role.baseSpeed + agi * 15),
    jumpForce: Math.round(role.jumpPower + agi * 12),
    damageMultiplier: Number((role.basePower + pow * 0.045).toFixed(3)) * difficultyMult,
    defenseReduction: Math.min(0.32, role.baseDefense + vit * 0.009),
    dashCooldown: Math.max(0.65, 1.35 - agi * 0.05),
    weight: role.baseHp >= 290 ? 1.25 : role.baseHp <= 210 ? 0.85 : 1.0,
  };
}

export const STARTER_PRESETS: FighterBuild[] = [
  {
    id: 'preset_chai_asura',
    name: 'CHAI-FUELED ASURA',
    title: 'THE UNBALANCED MENACE',
    role: 'asura_titan',
    weapon: 'twin_daggers',
    abilities: ['flash_step', 'nagastra_serpent', 'brahmastra_beam'],
    element: 'indra',
    stats: { vitality: 3, agility: 4, power: 3 },
    colors: {
      primary: '#1b1336',
      secondary: '#ff6b00',
      glow: '#00f0ff',
      visor: '#ffd166',
    },
    aura: 'lightning_halo',
    cape: 'cyber_scarf',
  },
  {
    id: 'preset_cyber_maharathi',
    name: 'CYBER MAHARATHI',
    title: 'THE NEON MAHARATHI',
    role: 'maharathi_warrior',
    weapon: 'sudarshana_chakram',
    abilities: ['gravity_well', 'laser_barrage', 'counter_shield'],
    element: 'agni',
    stats: { vitality: 3, agility: 3, power: 4 },
    colors: {
      primary: '#0f203c',
      secondary: '#ffd166',
      glow: '#ff6b00',
      visor: '#00f0ff',
    },
    aura: 'chakra_mandala',
    cape: 'royal_cape',
  },
  {
    id: 'preset_gada_destroyer',
    name: 'GADA DESTROYER',
    title: 'THE GADA DESTROYER',
    role: 'kalari_assassin',
    weapon: 'colossal_gada',
    abilities: ['meteor_drop', 'blade_tornado', 'berserk_roar'],
    element: 'vayu',
    stats: { vitality: 2, agility: 5, power: 3 },
    colors: {
      primary: '#162426',
      secondary: '#06d6a0',
      glow: '#ffd166',
      visor: '#80ffdb',
    },
    aura: 'cyber_circuit',
    cape: 'cyber_scarf',
  },
  {
    id: 'preset_void_weaver',
    name: 'SHADOW OF KURUKSHETRA',
    title: 'VOID SOVEREIGN',
    role: 'arcane_weaver',
    weapon: 'vajra_trishul',
    abilities: ['maya_clone', 'gravity_well', 'brahmastra_beam'],
    element: 'kala',
    stats: { vitality: 2, agility: 4, power: 4 },
    colors: {
      primary: '#170d2b',
      secondary: '#9d4edd',
      glow: '#c77dff',
      visor: '#00f0ff',
    },
    aura: 'void_rift',
    cape: 'energy_wings',
  },
];
