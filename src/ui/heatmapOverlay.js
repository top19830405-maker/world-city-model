import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';
import { TILE_ECONOMICS } from '../core/economy.js';

/**
 * 3D Ground Heatmap Overlay (Day 12).
 * Visualizes Land Value ('landValue') and Power Coverage ('power') across the 48x48 grid
 * using a single InstancedMesh with per-instance colors.
 */
export class HeatmapOverlay {
  constructor(scene, state) {
    this.scene = scene;
    this.state = state;

    const N = this.state.gridSize;
    const maxTiles = N * N;

    const geo = new THREE.PlaneGeometry(1.88, 1.88);
    geo.rotateX(-Math.PI * 0.5);
    this._mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this._geo = geo;

    this._inst = new THREE.InstancedMesh(geo, this._mat, maxTiles);
    this._inst.name = 'HeatmapOverlayMesh';
    this._inst.visible = false;
    this._inst.count = 0;
    this._inst.frustumCulled = false;
    this.scene.add(this._inst);

    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);
    this._tmpCol = new THREE.Color();

    this._unsubMode = this.state.events.on('ui:setHeatmap', (mode) => this.setMode(mode));
    this._unsubTile = this.state.events.on('grid:tileChanged', () => {
      if (this.state.heatmapMode !== 'none') this.refresh();
    });
  }

  setMode(mode) {
    this.state.heatmapMode = mode || 'none';
    if (this.state.heatmapMode === 'none') {
      this._inst.visible = false;
      return;
    }
    this._inst.visible = true;
    this.refresh();
  }

  refresh() {
    const mode = this.state.heatmapMode;
    if (mode === 'none') return;

    const N = this.state.gridSize;
    const T = this.state.tileSize;

    // Collect emitters (parks/landmarks/commercial for landValue; factories/substations for power)
    const emitters = [];
    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const cell = this.state.grid[gz][gx];
        if (!cell || !cell.content) continue;
        const spec = TILE_ECONOMICS[cell.content.type];
        if (mode === 'landValue' && spec && spec.landBoost !== 0) {
          emitters.push({ gx, gz, val: spec.landBoost, radius: 7.5 });
        } else if (mode === 'power' && spec && spec.power > 0) {
          emitters.push({ gx, gz, val: 1.0, radius: 14.0 });
        }
      }
    }

    let count = 0;
    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const cell = this.state.grid[gz][gx];
        if (!cell || cell.terrain === 'water') continue;

        let score = cell.terrain === 'embankment' && mode === 'landValue' ? 0.35 : 0.12;
        for (const e of emitters) {
          const d = Math.hypot(gx - e.gx, gz - e.gz);
          if (d <= e.radius) {
            const w = 1 - d / e.radius;
            score += (mode === 'landValue' ? e.val * 0.035 : e.val) * w;
          }
        }
        score = Math.max(0, Math.min(1, score));

        if (mode === 'landValue') {
          // Low (slate-blue) -> Mid (emerald) -> High (amber-gold)
          if (score < 0.5) {
            this._tmpCol.setRGB(0.15, 0.35 + score, 0.75 - score * 0.6);
          } else {
            const t = (score - 0.5) * 2;
            this._tmpCol.setRGB(0.15 + t * 0.85, 0.85 - t * 0.15, 0.2);
          }
        } else {
          // Power: Red (unpowered) -> Cyan/Green (powered)
          this._tmpCol.setRGB(1.0 - score * 0.82, 0.22 + score * 0.72, 0.25 + score * 0.7);
        }

        const wp = gridToWorld(gx, gz, N, T);
        this._tmpPos.set(wp.x, LAND_LEVEL + 0.035, wp.z);
        this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
        this._inst.setMatrixAt(count, this._tmpMatrix);
        this._inst.setColorAt(count, this._tmpCol);
        count++;
      }
    }

    this._inst.count = count;
    this._inst.instanceMatrix.needsUpdate = true;
    if (this._inst.instanceColor) this._inst.instanceColor.needsUpdate = true;
  }

  dispose() {
    if (this._unsubMode) this._unsubMode();
    if (this._unsubTile) this._unsubTile();
    this.scene.remove(this._inst);
    this._geo.dispose();
    this._mat.dispose();
  }
}
