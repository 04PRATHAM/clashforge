import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ELEMENTS } from '../data/elements';
import { WEAPONS } from '../data/weapons';
import { renderFighter } from '../game/FighterRenderer';
import { createBrushedMetalTexture } from '../game3d/CharacterTextures';
import { FighterModel3D } from '../game3d/FighterModel3D';
import { FighterAnimState, FighterBuild } from '../types/game';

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
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRotRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const lastXRef = useRef<number>(0);

  const enable3d = use3d ?? armoryMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (enable3d) {
      let renderer: THREE.WebGLRenderer | null = null;
      let envTexture: THREE.Texture | null = null;
      let rafId = 0;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(width, height, false);
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.98;

        const scene = new THREE.Scene();
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTexture;
        scene.environmentIntensity = 0.68;
        pmremGenerator.dispose();

        const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 45);

        const elem = ELEMENTS[build.element];
        // 3-Point Forge Studio Rig: balanced cool fill + warm key + colored back rim
        const hemi = new THREE.HemisphereLight(0x9bb8ff, 0x0b101b, 0.82);
        const key = new THREE.DirectionalLight(0xfff3de, 1.75);
        key.position.set(3.5, 6.5, 5.5);
        key.castShadow = true;
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.bias = -0.0005;
        key.shadow.camera.left = -3.5;
        key.shadow.camera.right = 3.5;
        key.shadow.camera.top = 5;
        key.shadow.camera.bottom = -1;
        const rim = new THREE.DirectionalLight(new THREE.Color(elem.color), 2.3);
        rim.position.set(-4.2, 3.5, -3.5);
        scene.add(hemi, key, rim);

        // Brushed Metallic Pedestal receiving fighter shadows & reflections
        const brushedTex = createBrushedMetalTexture();
        const ped = new THREE.Mesh(
          new THREE.CylinderGeometry(1.38, 1.52, 0.12, 32),
          new THREE.MeshPhysicalMaterial({
            color: 0x141d2b,
            metalness: 0.72,
            roughness: 0.34,
            clearcoat: 0.45,
            roughnessMap: brushedTex,
          })
        );
        ped.position.y = -0.06;
        ped.receiveShadow = true;
        scene.add(ped);

        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.4, 0.025, 8, 36),
          new THREE.MeshBasicMaterial({ color: new THREE.Color(elem.color), transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = Math.PI * 0.5;
        scene.add(ring);

        const model = new FighterModel3D(build);
        scene.add(model.group);

        // Expand Box3 only over currently visible meshes so hidden rings/fields don't skew centering
        const expandVisibleBox = (obj: THREE.Object3D, target: THREE.Box3) => {
          if (!obj.visible) return;
          if (obj instanceof THREE.Mesh && obj.geometry) {
            obj.geometry.computeBoundingBox();
            if (obj.geometry.boundingBox) {
              const b = obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld);
              target.union(b);
            }
          }
          for (const child of obj.children) expandVisibleBox(child, target);
        };

        // Sample peak pose keyframes so victory/attack/kick/special NEVER clip when animated or rotated 360 deg
        const box = new THREE.Box3();
        box.expandByObject(ped);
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

        const center = box.getCenter(new THREE.Vector3());
        const bSize = box.getSize(new THREE.Vector3());
        // Include radial sweep across 360° turntable rotation + perspective half-depth margin
        const horizSpan = Math.max(bSize.x, bSize.z, Math.hypot(bSize.x, bSize.z) * 0.78);
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const distH = (bSize.y * 0.5) / Math.tan(fovRad * 0.5);
        const distW = (horizSpan * 0.5) / (Math.tan(fovRad * 0.5) * camera.aspect);
        const fitDist = Math.max(distH, distW) * 1.38 + horizSpan * 0.45;

        camera.position.set(0, center.y + 0.14, Math.max(6.8, fitDist));
        camera.lookAt(0, center.y, 0);

        const start = performance.now();
        const wpnDef = WEAPONS[build.weapon];
        const cycleDuration = Math.max(0.55, wpnDef.windup + wpnDef.active + wpnDef.recovery + 0.16);
        const draw = (now: number) => {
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
          model.group.rotation.y += dragRotRef.current + Math.sin(t * 0.6) * 0.15;
          renderer?.render(scene, camera);
          rafId = requestAnimationFrame(draw);
        };
        rafId = requestAnimationFrame(draw);

        return () => {
          cancelAnimationFrame(rafId);
          envTexture?.dispose();
          renderer?.dispose();
        };
      } catch {
        envTexture?.dispose();
        renderer?.dispose();
      }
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

      ctx.save();
      ctx.translate(width / 2, feetY);
      ctx.scale(1, 0.3);
      ctx.rotate(t * 0.6);
      ctx.strokeStyle = `${elem.color}88`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `${build.colors.secondary}66`;
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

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
  }, [build, anim, awakening, width, height, facing, armoryMode, fighterScale, enable3d]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      onPointerDown={(e) => {
        if (!enable3d) return;
        isDraggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!enable3d || !isDraggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        dragRotRef.current += dx * 0.022;
      }}
      onPointerUp={() => {
        isDraggingRef.current = false;
      }}
      onPointerLeave={() => {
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
      }}
    />
  );
};
