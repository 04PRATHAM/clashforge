import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  Dices,
  Share2,
  Swords,
} from 'lucide-react';
import { FighterIdentityCardModal } from '../components/FighterIdentityCardModal';
import { FighterPreviewCanvas } from '../components/FighterPreviewCanvas';
import { ABILITIES } from '../data/abilities';
import { ARENA_LIST } from '../data/arenas';
import { ELEMENTS } from '../data/elements';
import { STARTER_PRESETS } from '../data/presets';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import { ArenaId, Difficulty, FighterBuild } from '../types/game';
import { buildChallengeUrl } from '../utils/buildEncoder';
import { generateRandomFighter } from '../utils/randomizer';

interface Props {
  activeFighter: FighterBuild;
  savedFighters: FighterBuild[];
  incomingChallenger: FighterBuild | null;
  challengeError: string | null;
  defaultDifficulty: Difficulty;
  onClearIncoming: () => void;
  onBack: () => void;
  onGoQuickFight: () => void;
  onAcceptChallenge: (cfg: {
    p1: FighterBuild;
    p2: FighterBuild;
    arena: ArenaId;
    difficulty: Difficulty;
  }) => void;
}

export const ChallengeScreen: React.FC<Props> = ({
  activeFighter,
  savedFighters,
  incomingChallenger,
  challengeError,
  defaultDifficulty,
  onClearIncoming,
  onBack,
  onGoQuickFight,
  onAcceptChallenge,
}) => {
  const [selectedSender, setSelectedSender] = useState<FighterBuild>(activeFighter);
  const [visitorFighter, setVisitorFighter] = useState<FighterBuild>(activeFighter);
  const [arena, setArena] = useState<ArenaId>('mythic_temple');
  const [difficulty, setDifficulty] = useState<Difficulty>(defaultDifficulty);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedBuild, setCopiedBuild] = useState(false);
  const [showCard, setShowCard] = useState(false);

  const pool = savedFighters.length > 0 ? savedFighters : [activeFighter, ...STARTER_PRESETS];

  const copyText = async (text: string, which: 'url' | 'build') => {
    audioEngine.playUiClick();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      window.prompt('Copy to clipboard:', text);
    }
    if (which === 'url') {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } else {
      setCopiedBuild(true);
      setTimeout(() => setCopiedBuild(false), 2000);
    }
  };

  if (challengeError) {
    return (
      <div style={{ minHeight: '100vh' }}>
        <header className="cf-header-bar">
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div style={{ fontWeight: 900 }}>CHALLENGE LINK ERROR</div>
          <div />
        </header>
        <div className="cf-page" style={{ maxWidth: 560 }}>
          <div className="cf-panel" style={{ padding: 26, textAlign: 'center', borderColor: '#ff1e56' }}>
            <AlertTriangle size={40} color="#ff1e56" style={{ marginBottom: 10 }} />
            <h2 style={{ margin: '0 0 8px' }}>Invalid Challenge Link</h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>{challengeError}</p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button className="cf-btn cf-btn-gold" onClick={onGoQuickFight}>
                <Swords size={16} /> Quick Fight Instead
              </button>
              <button className="cf-btn cf-btn-ghost" onClick={onClearIncoming}>
                Create Your Own Link
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Incoming ?c= challenge mode
  if (incomingChallenger) {
    const cElem = ELEMENTS[incomingChallenger.element];
    const cRole = ROLES[incomingChallenger.role];
    const cWeapon = WEAPONS[incomingChallenger.weapon];

    return (
      <div className="cf-viewport">
        <header className="cf-header-bar">
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div style={{ fontWeight: 900, color: 'var(--gold)', letterSpacing: '0.08em' }}>
            CHALLENGER APPROACHING!
          </div>
          <button className="cf-btn cf-btn-ghost" onClick={onClearIncoming}>
            Dismiss
          </button>
        </header>

        <div className="cf-viewport-scroll cf-two-col-screen" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
          {/* Shared Challenger */}
          <div className="cf-panel cf-panel-gold cf-compact-card" style={{ padding: 20, textAlign: 'center' }}>
            <span className="cf-tag cf-tag-gold">INCOMING CHALLENGER</span>
            <h2 style={{ margin: '8px 0 4px', fontSize: '1.55rem' }}>{incomingChallenger.name}</h2>
            <div style={{ color: cElem.color, fontWeight: 700, fontSize: '0.86rem', marginBottom: 10 }}>
              {cRole.name} • {cWeapon.name} • {cElem.name}
            </div>
            <FighterPreviewCanvas
              build={incomingChallenger}
              anim="victory"
              awakening
              facing={-1}
              width={290}
              height={240}
              use3d
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 10 }}>
              {incomingChallenger.abilities.map((abId) => (
                <span key={abId} className="cf-tag">
                  {ABILITIES[abId].name}
                </span>
              ))}
            </div>
          </div>

          {/* Visitor Fighter & Launch */}
          <div className="cf-panel cf-compact-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="cf-tag">YOUR CHALLENGER BUILD</span>
              <button
                className="cf-btn cf-btn-ghost"
                style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                onClick={() => setVisitorFighter(generateRandomFighter())}
              >
                <Dices size={14} /> Quick Generate
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 120 }}>
                <FighterPreviewCanvas build={visitorFighter} anim="idle" width={120} height={115} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>{visitorFighter.name}</div>
                <div style={{ fontSize: '0.8rem', color: ELEMENTS[visitorFighter.element].color }}>
                  {ROLES[visitorFighter.role].name} • {WEAPONS[visitorFighter.weapon].name}
                </div>
                <select
                  value={visitorFighter.id}
                  onChange={(e) => {
                    const found = pool.find((f) => f.id === e.target.value);
                    if (found) setVisitorFighter(found);
                  }}
                  style={{
                    width: '100%',
                    marginTop: 8,
                    padding: '8px 10px',
                    borderRadius: 8,
                    background: '#080c18',
                    color: '#fff',
                    border: '1px solid var(--border-cyber)',
                  }}
                >
                  {!pool.some((f) => f.id === visitorFighter.id) && (
                    <option value={visitorFighter.id}>{visitorFighter.name}</option>
                  )}
                  {pool.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 6 }}>ARENA</div>
              <div style={{ display: 'flex', gap: 8 }}>
                {ARENA_LIST.map((a) => (
                  <button
                    key={a.id}
                    className={`cf-btn ${arena === a.id ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
                    style={{ flex: 1, fontSize: '0.74rem' }}
                    onClick={() => setArena(a.id)}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 6 }}>DIFFICULTY</div>
              <div style={{ display: 'flex', gap: 8 }}>
                {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    className={`cf-btn ${difficulty === d ? 'cf-btn-gold' : 'cf-btn-ghost'}`}
                    style={{ flex: 1, fontSize: '0.74rem' }}
                    onClick={() => setDifficulty(d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <button
              className="cf-btn cf-btn-gold"
              style={{ marginTop: 'auto', padding: '14px 20px', fontSize: '1rem' }}
              onClick={() => {
                audioEngine.playSpecial();
                onAcceptChallenge({
                  p1: visitorFighter,
                  p2: incomingChallenger,
                  arena,
                  difficulty,
                });
              }}
            >
              <Swords size={18} /> ACCEPT CHALLENGE &amp; FIGHT
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Outgoing Challenge Link Builder
  const shareUrl = buildChallengeUrl(selectedSender);
  const sRole = ROLES[selectedSender.role];
  const sWeapon = WEAPONS[selectedSender.weapon];
  const sElem = ELEMENTS[selectedSender.element];
  const buildText = `${selectedSender.name}\n${sRole.name} | ${sWeapon.name} | ${sElem.name}\nSpecials: ${selectedSender.abilities
    .map((id) => ABILITIES[id].name)
    .join(', ')}\nChallenge Link: ${shareUrl}`;

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Battle ${selectedSender.name} in CLASHFORGE!`,
          text: `Face my warrior ${selectedSender.name} (${sRole.name} + ${sWeapon.name}) in CLASHFORGE: ASTRA & CYBER!`,
          url: shareUrl,
        });
        return;
      } catch {
        // cancelled or unsupported
      }
    }
    copyText(shareUrl, 'url');
  };

  return (
    <div className="cf-viewport">
      <header className="cf-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div>
            <div style={{ fontWeight: 900, letterSpacing: '0.08em' }}>CHALLENGE A FRIEND</div>
            <div className="cf-header-sub" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Zero servers needed — your entire warrior build lives inside the URL!
            </div>
          </div>
        </div>
      </header>

      <div className="cf-viewport-scroll cf-two-col-screen" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        <div className="cf-panel cf-compact-card" style={{ padding: 20, textAlign: 'center' }}>
          <span className="cf-tag">FIGHTER TO SHARE</span>
          <h2 style={{ margin: '8px 0 4px' }}>{selectedSender.name}</h2>
          <div style={{ color: sElem.color, fontWeight: 700, fontSize: '0.86rem', marginBottom: 8 }}>
            {sRole.name} • {sWeapon.name} • {sElem.name}
          </div>
          <FighterPreviewCanvas build={selectedSender} anim="victory" awakening width={280} height={240} use3d />
          <select
            value={selectedSender.id}
            onChange={(e) => {
              const found = pool.find((f) => f.id === e.target.value);
              if (found) setSelectedSender(found);
            }}
            style={{
              width: '100%',
              marginTop: 10,
              padding: '10px 12px',
              borderRadius: 8,
              background: '#080c18',
              color: '#fff',
              border: '1px solid var(--border-cyber)',
            }}
          >
            {!pool.some((f) => f.id === selectedSender.id) && (
              <option value={selectedSender.id}>{selectedSender.name}</option>
            )}
            {pool.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({ROLES[f.role].name})
              </option>
            ))}
          </select>
        </div>

        <div className="cf-panel cf-compact-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--cyan)' }}>
            SHAREABLE CHALLENGE LINK
          </div>
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Send this link on WhatsApp, Discord, or Instagram. Anyone who opens it immediately faces an AI-controlled version of your exact fighter!
          </p>

          <input
            readOnly
            value={shareUrl}
            onFocus={(e) => e.currentTarget.select()}
            style={{
              width: '100%',
              padding: '11px 12px',
              borderRadius: 8,
              background: '#060912',
              color: '#00f0ff',
              border: '1px solid var(--border-cyber)',
              fontFamily: 'monospace',
              fontSize: '0.78rem',
            }}
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="cf-btn cf-btn-primary" onClick={() => copyText(shareUrl, 'url')}>
              {copiedUrl ? <Check size={16} /> : <Copy size={16} />}
              {copiedUrl ? 'Link Copied!' : 'Copy Challenge Link'}
            </button>
            <button className="cf-btn cf-btn-gold" onClick={handleNativeShare}>
              <Share2 size={16} /> Share Link
            </button>
            <button className="cf-btn" onClick={() => copyText(buildText, 'build')}>
              {copiedBuild ? <Check size={16} /> : <Copy size={16} />}
              {copiedBuild ? 'Copied Build!' : 'Copy Fighter Build'}
            </button>
            <button className="cf-btn" onClick={() => setShowCard(true)}>
              <CreditCard size={16} /> Identity Card
            </button>
          </div>
        </div>
      </div>

      {showCard && (
        <FighterIdentityCardModal fighter={selectedSender} onClose={() => setShowCard(false)} />
      )}
    </div>
  );
};
