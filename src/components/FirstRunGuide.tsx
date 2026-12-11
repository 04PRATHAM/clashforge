import React, { useState } from 'react';
import { BookOpen, Hammer, Swords } from 'lucide-react';

interface Props {
  onFinish: (dest: 'quick_fight' | 'menu' | 'tutorial') => void;
}

const cap: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 32,
  height: 32,
  padding: '0 9px',
  border: '1px solid rgba(0, 240, 255, 0.5)',
  borderRadius: 7,
  background: 'rgba(0, 240, 255, 0.08)',
  color: '#e6faff',
  fontWeight: 900,
  fontSize: '0.82rem',
  letterSpacing: '0.05em',
  boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
};

const capRow: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  fontSize: '0.8rem',
  fontWeight: 800,
  color: '#cfe9f5',
  letterSpacing: '0.04em',
};

const CONTROL_ROWS: Array<{ caps: string[]; label: string }> = [
  { caps: ['A', 'D'], label: 'MOVE' },
  { caps: ['W'], label: 'JUMP' },
  { caps: ['J'], label: 'ATTACK' },
  { caps: ['K'], label: 'KICK' },
  { caps: ['L'], label: 'SPECIAL' },
  { caps: ['SHIFT'], label: 'DASH' },
  { caps: ['J+K'], label: 'GUARD BREAK' },
  { caps: ['ESC'], label: 'PAUSE' },
];

/**
 * First-run guide: 3 visual steps, minimal words.
 * 1) Forge = build · 2) Quick Fight = play · 3) Controls at a glance.
 */
export const FirstRunGuide: React.FC<Props> = ({ onFinish }) => {
  const [step, setStep] = useState(0);
  const total = 3;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(3, 4, 9, 0.88)',
        backdropFilter: 'blur(8px)',
        zIndex: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="cf-panel cf-modal-card"
        style={{
          width: '100%',
          maxWidth: 460,
          padding: '26px 26px 22px',
          position: 'relative',
          textAlign: 'center',
          maxHeight: '94dvh',
          overflowY: 'auto',
        }}
      >
        {/* Progress dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 7, marginBottom: 18 }}>
          {Array.from({ length: total }).map((_, i) => (
            <span
              key={i}
              style={{
                width: i === step ? 22 : 7,
                height: 7,
                borderRadius: 4,
                background: i === step ? '#ffd166' : 'rgba(255,255,255,0.22)',
                transition: 'width 0.2s ease',
              }}
            />
          ))}
        </div>

        {step === 0 && (
          <>
            <Hammer size={54} color="#00f0ff" strokeWidth={1.6} style={{ marginBottom: 12 }} />
            <span className="cf-tag cf-tag-gold">THE FORGE</span>
            <h2 style={{ margin: '10px 0 6px', fontSize: '1.45rem', letterSpacing: '0.05em' }}>
              Build your warrior
            </h2>
            <p style={{ margin: 0, color: '#9fb6c9', fontSize: '0.9rem', fontWeight: 600 }}>
              Roles · Weapons · Abilities — all in one screen.
            </p>
          </>
        )}

        {step === 1 && (
          <>
            <Swords size={54} color="#ffd166" strokeWidth={1.6} style={{ marginBottom: 12 }} />
            <span className="cf-tag cf-tag-gold">QUICK FIGHT</span>
            <h2 style={{ margin: '10px 0 6px', fontSize: '1.45rem', letterSpacing: '0.05em' }}>
              Battle the AI
            </h2>
            <p style={{ margin: 0, color: '#9fb6c9', fontSize: '0.9rem', fontWeight: 600 }}>
              Pick an arena. Fight. Rematch as much as you want.
            </p>
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                gap: 18,
                marginTop: 14,
                fontSize: '0.72rem',
                fontWeight: 800,
                letterSpacing: '0.06em',
                color: '#6f8798',
              }}
            >
              <span>🔥 DAILY RIFT = daily challenge</span>
              <span>👥 CHALLENGE = vs friends</span>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <BookOpen size={48} color="#06d6a0" strokeWidth={1.6} style={{ marginBottom: 10 }} />
            <span className="cf-tag cf-tag-gold">CONTROLS</span>
            <h2 style={{ margin: '10px 0 14px', fontSize: '1.45rem', letterSpacing: '0.05em' }}>
              Eight keys. That&apos;s it.
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '10px 22px',
                maxWidth: 340,
                margin: '0 auto',
                textAlign: 'left',
              }}
            >
              {CONTROL_ROWS.map((r) => (
                <div key={r.label} style={capRow}>
                  <span style={{ display: 'flex', gap: 5 }}>
                    {r.caps.map((c) => (
                      <span key={c} style={cap}>
                        {c}
                      </span>
                    ))}
                  </span>
                  <span>{r.label}</span>
                </div>
              ))}
            </div>
            <p style={{ margin: '14px 0 0', color: '#6f8798', fontSize: '0.75rem', fontWeight: 700 }}>
              →+L / ↓+L = aimed specials · SPACE = AWAKEN at 100% · full list in Pause
            </p>
            <button
              className="cf-btn cf-btn-ghost"
              style={{ marginTop: 12, padding: '7px 14px', fontSize: '0.78rem', color: '#06d6a0' }}
              onClick={() => onFinish('tutorial')}
            >
              <BookOpen size={14} style={{ marginRight: 7 }} />
              PRACTICE IN TRAINING DOJO
            </button>
          </>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
          {step > 0 && (
            <button
              className="cf-btn cf-btn-ghost"
              style={{ flex: 1 }}
              onClick={() => setStep(step - 1)}
            >
              BACK
            </button>
          )}
          {step < total - 1 ? (
            <button
              className="cf-btn cf-btn-primary"
              style={{ flex: 2 }}
              onClick={() => setStep(step + 1)}
            >
              NEXT
            </button>
          ) : (
            <button
              className="cf-btn cf-btn-gold"
              style={{ flex: 2 }}
              onClick={() => onFinish('quick_fight')}
            >
              START FIRST FIGHT →
            </button>
          )}
          {step < total - 1 && (
            <button
              className="cf-btn cf-btn-ghost"
              style={{ flex: 1, opacity: 0.7 }}
              onClick={() => onFinish('menu')}
            >
              SKIP
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
