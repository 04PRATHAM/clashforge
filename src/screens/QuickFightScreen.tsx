import React, { useState } from 'react';
import { ArrowLeft, Dices, Swords } from 'lucide-react';
import { FighterPreviewCanvas } from '../components/FighterPreviewCanvas';
import { ARENA_LIST } from '../data/arenas';
import { ELEMENTS } from '../data/elements';
import { STARTER_PRESETS } from '../data/presets';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import { ArenaId, Difficulty, FighterBuild } from '../types/game';
import { generateRandomFighter } from '../utils/randomizer';

interface Props {
  activeFighter: FighterBuild;
  savedFighters: FighterBuild[];
  defaultDifficulty: Difficulty;
  onBack: () => void;
  onStartMatch: (cfg: {
    p1: FighterBuild;
    p2: FighterBuild;
    arena: ArenaId;
    difficulty: Difficulty;
  }) => void;
}

export const QuickFightScreen: React.FC<Props> = ({
  activeFighter,
  savedFighters,
  defaultDifficulty,
  onBack,
  onStartMatch,
}) => {
  const [p1, setP1] = useState<FighterBuild>(activeFighter);
  const [p2, setP2] = useState<FighterBuild>(
    () => STARTER_PRESETS.find((p) => p.id !== activeFighter.id) ?? generateRandomFighter()
  );
  const [arena, setArena] = useState<ArenaId>('cyber_rooftop');
  const [difficulty, setDifficulty] = useState<Difficulty>(defaultDifficulty);

  const playerPool = savedFighters.length > 0 ? savedFighters : [activeFighter, ...STARTER_PRESETS];

  return (
    <div className="cf-viewport">
      <header className="cf-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div style={{ fontWeight: 900, letterSpacing: '0.08em' }}>QUICK FIGHT SETUP</div>
        </div>
        <button
          className="cf-btn cf-btn-gold"
          onClick={() => {
            audioEngine.playSpecial();
            onStartMatch({ p1, p2, arena, difficulty });
          }}
        >
          <Swords size={18} /> Enter Arena
        </button>
      </header>

      <div className="cf-viewport-scroll">
        {/* All 4 panels share one responsive grid: 2x2 desktop, 4-col in mobile landscape */}
        <div className="cf-quick-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 18 }}>
          {/* Player 1 */}
          <div className="cf-panel cf-quick-card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="cf-tag">YOUR WARRIOR</span>
              <button
                className="cf-btn cf-btn-ghost"
                style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                onClick={() => setP1(generateRandomFighter())}
              >
                <Dices size={14} /> Random
              </button>
            </div>
            <h3 style={{ margin: '4px 0' }}>{p1.name}</h3>
            <div style={{ fontSize: '0.8rem', color: ELEMENTS[p1.element].color, marginBottom: 8 }}>
              {ROLES[p1.role].name} • {WEAPONS[p1.weapon].name}
            </div>
            <FighterPreviewCanvas build={p1} anim="idle" width={260} height={210} use3d />
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>SELECT FROM ROSTER</label>
              <select
                value={p1.id}
                onChange={(e) => {
                  const found = playerPool.find((f) => f.id === e.target.value);
                  if (found) setP1(found);
                }}
                style={{
                  width: '100%',
                  marginTop: 5,
                  padding: '9px 10px',
                  borderRadius: 8,
                  background: '#080c18',
                  color: '#fff',
                  border: '1px solid var(--border-cyber)',
                }}
              >
                {!playerPool.some((f) => f.id === p1.id) && (
                  <option value={p1.id}>{p1.name} (Current)</option>
                )}
                {playerPool.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({ROLES[f.role].name})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Opponent AI */}
          <div className="cf-panel cf-quick-card" style={{ padding: 18, borderColor: 'rgba(255,30,86,0.35)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4, marginBottom: 8 }}>
              <span className="cf-tag" style={{ borderColor: '#ff1e56', color: '#ff1e56', background: 'rgba(255,30,86,0.12)' }}>
                AI OPPONENT
              </span>
              <button
                className="cf-btn cf-btn-ghost"
                style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                onClick={() => setP2(generateRandomFighter())}
              >
                <Dices size={14} /> Random
              </button>
            </div>
            <h3 style={{ margin: '4px 0' }}>{p2.name}</h3>
            <div style={{ fontSize: '0.8rem', color: ELEMENTS[p2.element].color, marginBottom: 8 }}>
              {ROLES[p2.role].name} • {WEAPONS[p2.weapon].name}
            </div>
            <FighterPreviewCanvas build={p2} anim="idle" facing={-1} width={260} height={210} use3d />
            <div style={{ marginTop: 10 }}>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>PRESET RIVAL</label>
              <select
                value={p2.id}
                onChange={(e) => {
                  const found = [...STARTER_PRESETS, ...playerPool].find((f) => f.id === e.target.value);
                  if (found) setP2(found);
                }}
                style={{
                  width: '100%',
                  marginTop: 5,
                  padding: '9px 10px',
                  borderRadius: 8,
                  background: '#080c18',
                  color: '#fff',
                  border: '1px solid rgba(255,30,86,0.35)',
                }}
              >
                <option value={p2.id}>{p2.name}</option>
                {[...STARTER_PRESETS, ...playerPool]
                  .filter((f, idx, arr) => f.id !== p2.id && arr.findIndex((x) => x.id === f.id) === idx)
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({ROLES[f.role].name})
                    </option>
                  ))}
              </select>
            </div>
          </div>
          {/* Arena & Difficulty */}
          <div className="cf-panel cf-quick-card" style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, marginBottom: 8, letterSpacing: '0.06em' }}>SELECT ARENA</div>
            <div className="cf-quick-list" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {ARENA_LIST.map((ar) => {
                const selected = arena === ar.id;
                return (
                  <button
                    key={ar.id}
                    onClick={() => {
                      audioEngine.playUiClick();
                      setArena(ar.id);
                    }}
                    className="cf-panel cf-quick-opt"
                    style={{
                      textAlign: 'left',
                      padding: 12,
                      cursor: 'pointer',
                      borderColor: selected ? 'var(--cyan)' : 'rgba(148,163,184,0.22)',
                      color: '#fff',
                    }}
                  >
                    <div style={{ fontWeight: 800, color: selected ? 'var(--cyan)' : '#fff' }}>{ar.name}</div>
                    <div className="cf-quick-opt-desc" style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>
                      {ar.description}
                    </div>
                    <div className="cf-quick-opt-desc" style={{ fontSize: '0.72rem', color: '#ff6b00', marginTop: 4 }}>
                      45s Sudden Death: {ar.suddenDeathName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="cf-panel cf-quick-card" style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, marginBottom: 8, letterSpacing: '0.06em' }}>AI DIFFICULTY</div>
            <div className="cf-quick-list" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(
                [
                  ['easy', 'EASY', 'Relaxed reaction cadence, light blocking & forgiving openings.'],
                  ['normal', 'NORMAL', 'Balanced spacing, active combos, blocks projectiles & uses Awakening.'],
                  ['hard', 'HARD', 'Sharp counter-reads, aggressive dodges, optimal range & relentless pressure.'],
                ] as const
              ).map(([id, title, desc]) => (
                <button
                  key={id}
                  onClick={() => {
                    audioEngine.playUiClick();
                    setDifficulty(id);
                  }}
                  className="cf-panel cf-quick-opt"
                  style={{
                    textAlign: 'left',
                    padding: 12,
                    cursor: 'pointer',
                    borderColor: difficulty === id ? 'var(--gold)' : 'rgba(148,163,184,0.22)',
                    color: '#fff',
                  }}
                >
                  <div style={{ fontWeight: 800, color: difficulty === id ? 'var(--gold)' : '#fff' }}>{title}</div>
                  <div className="cf-quick-opt-desc" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
