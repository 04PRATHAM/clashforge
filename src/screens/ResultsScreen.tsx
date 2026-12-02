import React, { useState } from 'react';
import {
  Check,
  CreditCard,
  Hammer,
  Home,
  RotateCcw,
  Share2,
  Trophy,
} from 'lucide-react';
import { FighterIdentityCardModal } from '../components/FighterIdentityCardModal';
import { FighterPreviewCanvas } from '../components/FighterPreviewCanvas';
import { ARENAS } from '../data/arenas';
import { ELEMENTS } from '../data/elements';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { MatchSummary } from '../types/game';

interface Props {
  summary: MatchSummary;
  onRematch: () => void;
  onReturnForge: () => void;
  onChallengeFriend: () => void;
  onMainMenu: () => void;
}

export const ResultsScreen: React.FC<Props> = ({
  summary,
  onRematch,
  onReturnForge,
  onChallengeFriend,
  onMainMenu,
}) => {
  const [copiedReport, setCopiedReport] = useState(false);
  const [showCard, setShowCard] = useState(false);

  const p1Won = summary.winnerSide === 'p1';
  const isDraw = summary.winnerSide === 'draw';
  const winnerBuild = p1Won ? summary.p1Build : summary.p2Build;
  const loserBuild = p1Won ? summary.p2Build : summary.p1Build;
  const winnerCombo = p1Won ? summary.p1HighestCombo : summary.p2HighestCombo;

  const reportText = [
    'CLASHFORGE BATTLE REPORT',
    '',
    winnerBuild.name,
    `${ROLES[winnerBuild.role].name} + ${WEAPONS[winnerBuild.weapon].name} + ${ELEMENTS[winnerBuild.element].name}`,
    '',
    isDraw ? 'TIED AGAINST' : 'DEFEATED',
    '',
    loserBuild.name,
    `${ROLES[loserBuild.role].name} + ${WEAPONS[loserBuild.weapon].name} + ${ELEMENTS[loserBuild.element].name}`,
    '',
    `WINNER: ${isDraw ? 'DRAW' : winnerBuild.name}`,
    `ARENA: ${ARENAS[summary.arena].name}`,
    `TIME: ${summary.durationSeconds} SECONDS`,
    `HIGHEST COMBO: ${Math.max(summary.p1HighestCombo, summary.p2HighestCombo)} HITS`,
    '',
    'THE ARENA HAS A NEW LEGEND.',
  ].join('\n');

  const handleShareReport = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'CLASHFORGE Battle Report',
          text: reportText,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(reportText);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      window.prompt('Battle Report:', reportText);
    }
  };

  return (
    <div style={{ minHeight: '100vh', padding: '24px 16px' }}>
      <div className="cf-page" style={{ maxWidth: 920, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="cf-panel cf-panel-gold" style={{ padding: 24, textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <Trophy size={22} color={p1Won ? '#ffd166' : '#ff1e56'} />
            <span className="cf-tag cf-tag-gold">
              {isDraw ? 'DRAW MATCH' : p1Won ? 'VICTORY!' : 'DEFEAT'}
            </span>
            {summary.isNewBest && (
              <span className="cf-tag" style={{ borderColor: '#06d6a0', color: '#06d6a0' }}>
                NEW DAILY BEST TIME!
              </span>
            )}
          </div>

          <h1 style={{ margin: '4px 0', fontSize: 'clamp(1.7rem, 4vw, 2.5rem)' }}>
            {isDraw ? 'DOUBLE KNOCKOUT' : `${winnerBuild.name} WINS!`}
          </h1>
          <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
            {ARENAS[summary.arena].name} • Duration: <strong style={{ color: '#fff' }}>{summary.durationSeconds}s</strong> • Highest Combo: <strong style={{ color: 'var(--gold)' }}>{winnerCombo} hits</strong>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
          {/* P1 Card */}
          <div className="cf-panel" style={{ padding: 16, borderColor: p1Won ? '#06d6a0' : 'rgba(148,163,184,0.22)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <strong style={{ color: 'var(--cyan)' }}>{summary.p1Build.name} (YOU)</strong>
              <span className="cf-tag">{p1Won ? 'WINNER' : isDraw ? 'DRAW' : 'DEFEATED'}</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {ROLES[summary.p1Build.role].name} • {WEAPONS[summary.p1Build.weapon].name}
            </div>
            <FighterPreviewCanvas
              build={summary.p1Build}
              anim={p1Won ? 'victory' : 'defeat'}
              awakening={p1Won}
              width={280}
              height={235}
              use3d
            />
            <div style={{ fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
              <span>Remaining HP: <strong>{summary.p1RemainingHp}/{summary.p1MaxHp}</strong></span>
              <span>Max Combo: <strong>{summary.p1HighestCombo}</strong></span>
            </div>
          </div>

          {/* P2 Card */}
          <div className="cf-panel" style={{ padding: 16, borderColor: !p1Won && !isDraw ? '#ffd166' : 'rgba(148,163,184,0.22)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <strong style={{ color: '#ff1e56' }}>{summary.p2Build.name} (AI)</strong>
              <span className="cf-tag">{!p1Won && !isDraw ? 'WINNER' : isDraw ? 'DRAW' : 'DEFEATED'}</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {ROLES[summary.p2Build.role].name} • {WEAPONS[summary.p2Build.weapon].name}
            </div>
            <FighterPreviewCanvas
              build={summary.p2Build}
              anim={!p1Won && !isDraw ? 'victory' : 'defeat'}
              awakening={!p1Won && !isDraw}
              facing={-1}
              width={280}
              height={235}
              use3d
            />
            <div style={{ fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
              <span>Remaining HP: <strong>{summary.p2RemainingHp}/{summary.p2MaxHp}</strong></span>
              <span>Max Combo: <strong>{summary.p2HighestCombo}</strong></span>
            </div>
          </div>
        </div>

        {/* Dynamic Battle Report */}
        <div className="cf-panel" style={{ padding: 18 }}>
          <div style={{ fontWeight: 800, color: 'var(--cyan)', marginBottom: 8 }}>BATTLE REPORT</div>
          <pre
            style={{
              margin: 0,
              padding: 12,
              borderRadius: 8,
              background: '#060912',
              color: '#e2e8f0',
              fontSize: '0.8rem',
              whiteSpace: 'pre-wrap',
              fontFamily: 'monospace',
            }}
          >
            {reportText}
          </pre>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          <button className="cf-btn cf-btn-gold" onClick={onRematch}>
            <RotateCcw size={16} /> Rematch
          </button>
          <button className="cf-btn cf-btn-primary" onClick={onReturnForge}>
            <Hammer size={16} /> Return to Forge
          </button>
          <button className="cf-btn" onClick={onChallengeFriend}>
            <Share2 size={16} /> Challenge a Friend
          </button>
          <button className="cf-btn" onClick={handleShareReport}>
            {copiedReport ? <Check size={16} /> : <Share2 size={16} />}
            {copiedReport ? 'Report Copied!' : 'Share Battle Report'}
          </button>
          <button className="cf-btn" onClick={() => setShowCard(true)}>
            <CreditCard size={16} /> Identity Card
          </button>
          <button className="cf-btn cf-btn-ghost" onClick={onMainMenu}>
            <Home size={16} /> Main Menu
          </button>
        </div>
      </div>

      {showCard && (
        <FighterIdentityCardModal fighter={summary.p1Build} onClose={() => setShowCard(false)} />
      )}
    </div>
  );
};
