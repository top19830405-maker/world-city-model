import * as THREE from 'three';
import { getRiverCenterGz, getRiverHalfWidth, WATER_LEVEL } from './terrain.js';

const WATER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uWaveStrength;

  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vBankDist;

  attribute float aBankDist;

  void main() {
    vUv = uv;
    vBankDist = aBankDist;

    vec3 pos = position;
    float w1 = sin(pos.x * 0.45 + uTime * 1.45 + pos.z * 0.25) * 0.032;
    float w2 = cos(pos.x * 0.9 - uTime * 1.9 - pos.z * 0.65) * 0.018;
    float edgeDamp = smoothstep(0.0, 0.35, aBankDist);
    pos.y += (w1 + w2) * uWaveStrength * edgeDamp;

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uRippleMap;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyColor;
  uniform vec3 uShallowColor;
  uniform vec3 uDeepColor;
  uniform float uSparkleIntensity;
  uniform float uChoppiness;

  varying vec3 vWorldPos;
  varying vec2 vUv;
  varying float vBankDist;

  void main() {
    // Dual-layer scrolling procedural ripple normal perturbation
    vec2 uvA = vWorldPos.xz * 0.085 + vec2(uTime * 0.032, uTime * 0.014);
    vec2 uvB = vWorldPos.xz * 0.145 + vec2(-uTime * 0.024, uTime * 0.028);

    float hA = texture2D(uRippleMap, uvA).r;
    float hB = texture2D(uRippleMap, uvB).r;
    float hAx = texture2D(uRippleMap, uvA + vec2(0.015, 0.0)).r;
    float hAz = texture2D(uRippleMap, uvA + vec2(0.0, 0.015)).r;
    float hBx = texture2D(uRippleMap, uvB + vec2(0.015, 0.0)).r;
    float hBz = texture2D(uRippleMap, uvB + vec2(0.0, 0.015)).r;

    float dX = ((hAx - hA) + (hBx - hB)) * 2.2 * uChoppiness;
    float dZ = ((hAz - hA) + (hBz - hB)) * 2.2 * uChoppiness;
    vec3 normal = normalize(vec3(-dX, 1.0, -dZ));

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 sunDir = normalize(uSunDir);

    // Depth-graded river color (shallow emerald-teal -> deep river blue)
    float depthT = smoothstep(0.0, 0.85, vBankDist);
    vec3 baseWater = mix(uShallowColor, uDeepColor, depthT);

    // Subtle caustics shimmer in shallow zones
    float caustic = pow(clamp((hA + hB) * 0.5, 0.0, 1.0), 2.0) * (1.0 - depthT) * 0.25;
    baseWater += vec3(0.14, 0.24, 0.22) * caustic;

    // Fresnel sky reflection
    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.6);
    fresnel = clamp(0.14 + fresnel * 0.78, 0.0, 0.92);
    vec3 color = mix(baseWater, uSkyColor, fresnel * 0.72);

    // Crisp sun specular highlight & glinting sparkles
    vec3 halfVec = normalize(sunDir + viewDir);
    float specBroad = pow(max(dot(normal, halfVec), 0.0), 42.0) * 0.45;
    float specGlint = pow(max(dot(normal, halfVec), 0.0), 220.0) * 1.45 * uSparkleIntensity;
    color += uSunColor * (specBroad + specGlint);

    // Animated shoreline foam hugging the granite embankment
    float foamWave = sin(vWorldPos.x * 1.1 + uTime * 2.4 + hA * 6.0) * 0.5 + 0.5;
    float foamMask = (1.0 - smoothstep(0.0, 0.14 + foamWave * 0.04, vBankDist));
    color = mix(color, vec3(0.86, 0.93, 0.96), foamMask * 0.42);

    float alpha = mix(0.82, 0.94, depthT);
    gl_FragColor = vec4(color, alpha);
  }
