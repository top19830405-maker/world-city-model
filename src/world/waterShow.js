import * as THREE from 'three';
import { WATER_LEVEL, getRiverCenterGz, gridToWorld } from './terrain.js';

const NOZZLE_COUNT = 5;
const DROPLETS_PER_NOZZLE = 48;
const TOTAL_DROPLETS = NOZZLE_COUNT * DROPLETS_PER_NOZZLE;

/**
 * Day 17: Riverfront Musical Water Fountain Show.
 * Floating river barge with 5 synchronized oscillating water-jet arcs rendered
 * via a single InstancedMesh (1 Draw Call) + RGB night uplights.
 */
export class WaterShowSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'WaterShowSystem';

    this.nightFactor = 0;
    this._elapsed = 0;
    this._disposables = [];

    const gx = Math.round(this.state.gridSize * 0.5);
    const gz = Math.round(getRiverCenterGz(gx, this.state.gridSize));
    const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
    this._origin = { x: wp.x, y: WATER_LEVEL + 0.08, z: wp.z };

    // Floating fountain platform pontoon
    const bargeGeo = new THREE.BoxGeometry(7.2, 0.22, 1.5);
    const bargeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.5 });
    const barge = new THREE.Mesh(bargeGeo, bargeMat);
    barge.position.set(this._origin.x, this._origin.y, this._origin.z);
    this.group.add(barge);
    this._disposables.push(bargeGeo, bargeMat);

    // Single InstancedMesh for all 240 water droplets
    const dropGeo = new THREE.SphereGeometry(0.11, 6, 6);
    const dropMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this._dropletMesh = new THREE.InstancedMesh(dropGeo, dropMat, TOTAL_DROPLETS);
    this._dropletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._dropletMesh.frustumCulled = false;
    this.group.add(this._dropletMesh);
    this._disposables.push(dropGeo, dropMat);

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this.engine.scene.add(this.group);
    this._unsubDayNight = this.state.registerDayNightReceiver(this);
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
  }

  update(delta) {
    this._elapsed += delta;
    let idx = 0;
    const hueBase = (this._elapsed * 0.08) % 1;

    for (let n = 0; n < NOZZLE_COUNT; n++) {
      const offsetX = (n - (NOZZLE_COUNT - 1) * 0.5) * 1.45;
      const isCenter = n === 2;
      const wave = 0.55 + 0.45 * Math.sin(this._elapsed * 2.1 + n * 0.85);
      const maxH = (isCenter ? 6.8 : 4.6) * wave;
      const spreadX = (n - 2) * 0.65;

      for (let d = 0; d < DROPLETS_PER_NOZZLE; d++) {
        const phase = (d / DROPLETS_PER_NOZZLE + this._elapsed * 0.85) % 1;
        // Parabolic jet trajectory
        const y = this._origin.y + 0.15 + 4 * maxH * phase * (1 - phase);
        const x = this._origin.x + offsetX + spreadX * phase * 2.0;
        const z = this._origin.z + Math.sin(this._elapsed * 1.4 + n) * 0.4 * phase;
        const s = 0.65 + (1 - Math.abs(phase - 0.5) * 2) * 0.75;

        this._dummy.position.set(x, y, z);
        this._dummy.scale.setScalar(s);
        this._dummy.updateMatrix();
        this._dropletMesh.setMatrixAt(idx, this._dummy.matrix);

        if (this.nightFactor > 0.25) {
          this._color.setHSL((hueBase + n * 0.14) % 1, 0.85, 0.64);
        } else {
          this._color.setHex(0xe0f2fe);
        }
        this._dropletMesh.setColorAt(idx, this._color);
        idx++;
      }
    }

    this._dropletMesh.instanceMatrix.needsUpdate = true;
    if (this._dropletMesh.instanceColor) this._dropletMesh.instanceColor.needsUpdate = true;
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this.engine.scene.remove(this.group);
  }
}
