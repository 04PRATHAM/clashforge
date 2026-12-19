import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ELEMENTS } from '../data/elements';
import { WEAPONS } from '../data/weapons';
import { renderFighter } from '../game/FighterRenderer';
import { AURA_COLOR, drawAura2D } from '../game3d/AuraEffects';
import { createBrushedMetalTexture } from '../game3d/CharacterTextures';
import { preloadBaseCharacterGltf } from '../game3d/BaseModelLoader';
import { FighterModel3D } from '../game3d/FighterModel3D';
import { FighterAnimState, FighterBuild } from '../types/game';
import { loadSettings } from '../utils/storage';

interface Props {
  build: FighterBuild;
  anim?: FighterAnimState;
  awakening?: boolean;
  width?: number;
  height?: number;
  facing?: 1 | -1;
  armoryMode?: boolean;
  fighterScale?: number;
  use3d?: boolean;
  inkOutline?: boolean;
}

let cachedSoftGroundShadowTex: THREE.CanvasTexture | null = null;

function createSoftGroundShadowTexture(): THREE.CanvasTexture {
  if (cachedSoftGroundShadowTex) return cachedSoftGroundShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(3, 5, 9, 0.78)');
  g.addColorStop(0.55, 'rgba(4, 6, 10, 0.36)');
  g.addColorStop(1, 'rgba(4, 6, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedSoftGroundShadowTex = tex;
  return tex;
}

function disposeSceneObjects(scene: THREE.Scene): void {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
    }
  });
}

