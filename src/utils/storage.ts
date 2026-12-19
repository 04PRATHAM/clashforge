import { ABILITIES } from '../data/abilities';
import { CAMPAIGN_ENCOUNTERS } from '../data/campaign';
import { ELEMENTS } from '../data/elements';
import { STARTER_PRESETS } from '../data/presets';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { DailyRiftRecord, FighterBuild, GameSettings } from '../types/game';

const VALID_AURAS = new Set([
  'cyber_circuit',
  'chakra_mandala',
  'ember_flare',
  'lightning_halo',
  'void_rift',
  'frost_mist',
]);
const VALID_CAPES = new Set(['none', 'cyber_scarf', 'royal_cape', 'energy_wings']);

function isValidFighterBuild(f: unknown): f is FighterBuild {
  if (!f || typeof f !== 'object') return false;
  const b = f as Partial<FighterBuild>;
  return (
    typeof b.id === 'string' &&
    typeof b.name === 'string' &&
    b.name.length > 0 &&
    typeof b.role === 'string' &&
    b.role in ROLES &&
    typeof b.weapon === 'string' &&
    b.weapon in WEAPONS &&
    typeof b.element === 'string' &&
    b.element in ELEMENTS &&
    Array.isArray(b.abilities) &&
    b.abilities.length === 3 &&
    b.abilities.every((a) => typeof a === 'string' && a in ABILITIES) &&
    !!b.stats &&
    typeof b.stats.vitality === 'number' &&
    typeof b.stats.agility === 'number' &&
    typeof b.stats.power === 'number' &&
    !!b.colors &&
    typeof b.colors.primary === 'string' &&
    typeof b.colors.secondary === 'string' &&
    typeof b.colors.glow === 'string' &&
    typeof b.colors.visor === 'string' &&
    typeof b.aura === 'string' &&
    VALID_AURAS.has(b.aura) &&
    typeof b.cape === 'string' &&
    VALID_CAPES.has(b.cape)
  );
}

const KEYS = {
  FIGHTERS: 'clashforge_fighters_v1',
  ACTIVE_FIGHTER: 'clashforge_active_fighter_v1',
  SETTINGS: 'clashforge_settings_v1',
  DAILY_RECORDS: 'clashforge_daily_records_v1',
  ONBOARDING: 'clashforge_onboarding_v2', // v2: flag only set after completing the flow
  FIRST_MATCH_HINT: 'clashforge_first_match_hint_v1',
  WIN_STREAK: 'clashforge_win_streak_v1',
  CAMPAIGN: 'clashforge_campaign_v1', // v1: { version: 1, completedCount }
  DAILY_LEADERBOARD: 'clashforge_daily_leaderboard_v1',
};

export interface CampaignSave {
  version: 1;
  /** Number of encounters cleared (0..CAMPAIGN_TOTAL). Monotonic: never decreases. */
  completedCount: number;
}

export const CAMPAIGN_TOTAL = CAMPAIGN_ENCOUNTERS.length;

export function loadCampaignProgress(): CampaignSave {
  try {
    const raw = localStorage.getItem(KEYS.CAMPAIGN);
    if (raw) {
      const parsed = JSON.parse(raw) as CampaignSave;
      if (
        parsed &&
        parsed.version === 1 &&
        typeof parsed.completedCount === 'number' &&
        Number.isFinite(parsed.completedCount)
      ) {
        return {
          version: 1,
          completedCount: Math.max(0, Math.min(CAMPAIGN_TOTAL, Math.floor(parsed.completedCount))),
        };
      }
      // obsolete or malformed schema → fresh start rather than crashing
    }
  } catch {
    // storage unavailable/blocked → in-memory default
  }
  return { version: 1, completedCount: 0 };
}

export function saveCampaignProgress(progress: CampaignSave): void {
  try {
    localStorage.setItem(KEYS.CAMPAIGN, JSON.stringify(progress));
  } catch {
    // quota/blocked → progress not persisted, game still playable
  }
}

/**
 * Advance campaign progress after a confirmed victory on encounter `index`.
 * Monotonic + idempotent: duplicate result events, retries, replays of
 * already-cleared stages, and reloads can never skip or move progress back.
 */
export function advanceCampaignProgress(index: number): CampaignSave {
  const current = loadCampaignProgress();
  const next = Math.max(current.completedCount, Math.min(CAMPAIGN_TOTAL, index + 1));
  const save: CampaignSave = { version: 1, completedCount: next };
  saveCampaignProgress(save);
  return save;
}

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(KEYS.ONBOARDING) === '1';
  } catch {
    return true; // storage blocked → don't trap the user behind an overlay
  }
}

