import * as THREE from 'three';
import { LAND_LEVEL } from '../world/terrain.js';

const FLAKE_COUNT = 520;

/**
 * Day 19: Winter Snowfall System (1 Draw Call InstancedMesh).
 * Activates automatically when SeasonSystem switches to 'winter'.
 */
export class SnowSystem {
  constructor(parentGroup, state) {
    this.parentGroup = parentGroup;
    this.state = state;
    this.intensity = 0;
    this.windStrength = 0.25;
    this._elapsed = 0;

    this._flakes = [];
    for (let i = 0; i < FLAKE_COUNT; i++) {
      this._flakes.push({
        x: (Math.random() - 0.5) * 280,
        y: LAND_LEVEL + Math.random() * 58,
        z: (Math.random() - 0.5) * 280,
        vy: 1.6 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        scale: 0.9 + Math.random() * 0.9,
      });
    }

    this._geo = new THREE.OctahedronGeometry(0.11, 0);
    this._mat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this._mesh = new THREE.InstancedMesh(this._geo, this._mat, FLAKE_COUNT);
    this._mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._mesh.frustumCulled = false;
    this._mesh.visible = false;
    this._dummy = new THREE.Object3D();

    this.parentGroup.add(this._mesh);

    this._unsubSeason = this.state.events.on('environment:seasonChanged', ({ snowIntensity }) => {
      this.intensity = snowIntensity ?? 0;
      this._mesh.visible = this.intensity > 0.01;
    });
    this._unsubWeather = this.state.registerWeatherReceiver(this);
  }

  onWeatherUpdate({ windStrength }) {
    this.windStrength = windStrength ?? 0.25;
  }

  update(delta) {
    if (this.intensity <= 0.01) return;
    const dt = Math.min(delta, 0.05);
    this._elapsed += dt;

    for (let i = 0; i < FLAKE_COUNT; i++) {
      const f = this._flakes[i];
      f.y -= f.vy * dt;
      f.x += (Math.sin(this._elapsed * 1.2 + f.phase) * 0.8 + this.windStrength * 2.2) * dt;
      f.z += Math.cos(this._elapsed * 0.9 + f.phase) * 0.6 * dt;

      if (f.y < LAND_LEVEL) {
        f.y = LAND_LEVEL + 38 + Math.random() * 4;
        f.x = (Math.random() - 0.5) * 90;
        f.z = (Math.random() - 0.5) * 90;
      }

      this._dummy.position.set(f.x, f.y, f.z);
      this._dummy.rotation.set(this._elapsed + f.phase, f.phase, 0);
      this._dummy.scale.setScalar(f.scale);
      this._dummy.updateMatrix();
      this._mesh.setMatrixAt(i, this._dummy.matrix);
    }

    this._mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    if (this._unsubSeason) this._unsubSeason();
    if (this._unsubWeather) this._unsubWeather();
    this._geo.dispose();
    this._mat.dispose();
    this.parentGroup.remove(this._mesh);
  }
}
