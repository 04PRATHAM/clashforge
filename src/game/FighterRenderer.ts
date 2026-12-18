import { ELEMENTS } from '../data/elements';
import { ROLES } from '../data/roles';
import { AURA_COLOR, drawAura2D } from '../game3d/AuraEffects';
import { blendToReference, REFERENCE_ARMOR } from '../game3d/ReferenceArmor';
import { AttackVariant, FighterAnimState, FighterBuild, WeaponId } from '../types/game';

export interface FighterRenderContext {
  build: FighterBuild;
  x: number;
  y: number;
  facing: 1 | -1;
  anim: FighterAnimState;
  animTime: number;
  attackProgress?: number;
  attackVariant?: AttackVariant;
  awakening?: boolean;
  hitFlash?: number;
  blocking?: boolean;
  counterStance?: boolean;
  alpha?: number;
  scale?: number;
  statusSlow?: boolean;
  statusBurn?: boolean;
  reflection?: boolean;
}

interface Vec2 {
  x: number;
  y: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return [0, 240, 255];
  }
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) {
    return [0, 240, 255];
  }
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function solveLimb(root: Vec2, len1: number, len2: number, a1: number, a2: number): { joint: Vec2; end: Vec2 } {
  const joint = {
    x: root.x + Math.sin(a1) * len1,
    y: root.y + Math.cos(a1) * len1,
  };
  const end = {
    x: joint.x + Math.sin(a1 + a2) * len2,
    y: joint.y + Math.cos(a1 + a2) * len2,
  };
  return { joint, end };
}