export function markOnboardingSeen(): void {
  try {
    localStorage.setItem(KEYS.ONBOARDING, '1');
  } catch {
    // ignore
  }
}

export function hasSeenFirstMatchHint(): boolean {
  try {
    return localStorage.getItem(KEYS.FIRST_MATCH_HINT) === '1';
  } catch {
    return false;
  }
}

export function markFirstMatchHintSeen(): void {
  try {
    localStorage.setItem(KEYS.FIRST_MATCH_HINT, '1');
  } catch {
    // ignore
  }
}

export function loadWinStreak(): number {
  try {
    const raw = localStorage.getItem(KEYS.WIN_STREAK);
    if (!raw) return 0;
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0) return Math.floor(n);
  } catch {
    // ignore
  }
  return 0;
}

export function recordMatchStreak(winnerSide: 'p1' | 'p2' | 'draw'): number {
  const current = loadWinStreak();
  const next = winnerSide === 'p1' ? current + 1 : winnerSide === 'p2' ? 0 : current;
  try {
    localStorage.setItem(KEYS.WIN_STREAK, String(next));
  } catch {
    // ignore
  }
  return next;
}

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  volume: 0.65,
  defaultDifficulty: 'normal',
  touchControls: 'auto',
  screenShake: true,
  inkOutline: false,
  auraQuality: 'high',
};

export function loadSavedFighters(): FighterBuild[] {
  try {
    const raw = localStorage.getItem(KEYS.FIGHTERS);
    if (!raw) {
      const seeded = STARTER_PRESETS.map((p) => ({ ...p, createdAt: Date.now() }));
      localStorage.setItem(KEYS.FIGHTERS, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      const valid = parsed.filter(isValidFighterBuild);
      if (valid.length > 0) return valid;
    }
  } catch {
    // ignore storage errors
  }
  return STARTER_PRESETS.map((p) => ({ ...p }));
}

export function saveFightersList(list: FighterBuild[]): void {
  try {
    localStorage.setItem(KEYS.FIGHTERS, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

export function upsertSavedFighter(fighter: FighterBuild): FighterBuild[] {
  const list = loadSavedFighters();
  const idx = list.findIndex((f) => f.id === fighter.id);
  const updated: FighterBuild = {
    ...fighter,
    createdAt: fighter.createdAt ?? Date.now(),
  };
  if (idx >= 0) {
    list[idx] = updated;
  } else {
    list.unshift(updated);
  }
  saveFightersList(list);
  return list;
}

export function deleteSavedFighter(id: string): FighterBuild[] {
  const list = loadSavedFighters().filter((f) => f.id !== id);
  saveFightersList(list);
  return list;
}

export function loadActiveFighter(): FighterBuild {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_FIGHTER);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidFighterBuild(parsed)) {
        return parsed;
      }
    }
  } catch {
    // fallback
  }
  const saved = loadSavedFighters();
  return saved[0] ?? { ...STARTER_PRESETS[0] };
}

export function saveActiveFighter(fighter: FighterBuild): void {
  try {
    localStorage.setItem(KEYS.ACTIVE_FIGHTER, JSON.stringify(fighter));
  } catch {
    // ignore
  }
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const s = parsed as Record<string, unknown>;
        return {
          soundEnabled:
            typeof s.soundEnabled === 'boolean' ? s.soundEnabled : DEFAULT_SETTINGS.soundEnabled,
          volume:
            typeof s.volume === 'number' && Number.isFinite(s.volume)
              ? Math.max(0, Math.min(1, s.volume))
              : DEFAULT_SETTINGS.volume,
          defaultDifficulty:
            s.defaultDifficulty === 'easy' ||
            s.defaultDifficulty === 'normal' ||
            s.defaultDifficulty === 'hard'
              ? s.defaultDifficulty
              : DEFAULT_SETTINGS.defaultDifficulty,
          touchControls:
            s.touchControls === 'auto' ||
            s.touchControls === 'always' ||
            s.touchControls === 'off'
              ? s.touchControls
              : DEFAULT_SETTINGS.touchControls,
          screenShake:
            typeof s.screenShake === 'boolean' ? s.screenShake : DEFAULT_SETTINGS.screenShake,
          inkOutline:
            typeof s.inkOutline === 'boolean' ? s.inkOutline : DEFAULT_SETTINGS.inkOutline,
          auraQuality:
            s.auraQuality === 'low' || s.auraQuality === 'high'
              ? s.auraQuality
              : DEFAULT_SETTINGS.auraQuality,
        };
      }
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

