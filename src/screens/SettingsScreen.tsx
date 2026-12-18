import React, { useState } from 'react';
import { ArrowLeft, Trash2, Volume2 } from 'lucide-react';
import { Difficulty, GameSettings } from '../types/game';

interface Props {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onResetAll: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<Props> = ({
  settings,
  onUpdate,
  onResetAll,
  onBack,
}) => {
  const [cleared, setCleared] = useState(false);

  return (
    <div className="cf-viewport">
      <header className="cf-header-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="cf-btn cf-btn-ghost" onClick={onBack}>
            <ArrowLeft size={16} /> Menu
          </button>
          <div style={{ fontWeight: 900, letterSpacing: '0.08em' }}>SETTINGS &amp; CONTROLS</div>
        </div>
      </header>

      <div className="cf-viewport-scroll cf-settings-grid" style={{ maxWidth: 960, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="cf-panel cf-settings-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Volume2 size={18} color="var(--cyan)" /> Sound Effects &amp; Atmosphere
              </strong>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Synthesized in real time via Web Audio API
              </div>
            </div>
            <button
              className={`cf-btn ${settings.soundEnabled ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
              onClick={() => onUpdate({ ...settings, soundEnabled: !settings.soundEnabled })}
            >
              {settings.soundEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 6 }}>
              <span>Master Volume</span>
              <strong>{Math.round(settings.volume * 100)}%</strong>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => onUpdate({ ...settings, volume: parseFloat(e.target.value) })}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>Screen Shake on Heavy Impacts</strong>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Camera shake during heavy weapon blows and explosions
              </div>
            </div>
            <button
              className={`cf-btn ${settings.screenShake ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
              onClick={() => onUpdate({ ...settings, screenShake: !settings.screenShake })}
            >
              {settings.screenShake ? 'On' : 'Off'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>Graphics: 3D Ink Outline Shader</strong>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Stylized inverted-hull dark contour lines around 3D fighters
              </div>
            </div>
            <button
              className={`cf-btn ${settings.inkOutline ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
              onClick={() => onUpdate({ ...settings, inkOutline: !settings.inkOutline })}
            >
              {settings.inkOutline ? 'On' : 'Off'}
            </button>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>Graphics: Aura Quality</strong>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Particle density of fighter auras (Low = lighter on mobile GPUs)
              </div>
            </div>
            <button
              className={`cf-btn ${(settings.auraQuality ?? 'high') === 'high' ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
              onClick={() =>
                onUpdate({
                  ...settings,
                  auraQuality: (settings.auraQuality ?? 'high') === 'high' ? 'low' : 'high',
                })
              }
            >
              {(settings.auraQuality ?? 'high') === 'high' ? 'High' : 'Low'}
            </button>
          </div>

          <div>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Default AI Difficulty</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  className={`cf-btn ${settings.defaultDifficulty === d ? 'cf-btn-gold' : 'cf-btn-ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => onUpdate({ ...settings, defaultDifficulty: d })}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontWeight: 700, marginBottom: 8 }}>Mobile Touch Controls Overlay</div>
            <div style={{ display: 'flex', gap: 8 }}>
              {(
                [
                  ['auto', 'Auto Detect'],
                  ['always', 'Always Show'],
                  ['off', 'Off'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  className={`cf-btn ${settings.touchControls === mode ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => onUpdate({ ...settings, touchControls: mode })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="cf-panel cf-settings-panel" style={{ padding: 20 }}>
          <div style={{ fontWeight: 800, color: 'var(--gold)', marginBottom: 10 }}>KEYBOARD CONTROLS</div>
          <div className="cf-settings-keys-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8, fontSize: '0.82rem' }}>
            <div><kbd>A</kbd> / <kbd>D</kbd> (or <kbd>←/→</kbd>) Move &amp; Auto-Guard</div>
            <div><kbd>W</kbd> / <kbd>↑</kbd> Jump • <kbd>S</kbd> / <kbd>↓</kbd> Crouch Guard</div>
            <div><kbd>Shift</kbd> or <kbd>2×A/D</kbd> Combat Dash</div>
            <div><kbd>J</kbd> Weapon (+Dir / 3-Hit Combo)</div>
            <div><kbd>K</kbd> Martial Kick (+Dir)</div>
            <div><kbd>J+K</kbd> Unblockable Guard Break</div>
            <div><kbd>L</kbd> Special 1 • <kbd>→/↑+L</kbd> Special 2 • <kbd>↓+L</kbd> Special 3</div>
            <div><kbd>Space</kbd> AWAKEN (at 100%)</div>
          </div>
        </div>

        <div className="cf-panel cf-settings-panel" style={{ padding: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <strong>Reset Local Save Data</strong>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Restores default presets and clears Daily Rift records
            </div>
          </div>
          <button
            className="cf-btn cf-btn-danger"
            onClick={() => {
              onResetAll();
              setCleared(true);
              setTimeout(() => setCleared(false), 2000);
            }}
          >
            <Trash2 size={15} /> {cleared ? 'Reset Complete' : 'Clear Data'}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
};
