import * as THREE from 'three';
import type { AuraStyle, FighterAnimState } from '../types/game';

/** Emissive color for each selectable Aura pattern. */
export const AURA_COLOR: Record<AuraStyle, string> = {
  cyber_circuit: '#00f0ff',
  chakra_mandala: '#ffd166',
  ember_flare: '#ff6b00',
  lightning_halo: '#4cc9f0',
  void_rift: '#c77dff',
  frost_mist: '#06d6a0',
};

export type AuraQuality = 'low' | 'high';

export interface AuraUpdateState {
  t: number;
  awake: boolean;
  anim: FighterAnimState;
  attackProgress: number;
  hitFlash: number;
  /** Body-forward velocity estimate (positive = advancing) used for run/dash trail lag. */
  vx: number;
}

export interface AuraFx {
  group: THREE.Group;
  update(s: AuraUpdateState): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Cached white-alpha canvas textures. Tinted per-instance via material.color,
// so a single texture serves every fighter wearing the same shape.
// ---------------------------------------------------------------------------
const texCache = new Map<string, THREE.CanvasTexture>();

function cachedTex(
  key: string,
  size: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
): THREE.CanvasTexture {
  let tex = texCache.get(key);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    draw(canvas.getContext('2d')!, size);
    tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    texCache.set(key, tex);
  }
  return tex;
}

