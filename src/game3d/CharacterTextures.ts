import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

let cachedBrushedMetalTex: THREE.CanvasTexture | null = null;
let cachedClothWeaveTex: THREE.CanvasTexture | null = null;
let cachedChainmailTex: THREE.CanvasTexture | null = null;
let cachedContactShadowTex: THREE.CanvasTexture | null = null;

/**
 * Procedural battle-worn brushed steel roughness & scratched edge-wear map.
 */
export function createBrushedMetalTexture(): THREE.CanvasTexture {
  if (cachedBrushedMetalTex) return cachedBrushedMetalTex;
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#7c7c7c';
  ctx.fillRect(0, 0, 256, 256);

  // Deterministic pseudo-random grain + battle scratches & subtle crevice wear
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 1200; i++) {
    const shade = 86 + Math.floor(rand() * 78);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(rand() * 256, rand() * 256, 36 + rand() * 88, 1);
  }

  // Diagonal combat blade scratches catching bright specular highlights
  ctx.strokeStyle = 'rgba(235, 240, 248, 0.38)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 48; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 38, y + (rand() - 0.5) * 28);
    ctx.stroke();
  }

  // Subtle rust patina speckles (warm battle-wear, low density)
  for (let i = 0; i < 90; i++) {
    const rust = 96 + Math.floor(rand() * 60);
    ctx.fillStyle = `rgba(${rust},${Math.floor(rust * 0.5)},${Math.floor(rust * 0.32)},0.22)`;
    ctx.fillRect(rand() * 256, rand() * 256, 1 + rand() * 3, 1 + rand() * 2);
  }

  // Edge wear brighter frame + soft crevice AO patina
  ctx.strokeStyle = 'rgba(215, 222, 232, 0.45)';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 250);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedBrushedMetalTex = tex;
  return tex;
}

/**
 * Procedural interlocking dark chainmail texture for articulated joint undersuits
 * at elbows, knees, and waist gaps.
 */
