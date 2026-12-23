import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';
import { getRoadMask } from '../world/roadSystem.js';
import { VEHICLE_TYPES, buildVehicleBodyGeometry } from './vehicleModels.js';
import { boxPart, mergeOrNull } from '../buildings/buildingUtils.js';

const MAX_VEHICLES = 120;
const DIRS = [
  { dx: 0, dz: -1, yaw: Math.PI, axis: 'NS' },       // 0: North (-Z)
  { dx: 1, dz: 0, yaw: Math.PI * 0.5, axis: 'EW' },  // 1: East (+X)
  { dx: 0, dz: 1, yaw: 0, axis: 'NS' },              // 2: South (+Z)
  { dx: -1, dz: 0, yaw: -Math.PI * 0.5, axis: 'EW' }, // 3: West (-X)
];

/**
 * InstancedMesh Smart Multi-Vehicle Traffic System (Day 8).
 * Drives 100+ vehicles across 5 archetypes on the right-hand lane,
 * obeys 14s traffic-light queues at intersections, maintains safe following distance,
 * blinks turn signals, emergency strobes, and night headlights + light cones.
 */
export class TrafficSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;

    this._disposables = [];
    this._unsubs = [];
    this._roadCells = []; // { gx, gz, wx, wy, wz, mask, degree, neighbors }
    this._roadMap = new Map();
    this._vehicles = [];
    this._nightFactor = this.state.nightFactor ?? 0;
    this._cycleDuration = 14.0;

    // Reusable scratch objects (zero per-frame allocations)
    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);
    this._tmpEuler = new THREE.Euler();

    this._initPools();
    this._bindEvents();

    this._unsubs.push(this.state.registerDayNightReceiver(this));
    this._unsubs.push(this.state.registerWeatherReceiver(this));
  }

  _initPools() {
    this._bodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.48,
    });
    this._headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.5,
      roughness: 0.15,
    });
    this._coneMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this._taillightMat = new THREE.MeshStandardMaterial({
      color: 0xff2d20,
      emissive: new THREE.Color(0xff1e14),
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    this._redStrobeMat = new THREE.MeshStandardMaterial({
      color: 0xff2222,
      emissive: new THREE.Color(0xff1111),
      emissiveIntensity: 2.6,
      roughness: 0.15,
    });
    this._blueStrobeMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x0ea5e9),
      emissiveIntensity: 2.6,
      roughness: 0.15,
    });
    this._turnMat = new THREE.MeshStandardMaterial({
      color: 0xffb800,
      emissive: new THREE.Color(0xffaa00),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this._disposables.push(
      this._bodyMat,
      this._headlightMat,
      this._coneMat,
      this._taillightMat,
      this._redStrobeMat,
      this._blueStrobeMat,
      this._turnMat
    );

    this._bodyPools = new Map();
    for (const type of VEHICLE_TYPES) {
      const geo = buildVehicleBodyGeometry(type);
      const inst = new THREE.InstancedMesh(geo, this._bodyMat, MAX_VEHICLES);
      inst.name = `Inst_Traffic_${type}`;
      inst.count = 0;
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      this.root.add(inst);
      this._bodyPools.set(type, inst);
      this._disposables.push(geo);
    }

    // Shared headlight & taillight & strobe InstancedMeshes
    const headGeo = mergeOrNull([
      boxPart(0.08, 0.045, 0.03, { x: -0.11, y: 0.14, z: 0.37 }),
      boxPart(0.08, 0.045, 0.03, { x: 0.11, y: 0.14, z: 0.37 }),
    ]);
    const coneGeo = new THREE.ConeGeometry(0.24, 0.95, 8, 1, true);
    coneGeo.rotateX(-Math.PI * 0.5);
    coneGeo.translate(0, 0.13, 0.85);

    const tailGeo = mergeOrNull([
      boxPart(0.08, 0.045, 0.03, { x: -0.11, y: 0.14, z: -0.37 }),
      boxPart(0.08, 0.045, 0.03, { x: 0.11, y: 0.14, z: -0.37 }),
    ]);
    const strobeRedGeo = boxPart(0.09, 0.05, 0.07, { x: -0.06, y: 0.35, z: -0.04 });
    const strobeBlueGeo = boxPart(0.09, 0.05, 0.07, { x: 0.06, y: 0.35, z: -0.04 });
    const turnGeo = boxPart(0.06, 0.045, 0.06, { x: 0.18, y: 0.15, z: 0.32 });

    this._disposables.push(headGeo, coneGeo, tailGeo, strobeRedGeo, strobeBlueGeo, turnGeo);

    this._headInst = new THREE.InstancedMesh(headGeo, this._headlightMat, MAX_VEHICLES);
    this._coneInst = new THREE.InstancedMesh(coneGeo, this._coneMat, MAX_VEHICLES);
    this._tailInst = new THREE.InstancedMesh(tailGeo, this._taillightMat, MAX_VEHICLES);
    this._strobeRedInst = new THREE.InstancedMesh(strobeRedGeo, this._redStrobeMat, 32);
    this._strobeBlueInst = new THREE.InstancedMesh(strobeBlueGeo, this._blueStrobeMat, 32);
    this._turnInst = new THREE.InstancedMesh(turnGeo, this._turnMat, MAX_VEHICLES);

    for (const inst of [
      this._headInst,
      this._coneInst,
      this._tailInst,
      this._strobeRedInst,
      this._strobeBlueInst,
      this._turnInst,
    ]) {
      inst.count = 0;
      inst.frustumCulled = false;
      this.root.add(inst);
    }
  }

  _bindEvents() {
    this._unsubs.push(
      this.state.events.on('grid:tileChanged', () => this.rebuildNetwork()),
      this.state.events.on('state:loaded', () => this.rebuildNetwork())
    );
  }

  rebuildNetwork() {
    this._roadCells = [];
    this._roadMap.clear();
    const N = this.state.gridSize;
    const T = this.state.tileSize;

    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const tile = this.state.grid[gz][gx];
        if (!tile || !tile.content || tile.content.type !== 'road') continue;

        const mask = getRoadMask(this.state, gx, gz);
        const wp = gridToWorld(gx, gz, N, T);
        const wy = tile.terrain === 'water' ? LAND_LEVEL + 0.34 : LAND_LEVEL + 0.08;
        const degree =
          ((mask & 1) ? 1 : 0) +
          ((mask & 2) ? 1 : 0) +
          ((mask & 4) ? 1 : 0) +
          ((mask & 8) ? 1 : 0);

        const cell = { gx, gz, wx: wp.x, wy, wz: wp.z, mask, degree };
        this._roadCells.push(cell);
        this._roadMap.set(`${gx},${gz}`, cell);
      }
    }

    this._spawnFleet();
  }

  _spawnFleet() {
    this._vehicles.length = 0;
    const connected = this._roadCells.filter((c) => c.degree >= 1);
    if (connected.length === 0) {
      this._flushInstances(0);
      return;
    }

    // Scale fleet up to 105 vehicles cleanly across connected roads
    const desired = Math.min(MAX_VEHICLES, Math.max(24, connected.length * 4));
    for (let i = 0; i < desired; i++) {
      const cell = connected[i % connected.length];
      const validDirs = [];
      for (let d = 0; d < 4; d++) {
        if ((cell.mask & (1 << d)) !== 0) validDirs.push(d);
      }
      const dir = validDirs.length > 0 ? validDirs[i % validDirs.length] : 0;

      // Mix of 5 vehicle types
      const r = (i * 17) % 20;
      const type =
        r < 9 ? 'sedan' : r < 14 ? 'taxi' : r < 16 ? 'bus' : r < 18 ? 'truck' : 'emergency';

      this._vehicles.push({
        id: i,
        type,
        gx: cell.gx,
        gz: cell.gz,
        dir,
        nextDir: dir,
        t: (i * 0.27) % 1.0,
        speed: 0,
        maxSpeed: type === 'emergency' ? 3.2 : type === 'bus' || type === 'truck' ? 1.85 : 2.35,
        braking: false,
        turning: false,
        wx: cell.wx,
        wy: cell.wy,
        wz: cell.wz,
        yaw: DIRS[dir].yaw,
      });
    }
  }

  _isGreenForDir(elapsed, dir) {
    const t = elapsed % this._cycleDuration;
    const bucket = t < 5.5 ? 0 : t < 7.0 ? 1 : t < 12.5 ? 2 : 3;
    const axis = DIRS[dir].axis;
    return axis === 'NS' ? bucket === 0 : bucket === 2;
  }

  _pickNextDir(gx, gz, currentDir) {
    const cell = this._roadMap.get(`${gx},${gz}`);
    if (!cell) return currentDir;
    const reverse = (currentDir + 2) % 4;
    const options = [];
    for (let d = 0; d < 4; d++) {
      if ((cell.mask & (1 << d)) !== 0 && d !== reverse) {
        options.push(d);
      }
    }
    if (options.length === 0) return reverse;
    // Prefer going straight when available
    if (options.includes(currentDir) && Math.random() < 0.6) {
      return currentDir;
    }
    return options[Math.floor(Math.random() * options.length)];
  }

  update(delta, elapsed) {
    if (this._vehicles.length === 0) {
      this._flushInstances(elapsed);
      return;
    }

    const dt = Math.min(delta, 0.05);

    for (let i = 0; i < this._vehicles.length; i++) {
      const v = this._vehicles[i];
      const cell = this._roadMap.get(`${v.gx},${v.gz}`);
      if (!cell) continue;

      const dInfo = DIRS[v.dir];
      const nextGx = v.gx + dInfo.dx;
      const nextGz = v.gz + dInfo.dz;
      const nextCell = this._roadMap.get(`${nextGx},${nextGz}`);

      let blocked = false;

      // 1. Traffic light check when approaching an intersection
      if (nextCell && nextCell.degree >= 3 && v.t > 0.55) {
        if (!this._isGreenForDir(elapsed, v.dir)) {
          blocked = true;
        }
      }

      // 2. Car-following distance check (same cell or next cell, same direction)
      if (!blocked) {
        for (let j = 0; j < this._vehicles.length; j++) {
          if (i === j) continue;
          const o = this._vehicles[j];
          if (o.dir !== v.dir) continue;
          if (o.gx === v.gx && o.gz === v.gz && o.t > v.t && o.t - v.t < 0.52) {
            blocked = true;
            break;
          }
          if (o.gx === nextGx && o.gz === nextGz && v.t > 0.58 && o.t < 0.35) {
            blocked = true;
            break;
          }
        }
      }

      v.braking = blocked;
      const targetSpeed = blocked ? 0 : v.maxSpeed;
      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * (blocked ? 10 : 4.5));

      v.t += v.speed * dt * 0.5;
      if (v.t >= 1.0) {
        v.t -= 1.0;
        if (nextCell) {
          v.gx = nextGx;
          v.gz = nextGz;
          const chosen = this._pickNextDir(v.gx, v.gz, v.dir);
          v.turning = chosen !== v.dir;
          v.dir = chosen;
        } else {
          // Dead end U-turn
          v.dir = (v.dir + 2) % 4;
          v.turning = true;
        }
      }

      const curCell = this._roadMap.get(`${v.gx},${v.gz}`) || cell;
      const curDir = DIRS[v.dir];
      const ahead = this._roadMap.get(`${v.gx + curDir.dx},${v.gz + curDir.dz}`);

      // Right-hand lane offset perpendicular to travel vector
      const rightX = -curDir.dz * 0.34;
      const rightZ = curDir.dx * 0.34;
      const prog = v.t - 0.5;

      v.wx = curCell.wx + curDir.dx * prog * 2.0 + rightX;
      v.wz = curCell.wz + curDir.dz * prog * 2.0 + rightZ;
      const targetY = ahead ? THREE.MathUtils.lerp(curCell.wy, ahead.wy, v.t) : curCell.wy;
      v.wy += (targetY - v.wy) * Math.min(1, dt * 12);
      v.yaw = curDir.yaw;
    }

    this._flushInstances(elapsed);
  }

  _flushInstances(elapsed) {
    const counts = Object.fromEntries(VEHICLE_TYPES.map((t) => [t, 0]));
    let headCount = 0;
    let coneCount = 0;
    let tailCount = 0;
    let redStrobeCount = 0;
    let blueStrobeCount = 0;
    let turnCount = 0;

    const showCones = this._nightFactor > 0.15;
    const strobeFlip = Math.floor(elapsed * 7) % 2 === 0;
    const turnBlink = Math.floor(elapsed * 4) % 2 === 0;

    for (let i = 0; i < this._vehicles.length; i++) {
      const v = this._vehicles[i];
      this._tmpPos.set(v.wx, v.wy, v.wz);
      this._tmpEuler.set(0, v.yaw, 0);
      this._tmpQuat.setFromEuler(this._tmpEuler);
      this._tmpScale.set(1, 1, 1);
      this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);

      const pool = this._bodyPools.get(v.type);
      if (pool && counts[v.type] < MAX_VEHICLES) {
        pool.setMatrixAt(counts[v.type]++, this._tmpMatrix);
      }

      if (headCount < MAX_VEHICLES) this._headInst.setMatrixAt(headCount++, this._tmpMatrix);
      if (tailCount < MAX_VEHICLES) this._tailInst.setMatrixAt(tailCount++, this._tmpMatrix);
      if (showCones && coneCount < MAX_VEHICLES) this._coneInst.setMatrixAt(coneCount++, this._tmpMatrix);
      if (v.turning && turnBlink && turnCount < MAX_VEHICLES) {
        this._turnInst.setMatrixAt(turnCount++, this._tmpMatrix);
      }
      if (v.type === 'emergency') {
        if (strobeFlip && redStrobeCount < 32) {
          this._strobeRedInst.setMatrixAt(redStrobeCount++, this._tmpMatrix);
        } else if (!strobeFlip && blueStrobeCount < 32) {
          this._strobeBlueInst.setMatrixAt(blueStrobeCount++, this._tmpMatrix);
        }
      }
    }

    for (const type of VEHICLE_TYPES) {
      const pool = this._bodyPools.get(type);
      pool.count = counts[type];
      pool.instanceMatrix.needsUpdate = true;
    }

    this._headInst.count = headCount;
    this._coneInst.count = coneCount;
    this._tailInst.count = tailCount;
    this._strobeRedInst.count = redStrobeCount;
    this._strobeBlueInst.count = blueStrobeCount;
    this._turnInst.count = turnCount;

    this._headInst.instanceMatrix.needsUpdate = true;
    this._coneInst.instanceMatrix.needsUpdate = true;
    this._tailInst.instanceMatrix.needsUpdate = true;
    this._strobeRedInst.instanceMatrix.needsUpdate = true;
    this._strobeBlueInst.instanceMatrix.needsUpdate = true;
    this._turnInst.instanceMatrix.needsUpdate = true;
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    this._nightFactor = nightFactor;
    this._headlightMat.emissiveIntensity = 0.45 + nightFactor * 2.4;
    this._taillightMat.emissiveIntensity = 0.4 + nightFactor * 1.9;
    this._coneMat.opacity = 0.02 + nightFactor * 0.16;
  }

  onWeatherUpdate({ wetness = 0 }) {
    this._bodyMat.roughness = THREE.MathUtils.lerp(0.36, 0.14, wetness);
  }

  dispose() {
    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;

    for (const pool of this._bodyPools.values()) this.root.remove(pool);
    this.root.remove(
      this._headInst,
      this._coneInst,
      this._tailInst,
      this._strobeRedInst,
      this._strobeBlueInst,
      this._turnInst
    );

    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
