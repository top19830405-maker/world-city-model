import * as THREE from 'three';
import { LAND_LEVEL, getRiverCenterGz, getRiverHalfWidth } from './terrain.js';
import { boxPart, mergeOrNull } from '../buildings/buildingUtils.js';

const BOARDWALK_SEGMENTS = 56;

/**
 * Riverwalk Wooden Boardwalk & Night Ground-Light Promenade (Day 13).
 * Adds timber boardwalk decks & glowing ground-recessed path lights along the waterfront.
 */
export class RiverwalkParkSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;
    this._disposables = [];

    this._initBoardwalk();
    this._unsubDayNight = this.state.registerDayNightReceiver(this);
  }

  _initBoardwalk() {
    const deckGeo = mergeOrNull([
      boxPart(1.62, 0.06, 0.92, { y: 0.03, colorHex: 0x8b5a2b }),
      boxPart(1.62, 0.07, 0.06, { y: 0.035, z: -0.44, colorHex: 0x5c3a1e }),
      boxPart(1.62, 0.07, 0.06, { y: 0.035, z: 0.44, colorHex: 0x5c3a1e }),
    ]);

    const lampGeo = mergeOrNull([
      boxPart(0.14, 0.03, 0.14, { x: -0.55, y: 0.07, z: 0.25 }),
      boxPart(0.14, 0.03, 0.14, { x: 0.55, y: 0.07, z: -0.25 }),
    ]);

    this._deckMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
    });
    this._lampMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.2,
      roughness: 0.2,
    });

    this._disposables.push(deckGeo, lampGeo, this._deckMat, this._lampMat);

    this._deckInst = new THREE.InstancedMesh(deckGeo, this._deckMat, BOARDWALK_SEGMENTS);
    this._lampInst = new THREE.InstancedMesh(lampGeo, this._lampMat, BOARDWALK_SEGMENTS);
    this._deckInst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const span = N * T;

    let count = 0;
    for (let i = 0; i < 28; i++) {
      const wx = -span * 0.46 + (i / 28) * span * 0.92;
      const gx = wx / T + N * 0.5;
      const gzCenter = getRiverCenterGz(gx, N);
      const halfW = getRiverHalfWidth(gx, N);
      for (const side of [-1, 1]) {
        if (count >= BOARDWALK_SEGMENTS) break;
        const wz = (gzCenter + side * (halfW + 0.55) - N * 0.5) * T;
        dummy.position.set(wx, LAND_LEVEL, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        this._deckInst.setMatrixAt(count, dummy.matrix);
        this._lampInst.setMatrixAt(count, dummy.matrix);
        count++;
      }
    }

    this._deckInst.count = count;
    this._lampInst.count = count;
    this._deckInst.instanceMatrix.needsUpdate = true;
    this._lampInst.instanceMatrix.needsUpdate = true;

    this.root.add(this._deckInst, this._lampInst);
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    this._lampMat.emissiveIntensity = 0.2 + nightFactor * 2.15;
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    this.root.remove(this._deckInst, this._lampInst);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
