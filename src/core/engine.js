import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CameraController } from './cameraController.js';
import { PostProcessingController } from './postProcessing.js';

/**
 * Core 3D Engine managing Scene, Camera, WebGLRenderer, OrbitControls,
 * WASD CameraController, physical Sky dome, EffectComposer + UnrealBloomPass,
 * and the main RAF loop with accurate per-frame telemetry.
 */
export class CityEngine {
  constructor(canvas, state) {
    this.canvas = canvas;
    this.state = state;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9bc4e8);
    this.scene.fog = new THREE.FogExp2(0xc2dcf2, 0.00088);

    const width = window.innerWidth;
    const height = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 2400);
    this.camera.position.set(112, 84, 140);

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
    this.renderer.toneMappingExposure = 1.07;
    this.renderer.info.autoReset = false;

    // Damped OrbitControls + inertial WASD CameraController
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.482;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 520;
    this.controls.target.set(0, 0, 0);

    this.cameraController = new CameraController(this.camera, this.controls, this.state);

    // Physical Sky dome (driven dynamically by Weather/Day-Night system)
    this.sky = new Sky();
    this.sky.scale.setScalar(2200);
    this.scene.add(this.sky);

    // Refined Architectural Lighting Rig (crisp sky fill + warm coastal sunlight)
    this.ambientLight = new THREE.HemisphereLight(0xdbeafe, 0x475569, 0.86);
    this.scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0xfff6e8, 2.18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 680;
    const shadowBounds = 230;
    this.sunLight.shadow.camera.left = -shadowBounds;
    this.sunLight.shadow.camera.right = shadowBounds;
    this.sunLight.shadow.camera.top = shadowBounds;
    this.sunLight.shadow.camera.bottom = -shadowBounds;
    this.sunLight.shadow.bias = -0.00055;
    this.scene.add(this.sunLight);

    this._sunDir = new THREE.Vector3();
    this._initDefaultSky();

    // Post-processing pipeline (EffectComposer + UnrealBloomPass + OutputPass)
    this.usePostProcessing = true;
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.28, // strength (tuned dynamically in Day 11)
      0.42, // radius
      0.88  // threshold
    );
    this.outputPass = new OutputPass();

    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);
    this.postProcessing = new PostProcessingController(this.renderer, this.bloomPass);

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
    uniforms.turbidity.value = 3.8;
    uniforms.rayleigh.value = 1.65;
    uniforms.mieCoefficient.value = 0.0045;
    uniforms.mieDirectionalG.value = 0.8;
    this.setSunAngles(34, 138);
  }

  /**
   * Synchronize physical Sky dome sunPosition and shadow-casting sunLight.
   */
  setSunAngles(elevationDeg, azimuthDeg) {
    const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
    const theta = THREE.MathUtils.degToRad(azimuthDeg);
    this._sunDir.setFromSphericalCoords(1, phi, theta);
    this.sky.material.uniforms.sunPosition.value.copy(this._sunDir);
    this.sunLight.position.copy(this._sunDir).multiplyScalar(85);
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

      this.cameraController.update(delta);
      this.controls.update();

      for (const system of this._updatables) {
        if (typeof system.update === 'function') {
          system.update(delta, elapsed);
        }
      }

      this.renderer.info.reset();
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
    if (this._fpsAccumulator >= 0.45) {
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
    this.cameraController.dispose();
    this.controls.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