// Organic curved muscle/garment limb (baggy pleated hakama thigh OR sculpted armor + wrapped calf/forearm)
function drawSculptedLimb(
  ctx: CanvasRenderingContext2D,
  p1: Vec2,
  p2: Vec2,
  r1: number,
  r2: number,
  darkColor: string,
  midColor: string,
  rimColor: string,
  style: 'baggy_thigh' | 'wrapped_shin' | 'arm_sleeve' | 'forearm_wrap'
): void {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  const grad = ctx.createLinearGradient(
    p1.x - nx * r1 * 1.3,
    p1.y - ny * r1 * 1.3,
    p1.x + nx * r1 * 1.3,
    p1.y + ny * r1 * 1.3
  );
  grad.addColorStop(0, '#020306');
  grad.addColorStop(0.45, darkColor);
  grad.addColorStop(0.84, midColor);
  grad.addColorStop(1, rimColor);

  ctx.save();
  ctx.fillStyle = grad;

  const bulgeBack = style === 'baggy_thigh' ? 1.55 : style === 'wrapped_shin' ? 1.18 : 1.12;
  const bulgeFront = style === 'baggy_thigh' ? 1.35 : style === 'wrapped_shin' ? 1.05 : 1.08;

  ctx.beginPath();
  ctx.moveTo(p1.x - nx * r1, p1.y - ny * r1);
  ctx.bezierCurveTo(
    p1.x + dx * 0.35 - nx * r1 * bulgeBack,
    p1.y + dy * 0.35 - ny * r1 * bulgeBack,
    p1.x + dx * 0.72 - nx * r2 * (style === 'baggy_thigh' ? 1.45 : 1.05),
    p1.y + dy * 0.72 - ny * r2 * (style === 'baggy_thigh' ? 1.45 : 1.05),
    p2.x - nx * r2,
    p2.y - ny * r2
  );
  ctx.arc(p2.x, p2.y, r2, Math.atan2(-ny, -nx), Math.atan2(ny, nx));
  ctx.bezierCurveTo(
    p1.x + dx * 0.72 + nx * r2 * (style === 'baggy_thigh' ? 1.2 : 1.02),
    p1.y + dy * 0.72 + ny * r2 * (style === 'baggy_thigh' ? 1.2 : 1.02),
    p1.x + dx * 0.35 + nx * r1 * bulgeFront,
    p1.y + dy * 0.35 + ny * r1 * bulgeFront,
    p1.x + nx * r1,
    p1.y + ny * r1
  );
  ctx.arc(p1.x, p1.y, r1, Math.atan2(ny, nx), Math.atan2(-ny, -nx));
  ctx.closePath();
  ctx.fill();

  // Fabric pleats or martial wrap bands
  if (style === 'baggy_thigh') {
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.quadraticCurveTo(p1.x + dx * 0.5 - nx * r1 * 0.5, p1.y + dy * 0.5 - ny * r1 * 0.5, p2.x - nx * r2 * 0.4, p2.y - ny * r2 * 0.4);
    ctx.stroke();
  } else if (style === 'wrapped_shin' || style === 'forearm_wrap') {
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i <= 4; i++) {
      const t = i / 5;
      const cx = p1.x + dx * t;
      const cy = p1.y + dy * t;
      const r = r1 + (r2 - r1) * t;
      ctx.beginPath();
      ctx.moveTo(cx - nx * r * 0.92, cy - ny * r * 0.92 - 1.4);
      ctx.lineTo(cx + nx * r * 0.92, cy + ny * r * 0.92 + 1.4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// Sculpted martial boot/tabi foot with arched sole & heel
function drawSculptedFoot(
  ctx: CanvasRenderingContext2D,
  ankle: Vec2,
  angle: number,
  scaleW: number,
  darkColor: string,
  rimColor: string
): void {
  ctx.save();
  ctx.translate(ankle.x, ankle.y);
  ctx.rotate(angle);
  ctx.fillStyle = darkColor;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-6 * scaleW, -2);
  ctx.quadraticCurveTo(1 * scaleW, -4, 7 * scaleW, 1);
  ctx.quadraticCurveTo(14 * scaleW, 4, 18 * scaleW, 7.5);
  ctx.quadraticCurveTo(14 * scaleW, 10, 6 * scaleW, 9);
  ctx.quadraticCurveTo(0, 8.5, -7 * scaleW, 9.5);
  ctx.quadraticCurveTo(-9 * scaleW, 4, -6 * scaleW, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Articulated martial hand (open palm with thumb & fingers for unarmed/off-hand!)
function drawOpenMartialHand(
  ctx: CanvasRenderingContext2D,
  wrist: Vec2,
  angle: number,
  darkColor: string,
  rimColor: string
): void {
  ctx.save();
  ctx.translate(wrist.x, wrist.y);
  ctx.rotate(angle);
  ctx.fillStyle = darkColor;
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(-2, -3);
  ctx.lineTo(3, -8); // raised thumb
  ctx.lineTo(5, -6);
  ctx.lineTo(4, -3);
  ctx.lineTo(11, -3); // extended fingers
  ctx.lineTo(12, -1);
  ctx.lineTo(10, 1);
  ctx.lineTo(11, 2.5);
  ctx.lineTo(3, 3.5);
  ctx.lineTo(-2, 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// Accurate, intricately shaped silhouettes for all 12 weapons (zero plain boxes!)
export function drawDetailedWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: WeaponId,
  elemColor: string,
  glowColor: string,
  awakening: boolean,
  attackProgress: number
): void {
  const aura = awakening ? elemColor : glowColor;

  const glowEdge = (drawPath: () => void, coreW: number) => {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = aura;
    ctx.shadowBlur = awakening ? 26 : 18;
    ctx.strokeStyle = rgba(aura, 0.52);
    ctx.lineWidth = coreW * 2.9;
    ctx.beginPath();
    drawPath();
    ctx.stroke();

    ctx.strokeStyle = aura;
    ctx.lineWidth = coreW * 1.55;
    ctx.beginPath();
    drawPath();
    ctx.stroke();

    ctx.shadowBlur = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = coreW;
    ctx.beginPath();
    drawPath();
    ctx.stroke();
    ctx.restore();
  };

  ctx.save();
  switch (weapon) {
    case 'colossal_greatsword': {
      // Wrapped two-handed grip + octagonal pommel
      ctx.fillStyle = '#090b12';
      ctx.beginPath();
      ctx.roundRect(-3, -15, 6, 28, 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(-6, 13);
      ctx.lineTo(0, 8);
      ctx.lineTo(6, 13);
      ctx.closePath();
      ctx.fill();

      // Swept-wing medieval/cyber crossguard
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(-21, -21);
      ctx.quadraticCurveTo(-8, -14, 0, -16);
      ctx.quadraticCurveTo(8, -14, 21, -21);
      ctx.lineTo(14, -12);
      ctx.lineTo(0, -11);
      ctx.lineTo(-14, -12);
      ctx.closePath();
      ctx.fill();

      // Multi-beveled broad blade with notched ricasso & fuller groove
      const bGrad = ctx.createLinearGradient(-11, 0, 11, 0);
      bGrad.addColorStop(0, '#0f172a');
      bGrad.addColorStop(0.5, rgba(aura, 0.55));
      bGrad.addColorStop(1, '#ffffff');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(-6, -15);
      ctx.lineTo(-9, -28);
      ctx.lineTo(-11, -34);
      ctx.lineTo(-9.5, -96);
      ctx.lineTo(0, -122);
      ctx.lineTo(9.5, -96);
      ctx.lineTo(11, -34);
      ctx.lineTo(9, -28);
      ctx.lineTo(6, -15);
      ctx.closePath();
      ctx.fill();

      glowEdge(() => {
        ctx.moveTo(-9.5, -96);
        ctx.lineTo(0, -122);
        ctx.lineTo(9.5, -96);
        ctx.moveTo(0, -24);
        ctx.lineTo(0, -104);
      }, 2.8);
      break;
    }

    case 'twin_daggers': {
      // Curved shinobi wakizashi / katana-tanto silhouette (matches dual curved swords in ref image!)
      ctx.fillStyle = '#090b12';
      ctx.beginPath();
      ctx.roundRect(-2.5, -4, 5, 16, 2);
      ctx.fill();
      // Oval tsuba guard
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(0, -5, 7, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Curved luminous blade
      ctx.fillStyle = rgba(aura, 0.38);
      ctx.beginPath();
      ctx.moveTo(-2.5, -6);
      ctx.quadraticCurveTo(8, -32, 3, -68);
      ctx.lineTo(-3.5, -56);
      ctx.quadraticCurveTo(1, -30, -3.5, -6);
      ctx.closePath();
      ctx.fill();

      glowEdge(() => {
        ctx.moveTo(0, -6);
        ctx.quadraticCurveTo(8, -34, 3, -68);
      }, 2.8);
      break;
    }

    case 'grappling_chain': {
      // Contoured forearm grapple gauntlet + interlocking chain links + 3-prong barbed hook
      ctx.fillStyle = '#0c1220';
      ctx.beginPath();
      ctx.moveTo(-6, 8);
      ctx.lineTo(-8, -8);
      ctx.lineTo(0, -14);
      ctx.lineTo(8, -8);
      ctx.lineTo(6, 8);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(0, -18 - i * 8, 3.2, 5.2, i % 2 === 0 ? 0.25 : -0.25, 0, Math.PI * 2);
        ctx.stroke();
      }

      glowEdge(() => {
        ctx.moveTo(0, -48);
        ctx.lineTo(0, -72);
        ctx.moveTo(-14, -48);
        ctx.quadraticCurveTo(-8, -58, 0, -72);
        ctx.quadraticCurveTo(8, -58, 14, -48);
      }, 2.4);
      break;
    }

    case 'cyber_railgun': {
      // Contoured sci-fi rail rifle silhouette: stock, grip, vented receiver, twin accelerator rails, scope!
      ctx.rotate(-Math.PI * 0.45);
      ctx.fillStyle = '#090e1a';
      ctx.beginPath();
      ctx.moveTo(-22, 6); // angled stock butt
      ctx.lineTo(-18, -7);
      ctx.lineTo(8, -9);
      ctx.lineTo(14, -14); // upper shroud
      ctx.lineTo(54, -12);
      ctx.lineTo(60, -7); // angled muzzle top
      ctx.lineTo(36, -5);
      ctx.lineTo(36, 1);
      ctx.lineTo(58, 2); // lower rail tip
      ctx.lineTo(52, 7);
      ctx.lineTo(12, 8);
      ctx.lineTo(6, 14); // angled pistol grip
      ctx.lineTo(-1, 14);
      ctx.lineTo(1, 6);
      ctx.closePath();
      ctx.fill();

      // Optic scope
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(6, -13);
      ctx.lineTo(10, -19);
      ctx.lineTo(28, -19);
      ctx.lineTo(31, -13);
      ctx.closePath();
      ctx.fill();

      glowEdge(() => {
        ctx.moveTo(16, -2);
        ctx.lineTo(62, -2);
        ctx.moveTo(38, -8);
        ctx.lineTo(56, -8);
      }, 2.5);
      break;
    }

    case 'tower_shield': {
      // Faceted hexagonal kite pavise shield with beveled ridges & central boss
      ctx.fillStyle = '#090e1a';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(18, -36);
      ctx.lineTo(20, 8);
      ctx.lineTo(0, 34);
      ctx.lineTo(-20, 8);
      ctx.lineTo(-18, -36);
      ctx.closePath();
      ctx.fill();

      // Inner metallic ridge
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      glowEdge(() => {
        ctx.moveTo(0, -48);
        ctx.lineTo(18, -36);
        ctx.lineTo(20, 8);
        ctx.lineTo(0, 34);
        ctx.lineTo(-20, 8);
        ctx.lineTo(-18, -36);
        ctx.closePath();
        ctx.moveTo(0, -24);
        ctx.lineTo(9, -6);
        ctx.lineTo(0, 12);
        ctx.lineTo(-9, -6);
        ctx.closePath();
      }, 2.4);
      break;
    }

    case 'rocket_hammer': {
      // Reinforced haft + chamfered octagonal hammer anvil + rear armor-piercing beak + thruster plume!
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(-3.5, -74, 7, 88, 2);
      ctx.fill();

      // Beveled warhammer head
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.moveTo(-24, -88);
      ctx.lineTo(-16, -98);
      ctx.lineTo(16, -98);
      ctx.lineTo(25, -90);
      ctx.lineTo(25, -70);
      ctx.lineTo(16, -62);
      ctx.lineTo(-16, -62);
      ctx.lineTo(-24, -72);
      ctx.closePath();
      ctx.fill();

      // Twin rear rocket exhaust nozzles
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(-24, -89);
      ctx.lineTo(-31, -92);
      ctx.lineTo(-31, -83);
      ctx.lineTo(-24, -84);
      ctx.moveTo(-24, -77);
      ctx.lineTo(-31, -78);
      ctx.lineTo(-31, -69);
      ctx.lineTo(-24, -72);
      ctx.fill();

      const flame = 12 + Math.sin(attackProgress * Math.PI) * 18;
      glowEdge(() => {
        ctx.moveTo(25, -90);
        ctx.lineTo(25, -70);
        ctx.moveTo(-31, -87);
        ctx.lineTo(-31 - flame, -87);
        ctx.moveTo(-31, -73);
        ctx.lineTo(-31 - flame, -73);
      }, 2.8);
      break;
    }

    case 'sudarshana_chakram': {
      const spin = Date.now() * 0.015;
      ctx.translate(0, -24);
      ctx.rotate(spin);
      // Golden-orange plasma chakram body
      ctx.fillStyle = '#1a0f05';
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();

      glowEdge(() => {
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.moveTo(6, 0);
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.moveTo(Math.cos(a) * 17, Math.sin(a) * 17);
          ctx.quadraticCurveTo(
            Math.cos(a + 0.16) * 28,
            Math.sin(a + 0.16) * 28,
            Math.cos(a + 0.34) * 18,
            Math.sin(a + 0.34) * 18
          );
        }
      }, 2.4);
      break;
    }

    case 'colossal_gada': {
      // Sculpted traditional Indian Gada: tapered shaft, lotus collar, fluted spherical mace head & kalasha spire!
      ctx.fillStyle = '#1c1208';
      ctx.beginPath();
      ctx.moveTo(-2.5, 12);
      ctx.lineTo(-4.2, -62);
      ctx.lineTo(4.2, -62);
      ctx.lineTo(2.5, 12);
      ctx.closePath();
      ctx.fill();

      // Ornamental collar rings
      ctx.fillStyle = '#3b2810';
      ctx.beginPath();
      ctx.ellipse(0, -61, 9, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(0, 12, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fluted mace head + top kalasha finial spike
      ctx.fillStyle = '#140f08';
      ctx.beginPath();
      ctx.arc(0, -83, 21, 0, Math.PI * 2);
      ctx.fill();

      glowEdge(() => {
        ctx.arc(0, -83, 21, 0, Math.PI * 2);
        ctx.moveTo(0, -104);
        ctx.lineTo(0, -118); // Kalasha spire
        for (let i = -1; i <= 1; i++) {
          ctx.moveTo(i * 9, -102);
          ctx.quadraticCurveTo(i * 15, -83, i * 9, -64);
        }
      }, 2.4);
      break;
    }

    case 'vajra_trishul': {
      // Long shaft + ornamental lotus base + curved sweeping trident outer prongs + central leaf spear!
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.roundRect(-2.6, -70, 5.2, 94, 2);
      ctx.fill();

      // Central leaf spear silhouette
      ctx.fillStyle = rgba(aura, 0.45);
      ctx.beginPath();
      ctx.moveTo(0, -122);
      ctx.quadraticCurveTo(-7, -98, -3, -72);
      ctx.lineTo(3, -72);
      ctx.quadraticCurveTo(7, -98, 0, -122);
      ctx.closePath();
      ctx.fill();

      glowEdge(() => {
        ctx.moveTo(0, -122);
        ctx.lineTo(0, 24);
        // Sweeping outer Trishul prongs
        ctx.moveTo(-17, -98);
        ctx.bezierCurveTo(-20, -78, -11, -67, 0, -70);
        ctx.bezierCurveTo(11, -67, 20, -78, 17, -98);
      }, 2.7);
      break;
    }

    case 'urumi_whip': {
      // Katar-style knuckle guard + triple undulating flexible spring-steel ribbon blades
      ctx.fillStyle = '#0b101b';
      ctx.beginPath();
      ctx.moveTo(-7, 4);
      ctx.lineTo(-9, -12);
      ctx.lineTo(9, -12);
      ctx.lineTo(7, 4);
      ctx.closePath();
      ctx.fill();

      const w1 = Math.sin(attackProgress * Math.PI * 4) * 20;
      const w2 = Math.cos(attackProgress * Math.PI * 4) * 16;
      glowEdge(() => {
        ctx.moveTo(0, -12);
        ctx.bezierCurveTo(22 + w1, -42, -24 - w1, -76, 16 + w1, -112);
        ctx.moveTo(2, -12);
        ctx.bezierCurveTo(-18 + w2, -38, 20 - w2, -68, -10 + w2, -98);
      }, 2.3);
      break;
    }

    case 'bagh_nakh': {
      // Contoured palm knuckle bar + twin finger loops + 4 curved predatory tiger-claw blades!
      ctx.fillStyle = '#0b101b';
      ctx.beginPath();
      ctx.ellipse(0, -6, 11, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      glowEdge(() => {
        for (let i = 0; i < 4; i++) {
          const ox = -7.5 + i * 5;
          ctx.moveTo(ox, -9);
          ctx.quadraticCurveTo(ox + 9, -25, ox + 2, -43);
        }
      }, 2.1);
      break;
    }

    case 'gandiva_bow': {
      // Sculpted double-curved recurve bow limbs with ornate tips & nocked celestial arrow
      ctx.fillStyle = '#0b101b';
      glowEdge(() => {
        ctx.moveTo(-2, -64);
        ctx.bezierCurveTo(-18, -50, 2, -32, 0, -20);
        ctx.bezierCurveTo(2, -8, -18, 10, -2, 24);
        // Nocked arrow
        ctx.moveTo(-14, -20);
        ctx.lineTo(44, -20);
        ctx.moveTo(34, -25);
        ctx.lineTo(44, -20);
        ctx.lineTo(34, -15);
      }, 2.5);

      // Bowstring
      ctx.strokeStyle = rgba('#ffffff', 0.8);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2, -64);
      ctx.lineTo(-14, -20);
      ctx.lineTo(-2, 24);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export function renderFighter(ctx: CanvasRenderingContext2D, rc: FighterRenderContext): void {
  const {
    build,
    x,
    y,
    facing,
    anim,
    animTime,
    attackProgress = 0,
    attackVariant = 'neutral_1',
    awakening = false,
    hitFlash = 0,
    blocking = false,
    counterStance = false,
    alpha = 1,
    scale = 1,
    statusSlow = false,
    statusBurn = false,
    reflection = false,
  } = rc;

  const role = ROLES[build.role];
  const elem = ELEMENTS[build.element];
  const s = role.silhouette;

  const bodyH = role.height * 1.56;
  const thighLen = bodyH * 0.24;
  const shinLen = bodyH * 0.24;
  const torsoH = bodyH * 0.31;
  const upperArmLen = bodyH * 0.17;
  const foreArmLen = bodyH * 0.16;

  const shoulderW = 38 * s.shoulderWidth;
  const waistW = 19 * s.torsoWidth;
  const headR = 13.5 * s.headScale;

  let hipDrop = 13;
  let spineLean = 0.12;
  let headTilt = -0.04;

  let fThigh = 0.58;
  let fKnee = -0.8;
  let bThigh = -0.52;
  let bKnee = -0.24;

  let fShoulder = 0.65;
  let fElbow = 1.05;
  let bShoulder = -0.4;
  let bElbow = 1.15;
  let weaponAngle = -0.45;

  const wpn = build.weapon;
  const isHeavyMace = wpn === 'colossal_gada' || wpn === 'rocket_hammer';
  const isDualWpn = wpn === 'twin_daggers' || wpn === 'bagh_nakh';

  if (anim === 'idle') {
    const breath = Math.sin(animTime * 3.4);
    hipDrop = 13 + breath * 1.8;
    if (wpn === 'cyber_railgun' || wpn === 'gandiva_bow') {
      fShoulder = 1.42 + breath * 0.03;
      fElbow = wpn === 'gandiva_bow' ? 0.35 : 0.25;
      bShoulder = 1.1;
      bElbow = 1.15;
      weaponAngle = 0.05;
    } else if (wpn === 'tower_shield') {
      fShoulder = 1.32 + breath * 0.04;
      fElbow = 1.42;
      bShoulder = -0.35;
      weaponAngle = -0.15;
    } else if (isHeavyMace) {
      fShoulder = 2.15 + breath * 0.04;
      fElbow = 1.65;
      bShoulder = -0.35;
      weaponAngle = -1.25;
    } else if (isDualWpn || build.role === 'kalari_assassin') {
      hipDrop = 24 + breath * 1.8;
      spineLean = 0.28;
      fThigh = 0.85;
      fKnee = -1.1;
      fShoulder = 0.88 + breath * 0.06;
      fElbow = 1.15;
      bShoulder = 1.05 - breath * 0.06;
      bElbow = 1.05;
      weaponAngle = -0.35;
    } else {
      fShoulder = 0.9 + breath * 0.05;
      fElbow = 0.68 + breath * 0.05;
      bShoulder = -0.44 - breath * 0.05;
      bElbow = 1.28;
      weaponAngle = -0.58 + breath * 0.05;
    }
  } else if (anim === 'walk' || anim === 'run') {
    const freq = anim === 'run' ? 12.5 : 8.2;
    const stride = anim === 'run' ? 0.76 : 0.5;
    const p = animTime * freq;
    hipDrop = 12 + Math.abs(Math.sin(p)) * 4;
    spineLean = anim === 'run' ? 0.3 : 0.16;
    fThigh = Math.sin(p) * stride + 0.16;
    fKnee = -0.38 - Math.max(0, -Math.cos(p)) * 0.68;
    bThigh = -Math.sin(p) * stride + 0.1;
    bKnee = -0.38 - Math.max(0, Math.cos(p)) * 0.68;
    fShoulder = -Math.sin(p) * 0.45 + 0.4;
    fElbow = 1.1;
    bShoulder = Math.sin(p) * 0.45 - 0.15;
    bElbow = 1.15;
    weaponAngle = -0.65;
  } else if (anim === 'crouch') {
    hipDrop = 30;
    spineLean = 0.36;
    fThigh = 1.02;
    fKnee = -1.42;
    bThigh = -0.2;
    bKnee = -1.1;
    fShoulder = 0.45;
    fElbow = 1.2;
  } else if (anim === 'jump') {
    hipDrop = 12;
    spineLean = 0.14;
    fThigh = 0.9;
    fKnee = -1.2;
    bThigh = -0.28;
    bKnee = -0.8;
    fShoulder = 1.15;
    fElbow = 0.8;
    bShoulder = -0.7;
  } else if (anim === 'fall') {
    hipDrop = 6;
    spineLean = -0.06;
    fThigh = 0.38;
    fKnee = -0.48;
    bThigh = -0.48;
    bKnee = -0.38;
    fShoulder = 1.5;
    fElbow = 0.5;
  } else if (anim === 'dash') {
    hipDrop = 18;
    spineLean = 0.52;
    fThigh = 0.92;
    fKnee = -0.98;
    bThigh = -0.82;
    bKnee = -0.2;
    fShoulder = -0.6;
    fElbow = 0.65;
    bShoulder = -0.9;
    weaponAngle = -1.0;
  } else if (anim === 'kick') {
    const p = attackProgress;
    const ext = p < 0.3 ? p / 0.3 : p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25;
    spineLean = attackVariant === 'kick_high' ? -0.38 * ext : -0.2 * ext;
    hipDrop = attackVariant === 'kick_low' ? 28 : 8;
    bThigh = -0.2;
    bKnee = -0.22;
    if (attackVariant === 'kick_low') {
      fThigh = 1.42 * ext;
      fKnee = -0.14;
    } else if (attackVariant === 'kick_high') {
      fThigh = 2.1 * ext;
      fKnee = -0.15 * ext;
    } else if (attackVariant === 'kick_push') {
      fThigh = 1.62 * ext;
      fKnee = -1.1 * (1 - ext);
    } else {
      fThigh = 1.72 * ext;
      fKnee = -0.18;
    }
    fShoulder = 0.5;
    fElbow = 1.4;
    bShoulder = -0.6;
  } else if (anim === 'attack') {
    const p = attackProgress;
    const swing = p < 0.3 ? -p / 0.3 : (p - 0.3) / 0.7;
    bShoulder = -0.5;
    bElbow = 1.15;

    if (wpn === 'cyber_railgun' || wpn === 'gandiva_bow') {
      const recoil = p >= 0.35 && p <= 0.7 ? Math.sin(((p - 0.35) / 0.35) * Math.PI) * 0.32 : 0;
      spineLean = -recoil * 0.5;
      fShoulder = 1.48 + recoil;
      fElbow = 0.24;
      bShoulder = 1.22;
      bElbow = wpn === 'gandiva_bow' ? 1.55 : 0.75;
      weaponAngle = 0.04;
    } else if (isDualWpn) {
      hipDrop = 22;
      spineLean = 0.36;
      const flurry = p * Math.PI * 5;
      fShoulder = 1.25 + Math.sin(flurry) * 0.95;
      fElbow = 0.32;
      bShoulder = 1.25 - Math.sin(flurry) * 0.95;
      bElbow = 0.32;
      weaponAngle = 0.3;
    } else if (wpn === 'vajra_trishul' || wpn === 'grappling_chain') {
      hipDrop = 20;
      spineLean = 0.44;
      fThigh = 0.92;
      fKnee = -0.95;
      fShoulder = p < 0.28 ? -0.35 : 1.55;
      fElbow = p < 0.28 ? 1.55 : 0.08;
      weaponAngle = 0.14;
    } else if (wpn === 'tower_shield') {
      hipDrop = 16;
      spineLean = 0.44;
      fShoulder = 1.55;
      fElbow = 0.95;
      weaponAngle = 0.05;
    } else if (attackVariant === 'low_sweep') {
      hipDrop = 26;
      spineLean = 0.45;
      fThigh = 0.92;
      fKnee = -1.3;
      fShoulder = p < 0.3 ? -0.5 : 0.85 * swing;
      fElbow = 0.35;
      weaponAngle = 0.65;
    } else if (attackVariant === 'up_antier') {
      spineLean = -0.15;
      fShoulder = p < 0.3 ? -0.3 : 2.6 * swing;
      fElbow = 0.3;
      weaponAngle = -0.2;
    } else if (attackVariant === 'forward_lunge') {
      hipDrop = 18;
      spineLean = 0.42;
      fThigh = 0.9;
      fKnee = -0.95;
      bThigh = -0.76;
      bKnee = -0.14;
      fShoulder = p < 0.3 ? -0.45 : 1.5;
      fElbow = p < 0.3 ? 1.5 : 0.1;
      weaponAngle = 0.15;
    } else if (attackVariant === 'neutral_2') {
      spineLean = 0.28;
      fShoulder = p < 0.25 ? 0.2 : 0.2 + 1.85 * swing;
      fElbow = 0.35;
      weaponAngle = 0.38;
    } else if (attackVariant === 'neutral_3' || attackVariant === 'heavy_breaker' || isHeavyMace || wpn === 'colossal_greatsword') {
      hipDrop = 16;
      spineLean = p < 0.32 ? -0.28 : 0.5;
      fThigh = 0.85;
      fKnee = -0.9;
      fShoulder = p < 0.32 ? 2.85 : 2.85 - 2.45 * swing;
      fElbow = 0.18;
      weaponAngle = 0.22;
    } else {
      spineLean = p < 0.3 ? -0.14 : 0.32;
      fShoulder = p < 0.3 ? 2.4 : 2.4 - 2.45 * swing;
      fElbow = 0.38;
      weaponAngle = 0.12;
    }
  } else if (anim === 'special') {
    spineLean = 0.2;
    fShoulder = 2.05 + Math.sin(animTime * 14) * 0.25;
    fElbow = 0.45;
    bShoulder = 1.65;
    bElbow = 0.7;
  } else if (anim === 'block') {
    hipDrop = 14;
    spineLean = -0.06;
    fShoulder = 1.28;
    fElbow = 1.48;
    bShoulder = 1.08;
    bElbow = 1.52;
    weaponAngle = -0.95;
  } else if (anim === 'hit') {
    spineLean = -0.42;
    headTilt = -0.26;
    fShoulder = -0.25;
    fElbow = 0.55;
    bShoulder = -0.6;
  } else if (anim === 'victory') {
    hipDrop = 6;
    spineLean = -0.06;
    fShoulder = 2.58;
    fElbow = 0.28;
    bShoulder = -0.38;
    bElbow = 1.05;
  } else if (anim === 'defeat') {
    hipDrop = 48;
    spineLean = -0.95;
    headTilt = 0.35;
    fThigh = 1.15;
    fKnee = -1.65;
    bThigh = 0.35;
    bKnee = -1.45;
  }

  const floatY = s.floatOffset > 0 ? Math.sin(animTime * 3.5) * 6 - s.floatOffset : 0;

  ctx.save();
  ctx.globalAlpha = reflection ? alpha * 0.22 : alpha;
  ctx.translate(x, y);
  if (reflection) {
    ctx.scale(facing * scale, -scale * 0.52);
  } else {
    ctx.scale(facing * scale, scale);
  }

  if (!reflection) {
    const shGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, waistW * 2.2);
    shGrad.addColorStop(0, 'rgba(0,0,0,0.78)');
    shGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, waistW * 2.2, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Per-style 2D aura with element glow (mirrors the 3D AuraEffects look)
    drawAura2D(ctx, build.aura, AURA_COLOR[build.aura], elem.color, {
      t: animTime,
      x: 0,
      y: 0,
      awake: awakening,
    });
  }

  ctx.translate(0, floatY);

  const hitWhite = hitFlash > 0.25;
  const darkBody = hitWhite
    ? '#ffffff'
    : awakening
    ? blendToReference(build.colors.primary, 0.34)
    : blendToReference(build.colors.primary, 0.18);
  const midBody = hitWhite
    ? '#ffffff'
    : awakening
    ? blendToReference(build.colors.primary, 0.42)
    : blendToReference(build.colors.primary, 0.32);
  const trimTone = hitWhite
    ? '#ffffff'
    : awakening
    ? elem.color
    : REFERENCE_ARMOR.steel;
  const rimLight = hitWhite
    ? '#ffffff'
    : statusBurn
    ? 'rgba(255,107,0,0.65)'
    : statusSlow
    ? 'rgba(114,239,221,0.65)'
    : rgba(awakening ? elem.color : build.colors.glow, awakening ? 0.88 : 0.38);

  const weaponGlow = awakening ? elem.color : build.colors.glow;

  if (!reflection) {
    const aGrad = ctx.createRadialGradient(0, -bodyH * 0.54, 12, 0, -bodyH * 0.54, awakening ? 132 : 80);
    aGrad.addColorStop(0, rgba(weaponGlow, awakening ? 0.42 : 0.14));
    aGrad.addColorStop(0.55, rgba(build.colors.glow, awakening ? 0.18 : 0.04));
    aGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = aGrad;
    ctx.beginPath();
    ctx.arc(0, -bodyH * 0.54, awakening ? 132 : 80, 0, Math.PI * 2);
    ctx.fill();

    // Radiant AWAKEN Astral Chakra & Rising Sparks
    if (awakening) {
      ctx.save();
      ctx.translate(0, -bodyH * 0.56);
      ctx.rotate(animTime * 1.4);
      ctx.strokeStyle = rgba(elem.color, 0.65);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 60, Math.sin(a) * 60);
        ctx.lineTo(Math.cos(a + 0.18) * 84, Math.sin(a + 0.18) * 84);
        ctx.lineTo(Math.cos(a + 0.36) * 60, Math.sin(a + 0.36) * 60);
        ctx.stroke();
      }
      ctx.restore();

      for (let i = 0; i < 8; i++) {
        const ph = (animTime * 1.6 + i * 0.37) % 1;
        const sx = Math.sin(i * 2.3 + animTime * 3) * 46;
        const sy = -ph * bodyH * 1.15;
        ctx.fillStyle = rgba(i % 2 === 0 ? elem.color : '#ffd166', (1 - ph) * 0.85);
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const hipPos: Vec2 = { x: 0, y: -(thighLen + shinLen) + hipDrop };
  const shoulderPos: Vec2 = {
    x: hipPos.x + Math.sin(spineLean) * torsoH,
    y: hipPos.y - Math.cos(spineLean) * torsoH,
  };

  const bLeg = solveLimb({ x: hipPos.x - 5, y: hipPos.y }, thighLen, shinLen, bThigh, bKnee);
  const fLeg = solveLimb({ x: hipPos.x + 5, y: hipPos.y }, thighLen, shinLen, fThigh, fKnee);
  const bArm = solveLimb(
    { x: shoulderPos.x - shoulderW * 0.22, y: shoulderPos.y + 7 },
    upperArmLen,
    foreArmLen,
    bShoulder,
    bElbow
  );
  const fArm = solveLimb(
    { x: shoulderPos.x + shoulderW * 0.24, y: shoulderPos.y + 7 },
    upperArmLen,
    foreArmLen,
    fShoulder,
    fElbow
  );

  // Role Back Gear (crossed scabbards / thruster pods / chakra wheel / mantra runes)
  const backX = shoulderPos.x - shoulderW * 0.2;
  const backY = shoulderPos.y + torsoH * 0.22;
  if (build.role === 'dual_swordist') {
    ctx.save();
    ctx.translate(backX, backY);
    for (const ang of [-0.52, 0.52]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#12151e';
      ctx.fillRect(-3, -torsoH * 0.88, 6, torsoH * 1.15);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(-3.5, -torsoH * 0.96, 7, 7);
      ctx.restore();
    }
    ctx.restore();
  } else if (build.role === 'mecha_gunner') {
    ctx.save();
    ctx.translate(backX - 4, backY - 4);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-7, -14, 14, 24);
    ctx.fillStyle = weaponGlow;
    ctx.beginPath();
    ctx.moveTo(-4, 10);
    ctx.lineTo(0, 22 + Math.sin(animTime * 18) * 3);
    ctx.lineTo(4, 10);
    ctx.fill();
    ctx.restore();
  } else if (build.role === 'maharathi_warrior') {
    ctx.save();
    ctx.translate(backX - 2, backY - 6);
    ctx.strokeStyle = '#c49a45';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = weaponGlow;
    for (let i = 0; i < 4; i++) {
      const a = animTime * 1.6 + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 16, Math.sin(a) * 16, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (build.role === 'arcane_weaver') {
    ctx.save();
    ctx.translate(shoulderPos.x, hipPos.y - torsoH * 0.48);
    ctx.fillStyle = weaponGlow;
    for (let i = 0; i < 4; i++) {
      const a = animTime * 1.8 + (i * Math.PI) / 2;
      const rx = Math.cos(a) * 28;
      const ry = Math.sin(a * 2) * 8;
      ctx.beginPath();
      ctx.moveTo(rx, ry - 5);
      ctx.lineTo(rx + 3.5, ry);
      ctx.lineTo(rx, ry + 5);
      ctx.lineTo(rx - 3.5, ry);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Flowing Cape / Scarf / Wings (with role fallback so redesigned cloth elements always render)
  const effectiveCape =
    build.cape !== 'none'
      ? build.cape
      : build.role === 'kalari_assassin' || build.role === 'dual_swordist'
      ? 'cyber_scarf'
      : 'royal_cape';
  {
    ctx.save();
    ctx.translate(shoulderPos.x - shoulderW * 0.25, shoulderPos.y + 5);
    const flutter = Math.sin(animTime * 7.2) * 10 + (anim === 'dash' || anim === 'run' ? 24 : 0);
    if (effectiveCape === 'cyber_scarf') {
      ctx.strokeStyle = build.role === 'kalari_assassin' ? '#9e2a2b' : darkBody;
      ctx.lineWidth = 8.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-28 - flutter * 0.6, 12, -52 - flutter, 26 + Math.cos(animTime * 6) * 7);
      ctx.stroke();
      ctx.strokeStyle = rimLight;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (effectiveCape === 'royal_cape') {
      ctx.fillStyle = build.role === 'heavy_knight' ? '#1f2c28' : '#0b0e16';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-30 - flutter * 0.6, torsoH * 0.6, -45 - flutter, torsoH + thighLen * 1.18);
      ctx.quadraticCurveTo(-24, torsoH + thighLen * 1.28, -10 - flutter * 0.3, torsoH + thighLen * 1.22);
      ctx.quadraticCurveTo(0, torsoH * 0.8, 6, torsoH * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = trimTone;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (effectiveCape === 'energy_wings') {
      ctx.strokeStyle = rgba(weaponGlow, 0.55);
      ctx.fillStyle = rgba(elem.color, 0.14);
      ctx.lineWidth = 1.6;
      for (let w = 0; w < 3; w++) {
        ctx.beginPath();
        ctx.moveTo(-2, w * 9);
        ctx.quadraticCurveTo(-28, -10 + w * 12, -54 - w * 8 - flutter * 0.45, -24 + w * 18);
        ctx.quadraticCurveTo(-30, w * 14 + 4, -14, w * 12 + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  const thighR = 9.4 * s.legThickness;
  const kneeR = 6.6 * s.legThickness;
  const ankleR = 4.5 * s.legThickness;
  const bicepR = 6.8 * s.armThickness;
  const elbowR = 5.0 * s.armThickness;
  const wristR = 3.9 * s.armThickness;

  // 1. Back Leg (baggy hakama thigh + wrapped shin + sculpted foot)
  drawSculptedLimb(ctx, { x: hipPos.x - 5, y: hipPos.y }, bLeg.joint, thighR, kneeR, '#04050a', darkBody, 'rgba(0,0,0,0)', 'baggy_thigh');
  drawSculptedLimb(ctx, bLeg.joint, bLeg.end, kneeR, ankleR, '#04050a', darkBody, 'rgba(0,0,0,0)', 'wrapped_shin');
  drawSculptedFoot(ctx, bLeg.end, (bThigh + bKnee) * 0.3, s.legThickness, '#05070c', 'rgba(0,0,0,0)');

  // 2. Back Arm (+ open palm or offhand twin weapon)
  drawSculptedLimb(ctx, { x: shoulderPos.x - shoulderW * 0.22, y: shoulderPos.y + 7 }, bArm.joint, bicepR, elbowR, '#04050a', darkBody, 'rgba(0,0,0,0)', 'arm_sleeve');
  drawSculptedLimb(ctx, bArm.joint, bArm.end, elbowR, wristR, '#04050a', darkBody, rimLight, 'forearm_wrap');
  if (build.weapon === 'twin_daggers' || build.weapon === 'bagh_nakh') {
    ctx.save();
    ctx.translate(bArm.end.x, bArm.end.y);
    ctx.rotate(-(bShoulder + bElbow) + Math.PI * 0.55);
    drawDetailedWeapon(ctx, build.weapon, elem.color, weaponGlow, awakening, attackProgress);
    ctx.restore();
  } else {
    drawOpenMartialHand(ctx, bArm.end, -(bShoulder + bElbow) + Math.PI * 0.45, darkBody, rimLight);
  }

  // 3. Sculpted Curved Martial Torso, Folded Gi Lapels & Flowing Cloth Tabard
  ctx.save();
  ctx.translate(hipPos.x, hipPos.y);
  ctx.rotate(spineLean);

  const tGrad = ctx.createLinearGradient(-shoulderW * 0.5, -torsoH, shoulderW * 0.5, 0);
  tGrad.addColorStop(0, '#04050a');
  tGrad.addColorStop(0.55, darkBody);
  tGrad.addColorStop(0.9, midBody);
  tGrad.addColorStop(1, rimLight);

  // Curved anatomical ribcage/lat/waist contour (NO trapezoid!)
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.moveTo(-shoulderW * 0.48, -torsoH + 4);
  ctx.quadraticCurveTo(0, -torsoH - 7, shoulderW * 0.48, -torsoH + 4);
  ctx.bezierCurveTo(
    shoulderW * 0.52,
    -torsoH * 0.65,
    waistW * 0.64,
    -torsoH * 0.28,
    waistW * 0.54,
    0
  );
  ctx.quadraticCurveTo(0, 5, -waistW * 0.54, 0);
  ctx.bezierCurveTo(
    -waistW * 0.64,
    -torsoH * 0.28,
    -shoulderW * 0.52,
    -torsoH * 0.65,
    -shoulderW * 0.48,
    -torsoH + 4
  );
  ctx.closePath();
  ctx.fill();

  // Layered Gi / Armor Lapel Folds
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-shoulderW * 0.28, -torsoH + 3);
  ctx.quadraticCurveTo(-2, -torsoH * 0.45, waistW * 0.36, -3);
  ctx.moveTo(shoulderW * 0.28, -torsoH + 3);
  ctx.quadraticCurveTo(2, -torsoH * 0.45, -waistW * 0.36, -3);
  ctx.stroke();

  // Curved cloth waist obi sash + belt clasp + hanging charm tag
  ctx.fillStyle = build.role === 'kalari_assassin' ? '#8c1d24' : '#070a12';
  ctx.beginPath();
  ctx.moveTo(-waistW * 0.58, -7);
  ctx.quadraticCurveTo(0, -3, waistW * 0.58, -7);
  ctx.lineTo(waistW * 0.56, 2);
  ctx.quadraticCurveTo(0, 6, -waistW * 0.56, 2);
  ctx.closePath();
  ctx.fill();

  // Buckle & hanging waist tag charm
  ctx.fillStyle = trimTone;
  ctx.fillRect(-3.5, -5.5, 7, 6);
  const tagSwing = Math.sin(animTime * 5.2) * 3 - spineLean * 12;
  ctx.save();
  ctx.translate(-waistW * 0.44, 0);
  ctx.rotate(tagSwing * 0.04);
  ctx.fillStyle = build.role === 'kalari_assassin' || build.role === 'dual_swordist' ? '#b91c1c' : trimTone;
  ctx.fillRect(-2.5, 2, 5, 11);
  ctx.restore();

  // Subtle glowing astral core when awakened, colossus, maharathi or arcane
  if (awakening || build.role === 'arcane_weaver' || build.role === 'colossus_tanker' || build.role === 'maharathi_warrior') {
    ctx.fillStyle = elem.color;
    ctx.shadowColor = elem.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(3, -torsoH * 0.6, build.role === 'colossus_tanker' ? 4.4 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Organic flowing cloth tabard between the legs (curves with movement!)
  const sashSway = Math.sin(animTime * 4.5) * 4 - spineLean * 16;
  ctx.fillStyle = '#05070e';
  ctx.beginPath();
  ctx.moveTo(-waistW * 0.5, 0);
  ctx.quadraticCurveTo(0, 4, waistW * 0.5, 0);
  ctx.quadraticCurveTo(waistW * 0.55 + sashSway * 0.4, 20, waistW * 0.34 + sashSway, 38);
  ctx.quadraticCurveTo(sashSway * 0.6, 42, -waistW * 0.36 + sashSway * 0.8, 37);
  ctx.quadraticCurveTo(-waistW * 0.55 + sashSway * 0.3, 20, -waistW * 0.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rimLight;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();

  // 4. Front Leg (baggy martial thigh + wrapped shin + sculpted foot)
  drawSculptedLimb(ctx, { x: hipPos.x + 5, y: hipPos.y }, fLeg.joint, thighR, kneeR, darkBody, midBody, rimLight, 'baggy_thigh');
  drawSculptedLimb(ctx, fLeg.joint, fLeg.end, kneeR, ankleR, darkBody, midBody, rimLight, 'wrapped_shin');
  drawSculptedFoot(ctx, fLeg.end, (fThigh + fKnee) * 0.3, s.legThickness, '#06080f', rimLight);

  // 5. Sculpted Neck + Head / Hood / Ponytail / Glowing Pinpoint Eyes
  const neckTop = {
    x: shoulderPos.x + Math.sin(spineLean + headTilt) * (headR + 2),
    y: shoulderPos.y - Math.cos(spineLean + headTilt) * (headR + 2),
  };
  drawSculptedLimb(ctx, shoulderPos, neckTop, 7, 5.5, '#04050a', darkBody, rimLight, 'arm_sleeve');
  ctx.save();
  ctx.translate(neckTop.x, neckTop.y);
  ctx.rotate(spineLean * 0.45 + headTilt);

  // Flowing martial ponytail / hair crest
  const hairWave = Math.sin(animTime * 6.5) * 4;
  ctx.fillStyle = '#06080f';
  ctx.beginPath();
  ctx.moveTo(-4, -headR * 0.8);
  ctx.quadraticCurveTo(-22, -headR - 14 + hairWave, -30, 8 + hairWave);
  ctx.quadraticCurveTo(-18, -4, -6, -headR * 0.2);
  ctx.closePath();
  ctx.fill();

  const hGrad = ctx.createRadialGradient(-headR * 0.2, -headR * 0.2, 2, 0, 0, headR * 1.15);
  hGrad.addColorStop(0, midBody);
  hGrad.addColorStop(0.7, darkBody);
  hGrad.addColorStop(1, '#040509');
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.moveTo(-headR * 0.7, -headR * 0.85);
  ctx.quadraticCurveTo(0, -headR * 1.12, headR * 0.85, -headR * 0.62);
  ctx.lineTo(headR * 0.92, headR * 0.16);
  ctx.lineTo(headR * 0.5, headR * 0.88);
  ctx.lineTo(-headR * 0.48, headR * 0.82);
  ctx.lineTo(-headR * 0.85, 0);
  ctx.closePath();
  ctx.fill();

  // Sharp glowing pinpoint eyes
  const eyeColor = awakening ? elem.color : build.colors.visor;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = eyeColor;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(headR * 0.48, -2, 3.8, 2.0, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = trimTone;
  switch (s.hornsOrCrest) {
    case 'heavy_helm':
      ctx.beginPath();
      ctx.moveTo(-3, -headR * 0.9);
      ctx.lineTo(1, -headR - 15);
      ctx.lineTo(6, -headR * 0.9);
      ctx.fill();
      break;
    case 'maharathi_mukut':
      ctx.beginPath();
      ctx.moveTo(-headR * 0.65, -headR * 0.78);
      ctx.lineTo(0, -headR - 20);
      ctx.lineTo(headR * 0.65, -headR * 0.78);
      ctx.closePath();
      ctx.fill();
      break;
    case 'asura_horns':
      ctx.fillStyle = '#0b0d14';
      ctx.beginPath();
      ctx.moveTo(-3, -headR * 0.78);
      ctx.quadraticCurveTo(-18, -headR - 18, -8, -headR - 26);
      ctx.quadraticCurveTo(-9, -headR - 8, 2, -headR * 0.85);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(4, -headR * 0.78);
      ctx.quadraticCurveTo(18, -headR - 18, 11, -headR - 26);
      ctx.quadraticCurveTo(10, -headR - 8, 2, -headR * 0.85);
      ctx.fill();
      break;
    case 'visor_crest':
      ctx.fillStyle = '#9e7332';
      ctx.fillRect(-headR * 0.6, -headR * 1.05, headR * 1.2, 5);
      break;
    case 'dual_band':
      ctx.fillStyle = '#9b2c5c';
      ctx.beginPath();
      ctx.moveTo(-2, -headR * 0.7);
      ctx.lineTo(headR * 0.75, -headR - 12);
      ctx.lineTo(4, -headR * 0.78);
      ctx.fill();
      break;
    case 'crown_halo':
      ctx.strokeStyle = weaponGlow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -headR - 8, headR * 0.9, 3.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'mecha_pod':
      ctx.fillStyle = '#6b7a8f';
      ctx.fillRect(-2, -headR - 14, 3.5, 14);
      ctx.fillStyle = weaponGlow;
      ctx.beginPath();
      ctx.arc(0, -headR - 14, 2.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'assassin_hood':
      ctx.fillStyle = '#181a20';
      ctx.beginPath();
      ctx.moveTo(-headR * 0.8, -headR * 0.6);
      ctx.lineTo(-headR * 1.35, -headR * 0.95);
      ctx.lineTo(headR * 0.5, -headR * 0.9);
      ctx.closePath();
      ctx.fill();
      break;
    default:
      break;
  }
  ctx.restore();

  // 6. Asymmetric Tiered Lead Pauldron + Front Arm + Luminous Detailed Weapon
  ctx.save();
  ctx.translate(shoulderPos.x + shoulderW * 0.24, shoulderPos.y + 7);
  ctx.fillStyle =
    build.role === 'heavy_knight' || build.role === 'colossus_tanker'
      ? '#a68952'
      : build.role === 'maharathi_warrior'
      ? '#c49a45'
      : build.role === 'dual_swordist'
      ? '#9b2c5c'
      : build.role === 'asura_titan'
      ? '#8a2030'
      : build.role === 'arcane_weaver'
      ? '#6c4a8c'
      : build.role === 'mecha_gunner'
      ? '#6b7a8f'
      : '#262a34';
  ctx.beginPath();
  ctx.ellipse(0, 0, bicepR * 1.65, bicepR * 1.4, 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = darkBody;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  drawSculptedLimb(
    ctx,
    { x: shoulderPos.x + shoulderW * 0.24, y: shoulderPos.y + 7 },
    fArm.joint,
    bicepR,
    elbowR,
    darkBody,
    midBody,
    rimLight,
    'arm_sleeve'
  );
  drawSculptedLimb(ctx, fArm.joint, fArm.end, elbowR, wristR, darkBody, midBody, rimLight, 'forearm_wrap');

  ctx.save();
  ctx.translate(fArm.end.x, fArm.end.y);
  ctx.rotate(-(fShoulder + fElbow) + Math.PI + weaponAngle);
  drawDetailedWeapon(ctx, build.weapon, elem.color, weaponGlow, awakening, attackProgress);
  ctx.restore();

  // Sweeping Crescent Energy Slash Arc on Special Swings (normal attacks animate naturally like kicks)
  if (!reflection && anim === 'special' && attackProgress > 0.25 && attackProgress < 0.95) {
    ctx.save();
    ctx.translate(shoulderPos.x + 12, shoulderPos.y + 18);
    const arcAlpha = Math.sin(((attackProgress - 0.25) / 0.7) * Math.PI) * 0.55;
    const arcGrad = ctx.createRadialGradient(0, 0, 28, 0, 0, 96);
    arcGrad.addColorStop(0, 'transparent');
    arcGrad.addColorStop(0.55, rgba(weaponGlow, arcAlpha * 0.65));
    arcGrad.addColorStop(0.92, rgba('#ffffff', arcAlpha));
    arcGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = arcGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 96, -1.15, 1.05);
    ctx.arc(0, 0, 42, 1.05, -1.15, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  if (!reflection && (blocking || counterStance)) {
    ctx.save();
    ctx.strokeStyle = counterStance ? '#ffd166' : weaponGlow;
    ctx.lineWidth = counterStance ? 3.5 : 2.2;
    ctx.shadowColor = counterStance ? '#ffd166' : weaponGlow;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(18, -bodyH * 0.52, bodyH * 0.44, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
