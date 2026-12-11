import { ArenaDefinition, DestructibleProp } from '../types/game';

export function renderArenaBackground(
  ctx: CanvasRenderingContext2D,
  arena: ArenaDefinition,
  time: number,
  suddenDeathShrink: number,
  activeProps: DestructibleProp[],
  cameraPanX = 0
): void {
  const { width, height, groundY } = arena;
  const pxSlow = -cameraPanX * 0.14;
  const pxMid = -cameraPanX * 0.28;

  ctx.save();
  if (arena.id === 'cyber_rooftop') {
    // SECTOR-9 SKYFORGE — High-altitude cyber megacity over an electric abyss
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#02030a');
    sky.addColorStop(0.38, '#081226');
    sky.addColorStop(0.78, '#131636');
    sky.addColorStop(1, '#04050c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Electric Aurora Bands across night sky
    const aurora = ctx.createLinearGradient(0, 40, width, 240);
    aurora.addColorStop(0, 'rgba(0, 240, 255, 0.08)');
    aurora.addColorStop(0.5, 'rgba(157, 78, 221, 0.14)');
    aurora.addColorStop(1, 'rgba(255, 30, 86, 0.08)');
    ctx.fillStyle = aurora;
    ctx.beginPath();
    ctx.moveTo(0, 140);
    ctx.bezierCurveTo(width * 0.3, 60 + Math.sin(time * 0.6) * 28, width * 0.7, 220 + Math.cos(time * 0.5) * 25, width, 110);
    ctx.lineTo(width, 280);
    ctx.lineTo(0, 280);
    ctx.closePath();
    ctx.fill();

    // Giant Holographic Cyber-Mandala Portal in center sky
    ctx.save();
    ctx.translate(width * 0.5 + pxSlow, 210);
    const portalGlow = ctx.createRadialGradient(0, 0, 15, 0, 0, 210);
    portalGlow.addColorStop(0, 'rgba(0, 240, 255, 0.25)');
    portalGlow.addColorStop(0.55, 'rgba(157, 78, 221, 0.12)');
    portalGlow.addColorStop(1, 'transparent');
    ctx.fillStyle = portalGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 210, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(time * 0.22);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 148, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.rotate(-time * 0.45);
    ctx.strokeStyle = 'rgba(199, 125, 255, 0.34)';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const nx = Math.cos(a) * 105;
      const ny = Math.sin(a) * 105;
      if (i === 0) ctx.moveTo(nx, ny);
      else ctx.lineTo(nx, ny);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Far Megacity Spires
    ctx.save();
    ctx.translate(pxSlow, 0);
    const spires = [
      [35, 195, 95, '#060c1a', '#00f0ff'],
      [165, 145, 110, '#070c1f', '#9d4edd'],
      [310, 235, 125, '#050a16', '#00f0ff'],
      [510, 170, 105, '#080e22', '#ff1e56'],
      [690, 220, 120, '#050a16', '#00f0ff'],
      [855, 130, 115, '#080e22', '#9d4edd'],
      [1015, 195, 130, '#060c1a', '#ff6b00'],
    ] as const;
    for (const [bx, topY, bw, col, acc] of spires) {
      ctx.fillStyle = col;
      ctx.fillRect(bx, topY, bw, groundY - topY);
      // Spire antenna
      ctx.strokeStyle = `${acc}66`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.5, topY);
      ctx.lineTo(bx + bw * 0.5, topY - 36);
      ctx.stroke();
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.arc(bx + bw * 0.5, topY - 38, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Animated Hover-Traffic Skimmers crossing the skyline!
    for (let v = 0; v < 5; v++) {
      const dir = v % 2 === 0 ? 1 : -1;
      const spd = 85 + v * 35;
      const rawX = (time * spd * dir + v * 280) % (width + 200);
      const vx = rawX < -100 ? rawX + width + 200 : rawX;
      const vy = 150 + v * 52 + Math.sin(time * 2 + v) * 6;
      const trailCol = dir === 1 ? '#00f0ff' : '#ff1e56';
      ctx.save();
      ctx.strokeStyle = trailCol;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(vx - dir * 42, vy);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(vx - 4, vy - 2, 8, 4);
      ctx.restore();
    }

    // Midground Holo-Billboards with animated Cyber Equalizer Bars
    ctx.save();
    ctx.translate(pxMid, 0);
    const boards = [
      { x: 25, w: 118, h: 315, acc: '#00f0ff', title: 'ASTRA // 09' },
      { x: 180, w: 124, h: 365, acc: '#9d4edd', title: 'CYBER RIFT' },
      { x: 905, w: 126, h: 360, acc: '#00f0ff', title: 'FORGE CORE' },
      { x: 1065, w: 112, h: 295, acc: '#ff1e56', title: 'OVERDRIVE' },
    ];
    for (const b of boards) {
      const by = groundY - b.h;
      ctx.fillStyle = '#070d1b';
      ctx.fillRect(b.x, by, b.w, b.h);
      ctx.strokeStyle = `${b.acc}44`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(b.x, by, b.w, b.h);

      // Animated hologram screen
      ctx.fillStyle = `${b.acc}1f`;
      ctx.fillRect(b.x + 12, by + 22, b.w - 24, 48);
      ctx.strokeStyle = b.acc;
      ctx.strokeRect(b.x + 12, by + 22, b.w - 24, 48);
      ctx.fillStyle = b.acc;
      ctx.font = '800 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.title, b.x + b.w / 2, by + 39);

      // Equalizer bars inside billboard
      for (let k = 0; k < 7; k++) {
        const bh = 6 + Math.abs(Math.sin(time * 5 + k + b.x)) * 16;
        ctx.fillRect(b.x + 20 + k * 11, by + 64 - bh, 7, bh);
      }
    }
    ctx.restore();

    // Neon Rain
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 38; i++) {
      const rx = (i * 97 + time * 170) % width;
      const ry = (i * 73 + time * 520) % groundY;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 5, ry + 19);
      ctx.stroke();
    }

    // Skybridge Glass & Circuit Floor
    const floorGrad = ctx.createLinearGradient(0, groundY, 0, height);
    floorGrad.addColorStop(0, '#122138');
    floorGrad.addColorStop(0.28, '#0a1222');
    floorGrad.addColorStop(1, '#03050b');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, groundY, width, height - groundY);

    // Embedded Glowing Cyber Circuit Floor Conduits
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.3)';
    ctx.lineWidth = 2;
    for (let gx = -80; gx <= width + 80; gx += 100) {
      ctx.beginPath();
      ctx.moveTo(gx, groundY);
      ctx.lineTo(gx + (gx - width / 2) * 0.45, height);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(157, 78, 221, 0.4)';
    ctx.beginPath();
    ctx.moveTo(0, groundY + 34);
    ctx.lineTo(width, groundY + 34);
    ctx.stroke();

    ctx.strokeStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(width, groundY);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (arena.id === 'shattered_spire') {
    // SHATTERED SPIRE — Floating Crystal Vault suspended in Void
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#040310');
    sky.addColorStop(0.45, '#11092b');
    sky.addColorStop(0.8, '#1b1140');
    sky.addColorStop(1, '#05020c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#c4b5fd';
    for (let i = 0; i < 48; i++) {
      const sx = (i * 167 + pxSlow * 0.35) % width;
      const sy = (i * 83) % (groundY - 70);
      ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 2.1 + i));
      ctx.beginPath();
      ctx.arc(sx < 0 ? sx + width : sx, sy, i % 4 === 0 ? 2.1 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Rotating Crystal Void Astrolabe
    ctx.save();
    ctx.translate(width * 0.5 + pxSlow, 210);
    ctx.rotate(time * 0.18);
    ctx.strokeStyle = 'rgba(199, 125, 255, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const nx = Math.cos(a) * 145;
      const ny = Math.sin(a) * 145;
      if (i === 0) ctx.moveTo(nx, ny);
      else ctx.lineTo(nx, ny);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.rotate(-time * 0.32);
    ctx.strokeStyle = 'rgba(86, 207, 225, 0.45)';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const nx = Math.cos(a) * 98;
      const ny = Math.sin(a) * 98;
      if (i === 0) ctx.moveTo(nx, ny);
      else ctx.lineTo(nx, ny);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Floating Crystal Shards
    ctx.save();
    ctx.translate(pxMid * 0.7, 0);
    const shards = [
      { x: 130, y: 215, w: 34, h: 86 },
      { x: 340, y: 155, w: 26, h: 64 },
      { x: 760, y: 165, w: 28, h: 68 },
      { x: 960, y: 210, w: 36, h: 88 },
    ];
    shards.forEach((sh, idx) => {
      const bob = Math.sin(time * 1.5 + idx * 1.4) * 12;
      const sy = sh.y + bob;
      ctx.fillStyle = '#180e33';
      ctx.strokeStyle = 'rgba(199, 125, 255, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sh.x + sh.w * 0.5, sy - 16);
      ctx.lineTo(sh.x + sh.w, sy + sh.h * 0.35);
      ctx.lineTo(sh.x + sh.w * 0.5, sy + sh.h);
      ctx.lineTo(sh.x, sy + sh.h * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();

    const floorGrad = ctx.createLinearGradient(0, groundY, 0, height);
    floorGrad.addColorStop(0, '#181034');
    floorGrad.addColorStop(0.35, '#0d0820');
    floorGrad.addColorStop(1, '#04020a');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, groundY, width, height - groundY);

    ctx.strokeStyle = '#c77dff';
    ctx.shadowColor = '#9d4edd';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(width, groundY);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else {
    // ASTRAL SURYA MANDAPA — Celestial Floating Temple Over Cosmic Nebula!
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, '#05020d');
    sky.addColorStop(0.42, '#17092b');
    sky.addColorStop(0.78, '#301020');
    sky.addColorStop(1, '#09030c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Cosmic Nebula Clouds
    const neb1 = ctx.createRadialGradient(width * 0.3 + pxSlow, 160, 20, width * 0.3 + pxSlow, 160, 320);
    neb1.addColorStop(0, 'rgba(157, 78, 221, 0.28)');
    neb1.addColorStop(1, 'transparent');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, width, groundY);

    const neb2 = ctx.createRadialGradient(width * 0.72 + pxSlow, 210, 20, width * 0.72 + pxSlow, 210, 300);
    neb2.addColorStop(0, 'rgba(255, 107, 0, 0.24)');
    neb2.addColorStop(1, 'transparent');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, width, groundY);

    // Twinkling Astral Stars
    ctx.fillStyle = '#fff3b0';
    for (let i = 0; i < 48; i++) {
      const sx = (i * 173 + pxSlow * 0.35) % width;
      const sy = (i * 89) % (groundY - 90);
      ctx.globalAlpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 2 + i));
      ctx.beginPath();
      ctx.arc(sx < 0 ? sx + width : sx, sy, i % 4 === 0 ? 2.1 : 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Colossal Eclipse Surya Astrolabe / Sacred Yantra Mandala in Cosmic Sky
    ctx.save();
    ctx.translate(width * 0.5 + pxSlow, 225);
    const sunGrad = ctx.createRadialGradient(0, 0, 24, 0, 0, 175);
    sunGrad.addColorStop(0, '#07030c');
    sunGrad.addColorStop(0.32, '#ffd166');
    sunGrad.addColorStop(0.5, 'rgba(255, 107, 0, 0.38)');
    sunGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 175, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(time * 0.14);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 145, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 185, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 68, Math.sin(a) * 68);
      ctx.lineTo(Math.cos(a + 0.14) * 180, Math.sin(a + 0.14) * 180);
      ctx.lineTo(Math.cos(a + 0.28) * 68, Math.sin(a + 0.28) * 68);
      ctx.stroke();
    }
    ctx.restore();

    // Levitating Runic Monoliths bobbing in mid-air!
    ctx.save();
    ctx.translate(pxMid * 0.7, 0);
    const stones = [
      { x: 145, y: 240, w: 36, h: 72 },
      { x: 375, y: 175, w: 28, h: 54 },
      { x: 825, y: 185, w: 30, h: 58 },
      { x: 1055, y: 235, w: 38, h: 76 },
    ];
    stones.forEach((st, idx) => {
      const bob = Math.sin(time * 1.4 + idx * 1.7) * 11;
      const sy = st.y + bob;
      ctx.fillStyle = '#140b1e';
      ctx.strokeStyle = 'rgba(255, 158, 0, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(st.x, sy);
      ctx.lineTo(st.x + st.w * 0.5, sy - 14);
      ctx.lineTo(st.x + st.w, sy);
      ctx.lineTo(st.x + st.w * 0.8, sy + st.h);
      ctx.lineTo(st.x + st.w * 0.2, sy + st.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing rune line
      ctx.strokeStyle = '#ff9e00';
      ctx.beginPath();
      ctx.moveTo(st.x + st.w * 0.5, sy + 6);
      ctx.lineTo(st.x + st.w * 0.5, sy + st.h - 14);
      ctx.stroke();
    });
    ctx.restore();

    // Carved Obsidian Temple Pillars with Neon Agni Runes & Floating Lotus Lamps
    ctx.save();
    ctx.translate(pxMid, 0);
    const pillarXs = [60, 270, 930, 1140];
    for (const px of pillarXs) {
      const pGrad = ctx.createLinearGradient(px - 24, 0, px + 24, 0);
      pGrad.addColorStop(0, '#09050f');
      pGrad.addColorStop(0.5, '#1e0f2c');
      pGrad.addColorStop(1, '#09050f');
      ctx.fillStyle = pGrad;
      ctx.fillRect(px - 24, 110, 48, groundY - 110);
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px - 24, 110, 48, groundY - 110);

      // Glowing vertical Sanskrit-circuit rune strip
      ctx.strokeStyle = 'rgba(255, 107, 0, 0.55)';
      ctx.beginPath();
      ctx.moveTo(px, 140);
      ctx.lineTo(px, groundY - 30);
      ctx.stroke();

      // Floating Lotus Brazier Orb
      const orbY = 175 + Math.sin(time * 2.2 + px) * 7;
      ctx.fillStyle = '#ff9e00';
      ctx.shadowColor = '#ff6b00';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(px + (px < 600 ? 34 : -34), orbY, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();

    // Sacred Obsidian-Gold Marble Floor over Cosmic Fire Abyss
    const floorGrad = ctx.createLinearGradient(0, groundY, 0, height);
    floorGrad.addColorStop(0, '#241121');
    floorGrad.addColorStop(0.32, '#130815');
    floorGrad.addColorStop(1, '#060208');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, groundY, width, height - groundY);

    ctx.strokeStyle = 'rgba(255, 209, 102, 0.25)';
    ctx.lineWidth = 1.5;
    for (let gx = -90; gx <= width + 90; gx += 95) {
      ctx.beginPath();
      ctx.moveTo(gx, groundY);
      ctx.lineTo(gx + (gx - width / 2) * 0.45, height);
      ctx.stroke();
    }

    // Center Golden Mandala Floor Inlay
    ctx.save();
    ctx.translate(width / 2, groundY + 42);
    ctx.scale(1, 0.26);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 145, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#ff9e00';
    ctx.shadowColor = '#ff6b00';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(width, groundY);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Platforms (Sleek Hover-Runic / Holo Ledges)
  const isCyber = arena.id === 'cyber_rooftop';
  const isSpire = arena.id === 'shattered_spire';
  const accentColor = isCyber ? '#00f0ff' : isSpire ? '#c77dff' : '#ffd166';
  const glowColor = isCyber ? '#00f0ff' : isSpire ? '#9d4edd' : '#ff6b00';

  for (const plat of arena.platforms) {
    ctx.save();
    ctx.fillStyle = isCyber ? 'rgba(9, 20, 38, 0.92)' : isSpire ? 'rgba(20, 12, 44, 0.92)' : 'rgba(28, 12, 32, 0.92)';
    ctx.strokeStyle = accentColor;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
    ctx.strokeRect(plat.x, plat.y, plat.w, plat.h);
    ctx.restore();
  }

  // Jump Pads
  for (const pad of arena.jumpPads) {
    ctx.save();
    const c = isSpire ? '#56cfe1' : accentColor;
    ctx.fillStyle = c;
    ctx.shadowColor = c;
    ctx.shadowBlur = 14;
    ctx.fillRect(pad.x, pad.y, pad.w, 8);
    const offset = (time * 34) % 18;
    ctx.strokeStyle = c;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.moveTo(pad.x + 14, pad.y - 6 - offset);
    ctx.lineTo(pad.x + pad.w / 2, pad.y - 16 - offset);
    ctx.lineTo(pad.x + pad.w - 14, pad.y - 6 - offset);
    ctx.stroke();
    ctx.restore();
  }

  // Destructible Environmental Props
  for (const prop of activeProps) {
    if (prop.hp <= 0) continue;
    ctx.save();
    const hpRatio = prop.hp / prop.maxHp;
    if (prop.kind === 'core_crystal') {
      const cx = prop.x + prop.w / 2;
      const cy = prop.y + prop.h / 2;
      ctx.fillStyle = '#241447';
      ctx.strokeStyle = hpRatio > 0.5 ? '#c77dff' : '#ff1e56';
      ctx.shadowColor = '#9d4edd';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, prop.y);
      ctx.lineTo(prop.x + prop.w, cy);
      ctx.lineTo(cx, prop.y + prop.h);
      ctx.lineTo(prop.x, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = isCyber ? '#101d34' : '#281322';
      ctx.strokeStyle = hpRatio > 0.5 ? accentColor : '#ff1e56';
      ctx.lineWidth = 2;
      ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
      ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
      if (prop.kind === 'agni_brazier') {
        ctx.fillStyle = '#ff6b00';
        ctx.beginPath();
        ctx.arc(prop.x + prop.w / 2, prop.y - 6, 9 + Math.sin(time * 9) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Sudden Death Hazard Walls
  if (suddenDeathShrink > 2) {
    ctx.save();
    const hazardColor = isCyber ? '#ff1e56' : isSpire ? '#c77dff' : '#ff6b00';
    const gradL = ctx.createLinearGradient(0, 0, suddenDeathShrink, 0);
    gradL.addColorStop(0, `${hazardColor}cc`);
    gradL.addColorStop(1, `${hazardColor}18`);
    ctx.fillStyle = gradL;
    ctx.fillRect(0, 0, suddenDeathShrink, groundY);

    const gradR = ctx.createLinearGradient(width - suddenDeathShrink, 0, width, 0);
    gradR.addColorStop(0, `${hazardColor}18`);
    gradR.addColorStop(1, `${hazardColor}cc`);
    ctx.fillStyle = gradR;
    ctx.fillRect(width - suddenDeathShrink, 0, suddenDeathShrink, groundY);

    ctx.strokeStyle = hazardColor;
    ctx.lineWidth = 4;
    ctx.shadowColor = hazardColor;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(suddenDeathShrink, 0);
    ctx.lineTo(suddenDeathShrink, groundY);
    ctx.moveTo(width - suddenDeathShrink, 0);
    ctx.lineTo(width - suddenDeathShrink, groundY);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle Edge Vignette
  const vig = ctx.createRadialGradient(width * 0.5, height * 0.48, width * 0.28, width * 0.5, height * 0.5, width * 0.74);
  vig.addColorStop(0, 'transparent');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.58)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}
