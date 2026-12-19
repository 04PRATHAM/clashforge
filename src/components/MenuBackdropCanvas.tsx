import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ARENAS } from '../data/arenas';
import { STARTER_PRESETS } from '../data/presets';
import { ArenaScene3D } from '../game3d/ArenaScene3D';
import { FighterModel3D } from '../game3d/FighterModel3D';
import { FighterBuild } from '../types/game';

interface Props {
  leftFighter?: FighterBuild;
  rightFighter?: FighterBuild;
}

// Track first user interaction globally so heavy 3D menu backdrop + PMREM
// initialization never blocks initial page load, while resuming immediately on re-visits.
let menuBackdropUnlocked = false;

export const MenuBackdropCanvas: React.FC<Props> = ({
  leftFighter = STARTER_PRESETS[0],
  rightFighter = STARTER_PRESETS[1],
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [interactiveReady, setInteractiveReady] = useState(menuBackdropUnlocked);

  useEffect(() => {
    if (interactiveReady) return;
    const onInteract = () => {
      menuBackdropUnlocked = true;
      setInteractiveReady(true);
    };
    window.addEventListener('pointerdown', onInteract, { once: true, passive: true });
    window.addEventListener('keydown', onInteract, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onInteract);
      window.removeEventListener('keydown', onInteract);
    };
  }, [interactiveReady]);

  useEffect(() => {
    if (!interactiveReady) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let composer: EffectComposer | null = null;
    let envTexture: THREE.Texture | null = null;
    let scene: THREE.Scene | null = null;
    let p1: FighterModel3D | null = null;
    let p2: FighterModel3D | null = null;
    let rafId = 0;

    const cleanupScene = () => {
      scene?.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          const mat = obj.material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        }
      });
    };

    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(1280, 720, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.86;

      scene = new THREE.Scene();
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTexture;
      scene.environmentIntensity = 0.52;
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);

      const arena3d = new ArenaScene3D(scene, ARENAS.mythic_temple);

      p1 = new FighterModel3D(leftFighter);
      p2 = new FighterModel3D(rightFighter);
      scene.add(p1.group, p2.group);

      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      // Tight selective bloom so the title column stays dark & crisp
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(1280, 720), 0.14, 0.2, 1.32));
      composer.addPass(new OutputPass());

      const start = performance.now();
      let last = 0;
      const draw = (now: number) => {
        const t = (now - start) / 1000;
        const dt = Math.min(0.05, Math.max(0.001, t - last));
        last = t;

        arena3d.update(t, dt, [], 0);

        p1?.updatePose({
          x: 1.45,
          y: 0,
          facing: 1,
          anim: 'idle',
          animTime: t,
          awakening: false,
          grounded: true,
        });
        p2?.updatePose({
          x: 5.4,
          y: 0,
          facing: -1,
          anim: 'idle',
          animTime: t + 0.9,
          awakening: false,
          grounded: true,
        });

        // Frame both warriors on the right half so the left logo/menu column stays readable
        camera.position.set(
          -2.2 + Math.sin(t * 0.32) * 0.28,
          2.25 + Math.cos(t * 0.42) * 0.08,
          9.8
        );
        camera.lookAt(0.55, 1.55, 0);

        composer?.render();
        rafId = requestAnimationFrame(draw);
      };
      rafId = requestAnimationFrame(draw);

      return () => {
        cancelAnimationFrame(rafId);
        p1?.dispose();
        p2?.dispose();
        cleanupScene();
        envTexture?.dispose();
        composer?.dispose();
        renderer?.dispose();
      };
    } catch {
      p1?.dispose();
      p2?.dispose();
      cleanupScene();
      envTexture?.dispose();
      composer?.dispose();
      renderer?.dispose();
    }
  }, [interactiveReady, leftFighter, rightFighter]);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        background:
          'radial-gradient(circle at 72% 45%, rgba(0, 240, 255, 0.14), transparent 46%), radial-gradient(circle at 30% 80%, rgba(255, 107, 0, 0.12), transparent 50%), linear-gradient(180deg, #060913 0%, #030408 100%)',
      }}
    >
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          opacity: interactiveReady ? 0.94 : 0,
          transition: 'opacity 0.45s ease',
        }}
      />
    </div>
  );
};
