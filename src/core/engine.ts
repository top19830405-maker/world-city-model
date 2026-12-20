import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createSaveStore } from './saveStore';
import type { CityContext, CityModule } from './types';

export interface CityEngine {
  ctx: CityContext;
  registerModules(modules: CityModule[]): void;
  start(): void;
  dispose(): void;
}

export function createCityEngine(
  canvas: HTMLCanvasElement,
  controlsContainer: HTMLElement,
): CityEngine {
  const save = createSaveStore();
  const initialSave = save.get();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe6e1d8);
  scene.fog = new THREE.FogExp2(0xe6e1d8, 0.0085);

  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / window.innerHeight,
    0.1,
    300,
  );
  if (initialSave.cameraPosition) {
    camera.position.set(...initialSave.cameraPosition);
  } else {
    camera.position.set(28, 22, 28);
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.maxPolarAngle = Math.PI * 0.485;
  controls.minDistance = 8;
  controls.maxDistance = 85;
  controls.autoRotate = initialSave.autoRotate;
  controls.autoRotateSpeed = 0.45;
  if (initialSave.cameraTarget) {
    controls.target.set(...initialSave.cameraTarget);
  } else {
    controls.target.set(0, 1.5, 0);
  }
  controls.update();

  // Persist camera pose gently after orbit interaction ends
  controls.addEventListener('end', () => {
    save.patch({
      cameraPosition: [
        Number(camera.position.x.toFixed(2)),
        Number(camera.position.y.toFixed(2)),
        Number(camera.position.z.toFixed(2)),
      ],
      cameraTarget: [
        Number(controls.target.x.toFixed(2)),
        Number(controls.target.y.toFixed(2)),
        Number(controls.target.z.toFixed(2)),
      ],
    });
  });

  const rootGroup = new THREE.Group();
  rootGroup.name = 'world-city-diorama';
  scene.add(rootGroup);

  const ctx: CityContext = {
    scene,
    camera,
    renderer,
    controls,
    rootGroup,
    controlsContainer,
    save,
  };

  const modules: CityModule[] = [];
  let rafId = 0;
  const clock = new THREE.Clock();

  const onResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  const animate = () => {
    rafId = window.requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();
    controls.update();
    for (const mod of modules) {
      mod.update?.(dt, elapsed, ctx);
    }
    renderer.render(scene, camera);
  };

  return {
    ctx,
    registerModules(list: CityModule[]) {
      for (const mod of list) {
        mod.init(ctx);
        modules.push(mod);
      }
      const badge = document.getElementById('module-count');
      if (badge) {
        badge.textContent = `已載入模組 ${modules.length}/15`;
      }
    },
    start() {
      animate();
    },
    dispose() {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      for (const mod of modules) {
        mod.dispose?.();
      }
      controls.dispose();
      renderer.dispose();
    },
  };
}
