import { ABILITIES, ABILITY_LIST } from '../data/abilities';
import { ELEMENTS, ELEMENT_LIST } from '../data/elements';
import { MAX_STAT_POINTS } from '../data/presets';
import { ROLES, ROLE_LIST } from '../data/roles';
import { WEAPONS, WEAPON_LIST } from '../data/weapons';
import {
  AbilityId,
  AuraStyle,
  CapeStyle,
  ElementId,
  FighterBuild,
  RoleId,
  WeaponId,
} from '../types/game';

const AURA_LIST: AuraStyle[] = [
  'cyber_circuit',
  'chakra_mandala',
  'ember_flare',
  'lightning_halo',
  'void_rift',
  'frost_mist',
];

const CAPE_LIST: CapeStyle[] = ['none', 'cyber_scarf', 'royal_cape', 'energy_wings'];

// Compact versioned URL-safe payload: v1.<base64url(json)>
// Uses indexed codes for enums so links stay short & reliable across messengers.
interface CompactPayloadV1 {
  v: 1;
  n: string;       // name
  t?: string;      // title
  r: number;       // role index
  w: number;       // weapon index
  a: [number, number, number]; // 3 ability indices
  e: number;       // element index
  s: [number, number, number]; // vit, agi, pow
  c: [string, string, string, string]; // hex without #
  u: number;       // aura index
  p: number;       // cape index
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeHex(hex: string, fallback: string): string {
  const cleaned = hex.replace(/^#/, '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  return fallback;
}

export function encodeFighterBuild(build: FighterBuild): string {
  const roleIdx = Math.max(0, ROLE_LIST.findIndex((r) => r.id === build.role));
  const weaponIdx = Math.max(0, WEAPON_LIST.findIndex((w) => w.id === build.weapon));
  const elemIdx = Math.max(0, ELEMENT_LIST.findIndex((e) => e.id === build.element));
  const abIndices: [number, number, number] = [
    Math.max(0, ABILITY_LIST.findIndex((a) => a.id === build.abilities[0])),
    Math.max(0, ABILITY_LIST.findIndex((a) => a.id === build.abilities[1])),
    Math.max(0, ABILITY_LIST.findIndex((a) => a.id === build.abilities[2])),
  ];

  const payload: CompactPayloadV1 = {
    v: 1,
    n: build.name.slice(0, 26).trim() || 'UNNAMED WARRIOR',
    t: build.title ? build.title.slice(0, 32).trim() : undefined,
    r: roleIdx,
    w: weaponIdx,
    a: abIndices,
    e: elemIdx,
    s: [build.stats.vitality, build.stats.agility, build.stats.power],
    c: [
      build.colors.primary.replace('#', ''),
      build.colors.secondary.replace('#', ''),
      build.colors.glow.replace('#', ''),
      build.colors.visor.replace('#', ''),
    ],
    u: Math.max(0, AURA_LIST.indexOf(build.aura)),
    p: Math.max(0, CAPE_LIST.indexOf(build.cape)),
  };

  return `v1.${toBase64Url(JSON.stringify(payload))}`;
}

export function decodeFighterBuild(token: string): { ok: true; fighter: FighterBuild } | { ok: false; error: string } {
  try {
    if (!token || typeof token !== 'string') {
      return { ok: false, error: 'Missing challenge data.' };
    }
    const trimmed = token.trim();
    if (!trimmed.startsWith('v1.')) {
      return { ok: false, error: 'Unsupported or corrupted challenge format.' };
    }
    const rawJson = fromBase64Url(trimmed.slice(3));
    const parsed = JSON.parse(rawJson) as Partial<CompactPayloadV1>;
    if (parsed.v !== 1 || !parsed.n || !Array.isArray(parsed.a) || !Array.isArray(parsed.s) || !Array.isArray(parsed.c)) {
      return { ok: false, error: 'Challenge payload is incomplete.' };
    }

    const roleDef = ROLE_LIST[parsed.r ?? 0];
    const weaponDef = WEAPON_LIST[parsed.w ?? 0];
    const elemDef = ELEMENT_LIST[parsed.e ?? 0];
    if (!roleDef || !weaponDef || !elemDef) {
      return { ok: false, error: 'Challenge references unknown warrior gear.' };
    }

    // Validate 3 unique abilities
    const abSet = new Set<AbilityId>();
    for (const idx of parsed.a) {
      const ab = ABILITY_LIST[idx];
      if (!ab) return { ok: false, error: 'Challenge references invalid special moves.' };
      abSet.add(ab.id);
    }
    if (abSet.size !== 3) {
      for (const fallbackAb of ABILITY_LIST) {
        if (abSet.size >= 3) break;
        abSet.add(fallbackAb.id);
      }
    }
    const abs = Array.from(abSet) as [AbilityId, AbilityId, AbilityId];

    // Validate stat budget <= 10
    let vit = Math.max(0, Math.min(10, Math.floor(Number(parsed.s[0]) || 0)));
    let agi = Math.max(0, Math.min(10, Math.floor(Number(parsed.s[1]) || 0)));
    let pow = Math.max(0, Math.min(10, Math.floor(Number(parsed.s[2]) || 0)));
    while (vit + agi + pow > MAX_STAT_POINTS) {
      if (pow > 0) pow--;
      else if (agi > 0) agi--;
      else if (vit > 0) vit--;
    }

    const aura = AURA_LIST[parsed.u ?? 0] ?? 'cyber_circuit';
    const cape = CAPE_LIST[parsed.p ?? 0] ?? 'none';

    const fighter: FighterBuild = {
      id: `challenger_${Date.now().toString(36)}`,
      name: String(parsed.n).slice(0, 26).toUpperCase(),
      title: parsed.t ? String(parsed.t).slice(0, 32).toUpperCase() : undefined,
      role: roleDef.id as RoleId,
      weapon: weaponDef.id as WeaponId,
      abilities: abs,
      element: elemDef.id as ElementId,
      stats: { vitality: vit, agility: agi, power: pow },
      colors: {
        primary: sanitizeHex(String(parsed.c[0] ?? ''), '#131b2e'),
        secondary: sanitizeHex(String(parsed.c[1] ?? ''), '#00f0ff'),
        glow: sanitizeHex(String(parsed.c[2] ?? ''), '#9d4edd'),
        visor: sanitizeHex(String(parsed.c[3] ?? ''), '#ffd166'),
      },
      aura,
      cape,
    };

    // Double check lookup validity
    if (!ROLES[fighter.role] || !WEAPONS[fighter.weapon] || !ELEMENTS[fighter.element] || !ABILITIES[fighter.abilities[0]]) {
      return { ok: false, error: 'Challenge data failed integrity check.' };
    }

    return { ok: true, fighter };
  } catch {
    return { ok: false, error: 'Could not decode this challenge link. It may be truncated or invalid.' };
  }
}

export function buildChallengeUrl(fighter: FighterBuild): string {
  const token = encodeFighterBuild(fighter);
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('c', token);
  return url.toString();
}

export function readChallengeTokenFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('c') || params.get('challenge');
}

export function clearChallengeTokenFromUrl(): void {
  const url = new URL(window.location.href);
  if (url.searchParams.has('c') || url.searchParams.has('challenge')) {
    url.searchParams.delete('c');
    url.searchParams.delete('challenge');
    window.history.replaceState({}, '', url.toString());
  }
}
