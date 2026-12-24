import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from './terrain.js';

const MAX_TREES = 4096;
const MAX_STALLS = 1024;
const MAX_IND_PROPS = 1024;

/**
 * Streetscape & District Micro-Landscape System (InstancedMesh, 6 Draw Calls total).
 * Populates empty pocket alleys, boulevard medians, night-market avenues, and industrial yards:
 *  - Lush multi-tone avenue shade trees & planter boxes in residential/commercial districts
 *  - Warm-glowing night-market / street-food stalls with striped awnings along downtown roads
 *  - Industrial pipe-rack arches & tall halogen floodlight masts in the east industrial district
 */
export class StreetscapeDecorSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'StreetscapeDecorSystem';

    this.nightFactor = 0;
    this._disposables = [];
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this._initMeshes();
    this.engine.scene.add(this.group);

    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubGrid = this.state.events.on('grid:tileChanged', () => this.rebuild());
  }

  _initMeshes() {
    // 1. Avenue Tree Trunks + Canopies (2 Draw Calls)
    const trunkGeo = new THREE.CylinderGeometry(0.08, 0.12, 0.72, 6);
    trunkGeo.translate(0, 0.36, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.92 });
    this._trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, MAX_TREES);
    this._trunkMesh.count = 0;

    const canopyGeo = new THREE.DodecahedronGeometry(0.46, 0);
    canopyGeo.translate(0, 0.98, 0);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    this._canopyMesh = new THREE.InstancedMesh(canopyGeo, canopyMat, MAX_TREES);
    this._canopyMesh.count = 0;

    // 2. Downtown Street-Market Stalls / Kiosks (Body + Glowing Warm Counter, 2 Draw Calls)
    const stallGeo = new THREE.BoxGeometry(0.88, 0.62, 0.68);
    stallGeo.translate(0, 0.31, 0);
    const stallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    this._stallMesh = new THREE.InstancedMesh(stallGeo, stallMat, MAX_STALLS);
    this._stallMesh.count = 0;

    const awningGeo = new THREE.BoxGeometry(0.98, 0.14, 0.82);
    awningGeo.translate(0, 0.72, 0);
    this._awningMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xffb703),
      emissiveIntensity: 0.15,
      roughness: 0.5,
    });
    this._awningMesh = new THREE.InstancedMesh(awningGeo, this._awningMat, MAX_STALLS);
    this._awningMesh.count = 0;

    // 3. Industrial Yard Floodlight Masts & Pipe Frames (Pole + Bright Sodium Lamp, 2 Draw Calls)
    const mastGeo = new THREE.CylinderGeometry(0.05, 0.08, 2.35, 6);
    mastGeo.translate(0, 1.18, 0);
    const mastMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.55, metalness: 0.72 });
    this._mastMesh = new THREE.InstancedMesh(mastGeo, mastMat, MAX_IND_PROPS);
    this._mastMesh.count = 0;

    const lampGeo = new THREE.BoxGeometry(0.36, 0.14, 0.22);
    lampGeo.translate(0, 2.38, 0);
    this._indLampMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.2,
      roughness: 0.2,
    });
    this._indLampMesh = new THREE.InstancedMesh(lampGeo, this._indLampMat, MAX_IND_PROPS);
    this._indLampMesh.count = 0;

    this.group.add(
      this._trunkMesh,
      this._canopyMesh,
      this._stallMesh,
      this._awningMesh,
      this._mastMesh,
      this._indLampMesh
    );

    this._disposables.push(
      trunkGeo, trunkMat, canopyGeo, canopyMat,
      stallGeo, stallMat, awningGeo, this._awningMat,
      mastGeo, mastMat, lampGeo, this._indLampMat
    );
  }

  rebuild() {
    let treeIdx = 0;
    let stallIdx = 0;
    let indIdx = 0;

    const gs = this.state.gridSize;
    const treeColors = [0x22c55e, 0x16a34a, 0x4ade80, 0x86efac, 0xf9a8d4, 0xfbbf24];
    const awningColors = [0xef4444, 0xf59e0b, 0x0ea5e9, 0xec4899, 0x10b981];

    for (let gz = 4; gz < gs - 4; gz++) {
      for (let gx = 4; gx < gs - 4; gx++) {
        const cell = this.state.getTile(gx, gz);
        if (!cell || cell.terrain !== 'land' || cell.content) continue;

        // Inspect immediate 4 neighbors to classify the pocket space
        let nearRoad = false;
        let nearCom = false;
        let nearRes = false;
        let nearInd = false;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const t = this.state.getTile(gx + dx, gz + dz)?.content?.type;
          if (!t) continue;
          if (t === 'road') nearRoad = true;
          else if (t.startsWith('com_')) nearCom = true;
          else if (t.startsWith('res_')) nearRes = true;
          else if (t.startsWith('ind_')) nearInd = true;
        }

        if (!nearRoad && !nearCom && !nearRes && !nearInd) continue;

        const wp = gridToWorld(gx, gz, gs, this.state.tileSize);
        const h = ((gx * 73 + gz * 37) & 31);

        if (nearInd && indIdx < MAX_IND_PROPS && h % 2 === 0) {
          // Industrial yard floodlight mast + service bollard
          this._dummy.position.set(wp.x, LAND_LEVEL, wp.z);
          this._dummy.rotation.set(0, (h % 4) * Math.PI * 0.5, 0);
          this._dummy.scale.set(1, 0.9 + (h % 5) * 0.08, 1);
          this._dummy.updateMatrix();
          this._mastMesh.setMatrixAt(indIdx, this._dummy.matrix);
          this._indLampMesh.setMatrixAt(indIdx, this._dummy.matrix);
          indIdx++;
        } else if (nearCom && nearRoad && stallIdx < MAX_STALLS && h % 3 === 0) {
          // Downtown street-market stall / glowing kiosk
          this._dummy.position.set(wp.x, LAND_LEVEL, wp.z);
          this._dummy.rotation.set(0, (h % 4) * Math.PI * 0.5, 0);
          this._dummy.scale.set(1, 1, 1);
          this._dummy.updateMatrix();
          this._stallMesh.setMatrixAt(stallIdx, this._dummy.matrix);
          this._awningMesh.setMatrixAt(stallIdx, this._dummy.matrix);
          this._color.setHex(0xe2e8f0);
          this._stallMesh.setColorAt(stallIdx, this._color);
          this._color.setHex(awningColors[h % awningColors.length]);
          this._awningMesh.setColorAt(stallIdx, this._color);
          stallIdx++;
        } else if ((nearRes || nearRoad || nearCom) && treeIdx < MAX_TREES && h % 2 === 0) {
          // Street-side pocket grove / boulevard shade trees (2 trees per pocket tile)
          const offsets = [[-0.42, -0.32], [0.42, 0.35]];
          for (let k = 0; k < offsets.length && treeIdx < MAX_TREES; k++) {
            const [ox, oz] = offsets[k];
            const s = 0.78 + ((h + k * 7) % 6) * 0.1;
            this._dummy.position.set(wp.x + ox, LAND_LEVEL, wp.z + oz);
            this._dummy.rotation.set(0, (h + k) * 0.9, 0);
            this._dummy.scale.set(s, s * 1.08, s);
            this._dummy.updateMatrix();
            this._trunkMesh.setMatrixAt(treeIdx, this._dummy.matrix);
            this._canopyMesh.setMatrixAt(treeIdx, this._dummy.matrix);
            this._color.setHex(treeColors[(h + k * 3) % treeColors.length]);
            this._canopyMesh.setColorAt(treeIdx, this._color);
            treeIdx++;
          }
        }
      }
    }

    this._trunkMesh.count = treeIdx;
    this._canopyMesh.count = treeIdx;
    this._stallMesh.count = stallIdx;
    this._awningMesh.count = stallIdx;
    this._mastMesh.count = indIdx;
    this._indLampMesh.count = indIdx;

    for (const m of [
      this._trunkMesh,
      this._canopyMesh,
      this._stallMesh,
      this._awningMesh,
      this._mastMesh,
      this._indLampMesh,
    ]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
    this._awningMat.emissiveIntensity = 0.15 + this.nightFactor * 1.35;
    this._indLampMat.emissiveIntensity = 0.2 + this.nightFactor * 2.4;
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubGrid) this._unsubGrid();
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this.engine.scene.remove(this.group);
  }
}
