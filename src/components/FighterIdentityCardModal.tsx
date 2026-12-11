import React, { useState } from 'react';
import { Check, Copy, Download, Share2, X } from 'lucide-react';
import { ABILITIES } from '../data/abilities';
import { ELEMENTS } from '../data/elements';
import { computeFighterStats } from '../data/presets';
import { ROLES } from '../data/roles';
import { WEAPONS } from '../data/weapons';
import { renderFighter } from '../game/FighterRenderer';
import { FighterBuild } from '../types/game';
import { buildChallengeUrl } from '../utils/buildEncoder';
import { generateTitleForBuild } from '../utils/randomizer';
import { FighterPreviewCanvas } from './FighterPreviewCanvas';

interface Props {
  fighter: FighterBuild;
  onClose: () => void;
}

export const FighterIdentityCardModal: React.FC<Props> = ({ fighter, onClose }) => {
  const [copied, setCopied] = useState(false);

  const role = ROLES[fighter.role];
  const weapon = WEAPONS[fighter.weapon];
  const elem = ELEMENTS[fighter.element];
  const stats = computeFighterStats(fighter);
  const title = generateTitleForBuild(fighter);

  const exportCardPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Obsidian + elemental gradient background
    const bg = ctx.createLinearGradient(0, 0, 900, 1200);
    bg.addColorStop(0, '#05070e');
    bg.addColorStop(0.55, '#0d1328');
    bg.addColorStop(1, '#180a22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 900, 1200);

    // Mandala watermark
    ctx.save();
    ctx.translate(450, 440);
    ctx.strokeStyle = `${elem.color}33`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 260, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 195, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Outer frame
    ctx.strokeStyle = elem.color;
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 852, 1152);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, 828, 1128);

    // Header
    ctx.fillStyle = '#00f0ff';
    ctx.font = '800 22px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CLASHFORGE: ASTRA & CYBER // WARRIOR CARD', 450, 82);

    ctx.fillStyle = '#ffd166';
    ctx.font = '800 26px "Segoe UI", sans-serif';
    ctx.fillText(title, 450, 126);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 50px "Segoe UI", sans-serif';
    ctx.fillText(fighter.name, 450, 184);

    // Live procedural fighter portrait
    renderFighter(ctx, {
      build: fighter,
      x: 450,
      y: 625,
      facing: 1,
      anim: 'victory',
      animTime: 0.4,
      awakening: true,
      scale: 2.1,
    });

    // Info Box
    ctx.fillStyle = 'rgba(10, 14, 26, 0.9)';
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.4)';
    ctx.lineWidth = 2;
    ctx.fillRect(60, 680, 780, 430);
    ctx.strokeRect(60, 680, 780, 430);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px "Segoe UI", sans-serif';
    ctx.fillText('ROLE', 95, 730);
    ctx.fillText('WEAPON', 470, 730);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px "Segoe UI", sans-serif';
    ctx.fillText(role.name, 95, 764);
    ctx.fillText(weapon.name, 470, 764);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px "Segoe UI", sans-serif';
    ctx.fillText('ELEMENTAL INFUSION', 95, 822);
    ctx.fillStyle = elem.color;
    ctx.font = '800 26px "Segoe UI", sans-serif';
    ctx.fillText(elem.name, 95, 856);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px "Segoe UI", sans-serif';
    ctx.fillText('SPECIAL ABILITIES', 95, 912);
    ctx.fillStyle = '#00f0ff';
    ctx.font = '700 22px "Segoe UI", sans-serif';
    fighter.abilities.forEach((abId, idx) => {
      ctx.fillText(`• ${ABILITIES[abId].name}`, 95, 948 + idx * 32);
    });

    // Stats strip
    ctx.fillStyle = '#ffd166';
    ctx.font = '800 22px "Segoe UI", sans-serif';
    ctx.fillText(
      `HP: ${stats.maxHp}   |   SPEED: ${stats.moveSpeed}   |   POWER: ${Math.round(stats.damageMultiplier * 100)}%   |   VIT ${fighter.stats.vitality} / AGI ${fighter.stats.agility} / POW ${fighter.stats.power}`,
      95,
      1078
    );

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 18px "Segoe UI", sans-serif';
    ctx.fillText('FORGE YOUR WARRIOR. BREAK THE ARENA. BECOME LEGEND.', 450, 1142);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fighter.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-clashforge-card.png`;
    a.click();
  };

  const handleCopyChallenge = async () => {
    const link = buildChallengeUrl(fighter);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy your Challenge Link:', link);
    }
  };

  const handleNativeShare = async () => {
    const link = buildChallengeUrl(fighter);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Challenge ${fighter.name} in CLASHFORGE!`,
          text: `Think you can defeat ${fighter.name} (${role.name} + ${weapon.name} + ${elem.name})?`,
          url: link,
        });
      } catch {
        // user cancelled share
      }
    } else {
      handleCopyChallenge();
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(3, 4, 9, 0.85)',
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
          maxWidth: 480,
          padding: 22,
          borderColor: elem.color,
          boxShadow: `0 0 36px ${elem.color}33`,
          position: 'relative',
          maxHeight: '94dvh',
          overflowY: 'auto',
        }}
      >
        <button
          onClick={onClose}
          className="cf-btn cf-btn-ghost"
          style={{ position: 'absolute', top: 14, right: 14, padding: '6px 10px' }}
          aria-label="Close card"
        >
          <X size={16} />
        </button>

        <div style={{ textAlign: 'center', marginBottom: 10 }}>
          <span className="cf-tag cf-tag-gold">{title}</span>
          <h2 style={{ margin: '8px 0 2px', fontSize: '1.5rem', letterSpacing: '0.05em' }}>
            {fighter.name}
          </h2>
          <div style={{ fontSize: '0.82rem', color: elem.color, fontWeight: 700 }}>
            {role.name} • {weapon.name} • {elem.name}
          </div>
        </div>

        <div
          style={{
            background: 'radial-gradient(circle, rgba(255,255,255,0.04), rgba(0,0,0,0.45))',
            borderRadius: 10,
            border: `1px solid ${elem.color}44`,
            padding: 8,
            marginBottom: 14,
          }}
        >
          <FighterPreviewCanvas build={fighter} anim="victory" awakening width={280} height={240} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
          <div className="cf-panel" style={{ padding: 8, textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>HEALTH</div>
            <div style={{ fontWeight: 800, color: '#06d6a0' }}>{stats.maxHp}</div>
          </div>
          <div className="cf-panel" style={{ padding: 8, textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SPEED</div>
            <div style={{ fontWeight: 800, color: '#00f0ff' }}>{stats.moveSpeed}</div>
          </div>
          <div className="cf-panel" style={{ padding: 8, textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>POWER</div>
            <div style={{ fontWeight: 800, color: '#ffd166' }}>
              {Math.round(stats.damageMultiplier * 100)}%
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginBottom: 6 }}>
            EQUIPPED ABILITIES
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {fighter.abilities.map((abId) => (
              <span key={abId} className="cf-tag">
                {ABILITIES[abId].name}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="cf-btn cf-btn-gold" style={{ flex: 1 }} onClick={exportCardPng}>
            <Download size={16} /> Save Card PNG
          </button>
          <button className="cf-btn cf-btn-primary" style={{ flex: 1 }} onClick={handleCopyChallenge}>
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Link Copied' : 'Challenge Link'}
          </button>
          <button className="cf-btn cf-btn-ghost" onClick={handleNativeShare} aria-label="Share">
            <Share2 size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
