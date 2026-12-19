import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { WEAPONS } from '../data/weapons';
import { EngineRenderSnapshot } from '../game/GameEngine';
import { ArenaScene3D, toWorldX, toWorldY, WORLD_SCALE } from './ArenaScene3D';
import { FighterModel3D } from './FighterModel3D';

export class BattleRenderer3D {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private envTexture: THREE.Texture;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private arena3d: ArenaScene3D;
  private p1Model: FighterModel3D;
  private p2Model: FighterModel3D;

  private projMeshes = new Map<string, THREE.Object3D>();
  private tetherMeshes = new Map<string, THREE.Object3D>(); // segmented chain groups or lines
  private chakramTrails = new Map<string, THREE.Line>(); // glowing light-trail ribbon behind the chakram
  private zoneMeshes = new Map<string, THREE.Object3D>();
  private fxMeshes: Array<{ mesh: THREE.Object3D; life: number; maxLife: number }> = [];
  private ringPool: THREE.Mesh[] = [];
  private arcGroup = new THREE.Group();
  private particlePool: THREE.Points;
  private particlePositions: Float32Array;
  private particleColors: Float32Array;
  private lastElapsed = 0;
  private dashTrailTick = 0;
  private rendererSize: { w: number; h: number };
  private camCurX = 0;
  private camCurY = 3.2;
  private camCurZ = 15.5;

  constructor(canvas: HTMLCanvasElement, snap: { arena: EngineRenderSnapshot['arena']; p1Build: EngineRenderSnapshot['p1']['build']; p2Build: EngineRenderSnapshot['p2']['build']; inkOutline?: boolean; auraQuality?: 'low' | 'high' }, viewport: { w: number; h: number } = { w: 1200, h: 675 }) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(viewport.w, viewport.h, false);
    this.renderer.shadowMap.enabled = true;
    this.    renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.9;

    this.scene = new THREE.Scene();
    // Procedural Studio Reflections (RoomEnvironment IBL) calibrated to prevent specular washout
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.55;
    pmremGenerator.dispose();

