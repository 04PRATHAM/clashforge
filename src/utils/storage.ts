import { STARTER_PRESETS } from '../data/presets';
import { DailyRiftRecord, FighterBuild, GameSettings } from '../types/game';

const KEYS = {
  FIGHTERS: 'clashforge_fighters_v1',
  ACTIVE_FIGHTER: 'clashforge_active_fighter_v1',
  SETTINGS: 'clashforge_settings_v1',
  DAILY_RECORDS: 'clashforge_daily_records_v1',
  ONBOARDING: 'clashforge_onboarding_v2', // v2: flag only set after completing the flow
  CAMPAIGN: 'clashforge_campaign_v1', // v1: { version: 1, completedCount }
};

export interface CampaignSave {
  version: 1;
  /** Number of encounters cleared (0..6). Monotonic: never decreases. */
  completedCount: number;
}

export const CAMPAIGN_TOTAL = 6;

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

export const DEFAULT_SETTINGS: GameSettings = {
  soundEnabled: true,
  volume: 0.65,
  defaultDifficulty: 'normal',
  touchControls: 'auto',
  screenShake: true,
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
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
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
      const parsed = JSON.parse(raw) as FighterBuild;
      if (parsed && parsed.name && parsed.role && parsed.weapon) {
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
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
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

export function loadDailyRecord(dateStr: string): DailyRiftRecord {
  try {
    const raw = localStorage.getItem(KEYS.DAILY_RECORDS);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, DailyRiftRecord>;
      if (map[dateStr]) return map[dateStr];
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
    if (raw) map = JSON.parse(raw);
  } catch {
    map = {};
  }
  const existing = map[dateStr] ?? {
    date: dateStr,
    bestTimeSeconds: null,
    attempts: 0,
    victories: 0,
  };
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
    localStorage.removeItem(KEYS.CAMPAIGN);
  } catch {
    // ignore
  }
}
