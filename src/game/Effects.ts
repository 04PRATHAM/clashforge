export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity?: number;
  shape?: 'circle' | 'spark' | 'ring';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  crit?: boolean;
}

export interface SlashTrail {
  x: number;
  y: number;
  radius: number;
  startAngle: number;
  endAngle: number;
  color: string;
  life: number;
  maxLife: number;
  thickness: number;
}

export interface LightningArc {
  points: Array<{ x: number; y: number }>;
  color: string;
  life: number;
  maxLife: number;
}

export class EffectsManager {
  public particles: Particle[] = [];
  public texts: FloatingText[] = [];
  public slashes: SlashTrail[] = [];
  public arcs: LightningArc[] = [];
  public shakeTime = 0;
  public shakeIntensity = 0;
  public hitStop = 0;
  public flashAlpha = 0;
  public flashColor = '#ffffff';
  public announcerText = '';
  public announcerSub = '';
  public announcerTimer = 0;
  public announcerColor = '#00f0ff';

  public triggerShake(intensity: number, duration: number, enabled = true): void {
    if (!enabled) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public triggerFlash(color: string, alpha = 0.25): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  public showAnnouncer(text: string, sub = '', color = '#00f0ff', duration = 1.7): void {
    this.announcerText = text;
    this.announcerSub = sub;
    this.announcerColor = color;
    this.announcerTimer = duration;
  }

  public spawnBurst(x: number, y: number, color: string, count = 14, speed = 260, size = 4): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      const life = 0.25 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        alpha: 1,
        life,
        maxLife: life,
        gravity: 420,
        shape: i % 3 === 0 ? 'spark' : 'circle',
      });
    }
  }

  public spawnShockwave(x: number, y: number, color: string, size = 55): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size,
      color,
      alpha: 0.9,
      life: 0.28,
      maxLife: 0.28,
      gravity: 0,
      shape: 'ring',
    });
  }

  public spawnSlash(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
    color: string,
    thickness = 12
  ): void {
    this.slashes.push({
      x,
      y,
      radius,
      startAngle,
      endAngle,
      color,
      life: 0.18,
      maxLife: 0.18,
      thickness,
    });
  }

  public spawnLightning(x1: number, y1: number, x2: number, y2: number, color = '#00f0ff'): void {
    const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
    const steps = 6;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      pts.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 32,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 32,
      });
    }
    pts.push({ x: x2, y: y2 });
    this.arcs.push({ points: pts, color, life: 0.18, maxLife: 0.18 });
  }

  public spawnDamageText(x: number, y: number, amount: number | string, color: string, crit = false): void {
    this.texts.push({
      x: x + (Math.random() - 0.5) * 24,
      y,
      vy: crit ? -95 : -68,
      text: typeof amount === 'number' ? `${Math.round(amount)}` : amount,
      color,
      size: crit ? 24 : 18,
      life: crit ? 0.9 : 0.72,
      maxLife: crit ? 0.9 : 0.72,
      crit,
    });
  }

  public update(dt: number): void {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
    }
    if (this.announcerTimer > 0) {
      this.announcerTimer = Math.max(0, this.announcerTimer - dt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.gravity) p.vy += p.gravity * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.05, dt);
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Slashes
    for (const s of this.slashes) {
      const p = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = p;
      ctx.strokeStyle = s.color;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 14;
      ctx.lineWidth = s.thickness * p;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, s.startAngle, s.endAngle);
      ctx.stroke();
      ctx.restore();
    }

    // Lightning arcs
    for (const arc of this.arcs) {
      ctx.save();
      ctx.globalAlpha = arc.life / arc.maxLife;
      ctx.strokeStyle = arc.color;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      if (p.shape === 'ring') {
        const progress = 1 - p.life / p.maxLife;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4 * (1 - progress);
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.3 + progress * 1.4), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating damage numbers
    this.renderTextsOnly(ctx);
  }

  public renderTextsOnly(ctx: CanvasRenderingContext2D): void {
    for (const t of this.texts) {
      const alpha = Math.min(1, t.life / (t.maxLife * 0.45));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${t.size}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#06070b';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }
}
