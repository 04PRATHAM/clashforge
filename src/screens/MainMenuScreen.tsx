import React from 'react';
import {
  BookOpen,
  ChevronRight,
  Flag,
  Flame,
  Hammer,
  Settings,
  Share2,
  SlidersHorizontal,
  Swords,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MenuBackdropCanvas } from '../components/MenuBackdropCanvas';
import { ELEMENTS } from '../data/elements';
import { STARTER_PRESETS } from '../data/presets';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import { FighterBuild, ScreenId } from '../types/game';

interface Props {
  activeFighter: FighterBuild;
  soundEnabled: boolean;
  winStreak?: number;
  onToggleSound: () => void;
  onInstantQuickFight: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export const MainMenuScreen: React.FC<Props> = ({
  activeFighter,
  soundEnabled,
  winStreak = 0,
  onToggleSound,
  onInstantQuickFight,
  onNavigate,
}) => {
  const handleSelect = (screen: ScreenId) => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    if (soundEnabled) audioEngine.startAmbient();
    onNavigate(screen);
  };

  const handleInstantFight = () => {
    audioEngine.unlock();
    audioEngine.playSpecial();
    onInstantQuickFight();
  };

  const elem = ELEMENTS[activeFighter.element];
  const role = ROLES[activeFighter.role];
  const weapon = WEAPONS[activeFighter.weapon];

