import * as THREE from 'three';
import { LAND_LEVEL } from '../world/terrain.js';

const RAIN_COUNT = 12000;
const RIPPLE_COUNT = 180;

const RAIN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uWind;
  attribute float aSeed;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float fallSpeed = 24.0 + aSeed * 12.0;
    float h = 34.0;
    pos.y = mod(pos.y - uTime * fallSpeed, h);
    pos.x = mod(pos.x + uTime * uWind * 6.5 + 48.0, 96.0) - 48.0;

    vAlpha = uIntensity * (0.35 + aSeed * 0.45) * smoothstep(0.0, 2.5, pos.y);
    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp((160.0 / max(1.0, -mvPos.z)) * (0.6 + uIntensity * 0.6), 1.5, 5.5);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const RAIN_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    if (abs(c.x) > 0.22) discard;
    gl_FragColor = vec4(0.76, 0.88, 0.98, vAlpha * 0.68);
  }
`;

/**
 * GPU-accelerated 12,000-streak Rain System + InstancedMesh Ground Ripples (Day 10).
 */
export class RainSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;

    this._disposables = [];
    this._intensity = 0;

    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);

    this._initRainPoints();
    this._initRipples();
  }

  _initRainPoints() {
    const positions = new Float32Array(RAIN_COUNT * 3);
    const seeds = new Float32Array(RAIN_COUNT);

    for (let i = 0; i < RAIN_COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 96;
      positions[i * 3 + 1] = Math.random() * 34;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 96;
      seeds[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    this._rainMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0 },
        uWind: { value: 0.3 },
      },
      vertexShader: RAIN_VERTEX_SHADER,
      fragmentShader: RAIN_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });

    this._points = new THREE.Points(geo, this._rainMat);
    this._points.name = 'GPURainParticles';
    this._points.visible = false;
    this._points.frustumCulled = false;

    this._disposables.push(geo, this._rainMat);
    this.root.add(this._points);
  }

  _initRipples() {
    const ringGeo = new THREE.RingGeometry(0.08, 0.14, 10);
    ringGeo.rotateX(-Math.PI * 0.5);
    this._rippleMat = new THREE.MeshBasicMaterial({
      color: 0xbfe4ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this._rippleInst = new THREE.InstancedMesh(ringGeo, this._rippleMat, RIPPLE_COUNT);
    this._rippleInst.name = 'Inst_RainRipples';
    this._rippleInst.count = 0;
    this._rippleInst.frustumCulled = false;

    this._ripples = Array.from({ length: RIPPLE_COUNT }, (_, i) => ({
      x: (Math.random() - 0.5) * 86,
      z: (Math.random() - 0.5) * 86,
      phase: (i / RIPPLE_COUNT) * 1.0,
    }));

    this._disposables.push(ringGeo, this._rippleMat);
    this.root.add(this._rippleInst);
  }

  update(delta, elapsed, { rainIntensity = 0, windStrength = 0.25 } = {}) {
    this._intensity = rainIntensity;
    const active = rainIntensity > 0.04;
    this._points.visible = active;

    if (!active) {
      if (this._rippleInst.count !== 0) this._rippleInst.count = 0;
      return;
    }

    this._rainMat.uniforms.uTime.value = elapsed;
    this._rainMat.uniforms.uIntensity.value = rainIntensity;
    this._rainMat.uniforms.uWind.value = windStrength;

    const visibleRipples = Math.floor(RIPPLE_COUNT * rainIntensity);
    this._rippleMat.opacity = 0.15 + rainIntensity * 0.35;

    for (let i = 0; i < visibleRipples; i++) {
      const r = this._ripples[i];
      r.phase += delta * 2.4;
      if (r.phase >= 1.0) {
        r.phase -= 1.0;
        r.x = (Math.random() - 0.5) * 84;
        r.z = (Math.random() - 0.5) * 84;
      }
      const s = 0.4 + r.phase * 2.1;
      this._tmpPos.set(r.x, LAND_LEVEL + 0.1, r.z);
      this._tmpQuat.set(0, 0, 0, 1);
      this._tmpScale.set(s, 1, s);
      this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this._rippleInst.setMatrixAt(i, this._tmpMatrix);
    }
    this._rippleInst.count = visibleRipples;
    this._rippleInst.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.root.remove(this._points, this._rippleInst);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
