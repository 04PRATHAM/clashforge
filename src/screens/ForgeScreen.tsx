import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Dices,
  Flame,
  Palette,
  RotateCcw,
  Save,
  Share2,
  Shield,
  Sliders,
  Sparkles,
  Swords,
} from 'lucide-react';
import { FighterIdentityCardModal } from '../components/FighterIdentityCardModal';
import { FighterPreviewCanvas } from '../components/FighterPreviewCanvas';
import { WeaponShowcaseCanvas } from '../components/WeaponShowcaseCanvas';
import { ABILITIES, ABILITY_LIST } from '../data/abilities';
import { ELEMENT_LIST, ELEMENTS } from '../data/elements';
import { computeFighterStats, MAX_STAT_POINTS } from '../data/presets';
import { ROLE_LIST, ROLES } from '../data/roles';
import { WEAPON_LIST, WEAPONS } from '../data/weapons';
import { audioEngine } from '../game/AudioEngine';
import {
  AbilityId,
  AuraStyle,
  CapeStyle,
  FighterAnimState,
  FighterBuild,
} from '../types/game';
import { generateRandomFighter } from '../utils/randomizer';

interface Props {
  fighter: FighterBuild;
  onChange: (next: FighterBuild) => void;
  onSaveFighter: (build: FighterBuild) => void;
  onBack: () => void;
  onEnterArena: () => void;
  onChallengeFriend: () => void;
}

type ArmorySlot = 'role' | 'weapon' | 'abilities' | 'element' | 'stats' | 'style';

const AURA_OPTIONS: Array<{ id: AuraStyle; label: string; svg: string }> = [
  { id: 'cyber_circuit', label: 'Cyber Circuit', svg: 'M6 1.2 L10.2 3.6 L10.2 8.4 L6 10.8 L1.8 8.4 L1.8 3.6 Z' },
  { id: 'chakra_mandala', label: 'Chakra Mandala', svg: 'M1.6 6 A4.4 4.4 0 0 1 10.4 6 A4.4 4.4 0 0 1 1.6 6 M4.4 6 A1.6 1.6 0 0 0 7.6 6 A1.6 1.6 0 0 0 4.4 6' },
  { id: 'ember_flare', label: 'Ember Flare', svg: 'M6 1.2 C7.8 3.6 8.8 5 8.8 6.8 A2.8 2.8 0 0 1 3.2 6.8 C3.2 5 4.4 3.6 6 1.2 Z' },
  { id: 'lightning_halo', label: 'Lightning Halo', svg: 'M7.2 1.2 L3.6 6.6 L5.8 6.6 L4.8 10.8 L8.4 5.4 L6.2 5.4 Z' },
  { id: 'void_rift', label: 'Void Rift', svg: 'M6 6 C6 4.8 7.8 4.8 7.8 6.4 C7.8 8.6 4.4 8.8 4 6 C3.5 2.8 7.6 2.2 9.6 4.4' },
  { id: 'frost_mist', label: 'Frost Mist', svg: 'M6 1.5 V10.5 M2.4 3.75 L9.6 8.25 M9.6 3.75 L2.4 8.25' },
];

const CAPE_OPTIONS: Array<{ id: CapeStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'cyber_scarf', label: 'Cyber Scarf' },
  { id: 'royal_cape', label: 'Maharathi Cape' },
  { id: 'energy_wings', label: 'Astral Wings' },
];

