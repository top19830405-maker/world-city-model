import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';
import { getRoadMask } from '../world/roadSystem.js';
import { boxPart, cylPart, conePart, mergeOrNull } from '../buildings/buildingUtils.js';

const MAX_PEDESTRIANS = 140;
const DIRS = [
  { dx: 0, dz: -1, yaw: Math.PI, axis: 'NS' },
  { dx: 1, dz: 0, yaw: Math.PI * 0.5, axis: 'EW' },
  { dx: 0, dz: 1, yaw: 0, axis: 'NS' },
  { dx: -1, dz: 0, yaw: -Math.PI * 0.5, axis: 'EW' },
];

/**
 * InstancedMesh Pedestrian System (Day 9).
 * Walks bi-directionally along sidewalks, waits at red crosswalks,
 * animates stride bobbing, and pops open colorful umbrellas in rain.
 */
export class PedestrianSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;

    this._disposables = [];
    this._unsubs = [];
    this._roadMap = new Map();
    this._roadCells = [];
    this._peds = [];
    this._cycleDuration = 14.0;
    this._rainOpen = false;

    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);
    this._tmpEuler = new THREE.Euler();

    this._initPools();
    this._bindEvents();
    this._unsubs.push(this.state.registerWeatherReceiver(this));
  }

  _initPools() {
    const bodyGeo = mergeOrNull([
      cylPart(0.045, 0.052, 0.14, 7, { y: 0.15, colorHex: 0xffffff }), // torso (tinted per instance)
      cylPart(0.036, 0.036, 0.08, 7, { y: 0.25, colorHex: 0xf5d0b5 }), // head
      boxPart(0.032, 0.1, 0.032, { x: -0.02, y: 0.05, colorHex: 0x1e293b }), // left leg
      boxPart(0.032, 0.1, 0.032, { x: 0.02, y: 0.05, colorHex: 0x1e293b }),  // right leg
    ]);

    const umbrellaGeo = mergeOrNull([
      cylPart(0.008, 0.008, 0.18, 5, { y: 0.3, colorHex: 0x1e293b }),
      conePart(0.14, 0.06, 8, { y: 0.4, colorHex: 0xffffff }),
    ]);

    this._bodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
    });
    this._umbrellaMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
    });
    this._disposables.push(bodyGeo, umbrellaGeo, this._bodyMat, this._umbrellaMat);

    this._bodyInst = new THREE.InstancedMesh(bodyGeo, this._bodyMat, MAX_PEDESTRIANS);
    this._bodyInst.name = 'Inst_Pedestrians';
    this._bodyInst.count = 0;
    this._bodyInst.castShadow = true;
    this._bodyInst.frustumCulled = false;

    this._umbrellaInst = new THREE.InstancedMesh(umbrellaGeo, this._umbrellaMat, MAX_PEDESTRIANS);
    this._umbrellaInst.name = 'Inst_Pedestrian_Umbrellas';
    this._umbrellaInst.count = 0;
    this._umbrellaInst.frustumCulled = false;

    const palette = [0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0xec4899, 0x8b5cf6, 0xf8fafc, 0x14b8a6];
    const col = new THREE.Color();
    for (let i = 0; i < MAX_PEDESTRIANS; i++) {
      col.setHex(palette[i % palette.length]);
      this._bodyInst.setColorAt(i, col);
      col.setHex(palette[(i * 3 + 2) % palette.length]);
      this._umbrellaInst.setColorAt(i, col);
    }
    if (this._bodyInst.instanceColor) this._bodyInst.instanceColor.needsUpdate = true;
    if (this._umbrellaInst.instanceColor) this._umbrellaInst.instanceColor.needsUpdate = true;

    this.root.add(this._bodyInst, this._umbrellaInst);
  }

  _bindEvents() {
    this._unsubs.push(
      this.state.events.on('grid:tileChanged', () => this.rebuild()),
      this.state.events.on('state:loaded', () => this.rebuild())
    );
  }

  rebuild() {
    this._roadCells = [];
    this._roadMap.clear();
    const N = this.state.gridSize;
    const T = this.state.tileSize;

    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const tile = this.state.grid[gz][gx];
        if (!tile || !tile.content || tile.content.type !== 'road') continue;
        if (tile.terrain === 'water') continue;

        const mask = getRoadMask(this.state, gx, gz);
        const wp = gridToWorld(gx, gz, N, T);
        const degree =
          ((mask & 1) ? 1 : 0) +
          ((mask & 2) ? 1 : 0) +
          ((mask & 4) ? 1 : 0) +
          ((mask & 8) ? 1 : 0);

        const cell = { gx, gz, wx: wp.x, wz: wp.z, mask, degree };
        this._roadCells.push(cell);
        this._roadMap.set(`${gx},${gz}`, cell);
      }
    }

    this._peds.length = 0;
    const connected = this._roadCells.filter((c) => c.degree >= 1);
    if (connected.length === 0) {
      this._bodyInst.count = 0;
      this._umbrellaInst.count = 0;
      return;
    }

    const desired = Math.min(MAX_PEDESTRIANS, connected.length * 4);
    for (let i = 0; i < desired; i++) {
      const cell = connected[i % connected.length];
      const dirs = [];
      for (let d = 0; d < 4; d++) {
        if ((cell.mask & (1 << d)) !== 0) dirs.push(d);
      }
      const dir = dirs.length ? dirs[i % dirs.length] : 0;
      this._peds.push({
        gx: cell.gx,
        gz: cell.gz,
        dir,
        sideSign: i % 2 === 0 ? 1 : -1,
        t: (i * 0.31) % 1.0,
        speed: 0.45 + (i % 5) * 0.06,
        phase: i * 0.9,
        wx: cell.wx,
        wz: cell.wz,
      });
    }
  }

  _isCrosswalkGreen(elapsed, dir) {
    const t = elapsed % this._cycleDuration;
    const bucket = t < 5.5 ? 0 : t < 7.0 ? 1 : t < 12.5 ? 2 : 3;
    return DIRS[dir].axis === 'NS' ? bucket === 0 : bucket === 2;
  }

  update(delta, elapsed) {
    if (this._peds.length === 0) return;
    const dt = Math.min(delta, 0.05);
    let count = 0;

    for (let i = 0; i < this._peds.length; i++) {
      const p = this._peds[i];
      const cell = this._roadMap.get(`${p.gx},${p.gz}`);
      if (!cell) continue;

      const dInfo = DIRS[p.dir];
      const nextGx = p.gx + dInfo.dx;
      const nextGz = p.gz + dInfo.dz;
      const nextCell = this._roadMap.get(`${nextGx},${nextGz}`);

      let waiting = false;
      if (nextCell && nextCell.degree >= 3 && p.t > 0.72) {
        if (!this._isCrosswalkGreen(elapsed, p.dir)) {
          waiting = true;
        }
      }

      if (!waiting) {
        p.t += p.speed * dt;
        if (p.t >= 1.0) {
          p.t -= 1.0;
          if (nextCell) {
            p.gx = nextGx;
            p.gz = nextGz;
            const reverse = (p.dir + 2) % 4;
            const opts = [];
            for (let d = 0; d < 4; d++) {
              if ((nextCell.mask & (1 << d)) !== 0 && d !== reverse) opts.push(d);
            }
            if (opts.length > 0) {
              p.dir = opts.includes(p.dir) && Math.random() < 0.7 ? p.dir : opts[Math.floor(Math.random() * opts.length)];
            } else {
              p.dir = reverse;
            }
          } else {
            p.dir = (p.dir + 2) % 4;
          }
        }
      }

      const cur = this._roadMap.get(`${p.gx},${p.gz}`) || cell;
      const curDir = DIRS[p.dir];
      const sideX = -curDir.dz * 0.8 * p.sideSign;
      const sideZ = curDir.dx * 0.8 * p.sideSign;
      const prog = p.t - 0.5;

      p.wx = cur.wx + curDir.dx * prog * 2.0 + sideX;
      p.wz = cur.wz + curDir.dz * prog * 2.0 + sideZ;

      const bob = waiting ? 0 : Math.abs(Math.sin(elapsed * 9.0 + p.phase)) * 0.025;
      this._tmpPos.set(p.wx, LAND_LEVEL + 0.11 + bob, p.wz);
      this._tmpEuler.set(0, curDir.yaw, waiting ? 0 : Math.sin(elapsed * 9.0 + p.phase) * 0.06);
      this._tmpQuat.setFromEuler(this._tmpEuler);
      this._tmpScale.set(1, 1, 1);
      this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);

      this._bodyInst.setMatrixAt(count, this._tmpMatrix);
      if (this._rainOpen) {
        this._umbrellaInst.setMatrixAt(count, this._tmpMatrix);
      }
      count++;
    }

    this._bodyInst.count = count;
    this._bodyInst.instanceMatrix.needsUpdate = true;

    this._umbrellaInst.count = this._rainOpen ? count : 0;
    if (this._rainOpen) {
      this._umbrellaInst.instanceMatrix.needsUpdate = true;
    }
  }

  onWeatherUpdate({ rainIntensity = 0, wetness = 0 }) {
    this._rainOpen = rainIntensity > 0.35 || wetness > 0.65;
  }

  dispose() {
    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;
    this.root.remove(this._bodyInst, this._umbrellaInst);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
