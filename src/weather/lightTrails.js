import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';

const MAX_TRAILS = 160;

/**
 * Day 24: Cinematic Night Long-Exposure Traffic Light Trails (2 Draw Calls).
 * Flows glowing white headlight and crimson taillight streaks along road tiles.
 */
export class LightTrailsSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'LightTrailsSystem';

    this.enabled = false;
    this.nightFactor = 0;
    this._elapsed = 0;
    this._roads = [];
    this._dummy = new THREE.Object3D();

    this._geo = new THREE.BoxGeometry(0.14, 0.06, 2.4);
    this._headMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this._tailMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this._headMesh = new THREE.InstancedMesh(this._geo, this._headMat, MAX_TRAILS);
    this._tailMesh = new THREE.InstancedMesh(this._geo, this._tailMat, MAX_TRAILS);
    this._headMesh.frustumCulled = false;
    this._tailMesh.frustumCulled = false;
    this._headMesh.visible = false;
    this._tailMesh.visible = false;
    this.group.add(this._headMesh, this._tailMesh);

    this.engine.scene.add(this.group);
    this.rebuild();

    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubGrid = this.state.events.on('grid:tileChanged', () => this.rebuild());
    this._unsubToggle = this.state.events.on('ui:toggleLightTrails', (on) => {
      this.enabled = typeof on === 'boolean' ? on : !this.enabled;
    });
  }

  rebuild() {
    this._roads.length = 0;
    for (let gz = 0; gz < this.state.gridSize; gz++) {
      for (let gx = 0; gx < this.state.gridSize; gx++) {
        if (this.state.getTile(gx, gz)?.content?.type === 'road') {
          const east = this.state.getTile(gx + 1, gz)?.content?.type === 'road';
          const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
          this._roads.push({ x: wp.x, z: wp.z, horiz: east });
        }
      }
    }
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
  }

  update(delta) {
    this._elapsed += delta;
    const show = (this.enabled || this.nightFactor > 0.65) && this._roads.length > 0;
    this._headMesh.visible = show;
    this._tailMesh.visible = show;
    if (!show) return;

    const count = Math.min(MAX_TRAILS, this._roads.length);
    this._headMesh.count = count;
    this._tailMesh.count = count;

    for (let i = 0; i < count; i++) {
      const r = this._roads[(i * 3) % this._roads.length];
      const slide = ((this._elapsed * 4.5 + i * 0.37) % 2) - 1;
      const yaw = r.horiz ? Math.PI * 0.5 : 0;

      // Headlight lane
      this._dummy.position.set(
        r.x + (r.horiz ? slide : 0.32),
        LAND_LEVEL + 0.22,
        r.z + (r.horiz ? 0.32 : slide)
      );
      this._dummy.rotation.set(0, yaw, 0);
      this._dummy.scale.set(1, 1, 0.8 + 0.4 * Math.sin(this._elapsed * 4 + i));
      this._dummy.updateMatrix();
      this._headMesh.setMatrixAt(i, this._dummy.matrix);

      // Taillight opposite lane
      this._dummy.position.set(
        r.x + (r.horiz ? -slide : -0.32),
        LAND_LEVEL + 0.22,
        r.z + (r.horiz ? -0.32 : -slide)
      );
      this._dummy.updateMatrix();
      this._tailMesh.setMatrixAt(i, this._dummy.matrix);
    }

    this._headMesh.instanceMatrix.needsUpdate = true;
    this._tailMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubGrid) this._unsubGrid();
    if (this._unsubToggle) this._unsubToggle();
    this._geo.dispose();
    this._headMat.dispose();
    this._tailMat.dispose();
    this.engine.scene.remove(this.group);
  }
}
