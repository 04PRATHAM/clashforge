import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, LogOut, Flame } from 'lucide-react';
import { ActionIconSvg } from '../components/ActionIconSvg';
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
  CampaignMatchRules,
  Difficulty,
  FighterBuild,
  GameSettings,
  MatchSummary,
} from '../types/game';
import { cgGameplayStart, cgGameplayStop } from '../utils/crazyGames';
import { hasSeenFirstMatchHint, markFirstMatchHintSeen } from '../utils/storage';

interface Props {
  mode: 'quick' | 'daily' | 'challenge' | 'campaign';
  arenaId: ArenaId;
  difficulty: Difficulty;
  p1Build: FighterBuild;
  p2Build: FighterBuild;
  dailyDate?: string;
  /** Campaign-only engine rules (AI personality + boss phases). */
  campaignRules?: CampaignMatchRules;
  /** Short pre-fight hint shown for the opening seconds of a campaign fight. */
  campaignHint?: string;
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
  campaignRules,
  campaignHint,
  settings,
  onMatchEnd,
  onQuit,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const arenaFrameRef = useRef<HTMLDivElement | null>(null);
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
    p1HighestCombo: 0,
    p1Cooldowns: [0, 0, 0],
    p1Statuses: [],
    p1LastHit: 0,
    p2Hp: 250,
    p2MaxHp: 250,
    p2Ult: 0,
    p2Awakening: 0,
    p2Combo: 0,
    p2HighestCombo: 0,
    p2Cooldowns: [0, 0, 0],
    p2Statuses: [],
    p2LastHit: 0,
    koBanner: null,
  });

  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [portrait, setPortrait] = useState(window.innerHeight > window.innerWidth);
  // Mobile landscape phones are often < 540px high -> compact HUD & smaller touch buttons.
  const isCompact = viewport.h < 540;
  const compactBtnStyle: React.CSSProperties = { width: 48, height: 48, minWidth: 48, opacity: 0.92, fontSize: '0.72rem' };

  useEffect(() => {
    const updateViewport = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      setPortrait(window.innerHeight > window.innerWidth);
    };
    const checkTouch = () => {
      const coarse =
        typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
      const smallViewport = window.innerWidth < 960 || window.innerHeight < 540;
      setIsTouchDevice(coarse || smallViewport);
    };
    const clearHeldTouch = () => {
      for (const act of ['left', 'right', 'jump', 'crouch', 'dash', 'attack', 'kick', 'heavy', 'sp1', 'sp2', 'sp3', 'awakening']) {
        engineRef.current?.setTouchButton(act, false);
      }
    };
    updateViewport();
    checkTouch();
    window.addEventListener('resize', updateViewport);
    window.addEventListener('resize', checkTouch);
    window.addEventListener('orientationchange', updateViewport);
    window.addEventListener('blur', clearHeldTouch);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('resize', checkTouch);
      window.removeEventListener('orientationchange', updateViewport);
      window.removeEventListener('blur', clearHeldTouch);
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
        inkOutline: !!settings.inkOutline,
        auraQuality: settings.auraQuality ?? 'high',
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
        campaign: campaignRules,
      },
      {
        onHudUpdate: (snap: HudSnapshot) => setHud(snap as HudSnapshot),
        onMatchEnd: (summary) => onMatchEnd(summary),
        onRenderFrame: (snap) => renderer3d?.renderFrame(snap),
      }
    );
    engineRef.current = engine;
    engine.start();

    let resizeObs: ResizeObserver | null = null;
    const frameEl = arenaFrameRef.current;
    if (frameEl && typeof ResizeObserver !== 'undefined') {
      resizeObs = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = Math.max(1, Math.round(entry.contentRect.width));
          const h = Math.max(1, Math.round(entry.contentRect.height));
          renderer3d?.resize(w, h);
        }
      });
      resizeObs.observe(frameEl);
      if (frameEl.clientWidth > 0 && frameEl.clientHeight > 0) {
        renderer3d?.resize(frameEl.clientWidth, frameEl.clientHeight);
      }
    }

    return () => {
      resizeObs?.disconnect();
      engine.destroy();
      renderer3d?.dispose();
      engineRef.current = null;
    };
  }, [
    mode,
    arenaId,
    difficulty,
    p1Build,
    p2Build,
    dailyDate,
    campaignRules,
    settings.screenShake,
    settings.inkOutline,
    settings.auraQuality,
    onMatchEnd,
  ]);

  // Campaign pre-fight hint: visible for the opening seconds only
  const [hintVisible, setHintVisible] = useState(false);
  useEffect(() => {
    if (!campaignHint) return;
    setHintVisible(true);
    const t = setTimeout(() => setHintVisible(false), 6500);
    return () => clearTimeout(t);
  }, [campaignHint]);

  // First-match floating control hint: visible up to 4s on a player's very first match,
  // fades out immediately once the player lands their first hit.
  const [firstMatchHintMounted, setFirstMatchHintMounted] = useState(() => !hasSeenFirstMatchHint());
  const [firstMatchHintFading, setFirstMatchHintFading] = useState(false);

  useEffect(() => {
    if (!firstMatchHintMounted) return;
    const timer = window.setTimeout(() => {
      markFirstMatchHintSeen();
      setFirstMatchHintFading(true);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [firstMatchHintMounted]);

  useEffect(() => {
    if (!firstMatchHintMounted || firstMatchHintFading) return;
    if (hud.p2LastHit > 0 || hud.p1Combo > 0 || hud.p2Hp < hud.p2MaxHp) {
      markFirstMatchHintSeen();
      setFirstMatchHintFading(true);
    }
  }, [firstMatchHintMounted, firstMatchHintFading, hud.p2LastHit, hud.p1Combo, hud.p2Hp, hud.p2MaxHp]);

  useEffect(() => {
    if (!firstMatchHintFading) return;
    const t = window.setTimeout(() => setFirstMatchHintMounted(false), 450);
    return () => window.clearTimeout(t);
  }, [firstMatchHintFading]);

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

  // CrazyGames: gameplay is inactive while the match is paused
  useEffect(() => {
    if (paused) cgGameplayStop();
    else cgGameplayStart();
  }, [paused]);

  const bindTouch = (action: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      e.preventDefault();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
      engineRef.current?.setTouchButton(action, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      e.preventDefault();
      try { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
      engineRef.current?.setTouchButton(action, false);
    },
    onPointerCancel: () => engineRef.current?.setTouchButton(action, false),
    onLostPointerCapture: () => engineRef.current?.setTouchButton(action, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, fontSize: portrait ? '0.68rem' : '0.78rem', marginBottom: 4 }}>
              <strong style={{ color: '#00f0ff', letterSpacing: '0.05em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>{p1Build.name}</strong>
              <span style={{ fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>{hud.p1Hp} / {hud.p1MaxHp}</span>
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
              {hud.p1LastHit > 0 && (
                <span
                  style={{
                    fontSize: '0.68rem',
                    fontWeight: 900,
                    color: '#ff1e56',
                    textShadow: '0 1px 6px #000',
                    marginLeft: 4,
                  }}
                >
                  HIT!
                </span>
              )}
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
              style={{ padding: '2px 8px', fontSize: '0.65rem', marginTop: 4, pointerEvents: 'auto' }}
              onClick={togglePause}
            >
              {paused ? <Play size={11} /> : <Pause size={11} />} {paused ? 'Resume' : 'Pause'}
            </button>
          </div>

          {/* P2 Skewed Bar */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, fontSize: portrait ? '0.68rem' : '0.78rem', marginBottom: 4 }}>
              <span style={{ fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0 }}>{hud.p2Hp} / {hud.p2MaxHp}</span>
              <strong style={{ color: '#ff1e56', letterSpacing: '0.05em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, textAlign: 'right' }}>{p2Build.name}</strong>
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
            top: 102,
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
        ref={arenaFrameRef}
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

        {firstMatchHintMounted && (
          <div
            style={{
              position: 'absolute',
              top: campaignHint && hintVisible ? 148 : 96,
              left: '50%',
              transform: 'translateX(-50%)',
              padding: '9px 18px',
              background: 'rgba(6, 10, 20, 0.72)',
              backdropFilter: 'blur(6px)',
              border: '1px solid rgba(0, 240, 255, 0.5)',
              borderRadius: 999,
              color: '#e6faff',
              fontSize: isCompact ? '0.72rem' : '0.84rem',
              fontWeight: 800,
              letterSpacing: '0.06em',
              whiteSpace: 'nowrap',
              boxShadow: '0 0 22px rgba(0, 240, 255, 0.24)',
              pointerEvents: 'none',
              zIndex: 13,
              opacity: firstMatchHintFading ? 0 : 1,
              transition: 'opacity 0.42s ease',
            }}
          >
            Move + Attack [J / ATK] • Special [L]
          </div>
        )}

        {hintVisible && campaignHint && (
          <div
            style={{
              position: 'absolute',
              top: 96,
              left: '50%',
              transform: 'translateX(-50%)',
              maxWidth: 560,
              padding: '9px 16px',
              background: 'rgba(6, 9, 18, 0.9)',
              border: '1px solid rgba(255, 209, 102, 0.55)',
              borderRadius: 8,
              color: '#ffe08a',
              fontSize: '0.8rem',
              fontWeight: 800,
              letterSpacing: '0.04em',
              textAlign: 'center',
              boxShadow: '0 0 22px rgba(255, 209, 102, 0.22)',
              pointerEvents: 'none',
              zIndex: 12,
            }}
          >
            {campaignHint}
          </div>
        )}

        {paused && (
          <div
            className="cf-battle-paused"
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
              maxHeight: '100dvh',
              overflowY: 'auto',
            }}
          >
            <h2 style={{ margin: 0, letterSpacing: '0.14em' }}>PAUSED</h2>
            <div
              className="cf-panel cf-battle-pause-keys"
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
        {showTouch && (() => {
          const k = isCompact ? 0.85 : 1;
          const pSize = isCompact ? 50 : 58;
          const sSize = isCompact ? 42 : 48;
          const arcOffsets = [
            { right: Math.round(136 * k), bottom: Math.round(16 * k) },
            { right: Math.round(124 * k), bottom: Math.round(74 * k) },
            { right: Math.round(64 * k), bottom: Math.round(122 * k) },
          ];
          const labelStyle: React.CSSProperties = {
            fontSize: isCompact ? '0.52rem' : '0.58rem',
            lineHeight: 1,
            fontWeight: 800,
            letterSpacing: '0.03em',
            marginTop: 1,
          };
          const ultReady = hud.p1Ult >= 100;

          return (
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
              {/* Bottom-Left: Left-thumb movement pad (DASH + LOW above LEFT / RIGHT) */}
              <div
                style={{
                  position: 'absolute',
                  bottom: 12,
                  left: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-start',
                  gap: 8,
                  pointerEvents: 'auto',
                }}
              >
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="cf-touch-btn"
                    style={{
                      ...(isCompact ? compactBtnStyle : {}),
                      width: isCompact ? 50 : 56,
                      height: isCompact ? 38 : 42,
                      borderRadius: 999,
                      borderColor: '#38bdf8',
                      flexDirection: 'column',
                    }}
                    aria-label="Dash"
                    {...bindTouch('dash')}
                  >
                    <ActionIconSvg kind="dash" size={isCompact ? 16 : 18} color="#7dd3fc" />
                    <span style={labelStyle}>DASH</span>
                  </button>
                  <button
                    className="cf-touch-btn"
                    style={{
                      ...(isCompact ? compactBtnStyle : {}),
                      width: isCompact ? 50 : 56,
                      height: isCompact ? 38 : 42,
                      borderRadius: 999,
                      borderColor: 'rgba(148,163,184,0.6)',
                      flexDirection: 'column',
                    }}
                    aria-label="Crouch Low Guard"
                    {...bindTouch('crouch')}
                  >
                    <span style={{ fontSize: isCompact ? '0.64rem' : '0.7rem', lineHeight: 1 }}>▼</span>
                    <span style={labelStyle}>LOW</span>
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    className="cf-touch-btn"
                    style={{
                      ...(isCompact ? compactBtnStyle : {}),
                      width: isCompact ? 50 : 56,
                      height: isCompact ? 50 : 56,
                      borderRadius: 16,
                    }}
                    aria-label="Move Left"
                    {...bindTouch('left')}
                  >
                    <ActionIconSvg kind="left" size={isCompact ? 22 : 26} color="#e2f8ff" />
                  </button>
                  <button
                    className="cf-touch-btn"
                    style={{
                      ...(isCompact ? compactBtnStyle : {}),
                      width: isCompact ? 50 : 56,
                      height: isCompact ? 50 : 56,
                      borderRadius: 16,
                    }}
                    aria-label="Move Right"
                    {...bindTouch('right')}
                  >
                    <ActionIconSvg kind="right" size={isCompact ? 22 : 26} color="#e2f8ff" />
                  </button>
                </div>
              </div>

              {/* Bottom-Right: Right-thumb ergonomic arc (JUMP + ATK + BRK + 3 Specials Arc + ULT) */}
              <div
                style={{
                  position: 'absolute',
                  bottom: 12,
                  right: 12,
                  width: Math.round(196 * k),
                  height: Math.round(182 * k),
                  pointerEvents: 'auto',
                }}
              >
                {/* Glowing ULT crown above the arc */}
                <button
                  className={`cf-touch-btn ${ultReady ? 'cf-btn-gold' : 'cf-btn-ghost'}`}
                  style={{
                    position: 'absolute',
                    right: 2,
                    bottom: Math.round(126 * k),
                    width: sSize,
                    height: sSize,
                    borderRadius: '50%',
                    flexDirection: 'column',
                    borderColor: ultReady ? '#ffd166' : 'rgba(148,163,184,0.35)',
                    background: ultReady ? 'rgba(255,107,0,0.52)' : 'rgba(8,12,24,0.55)',
                    boxShadow: ultReady ? '0 0 20px rgba(255,209,102,0.75)' : undefined,
                  }}
                  aria-label="Awakening Ultimate"
                  {...bindTouch('awakening')}
                >
                  <ActionIconSvg kind="ult" size={isCompact ? 17 : 19} color={ultReady ? '#fff7cc' : '#94a3b8'} />
                  <span style={labelStyle}>{ultReady ? 'ULT' : `${hud.p1Ult}%`}</span>
                </button>

                {/* Guard Break button above JUMP */}
                <button
                  className="cf-touch-btn"
                  style={{
                    position: 'absolute',
                    right: 2,
                    bottom: Math.round(68 * k),
                    width: sSize,
                    height: sSize,
                    borderRadius: '50%',
                    flexDirection: 'column',
                    borderColor: '#ffd166',
                  }}
                  aria-label="Guard Break"
                  {...bindTouch('heavy')}
                >
                  <ActionIconSvg kind="heavy" size={isCompact ? 16 : 18} color="#ffd166" />
                  <span style={labelStyle}>BRK</span>
                </button>

                {/* Martial Kick button above ATK */}
                <button
                  className="cf-touch-btn"
                  style={{
                    position: 'absolute',
                    right: Math.round(62 * k),
                    bottom: Math.round(66 * k),
                    width: sSize,
                    height: sSize,
                    borderRadius: '50%',
                    flexDirection: 'column',
                    borderColor: '#00f0ff',
                  }}
                  aria-label="Kick"
                  {...bindTouch('kick')}
                >
                  <ActionIconSvg kind="kick" size={isCompact ? 16 : 18} color="#67e8f9" />
                  <span style={labelStyle}>KICK</span>
                </button>

                {/* 3 Equipped Special Move buttons in a thumb-friendly arc */}
                {p1Build.abilities.map((abId, idx) => {
                  const pos = arcOffsets[idx];
                  const cd = hud.p1Cooldowns[idx];
                  const ready = cd <= 0;
                  const shortTag = ABILITIES[abId].shortName.replace(/\s+/g, '').slice(0, 6).toUpperCase();
                  return (
                    <button
                      key={`${abId}_${idx}`}
                      className="cf-touch-btn"
                      style={{
                        position: 'absolute',
                        right: pos.right,
                        bottom: pos.bottom,
                        width: sSize,
                        height: sSize,
                        borderRadius: '50%',
                        flexDirection: 'column',
                        borderColor: ready ? '#00f0ff' : 'rgba(148,163,184,0.35)',
                        opacity: ready ? 0.96 : 0.6,
                      }}
                      aria-label={ABILITIES[abId].name}
                      {...bindTouch(`sp${idx + 1}`)}
                    >
                      <ActionIconSvg kind={abId} size={isCompact ? 16 : 18} color={ready ? '#67e8f9' : '#94a3b8'} />
                      <span style={{ ...labelStyle, color: ready ? '#e2f8ff' : '#ffd166' }}>
                        {ready ? shortTag : `${cd.toFixed(1)}s`}
                      </span>
                    </button>
                  );
                })}

                {/* Main ATK button beside JUMP */}
                <button
                  className="cf-touch-btn"
                  style={{
                    position: 'absolute',
                    right: Math.round(66 * k),
                    bottom: 4,
                    width: pSize,
                    height: pSize,
                    borderRadius: '50%',
                    flexDirection: 'column',
                    borderColor: '#ff1e56',
                    background: 'rgba(55, 10, 24, 0.72)',
                    boxShadow: '0 0 18px rgba(255, 30, 86, 0.4)',
                  }}
                  aria-label="Attack"
                  {...bindTouch('attack')}
                >
                  <ActionIconSvg kind="attack" size={isCompact ? 19 : 22} color="#ff85a1" />
                  <span style={labelStyle}>ATK</span>
                </button>

                {/* Primary JUMP button at bottom-right corner */}
                <button
                  className="cf-touch-btn"
                  style={{
                    position: 'absolute',
                    right: 0,
                    bottom: 0,
                    width: pSize,
                    height: pSize,
                    borderRadius: '50%',
                    flexDirection: 'column',
                    borderColor: '#22d3ee',
                    background: 'rgba(8, 28, 42, 0.74)',
                    boxShadow: '0 0 18px rgba(34, 211, 238, 0.42)',
                  }}
                  aria-label="Jump"
                  {...bindTouch('jump')}
                >
                  <ActionIconSvg kind="jump" size={isCompact ? 19 : 22} color="#67e8f9" />
                  <span style={labelStyle}>JUMP</span>
                </button>
              </div>
            </div>
          );
        })()}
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
                  key={`${abId}_${idx}`}
                  className="cf-panel"
                  style={{
                    padding: '6px 10px',
                    fontSize: '0.72rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    borderColor: cd <= 0 ? 'var(--cyan)' : 'rgba(148,163,184,0.2)',
                    opacity: cd <= 0 ? 1 : 0.65,
                  }}
                >
                  <ActionIconSvg kind={abId} size={14} color={cd <= 0 ? '#00f0ff' : '#94a3b8'} />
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
