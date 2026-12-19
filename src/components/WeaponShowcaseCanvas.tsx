import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ELEMENTS } from '../data/elements';
import { drawDetailedWeapon } from '../game/FighterRenderer';
import { buildWeaponMesh3D } from '../game3d/FighterModel3D';
import { WEAPON_GRIPS } from '../game3d/WeaponGrips';
import { ElementId, WeaponId } from '../types/game';

interface Props {
  weapon: WeaponId;
  element: ElementId;
  glowColor: string;
  size?: number;
  use3d?: boolean;
}

export const WeaponShowcaseCanvas: React.FC<Props> = ({
  weapon,
  element,
  glowColor,
  size = 180,
  use3d = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (use3d) {
      let renderer: THREE.WebGLRenderer | null = null;
      let envTexture: THREE.Texture | null = null;
      let scene: THREE.Scene | null = null;
      let rafId = 0;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setSize(size, size, false);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.15;

        scene = new THREE.Scene();
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTexture;
        scene.environmentIntensity = 0.95;
        pmremGenerator.dispose();

        const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 30);

        const elem = ELEMENTS[element];
        scene.add(new THREE.HemisphereLight(0xaecbff, 0x101828, 1.2));
        const key = new THREE.DirectionalLight(0xfff4e2, 2.4);
        key.position.set(3, 5, 5);
        const rim = new THREE.DirectionalLight(new THREE.Color(elem.color), 2.1);
        rim.position.set(-3.5, -2, -2.5);
        scene.add(key, rim);

        const pivot = new THREE.Group();
        const mesh = buildWeaponMesh3D(weapon, elem.color, glowColor);
        if (weapon === 'sudarshana_chakram') {
          // The chakram disc is built flat (normal +Y) — tip it toward the camera
          mesh.rotation.set(-Math.PI * 0.34, 0, -0.3);
        } else if (weapon === 'gandiva_bow' || weapon === 'tower_shield') {
          // These seats orient for the arm-mount frame (edge-on to camera) —
          // show their broad face instead.
          mesh.rotation.set(0, 0, weapon === 'gandiva_bow' ? -0.18 : -0.1);
        } else {
          // Base orientation from the in-hand seat (blade-up / grip-down reading)
          const s = WEAPON_GRIPS[weapon].seat;
          mesh.rotation.set(s.rot[0], s.rot[1], s.rot[2]);
        }
        pivot.add(mesh);

        // Auto-center & auto-fit camera using exact 3D bounding box so NO weapon ever clips!
        pivot.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(pivot);
        const center = box.getCenter(new THREE.Vector3());
        const bSize = box.getSize(new THREE.Vector3());
        mesh.position.sub(center);

        const maxDim = Math.max(bSize.x, bSize.y, bSize.z, 0.8);
        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const fitDist = (maxDim * 0.5) / Math.tan(fovRad * 0.5) * 1.42;

        camera.position.set(0, 0.1, fitDist);
        camera.lookAt(0, 0, 0);

        scene.add(pivot);

        const start = performance.now();
        const draw = (now: number) => {
          const t = (now - start) / 1000;
          pivot.rotation.y = t * 0.95;
          renderer?.render(scene!, camera);
          rafId = requestAnimationFrame(draw);
        };
        rafId = requestAnimationFrame(draw);

        const cleanupScene = () => {
          scene?.traverse((obj) => {
            if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
              obj.geometry.dispose();
              const mat = obj.material;
              if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
              else mat.dispose();
            }
          });
        };

        return () => {
          cancelAnimationFrame(rafId);
          cleanupScene();
          envTexture?.dispose();
          renderer?.dispose();
        };
      } catch {
        scene?.traverse((obj) => {
          if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
            obj.geometry.dispose();
            const mat = obj.material;
            if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
            else mat.dispose();
          }
        });
        envTexture?.dispose();
        renderer?.dispose();
      }
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const elem = ELEMENTS[element];
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.6);
    bg.addColorStop(0, `${elem.color}30`);
    bg.addColorStop(1, 'transparent');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w * 0.54, h * 0.68);
    const angle = weapon === 'cyber_railgun' ? 0.15 : weapon === 'tower_shield' ? 0.08 : -0.52;
    ctx.rotate(angle);
    const scale =
      weapon === 'colossal_greatsword' || weapon === 'vajra_trishul'
        ? 0.9
        : weapon === 'twin_daggers' || weapon === 'bagh_nakh'
        ? 1.4
        : weapon === 'sudarshana_chakram'
        ? 1.5
        : 1.05;
    ctx.scale(scale, scale);

    drawDetailedWeapon(ctx, weapon, elem.color, glowColor, true, 0.35);
    ctx.restore();
  }, [weapon, element, glowColor, size, use3d]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: '100%', maxWidth: size, height: 'auto', display: 'block', margin: '0 auto' }}
    />
  );
};