`;

/**
 * Animated river surface conforming strictly to the carved 48x48 river channel.
 * Supports smooth ripple flow, Fresnel sky reflection, sun specular glints,
 * and automatic Day/Night & Weather reactivity.
 */
export class RiverSystem {
  constructor(state, textures, engine) {
    this.state = state;
    this.textures = textures;
    this.engine = engine;

    this.group = new THREE.Group();
    this.group.name = 'RiverSystem';

    this._uniforms = {
      uTime: { value: 0 },
      uWaveStrength: { value: 1.0 },
      uRippleMap: { value: this._createRippleTexture() },
      uSunDir: { value: new THREE.Vector3(0.45, 0.65, 0.35).normalize() },
      uSunColor: { value: new THREE.Color(0xfff4d8) },
      uSkyColor: { value: new THREE.Color(0x7cb8e8) },
      uShallowColor: { value: new THREE.Color(0x287c82) },
      uDeepColor: { value: new THREE.Color(0x113a54) },
      uSparkleIntensity: { value: 1.0 },
      uChoppiness: { value: 1.0 },
    };

    this._nightSunColor = new THREE.Color(0x9ab8e8);
    this._nightSkyColor = new THREE.Color(0x162238);

    this._mesh = this._buildRiverMesh();
    this.group.add(this._mesh);

    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubWeather = this.state.registerWeatherReceiver(this);
  }

  _createRippleTexture() {
    return this.textures.createCanvasTexture('river_ripple_height', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);

      // Seamless periodic interference ripples drawn procedurally
      const img = ctx.createImageData(w, h);
      const data = img.data;
      const tau = Math.PI * 2;

      for (let y = 0; y < h; y++) {
        const ny = (y / h) * tau;
        for (let x = 0; x < w; x++) {
          const nx = (x / w) * tau;
          const v =
            Math.sin(nx * 3 + ny * 2) * 0.25 +
            Math.cos(nx * 5 - ny * 4) * 0.2 +
            Math.sin(nx * 8 + ny * 7) * 0.14 +
            Math.cos(nx * 2 + ny * 9) * 0.14 +
            Math.sin(nx * 13 - ny * 11) * 0.08;
          const c = Math.max(0, Math.min(255, Math.floor((v * 0.55 + 0.5) * 255)));
          const idx = (y * w + x) * 4;
          data[idx] = c;
          data[idx + 1] = c;
          data[idx + 2] = c;
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    });
  }

  _buildRiverMesh() {
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const span = N * T;

    const segX = 120;
    const segZ = 20;

    const vertCount = (segX + 1) * (segZ + 1);
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const bankDist = new Float32Array(vertCount);
    const indices = [];

    let vIdx = 0;
    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      const wx = -span * 0.5 + tx * span;
      const gx = tx * N;
      const centerZ = (getRiverCenterGz(gx, N) - N * 0.5) * T;
      const halfWidthW = (getRiverHalfWidth(gx, N) + 0.18) * T;

      for (let iz = 0; iz <= segZ; iz++) {
        const tz = iz / segZ; // 0 = north bank, 1 = south bank
        const wz = centerZ + (tz * 2 - 1) * halfWidthW;

        positions[vIdx * 3] = wx;
        positions[vIdx * 3 + 1] = WATER_LEVEL;
        positions[vIdx * 3 + 2] = wz;

        uvs[vIdx * 2] = tx;
        uvs[vIdx * 2 + 1] = tz;

        // 0 at embankment edges, 1 at river centerline
        bankDist[vIdx] = 1 - Math.abs(tz * 2 - 1);
        vIdx++;
      }
    }

    for (let ix = 0; ix < segX; ix++) {
      for (let iz = 0; iz < segZ; iz++) {
        const a = ix * (segZ + 1) + iz;
        const b = (ix + 1) * (segZ + 1) + iz;
        const c = (ix + 1) * (segZ + 1) + (iz + 1);
        const d = ix * (segZ + 1) + (iz + 1);
        indices.push(a, d, b);
        indices.push(b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setAttribute('aBankDist', new THREE.BufferAttribute(bankDist, 1));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    this._geometry = geo;
    this._material = new THREE.ShaderMaterial({
      uniforms: this._uniforms,
      vertexShader: WATER_VERTEX_SHADER,
      fragmentShader: WATER_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geo, this._material);
    mesh.name = 'AnimatedRiverSurface';
    mesh.renderOrder = 2;
    return mesh;
  }

  update(_delta, elapsed) {
    this._uniforms.uTime.value = elapsed;
    if (this.engine && this.engine.sunLight) {
      this._uniforms.uSunDir.value.copy(this.engine.sunLight.position).normalize();
    }
  }

  onDayNightUpdate({ nightFactor = 0, sunColor, skyColor }) {
    if (sunColor) {
      this._uniforms.uSunColor.value.copy(sunColor);
    } else {
      this._uniforms.uSunColor.value
        .setHex(0xfff4d8)
        .lerp(this._nightSunColor, nightFactor);
    }

    if (skyColor) {
      this._uniforms.uSkyColor.value.copy(skyColor);
    } else {
      this._uniforms.uSkyColor.value
        .setHex(0x7cb8e8)
        .lerp(this._nightSkyColor, nightFactor);
    }
  }

  onWeatherUpdate({ weather, rainIntensity = 0 }) {
    const isHeatwave = weather === 'heatwave';
    this._uniforms.uSparkleIntensity.value = isHeatwave ? 1.85 : Math.max(0.25, 1.0 - rainIntensity * 0.7);
    this._uniforms.uChoppiness.value = 1.0 + rainIntensity * 1.35;
    this._uniforms.uWaveStrength.value = 1.0 + rainIntensity * 0.9;
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubWeather) this._unsubWeather();
    if (this._geometry) this._geometry.dispose();
    if (this._material) this._material.dispose();
  }
}
