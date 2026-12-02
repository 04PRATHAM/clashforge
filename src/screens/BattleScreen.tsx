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
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [portrait, setPortrait] = useState(window.innerHeight > window.innerWidth);
  // Mobile landscape phones are often < 500px high -> compact HUD & smaller touch buttons.
  const isCompact = viewport.h < 500;
  const compactBtnStyle: React.CSSProperties = { width: 48, height: 48, minWidth: 48, opacity: 0.92, fontSize: 0.72 };

  useEffect(() => {
    const updateViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setPortrait(window.innerHeight > window.innerWidth);
    };
    const checkTouch = () => {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 860;
      setIsTouchDevice(hasTouch);
    };
    updateViewport();
    checkTouch();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
    };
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
      }, viewport);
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
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        overflow: 'hidden',
        userSelect: 'none',
        touchAction: 'none',
        background: '#040509',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Skewed Fighting-Game Top HUD (absolute top, never scrolls) */}
      <div
        style={{
          position: 'absolute',
          top: 8,
          left: 0,
          right: 0,
          width: '100%',
          maxWidth: 1200,
          margin: '0 auto',
          zIndex: 20,
          pointerEvents: 'none',
          // Compact mobile HUD: shrink slightly, anchored to the top so it never
          // pushes the 3D arena up or off-screen on short (<500px) viewports.
          transform: isCompact ? 'scale(0.9)' : 'scale(1)',
          transformOrigin: 'top',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            gap: 14,
            alignItems: 'center',
            marginLeft: 'auto',
            marginRight: 'auto',
          }}
        >
          {/* P1 Skewed Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
              <strong style={{ color: '#00f0ff', letterSpacing: '0.05em' }}>{p1Build.name}</strong>
              <span style={{ fontWeight: 700 }}>{hud.p1Hp} / {hud.p1MaxHp}</span>
            </div>
            <div className="cf-hp-track">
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

      {/* Portrait advice banner (playable in portrait; non-blocking) */}
      {portrait && (
        <div
          style={{
            position: 'absolute',
            top: 64,
            left: 0,
            right: 0,
            zIndex: 16,
            display: 'flex',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <div
            className="cf-panel"
            style={{
              padding: '6px 12px',
              fontSize: '0.72rem',
              fontWeight: 800,
              color: '#ffd166',
              borderColor: 'rgba(255,209,102,0.45)',
              opacity: 0.92,
              boxShadow: '0 0 16px rgba(255,209,102,0.25)',
            }}
          >
            Rotate phone to Landscape for best view
          </div>
        </div>
      )}

      {/* Arena 3D WebGL + 2D HUD Overlay Frame — full viewport, no scroll/clip */}
      <div
        className="cf-arena-frame"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          maxWidth: 'none',
          maxHeight: 'none',
          borderRadius: 0,
          border: 'none',
          boxShadow: 'none',
          background: '#040509',
        }}
      >
        <canvas ref={glCanvasRef} width={viewport.w} height={viewport.h} className="cf-arena-canvas" />
        <canvas
          ref={canvasRef}
          width={viewport.w}
          height={viewport.h}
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

        {/* Translucent floating touch HUD — corners only, never blocks center of arena */}
        {showTouch && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              zIndex: 22,
            }}
          >
            {/* Bottom-Left: movement pads */}
            <div
              style={{
                position: 'absolute',
                bottom: 12,
                left: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 7,
                pointerEvents: 'auto',
              }}
            >
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="cf-touch-btn" style={isCompact ? compactBtnStyle : undefined} {...bindTouch('left')}>◀</button>
              <button className="cf-touch-btn" style={isCompact ? compactBtnStyle : undefined} {...bindTouch('right')}>▶</button>
            </div>
            <button className="cf-touch-btn" style={isCompact ? compactBtnStyle : undefined} {...bindTouch('jump')}>JUMP</button>
            </div>

            {/* Bottom-Right: ergonomic action arc */}
            <div
              style={{
                position: 'absolute',
                bottom: 10,
                right: 10,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-end',
                gap: 7,
                pointerEvents: 'auto',
              }}
            >
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className="cf-touch-btn"
                  style={
                    isCompact
                      ? { ...compactBtnStyle, minWidth: 'auto' as const, borderColor: '#ff1e56' }
                      : { borderColor: '#ff1e56', minWidth: 46 }
                  }
                  {...bindTouch('attack')}
                >
                  ATK
                </button>
                <button
                  className="cf-touch-btn"
                  style={
                    isCompact
                      ? { ...compactBtnStyle, minWidth: 'auto' as const, borderColor: '#ffd166' }
                      : { borderColor: '#ffd166', minWidth: 46 }
                  }
                  {...bindTouch('heavy')}
                >
                  BRK
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  className="cf-touch-btn"
                  style={
                    isCompact
                      ? { ...compactBtnStyle, minWidth: 'auto' as const, borderColor: '#00f0ff' }
                      : { borderColor: '#00f0ff', minWidth: 44 }
                  }
                  {...bindTouch('sp1')}
                >
                  M1
                </button>
                <button
                  className="cf-touch-btn"
                  style={
                    isCompact
                      ? { ...compactBtnStyle, minWidth: 'auto' as const, borderColor: '#00f0ff' }
                      : { borderColor: '#00f0ff', minWidth: 44 }
                  }
                  {...bindTouch('sp2')}
                >
                  M2
                </button>
                <button
                  className="cf-touch-btn"
                  style={
                    isCompact
                      ? { ...compactBtnStyle, minWidth: 'auto' as const, borderColor: '#00f0ff' }
                      : { borderColor: '#00f0ff', minWidth: 44 }
                  }
                  {...bindTouch('sp3')}
                >
                  M3
                </button>
              </div>
              <button
                className={`cf-touch-btn ${hud.p1Ult >= 100 ? 'cf-btn-gold' : 'cf-btn-ghost'}`}
                style={
                  isCompact
                    ? {
                        ...compactBtnStyle,
                        minWidth: 'auto' as const,
                        borderColor: hud.p1Ult >= 100 ? '#ffd166' : 'rgba(148,163,184,0.3)',
                        background: hud.p1Ult >= 100 ? 'rgba(255,107,0,0.45)' : 'rgba(8,12,24,0.5)',
                      }
                    : {
                        borderColor: hud.p1Ult >= 100 ? '#ffd166' : 'rgba(148,163,184,0.3)',
                        background: hud.p1Ult >= 100 ? 'rgba(255,107,0,0.45)' : 'rgba(8,12,24,0.5)',
                        minWidth: 52,
                      }
                }
                {...bindTouch('awakening')}
              >
                ULT
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom controls only when touch overlay is NOT active (desktop) */}
      {!showTouch && (
        <div
          style={{
            position: 'absolute',
            bottom: 10,
            left: 0,
            right: 0,
            width: '100%',
            maxWidth: 1200,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            pointerEvents: 'auto',
            zIndex: 21,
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
      )}
    </div>
  );
};