export function createChainmailTexture(): THREE.CanvasTexture {
  if (cachedChainmailTex) return cachedChainmailTex;
  const [canvas, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#12151e';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 4; y < 128; y += 10) {
    for (let x = 4; x < 128; x += 12) {
      const off = ((y / 10) % 2) * 6;
      ctx.strokeStyle = '#5d677a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + off, y, 4.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#07090d';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x + off, y + 1, 2.8, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  cachedChainmailTex = tex;
  return tex;
}

/**
 * Procedural woven fabric / ballistic armor micro-bump map.
 */
export function createClothWeaveTexture(): THREE.CanvasTexture {
  if (cachedClothWeaveTex) return cachedClothWeaveTex;
  const [canvas, ctx] = createCanvas(128, 128);
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      const alt = ((x + y) / 4) % 2 === 0;
      ctx.fillStyle = alt ? '#9e9e9e' : '#585858';
      ctx.fillRect(x, y, 3, 2);
      ctx.fillStyle = alt ? '#626262' : '#909090';
      ctx.fillRect(x, y + 2, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  cachedClothWeaveTex = tex;
  return tex;
}

/**
 * Soft radial ground contact shadow texture (depthWrite: false).
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const [canvas, ctx] = createCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.42)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.12)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  cachedContactShadowTex = tex;
  return tex;
}

export function createArmorClothTexture(
  primaryHex: string,
  secondaryHex: string,
  glowHex: string
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);

  // Dark obsidian/charcoal armor base blended with primary color & soft top-to-bottom AO
  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, '#10141e');
  baseGrad.addColorStop(0.28, primaryHex);
  baseGrad.addColorStop(0.75, '#161b26');
  baseGrad.addColorStop(1, '#090c12');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Hand-painted diamond quilted armor weave + dark seam AO (like Hades / SF concept art)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 2.5;
  for (let i = -256; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + 256, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let i = -254; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  // Painted plate edge shadows & specular highlight trim bands
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 238, 256, 18);

  // Carved molten-gold / neon-rune border trim
  ctx.strokeStyle = secondaryHex;
  ctx.lineWidth = 3;
  for (const y of [22, 234]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 32) {
      ctx.lineTo(x + 16, y + (y < 128 ? 7 : -7));
      ctx.lineTo(x + 32, y);
    }
    ctx.stroke();
  }

  // Subtle carved rune seam around plate border
  ctx.strokeStyle = glowHex;
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(10, 36, 236, 184);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type FaceMaskStyle =
  | 'human_warrior'
  | 'masked_nomad'
  | 'cyber_visor'
  | 'armored_helm'
  | 'asura_mask'
  | 'single_eye_visor'
  | 'cyclops_helm'
  | 'hooded_single_eye'
  | 'half_mask_single_eye';

export type ArmorVeinPattern = 'circuit' | 'war_markings' | 'kavacha' | 'wraps';
export type CapeTrimPattern = 'geometric' | 'mandala' | 'crimson_band' | 'tactical' | 'arcane';

const metalTexCache = new Map<string, THREE.CanvasTexture>();
const capeTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Weathered brushed metal/armor plate texture with crisp ink-line panel seams,
 * directional scratches, edge wear, and recessed crevice grime.
 */
export function createWeatheredMetalTexture(
  baseHex: string,
  accentHex: string
): THREE.CanvasTexture {
  const key = `${baseHex}_${accentHex}`;
  const hit = metalTexCache.get(key);
  if (hit) return hit;

  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(0.5, '#252830');
  grad.addColorStop(1, '#101217');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Brushed directional grain & weathered grime patches
  for (let i = 0; i < 650; i++) {
    const shade = 20 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgba(${shade},${shade},${shade + 4},0.22)`;
    ctx.fillRect(rand() * 256, rand() * 256, 18 + rand() * 64, 1.5);
  }

  // Ink-line panel seams + rivets
  ctx.strokeStyle = 'rgba(4, 5, 8, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(10, 10, 236, 236);
  ctx.beginPath();
  ctx.moveTo(10, 92);
  ctx.lineTo(105, 92);
  ctx.lineTo(128, 114);
  ctx.lineTo(246, 114);
  ctx.moveTo(10, 188);
  ctx.lineTo(246, 188);
  ctx.stroke();

  // Accent bevel strip + worn edge highlights
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 16, 224, 224);
  ctx.globalAlpha = 1;

  // Metallic edge scratches
  ctx.strokeStyle = 'rgba(220, 228, 240, 0.34)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 36; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 34, y + (rand() - 0.5) * 20);
    ctx.stroke();
  }

  // Rivets along top/bottom seams
  ctx.fillStyle = accentHex;
  for (const rx of [26, 78, 178, 230]) {
    for (const ry of [24, 232]) {
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  metalTexCache.set(key, tex);
  return tex;
}

/**
 * Weathered cloth texture for capes, scarves, and sashes with painted border trim patterns.
 */
export function createCapeTrimTexture(
  clothHex: string,
  trimHex: string,
  pattern: CapeTrimPattern
): THREE.CanvasTexture {
  const key = `${clothHex}_${trimHex}_${pattern}`;
  const hit = capeTexCache.get(key);
  if (hit) return hit;

  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, clothHex);
  grad.addColorStop(0.75, clothHex);
  grad.addColorStop(1, '#090a0e'); // weathered mud/soot hem darkening
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Coarse fabric crosshatch weave
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.lineWidth = 1.2;
  for (let y = 0; y < 256; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x < 256; x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Painted trim border pattern (matches Image 1 geometric trim & Image 2 borders)
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 3;
  if (pattern === 'geometric') {
    ctx.strokeRect(12, 12, 232, 232);
    ctx.beginPath();
    for (let x = 16; x < 240; x += 28) {
      ctx.moveTo(x, 224);
      ctx.lineTo(x + 14, 206);
      ctx.lineTo(x + 28, 224);
    }
    ctx.stroke();
  } else if (pattern === 'mandala') {
    ctx.strokeRect(14, 14, 228, 228);
    ctx.beginPath();
    ctx.arc(128, 128, 46, 0, Math.PI * 2);
    ctx.arc(128, 128, 24, 0, Math.PI * 2);
    ctx.stroke();
  } else if (pattern === 'crimson_band') {
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, 212, 256, 16);
    ctx.strokeStyle = '#07080c';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 212, 252, 16);
  } else if (pattern === 'arcane') {
    ctx.strokeRect(14, 14, 228, 228);
    for (let y = 40; y <= 216; y += 44) {
      ctx.beginPath();
      ctx.moveTo(128, y - 10);
      ctx.lineTo(140, y);
      ctx.lineTo(128, y + 10);
      ctx.lineTo(116, y);
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    // tactical stripe + stencil lines
    ctx.fillStyle = trimHex;
    ctx.fillRect(18, 198, 220, 8);
    ctx.fillRect(18, 214, 140, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  capeTexCache.set(key, tex);
  return tex;
}

/**
 * Procedural emissive vein mask for PBR armor & bodysuits (glowing circuits,
 * Asura war markings, Maharathi kavacha runes, or Kalari stealth wraps).
 */
export function createArmorVeinEmissiveTexture(
  glowHex: string,
  pattern: ArmorVeinPattern
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = glowHex;
  ctx.fillStyle = glowHex;
  ctx.lineWidth = 3;

  if (pattern === 'war_markings') {
    // Fierce Asura branching plasma war veins & chest/limb claw glyphs
    for (let y = 26; y <= 230; y += 52) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(86, y + 18);
      ctx.lineTo(128, y - 6);
      ctx.lineTo(170, y + 18);
      ctx.lineTo(240, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(128, 12);
    ctx.lineTo(116, 128);
    ctx.lineTo(128, 244);
    ctx.lineTo(140, 128);
    ctx.closePath();
    ctx.stroke();
  } else if (pattern === 'kavacha') {
    // Sacred Maharathi / Arcane mandala filigree & armor trim veins
    ctx.strokeRect(20, 20, 216, 216);
    ctx.beginPath();
    ctx.arc(128, 128, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(128, 44);
    ctx.lineTo(192, 128);
    ctx.lineTo(128, 212);
    ctx.lineTo(64, 128);
    ctx.closePath();
    ctx.stroke();
  } else if (pattern === 'wraps') {
    // Sleek angled cyber-shinobi strap seams
    ctx.lineWidth = 2.5;
    for (let i = -128; i < 384; i += 44) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 128, 256);
      ctx.stroke();
    }
  } else {
    // Hexagonal / cyber circuit conduits for heavy armor & mecha frames
    ctx.strokeRect(18, 36, 220, 184);
    for (const y of [68, 128, 188]) {
      ctx.beginPath();
      ctx.moveTo(18, y);
      ctx.lineTo(84, y);
      ctx.lineTo(106, y - 14);
      ctx.lineTo(150, y - 14);
      ctx.lineTo(172, y);
      ctx.lineTo(238, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(128, y - 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFaceMaskTexture(
  skinOrArmorHex: string,
  visorHex: string,
  style: FaceMaskStyle
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);

  if (
    style === 'human_warrior' ||
    style === 'masked_nomad' ||
    style === 'hooded_single_eye' ||
    style === 'half_mask_single_eye'
  ) {
    // Concept-art warm/slate skin shading
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#9a8474');
    grad.addColorStop(0.65, '#7e6a5c');
    grad.addColorStop(1, '#58493f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Brow & cheek shadow planes
    ctx.fillStyle = 'rgba(20, 14, 12, 0.35)';
    ctx.fillRect(38, 72, 180, 26);
    ctx.fillRect(114, 92, 28, 46); // nose bridge shadow

    // Fierce narrow eyes
    ctx.fillStyle = '#0c0c10';
    ctx.fillRect(62, 84, 42, 12);
    ctx.fillRect(152, 84, 42, 12);
    ctx.fillStyle = visorHex;
    ctx.fillRect(74, 87, 18, 6);
    ctx.fillRect(164, 87, 18, 6);

    if (style === 'masked_nomad' || style === 'hooded_single_eye' || style === 'half_mask_single_eye') {
      // Lower face cloth mask wrap
      ctx.fillStyle = '#14171f';
      ctx.beginPath();
      ctx.moveTo(0, 122);
      ctx.lineTo(128, 110);
      ctx.lineTo(256, 122);
      ctx.lineTo(256, 256);
      ctx.lineTo(0, 256);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      for (let y = 144; y < 240; y += 22) {
        ctx.beginPath();
        ctx.moveTo(16, y);
        ctx.lineTo(240, y + 10);
        ctx.stroke();
      }
      if (style === 'hooded_single_eye' || style === 'half_mask_single_eye') {
        // Asymmetric shadow/plate covering the right half of face, leaving ONE glowing eye
        ctx.fillStyle = '#0d0f14';
        ctx.fillRect(0, 62, 132, 74);
        ctx.fillStyle = visorHex;
        ctx.fillRect(156, 84, 34, 9);
      }
    } else {
      // Sculpted beard / jaw shadow (Warrior Prince style)
      ctx.fillStyle = '#18181f';
      ctx.beginPath();
      ctx.moveTo(30, 145);
      ctx.quadraticCurveTo(128, 175, 226, 145);
      ctx.lineTo(256, 256);
      ctx.lineTo(0, 256);
      ctx.closePath();
      ctx.fill();
    }
  } else if (style === 'single_eye_visor' || style === 'cyclops_helm') {
    // Dark obsidian/iron helmet plate with ink-line panel seams + SINGLE asymmetric glowing eye slit
    ctx.fillStyle = skinOrArmorHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#050608';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, 220, 220);
    ctx.fillStyle = '#07090e';
    ctx.fillRect(36, 74, 184, 46);
    ctx.fillStyle = visorHex;
    if (style === 'cyclops_helm') {
      // Heavy horizontal single-eye cyclops slit offset slightly right
      ctx.fillRect(88, 89, 108, 12);
    } else {
      // Sharp asymmetric single-eye tactical optic slit
      ctx.fillRect(142, 87, 52, 14);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(46, 92, 68, 4);
    }
  } else if (style === 'asura_mask') {
    // Dark-metallic Asura demon war mask with glowing third-eye & fangs
    ctx.fillStyle = '#17131d';
    ctx.fillRect(0, 0, 256, 256);
    // Glowing fierce angled eyes + third eye mark
    ctx.fillStyle = '#07050a';
    ctx.fillRect(42, 72, 172, 38);
    ctx.fillStyle = visorHex;
    ctx.beginPath();
    ctx.moveTo(56, 84);
    ctx.lineTo(108, 96);
    ctx.lineTo(58, 102);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(200, 84);
    ctx.lineTo(148, 96);
    ctx.lineTo(198, 102);
    ctx.closePath();
    ctx.fill();
    // Third-eye diamond
    ctx.beginPath();
    ctx.moveTo(128, 42);
    ctx.lineTo(138, 60);
    ctx.lineTo(128, 76);
    ctx.lineTo(118, 60);
    ctx.closePath();
    ctx.fill();
    // Sharp metallic jaw fangs
    ctx.fillStyle = '#d4d8e2';
    ctx.beginPath();
    ctx.moveTo(80, 198);
    ctx.lineTo(94, 154);
    ctx.lineTo(108, 198);
    ctx.moveTo(148, 198);
    ctx.lineTo(162, 154);
    ctx.lineTo(176, 198);
    ctx.fill();
  } else {
    // Khroma / ArtKreed dark armored helmet plate with glowing visor slit
    ctx.fillStyle = skinOrArmorHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#07090f';
    ctx.fillRect(36, 74, 184, 48);
    ctx.fillStyle = visorHex;
    ctx.fillRect(54, 92, 148, 12);
    // Panel seam lines
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, 208, 208);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Emissive mask so ONLY eyes / cyber visors trigger selective bloom.
 */
export function createFaceEmissiveTexture(
  visorHex: string,
  style: FaceMaskStyle
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = visorHex;
  if (style === 'hooded_single_eye' || style === 'half_mask_single_eye') {
    ctx.fillRect(156, 84, 34, 9);
  } else if (style === 'single_eye_visor') {
    ctx.fillRect(142, 87, 52, 14);
  } else if (style === 'cyclops_helm') {
    ctx.fillRect(88, 89, 108, 12);
  } else if (style === 'human_warrior' || style === 'masked_nomad') {
    ctx.fillRect(74, 87, 18, 6);
    ctx.fillRect(164, 87, 18, 6);
  } else if (style === 'asura_mask') {
    ctx.beginPath();
    ctx.moveTo(56, 84);
    ctx.lineTo(108, 96);
    ctx.lineTo(58, 102);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(200, 84);
    ctx.lineTo(148, 96);
    ctx.lineTo(198, 102);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(128, 42);
    ctx.lineTo(138, 60);
    ctx.lineTo(128, 76);
    ctx.lineTo(118, 60);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(54, 92, 148, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
