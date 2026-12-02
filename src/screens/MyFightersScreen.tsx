import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  CreditCard,
  Edit3,
  Hammer,
  Plus,
  Trash2,
} from 'lucide-react';
import { FighterIdentityCardModal } from '../components/FighterIdentityCardModal';
import { FighterPreviewCanvas } from '../components/FighterPreviewCanvas';
import { ELEMENTS } from '../data/elements';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import { FighterBuild } from '../types/game';
import { buildChallengeUrl } from '../utils/buildEncoder';
import { generateRandomFighter } from '../utils/randomizer';

interface Props {
  fighters: FighterBuild[];
  activeFighterId: string;
  onBack: () => void;
  onSelectActive: (fighter: FighterBuild) => void;
  onLoadIntoForge: (fighter: FighterBuild) => void;
  onRename: (id: string, newName: string) => void;
  onDelete: (id: string) => void;
  onAddRandom: (fighter: FighterBuild) => void;
}

export const MyFightersScreen: React.FC<Props> = ({
  fighters,
  activeFighterId,
  onBack,
  onSelectActive,
  onLoadIntoForge,
  onRename,
  onDelete,
  onAddRandom,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [cardFighter, setCardFighter] = useState<FighterBuild | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyLink = async (f: FighterBuild) => {
    const url = buildChallengeUrl(f);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt('Challenge link:', url);
    }
    setCopiedId(f.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div style={{ minHeight: '100vh', paddingBottom: 32 }}>
      <header className="cf-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div>
            <div style={{ fontWeight: 900, letterSpacing: '0.08em' }}>MY FIGHTERS</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Stored locally in your browser — persists across refreshes
            </div>
          </div>
        </div>
        <button
          className="cf-btn cf-btn-primary"
          onClick={() => {
            audioEngine.playSpecial();
            onAddRandom(generateRandomFighter());
          }}
        >
          <Plus size={16} /> Forge Random Warrior
        </button>
      </header>

      <div className="cf-page">
        {fighters.length === 0 ? (
          <div className="cf-panel" style={{ padding: 32, textAlign: 'center' }}>
            <p style={{ color: 'var(--text-muted)' }}>No saved warriors yet.</p>
            <button className="cf-btn cf-btn-gold" onClick={() => onAddRandom(generateRandomFighter())}>
              Generate Starter Warrior
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: 16 }}>
            {fighters.map((f) => {
              const isActive = f.id === activeFighterId;
              const elem = ELEMENTS[f.element];
              return (
                <div
                  key={f.id}
                  className="cf-panel"
                  style={{
                    padding: 16,
                    borderColor: isActive ? 'var(--cyan)' : 'rgba(148,163,184,0.22)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="cf-tag" style={{ borderColor: elem.color, color: elem.color }}>
                      {elem.name}
                    </span>
                    {isActive && <span className="cf-tag cf-tag-gold">ACTIVE</span>}
                  </div>

                  {editingId === f.id ? (
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        value={draftName}
                        maxLength={26}
                        onChange={(e) => setDraftName(e.target.value.toUpperCase())}
                        style={{
                          flex: 1,
                          padding: '6px 8px',
                          borderRadius: 6,
                          background: '#080c18',
                          color: '#fff',
                          border: '1px solid var(--cyan)',
                        }}
                      />
                      <button
                        className="cf-btn cf-btn-primary"
                        style={{ padding: '6px 10px' }}
                        onClick={() => {
                          if (draftName.trim()) onRename(f.id, draftName.trim());
                          setEditingId(null);
                        }}
                      >
                        <Check size={14} />
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '1.05rem' }}>{f.name}</strong>
                      <button
                        className="cf-btn cf-btn-ghost"
                        style={{ padding: '4px 8px' }}
                        title="Rename"
                        onClick={() => {
                          setEditingId(f.id);
                          setDraftName(f.name);
                        }}
                      >
                        <Edit3 size={13} />
                      </button>
                    </div>
                  )}

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    {ROLES[f.role].name} • {WEAPONS[f.weapon].name}
                  </div>

                  <FighterPreviewCanvas build={f} anim="idle" width={240} height={175} />

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button
                      className={`cf-btn ${isActive ? 'cf-btn-gold' : 'cf-btn-primary'}`}
                      style={{ padding: '8px 10px', fontSize: '0.74rem' }}
                      onClick={() => {
                        audioEngine.playUiClick();
                        onSelectActive(f);
                      }}
                    >
                      {isActive ? 'Selected' : 'Set Active'}
                    </button>
                    <button
                      className="cf-btn"
                      style={{ padding: '8px 10px', fontSize: '0.74rem' }}
                      onClick={() => onLoadIntoForge(f)}
                    >
                      <Hammer size={14} /> Edit in Forge
                    </button>
                    <button
                      className="cf-btn cf-btn-ghost"
                      style={{ padding: '8px 10px', fontSize: '0.74rem' }}
                      onClick={() => setCardFighter(f)}
                    >
                      <CreditCard size={14} /> Card
                    </button>
                    <button
                      className="cf-btn cf-btn-ghost"
                      style={{ padding: '8px 10px', fontSize: '0.74rem' }}
                      onClick={() => handleCopyLink(f)}
                    >
                      {copiedId === f.id ? <Check size={14} /> : <Copy size={14} />}
                      {copiedId === f.id ? 'Copied' : 'Link'}
                    </button>
                  </div>

                  {fighters.length > 1 && (
                    <button
                      className="cf-btn cf-btn-danger"
                      style={{ padding: '6px 10px', fontSize: '0.72rem' }}
                      onClick={() => onDelete(f.id)}
                    >
                      <Trash2 size={13} /> Delete Warrior
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {cardFighter && (
        <FighterIdentityCardModal fighter={cardFighter} onClose={() => setCardFighter(null)} />
      )}
    </div>
  );
};
