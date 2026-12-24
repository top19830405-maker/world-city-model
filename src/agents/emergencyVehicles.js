import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';

/**
 * Day 23: Emergency Vehicles System (Police Cruiser & Ambulance).
 * Patrols active city road tiles with alternating red/blue roof strobe lightbars.
 */
export class EmergencyVehicleSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'EmergencyVehicleSystem';

    this._elapsed = 0;
    this._disposables = [];
    this._roadWaypoints = [];
    this._units = [];

    this._buildUnits();
    this.rebuildRoute();
    this.engine.scene.add(this.group);

    this._unsubGrid = this.state.events.on('grid:tileChanged', () => this.rebuildRoute());
  }

  _buildUnits() {
    const bodyGeo = new THREE.BoxGeometry(0.56, 0.34, 1.18);
    const cabGeo = new THREE.BoxGeometry(0.48, 0.24, 0.62);
    const barGeo = new THREE.BoxGeometry(0.18, 0.1, 0.14);
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
    this._redLightMat = new THREE.MeshBasicMaterial({ color: 0xff2d2d });
    this._blueLightMat = new THREE.MeshBasicMaterial({ color: 0x2563eb });
    this._disposables.push(bodyGeo, cabGeo, barGeo, darkMat, whiteMat, redStripeMat, this._redLightMat, this._blueLightMat);

    const specs = [
      { kind: 'police', bodyMat: darkMat, cabMat: whiteMat, speed: 5.5, offset: 0 },
      { kind: 'ambulance', bodyMat: whiteMat, cabMat: redStripeMat, speed: 4.8, offset: 0.5 },
    ];

    for (const s of specs) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, s.bodyMat);
      body.position.y = 0.24;
      const cab = new THREE.Mesh(cabGeo, s.cabMat);
      cab.position.set(0, 0.5, -0.05);
      const redBar = new THREE.Mesh(barGeo, this._redLightMat);
      redBar.position.set(-0.12, 0.66, 0.02);
      const blueBar = new THREE.Mesh(barGeo, this._blueLightMat);
      blueBar.position.set(0.12, 0.66, 0.02);
      root.add(body, cab, redBar, blueBar);
      this.group.add(root);
      this._units.push({ root, redBar, blueBar, speed: s.speed, dist: s.offset * 40 });
    }
  }

  rebuildRoute() {
    this._roadWaypoints.length = 0;
    for (let gz = 0; gz < this.state.gridSize; gz++) {
      for (let gx = 0; gx < this.state.gridSize; gx++) {
        const cell = this.state.getTile(gx, gz);
        if (cell?.content?.type === 'road') {
          const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
          this._roadWaypoints.push({ x: wp.x, z: wp.z });
        }
      }
    }
  }

  update(delta) {
    this._elapsed += delta;
    const flash = Math.sin(this._elapsed * 18) > 0;
    const count = this._roadWaypoints.length;

    for (let i = 0; i < this._units.length; i++) {
      const u = this._units[i];
      u.redBar.visible = i % 2 === 0 ? flash : !flash;
      u.blueBar.visible = i % 2 === 0 ? !flash : flash;

      if (count < 2) {
        u.root.visible = false;
        continue;
      }
      u.root.visible = true;
      u.dist = (u.dist + delta * u.speed) % count;
      const idx = Math.floor(u.dist);
      const nextIdx = (idx + 1) % count;
      const frac = u.dist - idx;
      const a = this._roadWaypoints[idx];
      const b = this._roadWaypoints[nextIdx];

      // Jump cleanly if tiles are not adjacent
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 16) {
        u.root.position.set(b.x, LAND_LEVEL + 0.08, b.z);
      } else {
        u.root.position.set(a.x + dx * frac, LAND_LEVEL + 0.08, a.z + dz * frac);
        if (dSq > 0.01) u.root.rotation.y = Math.atan2(dx, dz);
      }
    }
  }

  dispose() {
    if (this._unsubGrid) this._unsubGrid();
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this.engine.scene.remove(this.group);
  }
}
