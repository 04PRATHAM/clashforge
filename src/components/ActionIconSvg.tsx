import React from 'react';
import { AbilityId } from '../types/game';

export type ActionIconKind =
  | AbilityId
  | 'jump'
  | 'attack'
  | 'kick'
  | 'heavy'
  | 'dash'
  | 'ult'
  | 'left'
  | 'right';

interface ActionIconSvgProps {
  kind: ActionIconKind;
  size?: number;
  color?: string;
  className?: string;
}

export const ActionIconSvg: React.FC<ActionIconSvgProps> = ({
  kind,
  size = 20,
  color = 'currentColor',
  className,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const,
  };

  switch (kind) {
    case 'left':
      return (
        <svg {...common}>
          <path d="M15 5l-7 7 7 7" strokeWidth={2.5} />
          <path d="M19 12H9" opacity={0.65} />
        </svg>
      );

    case 'right':
      return (
        <svg {...common}>
          <path d="M9 5l7 7-7 7" strokeWidth={2.5} />
          <path d="M5 12h10" opacity={0.65} />
        </svg>
      );

    case 'dash':
      return (
        <svg {...common}>
          <path d="M4 9h9l-2.5-3" />
          <path d="M3 14h14l-3.5 4" strokeWidth={2.3} />
          <path d="M17 9l4 3-4 3" />
        </svg>
      );

    case 'jump':
      return (
        <svg {...common}>
          <path d="M12 19V6" strokeWidth={2.4} />
          <path d="M6.5 11.5L12 5.5l5.5 6" strokeWidth={2.5} />
          <path d="M7 20.5h10" opacity={0.6} />
        </svg>
      );

    case 'attack':
      return (
        <svg {...common}>
          <path d="M5 19l5-5" />
          <path d="M6 14l4 4" />
          <path d="M8.5 15.5L19 5l.5 3.5L10.5 17.5" fill={color} fillOpacity={0.22} />
          <path d="M19 19l-5-5" />
          <path d="M18 14l-4 4" />
          <path d="M15.5 15.5L5 5l-.5 3.5 9 9" />
        </svg>
      );

    case 'kick':
      return (
        <svg {...common}>
          <path d="M5 15l5-5 4 2 5-5" strokeWidth={2.3} />
          <path d="M16 5l4 2-2 4" />
          <path d="M4 19h7" opacity={0.65} />
        </svg>
      );

    case 'heavy':
      return (
        <svg {...common}>
          <path d="M14 4l6 6-4 4-6-6 4-4z" fill={color} fillOpacity={0.25} />
          <path d="M11 11L4 18l2 2 7-7" />
          <path d="M5 6l2 2M18 17l2 2" opacity={0.8} />
        </svg>
      );

    case 'ult':
      return (
        <svg {...common}>
          <path
            d="M12 2.5c2.2 3.1 5.5 5.4 5.5 9.6A5.5 5.5 0 0 1 6.5 12c0-2.1.8-3.8 2.1-5.4.1 1.7 1.1 2.7 2.2 2.9-.7-2.2-.2-4.7 1.2-7z"
            fill={color}
            fillOpacity={0.28}
          />
          <circle cx="12" cy="14" r="2.2" fill={color} />
          <path d="M4 9l1.5 1.5M20 9l-1.5 1.5" opacity={0.75} />
        </svg>
      );

    case 'flash_step':
      return (
        <svg {...common}>
          <polygon points="13 2 5 13 11 13 10 22 19 10 13 10 13 2" fill={color} fillOpacity={0.24} />
        </svg>
      );

    case 'meteor_drop':
      return (
        <svg {...common}>
          <circle cx="12" cy="14.5" r="5" fill={color} fillOpacity={0.25} />
          <path d="M15 3l-2.5 5.5M19 5l-3 5M9 4l1 4.5" />
          <path d="M5 20.5h14" strokeWidth={2.2} />
        </svg>
      );

    case 'gravity_well':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="2.2" fill={color} />
          <path d="M12 4a8 8 0 0 1 7.6 5.5" />
          <path d="M12 20a8 8 0 0 1-7.6-5.5" />
          <path d="M7.2 7.2a6.8 6.8 0 0 1 9.6 0" opacity={0.75} />
          <path d="M16.8 16.8a6.8 6.8 0 0 1-9.6 0" opacity={0.75} />
        </svg>
      );

    case 'blade_tornado':
      return (
        <svg {...common}>
          <path d="M4 6h16" />
          <path d="M6 10.5h12" />
          <path d="M8.5 15h7" />
          <path d="M11 19.5h2.5" />
          <path d="M18 4l2 2-2 2M6 12.5l-2 2 2 2" opacity={0.75} />
        </svg>
      );

    case 'laser_barrage':
      return (
        <svg {...common}>
          <circle cx="5" cy="12" r="2.2" fill={color} fillOpacity={0.35} />
          <path d="M8 10l12-4" strokeWidth={2.2} />
          <path d="M8.5 12H21" strokeWidth={2.4} />
          <path d="M8 14l12 4" strokeWidth={2.2} />
        </svg>
      );

    case 'brahmastra_beam':
      return (
        <svg {...common}>
          <polygon points="4,12 8,7 8,17" fill={color} fillOpacity={0.3} />
          <path d="M8 9.5h13M8 12h13M8 14.5h13" strokeWidth={2.2} />
          <path d="M18 6l3 6-3 6" />
        </svg>
      );

    case 'nagastra_serpent':
      return (
        <svg {...common}>
          <path d="M4 17c3-4 4-9 8-9s4 6 8 2" strokeWidth={2.3} />
          <path d="M17.5 8l3 1-1.2 3" />
          <path d="M4 13c1.5-2 3-3 4.5-3" opacity={0.6} />
        </svg>
      );

    case 'maya_clone':
      return (
        <svg {...common}>
          <circle cx="9" cy="7.5" r="2.6" />
          <path d="M4.5 18.5c0-3 2-5 4.5-5s4.5 2 4.5 5" />
          <circle cx="15.5" cy="7.5" r="2.3" opacity={0.6} />
          <path d="M14 13.8c2.2.3 4.5 1.9 4.5 4.7" opacity={0.6} strokeDasharray="2 2" />
        </svg>
      );

    case 'berserk_roar':
      return (
        <svg {...common}>
          <path
            d="M12 3.5l2.1 4.1 4.4.8-3 3.2.8 4.4-4.3-2-4.3 2 .8-4.4-3-3.2 4.4-.8z"
            fill={color}
            fillOpacity={0.22}
          />
          <path d="M4.5 19.5c2-1.5 4.7-2.2 7.5-2.2s5.5.7 7.5 2.2" />
        </svg>
      );

    case 'counter_shield':
      return (
        <svg {...common}>
          <path
            d="M12 3.5l7 2.8v5.5c0 4.6-3 7.8-7 9.2-4-1.4-7-4.6-7-9.2V6.3l7-2.8z"
            fill={color}
            fillOpacity={0.22}
          />
          <path d="M9.5 12.2l1.8 1.8 3.6-4" strokeWidth={2.2} />
        </svg>
      );
  }
};