    const aspect = Math.max(0.25, viewport.w / Math.max(1, viewport.h));
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 180);
    // Compute distance so the full arena width (minX..maxX) and jump ceiling fit inside viewport.
    const dist = this.computeScreenFitDistance(aspect, snap.arena.width);
    this.camCurY = 3.8;
    this.camCurZ = dist;
    this.camera.position.set(0, this.camCurY, dist);
    this.camera.lookAt(0, 2.7, 0);
    this.rendererSize = { w: viewport.w, h: viewport.h };

    this.arena3d = new ArenaScene3D(this.scene, snap.arena);
    this.p1Model = new FighterModel3D(snap.p1Build, { inkOutline: snap.inkOutline, auraQuality: snap.auraQuality });
    this.p2Model = new FighterModel3D(snap.p2Build, { inkOutline: snap.inkOutline, auraQuality: snap.auraQuality });
    this.scene.add(this.p1Model.group, this.p2Model.group);

    // Tight Selective Post-Processing Bloom (high threshold 1.25 so only crisp cores glow)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(viewport.w, viewport.h),
      0.18, // tight subtle strength
      0.22, // tight radius
      1.25  // strict HDR threshold
    );
    this.composer.addPass(bloomPass);
    this.composer.addPass(new OutputPass());

    // 3D Particle Point Cloud for sparks/bursts
    const maxPts = 220;
    this.particlePositions = new Float32Array(maxPts * 3);
    this.particleColors = new Float32Array(maxPts * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    this.particlePool = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, opacity: 0.9 })
    );
    this.particlePool.frustumCulled = false;
    this.scene.add(this.particlePool);

    // Pooled 3D Expanding Impact Shockwave Rings (zero per-frame mesh allocation)
    const ringGeo = new THREE.TorusGeometry(1, 0.042, 8, 32);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const m = new THREE.Mesh(ringGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.ringPool.push(m);
    }

    this.scene.add(this.arcGroup);
  }

  /** Compute camera distance ensuring 100% of arena width and jump ceiling stay in view. */
  private computeScreenFitDistance(aspect: number, arenaWidth: number): number {
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const safeAspect = Math.max(0.25, aspect);
    const halfStageW = arenaWidth * 0.5 * WORLD_SCALE + 0.9;
    const halfStageH = 5.8;
    const distH = halfStageW / (tanHalfV * safeAspect);
    const distV = halfStageH / tanHalfV;
    return Math.max(distH, distV) * 1.04;
  }

  /** Handle mount + resize / orientation change: keep canvas, composer & camera aspect in sync. */
  public resize(w: number, h: number): void {
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    const aspect = Math.max(0.01, w / Math.max(1, h));
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.rendererSize = { w, h };
  }

  public renderFrame(snap: EngineRenderSnapshot): void {
    const dt = Math.max(0.001, Math.min(0.05, snap.elapsed - this.lastElapsed));
    this.lastElapsed = snap.elapsed;

    const { arena, p1, p2, camX, camY, camZoom: _camZoom, effects } = snap;
    this.arena3d.update(snap.elapsed, dt, snap.props, snap.suddenDeathShrink);

    // Update 3D Fighters
    for (const [f, model] of [
      [p1, this.p1Model],
      [p2, this.p2Model],
    ] as const) {
      const weapon = WEAPONS[f.build.weapon];
      let attackProgress = 0;
      if (f.attackPhase === 'windup') {
        attackProgress = 0.3 * (1 - f.attackTimer / Math.max(0.01, weapon.windup));
      } else if (f.attackPhase === 'active') {
        attackProgress = 0.3 + 0.4 * (1 - f.attackTimer / Math.max(0.01, weapon.active));
      } else if (f.attackPhase === 'recovery') {
        attackProgress = 0.7 + 0.3 * (1 - f.attackTimer / Math.max(0.01, weapon.recovery));
      }

      model.updatePose({
        x: toWorldX(f.x, arena.width),
        y: toWorldY(f.y, arena.groundY),
        facing: f.facing,
        anim: f.anim,
        animTime: f.animTime,
        attackProgress,
        attackPhase: f.attackPhase,
        attackVariant: f.attackVariant,
        awakening: f.awakeningTimer > 0,
        hitFlash: f.hitFlash,
        blocking: f.blocking,
        counterStance: f.counterStanceTimer > 0,
        grounded: f.grounded,
      });
      model.syncVFX(dt);
    }

    // Dash 3D Speed Streaks
    this.dashTrailTick += dt;
    if (this.dashTrailTick >= 0.045) {
      this.dashTrailTick = 0;
      for (const f of [p1, p2]) {
        if (f.anim === 'dash') {
          const streakGeo = new THREE.ConeGeometry(0.14, 1.35, 6);
          const streakMat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
          });
          const streak = new THREE.Mesh(streakGeo, streakMat);
          streak.position.set(
            toWorldX(f.x, arena.width),
            toWorldY(f.y, arena.groundY) + 0.9 + (Math.random() - 0.5) * 0.6,
            (Math.random() - 0.5) * 0.4
          );
          streak.rotation.z = f.facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
          this.scene.add(streak);
          this.fxMeshes.push({ mesh: streak, life: 0.18, maxLife: 0.18 });
        }
      }
    }

    for (let i = this.fxMeshes.length - 1; i >= 0; i--) {
      const item = this.fxMeshes[i];
      item.life -= dt;
      if (item.life <= 0) {
        this.scene.remove(item.mesh);
        if (item.mesh instanceof THREE.Mesh) {
          item.mesh.geometry.dispose();
          (item.mesh.material as THREE.Material).dispose();
        }
        this.fxMeshes.splice(i, 1);
      } else if (item.mesh instanceof THREE.Mesh) {
        (item.mesh.material as THREE.MeshBasicMaterial).opacity = (item.life / item.maxLife) * 0.55;
      }
    }

    // Sync Multi-Layer 3D Projectiles & Grappling Chain Tethers
    const activeProjIds = new Set<string>();
    for (const p of snap.projectiles) {
      activeProjIds.add(p.id);
      let mesh = this.projMeshes.get(p.id);
      if (!mesh) {
        const mat = new THREE.MeshPhysicalMaterial({
          color: 0xffffff,
          emissive: new THREE.Color(p.color),
          emissiveIntensity: 1.65,
          roughness: 0.18,
        });
        if (p.kind === 'chakram') {
          const grp = new THREE.Group();
          grp.add(
            new THREE.Mesh(
              new THREE.TorusGeometry(0.45, 0.065, 8, 28),
              new THREE.MeshPhysicalMaterial({ color: 0xffd166, emissive: 0xff9e00, emissiveIntensity: 1.55, metalness: 0.8 })
            ),
            new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 8), mat)
          );
          // Radial spoke marks so the in-plane spin reads as a spinning disc
          for (let s = 0; s < 3; s++) {
            const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 0.03), mat);
            const ang = (s * Math.PI * 2) / 3;
            spoke.position.set(Math.cos(ang) * 0.16, Math.sin(ang) * 0.16, 0);
            spoke.rotation.z = ang;
            grp.add(spoke);
          }
          mesh = grp;
        } else if (p.kind === 'brahmastra') {
          const grp = new THREE.Group();
          const core = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.9, 12), mat);
          core.rotation.z = Math.PI * 0.5;
          const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 6, 20), mat);
          halo1.rotation.y = Math.PI * 0.5;
          const halo2 = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 6, 20), mat);
          halo2.rotation.y = Math.PI * 0.5;
          halo2.position.x = -1.2;
          grp.add(core, halo1, halo2);
          mesh = grp;
        } else if (p.kind === 'arrow') {
          const grp = new THREE.Group();
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 6), mat);
          tip.rotation.z = p.vx >= 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
          const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), mat);
          tail.rotation.z = Math.PI * 0.5;
          tail.position.x = p.vx >= 0 ? -0.45 : 0.45;
          grp.add(tip, tail);
          mesh = grp;
        } else if (p.kind === 'chain_hook') {
          const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat);
          mesh = tip;
        } else if (p.kind === 'railgun_beam') {
          const spanW = arena.width * WORLD_SCALE;
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, spanW, 10), mat);
          beam.rotation.z = Math.PI * 0.5;
          mesh = beam;
        } else if (p.kind === 'shockwave') {
          const waveGrp = new THREE.Group();
          const arch = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.11, 8, 18, Math.PI), mat);
          const coreRing = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.82, 6), mat);
          coreRing.rotation.z = p.vx >= 0 ? -Math.PI * 0.35 : Math.PI * 0.35;
          waveGrp.add(arch, coreRing);
          mesh = waveGrp;
        } else {
          const grp = new THREE.Group();
          grp.add(
            new THREE.Mesh(new THREE.SphereGeometry(p.radius * WORLD_SCALE * 1.15, 12, 12), mat),
            new THREE.Mesh(new THREE.TorusGeometry(p.radius * WORLD_SCALE * 1.75, 0.04, 6, 18), mat)
          );
          mesh = grp;
        }
        this.scene.add(mesh);
        this.projMeshes.set(p.id, mesh);
      }
      const wx = p.kind === 'railgun_beam' ? 0 : toWorldX(p.x, arena.width);
      const wy = toWorldY(p.y, arena.groundY);
      mesh.position.set(wx, wy, 0);
      if (p.kind === 'chakram') {
        mesh.rotation.z = snap.elapsed * 20;
        // Glowing light-trail ribbon behind the chakram (tapering, additive)
        let trail = this.chakramTrails.get(p.id);
        if (!trail) {
          const tGeo = new THREE.BufferGeometry();
          const tMat = new THREE.LineBasicMaterial({
            color: new THREE.Color(p.color),
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          trail = new THREE.Line(tGeo, tMat);
          trail.frustumCulled = false;
          this.scene.add(trail);
          this.chakramTrails.set(p.id, trail);
        }
        const pts = p.trail.map((pt) => new THREE.Vector3(toWorldX(pt.x, arena.width), toWorldY(pt.y, arena.groundY), 0.05));
        if (pts.length > 1) {
          const prevGeo = trail.geometry;
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          (trail.material as THREE.LineBasicMaterial).color.set(p.color);
          trail.geometry = geo;
          prevGeo.dispose();
          trail.visible = true;
        } else {
          trail.visible = false;
        }
      } else if (p.kind === 'brahmastra') {
        mesh.rotation.x = snap.elapsed * 14;
      } else if (p.kind !== 'arrow' && p.kind !== 'railgun_beam' && p.kind !== 'shockwave') {
        mesh.rotation.x += dt * 7;
        mesh.rotation.y += dt * 11;
      }

      if (p.kind === 'chain_hook' && p.originX !== undefined && p.originY !== undefined) {
        let line = this.tetherMeshes.get(p.id);
        const origin = new THREE.Vector3(toWorldX(p.originX, arena.width), toWorldY(p.originY, arena.groundY), 0);
        const dest = new THREE.Vector3(wx, wy, 0);
        const dist = origin.distanceTo(dest);
        const dir = new THREE.Vector3().subVectors(dest, origin).normalize();
        if (!line) {
          const grp = new THREE.Group();
          const linkCount = Math.max(6, Math.floor(dist * 6));
          const linkGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.18, 6);
          const linkMat = new THREE.MeshBasicMaterial({
            color: new THREE.Color(p.color),
            transparent: true,
            opacity: 0.85,
          });
          const links: THREE.Mesh[] = [];
          for (let i = 0; i < linkCount; i++) {
            const link = new THREE.Mesh(linkGeo, linkMat);
            link.position.set(i / linkCount * dist, 0, 0);
            link.rotation.z = Math.PI * 0.5;
            grp.add(link);
            links.push(link);
          }
          // Glowing hook head at the end
          const hook = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({
            color: new THREE.Color(p.color),
            transparent: true,
            opacity: 0.9,
          }));
          hook.position.set(dist, 0, 0);
          grp.add(hook);
          (grp as any).userData = { links, hook, linkCount, dist };
          line = grp;
          this.scene.add(line);
          this.tetherMeshes.set(p.id, line);
        }
        if (!line) continue;
        const data = (line as any).userData as { links: THREE.Mesh[]; hook: THREE.Mesh; linkCount: number; dist: number };
        data.dist = dist;
        // Position chain along origin->dest and stretch links evenly along the live span
        line.position.copy(origin);
        line.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
        data.hook.position.set(dist, 0, 0);
        const visible = dist > 0.2;
        for (let idx = 0; idx < data.links.length; idx++) {
          const link = data.links[idx];
          link.position.set((idx / Math.max(1, data.links.length)) * dist, 0, 0);
          link.visible = visible;
        }
        data.hook.visible = visible;
      }
    }
    for (const [id, mesh] of this.projMeshes.entries()) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(mesh);
        this.disposeObject3D(mesh);
        this.projMeshes.delete(id);
        // Dispose chakram light-trail ribbon
        const trail = this.chakramTrails.get(id);
        if (trail) {
          this.scene.remove(trail);
          trail.geometry.dispose();
          (trail.material as THREE.Material).dispose();
          this.chakramTrails.delete(id);
        }
      }
    }
    for (const [id, line] of this.tetherMeshes.entries()) {
      if (!activeProjIds.has(id)) {
        this.scene.remove(line);
        if (line instanceof THREE.Group) {
          line.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              child.geometry.dispose();
              (child.material as THREE.Material).dispose();
            }
          });
        } else {
          if (line instanceof THREE.Mesh) {
            line.geometry.dispose();
            (line.material as THREE.Material).dispose();
          }
        }
        this.tetherMeshes.delete(id);
      }
    }

    // Sync 3D Arena Zones (Gravity Well / Maya Clones)
    const activeZoneIds = new Set<string>();
    for (const z of snap.zones) {
      activeZoneIds.add(z.id);
      let mesh = this.zoneMeshes.get(z.id);
      if (!mesh) {
        if (z.kind === 'gravity_well') {
          // Chakra Domain mandala wheel behind the warrior: outer + inner rings
          const grp = new THREE.Group();
          const outer = new THREE.Mesh(
            new THREE.RingGeometry(z.radius * WORLD_SCALE * 0.92, z.radius * WORLD_SCALE * 1.0, 16),
            new THREE.MeshBasicMaterial({ color: z.color, transparent: true, side: THREE.DoubleSide, opacity: 0.5 })
          );
          outer.rotation.x = -Math.PI * 0.5;
          const inner = new THREE.Mesh(
            new THREE.RingGeometry(z.radius * WORLD_SCALE * 0.5, z.radius * WORLD_SCALE * 0.62, 12),
            new THREE.MeshBasicMaterial({ color: z.color, transparent: true, side: THREE.DoubleSide, opacity: 0.7 })
          );
          inner.rotation.x = -Math.PI * 0.5;
          const core = new THREE.Mesh(
            new THREE.RingGeometry(0, z.radius * WORLD_SCALE * 0.18, 10),
            new THREE.MeshBasicMaterial({ color: z.color, transparent: true, side: THREE.DoubleSide, opacity: 0.45 })
          );
          core.rotation.x = -Math.PI * 0.5;
          grp.add(outer, inner, core);
          mesh = grp;
          (mesh as THREE.Group).userData = { outer, inner, core };
        } else {
          mesh = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.45, 1.4, 6, 10),
            new THREE.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.55 })
          );
        }
        this.scene.add(mesh);
        this.zoneMeshes.set(z.id, mesh);
      }
      mesh.position.set(
        toWorldX(z.x, arena.width),
        toWorldY(z.y, arena.groundY) + (z.kind === 'maya_clone' ? 0.35 : 0),
        z.kind === 'gravity_well' ? -0.85 : 0
      );
      if (z.kind === 'gravity_well') {
        const grp = mesh as THREE.Group;
        const { outer, inner, core } = grp.userData as { outer: THREE.Mesh; inner: THREE.Mesh; core: THREE.Mesh };
        // Inner & outer rings spin in opposite directions
        outer.rotation.z = snap.elapsed * 2.2;
        inner.rotation.z = -snap.elapsed * 3.4;
        core.rotation.z = snap.elapsed * 1.6;
        // Pulse outward (heavy-hit style throb)
        const pulse = 1 + Math.sin(snap.elapsed * 4.0) * 0.12;
        grp.scale.set(pulse, pulse, 1);
        (outer.material as THREE.MeshBasicMaterial).opacity = 0.5 + Math.sin(snap.elapsed * 5.0) * 0.12;
      }
    }
    for (const [id, mesh] of this.zoneMeshes.entries()) {
      if (!activeZoneIds.has(id)) {
        this.scene.remove(mesh);
        this.disposeObject3D(mesh);
        this.zoneMeshes.delete(id);
      }
    }

    // Sync 3D Particle Burst Cloud & Pooled 3D Shockwave Rings
    const pts = effects.particles;
    let ptIdx = 0;
    let ringIdx = 0;
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      if (pt.shape === 'ring') {
        if (ringIdx < this.ringPool.length) {
          const rMesh = this.ringPool[ringIdx++];
          const prog = 1 - Math.max(0, pt.life / Math.max(0.01, pt.maxLife));
          const rad = Math.max(0.25, pt.size * WORLD_SCALE * (0.35 + prog * 1.15));
          rMesh.visible = true;
          rMesh.position.set(toWorldX(pt.x, arena.width), toWorldY(pt.y, arena.groundY), 0.1);
          rMesh.scale.set(rad, rad, rad);
          const rMat = rMesh.material as THREE.MeshBasicMaterial;
          rMat.color.set(pt.color);
          rMat.opacity = (1 - prog) * 0.9;
        }
        continue;
      }
      if (ptIdx < 220) {
        this.particlePositions[ptIdx * 3] = toWorldX(pt.x, arena.width);
        this.particlePositions[ptIdx * 3 + 1] = toWorldY(pt.y, arena.groundY);
        this.particlePositions[ptIdx * 3 + 2] = ((i % 5) - 2) * 0.14;
        const c = new THREE.Color(pt.color);
        this.particleColors[ptIdx * 3] = c.r;
        this.particleColors[ptIdx * 3 + 1] = c.g;
        this.particleColors[ptIdx * 3 + 2] = c.b;
        ptIdx++;
      }
    }
    while (ringIdx < this.ringPool.length) {
      this.ringPool[ringIdx++].visible = false;
    }
    for (let i = ptIdx; i < 220; i++) {
      this.particlePositions[i * 3] = 0;
      this.particlePositions[i * 3 + 1] = -999;
      this.particlePositions[i * 3 + 2] = 0;
    }
    this.particlePool.geometry.attributes.position.needsUpdate = true;
    this.particlePool.geometry.attributes.color.needsUpdate = true;

    // Sync 3D Jagged Lightning Arcs
    while (this.arcGroup.children.length > 0) {
      const child = this.arcGroup.children.pop() as THREE.Line;
      child.geometry.dispose();
      (child.material as THREE.Material).dispose();
    }
    for (const arc of effects.arcs) {
      if (arc.points.length >= 2) {
        const vecs = arc.points.map(
          (pt, idx) =>
            new THREE.Vector3(toWorldX(pt.x, arena.width), toWorldY(pt.y, arena.groundY), ((idx % 3) - 1) * 0.12)
        );
        const geo = new THREE.BufferGeometry().setFromPoints(vecs);
        const mat = new THREE.LineBasicMaterial({
          color: new THREE.Color(arc.color),
          transparent: true,
          opacity: Math.max(0.2, arc.life / Math.max(0.01, arc.maxLife)),
        });
        this.arcGroup.add(new THREE.Line(geo, mat));
      }
    }

    // Responsive FOV/screen-fit camera: sync aspect from the live canvas client size and guarantee
    // the entire arena width (minX..maxX) and vertical jump ceiling fit 100% inside the viewport.
    const cw = this.renderer.domElement.clientWidth;
    const ch = this.renderer.domElement.clientHeight;
    if (cw > 0 && ch > 0 && (cw !== this.rendererSize.w || ch !== this.rendererSize.h)) {
      this.resize(cw, ch);
    }
    const aspect = Math.max(0.25, this.camera.aspect);
    const fitDist = this.computeScreenFitDistance(aspect, arena.width);
    const tanHalfV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const visibleHalfW = fitDist * tanHalfV * aspect;
    const halfStagePlayable = arena.width * 0.5 * WORLD_SCALE + 0.45;
    const maxPan = Math.max(0, visibleHalfW - halfStagePlayable);

    const desiredCamX = THREE.MathUtils.clamp(toWorldX(camX, arena.width) * 0.25, -maxPan, maxPan);
    const desiredCamY = Math.max(3.6, toWorldY(camY, arena.groundY) * 0.22 + 3.4);
    const desiredCamZ = fitDist;

    if (desiredCamZ + 60 > this.camera.far) {
      this.camera.far = Math.max(180, desiredCamZ + 70);
      this.camera.updateProjectionMatrix();
    }

    const blend = Math.min(1, dt * 10);
    this.camCurX += (desiredCamX - this.camCurX) * blend;
    this.camCurY += (desiredCamY - this.camCurY) * blend;
    this.camCurZ += (desiredCamZ - this.camCurZ) * blend;
    this.camCurY = Math.max(3.4, this.camCurY);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = Math.min(0.012, 0.24 / Math.max(18, this.camCurZ));
    }

    const shakeX = effects.shakeTime > 0 ? (Math.random() - 0.5) * effects.shakeIntensity * 0.04 : 0;
    const shakeY = effects.shakeTime > 0 ? (Math.random() - 0.5) * effects.shakeIntensity * 0.04 : 0;

    this.camera.position.set(this.camCurX + shakeX, this.camCurY + shakeY, this.camCurZ);
    this.camera.lookAt(this.camCurX * 0.65, 2.7, 0);

    this.composer.render();
  }

  private disposeObject3D(obj: THREE.Object3D): void {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Line || child instanceof THREE.Points) {
        child.geometry.dispose();
        const mat = child.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
    });
  }

  public dispose(): void {
    this.fxMeshes.forEach((f) => {
      this.scene.remove(f.mesh);
      this.disposeObject3D(f.mesh);
    });
    for (const mesh of this.projMeshes.values()) {
      this.scene.remove(mesh);
      this.disposeObject3D(mesh);
    }
    this.projMeshes.clear();
    for (const trail of this.chakramTrails.values()) {
      this.scene.remove(trail);
      this.disposeObject3D(trail);
    }
    this.chakramTrails.clear();
    for (const mesh of this.zoneMeshes.values()) {
      this.scene.remove(mesh);
      this.disposeObject3D(mesh);
    }
    this.zoneMeshes.clear();
    for (const line of this.tetherMeshes.values()) {
      this.scene.remove(line);
      this.disposeObject3D(line);
    }
    this.tetherMeshes.clear();
    for (const r of this.ringPool) {
      this.scene.remove(r);
      this.disposeObject3D(r);
    }
    this.ringPool = [];
    this.disposeObject3D(this.arcGroup);
    this.disposeObject3D(this.particlePool);
    this.disposeObject3D(this.arena3d.group);
    this.p1Model.dispose();
    this.p2Model.dispose();
    this.disposeObject3D(this.p1Model.group);
    this.disposeObject3D(this.p2Model.group);
    this.envTexture.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
