import React from 'react';
import { ArrowLeft, Flame, Swords, Trophy } from 'lucide-react';
import { FighterPreviewCanvas } from '../components/FighterPreviewCanvas';
import { ABILITIES } from '../data/abilities';
import { ARENAS } from '../data/arenas';
import { ELEMENTS } from '../data/elements';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import { ArenaId, Difficulty, FighterBuild } from '../types/game';
import { getDailyRiftBoss } from '../utils/dailyRift';
import { loadDailyRecord } from '../utils/storage';

interface Props {
  activeFighter: FighterBuild;
  onBack: () => void;
  onStartDaily: (cfg: {
    p1: FighterBuild;
    p2: FighterBuild;
    arena: ArenaId;
    difficulty: Difficulty;
    dailyDate: string;
  }) => void;
}

export const DailyRiftScreen: React.FC<Props> = ({
  activeFighter,
  onBack,
  onStartDaily,
}) => {
  const daily = getDailyRiftBoss();
  const record = loadDailyRecord(daily.dateKey);
  const elem = ELEMENTS[daily.boss.element];
  const role = ROLES[daily.boss.role];
  const weapon = WEAPONS[daily.boss.weapon];
  const arenaDef = ARENAS[daily.arena];

  return (
    <div style={{ minHeight: '100vh', paddingBottom: 32 }}>
      <header className="cf-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div>
            <div style={{ fontWeight: 900, letterSpacing: '0.08em' }}>DAILY RIFT</div>
            <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
              UTC Date: {daily.dateKey} • Same Anomaly for every player worldwide
            </div>
          </div>
        </div>
        <button
          className="cf-btn cf-btn-gold"
          onClick={() => {
            audioEngine.playSpecial();
            onStartDaily({
              p1: activeFighter,
              p2: daily.boss,
              arena: daily.arena,
              difficulty: daily.difficulty,
              dailyDate: daily.dateKey,
            });
          }}
        >
          <Swords size={18} /> Challenge Rift Boss
        </button>
      </header>

      <div className="cf-page" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <div className="cf-panel cf-panel-gold" style={{ padding: 20, textAlign: 'center' }}>
          <span className="cf-tag cf-tag-gold">
            <Flame size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            TODAY&apos;S RIFT ANOMALY
          </span>
          <h2 style={{ margin: '10px 0 4px', fontSize: '1.6rem' }}>{daily.boss.name}</h2>
          <div style={{ color: elem.color, fontWeight: 700, fontSize: '0.88rem', marginBottom: 10 }}>
            {role.name} • {weapon.name} • {elem.name}
          </div>

          <FighterPreviewCanvas build={daily.boss} anim="special" awakening facing={-1} width={300} height={260} use3d />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 10 }}>
            {daily.boss.abilities.map((abId) => (
              <span key={abId} className="cf-tag">
                {ABILITIES[abId].name}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="cf-panel" style={{ padding: 18 }}>
            <div style={{ fontWeight: 800, color: 'var(--cyan)', marginBottom: 10 }}>RIFT PARAMETERS</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: '0.88rem' }}>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>ARENA</div>
                <strong>{arenaDef.name}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>DIFFICULTY</div>
                <strong style={{ color: 'var(--gold)', textTransform: 'uppercase' }}>{daily.difficulty}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>YOUR WARRIOR</div>
                <strong>{activeFighter.name}</strong>
              </div>
              <div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem' }}>BOSS ELEMENT</div>
                <strong style={{ color: elem.color }}>{elem.name}</strong>
              </div>
            </div>
          </div>

          <div className="cf-panel" style={{ padding: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, color: 'var(--gold)', marginBottom: 12 }}>
              <Trophy size={18} /> PERSONAL DAILY RECORD ({daily.dateKey})
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, textAlign: 'center' }}>
              <div className="cf-panel" style={{ padding: 10 }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>BEST TIME</div>
                <div style={{ fontWeight: 900, fontSize: '1.15rem', color: '#06d6a0' }}>
                  {record.bestTimeSeconds !== null ? `${record.bestTimeSeconds}s` : '--'}
                </div>
              </div>
              <div className="cf-panel" style={{ padding: 10 }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>VICTORIES</div>
                <div style={{ fontWeight: 900, fontSize: '1.15rem', color: 'var(--cyan)' }}>
                  {record.victories}
                </div>
              </div>
              <div className="cf-panel" style={{ padding: 10 }}>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>ATTEMPTS</div>
                <div style={{ fontWeight: 900, fontSize: '1.15rem' }}>
                  {record.attempts}
                </div>
              </div>
            </div>
            <p style={{ marginTop: 12, marginBottom: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Retry as many times as you like to sharpen your strategy and beat your fastest clear time.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
