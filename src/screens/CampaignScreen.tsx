import React from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Hammer,
  Home,
  Lock,
  Play,
  Skull,
  Swords,
} from 'lucide-react';
import { FighterPreviewCanvas } from '../components/FighterPreviewCanvas';
import { CAMPAIGN_ENCOUNTERS, CampaignEncounter } from '../data/campaign';
import { ELEMENTS } from '../data/elements';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import { CAMPAIGN_TOTAL } from '../utils/storage';

interface Props {
  completedCount: number;
  onStartEncounter: (encounter: CampaignEncounter) => void;
  onBack: () => void;
  onReturnForge: () => void;
}

const DIFF_COLOR: Record<string, string> = {
  easy: '#06d6a0',
  normal: '#ffd166',
  hard: '#ff1e56',
};

export const CampaignScreen: React.FC<Props> = ({
  completedCount,
  onStartEncounter,
  onBack,
  onReturnForge,
}) => {
  const allClear = completedCount >= CAMPAIGN_TOTAL;
  const nextIndex = Math.min(completedCount, CAMPAIGN_TOTAL - 1);
  const nextEncounter = CAMPAIGN_ENCOUNTERS[nextIndex];

  const start = (enc: CampaignEncounter) => {
    audioEngine.playUiClick();
    onStartEncounter(enc);
  };

  return (
    <div className="cf-viewport">
      <header className="cf-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div style={{ fontWeight: 900, letterSpacing: '0.08em' }}>CAMPAIGN // THE ASCENT</div>
        </div>
        <div className="cf-tag cf-tag-gold">
          {completedCount} / {CAMPAIGN_TOTAL} CLEARED
        </div>
      </header>

      <div className="cf-viewport-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        {allClear ? (
          /* Distinct final completion state */
          <div className="cf-panel cf-panel-gold" style={{ padding: 30, textAlign: 'center' }}>
            <Skull size={40} color="#ffd166" style={{ margin: '0 auto 8px' }} />
            <div className="cf-tag cf-tag-gold">CAMPAIGN CONQUERED</div>
            <h1 style={{ margin: '10px 0 6px', fontSize: 'clamp(1.8rem, 4vw, 2.8rem)' }}>
              YOU BROKE THE ASCENT
            </h1>
            <p style={{ color: 'var(--text-muted)', maxWidth: 560, margin: '0 auto 6px' }}>
              All {CAMPAIGN_ENCOUNTERS.length} trials have fallen — from the Iron Warden to Titan Ascendant.
              The ladder is yours. Re-run any trial, or take your legend back to the Forge.
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 16 }}>
              <button
                className="cf-btn cf-btn-gold"
                onClick={() => start(CAMPAIGN_ENCOUNTERS[0])}
              >
                <Play size={16} /> Replay from Stage 1
              </button>
              <button className="cf-btn cf-btn-primary" onClick={onReturnForge}>
                <Hammer size={16} /> Return to Forge
              </button>
              <button className="cf-btn cf-btn-ghost" onClick={onBack}>
                <Home size={16} /> Main Menu
              </button>
            </div>
          </div>
        ) : (
          <div className="cf-campaign-grid">
            {/* Next battle preview */}
            <div className="cf-panel cf-campaign-preview" style={{ padding: 20, alignSelf: 'start', borderColor: nextEncounter.isBoss ? 'rgba(255,30,86,0.55)' : 'rgba(255,209,102,0.35)' }}>
              <div className="cf-tag" style={{ borderColor: '#ffd166', color: '#ffd166' }}>
                {nextEncounter.index === CAMPAIGN_ENCOUNTERS.length - 1
                  ? 'FINAL BOSS AWAITS'
                  : nextEncounter.isBoss
                  ? 'BOSS ENCOUNTER'
                  : 'NEXT RIVAL'}
              </div>
              <h3 style={{ margin: '8px 0 2px' }}>{nextEncounter.name}</h3>
              <div style={{ fontSize: '0.76rem', color: ELEMENTS[nextEncounter.opponent.element].color, fontWeight: 800, letterSpacing: '0.06em' }}>
                {ROLES[nextEncounter.opponent.role].name} • {WEAPONS[nextEncounter.opponent.weapon].name}
              </div>
              <FighterPreviewCanvas
                build={nextEncounter.opponent}
                anim="idle"
                facing={-1}
                width={300}
                height={250}
                use3d
              />
              <div style={{ fontSize: '0.82rem', color: '#e2e8f0', background: '#060912', border: '1px solid rgba(148,163,184,0.18)', borderRadius: 8, padding: 10, marginTop: 6 }}>
                {nextEncounter.hint}
              </div>
              <button
                className="cf-btn cf-btn-gold"
                style={{ width: '100%', marginTop: 12, justifyContent: 'center' }}
                onClick={() => start(nextEncounter)}
              >
                <Swords size={17} /> Enter Stage {nextEncounter.index + 1}
              </button>
            </div>

            {/* Ladder list */}
            <div className="cf-campaign-ladder" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {CAMPAIGN_ENCOUNTERS.map((enc) => {
                const cleared = enc.index < completedCount;
                const available = enc.index === completedCount;
                const locked = enc.index > completedCount;
                return (
                  <button
                    key={enc.id}
                    disabled={locked}
                    onClick={() => !locked && start(enc)}
                    className="cf-panel"
                    style={{
                      textAlign: 'left',
                      padding: '13px 16px',
                      cursor: locked ? 'not-allowed' : 'pointer',
                      opacity: locked ? 0.45 : 1,
                      borderColor: available
                        ? 'var(--gold)'
                        : enc.isBoss
                          ? 'rgba(255,30,86,0.45)'
                          : cleared
                            ? 'rgba(6,214,160,0.4)'
                            : 'rgba(148,163,184,0.22)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 14,
                      color: '#fff',
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 8,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        background: cleared
                          ? 'rgba(6,214,160,0.15)'
                          : available
                            ? 'rgba(255,209,102,0.15)'
                            : 'rgba(148,163,184,0.1)',
                        border: `1px solid ${cleared ? '#06d6a0' : available ? '#ffd166' : 'rgba(148,163,184,0.3)'}`,
                      }}
                    >
                      {cleared ? (
                        <Check size={18} color="#06d6a0" />
                      ) : locked ? (
                        <Lock size={17} color="#94a3b8" />
                      ) : enc.isBoss ? (
                        <Skull size={18} color="#ff1e56" />
                      ) : (
                        <Play size={17} color="#ffd166" />
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '0.92rem', letterSpacing: '0.05em' }}>
                          {enc.index + 1}. {enc.name}
                        </strong>
                        {enc.isBoss && (
                          <span className="cf-tag" style={{ borderColor: '#ff1e56', color: '#ff1e56', fontSize: '0.6rem' }}>
                            BOSS
                          </span>
                        )}
                        <span
                          className="cf-tag"
                          style={{ borderColor: DIFF_COLOR[enc.difficulty], color: DIFF_COLOR[enc.difficulty], fontSize: '0.6rem' }}
                        >
                          {enc.difficulty.toUpperCase()}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        {enc.subtitle} • {ROLES[enc.opponent.role].name} • {WEAPONS[enc.opponent.weapon].name}
                      </div>
                      {available && (
                        <div style={{ fontSize: '0.74rem', color: '#ffe08a', marginTop: 4 }}>{enc.hint}</div>
                      )}
                    </div>
                    {!locked && (
                      <ChevronRight size={18} color={available ? '#ffd166' : '#94a3b8'} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
