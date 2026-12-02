import { ElementDefinition, ElementId } from '../types/game';

export const ELEMENTS: Record<ElementId, ElementDefinition> = {
  agni: {
    id: 'agni',
    name: 'AGNI / HELLFIRE',
    subtitle: 'Solar Inferno',
    color: '#ff6b00',
    secondaryColor: '#ff1e56',
    glowColor: '#ff9e00',
    statusName: 'Burn',
    description: 'Ignites targets for searing burn damage over 3 seconds with ember explosions.',
  },
  indra: {
    id: 'indra',
    name: 'INDRA / LIGHTNING',
    subtitle: 'Vajra Surge',
    color: '#00f0ff',
    secondaryColor: '#ffd166',
    glowColor: '#4cc9f0',
    statusName: 'Shock',
    description: 'Channels arcing thunderbolts that micro-interrupt actions (with stun-lock guard).',
  },
  vayu: {
    id: 'vayu',
    name: 'VAYU / WIND',
    subtitle: 'Tempest Gale',
    color: '#06d6a0',
    secondaryColor: '#80ffdb',
    glowColor: '#2ec4b6',
    statusName: 'Gale',
    description: 'Amplifies knockback by +24% and boosts dash & projectile speed.',
  },
  cryo: {
    id: 'cryo',
    name: 'CRYO / FROST',
    subtitle: 'Glacial Stasis',
    color: '#56cfe1',
    secondaryColor: '#caf0f8',
    glowColor: '#48bfe3',
    statusName: 'Chill',
    description: 'Chills foes for 2.5 seconds, slowing their movement and attack tempo by 25%.',
  },
  kala: {
    id: 'kala',
    name: 'KALA / VOID',
    subtitle: 'Abyssal Time',
    color: '#9d4edd',
    secondaryColor: '#c77dff',
    glowColor: '#7b2cbf',
    statusName: 'Void Mark',
    description: 'Crushes defenses with gravitational pull and siphons 12% of elemental hit damage.',
  },
};

export const ELEMENT_LIST: ElementDefinition[] = Object.values(ELEMENTS);
