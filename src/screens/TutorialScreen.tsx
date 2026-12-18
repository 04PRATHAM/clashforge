import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  Flame,
  Gamepad2,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { ABILITIES } from '../data/abilities';
import { ActionIconSvg } from '../components/ActionIconSvg';
import { ARENAS } from '../data/arenas';
import { ELEMENTS } from '../data/elements';
import { STARTER_PRESETS } from '../data/presets';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import { GameEngine } from '../game/GameEngine';
import { HudSnapshot } from '../game/runtimeTypes';
import { BattleRenderer3D } from '../game3d/BattleRenderer3D';
import { ArenaId, FighterBuild, GameSettings } from '../types/game';

interface Props {
  activeFighter: FighterBuild;
  settings: GameSettings;
  onBack: () => void;
  onEnterArena: () => void;
  onEnterForge: () => void;
}

interface DrillStep {
  id: string;
  label: string;
  keys: string;
  hint: string;
}

const DRILL_STEPS: DrillStep[] = [
  {
    id: 'move',
    label: 'Move & Auto-Guard',
    keys: 'A / D or ← / →',
    hint: 'Stand neutral or walk back to auto-guard high strikes. Crouch (S/↓) to guard low sweeps too!',
  },
  {
    id: 'jump',
    label: 'Jump & Anti-Air',
    keys: 'W or ↑',
    hint: 'Leap onto platforms or combine W + J / K for rising anti-air strikes.',
  },
  {
    id: 'dash',
    label: 'Combat Dash',
    keys: 'Shift or 2×A/D',
    hint: 'Double-tap Left/Right or tap Shift to burst-dodge projectiles and close gaps.',
  },
  {
    id: 'attack',
    label: 'Directional Weapon Combo',
    keys: 'J (+ Direction)',
    hint: 'Tap J 3× for a combo chain, →+J to lunge, W+J anti-air, or S+J low sweep.',
  },
  {
    id: 'kick',
    label: 'Directional Martial Kick',
    keys: 'K (+ Direction)',
    hint: 'Neutral K snap kick, →+K push kick, W+K high roundhouse, or S+K ankle sweep.',
  },
  {
    id: 'heavy',
    label: 'Unblockable Guard Break',
    keys: 'J + K together',
    hint: 'Press Weapon + Kick together for a heavy strike that shatters guarding foes.',
  },
  {
    id: 'special',
    label: '3 Astral Specials (1 Key!)',
    keys: 'L / →+L / ↓+L',
    hint: 'Neutral L = Special 1 • Forward/Up + L = Special 2 • Down + L = Special 3.',
  },
  {
    id: 'block',
    label: 'Crouch / Low Guard',
    keys: 'S or ↓ (or H)',
    hint: 'Crouch to duck & guard low sweeps, or time your guard with Heavy Knight to parry!',
  },
  {
    id: 'awakening',
    label: 'Awaken Surge',
    keys: 'SPACE (at 100%)',
    hint: 'Ignite a radiant 6-second Awaken state with cosmic chakra aura and enhanced weapon combos.',
  },
];