function normalizeDailyRecord(dateStr: string, entry: unknown): DailyRiftRecord {
  const fallback: DailyRiftRecord = {
    date: dateStr,
    bestTimeSeconds: null,
    attempts: 0,
    victories: 0,
  };
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return fallback;
  const r = entry as Record<string, unknown>;
  return {
    date: typeof r.date === 'string' && r.date.length > 0 ? r.date : dateStr,
    bestTimeSeconds:
      typeof r.bestTimeSeconds === 'number' && Number.isFinite(r.bestTimeSeconds) && r.bestTimeSeconds >= 0
        ? r.bestTimeSeconds
        : null,
    attempts:
      typeof r.attempts === 'number' && Number.isFinite(r.attempts) && r.attempts >= 0
        ? Math.floor(r.attempts)
        : 0,
    victories:
      typeof r.victories === 'number' && Number.isFinite(r.victories) && r.victories >= 0
        ? Math.floor(r.victories)
        : 0,
  };
}

export function loadDailyRecord(dateStr: string): DailyRiftRecord {
  try {
    const raw = localStorage.getItem(KEYS.DAILY_RECORDS);
    if (raw) {
      const map: unknown = JSON.parse(raw);
      if (map && typeof map === 'object' && !Array.isArray(map)) {
        const entry = (map as Record<string, unknown>)[dateStr];
        if (entry !== undefined) return normalizeDailyRecord(dateStr, entry);
      }
    }
  } catch {
    // ignore
  }
  return {
    date: dateStr,
    bestTimeSeconds: null,
    attempts: 0,
    victories: 0,
  };
}

export function recordDailyResult(dateStr: string, won: boolean, durationSeconds: number): { record: DailyRiftRecord; isNewBest: boolean } {
  let map: Record<string, DailyRiftRecord> = {};
  try {
    const raw = localStorage.getItem(KEYS.DAILY_RECORDS);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        map = parsed as Record<string, DailyRiftRecord>;
      }
    }
  } catch {
    map = {};
  }
  const existing = normalizeDailyRecord(dateStr, map[dateStr]);
  existing.attempts += 1;
  let isNewBest = false;
  if (won) {
    existing.victories += 1;
    if (existing.bestTimeSeconds === null || durationSeconds < existing.bestTimeSeconds) {
      existing.bestTimeSeconds = Number(durationSeconds.toFixed(1));
      isNewBest = true;
    }
  }
  map[dateStr] = existing;
  try {
    localStorage.setItem(KEYS.DAILY_RECORDS, JSON.stringify(map));
  } catch {
    // ignore
  }
  return { record: existing, isNewBest };
}

export function clearAllLocalData(): void {
  try {
    localStorage.removeItem(KEYS.FIGHTERS);
    localStorage.removeItem(KEYS.ACTIVE_FIGHTER);
    localStorage.removeItem(KEYS.SETTINGS);
    localStorage.removeItem(KEYS.DAILY_RECORDS);
    localStorage.removeItem(KEYS.ONBOARDING);
    localStorage.removeItem(KEYS.FIRST_MATCH_HINT);
    localStorage.removeItem(KEYS.WIN_STREAK);
    localStorage.removeItem(KEYS.CAMPAIGN);
    localStorage.removeItem(KEYS.DAILY_LEADERBOARD);
  } catch {
    // ignore
  }
}

/** URL-safe base64 encoding of a daily rift record. */
export function encodeDailyLeaderboard(record: DailyRiftRecord): string {
  const payload = JSON.stringify(record);
  return btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Decode a daily rift record from a URL-safe base64 string. */
export function decodeDailyLeaderboard(encoded: string): DailyRiftRecord | null {
  try {
    const clean = encoded.trim();
    if (!clean) return null;
    const padded = clean.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((clean.length + 3) % 4);
    const payload = atob(padded);
    const parsed = JSON.parse(payload) as Partial<DailyRiftRecord>;
    if (
      !parsed ||
      typeof parsed.date !== 'string' ||
      typeof parsed.attempts !== 'number' ||
      typeof parsed.victories !== 'number' ||
      (parsed.bestTimeSeconds !== null && typeof parsed.bestTimeSeconds !== 'number')
    ) {
      return null;
    }
    return parsed as DailyRiftRecord;
  } catch {
    return null;
  }
}
