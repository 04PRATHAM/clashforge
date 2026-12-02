/**
 * Reference armor palette measured directly from the provided character
 * turnaround sheets (image.png / image-1.png / image-2.png, copied into
 * public/reference-*.png).
 *
 * The reference characters are realistic armored humanoids rendered in a
 * restrained grayscale palette:
 *  - near-black obsidian armor base
 *  - dark gray armor plates layered over it
 *  - lighter steel trim / plate edges
 *  - subtle warm-brown ambient-occlusion shadows in crevices
 *  - muted cool blue-gray steel on some accents
 *  - NO bright neon; emissive elements are restrained
 *
 * In-game fighters keep their per-build tint but blend it onto this base so
 * they read as the same realistic armored character family as the reference.
 */
export const REFERENCE_ARMOR = {
  /** near-black armor base */
  obsidian: '#0a0a0c',
  /** dark gray armor plate */
  plateDark: '#1c1c1a',
  /** mid gray armor */
  plate: '#262624',
  /** lighter steel trim edge */
  steel: '#393834',
  /** lighter steel plate / accent */
  steelLight: '#515159',
  /** warm-brown ambient-occlusion shadow */
  warmShadow: '#3d2e27',
  /** chainmail / joint undersuit */
  joint: '#141416',
  /** muted warm trim */
  trimWarm: '#443731',
  /** leather */
  leather: '#161922',
  /** fabric */
  cloth: '#0f0f12',
} as const;

/**
 * Reference body archetypes from the turnaround sheets.
 *  - vanguard: Heavy 3D Armored Vanguard (Tank/Juggernaut) — hyper-broad
 *    inverted-triangle shoulders, barrel chest, short neck, pillar legs,
 *    wide grounded stance, oversized layered pauldrons, heavy gauntlets,
 *    neutral gray PBR steel, scratched edge wear + subtle rust.
 *  - duelist: Agile 3D Armored Duelist (Medium/Light Knight) — lean athletic
 *    8-heads-tall, broad shoulders tapering to narrow waist, long limbs,
 *    sculpted calves, segmented medium armor, articulated steel bracers,
 *    thigh tassets, flexible knee greaves, dark gambeson undersuit,
 *    sharp streamlined silhouette, subtle gold filigree trim, dark gunmetal.
 *  - brawler: Stylized 3D Armored Brawler (Hero Shooter/MOBA) — exaggerated
 *    6.5-heads-tall, massive upper torso, thick forearms, oversized gauntlets,
 *    chunky heavy boots, bold chunky beveled plates, thick straps, heavy
 *    squares + aggressive triangular spikes, hand-painted stylized PBR,
 *    color blocking, metallic specular, crisp crevice AO.
 */
export type ReferenceArchetype = 'vanguard' | 'duelist' | 'brawler';

/** Extra warm gold filigree used on duelist trim. */
export const GOLD_FILIGREE = '#b8934a';

/** Map a game role onto one of the three reference archetypes. */
export function referenceArchetype(role: string): ReferenceArchetype {
  switch (role) {
    // Heavy 3D Armored Vanguard — Tank / Juggernaut
    case 'colossus_tanker':
    case 'asura_titan':
      return 'vanguard';
    // Stylized 3D Armored Brawler — hero-shooter frontline
    case 'heavy_knight':
    case 'mecha_gunner':
      return 'brawler';
    // Agile 3D Armored Duelist — medium / light knight
    case 'dual_swordist':
    case 'kalari_assassin':
    case 'maharathi_warrior':
    case 'arcane_weaver':
    default:
      return 'duelist';
  }
}

/** Blend a hex color toward reference grayscale armor, keeping a hint of tint. */
export function blendToReference(hex: string, tintAmount = 0.28): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return REFERENCE_ARMOR.plate;
  const n = parseInt(m[1], 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  // luminance-preserving pull toward mid gray
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const gray = Math.max(28, Math.min(120, lum * 0.55 + 24));
  const k = tintAmount;
  r = Math.round(r * k + gray * (1 - k));
  g = Math.round(g * k + gray * (1 - k));
  b = Math.round(b * k + gray * (1 - k));
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
}
