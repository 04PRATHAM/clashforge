import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, Copy, Flame, Swords, Trophy } from 'lucide-react';
import { FighterPreviewCanvas } from '../components/FighterPreviewCanvas';
import { ABILITIES } from '../data/abilities';
import { ARENAS } from '../data/arenas';
import { ELEMENTS } from '../data/elements';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import { ArenaId, DailyRiftRecord, Difficulty, FighterBuild } from '../types/game';
import { getDailyRiftBoss } from '../utils/dailyRift';
import { loadDailyRecord, encodeDailyLeaderboard } from '../utils/storage';

interface Props {
  activeFighter: FighterBuild;
  sharedRecord?: DailyRiftRecord | null;
  onDismissShared?: () => void;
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
  sharedRecord,
  onDismissShared,
  onBack,
  onStartDaily,
}) => {
  const daily = getDailyRiftBoss();
  const record = loadDailyRecord(daily.dateKey);
  const elem = ELEMENTS[daily.boss.element];
  const role = ROLES[daily.boss.role];
  const weapon = WEAPONS[daily.boss.weapon];
  const arenaDef = ARENAS[daily.arena];
  const [linkCopied, setLinkCopied] = useState(false);

  const shareLink = useMemo(() => {
    const encoded = encodeDailyLeaderboard(record);
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('dr', encoded);
    return url.toString();
  }, [record.date, record.bestTimeSeconds, record.victories, record.attempts]);

  const copyToClipboard = async () => {
    audioEngine.playUiClick();
    try {
      await navigator.clipboard.writeText(shareLink);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      window.prompt('Copy Daily Rift record link:', shareLink);
    }
  };

  return (
    <div className="cf-viewport">
      <header className="cf-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div>
            <div style={{ fontWeight: 900, letterSpacing: '0.08em' }}>DAILY RIFT</div>
            <div className="cf-header-sub" style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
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

      <div className="cf-viewport-scroll cf-two-col-screen" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <div className="cf-panel cf-panel-gold cf-compact-card" style={{ padding: 20, textAlign: 'center' }}>
          <span className="cf-tag cf-tag-gold">
            <Flame size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
            TODAY'S RIFT ANOMALY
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
          {sharedRecord && (
            <div className="cf-panel cf-panel-gold" style={{ padding: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div style={{ fontSize: '0.82rem' }}>
                <strong style={{ color: 'var(--gold)' }}>CHALLENGER DAILY RECORD ({sharedRecord.date})</strong>
                <div style={{ color: 'var(--text-muted)', marginTop: 2 }}>
                  Best Time: <strong style={{ color: '#06d6a0' }}>{sharedRecord.bestTimeSeconds !== null ? `${sharedRecord.bestTimeSeconds}s` : '--'}</strong> • Wins: <strong>{sharedRecord.victories}</strong> / {sharedRecord.attempts}
                </div>
              </div>
              {onDismissShared && (
                <button className="cf-btn cf-btn-ghost" style={{ padding: '5px 10px', fontSize: '0.72rem' }} onClick={onDismissShared}>
                  Dismiss
                </button>
              )}
            </div>
          )}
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
            <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
              <input
                type="text"
                value={shareLink}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
                style={{
                  flex: 1,
                  fontSize: '0.78rem',
                  padding: '6px 10px',
                  borderRadius: 4,
                  border: '1px solid #3f3f46',
                  background: '#0b1020',
                  color: '#e2e8f0',
                }}
              />
              <button
                className="cf-btn cf-btn-ghost"
                onClick={copyToClipboard}
                style={{
                  padding: '6px 12px',
                  fontSize: '0.78rem',
                }}
              >
                {linkCopied ? <Check size={14} /> : <Copy size={14} />}
                {linkCopied ? 'Link Copied!' : 'Share Link'}
              </button>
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