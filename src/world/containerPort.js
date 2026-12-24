import * as THREE from 'three';
import { LAND_LEVEL, getRiverCenterGz, getRiverHalfWidth, gridToWorld } from './terrain.js';

/**
 * Day 22: International Container Port with Animated Gantry Cranes & InstancedMesh Containers.
 * Built along the east-mouth south riverbank with 3 orange gantry cranes whose trolleys
 * shuttle containers back and forth, plus 48 stacked colorful shipping containers (1 Draw Call).
 */
export class ContainerPortSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'ContainerPortSystem';

    this.nightFactor = 0;
    this._elapsed = 0;
    this._disposables = [];
    this._trolleys = [];

    this._buildPort();
    this.engine.scene.add(this.group);
    this._unsubDayNight = this.state.registerDayNightReceiver(this);
  }

  _buildPort() {
    const startGx = Math.round(this.state.gridSize * 0.78);
    const centerGz = getRiverCenterGz(startGx + 2, this.state.gridSize);
    const halfW = getRiverHalfWidth(startGx + 2, this.state.gridSize);
    const dockGz = Math.min(this.state.gridSize - 6, Math.ceil(centerGz + halfW + 1.5));

    const craneOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.55 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 });
    this._beaconMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    this._disposables.push(craneOrangeMat, darkSteelMat, this._beaconMat);

    const legGeo = new THREE.BoxGeometry(0.28, 4.4, 0.28);
    const boomGeo = new THREE.BoxGeometry(0.45, 0.38, 6.2);
    const trolleyGeo = new THREE.BoxGeometry(0.62, 0.32, 0.72);
    const cableGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.8, 4);
    const loadGeo = new THREE.BoxGeometry(0.75, 0.62, 1.55);
    const beaconGeo = new THREE.SphereGeometry(0.14, 6, 6);
    this._disposables.push(legGeo, boomGeo, trolleyGeo, cableGeo, loadGeo, beaconGeo);

    // 3 Port Gantry Cranes along the south river wharf
    for (let i = 0; i < 3; i++) {
      const wp = gridToWorld(startGx + i * 2, dockGz, this.state.gridSize, this.state.tileSize);
      const crane = new THREE.Group();
      crane.position.set(wp.x, LAND_LEVEL, wp.z);

      for (const sx of [-0.7, 0.7]) {
        for (const sz of [-0.7, 0.7]) {
          const leg = new THREE.Mesh(legGeo, craneOrangeMat);
          leg.position.set(sx, 2.2, sz);
          crane.add(leg);
        }
      }

      const boom = new THREE.Mesh(boomGeo, craneOrangeMat);
      boom.position.set(0, 4.45, -1.2);
      crane.add(boom);

      const beacon = new THREE.Mesh(beaconGeo, this._beaconMat);
      beacon.position.set(0, 4.85, -3.8);
      crane.add(beacon);

      const trolley = new THREE.Group();
      trolley.position.set(0, 4.2, -1.0);
      const tBody = new THREE.Mesh(trolleyGeo, darkSteelMat);
      const c1 = new THREE.Mesh(cableGeo, darkSteelMat);
      c1.position.set(0, -0.95, 0);
      const load = new THREE.Mesh(loadGeo, craneOrangeMat);
      load.position.set(0, -1.9, 0);
      trolley.add(tBody, c1, load);
      crane.add(trolley);

      this.group.add(crane);
      this._trolleys.push({ group: trolley, phase: i * 2.1 });
    }

    // 48 Stacked Shipping Containers (single InstancedMesh = 1 Draw Call)
    const cGeo = new THREE.BoxGeometry(1.55, 0.65, 0.72);
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.35 });
    const mesh = new THREE.InstancedMesh(cGeo, cMat, 48);
    this._disposables.push(cGeo, cMat);

    const palette = [0xdc2626, 0x2563eb, 0x059669, 0xd97706, 0x0891b2, 0x475569];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let idx = 0;

    for (let row = 0; row < 4; row++) {
      for (let stack = 0; stack < 4; stack++) {
        const layers = 2 + ((row + stack) % 2);
        const wp = gridToWorld(startGx + stack * 1.4, dockGz + 2 + row * 0.65, this.state.gridSize, this.state.tileSize);
        for (let l = 0; l < layers && idx < 48; l++) {
          dummy.position.set(wp.x, LAND_LEVEL + 0.34 + l * 0.66, wp.z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(idx, dummy.matrix);
          col.setHex(palette[(idx * 7 + row) % palette.length]);
          mesh.setColorAt(idx, col);
          idx++;
        }
      }
    }
    mesh.count = idx;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.group.add(mesh);
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
  }

  update(delta) {
    this._elapsed += delta;
    for (const t of this._trolleys) {
      t.group.position.z = -1.2 + Math.sin(this._elapsed * 0.65 + t.phase) * 2.1;
    }
    if (this._beaconMat) {
      this._beaconMat.color.setHex(this.nightFactor > 0.35 ? 0xfef08a : 0xf97316);
    }
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this.engine.scene.remove(this.group);
  }
}
