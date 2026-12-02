import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, LogOut, Flame } from 'lucide-react';
import { ABILITIES } from '../data/abilities';
import { ARENAS } from '../data/arenas';
import { ELEMENTS } from '../data/elements';
import { ROLES } from '../data/roles';
import { audioEngine } from '../game/AudioEngine';
import { GameEngine } from '../game/GameEngine';
import { HudSnapshot } from '../game/runtimeTypes';
import { BattleRenderer3D } from '../game3d/BattleRenderer3D';
import {
  ArenaId,
  Difficulty,
  FighterBuild,
  GameSettings,
  MatchSummary,
} from '../types/game';

interface Props {
  mode: 'quick' | 'daily' | 'challenge';
  arenaId: ArenaId;
  difficulty: Difficulty;
  p1Build: FighterBuild;
  p2Build: FighterBuild;
  dailyDate?: string;
  settings: GameSettings;
  onMatchEnd: (summary: MatchSummary) => void;
  onQuit: () => void;
}

export const BattleScreen: React.FC<Props> = ({
  mode,
  arenaId,
  difficulty,
  p1Build,
  p2Build,
  dailyDate,
  settings,
  onMatchEnd,
  onQuit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>({
    timeRemaining: 90,
    elapsed: 0,
    suddenDeath: false,
    suddenDeathCountdown: null,
    p1Hp: 250,
    p1MaxHp: 250,
    p1Ult: 0,
    p1Awakening: 0,
    p1Combo: 0,
    p1Cooldowns: [0, 0, 0],
    p1Statuses: [],
    p2Hp: 250,
    p2MaxHp: 250,
    p2Ult: 0,
    p2Awakening: 0,
    p2Combo: 0,
    p2Cooldowns: [0, 0, 0],
    p2Statuses: [],
    koBanner: null,
  });

  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860;
      setIsTouchDevice(hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const glCanvas = glCanvasRef.current;
    if (!canvas || !glCanvas) return;
    audioEngine.stopAmbient();

    let renderer3d: BattleRenderer3D | null = null;
    try {
      renderer3d = new BattleRenderer3D(glCanvas, {
        arena: ARENAS[arenaId],
        p1Build,
        p2Build,
      });
    } catch {
      renderer3d = null;
    }

    const engine = new GameEngine(
      canvas,
      {
        mode,
        arenaId,
        difficulty,
        p1Build,
        p2Build,
        screenShake: settings.screenShake,
        dailyDate,
        headlessRender: renderer3d !== null,
      },
      {
        onHudUpdate: (snap) => setHud(snap),
        onMatchEnd: (summary) => onMatchEnd(summary),
        onRenderFrame: (snap) => renderer3d?.renderFrame(snap),
      }
    );
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      renderer3d?.dispose();
      engineRef.current = null;
    };
  }, [mode, arenaId, difficulty, p1Build, p2Build, dailyDate, settings.screenShake, onMatchEnd]);

  const togglePause = () => {
    setPaused((prev) => {
      const next = !prev;
      engineRef.current?.setPaused(next);
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const bindTouch = (action: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchButton(action, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setTouchButton(action, false);
    },
    onPointerLeave: () => engineRef.current?.setTouchButton(action, false),
    onPointerCancel: () => engineRef.current?.setTouchButton(action, false),
  });

  const showTouch =
    settings.touchControls === 'always' || (settings.touchControls === 'auto' && isTouchDevice);

  const p1Elem = ELEMENTS[p1Build.element];
  const p2Elem = ELEMENTS[p2Build.element];
  const arenaDef = ARENAS[arenaId];
  const p1Pct = (hud.p1Hp / Math.max(1, hud.p1MaxHp)) * 100;
  const p2Pct = (hud.p2Hp / Math.max(1, hud.p2MaxHp)) * 100;

  return (
    <div className="cf-battle-shell">
      {/* Skewed Fighting-Game Top HUD */}
      <div style={{ width: '100%', maxWidth: 1200, marginBottom: 8 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: 14, alignItems: 'center' }}>
          {/* P1 Skewed Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
              <strong style={{ color: '#00f0ff', letterSpacing: '0.05em' }}>{p1Build.name}</strong>
              <span style={{ fontWeight: 700 }}>{hud.p1Hp} / {hud.p1MaxHp}</span>
            </div>
            <div className="cf-hp-track">
              {/* Delayed trailing white/crimson damage bar */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: `${p1Pct}%`,
                  background: '#ff1e56',
                  transition: 'width 0.55s ease-out',
                }}
              />
              <div
                style={{
                  position: 'relative',
                  width: `${p1Pct}%`,
                  height: '100%',
                  background: `linear-gradient(90deg, #00f0ff, ${p1Elem.color})`,
                  transition: 'width 0.08s linear',
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: '0.68rem' }}>
              <span style={{ color: 'var(--text-muted)' }}>{ROLES[p1Build.role].name}</span>
              <div style={{ display: 'flex', gap: 4 }}>
                {hud.p1Statuses.map((s) => (
                  <span key={s} className="cf-tag" style={{ padding: '1px 6px', fontSize: '0.6rem' }}>{s}</span>
                ))}
              </div>
            </div>
            {/* Shadow Energy Bar */}
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ flex: 1, height: 6, background: '#0b1020', borderRadius: 99, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${hud.p1Awakening > 0 ? (hud.p1Awakening / 6) * 100 : hud.p1Ult}%`,
                    height: '100%',
                    background: hud.p1Awakening > 0 ? '#ffd166' : hud.p1Ult >= 100 ? '#ff6b00' : '#9d4edd',
                  }}
                />
              </div>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, color: hud.p1Ult >= 100 ? '#ffd166' : 'var(--text-muted)' }}>
                {hud.p1Awakening > 0 ? `AWAKENED ${hud.p1Awakening}s` : hud.p1Ult >= 100 ? 'SPACE: AWAKEN!' : `${hud.p1Ult}%`}
              </span>
            </div>
          </div>

          {/* Center Timer Crest */}
          <div
            className="cf-panel"
            style={{
              textAlign: 'center',
              minWidth: 102,
              padding: '6px 12px',
              borderColor: hud.suddenDeath ? '#ff1e56' : 'rgba(255,209,102,0.45)',
            }}
          >
            <div
              style={{
                fontSize: '1.75rem',
                fontWeight: 900,
                lineHeight: 1,
                color: hud.suddenDeath ? '#ff1e56' : hud.suddenDeathCountdown !== null ? '#ff6b00' : '#ffffff',
              }}
            >
              {hud.timeRemaining}
            </div>
            <div style={{ fontSize: '0.6rem', color: hud.suddenDeath ? '#ff1e56' : 'var(--gold)', fontWeight: 800, marginTop: 2 }}>
              {hud.suddenDeath
                ? 'SUDDEN DEATH'
                : hud.suddenDeathCountdown !== null
                ? `HAZARD ${hud.suddenDeathCountdown}s`
                : arenaDef.name}
            </div>
            <button
              className="cf-btn cf-btn-ghost"
              style={{ padding: '2px 8px', fontSize: '0.65rem', marginTop: 4 }}
              onClick={togglePause}
            >
              {paused ? <Play size={11} /> : <Pause size={11} />} {paused ? 'Resume' : 'Pause'}
            </button>
          </div>

          {/* P2 Skewed Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
              <span style={{ fontWeight: 700 }}>{hud.p2Hp} / {hud.p2MaxHp}</span>
              <strong style={{ color: '#ff1e56', letterSpacing: '0.05em' }}>{p2Build.name}</strong>
            </div>
            <div className="cf-hp-track cf-hp-track-right">
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 0,
                  bottom: 0,
                  width: `${p2Pct}%`,
                  background: '#ffffff',
                  transition: 'width 0.55s ease-out',
                }}
              />
              <div
                style={{
                  position: 'relative',
                  width: `${p2Pct}%`,
                  marginLeft: 'auto',
                  height: '100%',
                  background: `linear-gradient(90deg, ${p2Elem.color}, #ff1e56)`,
                  transition: 'width 0.08s linear',
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4, fontSize: '0.68rem' }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {hud.p2Statuses.map((s) => (
                  <span key={s} className="cf-tag" style={{ padding: '1px 6px', fontSize: '0.6rem' }}>{s}</span>
                ))}
              </div>
              <span style={{ color: 'var(--text-muted)' }}>{ROLES[p2Build.role].name}</span>
            </div>
            <div style={{ marginTop: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: '0.68rem', fontWeight: 800, color: 'var(--text-muted)' }}>
                {hud.p2Awakening > 0 ? `AWAKENED ${hud.p2Awakening}s` : `${hud.p2Ult}%`}
              </span>
              <div style={{ flex: 1, height: 6, background: '#0b1020', borderRadius: 99, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${hud.p2Awakening > 0 ? (hud.p2Awakening / 6) * 100 : hud.p2Ult}%`,
                    marginLeft: 'auto',
                    height: '100%',
                    background: hud.p2Awakening > 0 ? '#ffd166' : '#ff1e56',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Arena 3D WebGL + 2D HUD Overlay Frame */}
      <div className="cf-arena-frame">
        <canvas ref={glCanvasRef} width={1200} height={675} className="cf-arena-canvas" />
        <canvas
          ref={canvasRef}
          width={1200}
          height={675}
          className="cf-arena-canvas"
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        />

        {hud.p1Combo >= 2 && (
          <div
            style={{
              position: 'absolute',
              left: 20,
              top: 24,
              fontWeight: 900,
              fontSize: '1.35rem',
              color: '#ffd166',
              textShadow: '0 2px 12px #000',
              pointerEvents: 'none',
            }}
          >
            {hud.p1Combo} HIT COMBO!
          </div>
        )}

        {hud.p2Combo >= 2 && (
          <div
            style={{
              position: 'absolute',
              right: 20,
              top: 24,
              fontWeight: 900,
              fontSize: '1.35rem',
              color: '#ff1e56',
              textShadow: '0 2px 12px #000',
              pointerEvents: 'none',
            }}
          >
            {hud.p2Combo} HIT COMBO!
          </div>
        )}

        {paused && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: 'rgba(4,6,12,0.82)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              zIndex: 15,
            }}
          >
            <h2 style={{ margin: 0, letterSpacing: '0.14em' }}>PAUSED</h2>
            <div
              className="cf-panel"
              style={{
                padding: '14px 20px',
                maxWidth: 480,
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '7px 18px',
                fontSize: '0.78rem',
              }}
            >
              <div><kbd>A/D</kbd> Move (Idle/Back = Guard)</div>
              <div><kbd>W</kbd> Jump • <kbd>S</kbd> Crouch</div>
              <div><kbd>Shift</kbd> or <kbd>2×A/D</kbd> Dash</div>
              <div><kbd>J</kbd> Weapon (+Dir / 3×Combo)</div>
              <div><kbd>K</kbd> Kick (+Dir)</div>
              <div><kbd>J+K</kbd> Unblockable Heavy</div>
              <div style={{ gridColumn: '1 / -1' }}>
                <kbd>L</kbd> Special 1 • <kbd>→/↑+L</kbd> Special 2 • <kbd>↓+L</kbd> Special 3
              </div>
              <div style={{ gridColumn: '1 / -1', color: 'var(--gold)' }}>
                <kbd>Space</kbd> AWAKEN (at 100%)
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="cf-btn cf-btn-primary" onClick={togglePause}>
                <Play size={16} /> Resume Match
              </button>
              <button className="cf-btn cf-btn-danger" onClick={onQuit}>
                <LogOut size={16} /> Exit Match
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Streamlined Bottom Controls & Special Cooldowns */}
      <div
        style={{
          width: '100%',
          maxWidth: 1200,
          marginTop: 8,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <div className="cf-panel" style={{ padding: '6px 10px', fontSize: '0.72rem' }}>
            <kbd>J</kbd> Weapon • <kbd>K</kbd> Kick • <kbd>J+K</kbd> Break • <kbd>Shift</kbd> Dash
          </div>
          {p1Build.abilities.map((abId, idx) => {
            const cd = hud.p1Cooldowns[idx];
            const keys = ['L', '→+L', '↓+L'];
            return (
              <div
                key={abId}
                className="cf-panel"
                style={{
                  padding: '6px 10px',
                  fontSize: '0.72rem',
                  borderColor: cd <= 0 ? 'var(--cyan)' : 'rgba(148,163,184,0.2)',
                  opacity: cd <= 0 ? 1 : 0.65,
                }}
              >
                <kbd>{keys[idx]}</kbd> {ABILITIES[abId].shortName}{' '}
                <strong style={{ color: cd <= 0 ? '#06d6a0' : '#ffd166' }}>
                  {cd <= 0 ? 'READY' : `${cd.toFixed(1)}s`}
                </strong>
              </div>
            );
          })}
        </div>

        <button
          className={`cf-btn ${hud.p1Ult >= 100 ? 'cf-btn-gold' : 'cf-btn-ghost'}`}
          disabled={hud.p1Ult < 100}
          style={{
            padding: '6px 14px',
            fontSize: '0.72rem',
            boxShadow: hud.p1Ult >= 100 ? '0 0 18px rgba(255, 209, 102, 0.55)' : undefined,
          }}
          onClick={() => {
            engineRef.current?.setTouchButton('awakening', true);
            setTimeout(() => engineRef.current?.setTouchButton('awakening', false), 80);
          }}
        >
          <Flame size={14} /> {hud.p1Ult >= 100 ? 'SPACE: AWAKEN NOW!' : `AWAKEN ${hud.p1Ult}%`}
        </button>
      </div>

      {/* Streamlined Mobile Touch Controls */}
      {showTouch && (
        <div
          style={{
            width: '100%',
            maxWidth: 1200,
            marginTop: 12,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            padding: '0 6px',
          }}
        >
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button className="cf-touch-btn" {...bindTouch('left')}>◀</button>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              <button className="cf-touch-btn" {...bindTouch('jump')}>JUMP</button>
              <button className="cf-touch-btn" {...bindTouch('crouch')}>LOW</button>
              <button className="cf-touch-btn" {...bindTouch('dash')}>DASH</button>
            </div>
            <button className="cf-touch-btn" {...bindTouch('right')}>▶</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 52px)', gap: 8 }}>
            <button className="cf-touch-btn" style={{ borderColor: '#ffd166' }} {...bindTouch('sp1')}>SP1</button>
            <button className="cf-touch-btn" style={{ borderColor: '#ffd166' }} {...bindTouch('sp2')}>SP2</button>
            <button className="cf-touch-btn" style={{ borderColor: '#ffd166' }} {...bindTouch('sp3')}>SP3</button>
            <button className="cf-touch-btn" style={{ borderColor: '#ff1e56' }} {...bindTouch('attack')}>WPN</button>
            <button className="cf-touch-btn" style={{ borderColor: '#00f0ff' }} {...bindTouch('kick')}>KICK</button>
            <button className="cf-touch-btn" style={{ borderColor: '#ff6b00' }} {...bindTouch('heavy')}>BRK</button>
            <button
              className="cf-touch-btn"
              style={{
                gridColumn: '1 / -1',
                width: '100%',
                borderRadius: 12,
                height: 40,
                borderColor: hud.p1Ult >= 100 ? '#ffd166' : 'rgba(148,163,184,0.3)',
                background: hud.p1Ult >= 100 ? 'rgba(255,107,0,0.45)' : 'rgba(8,12,24,0.7)',
              }}
              {...bindTouch('awakening')}
            >
              AWAKEN
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
