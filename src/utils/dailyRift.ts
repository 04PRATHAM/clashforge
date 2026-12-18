import { ArenaId, Difficulty, FighterBuild } from '../types/game';
import { generateRandomFighter } from './randomizer';

// Deterministic Mulberry32 PRNG seeded by UTC date string
function hashDateString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DAILY_PREFIXES = [
  'RIFT WARDEN',
  'CHRONO',
  'OMEGA',
  'ASTRAL',
  'SOLAR',
  'KALPA',
  'NEURAL',
  'ECLIPSE',
];

const DAILY_NOUNS = [
  'RAVAN-X',
  'KALIYUGA',
  'VAJRA-BOT',
  'BHISHMA-9',
  'GARUDA-PRIME',
  'ASHWATTHAMA',
  'SURYA-PROTOCOL',
  'NAGA-CORE',
];

export function getUtcDateKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export interface DailyRiftConfig {
  dateKey: string;
  boss: FighterBuild;
  arena: ArenaId;
  difficulty: Difficulty;
}

export function getDailyRiftBoss(date = new Date()): DailyRiftConfig {
  const dateKey = getUtcDateKey(date);
  const rng = mulberry32(hashDateString(`CLASHFORGE_DAILY_${dateKey}`));
  const boss = generateRandomFighter(rng);
  const prefix = DAILY_PREFIXES[Math.floor(rng() * DAILY_PREFIXES.length)];
  const noun = DAILY_NOUNS[Math.floor(rng() * DAILY_NOUNS.length)];
  boss.id = `daily_boss_${dateKey}`;
  boss.name = `${prefix} ${noun}`;
  boss.title = `DAILY RIFT ANOMALY (${dateKey})`;

  const arenas: ArenaId[] = ['cyber_rooftop', 'mythic_temple', 'shattered_spire'];
  const arena: ArenaId = arenas[Math.floor(rng() * arenas.length)];
  const diffRoll = rng();
  const difficulty: Difficulty = diffRoll > 0.55 ? 'hard' : 'normal';

  return {
    dateKey,
    boss,
    arena,
    difficulty,
  };
}
