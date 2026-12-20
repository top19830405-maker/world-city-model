import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Core 3D Engine managing Scene, Camera, WebGLRenderer, OrbitControls,
 * physical Sky dome, EffectComposer + UnrealBloomPass, and the main RAF loop.
 */
export class CityEngine {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.state = state;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b101b);
    this.scene.fog = new THREE.FogExp2(0x162238, 0.0045);

    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 600);
    this.camera.position.set(42, 34, 42);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    // Damped OrbitControls (expanded with WASD & camera modes in Day 1 / Day 15)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 160;
    this.controls.target.set(0, 0, 0);

    // Physical Sky dome (driven dynamically by Weather/Day-Night system)
    this.sky = new Sky();
    this.sky.scale.setScalar(450);
    this.scene.add(this.sky);
    this._initDefaultSky();

    // Base lighting rig (refined in Day 1, Day 10, Day 11)
    this.ambientLight = new THREE.HemisphereLight(0xcbe8ff, 0x263244, 0.65);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4df, 1.8);
    this.sunLight.position.set(45, 65, 30);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    const shadowBounds = 65;
    this.sunLight.shadow.camera.left = -shadowBounds;
    this.sunLight.shadow.camera.right = shadowBounds;
    this.sunLight.shadow.camera.top = shadowBounds;
    this.sunLight.shadow.camera.bottom = -shadowBounds;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    // Post-processing pipeline (EffectComposer + UnrealBloomPass + OutputPass)
    this.usePostProcessing = true;
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.32, // strength (tuned dynamically in Day 11)
      0.45, // radius
      0.86  // threshold
    );
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    // Registered subsystem updaters
    this._updatables = new Set();
    this._clock = new THREE.Clock();
    this._rafId = null;

    // Performance telemetry
    this._frameCount = 0;
    this._fpsAccumulator = 0;
    this.metrics = {
      fps: 0,
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
    };

    this._onResize = this._handleResize.bind(this);
    window.addEventListener('resize', this._onResize);
  }

  _initDefaultSky() {
    const uniforms = this.sky.material.uniforms;
    uniforms.turbidity.value = 4.5;
    uniforms.rayleigh.value = 1.8;
    uniforms.mieCoefficient.value = 0.004;
    uniforms.mieDirectionalG.value = 0.78;

    const sun = new THREE.Vector3();
    const phi = THREE.MathUtils.degToRad(90 - 38);
    const theta = THREE.MathUtils.degToRad(145);
    sun.setFromSphericalCoords(1, phi, theta);
    uniforms.sunPosition.value.copy(sun);
  }

  registerUpdatable(system) {
    this._updatables.add(system);
    return () => this._updatables.delete(system);
  }

  start() {
    if (this._rafId !== null) return;
    this._clock.start();
    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const delta = Math.min(this._clock.getDelta(), 0.1);
      const elapsed = this._clock.elapsedTime;

      this.controls.update();

      for (const system of this._updatables) {
        if (typeof system.update === 'function') {
          system.update(delta, elapsed);
        }
      }

      if (this.usePostProcessing) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      this._updateMetrics(delta);
    };
    tick();
  }

  stop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _updateMetrics(delta) {
    this._frameCount += 1;
    this._fpsAccumulator += delta;
    if (this._fpsAccumulator >= 0.5) {
      const info = this.renderer.info;
      this.metrics.fps = Math.round(this._frameCount / this._fpsAccumulator);
      this.metrics.drawCalls = info.render.calls;
      this.metrics.triangles = info.render.triangles;
      this.metrics.geometries = info.memory.geometries;
      this.metrics.textures = info.memory.textures;
      this.state.events.emit('engine:metrics', this.metrics);
      this._frameCount = 0;
      this._fpsAccumulator = 0;
    }
  }

  _handleResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._onResize);
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