function glowTexture(): THREE.CanvasTexture {
  return cachedTex('glow', 64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

function mistTexture(): THREE.CanvasTexture {
  return cachedTex('mist', 256, (ctx, s) => {
    const blobs: Array<[number, number, number]> = [
      [0.3, 0.6, 0.42],
      [0.68, 0.55, 0.38],
      [0.5, 0.35, 0.46],
      [0.2, 0.4, 0.3],
      [0.8, 0.7, 0.3],
      [0.5, 0.75, 0.34],
    ];
    for (const [bx, by, br] of blobs) {
      const g = ctx.createRadialGradient(bx * s, by * s, 0, bx * s, by * s, br * s);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }
  });
}

function mandalaTexture(): THREE.CanvasTexture {
  return cachedTex('mandala', 256, (ctx, s) => {
    const c = s / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 3;
    for (const r of [0.46, 0.34, 0.2]) {
      ctx.beginPath();
      ctx.arc(c, c, r * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Radial spokes
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 0.2 * s, c + Math.sin(a) * 0.2 * s);
      ctx.lineTo(c + Math.cos(a) * 0.46 * s, c + Math.sin(a) * 0.46 * s);
      ctx.stroke();
    }
    // Petal ring
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = c + Math.cos(a) * 0.4 * s;
      const py = c + Math.sin(a) * 0.4 * s;
      ctx.beginPath();
      ctx.ellipse(px, py, 0.07 * s, 0.04 * s, a, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Center dot
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(c, c, 0.05 * s, 0, Math.PI * 2);
    ctx.fill();
  });
}

function vortexTexture(): THREE.CanvasTexture {
  return cachedTex('vortex', 256, (ctx, s) => {
    const c = s / 2;
    // Dark core (drawn white-alpha low so additive keeps it faint; rim is bright)
    const core = ctx.createRadialGradient(c, c, 0, c, c, 0.5 * s);
    core.addColorStop(0, 'rgba(255,255,255,0.06)');
    core.addColorStop(0.55, 'rgba(255,255,255,0.12)');
    core.addColorStop(0.82, 'rgba(255,255,255,0.95)');
    core.addColorStop(0.94, 'rgba(255,255,255,0.35)');
    core.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, s, s);
    // Swirl streaks
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      for (let j = 0; j <= 20; j++) {
        const f = j / 20;
        const a = a0 + f * 1.7;
        const r = (0.16 + f * 0.66) * s;
        const x = c + Math.cos(a) * r;
        const y = c + Math.sin(a) * r;
        if (j === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });
}

function hexFloorTexture(): THREE.CanvasTexture {
  return cachedTex('hexfloor', 256, (ctx, s) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    const size = s / 6.5;
    const hexPath = (cx: number, cy: number, r: number) => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.stroke();
    };
    for (let row = -1; row <= 7; row++) {
      for (let col = -1; col <= 7; col++) {
        const cx = col * size * 1.5;
        const cy = row * size * 1.73 + (col % 2 ? size * 0.866 : 0);
        hexPath(cx, cy, size * 0.92);
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Particle / line helpers (single draw call each, additive, depthWrite off)
// ---------------------------------------------------------------------------
interface PointsSys {
  points: THREE.Points;
  pos: Float32Array;
  col: Float32Array;
  n: number;
}

function makePointsSystem(
  n: number,
  size: number,
  color: THREE.Color,
  map: THREE.Texture | null
): PointsSys {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = color.r;
    col[i * 3 + 1] = color.g;
    col[i * 3 + 2] = color.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size,
    map,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return { points, pos, col, n };
}

interface LineSys {
  lines: THREE.LineSegments;
  pos: Float32Array;
  col: Float32Array;
  segs: number;
}

function makeLineSystem(segs: number, color: THREE.Color): LineSys {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(segs * 6);
  const col = new Float32Array(segs * 6);
  for (let i = 0; i < segs * 2; i++) {
    col[i * 3] = color.r;
    col[i * 3 + 1] = color.g;
    col[i * 3 + 2] = color.b;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  return { lines, pos, col, segs };
}

function setSeg(
  sys: LineSys,
  i: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  bright: number,
  color: THREE.Color
): void {
  const p = i * 6;
  sys.pos[p] = x0;
  sys.pos[p + 1] = y0;
  sys.pos[p + 2] = z0;
  sys.pos[p + 3] = x1;
  sys.pos[p + 4] = y1;
  sys.pos[p + 5] = z1;
  const r = color.r * bright;
  const g = color.g * bright;
  const b = color.b * bright;
  sys.col[p] = r;
  sys.col[p + 1] = g;
  sys.col[p + 2] = b;
  sys.col[p + 3] = r;
  sys.col[p + 4] = g;
  sys.col[p + 5] = b;
}

function markUpdated(sys: PointsSys | LineSys): void {
  const geo = 'points' in sys ? sys.points.geometry : sys.lines.geometry;
  geo.attributes.position.needsUpdate = true;
  geo.attributes.color.needsUpdate = true;
}

function setPoint(sys: PointsSys, i: number, x: number, y: number, z: number, bright: number, color: THREE.Color): void {
  const p = i * 3;
  sys.pos[p] = x;
  sys.pos[p + 1] = y;
  sys.pos[p + 2] = z;
  sys.col[p] = color.r * bright;
  sys.col[p + 1] = color.g * bright;
  sys.col[p + 2] = color.b * bright;
}

function basicFloorMat(map: THREE.Texture | null, color: THREE.Color, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function floorPlane(size: number, mat: THREE.MeshBasicMaterial, y: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.y = y;
  mesh.frustumCulled = false;
  return mesh;
}

function ringMesh(inner: number, outer: number, color: THREE.Color, opacity: number, y: number): THREE.Mesh {
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40), mat);
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.y = y;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// Per-style builders: each shape has its own distinct motion.
// Budgets: high <= 120 particles + <= 40 extra draw calls per fighter,
// low = half the particles, no per-frame arc re-randomize, no mist layer.
// ---------------------------------------------------------------------------
interface AuraBuilder {
  roots: THREE.Object3D[];
  layer2: THREE.Object3D | null;
  tick(s: AuraUpdateState, k: number): void;
}

type BuilderFn = (color: THREE.Color, q: AuraQuality) => AuraBuilder;

/** Circuit nodes + rising stepped ticks on a hex-grid floor (digital stutter motion). */
const buildCyberCircuit: BuilderFn = (color, q) => {
  const high = q === 'high';

  const floorMat = basicFloorMat(hexFloorTexture(), color, 0.4);
  const floor = floorPlane(2.0, floorMat, 0.016);

  const nNodes = high ? 60 : 30;
  const nodes = makePointsSystem(nNodes, 0.075, color, glowTexture());
  const nodePhase = new Float32Array(nNodes);
  for (let i = 0; i < nNodes; i++) {
    const ring = i % 3;
    const r = 0.4 + ring * 0.3;
    const a = (i / nNodes) * Math.PI * 6;
    const y = 0.08 + (((i * 37) % 100) / 100) * 1.5;
    setPoint(nodes, i, Math.cos(a) * r, y, Math.sin(a) * r, 1, color);
    nodePhase[i] = (i * 13) % 17;
  }

  const nTicks = high ? 40 : 20;
  const ticks = makeLineSystem(nTicks, color);
  const tickA = new Float32Array(nTicks);
  const tickR = new Float32Array(nTicks);
  const tickSpd = new Float32Array(nTicks);
  const tickPh = new Float32Array(nTicks);
  for (let i = 0; i < nTicks; i++) {
    tickA[i] = (i / nTicks) * Math.PI * 2;
    tickR[i] = 0.5 + (((i * 29) % 100) / 100) * 0.5;
    tickSpd[i] = 0.35 + (((i * 17) % 100) / 100) * 0.5;
    tickPh[i] = ((i * 43) % 100) / 100;
  }

  const layer2Count = high ? 24 : 12;
  const layer2 = makePointsSystem(layer2Count, 0.06, color, glowTexture());
  for (let i = 0; i < layer2.n; i++) {
    const a = (i / layer2.n) * Math.PI * 2;
    setPoint(layer2, i, Math.cos(a) * 1.15, 0.4 + (((i * 31) % 100) / 100) * 1.6, Math.sin(a) * 1.15, 1, color);
  }

  return {
    roots: [floor, nodes.points, ticks.lines],
    layer2: layer2.points,
    tick(s, k) {
      const step = Math.floor(s.t * 6);
      floor.rotation.z = step * 0.18;
      floorMat.opacity = (0.26 + (step % 2) * 0.1) * k;

      // Hard on/off digital flicker (no smooth sine)
      const flash = Math.floor(s.t * 8);
      for (let i = 0; i < nNodes; i++) {
        const on = (flash + nodePhase[i]) % 5 < 3;
        const b = on ? (0.7 + ((flash + i) % 3) * 0.12) * k : 0.05;
        const p = i * 3;
        nodes.col[p] = color.r * b;
        nodes.col[p + 1] = color.g * b;
        nodes.col[p + 2] = color.b * b;
      }
      (nodes.points.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;

      for (let i = 0; i < nTicks; i++) {
        const raw = (s.t * tickSpd[i] + tickPh[i]) % 1;
        const yq = Math.floor(raw * 14) / 14; // stepped rise
        const y = 0.06 + yq * 1.7;
        const x = Math.cos(tickA[i]) * tickR[i];
        const z = Math.sin(tickA[i]) * tickR[i];
        const b = (0.45 + ((flash + i) % 3) * 0.25) * k;
        setSeg(ticks, i, x, y, z, x, y + 0.14, z, b, color);
      }
      markUpdated(ticks);

      if (layer2.points.visible) {
        for (let i = 0; i < layer2.n; i++) {
          const on = (flash + i * 7) % 4 < 2;
          const b = on ? 0.9 * k : 0.05;
          const p = i * 3;
          layer2.col[p] = color.r * b;
          layer2.col[p + 1] = color.g * b;
          layer2.col[p + 2] = color.b * b;
        }
        (layer2.points.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
      }
    },
  };
};

/** Counter-rotating mandala floor rings + two petal rings orbiting opposite ways. */
const buildChakraMandala: BuilderFn = (color, q) => {
  const high = q === 'high';
  const tex = mandalaTexture();

  const mat1 = basicFloorMat(tex, color, 0.85);
  const floor1 = floorPlane(2.1, mat1, 0.016);
  const mat2 = basicFloorMat(tex, color, 0.6);
  const floor2 = floorPlane(1.35, mat2, 0.03);

  const n = high ? 50 : 25;
  const pts = makePointsSystem(n, 0.1, color, glowTexture());
  const pAng = new Float32Array(n);
  const pRad = new Float32Array(n);
  const pY = new Float32Array(n);
  const pSpd = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pAng[i] = (i / n) * Math.PI * 2;
    pRad[i] = 0.6 + (i % 2) * 0.34;
    pY[i] = 0.12 + (i % 3) * 0.26;
    pSpd[i] = 0.45 + (i % 5) * 0.09;
  }

  const mat3 = basicFloorMat(tex, color, 0.5);
  const floor3 = floorPlane(2.6, mat3, 0.012);

  return {
    roots: [floor1, floor2, pts.points],
    layer2: floor3,
    tick(s, k) {
      floor1.rotation.z = s.t * 0.22;
      floor2.rotation.z = -s.t * 0.4; // counter-rotate ✓
      mat1.opacity = (0.78 + Math.sin(s.t * 2) * 0.15) * k;
      mat2.opacity = (0.55 + Math.sin(s.t * 2 + 1.6) * 0.12) * k;
      if (floor3.visible) {
        floor3.rotation.z = s.t * 0.12;
        mat3.opacity = 0.48 * k;
      }
      for (let i = 0; i < n; i++) {
        const dir = i % 2 ? -1 : 1; // opposite orbit directions
        const a = pAng[i] + s.t * pSpd[i] * dir;
        const b = (0.75 + 0.45 * Math.sin(s.t * 2.4 + i)) * k;
        setPoint(pts, i, Math.cos(a) * pRad[i], pY[i], Math.sin(a) * pRad[i], b, color);
      }
      markUpdated(pts);
    },
  };
};

/** Fast-rising swirling flame ticks over a pulsing floor glow. */
const buildEmberFlare: BuilderFn = (color, q) => {
  const high = q === 'high';

  const floorMat = basicFloorMat(glowTexture(), color, 0.65);
  const floor = floorPlane(1.9, floorMat, 0.014);

  const n = high ? 70 : 35;
  const ticks = makeLineSystem(n, color);
  const tAng = new Float32Array(n);
  const tRad = new Float32Array(n);
  const tSpd = new Float32Array(n);
  const tPh = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    tAng[i] = (i / n) * Math.PI * 2;
    tRad[i] = 0.4 + (((i * 23) % 100) / 100) * 0.55;
    tSpd[i] = 0.55 + (((i * 19) % 100) / 100) * 0.65;
    tPh[i] = ((i * 47) % 100) / 100;
  }

  // Soft glow sparks alongside the thin flame lines (adds visual mass)
  const nSparks = high ? 28 : 14;
  const sparks = makePointsSystem(nSparks, 0.09, color, glowTexture());
  const kAng = new Float32Array(nSparks);
  const kRad = new Float32Array(nSparks);
  const kSpd = new Float32Array(nSparks);
  const kPh = new Float32Array(nSparks);
  for (let i = 0; i < nSparks; i++) {
    kAng[i] = (i / nSparks) * Math.PI * 2 + 0.5;
    kRad[i] = 0.35 + (((i * 31) % 100) / 100) * 0.6;
    kSpd[i] = 0.5 + (((i * 13) % 100) / 100) * 0.7;
    kPh[i] = ((i * 59) % 100) / 100;
  }

  const layer2Count = high ? 24 : 12;
  const layer2 = makeLineSystem(layer2Count, color);
  const lAng = new Float32Array(layer2Count);
  const lPh = new Float32Array(layer2Count);
  for (let i = 0; i < layer2Count; i++) {
    lAng[i] = (i / layer2Count) * Math.PI * 2 + 0.3;
    lPh[i] = ((i * 53) % 100) / 100;
  }

  return {
    roots: [floor, ticks.lines, sparks.points],
    layer2: layer2.lines,
    tick(s, k) {
      floorMat.opacity = (0.62 + Math.sin(s.t * 4) * 0.12) * k;

      for (let i = 0; i < n; i++) {
        const raw = (s.t * tSpd[i] + tPh[i]) % 1.35;
        const frac = raw / 1.35;
        const y = 0.05 + raw * 1.35;
        const a = tAng[i] + s.t * 0.5 + raw * 1.4; // swirl while rising
        const x = Math.cos(a) * tRad[i];
        const z = Math.sin(a) * tRad[i];
        const len = 0.2 * (1 - frac * 0.7);
        const b = (1 - frac) * (0.95 + 0.5 * Math.sin(s.t * 11 + tPh[i] * 20)) * k;
        setSeg(ticks, i, x, y, z, x, y + len, z, Math.max(0, b), color);
      }
      markUpdated(ticks);

      for (let i = 0; i < nSparks; i++) {
        const raw = (s.t * kSpd[i] + kPh[i]) % 1.35;
        const frac = raw / 1.35;
        const y = 0.06 + raw * 1.5;
        const a = kAng[i] + s.t * 0.45 + raw * 1.3;
        const b = (1 - frac) * (0.85 + 0.4 * Math.sin(s.t * 9 + kPh[i] * 15)) * k;
        setPoint(sparks, i, Math.cos(a) * kRad[i], y, Math.sin(a) * kRad[i], Math.max(0, b), color);
      }
      markUpdated(sparks);

      if (layer2.lines.visible) {
        for (let i = 0; i < layer2Count; i++) {
          const raw = (s.t * (0.5 + (i % 4) * 0.14) + lPh[i]) % 1.35;
          const frac = raw / 1.35;
          const y = 0.05 + raw * 1.5;
          const a = lAng[i] + s.t * 0.4 + raw * 1.2;
          const x = Math.cos(a) * 1.15;
          const z = Math.sin(a) * 1.15;
          const b = (1 - frac) * 0.8 * k;
          setSeg(layer2, i, x, y, z, x, y + 0.16 * (1 - frac * 0.6), z, Math.max(0, b), color);
        }
        markUpdated(layer2);
      }
    },
  };
};

/** Stroboscopic jagged lightning arcs ringing the body (re-randomized on flash intervals). */
const buildLightningHalo: BuilderFn = (color, q) => {
  const high = q === 'high';
  const nArcs = high ? 48 : 32;
  const PER = 4; // vertices per arc polyline
  const segsPerArc = PER - 1;
  const lines = makeLineSystem(nArcs * segsPerArc, color);
  const mat = lines.lines.material as THREE.LineBasicMaterial;

  const jitter = new Float32Array(nArcs * PER);
  const arcOn = new Uint8Array(nArcs);
  let flashIdx = -1;
  const ringY = 1.0;
  const R = 0.85;

  const layer2Arcs = high ? 24 : 16;
  const layer2 = makeLineSystem(layer2Arcs * segsPerArc, color);
  const jitter2 = new Float32Array(layer2Arcs * PER);
  const arcOn2 = new Uint8Array(layer2Arcs);
  const layer2Mesh = layer2.lines;
  layer2Mesh.rotation.x = 0.55; // tilted companion ring

  const rebuild = (f: number) => {
    for (let i = 0; i < nArcs; i++) {
      for (let v = 0; v < PER; v++) {
        jitter[i * PER + v] = (Math.random() - 0.5) * 0.16;
      }
      arcOn[i] = (f * 17 + i * 29) % 7 < 4 ? 1 : 0;
    }
    for (let i = 0; i < layer2Arcs; i++) {
      for (let v = 0; v < PER; v++) {
        jitter2[i * PER + v] = (Math.random() - 0.5) * 0.14;
      }
      arcOn2[i] = (f * 13 + i * 31) % 6 < 3 ? 1 : 0;
    }
  };

  const writeArcs = (
    sys: LineSys,
    count: number,
    jits: Float32Array,
    ons: Uint8Array,
    yOff: number,
    radius: number,
    rot: number,
    strobe: number,
    k: number
  ) => {
    for (let i = 0; i < count; i++) {
      const a0 = (i / count) * Math.PI * 2 + rot;
      const a1 = ((i + 1) / count) * Math.PI * 2 + rot;
      const on = ons[i];
      const b = on ? strobe * k : 0;
      for (let seg = 0; seg < segsPerArc; seg++) {
        const va = a0 + ((a1 - a0) * seg) / segsPerArc;
        const vb = a0 + ((a1 - a0) * (seg + 1)) / segsPerArc;
        const ja = jits[i * PER + seg];
        const jb = jits[i * PER + seg + 1];
        const ra = radius + ja;
        const rb = radius + jb;
        setSeg(
          sys,
          i * segsPerArc + seg,
          Math.cos(va) * ra, yOff + ja * 0.5, Math.sin(va) * ra,
          Math.cos(vb) * rb, yOff + jb * 0.5, Math.sin(vb) * rb,
          b,
          color
        );
      }
    }
    markUpdated(sys);
  };

  // Ground ring + electric dots give the halo a prominent base (lines alone are 1px thin)
  const floorRing = ringMesh(0.95, 1.1, color, 0.55, 0.014);
  const nDots = high ? 30 : 15;
  const dots = makePointsSystem(nDots, 0.09, color, glowTexture());
  const dAng = new Float32Array(nDots);
  const dR = new Float32Array(nDots);
  for (let i = 0; i < nDots; i++) {
    dAng[i] = (i / nDots) * Math.PI * 2;
    dR[i] = 0.85 + (((i * 23) % 100) / 100) * 0.22;
  }

  return {
    roots: [lines.lines, floorRing, dots.points],
    layer2: layer2Mesh,
    tick(s, k) {
      const interval = high ? 0.1 : 0.45; // low: no per-frame re-randomize
      const f = Math.floor(s.t / interval);
      if (f !== flashIdx) {
        flashIdx = f;
        rebuild(f);
      }
      mat.opacity = Math.min(1, 0.7 + k * 0.3);
      const strobe = (f * 7) % 5 < 3 ? 1 : 0.55;
      const rot = s.t * 0.35;
      writeArcs(lines, nArcs, jitter, arcOn, ringY, R, rot, strobe, k);

      // Flashing ground ring + dots riding the halo
      const ringFlash = (f * 7) % 5 < 3;
      (floorRing.material as THREE.MeshBasicMaterial).opacity = (ringFlash ? 0.6 : 0.28) * k;
      for (let i = 0; i < nDots; i++) {
        const a = dAng[i] + rot;
        const on = (f * 13 + i * 29) % 6 < 3;
        const b = (on ? 1 : 0.18) * k;
        setPoint(
          dots,
          i,
          Math.cos(a) * dR[i],
          ringY + (((i * 17) % 100) / 100) * 0.16 - 0.08,
          Math.sin(a) * dR[i],
          b,
          color
        );
      }
      markUpdated(dots);

      if (layer2Mesh.visible) {
        const strobe2 = (f * 11) % 4 < 2 ? 1 : 0.55;
        writeArcs(layer2, layer2Arcs, jitter2, arcOn2, 0, 1.0, -rot * 0.8, strobe2, k);
      }
    },
  };
};

/** Dark vortex floor with particles spiraling inward and fading at the core. */
const buildVoidRift: BuilderFn = (color, q) => {
  const high = q === 'high';

  const floorMat = basicFloorMat(vortexTexture(), color, 0.95);
  const floor = floorPlane(2.3, floorMat, 0.015);
  const rim = ringMesh(1.02, 1.14, color, 0.9, 0.02);

  const n = high ? 70 : 35;
  const pts = makePointsSystem(n, 0.09, color, glowTexture());
  const sAng = new Float32Array(n);
  const sSpd = new Float32Array(n);
  const sPh = new Float32Array(n);
  const sH = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    sAng[i] = Math.random() * Math.PI * 2;
    sSpd[i] = 0.7 + (((i * 27) % 100) / 100) * 1.1;
    sPh[i] = ((i * 41) % 100) / 100;
    sH[i] = 0.06 + (((i * 13) % 100) / 100) * 0.5;
  }

  const layer2 = ringMesh(1.3, 1.4, color, 0.5, 0.018);

  return {
    roots: [floor, rim, pts.points],
    layer2,
    tick(s, k) {
      floor.rotation.z = -s.t * 0.45;
      floorMat.opacity = (0.9 + Math.sin(s.t * 2.2) * 0.1) * k;
      const rimMat = rim.material as THREE.MeshBasicMaterial;
      rimMat.opacity = (0.78 + Math.sin(s.t * 3) * 0.18) * k;
      rim.rotation.z = s.t * 0.3;
      if (layer2.visible) {
        (layer2.material as THREE.MeshBasicMaterial).opacity = 0.6 * k;
        layer2.rotation.z = -s.t * 0.5;
      }
      for (let i = 0; i < n; i++) {
        const life = (s.t * 0.16 + sPh[i]) % 1;
        const rad = 1.15 - life * 0.97;
        const ang = sAng[i] - s.t * sSpd[i] - life * 2.0; // accelerating inward
        const b = Math.min(1.3, Math.sin(life * Math.PI) * 1.4) * k;
        setPoint(
          pts,
          i,
          Math.cos(ang) * rad,
          sH[i] * (1 - life * 0.5),
          Math.sin(ang) * rad,
          b,
          color
        );
      }
      markUpdated(pts);
    },
  };
};

/** Slow-falling frost dots with a drifting mist layer (mist layer is high-only). */
const buildFrostMist: BuilderFn = (color, q) => {
  const high = q === 'high';

  const hazeMat = basicFloorMat(glowTexture(), color, 0.5);
  const haze = floorPlane(2.1, hazeMat, 0.014);

  const mistMats: THREE.MeshBasicMaterial[] = [];
  const mistPlanes: THREE.Mesh[] = [];
  if (high) {
    for (let i = 0; i < 2; i++) {
      const m = basicFloorMat(mistTexture(), color, 0.34);
      const p = floorPlane(2.6, m, 0.16 + i * 0.22);
      mistMats.push(m);
      mistPlanes.push(p);
    }
  }

  const n = high ? 60 : 30;
  const pts = makePointsSystem(n, 0.085, color, glowTexture());
  const fX = new Float32Array(n);
  const fZ = new Float32Array(n);
  const fSpd = new Float32Array(n);
  const fPh = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 1.05;
    fX[i] = Math.cos(a) * r;
    fZ[i] = Math.sin(a) * r;
    fSpd[i] = 0.5 + (((i * 21) % 100) / 100) * 0.8;
    fPh[i] = ((i * 37) % 100) / 100;
  }

  const layer2Count = high ? 20 : 10;
  const layer2 = makePointsSystem(layer2Count, 0.05, color, glowTexture());
  const l2X = new Float32Array(layer2Count);
  const l2Z = new Float32Array(layer2Count);
  for (let i = 0; i < layer2.n; i++) {
    const a = (i / layer2.n) * Math.PI * 2;
    const r = 1.15 + ((i % 3) * 0.15);
    l2X[i] = Math.cos(a) * r;
    l2Z[i] = Math.sin(a) * r;
    setPoint(layer2, i, l2X[i], 2.0, l2Z[i], 1, color);
  }

  const roots: THREE.Object3D[] = [haze, ...mistPlanes, pts.points];

  return {
    roots,
    layer2: layer2.points,
    tick(s, k) {
      hazeMat.opacity = (0.44 + Math.sin(s.t * 0.8) * 0.08) * k;
      for (let i = 0; i < mistPlanes.length; i++) {
        mistPlanes[i].position.x = Math.sin(s.t * 0.3 + i * 2.1) * 0.14;
        mistPlanes[i].rotation.z = s.t * 0.05 * (i ? -1 : 1);
        mistMats[i].opacity = (0.3 + Math.sin(s.t * 0.7 + i) * 0.08) * k;
      }
      for (let i = 0; i < n; i++) {
        const y = 2.2 - ((s.t * fSpd[i] + fPh[i]) % 2.3); // falling ✓
        const x = fX[i] + Math.sin(s.t * 0.9 + fPh[i] * 6) * 0.12;
        let b = (0.72 + 0.4 * Math.sin(s.t * 3 + fPh[i] * 9)) * k;
        if (y < 0.15) b *= Math.max(0, y / 0.15);
        setPoint(pts, i, x, Math.max(0.02, y), fZ[i], b, color);
      }
      markUpdated(pts);
      if (layer2.points.visible) {
        for (let i = 0; i < layer2.n; i++) {
          const y = 2.3 - ((s.t * 0.4 + i * 0.13) % 2.5);
          const x = l2X[i] + Math.sin(s.t * 0.7 + i) * 0.1;
          const b = (0.6 + 0.4 * Math.sin(s.t * 2 + i)) * k;
          setPoint(layer2, i, x, Math.max(0.02, y), l2Z[i], b, color);
        }
        markUpdated(layer2);
      }
    },
  };
};

const BUILDERS: Record<AuraStyle, BuilderFn> = {
  cyber_circuit: buildCyberCircuit,
  chakra_mandala: buildChakraMandala,
  ember_flare: buildEmberFlare,
  lightning_halo: buildLightningHalo,
  void_rift: buildVoidRift,
  frost_mist: buildFrostMist,
};

/**
 * Creates the per-style aura attached at the fighter's feet.
 * `group` is added to the fighter model group by the caller; ground parts sit
 * at y ~ 0.012-0.03 so they stay flush with the deck.
 */
export function createAura(style: AuraStyle, colorHex: string, quality: AuraQuality, elementHex: string): AuraFx {
  const color = new THREE.Color(colorHex);
  const group = new THREE.Group();

  // Element identity: floor glow + outer ring + motes rising around the body,
  // all tinted with the fighter's element so the character itself reads its element.
  const elemColor = new THREE.Color(elementHex);
  const elemGlowMat = basicFloorMat(glowTexture(), elemColor, 0.4);
  group.add(floorPlane(2.0, elemGlowMat, 0.01));
  const elemRing = ringMesh(1.5, 1.62, elemColor, 0.5, 0.013);
  const elemRingMat = elemRing.material as THREE.MeshBasicMaterial;
  group.add(elemRing);

  const nMotes = quality === 'high' ? 14 : 7;
  const motes = makePointsSystem(nMotes, 0.085, elemColor, glowTexture());
  const mAng = new Float32Array(nMotes);
  const mRad = new Float32Array(nMotes);
  const mSpd = new Float32Array(nMotes);
  const mPh = new Float32Array(nMotes);
  for (let i = 0; i < nMotes; i++) {
    mAng[i] = (i / nMotes) * Math.PI * 2;
    mRad[i] = 0.36 + (((i * 37) % 100) / 100) * 0.3;
    mSpd[i] = 0.3 + (((i * 17) % 100) / 100) * 0.5;
    mPh[i] = ((i * 43) % 100) / 100;
  }
  group.add(motes.points);

  const built = BUILDERS[style](color, quality);
  for (const r of built.roots) group.add(r);
  if (built.layer2) {
    built.layer2.visible = false;
    group.add(built.layer2);
  }

  let lastT = -1;
  let scaleCur = 1;
  let trailZ = 0;

  const update = (s: AuraUpdateState) => {
    const dt = lastT < 0 ? 0.016 : Math.min(0.1, Math.max(0, s.t - lastT));
    lastT = s.t;

    // Intensity by animation state: idle calm, run/dash trail, attack flare,
    // special pulse, awaken boost, damage flicker.
    let target: number;
    switch (s.anim) {
      case 'run': target = 1.0; break;
      case 'dash': target = 1.15; break;
      case 'attack':
      case 'kick': target = s.attackProgress < 0.35 ? 1.5 : 1.0; break;
      case 'special': target = 1.45 + Math.sin(s.t * 9) * 0.35; break;
      case 'walk': target = 0.85; break;
      case 'jump':
      case 'fall': target = 0.9; break;
      case 'block': target = 0.6; break;
      case 'hit': target = 0.5; break;
      case 'crouch': target = 0.65; break;
      case 'victory': target = 1.1; break;
      case 'defeat': target = 0.4; break;
      default: target = 0.7;
    }
    if (s.awake) target *= 1.5;
    if (s.hitFlash > 0.25) target *= 0.35 + Math.abs(Math.sin(s.t * 42)) * 0.65;
    const k = target;

    // Element-tinted floor glow + outer ring pulse + motes around the body
    elemGlowMat.opacity = (0.36 + Math.sin(s.t * 2.6) * 0.1) * k;
    elemRingMat.opacity = (0.5 + Math.sin(s.t * 3.4) * 0.18) * k;
    for (let i = 0; i < nMotes; i++) {
      const y = 0.3 + ((s.t * mSpd[i] + mPh[i]) % 1.6);
      const a = mAng[i] + s.t * 0.5;
      const b = (0.6 + 0.4 * Math.sin(s.t * 2.2 + i * 1.7)) * k;
      setPoint(motes, i, Math.cos(a) * mRad[i], y, Math.sin(a) * mRad[i], b, elemColor);
    }
    markUpdated(motes);

    // Awaken: ~2x size (smoothed) + second layer.
    const scaleTarget = s.awake ? 1.9 : 1;
    scaleCur += (scaleTarget - scaleCur) * Math.min(1, dt * 6);
    group.scale.setScalar(scaleCur);
    if (built.layer2) built.layer2.visible = s.awake;

    // Run/dash: lag the aura opposite the body-forward velocity (trail).
    const trailTarget = -Math.max(-1.6, Math.min(1.6, s.vx)) * 0.07;
    trailZ += (trailTarget - trailZ) * Math.min(1, dt * 8);
    group.position.z = trailZ;

    built.tick(s, k);
  };

  const dispose = () => {
    group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const m = mesh.material;
      if (Array.isArray(m)) m.forEach((x) => x.dispose());
      else if (m) (m as THREE.Material).dispose();
    });
  };

  return { group, update, dispose };
}

// ---------------------------------------------------------------------------
// 2D fallback aura (shared by the 2D battle renderer and preview cards).
// ---------------------------------------------------------------------------
export interface Aura2DOptions {
  t: number;
  x: number;
  y: number;
  scale?: number;
  awake?: boolean;
}

/** Draws the per-style aura in 2D canvas space. Feet at (x, y); body grows upward. */
export function drawAura2D(
  ctx: CanvasRenderingContext2D,
  style: AuraStyle,
  color: string,
  elementColor: string,
  opts: Aura2DOptions
): void {
  const { t, x, y } = opts;
  const scale = (opts.scale ?? 1) * (opts.awake ? 1.7 : 1);
  const k = opts.awake ? 1.4 : 1;
  const baseAlpha = ctx.globalAlpha;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const R = 46;
  const squash = 0.32;

  // Element identity: soft floor glow + outer ring + motes rising around the body
  ctx.fillStyle = elementColor;
  ctx.globalAlpha = baseAlpha * 0.3 * k;
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 1.1, R * 1.1 * squash, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = elementColor;
  ctx.lineWidth = 2;
  ctx.globalAlpha = baseAlpha * 0.55 * k;
  ctx.beginPath();
  ctx.ellipse(0, 0, R * 1.3, R * 1.3 * squash, 0, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const my = -18 - ((t * (9 + i * 2) + i * 31) % 85);
    const mx = Math.cos(t * 0.5 + i * 1.05) * R * 0.5;
    ctx.globalAlpha = baseAlpha * (0.5 + 0.4 * Math.sin(t * 2 + i)) * k;
    ctx.beginPath();
    ctx.arc(mx, my, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  if (style === 'cyber_circuit') {
    const step = Math.floor(t * 8);
    ctx.fillStyle = color;
    for (let i = 0; i < 10; i++) {
      if ((step + i * 3) % 5 >= 3) continue;
      const a = (i / 10) * Math.PI * 2 + Math.floor(t * 6) * 0.18;
      ctx.globalAlpha = baseAlpha * 0.75 * k;
      ctx.fillRect(Math.cos(a) * R - 3, Math.sin(a) * R * squash - 3, 6, 6);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const raw = (t * (0.4 + i * 0.07) + i * 0.37) % 1;
      const yq = Math.floor(raw * 12) / 12;
      const px = Math.cos(i * 1.9) * R * 0.7;
      const py = Math.sin(i * 1.9) * R * 0.7 * squash;
      const yTop = py - yq * 60;
      ctx.globalAlpha = baseAlpha * (1 - yq) * 0.7 * k;
      ctx.beginPath();
      ctx.moveTo(px, yTop);
      ctx.lineTo(px, yTop - 8);
      ctx.stroke();
    }
  } else if (style === 'chakra_mandala') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    const rings: Array<[number, number, number]> = [
      [R, 0.35, 12],
      [R * 0.6, -0.55, 8],
    ];
    for (const [rad, spd, spokes] of rings) {
      ctx.globalAlpha = baseAlpha * 0.55 * k;
      ctx.beginPath();
      ctx.ellipse(0, 0, rad, rad * squash, 0, 0, Math.PI * 2);
      ctx.stroke();
      const rot = t * spd;
      for (let i = 0; i < spokes; i++) {
        const a = rot + (i / spokes) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rad * 0.45, Math.sin(a) * rad * 0.45 * squash);
        ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad * squash);
        ctx.stroke();
      }
    }
  } else if (style === 'ember_flare') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 9; i++) {
      const raw = (t * (0.7 + (i % 4) * 0.2) + i * 0.23) % 1.3;
      const frac = raw / 1.3;
      const a = i * 0.7 + t * 0.4 + raw * 1.2;
      const rr = R * 0.65 + (i % 3) * 6;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr * squash;
      const rise = raw * 55;
      ctx.globalAlpha =
        baseAlpha * Math.max(0, 1 - frac) * (0.55 + 0.3 * Math.sin(t * 11 + i)) * k;
      ctx.beginPath();
      ctx.moveTo(px, py - rise);
      ctx.lineTo(px, py - rise - 9 * (1 - frac * 0.6));
      ctx.stroke();
    }
  } else if (style === 'lightning_halo') {
    const flash = Math.floor(t * (opts.awake ? 12 : 8));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    const pts = 22;
    const hash = (i: number, f: number) => {
      const v = Math.sin(i * 12.9898 + f * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    ctx.globalAlpha = baseAlpha * ((flash % 3) !== 2 ? 0.9 : 0.3) * k;
    ctx.beginPath();
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const rr = R * (0.9 + hash(i, flash) * 0.22);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr * squash;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    if (opts.awake) {
      ctx.globalAlpha = baseAlpha * ((flash % 2) ? 0.8 : 0.25) * k;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = -(i / pts) * Math.PI * 2;
        const rr = R * 0.6 * (0.9 + hash(i + 7, flash) * 0.25);
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr * squash;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (style === 'void_rift') {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = baseAlpha * 0.7 * k;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const f = i / 40;
      const a = -t * 0.7 + f * 2.2 * Math.PI * 2;
      const rr = R * (1 - f * 0.85);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr * squash;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.globalAlpha = baseAlpha * (0.5 + Math.sin(t * 3) * 0.15) * k;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, R * 0.95, R * 0.95 * squash, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // frost_mist
    ctx.fillStyle = color;
    ctx.globalAlpha = baseAlpha * 0.28 * k;
    ctx.beginPath();
    ctx.ellipse(0, 0, R, R * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const yTop = -95;
      const span = 105;
      const yy = yTop + ((t * (12 + (i % 5) * 3) + i * 17) % span);
      const xx = ((i / 12) * 2 - 1) * R * 0.9 + Math.sin(t * 0.9 + i) * 4;
      let a = (0.55 + 0.45 * Math.sin(t * 3 + i * 2)) * k;
      if (yy > -8) a *= Math.max(0, (-8 - yy) / 20 + 1);
      ctx.globalAlpha = baseAlpha * Math.max(0, a);
      ctx.beginPath();
      ctx.arc(xx, yy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