export const TutorialScreen: React.FC<Props> = ({
  activeFighter,
  settings,
  onBack,
  onEnterArena,
  onEnterForge,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dojoFrameRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [arenaId, setArenaId] = useState<ArenaId>('cyber_rooftop');
  const [showTouchPad, setShowTouchPad] = useState(() =>
    typeof window !== 'undefined' &&
    ((typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
      window.innerWidth < 960 ||
      window.innerHeight < 540)
  );
  const [completed, setCompleted] = useState<Record<string, boolean>>({});
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const dummyBuild: FighterBuild = {
    ...STARTER_PRESETS[1],
    id: 'training_dummy',
    name: 'TRAINING GOLEM',
    colors: {
      primary: '#161b2e',
      secondary: '#64748b',
      glow: '#ffd166',
      visor: '#00f0ff',
    },
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const glCanvas = glCanvasRef.current;
    if (!canvas || !glCanvas) return;
    audioEngine.stopAmbient();

    let renderer3d: BattleRenderer3D | null = null;
    const frameEl = dojoFrameRef.current;
    const initW = frameEl && frameEl.clientWidth > 0 ? frameEl.clientWidth : 1200;
    const initH = frameEl && frameEl.clientHeight > 0 ? frameEl.clientHeight : 675;
    try {
      renderer3d = new BattleRenderer3D(
        glCanvas,
        {
          arena: ARENAS[arenaId],
          p1Build: activeFighter,
          p2Build: dummyBuild,
          inkOutline: !!settings.inkOutline,
          auraQuality: settings.auraQuality ?? 'high',
        },
        { w: initW, h: initH }
      );
    } catch {
      renderer3d = null;
    }

    const engine = new GameEngine(
      canvas,
      {
        mode: 'training',
        arenaId,
        difficulty: 'easy',
        p1Build: activeFighter,
        p2Build: dummyBuild,
        screenShake: settings.screenShake,
        trainingMode: true,
        headlessRender: renderer3d !== null,
      },
      {
        onHudUpdate: (snap) => setHud(snap),
        onMatchEnd: () => {},
        onTutorialAction: (action) => {
          setCompleted((prev) => {
            if (prev[action]) return prev;
            return { ...prev, [action]: true };
          });
        },
        onRenderFrame: (snap) => renderer3d?.renderFrame(snap),
      }
    );

    engineRef.current = engine;
    engine.start();

    let resizeObs: ResizeObserver | null = null;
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
  }, [activeFighter, arenaId, settings.screenShake, settings.inkOutline, settings.auraQuality]);

  const completedCount = DRILL_STEPS.filter((s) => completed[s.id]).length;
  const allDone = completedCount === DRILL_STEPS.length;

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

  const role = ROLES[activeFighter.role];
  const weapon = WEAPONS[activeFighter.weapon];
  const elem = ELEMENTS[activeFighter.element];

  return (
    <div className="cf-viewport">
      <header className="cf-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div>
            <div style={{ fontWeight: 900, letterSpacing: '0.08em' }}>CONTROLS &amp; COMBAT TUTORIAL</div>
            <div className="cf-header-sub" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Practice every move live in the Training Dojo with {activeFighter.name}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="cf-btn" onClick={onEnterForge}>
            Customize in Forge
          </button>
          <button className="cf-btn cf-btn-gold" onClick={onEnterArena}>
            <Swords size={16} /> Quick Fight
          </button>
        </div>
      </header>

      <div className="cf-viewport-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Live Dojo + Interactive Checklist */}
        <div className="cf-tutorial-grid">
          {/* Interactive Training Canvas */}
          <div className="cf-panel" style={{ padding: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="cf-tag">LIVE TRAINING DOJO</span>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {role.name} • {weapon.name} • <span style={{ color: elem.color }}>{elem.name}</span>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  className={`cf-btn ${arenaId === 'cyber_rooftop' ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
                  style={{ padding: '5px 10px', fontSize: '0.7rem' }}
                  onClick={() => setArenaId('cyber_rooftop')}
                >
                  Cyber Rooftop
                </button>
                <button
                  className={`cf-btn ${arenaId === 'mythic_temple' ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
                  style={{ padding: '5px 10px', fontSize: '0.7rem' }}
                  onClick={() => setArenaId('mythic_temple')}
                >
                  Mythic Temple
                </button>
                <button
                  className={`cf-btn ${arenaId === 'shattered_spire' ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
                  style={{ padding: '5px 10px', fontSize: '0.7rem' }}
                  onClick={() => setArenaId('shattered_spire')}
                >
                  Shattered Spire
                </button>
                <button
                  className="cf-btn cf-btn-gold"
                  style={{ padding: '5px 10px', fontSize: '0.7rem' }}
                  onClick={() => {
                    audioEngine.playUiClick();
                    engineRef.current?.fillUltimate();
                  }}
                >
                  <Flame size={13} /> Fill Ultimate
                </button>
                <button
                  className={`cf-btn ${showTouchPad ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
                  style={{ padding: '5px 10px', fontSize: '0.7rem' }}
                  onClick={() => setShowTouchPad((v) => !v)}
                >
                  <Gamepad2 size={13} /> Touch Pad
                </button>
              </div>
            </div>

            <div ref={dojoFrameRef} className="cf-arena-frame" style={{ maxWidth: '100%' }}>
              <canvas ref={glCanvasRef} width={1200} height={675} className="cf-arena-canvas" />
              <canvas
                ref={canvasRef}
                width={1200}
                height={675}
                className="cf-arena-canvas"
                style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
              />
              {hud && (
                <div
                  style={{
                    position: 'absolute',
                    top: 10,
                    left: 12,
                    right: 12,
                    display: 'flex',
                    justifyContent: 'space-between',
                    pointerEvents: 'none',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                  }}
                >
                  <div className="cf-panel" style={{ padding: '5px 10px' }}>
                    ULTIMATE: <span style={{ color: hud.p1Ult >= 100 ? '#ffd166' : '#00f0ff' }}>
                      {hud.p1Awakening > 0 ? `AWAKENED (${hud.p1Awakening}s)` : `${hud.p1Ult}%`}
                    </span>
                  </div>
                  {hud.p1Combo >= 2 && (
                    <div className="cf-panel" style={{ padding: '5px 10px', color: '#ffd166' }}>
                      {hud.p1Combo} HIT COMBO!
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Cooldown Strip */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10, fontSize: '0.74rem' }}>
              <span className="cf-panel" style={{ padding: '5px 9px' }}><kbd>J</kbd> {weapon.name}</span>
              <span className="cf-panel" style={{ padding: '5px 9px' }}><kbd>K</kbd> Kick</span>
              <span className="cf-panel" style={{ padding: '5px 9px' }}><kbd>J+K</kbd> Guard Break</span>
              <span className="cf-panel" style={{ padding: '5px 9px' }}><kbd>S/↓</kbd> Crouch</span>
              {activeFighter.abilities.map((abId, idx) => {
                const cd = hud ? hud.p1Cooldowns[idx] : 0;
                const keys = ['L', '→+L', '↓+L'];
                return (
                  <span
                    key={abId}
                    className="cf-panel"
                    style={{ padding: '5px 9px', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <ActionIconSvg kind={abId} size={14} color={cd <= 0 ? '#06d6a0' : '#ffd166'} />
                    <kbd>{keys[idx]}</kbd> {ABILITIES[abId].shortName}:{' '}
                    <strong style={{ color: cd <= 0 ? '#06d6a0' : '#ffd166' }}>
                      {cd <= 0 ? 'READY' : `${cd.toFixed(1)}s`}
                    </strong>
                  </span>
                );
              })}
            </div>

            {showTouchPad && (
              <div
                style={{
                  marginTop: 12,
                  paddingTop: 12,
                  borderTop: '1px solid rgba(148,163,184,0.2)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                {/* Left side: horizontal movement + dash/low (NO jump on left) */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      className="cf-touch-btn"
                      style={{ flexDirection: 'column', borderColor: '#38bdf8' }}
                      {...bindTouch('dash')}
                    >
                      <ActionIconSvg kind="dash" size={16} color="#7dd3fc" />
                      <span style={{ fontSize: '0.54rem' }}>DASH</span>
                    </button>
                    <button
                      className="cf-touch-btn"
                      style={{ flexDirection: 'column', borderColor: 'rgba(148,163,184,0.55)' }}
                      {...bindTouch('crouch')}
                    >
                      <span style={{ fontSize: '0.68rem' }}>▼</span>
                      <span style={{ fontSize: '0.52rem' }}>LOW</span>
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="cf-touch-btn" aria-label="Move Left" {...bindTouch('left')}>
                      <ActionIconSvg kind="left" size={22} />
                    </button>
                    <button className="cf-touch-btn" aria-label="Move Right" {...bindTouch('right')}>
                      <ActionIconSvg kind="right" size={22} />
                    </button>
                  </div>
                </div>

                {/* Right side: ergonomic arc (Specials + KICK/BRK above ATK + JUMP) */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {activeFighter.abilities.map((abId, idx) => {
                      const cd = hud ? hud.p1Cooldowns[idx] : 0;
                      const ready = cd <= 0;
                      return (
                        <button
                          key={`${abId}_pad_${idx}`}
                          className="cf-touch-btn"
                          style={{
                            borderColor: ready ? '#00f0ff' : 'rgba(148,163,184,0.35)',
                            borderRadius: '50%',
                            flexDirection: 'column',
                            opacity: ready ? 0.96 : 0.6,
                          }}
                          {...bindTouch(`sp${idx + 1}`)}
                        >
                          <ActionIconSvg kind={abId} size={17} color={ready ? '#67e8f9' : '#94a3b8'} />
                          <span style={{ fontSize: '0.52rem' }}>
                            {ready ? ABILITIES[abId].shortName.replace(/\s+/g, '').slice(0, 6).toUpperCase() : `${cd.toFixed(1)}s`}
                          </span>
                        </button>
                      );
                    })}
                    <button
                      className="cf-touch-btn"
                      style={{
                        borderColor: hud && hud.p1Ult >= 100 ? '#ffd166' : '#ff6b00',
                        borderRadius: '50%',
                        flexDirection: 'column',
                      }}
                      {...bindTouch('awakening')}
                    >
                      <ActionIconSvg kind="ult" size={17} color="#ffd166" />
                      <span style={{ fontSize: '0.52rem' }}>ULT</span>
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <button
                      className="cf-touch-btn"
                      style={{ borderColor: '#ffd166', borderRadius: '50%', flexDirection: 'column' }}
                      {...bindTouch('heavy')}
                    >
                      <ActionIconSvg kind="heavy" size={16} color="#ffd166" />
                      <span style={{ fontSize: '0.52rem' }}>BRK</span>
                    </button>
                    <button
                      className="cf-touch-btn"
                      style={{ borderColor: '#00f0ff', borderRadius: '50%', flexDirection: 'column' }}
                      {...bindTouch('kick')}
                    >
                      <ActionIconSvg kind="kick" size={16} color="#67e8f9" />
                      <span style={{ fontSize: '0.52rem' }}>KICK</span>
                    </button>
                    <button
                      className="cf-touch-btn"
                      style={{ borderColor: '#ff1e56', borderRadius: '50%', flexDirection: 'column' }}
                      {...bindTouch('attack')}
                    >
                      <ActionIconSvg kind="attack" size={18} color="#ff85a1" />
                      <span style={{ fontSize: '0.54rem' }}>ATK</span>
                    </button>
                    <button
                      className="cf-touch-btn"
                      style={{ borderColor: '#22d3ee', borderRadius: '50%', flexDirection: 'column' }}
                      {...bindTouch('jump')}
                    >
                      <ActionIconSvg kind="jump" size={18} color="#67e8f9" />
                      <span style={{ fontSize: '0.54rem' }}>JUMP</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Drill Checklist */}
          <div className="cf-panel" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div>
                <div style={{ fontWeight: 900, letterSpacing: '0.06em', color: allDone ? '#06d6a0' : 'var(--cyan)' }}>
                  TRAINING CHECKLIST ({completedCount}/{DRILL_STEPS.length})
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                  Press the keys below to test every ability live
                </div>
              </div>
              <button
                className="cf-btn cf-btn-ghost"
                style={{ padding: '5px 9px', fontSize: '0.7rem' }}
                onClick={() => setCompleted({})}
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>

            {allDone && (
              <div
                className="cf-panel"
                style={{
                  padding: 10,
                  marginBottom: 12,
                  borderColor: '#06d6a0',
                  background: 'rgba(6, 214, 160, 0.12)',
                  fontSize: '0.8rem',
                  fontWeight: 700,
                  color: '#06d6a0',
                }}
              >
                ALL CONTROLS MASTERED! You are ready to break the arena.
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {DRILL_STEPS.map((step) => {
                const done = !!completed[step.id];
                return (
                  <div
                    key={step.id}
                    className="cf-panel"
                    style={{
                      padding: 11,
                      borderColor: done ? '#06d6a0' : 'rgba(148,163,184,0.2)',
                      background: done ? 'rgba(6, 214, 160, 0.08)' : 'rgba(8, 12, 24, 0.72)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {done ? (
                          <CheckCircle2 size={18} color="#06d6a0" />
                        ) : (
                          <Circle size={18} color="#64748b" />
                        )}
                        <strong style={{ fontSize: '0.86rem', color: done ? '#06d6a0' : '#fff' }}>
                          {step.label}
                        </strong>
                      </div>
                      <span className="cf-tag cf-tag-gold">{step.keys}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 5, paddingLeft: 26 }}>
                      {step.hint}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Combat Mechanics Breakdown */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
          <div className="cf-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--cyan)', marginBottom: 8 }}>
              <Swords size={18} /> ATTACK PHASES &amp; WEAPONS
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Every weapon strike has <strong>Wind-up</strong>, <strong>Active</strong>, and <strong>Recovery</strong> frames. Fast weapons like <em>Twin Daggers</em> and <em>Bagh Nakh</em> shred up close, while <em>Cyber Railgun</em>, <em>Gandiva Bow</em>, and <em>Sudarshana Chakram</em> control space from afar.
            </p>
          </div>

          <div className="cf-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--gold)', marginBottom: 8 }}>
              <Shield size={18} /> DEFENSE, PARRY &amp; PASSIVES
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Stand neutral or walk back to auto-guard high attacks, and press <kbd>S</kbd>/<kbd>↓</kbd> to crouch-guard low sweeps! Shatter blocking foes with <kbd>J+K</kbd>. Every role also has a passive (like <em>Heavy Knight&apos;s</em> timed Parry reflect).
            </p>
          </div>

          <div className="cf-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#c77dff', marginBottom: 8 }}>
              <Sparkles size={18} /> ELEMENTAL INFUSIONS
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              <strong>Agni</strong> burns over time • <strong>Indra</strong> shocks &amp; interrupts • <strong>Vayu</strong> boosts knockback &amp; speed • <strong>Cryo</strong> slows enemy tempo • <strong>Kala</strong> drains HP &amp; amplifies damage.
            </p>
          </div>

          <div className="cf-panel" style={{ padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: '#ff6b00', marginBottom: 8 }}>
              <Zap size={18} /> AWAKENING &amp; SUDDEN DEATH
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.55 }}>
              Dealing and taking damage charges your Ultimate meter. Press <kbd>SPACE</kbd> at 100% for a 6-second <strong>Awakening</strong> surge. At <strong>45 seconds</strong>, Sudden Death walls close inward—stay inside the safe zone!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