export const ForgeScreen: React.FC<Props> = ({
  fighter,
  onChange,
  onSaveFighter,
  onBack,
  onEnterArena,
  onChallengeFriend,
}) => {
  const [slot, setSlot] = useState<ArmorySlot>('weapon');
  const [previewAnim, setPreviewAnim] = useState<FighterAnimState>('idle');
  const [previewAwaken, setPreviewAwaken] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [showCard, setShowCard] = useState(false);

  // Carousel browsing index for Weapon / Role / Element so player can peek & equip like SF3
  const [weaponBrowseIdx, setWeaponBrowseIdx] = useState(() =>
    Math.max(0, WEAPON_LIST.findIndex((w) => w.id === fighter.weapon))
  );
  const [roleBrowseIdx, setRoleBrowseIdx] = useState(() =>
    Math.max(0, ROLE_LIST.findIndex((r) => r.id === fighter.role))
  );

  const stats = computeFighterStats(fighter);
  const usedPoints = fighter.stats.vitality + fighter.stats.agility + fighter.stats.power;
  const remainingPoints = MAX_STAT_POINTS - usedPoints;

  const activeElem = ELEMENTS[fighter.element];
  const activeRole = ROLES[fighter.role];
  const activeWeapon = WEAPONS[fighter.weapon];

  // Overall Combat Power Rating (like SF3's floating diamond rating!)
  const combatPower = Math.round(
    stats.maxHp * 1.45 + stats.moveSpeed * 0.52 + stats.damageMultiplier * 210
  );

  const handleRandomize = () => {
    audioEngine.playSpecial();
    const rand = generateRandomFighter();
    onChange(rand);
    setWeaponBrowseIdx(Math.max(0, WEAPON_LIST.findIndex((w) => w.id === rand.weapon)));
    setRoleBrowseIdx(Math.max(0, ROLE_LIST.findIndex((r) => r.id === rand.role)));
  };

  const handleSave = () => {
    audioEngine.playUiClick();
    onSaveFighter({
      ...fighter,
      name: fighter.name.trim().toUpperCase() || 'UNNAMED WARRIOR',
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const toggleAbility = (id: AbilityId) => {
    audioEngine.playUiClick();
    const current = [...fighter.abilities];
    if (current.includes(id)) return;
    current.shift();
    current.push(id);
    onChange({
      ...fighter,
      abilities: [current[0], current[1], current[2]],
    });
  };

  const adjustStat = (key: 'vitality' | 'agility' | 'power', delta: number) => {
    audioEngine.playUiClick();
    const cur = fighter.stats[key];
    if (delta > 0 && remainingPoints <= 0) return;
    if (delta < 0 && cur <= 0) return;
    onChange({
      ...fighter,
      stats: {
        ...fighter.stats,
        [key]: Math.max(0, Math.min(MAX_STAT_POINTS, cur + delta)),
      },
    });
  };

  const browsedWeapon = WEAPON_LIST[weaponBrowseIdx] ?? activeWeapon;
  const nextWeapon = WEAPON_LIST[(weaponBrowseIdx + 1) % WEAPON_LIST.length];
  const browsedRole = ROLE_LIST[roleBrowseIdx] ?? activeRole;
  const nextRole = ROLE_LIST[(roleBrowseIdx + 1) % ROLE_LIST.length];

  return (
    <div
      className="cf-armory-shell"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100dvh',
        overflow: 'hidden',
        userSelect: 'none',
      }}
    >
      <div className="cf-armory-floor" />

      {/* Minimalist Top Game Armory Bar */}
      <header className="cf-armory-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <button
            className="cf-btn cf-btn-ghost"
            style={{ padding: '7px 12px' }}
            onClick={onBack}
            aria-label="Back to Menu"
          >
            <ArrowLeft size={18} />
          </button>

          <div>
            <div className="cf-armory-kicker" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', letterSpacing: '0.16em', fontWeight: 800 }}>
              ARMORY // THE FORGE
            </div>
            <input
              type="text"
              maxLength={26}
              value={fighter.name}
              onChange={(e) => onChange({ ...fighter, name: e.target.value.toUpperCase() })}
              placeholder="WARRIOR NAME"
              style={{
                background: 'transparent',
                border: 'none',
                borderBottom: '1px solid rgba(255,255,255,0.22)',
                color: '#ffffff',
                fontSize: 'clamp(0.9rem, 3.2vw, 1.15rem)',
                fontWeight: 900,
                letterSpacing: '0.07em',
                padding: '2px 0',
                outline: 'none',
                minWidth: 0,
                width: 'min(220px, 38vw)',
              }}
            />
          </div>
        </div>

        <div className="cf-armory-topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button className="cf-sf-action-btn" style={{ padding: '8px 14px' }} onClick={handleRandomize}>
            <Dices size={16} /> Randomize
          </button>
          <button className="cf-sf-action-btn" style={{ padding: '8px 14px' }} onClick={() => setShowCard(true)}>
            <CreditCard size={16} /> Card
          </button>
          <button className="cf-sf-action-btn" style={{ padding: '8px 14px' }} onClick={onChallengeFriend}>
            <Share2 size={16} /> Share
          </button>
          <button className="cf-sf-action-btn" style={{ padding: '8px 14px' }} onClick={handleSave}>
            {savedNotice ? <Check size={16} color="#06d6a0" /> : <Save size={16} />}
            {savedNotice ? 'Saved!' : 'Save'}
          </button>
          <button className="cf-sf-action-btn cf-sf-action-gold" style={{ padding: '9px 18px' }} onClick={onEnterArena}>
            <Swords size={16} /> Fight Now
          </button>
        </div>
      </header>

        {/* Main 3-Column Shadow Fight 3 Armory Stage */}
        <div
          className="cf-armory-grid"
          style={{
            flex: 1,
            minHeight: 0,
          }}
        >
        {/* 1. Far Left: Vertical Equipment Slot Dock */}
        <nav className="cf-slot-dock" aria-label="Armory Slots">
          {(
            [
              { id: 'role', label: 'Role', icon: Shield },
              { id: 'weapon', label: 'Weapon', icon: Swords },
              { id: 'abilities', label: 'Specials', icon: Sparkles },
              { id: 'element', label: 'Element', icon: Flame },
              { id: 'stats', label: 'Stats', icon: Sliders },
              { id: 'style', label: 'Style', icon: Palette },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = slot === id;
            return (
              <button
                key={id}
                onClick={() => {
                  audioEngine.playUiClick();
                  setSlot(id);
                }}
                className={`cf-slot-tile ${active ? 'cf-slot-tile-active' : ''}`}
              >
                <Icon size={24} color={active ? '#ffffff' : '#94a3b8'} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* 2. Center: Standing Hero on Stone Floor (NO BOX, clean header above hero!) */}
        <div className="cf-armory-hero-col">
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '0 8px 4px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ fontSize: '1.2rem', color: activeElem.color }}>◆</span>
              <span className="cf-armory-power-num" style={{ fontSize: '1.65rem', fontWeight: 900, letterSpacing: '0.04em', color: '#e2e8f0' }}>
                {combatPower}
              </span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="cf-armory-stats-meta" style={{ fontSize: '0.76rem', color: activeElem.color, fontWeight: 800 }}>
                HP {stats.maxHp} • SPD {stats.moveSpeed} • PWR {Math.round(stats.damageMultiplier * 100)}%
              </div>
              <div className="cf-armory-stats-meta" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {activeRole.name} • {activeElem.name}
              </div>
            </div>
          </div>

          <FighterPreviewCanvas
            build={fighter}
            anim={previewAnim}
            awakening={previewAwaken}
            width={440}
            height={460}
            armoryMode
          />
          <div className="cf-armory-rotate-hint" style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.45)', marginTop: 2, marginBottom: 10, letterSpacing: '0.08em' }}>
            DRAG WARRIOR TO ROTATE 360°
          </div>

          {/* Subtle Pose Controls floating cleanly at hero's feet */}
          <div className="cf-armory-pose-row" style={{ display: 'flex', flexWrap: 'wrap', gap: 5, justifyContent: 'center', position: 'relative', zIndex: 5 }}>
            {(['idle', 'run', 'attack', 'kick', 'special', 'block', 'victory'] as FighterAnimState[]).map((st) => (
              <button
                key={st}
                onClick={() => setPreviewAnim(st)}
                style={{
                  padding: '4px 8px',
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  borderRadius: 3,
                  border: previewAnim === st ? '1px solid #fff' : '1px solid rgba(255,255,255,0.16)',
                  background: previewAnim === st ? 'rgba(255,255,255,0.2)' : 'rgba(10,15,22,0.7)',
                  color: '#f8fafc',
                  cursor: 'pointer',
                }}
              >
                {st}
              </button>
            ))}
            <button
              onClick={() => setPreviewAwaken((v) => !v)}
              style={{
                padding: '4px 9px',
                fontSize: '0.66rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                borderRadius: 3,
                border: previewAwaken ? '1px solid #ffd166' : '1px solid rgba(255,209,102,0.35)',
                background: previewAwaken ? 'rgba(255,107,0,0.45)' : 'rgba(10,15,22,0.7)',
                color: '#ffd166',
                cursor: 'pointer',
              }}
            >
              Awaken
            </button>
          </div>
        </div>

        {/* 3. Right Side: SF3-Style Equipment Card Showcase & Quick Loadout */}
        <div className="cf-armory-panel-col">
          {slot === 'weapon' && (
            <>
              {/* Hero Item Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div className="cf-armory-item-power" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '1.75rem', fontWeight: 900 }}>
                  <span style={{ color: activeElem.color }}>◆</span>
                  <span>{browsedWeapon.damage * 10}</span>
                </div>
                <div>
                  <div className="cf-armory-item-title" style={{ fontSize: '1.25rem', fontWeight: 900, letterSpacing: '0.06em' }}>
                    {browsedWeapon.name}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--cyan)', fontWeight: 700, letterSpacing: '0.08em' }}>
                    {browsedWeapon.category === 'indian' ? 'INDIAN ASTRA' : 'CYBER ARSENAL'} • ZERO RESTRICTIONS
                  </div>
                </div>
              </div>

              {/* Card Carousel Row (Featured Card + Peeking Next Card + Arrow) */}
              <div className="cf-armory-carousel">
                <button
                  className="cf-btn cf-btn-ghost"
                  style={{ padding: '10px 8px' }}
                  onClick={() => setWeaponBrowseIdx((i) => (i - 1 + WEAPON_LIST.length) % WEAPON_LIST.length)}
                  aria-label="Previous Weapon"
                >
                  <ChevronLeft size={20} />
                </button>

                <div
                  className={`cf-sf-card ${fighter.weapon === browsedWeapon.id ? 'cf-sf-card-equipped' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    audioEngine.playSwing(browsedWeapon.damage >= 24);
                    onChange({ ...fighter, weapon: browsedWeapon.id });
                  }}
                >
                  <div className="cf-sf-card-media">
                    <WeaponShowcaseCanvas
                      weapon={browsedWeapon.id}
                      element={fighter.element}
                      glowColor={fighter.colors.glow}
                      size={170}
                    />
                  </div>

                  <div className="cf-sf-card-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <span style={{ fontSize: '0.68rem', fontWeight: 900, letterSpacing: '0.08em', color: '#334155' }}>
                        {browsedWeapon.category === 'indian' ? 'ASTRA' : 'CYBER'}
                      </span>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#0f172a' }}>
                        DMG {browsedWeapon.damageRating}/10
                      </span>
                    </div>

                    <div className="cf-sf-card-desc" style={{ fontSize: '0.74rem', fontWeight: 700, color: '#1e293b', minHeight: 34, marginTop: 4 }}>
                      {browsedWeapon.description}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', fontWeight: 800, color: '#334155', marginTop: 4 }}>
                      <span>SPD {browsedWeapon.speedRating}/10</span>
                      <span>RNG {browsedWeapon.rangeRating}/10</span>
                    </div>
                  </div>

                  {fighter.weapon === browsedWeapon.id && (
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        right: 0,
                        background: '#2e8b57',
                        color: '#ffffff',
                        padding: '4px 8px',
                        borderTopLeftRadius: 6,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.64rem',
                        fontWeight: 900,
                      }}
                    >
                      <Check size={13} /> EQUIPPED
                    </div>
                  )}
                </div>

                {/* Peeking Adjacent Card */}
                <div
                  className="cf-sf-card-peek"
                  onClick={() => {
                    audioEngine.playUiClick();
                    setWeaponBrowseIdx((i) => (i + 1) % WEAPON_LIST.length);
                  }}
                >
                  <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#1e293b', marginBottom: 4 }}>
                    NEXT: {nextWeapon.name}
                  </div>
                  <WeaponShowcaseCanvas
                    weapon={nextWeapon.id}
                    element={fighter.element}
                    glowColor={fighter.colors.glow}
                    size={120}
                  />
                </div>

                <button
                  className="cf-btn cf-btn-ghost"
                  style={{ padding: '10px 8px' }}
                  onClick={() => setWeaponBrowseIdx((i) => (i + 1) % WEAPON_LIST.length)}
                  aria-label="Next Weapon"
                >
                  <ChevronRight size={20} />
                </button>
              </div>

              {/* Quick Arsenal Strip (all 12 weapons one-click!) */}
              <div className="cf-armory-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {WEAPON_LIST.map((w, idx) => {
                  const eq = fighter.weapon === w.id;
                  const viewing = weaponBrowseIdx === idx;
                  return (
                    <button
                      key={w.id}
                      onClick={() => {
                        audioEngine.playSwing(w.damage >= 24);
                        setWeaponBrowseIdx(idx);
                        onChange({ ...fighter, weapon: w.id });
                      }}
                      style={{
                        padding: '5px 9px',
                        borderRadius: 3,
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        border: eq
                          ? '1.5px solid #ffd166'
                          : viewing
                          ? '1.5px solid #00f0ff'
                          : '1px solid rgba(255,255,255,0.18)',
                        background: eq ? 'rgba(255, 138, 0, 0.25)' : 'rgba(13, 19, 28, 0.78)',
                        color: eq ? '#ffd166' : '#cbd5e1',
                      }}
                    >
                      {w.name}
                    </button>
                  );
                })}
              </div>

              {/* Action Row */}
              <div className="cf-armory-action-row" style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <button
                  className="cf-sf-action-btn"
                  style={{ flex: 1, minWidth: 165 }}
                  onClick={() => {
                    audioEngine.playSwing(browsedWeapon.damage >= 24);
                    onChange({ ...fighter, weapon: browsedWeapon.id });
                  }}
                >
                  {fighter.weapon === browsedWeapon.id ? 'EQUIPPED' : `EQUIP ${browsedWeapon.name}`}
                </button>
                <button className="cf-sf-action-btn cf-sf-action-gold" style={{ flex: 1, minWidth: 165 }} onClick={onEnterArena}>
                  ENTER ARENA
                </button>
              </div>
            </>
          )}

          {slot === 'role' && (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <div className="cf-armory-item-power" style={{ fontSize: '1.75rem', fontWeight: 900 }}>
                  <span style={{ color: 'var(--cyan)' }}>◆</span> {browsedRole.baseHp}
                </div>
                <div>
                  <div className="cf-armory-item-title" style={{ fontSize: '1.25rem', fontWeight: 900 }}>{browsedRole.name}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gold)', fontWeight: 700 }}>
                    {browsedRole.archetype} • PASSIVE: {browsedRole.passiveName.toUpperCase()}
                  </div>
                </div>
              </div>

              <div className="cf-armory-carousel">
                <button
                  className="cf-btn cf-btn-ghost"
                  style={{ padding: '10px 8px' }}
                  onClick={() => setRoleBrowseIdx((i) => (i - 1 + ROLE_LIST.length) % ROLE_LIST.length)}
                >
                  <ChevronLeft size={20} />
                </button>

                <div
                  className={`cf-sf-card ${fighter.role === browsedRole.id ? 'cf-sf-card-equipped' : ''}`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    audioEngine.playUiClick();
                    onChange({ ...fighter, role: browsedRole.id });
                  }}
                >
                  <div className="cf-sf-card-media">
                    <FighterPreviewCanvas
                      build={{ ...fighter, role: browsedRole.id }}
                      anim="idle"
                      width={210}
                      height={170}
                    />
                  </div>
                  <div className="cf-sf-card-body">
                    <div className="cf-sf-card-desc" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#1e293b', marginTop: 4 }}>
                      {browsedRole.description}
                    </div>
                    <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#0f766e', marginTop: 4 }}>
                      Passive: {browsedRole.passiveDesc}
                    </div>
                  </div>
                  {fighter.role === browsedRole.id && (
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 0,
                        right: 0,
                        background: '#2e8b57',
                        color: '#fff',
                        padding: '4px 9px',
                        borderTopLeftRadius: 6,
                        fontSize: '0.68rem',
                        fontWeight: 900,
                      }}
                    >
                      EQUIPPED
                    </div>
                  )}
                </div>

                <div
                  className="cf-sf-card-peek"
                  onClick={() => setRoleBrowseIdx((i) => (i + 1) % ROLE_LIST.length)}
                >
                  <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#1e293b' }}>
                    NEXT: {nextRole.name}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: '#334155', marginTop: 8 }}>
                    {nextRole.passiveName}
                  </div>
                </div>

                <button
                  className="cf-btn cf-btn-ghost"
                  style={{ padding: '10px 8px' }}
                  onClick={() => setRoleBrowseIdx((i) => (i + 1) % ROLE_LIST.length)}
                >
                  <ChevronRight size={20} />
                </button>
              </div>

              <div className="cf-armory-chips" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {ROLE_LIST.map((r, idx) => {
                  const eq = fighter.role === r.id;
                  return (
                    <button
                      key={r.id}
                      onClick={() => {
                        audioEngine.playUiClick();
                        setRoleBrowseIdx(idx);
                        onChange({ ...fighter, role: r.id });
                      }}
                      style={{
                        padding: '5px 10px',
                        borderRadius: 3,
                        fontSize: '0.69rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        border: eq ? '1.5px solid #00f0ff' : '1px solid rgba(255,255,255,0.18)',
                        background: eq ? 'rgba(0, 240, 255, 0.2)' : 'rgba(13, 19, 28, 0.78)',
                        color: eq ? '#00f0ff' : '#cbd5e1',
                      }}
                    >
                      {r.name}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {slot === 'abilities' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: 900 }}>ASTRAL SPECIAL ABILITIES (PICK 3)</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Triggered in combat with <kbd>L</kbd> (Slot 1), <kbd>→/↑+L</kbd> (Slot 2), <kbd>↓+L</kbd> (Slot 3)
                </div>
              </div>
              <div className="cf-armory-abilities-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(215px, 1fr))', gap: 9 }}>
                {ABILITY_LIST.map((ab) => {
                  const idx = fighter.abilities.indexOf(ab.id);
                  const eq = idx >= 0;
                  return (
                    <button
                      key={ab.id}
                      onClick={() => toggleAbility(ab.id)}
                      className="cf-panel"
                      style={{
                        textAlign: 'left',
                        padding: 11,
                        cursor: 'pointer',
                        borderColor: eq ? 'var(--cyan)' : 'rgba(255,255,255,0.18)',
                        color: '#fff',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <strong style={{ fontSize: '0.8rem', color: eq ? 'var(--cyan)' : '#fff' }}>{ab.name}</strong>
                        {eq && <span className="cf-tag">Slot {idx + 1}</span>}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{ab.description}</div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--gold)', marginTop: 5 }}>
                        CD: {ab.cooldown}s {ab.baseDamage > 0 ? `• DMG ${ab.baseDamage}` : ''}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {slot === 'element' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <div style={{ fontSize: '1.15rem', fontWeight: 900 }}>ELEMENTAL INFUSION</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Shapes your weapon plasma glow, status effects, and Awaken aura
                </div>
              </div>
              <div className="cf-armory-elements-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10 }}>
                {ELEMENT_LIST.map((el) => {
                  const eq = fighter.element === el.id;
                  return (
                    <button
                      key={el.id}
                      onClick={() => {
                        audioEngine.playElement(el.id);
                        onChange({ ...fighter, element: el.id });
                      }}
                      className="cf-panel"
                      style={{
                        textAlign: 'left',
                        padding: 14,
                        cursor: 'pointer',
                        borderColor: eq ? el.color : 'rgba(255,255,255,0.18)',
                        boxShadow: eq ? `0 0 22px ${el.color}44` : 'none',
                        color: '#fff',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <strong style={{ color: el.color }}>{el.name}</strong>
                        {eq && <span className="cf-tag" style={{ borderColor: el.color, color: el.color }}>Active</span>}
                      </div>
                      <div style={{ fontSize: '0.74rem', marginBottom: 4 }}>Status: <strong>{el.statusName}</strong></div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{el.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {slot === 'stats' && (
            <div className="cf-armory-stats-list" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 900 }}>
                    STAT POINTS: <span style={{ color: 'var(--gold)' }}>{remainingPoints} / {MAX_STAT_POINTS} LEFT</span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    Combines with {activeRole.name} base chassis
                  </div>
                </div>
                <button
                  className="cf-sf-action-btn"
                  style={{ padding: '7px 12px' }}
                  onClick={() => onChange({ ...fighter, stats: { vitality: 0, agility: 0, power: 0 } })}
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>

              {(
                [
                  { key: 'vitality' as const, label: 'VITALITY', desc: '+16 Max HP & +0.9% Defense per point', color: '#06d6a0' },
                  { key: 'agility' as const, label: 'AGILITY', desc: '+15 Move Speed, +12 Jump & faster Dash', color: '#00f0ff' },
                  { key: 'power' as const, label: 'POWER', desc: '+4.5% Attack & Special Damage', color: '#ff6b00' },
                ]
              ).map((item) => {
                const val = fighter.stats[item.key];
                return (
                  <div key={item.key} className="cf-panel" style={{ padding: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <div>
                        <strong style={{ color: item.color }}>{item.label}</strong>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{item.desc}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button className="cf-btn cf-btn-ghost" style={{ padding: '4px 10px' }} onClick={() => adjustStat(item.key, -1)} disabled={val <= 0}>-</button>
                        <strong style={{ minWidth: 20, textAlign: 'center' }}>{val}</strong>
                        <button className="cf-btn" style={{ padding: '4px 10px' }} onClick={() => adjustStat(item.key, 1)} disabled={remainingPoints <= 0}>+</button>
                      </div>
                    </div>
                    <div style={{ height: 6, background: '#090d16', borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ width: `${(val / MAX_STAT_POINTS) * 100}%`, height: '100%', background: item.color }} />
                    </div>
                  </div>
                );
              })}

              <div className="cf-panel" style={{ padding: 12 }}>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>WARRIOR TITLE (SHOWN ON IDENTITY CARD)</label>
                <input
                  type="text"
                  maxLength={32}
                  value={fighter.title ?? ''}
                  onChange={(e) => onChange({ ...fighter, title: e.target.value.toUpperCase() })}
                  placeholder="THE UNBALANCED MENACE"
                  style={{
                    width: '100%',
                    marginTop: 5,
                    padding: '8px 10px',
                    borderRadius: 5,
                    border: '1px solid rgba(255,255,255,0.2)',
                    background: '#080c14',
                    color: 'var(--gold)',
                    fontWeight: 700,
                  }}
                />
              </div>
            </div>
          )}

          {slot === 'style' && (
            <div className="cf-style-section" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: '1.1rem', fontWeight: 900 }}>ARMOR DYE, AURA &amp; CLOAK</div>
              <div className="cf-style-dye-grid">
                {(
                  [
                    ['primary', 'Armor Base'],
                    ['secondary', 'Trim Accent'],
                    ['glow', 'Weapon Plasma'],
                    ['visor', 'Eye Glow'],
                  ] as const
                ).map(([field, label]) => (
                  <label
                    key={field}
                    className="cf-panel cf-style-swatch-row"
                    style={{ position: 'relative', overflow: 'hidden' }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {label}
                      </span>
                      <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                        {fighter.colors[field].toUpperCase()}
                      </span>
                    </div>
                    <span
                      style={{
                        width: 28,
                        height: 24,
                        borderRadius: 5,
                        background: fighter.colors[field],
                        border: '1.5px solid rgba(255,255,255,0.55)',
                        boxShadow: `0 0 10px ${fighter.colors[field]}66`,
                        flexShrink: 0,
                      }}
                    />
                    <input
                      type="color"
                      value={fighter.colors[field]}
                      onChange={(e) => onChange({ ...fighter, colors: { ...fighter.colors, [field]: e.target.value } })}
                      aria-label={label}
                      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', margin: 0 }}
                    />
                  </label>
                ))}
              </div>

              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: 6 }}>AURA PATTERN</div>
                <div className="cf-style-chip-grid">
                  {AURA_OPTIONS.map((a) => (
                    <button
                      key={a.id}
                      className={`cf-btn ${fighter.aura === a.id ? 'cf-btn-primary' : 'cf-btn-ghost'}`}
                      style={{ padding: '8px 10px', fontSize: '0.7rem', width: '100%' }}
                      onClick={() => onChange({ ...fighter, aura: a.id })}
                    >
                      <svg
                        width="11"
                        height="11"
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{ marginRight: 5, verticalAlign: -1.5 }}
                        aria-hidden="true"
                      >
                        <path d={a.svg} />
                      </svg>
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: 6 }}>CLOAK / SCARF / WINGS</div>
                <div className="cf-style-chip-grid">
                  {CAPE_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      className={`cf-btn ${fighter.cape === c.id ? 'cf-btn-gold' : 'cf-btn-ghost'}`}
                      style={{ padding: '8px 10px', fontSize: '0.7rem', width: '100%' }}
                      onClick={() => onChange({ ...fighter, cape: c.id })}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Equipped Passive + 3 Abilities Hex/Circle Strip (matching SF3's ABILITIES strip!) */}
          <div
            className="cf-armory-loadout-strip"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              flexWrap: 'wrap',
              paddingTop: 10,
              borderTop: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            <span style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
              LOADOUT:
            </span>
            <span className="cf-tag cf-tag-gold" title={activeRole.passiveDesc}>
              {activeRole.passiveName}
            </span>
            {fighter.abilities.map((abId, idx) => (
              <span key={`${abId}_${idx}`} className="cf-tag" title={ABILITIES[abId].description}>
                {idx === 0 ? 'L' : idx === 1 ? '→+L' : '↓+L'}: {ABILITIES[abId].shortName}
              </span>
            ))}
          </div>
        </div>
      </div>

      {showCard && (
        <FighterIdentityCardModal fighter={fighter} onClose={() => setShowCard(false)} />
      )}
    </div>
  );
};
