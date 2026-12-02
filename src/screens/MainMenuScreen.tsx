import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  Flame,
  Hammer,
  Settings,
  Share2,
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
  onToggleSound: () => void;
  onNavigate: (screen: ScreenId) => void;
}

export const MainMenuScreen: React.FC<Props> = ({
  activeFighter,
  soundEnabled,
  onToggleSound,
  onNavigate,
}) => {
  const [visits, setVisits] = useState(0);

  useEffect(() => {
    const key = 'clashforge_visits';
    let n = 0;
    try {
      n = Number(localStorage.getItem(key)) || 0;
    } catch {
      n = 0;
    }
    n += 1;
    try {
      localStorage.setItem(key, String(n));
    } catch {
      // storage may be blocked/quota-full
    }
    setVisits(n);
  }, []);

  const handleSelect = (screen: ScreenId) => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    if (soundEnabled) audioEngine.startAmbient();
    onNavigate(screen);
  };

  const elem = ELEMENTS[activeFighter.element];
  const role = ROLES[activeFighter.role];
  const weapon = WEAPONS[activeFighter.weapon];

  return (
    <div
      style={{
        minHeight: '100vh',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        padding: '28px 32px',
      }}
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
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background:
            'linear-gradient(90deg, rgba(4, 6, 12, 0.92) 0%, rgba(4, 6, 12, 0.78) 38%, rgba(4, 6, 12, 0.24) 66%, transparent 100%)',
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      {/* Top-Right Subtle Utility Controls */}
      <div style={{ position: 'fixed', top: 18, right: 20, zIndex: 10, display: 'flex', gap: 8 }}>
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
        {/* Left: Game Title & Clean Action Blades */}
        <div>
          <div
            style={{
              fontSize: '0.74rem',
              fontWeight: 900,
              letterSpacing: '0.32em',
              color: 'var(--cyan)',
              marginBottom: 4,
              textShadow: '0 2px 10px rgba(0, 0, 0, 0.95)',
            }}
          >
            ASTRA &amp; CYBER
          </div>
          <div
            style={{
              fontSize: '0.68rem',
              fontWeight: 800,
              color: '#ffd166',
              marginBottom: 10,
              letterSpacing: '0.1em',
              textShadow: '0 2px 8px rgba(0,0,0,0.9)',
            }}
          >
            Visitors: {visits}
          </div>

          <h1
            className="cf-title-gradient"
            style={{
              margin: '0 0 8px',
              fontSize: 'clamp(2.5rem, 5.4vw, 3.85rem)',
              fontWeight: 900,
              letterSpacing: '0.06em',
              lineHeight: 0.96,
              filter: 'drop-shadow(0 4px 18px rgba(0, 0, 0, 0.96)) drop-shadow(0 0 4px rgba(0, 0, 0, 0.9))',
            }}
          >
            CLASHFORGE
          </h1>

          <p
            style={{
              margin: '0 0 26px',
              color: '#ffe08a',
              fontWeight: 800,
              letterSpacing: '0.12em',
              fontSize: '0.75rem',
              textShadow: '0 2px 10px rgba(0, 0, 0, 0.98)',
            }}
          >
            FORGE YOUR WARRIOR. BREAK THE ARENA. BECOME LEGEND.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 9, maxWidth: 380 }}>
            <button
              className="cf-menu-blade cf-menu-blade-gold"
              style={{ padding: '15px 20px' }}
              onClick={() => handleSelect('quick_fight')}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                <Swords size={21} color="#ffd166" />
                <span style={{ fontWeight: 900, fontSize: '1.05rem', letterSpacing: '0.1em' }}>
                  QUICK FIGHT
                </span>
              </div>
              <ChevronRight size={19} color="#ffd166" />
            </button>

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
          </div>

          {/* Sleek Active Champion Nameplate */}
          <div
            onClick={() => handleSelect('forge')}
            style={{
              marginTop: 18,
              maxWidth: 380,
              padding: '10px 14px',
              borderLeft: `3px solid ${elem.color}`,
              background: 'linear-gradient(90deg, rgba(12, 18, 32, 0.85), rgba(12, 18, 32, 0.25))',
              cursor: 'pointer',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <div style={{ fontWeight: 900, fontSize: '0.92rem', letterSpacing: '0.06em' }}>
                {activeFighter.name}
              </div>
              <div style={{ fontSize: '0.72rem', color: elem.color, fontWeight: 700 }}>
                {role.name} • {weapon.name}
              </div>
            </div>
            <span style={{ fontSize: '0.68rem', color: 'var(--cyan)', fontWeight: 800, letterSpacing: '0.08em' }}>
              ARMORY →
            </span>
          </div>
        </div>

        <div />
      </div>
    </div>
  );
};
