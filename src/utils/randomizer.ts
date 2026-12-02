import { ABILITY_LIST } from '../data/abilities';
import { ELEMENT_LIST } from '../data/elements';
import { MAX_STAT_POINTS } from '../data/presets';
import { ROLE_LIST } from '../data/roles';
import { WEAPON_LIST } from '../data/weapons';
import {
  AbilityId,
  AuraStyle,
  CapeStyle,
  FighterBuild,
} from '../types/game';

const FUN_NAMES = [
  'CHAI-FUELED ASURA',
  "GRANDMA'S WRATH",
  'CYBER MAHARATHI',
  'GADA DESTROYER',
  'NEON TITAN',
  'THE LAST SAMOSA',
  'SHADOW OF KURUKSHETRA',
  'MASALA OVERDRIVE',
  'ASTRAL RICKSHAW',
  'VAJRA BYTE',
  'QUANTUM KSHATRIYA',
  'TURBO YODDHA',
  'TANDAVA PROTOCOL',
  'ZERO-PING RAKSHASA',
  'HYPER KALARI',
];

const EPIC_TITLES = [
  'THE UNBALANCED MENACE',
  'THE GADA DESTROYER',
  'THE NEON MAHARATHI',
  'THE LAST ASURA',
  'BREAKER OF RIFTS',
  'SOVEREIGN OF STATIC',
  'WARDEN OF KURUKSHETRA',
  'ARCHITECT OF CHAOS',
  'APEX ANOMALY',
];

const PALETTES = [
  { primary: '#131b2e', secondary: '#00f0ff', glow: '#9d4edd', visor: '#ffd166' },
  { primary: '#220f1c', secondary: '#ff1e56', glow: '#ff6b00', visor: '#00f0ff' },
  { primary: '#11221e', secondary: '#06d6a0', glow: '#ffd166', visor: '#80ffdb' },
  { primary: '#1c1236', secondary: '#c77dff', glow: '#00f0ff', visor: '#ff9e00' },
  { primary: '#26170b', secondary: '#ffd166', glow: '#ff6b00', visor: '#ff1e56' },
  { primary: '#0f172a', secondary: '#38bdf8', glow: '#f43f5e', visor: '#facc15' },
];

const AURA_STYLES: AuraStyle[] = [
  'cyber_circuit',
  'chakra_mandala',
  'ember_flare',
  'lightning_halo',
  'void_rift',
  'frost_mist',
];

const CAPE_STYLES: CapeStyle[] = ['none', 'cyber_scarf', 'royal_cape', 'energy_wings'];

function pickRandom<T>(arr: readonly T[], rng = Math.random): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function generateTitleForBuild(build: FighterBuild): string {
  if (build.title && build.title.trim().length > 0) return build.title;
  if (build.weapon === 'colossal_gada') return 'THE GADA DESTROYER';
  if (build.role === 'maharathi_warrior') return 'THE NEON MAHARATHI';
  if (build.role === 'asura_titan') return 'THE LAST ASURA';
  if (build.element === 'kala') return 'HERALD OF THE VOID';
  if (build.element === 'indra') return 'THUNDER PROTOCOL';
  return 'THE UNBALANCED MENACE';
}

export function generateRandomFighter(seedRng?: () => number): FighterBuild {
  const rng = seedRng ?? Math.random;
  const role = pickRandom(ROLE_LIST, rng).id;
  const weapon = pickRandom(WEAPON_LIST, rng).id;
  const element = pickRandom(ELEMENT_LIST, rng).id;

  // Pick 3 distinct abilities
  const pool = [...ABILITY_LIST];
  const chosen: AbilityId[] = [];
  while (chosen.length < 3 && pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    chosen.push(pool.splice(idx, 1)[0].id);
  }

  // Distribute 10 stat points cleanly
  let vitality = 0;
  let agility = 0;
  let power = 0;
  for (let i = 0; i < MAX_STAT_POINTS; i++) {
    const r = rng();
    if (r < 0.34) vitality++;
    else if (r < 0.67) agility++;
    else power++;
  }

  const palette = pickRandom(PALETTES, rng);

  return {
    id: `cf_${Date.now().toString(36)}_${Math.floor(rng() * 9999)}`,
    name: pickRandom(FUN_NAMES, rng),
    title: pickRandom(EPIC_TITLES, rng),
    role,
    weapon,
    abilities: [chosen[0], chosen[1], chosen[2]],
    element,
    stats: { vitality, agility, power },
    colors: { ...palette },
    aura: pickRandom(AURA_STYLES, rng),
    cape: pickRandom(CAPE_STYLES, rng),
    createdAt: Date.now(),
  };
}
