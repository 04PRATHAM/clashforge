import * as THREE from 'three';
import { ArenaDefinition, DestructibleProp } from '../types/game';
import { createBrushedMetalTexture } from './CharacterTextures';

export const WORLD_SCALE = 0.02;

export function toWorldX(px: number, arenaWidth: number): number {
  return (px - arenaWidth * 0.5) * WORLD_SCALE;
}

export function toWorldY(py: number, groundY: number): number {
  return (groundY - py) * WORLD_SCALE;
}

export class ArenaScene3D {
  public group = new THREE.Group();
  private arena: ArenaDefinition;
  private propMeshes = new Map<string, THREE.Mesh>();
  private animatedRings: THREE.Object3D[] = [];
  private floatingMonoliths: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];
  private hoverCars: Array<{ mesh: THREE.Object3D; speed: number; dir: 1 | -1 }> = [];
  private wallL: THREE.Mesh;
  private wallR: THREE.Mesh;

  constructor(scene: THREE.Scene, arena: ArenaDefinition) {
    this.arena = arena;
    const isCyber = arena.id === 'cyber_rooftop';
    const isSpire = arena.id === 'shattered_spire';

    // Realistic studio backdrop + light atmospheric fog
    const bgHex = isCyber ? 0x0a0c12 : isSpire ? 0x090714 : 0x0c0a10;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.016);

    // 3-Point studio lighting rig — realistic key/fill/rim, no neon wash
    const hemi = new THREE.HemisphereLight(isCyber ? 0x9aa8b8 : isSpire ? 0xa5b4fc : 0xa8a0b0, 0x0b0e17, 0.55);
    this.group.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4e0, 1.6);
    key.position.set(7, 14, 10);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    key.shadow.camera.left = -16;
    key.shadow.camera.right = 16;
    key.shadow.camera.top = 12;
    key.shadow.camera.bottom = -4;
    this.group.add(key);

    // Soft cool rim separates silhouette from background (not neon)
    const rimLight = new THREE.DirectionalLight(
      isCyber ? 0xb8c8ff : isSpire ? 0xc8b6ff : 0xd8c8ff,
      0.5
    );
    rimLight.position.set(-8, 7, -8);
    this.group.add(rimLight);

    // Main 3D Stage Deck (Matte-Brushed Slate / Metal)
    const brushedTex = createBrushedMetalTexture();
    const deckW = arena.width * WORLD_SCALE + 4;
    const deckMat = new THREE.MeshPhysicalMaterial({
      color: isCyber ? 0x0d1526 : isSpire ? 0x131129 : 0x1b0f1c,
      metalness: isCyber ? 0.68 : isSpire ? 0.55 : 0.42,
      roughness: isCyber ? 0.42 : isSpire ? 0.46 : 0.58,
      clearcoat: 0.12,
      roughnessMap: brushedTex,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckW, 1.2, 8.5), deckMat);
    deck.position.set(0, -0.6, 0);
    deck.receiveShadow = true;
    this.group.add(deck);

    // Horizon floor edge strip — subtle, no neon bleed
    const edgeMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x2a3340 : isSpire ? 0x2e2248 : 0x3a2c22,
      emissive: isCyber ? 0x141a22 : isSpire ? 0x1d1333 : 0x241a12,
      emissiveIntensity: 0.22,
      metalness: 0.5,
      roughness: 0.45,
    });
    const frontEdge = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.08, 0.12), edgeMat);
    frontEdge.position.set(0, 0.02, 2.2);
    this.group.add(frontEdge);

    const backEdge = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.08, 0.12), edgeMat);
    backEdge.position.set(0, 0.02, -2.2);
    this.group.add(backEdge);

    // Floor grid seam inlay — subtle, not neon
    const grid = new THREE.GridHelper(
      deckW,
      24,
      isCyber ? 0x2a3340 : isSpire ? 0x2e2248 : 0x3a2c22,
      isCyber ? 0x141a22 : isSpire ? 0x1d1333 : 0x241a12
    );
    grid.position.y = 0.01;
    this.group.add(grid);

    // Architectural 3D Platforms (Hover-Catwalks or Carved Temple Shrines — NO plain floating boxes!)
    for (const plat of arena.platforms) {
      const pw = plat.w * WORLD_SCALE;
      const ph = plat.h * WORLD_SCALE;
      const platGroup = new THREE.Group();
      platGroup.position.set(
        toWorldX(plat.x + plat.w * 0.5, arena.width),
        toWorldY(plat.y + plat.h * 0.5, arena.groundY) - 0.03,
        -0.58
      );

      // Beveled stone/steel architectural deck catching rim light cleanly (recessed behind z = 0.4 fighter plane)
      const bevelShape = new THREE.Shape();
      bevelShape.moveTo(-pw * 0.5, -ph * 0.45);
      bevelShape.lineTo(pw * 0.5, -ph * 0.45);
      bevelShape.lineTo(pw * 0.46, ph * 0.45);
      bevelShape.lineTo(-pw * 0.46, ph * 0.45);
      bevelShape.closePath();
      const topGeo = new THREE.ExtrudeGeometry(bevelShape, {
        depth: 1.05,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 3,
      });
      topGeo.translate(0, 0, -0.525);
      const topDeck = new THREE.Mesh(
        topGeo,
        new THREE.MeshPhysicalMaterial({
          color: isCyber ? 0x11223f : isSpire ? 0x1f143b : 0x2a142d,
          metalness: isCyber ? 0.78 : isSpire ? 0.56 : 0.42,
          roughness: isCyber ? 0.26 : isSpire ? 0.36 : 0.5,
          clearcoat: 0.45,
          clearcoatRoughness: 0.22,
          roughnessMap: brushedTex,
        })
      );
      topDeck.castShadow = true;
      topDeck.receiveShadow = true;
      platGroup.add(topDeck);

      // Glowing rim strip
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(pw + 0.08, ph * 0.35, 1.12),
        edgeMat
      );
      rim.position.y = -ph * 0.15;
      platGroup.add(rim);

      // Tapered architectural underside keel + twin repulsor/rune pylons
      const keel = new THREE.Mesh(
        new THREE.CylinderGeometry(pw * 0.42, pw * 0.24, ph * 1.1, 6),
        new THREE.MeshStandardMaterial({ color: 0x0b0f18, metalness: 0.6, roughness: 0.45 })
      );
      keel.rotation.y = Math.PI / 6;
      keel.position.y = -ph * 0.8;
      platGroup.add(keel);

      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(
          isCyber ? new THREE.ConeGeometry(0.22, 0.45, 8) : new THREE.OctahedronGeometry(0.2),
          edgeMat
        );
        pod.position.set(side * (pw * 0.34), -ph * 1.05, 0);
        if (isCyber) pod.rotation.x = Math.PI;
        platGroup.add(pod);
      }

      this.group.add(platGroup);
    }

    // 3D Jump Pads
    for (const pad of arena.jumpPads) {
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(pad.w * WORLD_SCALE * 0.5, pad.w * WORLD_SCALE * 0.55, 0.18, 16),
        edgeMat
      );
      mesh.position.set(toWorldX(pad.x + pad.w * 0.5, arena.width), 0.09, 0);
      this.group.add(mesh);
    }

    // 3D Destructible Props (chamfered crates / crystal cores / carved temple braziers)
    for (const prop of arena.props) {
      const pw = prop.w * WORLD_SCALE;
      const ph = prop.h * WORLD_SCALE;
      const isCrystal = prop.kind === 'core_crystal';
      const mesh = new THREE.Mesh(
        isCyber || isCrystal
          ? new THREE.OctahedronGeometry(pw * 0.65, 0)
          : new THREE.CylinderGeometry(pw * 0.45, pw * 0.55, ph, 8),
        new THREE.MeshStandardMaterial({
          color: isCrystal ? 0x241447 : isCyber ? 0x172b4d : 0x381928,
          emissive: isCrystal ? 0xc77dff : isCyber ? 0x00f0ff : 0xff6b00,
          emissiveIntensity: isCrystal ? 0.7 : 0.45,
          metalness: 0.6,
          roughness: 0.35,
        })
      );
      const isOnPlatform = prop.y + prop.h < arena.groundY - 5;
      mesh.position.set(
        toWorldX(prop.x + prop.w * 0.5, arena.width),
        toWorldY(prop.y + prop.h * 0.5, arena.groundY),
        isOnPlatform ? -0.45 : 0
      );
      mesh.castShadow = true;
      this.group.add(mesh);
      this.propMeshes.set(prop.id, mesh);
    }

    // Scenic 3D Backdrop
    if (isCyber) {
      this.buildCyberBackdrop();
    } else if (isSpire) {
      this.buildSpireBackdrop();
    } else {
      this.buildTempleBackdrop();
    }

    // 3D Sudden Death Barrier Walls
    const wallMat = new THREE.MeshBasicMaterial({
      color: isCyber ? 0xff1e56 : isSpire ? 0xc77dff : 0xff6b00,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    });
    this.wallL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 14, 6), wallMat);
    this.wallR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 14, 6), wallMat);
    this.wallL.visible = false;
    this.wallR.visible = false;
    this.group.add(this.wallL, this.wallR);

    scene.add(this.group);
  }

  private buildCyberBackdrop(): void {
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x070d1c, metalness: 0.8, roughness: 0.3 });
    const neonMats = [
      new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
      new THREE.MeshBasicMaterial({ color: 0x9d4edd }),
      new THREE.MeshBasicMaterial({ color: 0xff1e56 }),
    ];

    const placements = [
      [-14, 14, -9],
      [-9.5, 18, -12],
      [-5, 12, -14],
      [5.5, 16, -13],
      [10, 19, -11],
      [14.5, 13, -9],
    ];
    placements.forEach(([bx, bh, bz], idx) => {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(3.2, bh, 3.2), bldgMat);
      tower.position.set(bx, bh * 0.5 - 3, bz);
      this.group.add(tower);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 3.3), neonMats[idx % neonMats.length]);
      strip.position.set(bx, bh - 4.2, bz);
      this.group.add(strip);
    });

    // Giant Holographic 3D Cyber-Mandala Portal Rings
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.48 });
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.08, 8, 48), ringMat);
    r1.position.set(0, 5.2, -10.5);
    const r2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.3, 0.06, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x9d4edd, transparent: true, opacity: 0.55 })
    );
    r2.position.set(0, 5.2, -10.3);
    this.group.add(r1, r2);
    this.animatedRings.push(r1, r2);

    // 3D Hover-Traffic Skimmers
    for (let i = 0; i < 6; i++) {
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const car = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.16, 0.38),
        new THREE.MeshBasicMaterial({ color: dir === 1 ? 0x00f0ff : 0xff1e56 })
      );
      car.position.set((i - 3) * 5, 2.8 + i * 1.1, -6 - (i % 3) * 2.5);
      this.group.add(car);
      this.hoverCars.push({ mesh: car, speed: 3.5 + i * 0.9, dir });
    }
  }

  private buildTempleBackdrop(): void {
    // Cosmic Starfield Points
    const starPositions = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 44;
      starPositions[i * 3 + 1] = Math.random() * 18 + 1;
      starPositions[i * 3 + 2] = -14 - Math.random() * 12;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xfff3b0, size: 0.12 })
    );
    this.group.add(stars);

    // Colossal Golden Surya Astrolabe Rings
    const goldRingMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.55 });
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(4.9, 0.09, 8, 48), goldRingMat);
    r1.position.set(0, 5.2, -11);
    const r2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.4, 0.07, 6, 12),
      new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, opacity: 0.6 })
    );
    r2.position.set(0, 5.2, -10.8);
    const sunCore = new THREE.Mesh(
      new THREE.SphereGeometry(1.4, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0x0b0512 })
    );
    sunCore.position.set(0, 5.2, -11.1);
    this.group.add(r1, r2, sunCore);
    this.animatedRings.push(r1, r2);

    // Carved 3D Temple Pillars & Floating Agni Braziers
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1a0d24, metalness: 0.4, roughness: 0.6 });
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xff9e00 });
    for (const px of [-10, -5.5, 5.5, 10]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 10, 8), pillarMat);
      pillar.position.set(px, 4.5, -5.5);
      this.group.add(pillar);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), orbMat);
      orb.position.set(px, 3.8, -4.6);
      this.group.add(orb);
      this.floatingMonoliths.push({ mesh: orb, baseY: 3.8, phase: px });
    }

    // Levitating Runic Monoliths
    for (const [mx, my, mz] of [
      [-8, 5.4, -8.5],
      [-3.5, 6.2, -9.5],
      [3.5, 6.0, -9.5],
      [8, 5.3, -8.5],
    ]) {
      const mono = new THREE.Mesh(new THREE.OctahedronGeometry(0.65), pillarMat);
      mono.scale.set(0.7, 1.8, 0.7);
      mono.position.set(mx, my, mz);
      this.group.add(mono);
      this.floatingMonoliths.push({ mesh: mono, baseY: my, phase: mx * 0.7 });
    }
  }

  private buildSpireBackdrop(): void {
    const starPositions = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 44;
      starPositions[i * 3 + 1] = Math.random() * 18 + 1;
      starPositions[i * 3 + 2] = -14 - Math.random() * 12;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    this.group.add(
      new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xc4b5fd, size: 0.13 }))
    );

    const r1 = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.08, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xc77dff, transparent: true, opacity: 0.5 })
    );
    r1.position.set(0, 5.4, -10.8);
    const r2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.3, 0.07, 6, 8),
      new THREE.MeshBasicMaterial({ color: 0x56cfe1, transparent: true, opacity: 0.55 })
    );
    r2.position.set(0, 5.4, -10.5);
    this.group.add(r1, r2);
    this.animatedRings.push(r1, r2);

    const shardMat = new THREE.MeshPhysicalMaterial({
      color: 0x2a1859,
      emissive: 0x7b2cbf,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.25,
    });
    for (const [mx, my, mz, sy] of [
      [-10.5, 4.2, -7.5, 2.6],
      [-6.2, 6.2, -9.5, 1.9],
      [6.2, 6.0, -9.5, 2.0],
      [10.5, 4.4, -7.5, 2.7],
    ]) {
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), shardMat);
      shard.scale.set(0.65, sy, 0.65);
      shard.position.set(mx, my, mz);
      this.group.add(shard);
      this.floatingMonoliths.push({ mesh: shard, baseY: my, phase: mx * 0.6 });
    }
  }

  public update(time: number, dt: number, activeProps: DestructibleProp[], suddenDeathShrink: number): void {
    this.animatedRings.forEach((ring, idx) => {
      ring.rotation.z = time * (idx % 2 === 0 ? 0.25 : -0.4);
    });

    for (const item of this.floatingMonoliths) {
      item.mesh.position.y = item.baseY + Math.sin(time * 1.6 + item.phase) * 0.32;
      item.mesh.rotation.y = time * 0.5;
    }

    for (const car of this.hoverCars) {
      car.mesh.position.x += car.speed * car.dir * dt;
      if (car.mesh.position.x > 18) car.mesh.position.x = -18;
      if (car.mesh.position.x < -18) car.mesh.position.x = 18;
    }

    for (const prop of activeProps) {
      const mesh = this.propMeshes.get(prop.id);
      if (mesh) mesh.visible = prop.hp > 0;
    }

    if (suddenDeathShrink > 2) {
      this.wallL.visible = true;
      this.wallR.visible = true;
      const offset = suddenDeathShrink * WORLD_SCALE;
      const halfW = this.arena.width * WORLD_SCALE * 0.5;
      this.wallL.position.set(-halfW + offset, 4, 0);
      this.wallR.position.set(halfW - offset, 4, 0);
    } else {
      this.wallL.visible = false;
      this.wallR.visible = false;
    }
  }
}
