import React, { useState } from 'react';
import {
  Check,
  ChevronRight,
  CreditCard,
  Dices,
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

export interface CampaignResultInfo {
  stageIndex: number;
  stageName: string;
  nextStage?: {
    index: number;
    name: string;
    opponentName: string;
    opponentRoleLabel: string;
    opponentWeaponLabel: string;
  };
  isFinalVictory: boolean;
}

interface Props {
  summary: MatchSummary;
  winStreak: number;
  campaign?: CampaignResultInfo;
  onRematch: () => void;
  onNextChallenger: () => void;
  onReturnForge: () => void;
  onChallengeFriend: () => void;
  onMainMenu: () => void;
  onCampaignRetry?: () => void;
  onCampaignContinue?: () => void;
  onCampaignLadder?: () => void;
}

export const ResultsScreen: React.FC<Props> = ({
  summary,
  winStreak,
  campaign,
  onRematch,
  onNextChallenger,
  onReturnForge,
  onChallengeFriend,
  onMainMenu,
  onCampaignRetry,
  onCampaignContinue,
  onCampaignLadder,
}) => {
  const [copiedReport, setCopiedReport] = useState(false);
  const [showCard, setShowCard] = useState(false);

  const p1Won = summary.winnerSide === 'p1';
  const isDraw = summary.winnerSide === 'draw';
  const winnerBuild = p1Won ? summary.p1Build : summary.p2Build;
  const loserBuild = p1Won ? summary.p2Build : summary.p1Build;
  const winnerCombo = isDraw
    ? Math.max(summary.p1HighestCombo, summary.p2HighestCombo)
    : p1Won
    ? summary.p1HighestCombo
    : summary.p2HighestCombo;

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
    ...(campaign
      ? [
          `CAMPAIGN: STAGE ${campaign.stageIndex + 1} — ${campaign.stageName}`,
          p1Won ? 'STAGE CLEARED!' : 'STAGE NOT CLEARED — TRY AGAIN',
        ]
      : []),
    `TIME: ${summary.durationSeconds} SECONDS`,
    `HIGHEST COMBO: ${Math.max(summary.p1HighestCombo, summary.p2HighestCombo)} HITS`,
    `WIN STREAK: ${winStreak}`,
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
    <div className="cf-viewport">
      <div className="cf-viewport-scroll cf-results-wrap" style={{ maxWidth: 960, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="cf-panel cf-panel-gold cf-results-banner" style={{ padding: 20, textAlign: 'center' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Trophy size={22} color={p1Won ? '#ffd166' : '#ff1e56'} />
            <span className="cf-tag cf-tag-gold">
              {isDraw ? 'DRAW MATCH' : p1Won ? 'VICTORY!' : 'DEFEAT'}
            </span>
            <span className="cf-streak-pill" style={{ padding: '3px 11px', fontSize: '0.76rem' }}>
              🔥 STREAK: {winStreak}
            </span>
            {campaign && (
              <span
                className="cf-tag"
                style={{
                  borderColor: campaign.isFinalVictory ? '#ffd166' : '#ff6b00',
                  color: campaign.isFinalVictory ? '#ffd166' : '#ff6b00',
                }}
              >
                {campaign.isFinalVictory
                  ? 'CAMPAIGN CONQUERED'
                  : `CAMPAIGN — STAGE ${campaign.stageIndex + 1}`}
              </span>
            )}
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

        {/* Front-and-center "One More Match" instant retention bar */}
        <div
          className="cf-panel"
          style={{
            padding: '14px 18px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 12,
            borderColor: 'rgba(255, 209, 102, 0.5)',
            background: 'linear-gradient(135deg, rgba(255, 107, 0, 0.14), rgba(0, 240, 255, 0.08))',
          }}
        >
          <div className="cf-streak-pill">
            🔥 STREAK: {winStreak}
          </div>
          {campaign ? (
            <>
              {p1Won && !campaign.isFinalVictory && onCampaignContinue && (
                <button className="cf-btn cf-btn-gold" style={{ padding: '12px 22px', fontSize: '0.92rem' }} onClick={onCampaignContinue}>
                  <ChevronRight size={17} /> Continue — Stage {campaign.stageIndex + 2}
                </button>
              )}
              {p1Won && campaign.isFinalVictory && onCampaignLadder && (
                <button className="cf-btn cf-btn-gold" style={{ padding: '12px 22px', fontSize: '0.92rem' }} onClick={onCampaignLadder}>
                  <Trophy size={17} /> Campaign Conquered — View Ladder
                </button>
              )}
              {!p1Won && onCampaignRetry && (
                <button className="cf-btn cf-btn-gold" style={{ padding: '12px 22px', fontSize: '0.92rem' }} onClick={onCampaignRetry}>
                  <RotateCcw size={17} /> Retry Stage {campaign.stageIndex + 1}
                </button>
              )}
              <button className="cf-btn cf-btn-primary" style={{ padding: '12px 22px', fontSize: '0.92rem' }} onClick={onNextChallenger}>
                <Dices size={17} /> NEXT CHALLENGER (RANDOM BUILD)
              </button>
            </>
          ) : (
            <>
              <button
                className="cf-btn cf-btn-gold"
                style={{ padding: '12px 24px', fontSize: '0.94rem' }}
                onClick={onRematch}
              >
                <RotateCcw size={17} /> REMATCH
              </button>
              <button
                className="cf-btn cf-btn-primary"
                style={{ padding: '12px 24px', fontSize: '0.94rem' }}
                onClick={onNextChallenger}
              >
                <Dices size={17} /> NEXT CHALLENGER (RANDOM BUILD)
              </button>
            </>
          )}
        </div>

        <div className="cf-results-cards" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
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

          {/* Dynamic Battle Report */}
          <div className="cf-panel cf-results-report-card" style={{ padding: 14 }}>
            <div style={{ fontWeight: 800, color: 'var(--cyan)', marginBottom: 6 }}>BATTLE REPORT</div>
            <pre
              className="cf-results-report"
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
        </div>

        {/* Campaign: next opponent preview on victory */}
        {campaign && p1Won && !campaign.isFinalVictory && campaign.nextStage && (
          <div className="cf-panel" style={{ padding: 18, borderColor: 'rgba(255,209,102,0.4)' }}>
            <div className="cf-tag cf-tag-gold">NEXT OPPONENT — STAGE {campaign.nextStage.index + 1}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 8, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <div style={{ fontWeight: 900, fontSize: '1.1rem', letterSpacing: '0.05em' }}>
                  {campaign.nextStage.name}
                </div>
                <div style={{ color: '#ff1e56', fontWeight: 800, fontSize: '0.9rem' }}>
                  {campaign.nextStage.opponentName}
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                  {campaign.nextStage.opponentRoleLabel} • {campaign.nextStage.opponentWeaponLabel}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Secondary Actions */}
        <div className="cf-results-actions" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          <button className="cf-btn cf-btn-ghost" onClick={onReturnForge}>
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
