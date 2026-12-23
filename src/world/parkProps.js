import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from './terrain.js';
import { boxPart, cylPart, conePart, mergeOrNull } from '../buildings/buildingUtils.js';

const MAX_PARKS = 128;
const MAX_SPRAY_DROPS = 240;

/**
 * Park Fountain Plaza & Benches System (Day 9).
 * Renders stone fountain basins, tiered spouts, park benches, trees,
 * night-glowing fountain ring lights, and animated InstancedMesh water spray droplets.
 */
export class ParkPropsSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this.group = new THREE.Group();
    this.group.name = 'ParkPropsSystem';

    this._disposables = [];
    this._unsubs = [];
    this._fountainCenters = [];

    this._drops = Array.from({ length: MAX_SPRAY_DROPS }, () => ({
      active: false,
      age: 0,
      life: 1.0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    }));
    this._dropCursor = 0;
    this._spawnAccum = 0;

    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);
    this._tmpEuler = new THREE.Euler();

    this._initPools();
    this._bindEvents();

    this._unsubs.push(this.state.registerDayNightReceiver(this));
  }

  _initPools() {
    const parkParts = [
      // Granite plaza pavers
      boxPart(1.94, 0.08, 1.94, { y: 0.04, colorHex: 0x94a3b8 }),
      // Octagonal fountain basin + water surface + tiered spout
      cylPart(0.58, 0.64, 0.18, 12, { y: 0.14, colorHex: 0xcbd5e1 }),
      cylPart(0.5, 0.5, 0.04, 12, { y: 0.21, colorHex: 0x0ea5e9 }),
      cylPart(0.12, 0.16, 0.34, 8, { y: 0.35, colorHex: 0xe2e8f0 }),
      cylPart(0.24, 0.1, 0.08, 10, { y: 0.44, colorHex: 0xdbeafe }),
      // Two wooden park benches flanking the fountain
      boxPart(0.56, 0.05, 0.18, { x: -0.68, y: 0.18, z: 0.68, ry: Math.PI * 0.25, colorHex: 0x92400e }),
      boxPart(0.56, 0.05, 0.18, { x: 0.68, y: 0.18, z: -0.68, ry: Math.PI * 0.25, colorHex: 0x92400e }),
      // Corner ornamental trees
      cylPart(0.05, 0.07, 0.36, 6, { x: -0.74, y: 0.26, z: -0.74, colorHex: 0x78350f }),
      conePart(0.24, 0.48, 8, { x: -0.74, y: 0.62, z: -0.74, colorHex: 0x2e7d32 }),
      cylPart(0.05, 0.07, 0.36, 6, { x: 0.74, y: 0.26, z: 0.74, colorHex: 0x78350f }),
      conePart(0.24, 0.48, 8, { x: 0.74, y: 0.62, z: 0.74, colorHex: 0x388e3c }),
    ];
    const parkGeo = mergeOrNull(parkParts);

    const glowRingGeo = new THREE.TorusGeometry(0.46, 0.03, 6, 16);
    glowRingGeo.rotateX(Math.PI * 0.5);
    glowRingGeo.translate(0, 0.23, 0);

    const dropGeo = new THREE.SphereGeometry(0.035, 5, 4);

    this._parkMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.68,
      metalness: 0.08,
    });
    this._glowMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    this._dropMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(0x7dd3fc),
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.78,
    });

    this._disposables.push(parkGeo, glowRingGeo, dropGeo, this._parkMat, this._glowMat, this._dropMat);

    this._parkInst = new THREE.InstancedMesh(parkGeo, this._parkMat, MAX_PARKS);
    this._glowInst = new THREE.InstancedMesh(glowRingGeo, this._glowMat, MAX_PARKS);
    this._dropInst = new THREE.InstancedMesh(dropGeo, this._dropMat, MAX_SPRAY_DROPS);

    this._parkInst.castShadow = true;
    this._parkInst.receiveShadow = true;
    for (const inst of [this._parkInst, this._glowInst, this._dropInst]) {
      inst.count = 0;
      inst.frustumCulled = false;
      this.group.add(inst);
    }
  }

  _bindEvents() {
    this._unsubs.push(
      this.state.events.on('grid:tileChanged', () => this.rebuild()),
      this.state.events.on('state:loaded', () => this.rebuild())
    );
  }

  rebuild() {
    let count = 0;
    this._fountainCenters = [];
    const N = this.state.gridSize;
    const T = this.state.tileSize;

    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const tile = this.state.grid[gz][gx];
        if (!tile || !tile.content || tile.content.type !== 'park_fountain') continue;
        if (count >= MAX_PARKS) break;

        const wp = gridToWorld(gx, gz, N, T);
        this._tmpPos.set(wp.x, LAND_LEVEL, wp.z);
        this._tmpEuler.set(0, (tile.content.rotation ?? 0) * Math.PI * 0.5, 0);
        this._tmpQuat.setFromEuler(this._tmpEuler);
        this._tmpScale.set(1, 1, 1);
        this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);

        this._parkInst.setMatrixAt(count, this._tmpMatrix);
        this._glowInst.setMatrixAt(count, this._tmpMatrix);
        this._fountainCenters.push({ x: wp.x, y: LAND_LEVEL + 0.52, z: wp.z });
        count++;
      }
    }

    this._parkInst.count = count;
    this._glowInst.count = count;
    this._parkInst.instanceMatrix.needsUpdate = true;
    this._glowInst.instanceMatrix.needsUpdate = true;
  }

  update(delta) {
    if (this._fountainCenters.length === 0) {
      if (this._dropInst.count !== 0) this._dropInst.count = 0;
      return;
    }

    this._spawnAccum += delta * Math.min(90, this._fountainCenters.length * 36);
    while (this._spawnAccum >= 1) {
      this._spawnAccum -= 1;
      const src = this._fountainCenters[Math.floor(Math.random() * this._fountainCenters.length)];
      const d = this._drops[this._dropCursor];
      this._dropCursor = (this._dropCursor + 1) % MAX_SPRAY_DROPS;

      const ang = Math.random() * Math.PI * 2;
      const spd = 0.25 + Math.random() * 0.35;
      d.active = true;
      d.age = 0;
      d.life = 0.65 + Math.random() * 0.3;
      d.x = src.x;
      d.y = src.y;
      d.z = src.z;
      d.vx = Math.cos(ang) * spd;
      d.vy = 1.65 + Math.random() * 0.45;
      d.vz = Math.sin(ang) * spd;
    }

    let count = 0;
    for (let i = 0; i < MAX_SPRAY_DROPS; i++) {
      const d = this._drops[i];
      if (!d.active) continue;
      d.age += delta;
      if (d.age >= d.life) {
        d.active = false;
        continue;
      }
      d.vy -= 4.8 * delta;
      d.x += d.vx * delta;
      d.y += d.vy * delta;
      d.z += d.vz * delta;

      this._tmpPos.set(d.x, Math.max(LAND_LEVEL + 0.22, d.y), d.z);
      this._tmpScale.set(1, 1, 1);
      this._tmpQuat.set(0, 0, 0, 1);
      this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this._dropInst.setMatrixAt(count++, this._tmpMatrix);
    }
    this._dropInst.count = count;
    this._dropInst.instanceMatrix.needsUpdate = true;
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    this._glowMat.emissiveIntensity = 0.35 + nightFactor * 2.25;
    this._dropMat.emissiveIntensity = 0.2 + nightFactor * 1.1;
  }

  dispose() {
    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;
    this.group.remove(this._parkInst, this._glowInst, this._dropInst);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
