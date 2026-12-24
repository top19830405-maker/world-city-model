import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';

const MAX_ROOFTOPS = 1024;

/**
 * Day 26: Rooftop Architectural Details (InstancedMesh, 3 Draw Calls total).
 * Automatically equips Lv3 Commercial skyscrapers with illuminated helipad rings
 * and solar panels, and Lv3 Residential towers with glowing rooftop infinity pools.
 */
export class RooftopDetailsSystem {
  constructor(parentGroup, state) {
    this.parentGroup = parentGroup;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'RooftopDetailsSystem';

    this.nightFactor = 0;
    this._dummy = new THREE.Object3D();

    // 1. Helipad glowing perimeter ring (com_lv3)
    this._heliGeo = new THREE.TorusGeometry(0.42, 0.045, 6, 16);
    this._heliGeo.rotateX(Math.PI * 0.5);
    this._heliMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    this._heliMesh = new THREE.InstancedMesh(this._heliGeo, this._heliMat, MAX_ROOFTOPS);
    this._heliMesh.count = 0;

    // 2. Rooftop infinity pool water surface (res_lv3)
    this._poolGeo = new THREE.BoxGeometry(0.75, 0.08, 0.52);
    this._poolMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 0.3,
      roughness: 0.15,
    });
    this._poolMesh = new THREE.InstancedMesh(this._poolGeo, this._poolMat, MAX_ROOFTOPS);
    this._poolMesh.count = 0;

    // 3. Angled solar panel arrays (com_lv2 / res_lv2)
    this._solarGeo = new THREE.BoxGeometry(0.68, 0.05, 0.45);
    this._solarMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a8a,
      roughness: 0.2,
      metalness: 0.75,
    });
    this._solarMesh = new THREE.InstancedMesh(this._solarGeo, this._solarMat, MAX_ROOFTOPS);
    this._solarMesh.count = 0;

    this.group.add(this._heliMesh, this._poolMesh, this._solarMesh);
    this.parentGroup.add(this.group);

    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubGrid = this.state.events.on('grid:tileChanged', () => this.rebuild());
    this.rebuild();
  }

  rebuild() {
    let heliCount = 0;
    let poolCount = 0;
    let solarCount = 0;

    for (let gz = 0; gz < this.state.gridSize; gz++) {
      for (let gx = 0; gx < this.state.gridSize; gx++) {
        const type = this.state.getTile(gx, gz)?.content?.type;
        if (!type) continue;
        const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);

        if (type === 'com_lv3' && heliCount < MAX_ROOFTOPS) {
          this._dummy.position.set(wp.x, LAND_LEVEL + 6.95, wp.z);
          this._dummy.rotation.set(0, 0, 0);
          this._dummy.scale.set(1, 1, 1);
          this._dummy.updateMatrix();
          this._heliMesh.setMatrixAt(heliCount++, this._dummy.matrix);
        } else if (type === 'res_lv3' && poolCount < MAX_ROOFTOPS) {
          this._dummy.position.set(wp.x, LAND_LEVEL + 4.92, wp.z);
          this._dummy.rotation.set(0, 0, 0);
          this._dummy.scale.set(1, 1, 1);
          this._dummy.updateMatrix();
          this._poolMesh.setMatrixAt(poolCount++, this._dummy.matrix);
        } else if ((type === 'com_lv2' || type === 'res_lv2') && solarCount < MAX_ROOFTOPS) {
          const roofY = type === 'com_lv2' ? 4.45 : 3.25;
          this._dummy.position.set(wp.x, LAND_LEVEL + roofY, wp.z);
          this._dummy.rotation.set(0.28, 0, 0);
          this._dummy.scale.set(1, 1, 1);
          this._dummy.updateMatrix();
          this._solarMesh.setMatrixAt(solarCount++, this._dummy.matrix);
        }
      }
    }

    this._heliMesh.count = heliCount;
    this._poolMesh.count = poolCount;
    this._solarMesh.count = solarCount;
    this._heliMesh.instanceMatrix.needsUpdate = true;
    this._poolMesh.instanceMatrix.needsUpdate = true;
    this._solarMesh.instanceMatrix.needsUpdate = true;
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
    this._poolMat.emissiveIntensity = 0.25 + this.nightFactor * 1.45;
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubGrid) this._unsubGrid();
    this._heliGeo.dispose();
    this._heliMat.dispose();
    this._poolGeo.dispose();
    this._poolMat.dispose();
    this._solarGeo.dispose();
    this._solarMat.dispose();
    this.parentGroup.remove(this.group);
  }
}