export const FighterPreviewCanvas: React.FC<Props> = ({
  build,
  anim = 'idle',
  awakening = false,
  width = 320,
  height = 300,
  facing = 1,
  armoryMode = false,
  fighterScale,
  use3d,
  inkOutline,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRotRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);

  const enable3d = use3d ?? armoryMode;
  const resolveInkOutline = inkOutline ?? !!loadSettings().inkOutline;
  const buildKey = JSON.stringify([
    build.role,
    build.weapon,
    build.element,
    build.aura,
    build.cape,
    build.colors.primary,
    build.colors.secondary,
    build.colors.glow,
    build.colors.visor,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (enable3d) {
      let renderer: THREE.WebGLRenderer | null = null;
      let envTexture: THREE.Texture | null = null;
      let scene: THREE.Scene | null = null;
      let rafId = 0;
      let cancelled = false;
      let model: FighterModel3D | null = null;
      void (async () => {
        try {
          await preloadBaseCharacterGltf();
          if (cancelled) return;
          renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(width, height, false);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.02;

        scene = new THREE.Scene();
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTexture;
        scene.environmentIntensity = 0.62;
        pmremGenerator.dispose();

        const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 45);

        // Studio Lighting: soft ambient hemi + warm key + dual opposing cool & warm rim lights
        const hemi = new THREE.HemisphereLight(0x8ea8d8, 0x0a0d14, 0.72);
        const key = new THREE.DirectionalLight(0xfff1dc, 1.7);
        key.position.set(2.8, 6.2, 5.2);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.radius = 4;
        key.shadow.bias = -0.0005;
        key.shadow.camera.left = -3.5;
        key.shadow.camera.right = 3.5;
        key.shadow.camera.top = 5;
        key.shadow.camera.bottom = -1;
        const coolRim = new THREE.DirectionalLight(0x63b3ff, 2.55);
        coolRim.position.set(-4.8, 3.2, -3.2);
        const warmRim = new THREE.DirectionalLight(0xff9b42, 2.35);
        warmRim.position.set(4.8, 2.9, -2.8);
        scene.add(hemi, key, coolRim, warmRim);

        // Brushed Metallic Pedestal receiving soft ground shadow & reflections
        const brushedTex = createBrushedMetalTexture();
        const ped = new THREE.Mesh(
          new THREE.CylinderGeometry(1.38, 1.54, 0.12, 36),
          new THREE.MeshPhysicalMaterial({
            color: 0x131922,
            metalness: 0.72,
            roughness: 0.38,
            clearcoat: 0.35,
            roughnessMap: brushedTex,
          })
        );
        ped.position.y = -0.06;
        ped.receiveShadow = true;
        scene.add(ped);

        const softShadow = new THREE.Mesh(
          new THREE.CircleGeometry(1.18, 32),
          new THREE.MeshBasicMaterial({
            map: createSoftGroundShadowTexture(),
            transparent: true,
            depthWrite: false,
          })
        );
        softShadow.rotation.x = -Math.PI * 0.5;
        softShadow.position.y = 0.006;
        scene.add(softShadow);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.4, 0.022, 8, 36),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(AURA_COLOR[build.aura]), transparent: true, opacity: 0.72 })
        );
        ring.rotation.x = Math.PI * 0.5;
        scene.add(ring);

        model = new FighterModel3D(build, {
          inkOutline: resolveInkOutline,
          auraQuality: loadSettings().auraQuality ?? 'high',
        });
        scene.add(model.group);

        // Expand Box3 only over currently visible fighter meshes so outlines/hidden VFX don't skew framing
        const expandVisibleBox = (obj: THREE.Object3D, target: THREE.Box3) => {
          if (!obj.visible || obj.userData?.isInkOutline) return;
          if (obj instanceof THREE.Mesh && obj.geometry) {
            obj.geometry.computeBoundingBox();
            if (obj.geometry.boundingBox) {
              const b = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
              target.union(b);
            }
          }
          for (const child of obj.children) expandVisibleBox(child, target);
        };

        // Sample keyframe poses so idle fills ~65% vertically without clipping active poses
        const box = new THREE.Box3();
        const sampleProgresses =
          anim === 'idle' ? [0] : [0, 0.25, 0.55, 0.85, 1.0];
        for (const prog of sampleProgresses) {
          model.updatePose({
            x: 0,
            y: 0,
            facing,
            anim,
            animTime: prog * 2,
            attackProgress: prog,
            awakening,
            blocking: anim === 'block',
            grounded: true,
          });
          model.group.updateMatrixWorld(true);
          expandVisibleBox(model.group, box);
        }

        const bSize = box.getSize(new THREE.Vector3());
        const fHeight = Math.max(2.1, bSize.y);
        const horizSpan = Math.max(bSize.x, bSize.z, Math.hypot(bSize.x, bSize.z) * 0.78);
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        // Heroic framing: fighter height spans ~65% of vertical viewport in Armory Forge
        const fillFraction = armoryMode ? 0.65 : 0.7;
        const distH = (fHeight / fillFraction) / (2 * Math.tan(fovRad * 0.5));
        const distW = (horizSpan * 0.52) / (Math.tan(fovRad * 0.5) * camera.aspect) + horizSpan * 0.35;
        const fitDist = Math.max(distH, distW);

        if (armoryMode) {
          // Low-angle heroic camera looking slightly upward at chest/shoulders
          const lookY = box.min.y + fHeight * 0.49;
          camera.position.set(0.28, box.min.y + fHeight * 0.34, fitDist);
          camera.lookAt(0, lookY, 0);
        } else {
          const center = box.getCenter(new THREE.Vector3());
          camera.position.set(0, center.y + 0.14, Math.max(5.8, fitDist));
          camera.lookAt(0, center.y, 0);
        }

        const start = performance.now();
        const wpnDef = WEAPONS[build.weapon];
        const cycleDuration = Math.max(0.55, wpnDef.windup + wpnDef.active + wpnDef.recovery + 0.16);
        const draw = (now: number) => {
          if (cancelled || !model) return;
          const t = (now - start) / 1000;
          const attackProg =
            anim === 'attack' || anim === 'kick' ? (t % cycleDuration) / cycleDuration : 0;

          model.updatePose({
            x: 0,
            y: 0,
            facing,
            anim,
            animTime: t,
            attackProgress: attackProg,
            awakening,
            blocking: anim === 'block',
            grounded: true,
          });

          // Apply user 360-degree drag rotation or gentle showcase turntable sway
          model.group.rotation.y = dragRotRef.current + Math.sin(t * 0.6) * 0.15;
          renderer?.render(scene!, camera);
          rafId = requestAnimationFrame(draw);
        };
        rafId = requestAnimationFrame(draw);
        } catch {
          if (scene) disposeSceneObjects(scene);
          envTexture?.dispose();
          renderer?.dispose();
        }
      })();

      return () => {
        cancelled = true;
        cancelAnimationFrame(rafId);
        model?.dispose();
        if (scene) disposeSceneObjects(scene);
        envTexture?.dispose();
        renderer?.dispose();
      };
    }

    // 2D Canvas fallback (and lightweight path for multi-card grids)
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);

      const elem = ELEMENTS[build.element];
      const feetY = height * 0.87;
      const fitRatio = height / (armoryMode ? 320 : 255);
      const scaleToUse = fighterScale ?? (armoryMode ? 1.18 : 0.86) * fitRatio;

      const bg = ctx.createRadialGradient(
        width / 2,
        height * 0.48,
        16,
        width / 2,
        height * 0.48,
        width * 0.56
      );
      bg.addColorStop(0, armoryMode ? 'rgba(42, 74, 96, 0.34)' : `${elem.color}28`);
      bg.addColorStop(0.6, `${build.colors.glow}14`);
      bg.addColorStop(1, 'rgba(6, 7, 11, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Per-style 2D aura with element glow under the fighter's feet
      drawAura2D(ctx, build.aura, AURA_COLOR[build.aura], elem.color, {
        t,
        x: width / 2,
        y: feetY,
        scale: scaleToUse,
        awake: awakening,
      });

      const attackProg = anim === 'attack' || anim === 'kick' ? (t * 1.4) % 1 : 0;

      renderFighter(ctx, {
        build,
        x: width / 2,
        y: feetY,
        facing,
        anim,
        animTime: t,
        attackProgress: attackProg,
        awakening,
        blocking: anim === 'block',
        scale: scaleToUse,
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [buildKey, anim, awakening, width, height, facing, armoryMode, fighterScale, enable3d, resolveInkOutline]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      onPointerDown={(e) => {
        if (!enable3d) return;
        try { e.currentTarget.setPointerCapture(e.pointerId); } catch {}
        isDraggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!enable3d || !isDraggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        dragRotRef.current += dx * 0.022;
      }}
      onPointerUp={(e) => {
        try { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); } catch {}
        isDraggingRef.current = false;
      }}
      onPointerCancel={() => {
        isDraggingRef.current = false;
      }}
      onLostPointerCapture={() => {
        isDraggingRef.current = false;
      }}
      title={enable3d ? 'Drag horizontally to rotate 3D warrior' : undefined}
      style={{
        width: '100%',
        maxWidth: width,
        height: 'auto',
        display: 'block',
        margin: '0 auto',
        cursor: enable3d ? 'grab' : 'default',
        touchAction: 'none',
        borderRadius: armoryMode ? 12 : undefined,
        background: armoryMode
          ? 'radial-gradient(ellipse at 50% 44%, #2e3440 0%, #171b22 54%, #090b0f 100%)'
          : undefined,
      }}
    />
  );
};