  return (
    <div
      className="cf-main-menu"
      onPointerDown={() => {
        audioEngine.unlock();
        if (soundEnabled) audioEngine.startAmbient();
      }}
    >
      <MenuBackdropCanvas
        leftFighter={activeFighter}
        rightFighter={
          activeFighter.id === STARTER_PRESETS[0].id
            ? STARTER_PRESETS[1]
            : STARTER_PRESETS[0]
        }
      />

      {/* Left Readability Scrim: keeps CLASHFORGE title & subtitle razor-sharp over 3D temple lighting */}
      <div className="cf-menu-scrim" />

      {/* Top-Right Subtle Utility Controls */}
      <div className="cf-menu-utils">
        {winStreak > 0 && (
          <div className="cf-streak-pill" style={{ padding: '5px 11px', fontSize: '0.74rem' }}>
            🔥 STREAK: {winStreak}
          </div>
        )}
        <button
          className="cf-btn cf-btn-ghost"
          style={{ padding: '8px 11px' }}
          onClick={(e) => {
            e.stopPropagation();
            audioEngine.unlock();
            onToggleSound();
          }}
          title={soundEnabled ? 'Mute Audio' : 'Enable Audio'}
          aria-label="Toggle Audio"
        >
          {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
        <button
          className="cf-btn cf-btn-ghost"
          style={{ padding: '8px 11px' }}
          onClick={() => handleSelect('settings')}
          title="Settings"
          aria-label="Settings"
        >
          <Settings size={17} />
        </button>
      </div>

      <div className="cf-menu-layout">
        {/* Left: Game Title & Secondary Mode Blades */}
        <div>
          <div className="cf-main-title cf-menu-kicker">
            ASTRA &amp; CYBER
          </div>

          <h1 className="cf-title-gradient cf-section-title cf-menu-title">
            CLASHFORGE
          </h1>

          <p className="cf-section-subtitle cf-menu-subtitle">
            FORGE YOUR WARRIOR. BREAK THE ARENA. BECOME LEGEND.
          </p>

          <div className="cf-button-column cf-menu-blades">
            <button
              className="cf-menu-blade cf-menu-blade-primary"
              style={{ padding: '14px 20px' }}
              onClick={() => handleSelect('forge')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <Hammer size={20} color="#00f0ff" />
                <span style={{ fontWeight: 900, fontSize: '0.98rem', letterSpacing: '0.09em' }}>
                  ENTER THE FORGE
                </span>
              </div>
              <ChevronRight size={18} color="#00f0ff" />
            </button>

            <button
              className="cf-menu-blade"
              style={{ padding: '13px 20px', borderLeft: '3px solid #ffd166' }}
              onClick={() => handleSelect('quick_fight')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <SlidersHorizontal size={18} color="#ffd166" />
                <span style={{ fontWeight: 800, fontSize: '0.92rem', letterSpacing: '0.08em' }}>
                  MATCH SETUP
                </span>
              </div>
              <ChevronRight size={17} color="#ffd166" />
            </button>

            <button
              className="cf-menu-blade"
              style={{ padding: '14px 20px', borderLeft: '3px solid #ff6b00' }}
              onClick={() => handleSelect('campaign')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <Flag size={19} color="#ff6b00" />
                <span style={{ fontWeight: 900, fontSize: '0.92rem', letterSpacing: '0.08em' }}>
                  CAMPAIGN
                </span>
              </div>
              <ChevronRight size={17} color="#ff6b00" />
            </button>

            <button className="cf-menu-blade" onClick={() => handleSelect('daily_rift')}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <Flame size={19} color="#ff6b00" />
                <span style={{ fontWeight: 800, fontSize: '0.92rem', letterSpacing: '0.08em' }}>
                  DAILY RIFT
                </span>
              </div>
              <ChevronRight size={17} />
            </button>

            <button className="cf-menu-blade" onClick={() => handleSelect('challenge')}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <Share2 size={19} color="#c77dff" />
                <span style={{ fontWeight: 800, fontSize: '0.92rem', letterSpacing: '0.08em' }}>
                  CHALLENGE A FRIEND
                </span>
              </div>
              <ChevronRight size={17} />
            </button>

            <button className="cf-menu-blade" onClick={() => handleSelect('my_fighters')}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <Users size={19} color="#00f0ff" />
                <span style={{ fontWeight: 800, fontSize: '0.92rem', letterSpacing: '0.08em' }}>
                  MY FIGHTERS
                </span>
              </div>
              <ChevronRight size={17} />
            </button>

            <button className="cf-menu-blade" onClick={() => handleSelect('tutorial')}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <BookOpen size={19} color="#06d6a0" />
                <span style={{ fontWeight: 800, fontSize: '0.92rem', letterSpacing: '0.08em' }}>
                  TRAINING DOJO
                </span>
              </div>
              <ChevronRight size={17} />
            </button>

            {/* Sleek Active Champion Nameplate */}
            <div
              className="cf-menu-active-bar"
              onClick={() => handleSelect('forge')}
              style={{
                marginTop: 9,
                padding: '10px 14px',
                borderLeft: `3px solid ${elem.color}`,
                background: 'linear-gradient(90deg, rgba(12, 18, 32, 0.85), rgba(12, 18, 32, 0.25))',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div className="cf-menu-active-name" style={{ fontWeight: 900, fontSize: '0.92rem', letterSpacing: '0.06em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {activeFighter.name}
                </div>
                <div className="cf-menu-active-meta" style={{ fontSize: '0.72rem', color: elem.color, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {role.name} • {weapon.name}
                </div>
              </div>
              <span style={{ fontSize: '0.68rem', color: 'var(--cyan)', fontWeight: 800, letterSpacing: '0.08em', flexShrink: 0, marginLeft: 8 }}>
                ARMORY →
              </span>
            </div>
          </div>
        </div>

        {/* Center-Right Hero 1-Click Play CTA */}
        <div className="cf-menu-hero-cta-wrap">
          <button
            className="cf-quick-cta"
            onClick={handleInstantFight}
            aria-label="Quick Fight — Tap to Fight immediately"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Swords size={28} strokeWidth={2.4} color="#090b12" />
              <span style={{ fontWeight: 900, fontSize: 'clamp(1.25rem, 2.6vw, 1.65rem)', letterSpacing: '0.1em' }}>
                QUICK FIGHT
              </span>
            </div>
            <span className="cf-tap-pulse">TAP TO FIGHT</span>
          </button>
          <div style={{ fontSize: '0.74rem', color: '#cbd5e1', fontWeight: 700, letterSpacing: '0.08em', textShadow: '0 2px 10px rgba(0,0,0,0.95)' }}>
            INSTANT 1-CLICK ARENA DUEL • {activeFighter.name}
          </div>
        </div>
      </div>
    </div>
  );
};
