import { ArenaDefinition, ArenaId } from '../types/game';

export const ARENAS: Record<ArenaId, ArenaDefinition> = {
  cyber_rooftop: {
    id: 'cyber_rooftop',
    name: 'CYBER NEON ROOFTOP',
    subtitle: 'Sector-9 Skybridge',
    description: 'High-altitude megacity helipad bathed in holographic rain, jump boosters, and closing laser gates.',
    width: 1200,
    height: 675,
    groundY: 575,
    suddenDeathName: 'CLOSING LASER BARRIERS',
    platforms: [
      { x: 185, y: 350, w: 215, h: 18, oneWay: true },
      { x: 800, y: 350, w: 215, h: 18, oneWay: true },
    ],
    jumpPads: [
      { x: 110, y: 563, w: 72, forceY: -860 },
      { x: 1018, y: 563, w: 72, forceY: -860 },
    ],
    props: [
      { id: 'cr_1', x: 350, y: 525, w: 46, h: 50, hp: 45, maxHp: 45, kind: 'cyber_crate' },
      { id: 'cr_2', x: 804, y: 525, w: 46, h: 50, hp: 45, maxHp: 45, kind: 'cyber_crate' },
      { id: 'cr_3', x: 582, y: 522, w: 36, h: 53, hp: 40, maxHp: 40, kind: 'holo_pylon' },
    ],
  },
  mythic_temple: {
    id: 'mythic_temple',
    name: 'NEON MYTHIC TEMPLE',
    subtitle: 'Astral Mandapa',
    description: 'Ancient floating sanctuary inscribed with glowing golden mandalas, lotus pads, and the Ring of Agni.',
    width: 1200,
    height: 675,
    groundY: 575,
    suddenDeathName: 'RING OF AGNI',
    platforms: [
      { x: 235, y: 350, w: 205, h: 18, oneWay: true },
      { x: 760, y: 350, w: 205, h: 18, oneWay: true },
    ],
    jumpPads: [
      { x: 560, y: 563, w: 80, forceY: -880 },
    ],
    props: [
      { id: 'mt_1', x: 260, y: 515, w: 42, h: 60, hp: 55, maxHp: 55, kind: 'temple_pillar' },
      { id: 'mt_2', x: 898, y: 515, w: 42, h: 60, hp: 55, maxHp: 55, kind: 'temple_pillar' },
      { id: 'mt_3', x: 318, y: 302, w: 40, h: 48, hp: 40, maxHp: 40, kind: 'agni_brazier' },
    ],
  },
  shattered_spire: {
    id: 'shattered_spire',
    name: 'SHATTERED SPIRE',
    subtitle: 'CRYSTAL VAULT',
    description: 'A vertical arena of floating crystal platforms suspended in void, with shifting gravity zones and destructible core.',
    width: 1100,
    height: 700,
    groundY: 550,
    suddenDeathName: 'VOID EDGE',
    platforms: [
      { x: 220, y: 390, w: 230, h: 20, oneWay: true },
      { x: 650, y: 390, w: 230, h: 20, oneWay: true },
      { x: 450, y: 225, w: 200, h: 20, oneWay: true },
    ],
    jumpPads: [
      { x: 260, y: 538, w: 80, forceY: -900 },
      { x: 760, y: 538, w: 80, forceY: -900 },
    ],
    props: [
      { id: 'ss_1', x: 520, y: 490, w: 60, h: 60, hp: 80, maxHp: 80, kind: 'core_crystal' },
    ],
  },
};

export const ARENA_LIST: ArenaDefinition[] = Object.values(ARENAS);
