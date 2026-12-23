import * as THREE from 'three';
import { LAND_LEVEL, getRiverCenterGz, getRiverHalfWidth } from './terrain.js';
import { cylPart, conePart, mergeOrNull } from '../buildings/buildingUtils.js';

const TREE_COUNT = 64;

/**
 * Wind-Swaying Cherry Blossom & Street Trees System (Day 13).
 * Injects custom GPU vertex wind sway via onBeforeCompile so trees sway
 * gently in clear weather and bend dramatically during storms.
 */
export class FoliageWindSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;

    this._disposables = [];
    this._windUniforms = {
      uTime: { value: 0 },
      uWind: { value: 0.28 },
    };

    this._initTrees();
    this._unsubWeather = this.state.registerWeatherReceiver(this);
  }

  _initTrees() {
    const sakuraGeo = mergeOrNull([
      cylPart(0.05, 0.08, 0.52, 7, { y: 0.26, colorHex: 0x5c3a21 }),
      conePart(0.36, 0.48, 8, { y: 0.68, colorHex: 0xf9a8d4 }),
      conePart(0.28, 0.42, 8, { y: 0.96, colorHex: 0xfbcfe8 }),
    ]);

    const streetGeo = mergeOrNull([
      cylPart(0.05, 0.08, 0.56, 7, { y: 0.28, colorHex: 0x5c3a21 }),
      conePart(0.32, 0.55, 8, { y: 0.72, colorHex: 0x2e7d32 }),
      conePart(0.24, 0.44, 8, { y: 1.02, colorHex: 0x4caf50 }),
    ]);

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = this._windUniforms.uTime;
      shader.uniforms.uWindStrength = this._windUniforms.uWind;
      shader.vertexShader =
        `uniform float uWindTime;\nuniform float uWindStrength;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float swayMask = clamp((position.y - 0.25) * 0.9, 0.0, 1.0);
          float phase = uWindTime * (1.8 + uWindStrength * 2.4) + float(gl_InstanceID) * 0.7;
          transformed.x += sin(phase) * (0.04 + uWindStrength * 0.14) * swayMask;
          transformed.z += cos(phase * 0.85) * (0.03 + uWindStrength * 0.1) * swayMask;`
        );
    };

    this._disposables.push(sakuraGeo, streetGeo, mat);

    this._sakuraInst = new THREE.InstancedMesh(sakuraGeo, mat, TREE_COUNT);
    this._streetInst = new THREE.InstancedMesh(streetGeo, mat, TREE_COUNT);
    this._sakuraInst.castShadow = true;
    this._streetInst.castShadow = true;
    this._sakuraInst.frustumCulled = false;
    this._streetInst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const span = N * T;

    let sIdx = 0;
    let gIdx = 0;
    for (let i = 0; i < TREE_COUNT; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const wx = -span * 0.46 + (i / TREE_COUNT) * span * 0.92;
      const gx = wx / T + N * 0.5;
      const bankZ =
        (getRiverCenterGz(gx, N) + side * (getRiverHalfWidth(gx, N) + 0.85) - N * 0.5) * T;

      dummy.position.set(wx, LAND_LEVEL, bankZ);
      dummy.rotation.set(0, i * 1.1, 0);
      const sc = 0.85 + (i % 4) * 0.12;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();

      if (i % 2 === 0 && sIdx < TREE_COUNT) {
        this._sakuraInst.setMatrixAt(sIdx++, dummy.matrix);
      } else if (gIdx < TREE_COUNT) {
        this._streetInst.setMatrixAt(gIdx++, dummy.matrix);
      }
    }

    this._sakuraInst.count = sIdx;
    this._streetInst.count = gIdx;
    this._sakuraInst.instanceMatrix.needsUpdate = true;
    this._streetInst.instanceMatrix.needsUpdate = true;

    this.root.add(this._sakuraInst, this._streetInst);
  }

  onWeatherUpdate({ windStrength = 0.28 }) {
    this._windUniforms.uWind.value = windStrength;
  }

  update(_delta, elapsed) {
    this._windUniforms.uTime.value = elapsed;
  }

  dispose() {
    if (this._unsubWeather) this._unsubWeather();
    this.root.remove(this._sakuraInst, this._streetInst);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
