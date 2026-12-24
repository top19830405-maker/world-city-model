import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAND_LEVEL, gridToWorld } from './terrain.js';
import { getRoadMask } from './roadSystem.js';

const MAX_LAMP_INSTANCES = 4096;
const MAX_SIGNAL_INSTANCES = 1024;
const MAX_PROP_INSTANCES = 2048;

function propBox(w, h, d, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, colorHex = 0xffffff } = {}) {
  const raw = new THREE.BoxGeometry(w, h, d);
  const geo = raw.toNonIndexed();
  raw.dispose();
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  if (x || y || z) geo.translate(x, y, z);

  for (const key of Object.keys(geo.attributes)) {
    if (!['position', 'normal', 'uv'].includes(key)) geo.deleteAttribute(key);
  }
  const col = new THREE.Color(colorHex);
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function propCyl(rt, rb, h, segs, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, colorHex = 0xffffff } = {}) {
  const raw = new THREE.CylinderGeometry(rt, rb, h, segs);
  const geo = raw.toNonIndexed();
  raw.dispose();
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  if (x || y || z) geo.translate(x, y, z);

  for (const key of Object.keys(geo.attributes)) {
    if (!['position', 'normal', 'uv'].includes(key)) geo.deleteAttribute(key);
  }
  const col = new THREE.Color(colorHex);
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function mergeParts(parts) {
  const m = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return m;
}

/**
 * Automatic Roadside Street Props System (Day 3).
 * Places multi-part InstancedMesh streetlights (night-glowing), timed Red/Yellow/Green
 * traffic lights at intersections, bus stops, fire hydrants, trash bins, and utility poles.
 */
export class StreetPropsSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this.group = new THREE.Group();
    this.group.name = 'StreetPropsSystem';

    this._disposables = [];
    this._unsubs = [];

    // Traffic light timing state (phase-locked N-S vs E-W)
    // Cycle: 14s total -> NS Green [0..5.5), NS Yellow [5.5..7.0), EW Green [7.0..12.5), EW Yellow [12.5..14.0)
    this._cycleDuration = 14.0;
    this._signalEntries = []; // { matrix, axis: 'NS' | 'EW' }
    this._lastPhaseBucket = -1;
    this._nightFactor = this.state.nightFactor ?? 0;

    // Reusable scratch math objects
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
    this._propMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.48,
      metalness: 0.42,
    });
    this._disposables.push(this._propMat);

    // 1. Streetlight (base pedestal, tapered pole, curved arm, lamp cowl + emissive LED)
    const lampBodyGeo = mergeParts([
      propCyl(0.075, 0.095, 0.28, 8, { y: 0.14, colorHex: 0x2c3643 }),
      propCyl(0.036, 0.055, 1.55, 8, { y: 1.04, colorHex: 0x35404e }),
      propBox(0.36, 0.045, 0.055, { x: 0.16, y: 1.82, rz: 0.14, colorHex: 0x35404e }),
      propBox(0.22, 0.055, 0.12, { x: 0.34, y: 1.84, colorHex: 0x252d38 }),
    ]);
    const lampLensGeo = propBox(0.18, 0.035, 0.095, { x: 0.34, y: 1.805 });

    this._lampEmisMat = new THREE.MeshStandardMaterial({
      color: 0xffe6b3,
      emissive: new THREE.Color(0xffbd59),
      emissiveIntensity: 0.22,
      roughness: 0.2,
      metalness: 0.1,
    });
    this._disposables.push(lampBodyGeo, lampLensGeo, this._lampEmisMat);

    this._lampBodyInst = new THREE.InstancedMesh(lampBodyGeo, this._propMat, MAX_LAMP_INSTANCES);
    this._lampBodyInst.name = 'Inst_StreetLamps_Body';
    this._lampBodyInst.castShadow = true;
    this._lampBodyInst.receiveShadow = true;
    this._lampBodyInst.frustumCulled = false;

    this._lampLensInst = new THREE.InstancedMesh(lampLensGeo, this._lampEmisMat, MAX_LAMP_INSTANCES);
    this._lampLensInst.name = 'Inst_StreetLamps_Lens';
    this._lampLensInst.frustumCulled = false;
    this.group.add(this._lampBodyInst, this._lampLensInst);

    // 2. Traffic Light (pedestal, mast, horizontal cantilever arm, signal housing + 3 active R/Y/G lens pools)
    const sigBodyGeo = mergeParts([
      propCyl(0.08, 0.1, 0.24, 8, { y: 0.12, colorHex: 0x28303b }),
      propCyl(0.042, 0.054, 1.56, 8, { y: 1.0, colorHex: 0x3b4554 }),
      propBox(0.56, 0.05, 0.05, { x: 0.26, y: 1.72, colorHex: 0x3b4554 }),
      // Signal box with visors
      propBox(0.14, 0.36, 0.12, { x: 0.44, y: 1.56, colorHex: 0x1d232b }),
      propBox(0.12, 0.04, 0.06, { x: 0.44, y: 1.7, z: 0.07, colorHex: 0x161a20 }),
      propBox(0.12, 0.04, 0.06, { x: 0.44, y: 1.58, z: 0.07, colorHex: 0x161a20 }),
      propBox(0.12, 0.04, 0.06, { x: 0.44, y: 1.46, z: 0.07, colorHex: 0x161a20 }),
    ]);

    const redLensGeo = propCyl(0.036, 0.036, 0.03, 8, { x: 0.44, y: 1.66, z: 0.06, rx: Math.PI * 0.5 });
    const yelLensGeo = propCyl(0.036, 0.036, 0.03, 8, { x: 0.44, y: 1.55, z: 0.06, rx: Math.PI * 0.5 });
    const grnLensGeo = propCyl(0.036, 0.036, 0.03, 8, { x: 0.44, y: 1.44, z: 0.06, rx: Math.PI * 0.5 });

    this._redMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: new THREE.Color(0xff2a1f),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this._yelMat = new THREE.MeshStandardMaterial({
      color: 0xffcc00,
      emissive: new THREE.Color(0xffb800),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });
    this._grnMat = new THREE.MeshStandardMaterial({
      color: 0x22e55a,
      emissive: new THREE.Color(0x18dc52),
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });

    this._disposables.push(sigBodyGeo, redLensGeo, yelLensGeo, grnLensGeo, this._redMat, this._yelMat, this._grnMat);

    this._sigBodyInst = new THREE.InstancedMesh(sigBodyGeo, this._propMat, MAX_SIGNAL_INSTANCES);
    this._sigRedInst = new THREE.InstancedMesh(redLensGeo, this._redMat, MAX_SIGNAL_INSTANCES);
    this._sigYelInst = new THREE.InstancedMesh(yelLensGeo, this._yelMat, MAX_SIGNAL_INSTANCES);
    this._sigGrnInst = new THREE.InstancedMesh(grnLensGeo, this._grnMat, MAX_SIGNAL_INSTANCES);

    this._sigBodyInst.name = 'Inst_TrafficSignals_Body';
    this._sigRedInst.name = 'Inst_TrafficSignals_Red';
    this._sigYelInst.name = 'Inst_TrafficSignals_Yellow';
    this._sigGrnInst.name = 'Inst_TrafficSignals_Green';

    for (const inst of [this._sigBodyInst, this._sigRedInst, this._sigYelInst, this._sigGrnInst]) {
      inst.count = 0;
      inst.frustumCulled = false;
      this.group.add(inst);
    }
    this._sigBodyInst.castShadow = true;

    // 3. Bus Stop Shelter (base pad, 2 posts, cantilevered roof, back panel, bench, sign post + glowing timetable)
    const busStopBodyGeo = mergeParts([
      propBox(0.86, 0.04, 0.34, { y: 0.02, colorHex: 0x8d959e }),
      propCyl(0.025, 0.025, 0.72, 6, { x: -0.34, y: 0.38, z: -0.1, colorHex: 0x2d3744 }),
      propCyl(0.025, 0.025, 0.72, 6, { x: 0.34, y: 0.38, z: -0.1, colorHex: 0x2d3744 }),
      propBox(0.84, 0.04, 0.38, { y: 0.74, z: 0.02, rx: -0.06, colorHex: 0x38bdf8 }),
      propBox(0.68, 0.48, 0.03, { y: 0.42, z: -0.1, colorHex: 0x6ba7c9 }),
      propBox(0.56, 0.04, 0.16, { y: 0.22, z: -0.02, colorHex: 0x9b6e46 }),
      // Route sign totem
      propCyl(0.022, 0.024, 0.88, 6, { x: 0.48, y: 0.44, z: 0.04, colorHex: 0x2c3440 }),
      propBox(0.16, 0.22, 0.04, { x: 0.48, y: 0.82, z: 0.04, colorHex: 0x1d4ed8 }),
    ]);
    const busStopGlowGeo = propBox(0.12, 0.16, 0.046, { x: 0.48, y: 0.82, z: 0.04 });
    this._busGlowMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.3,
      roughness: 0.25,
    });
    this._disposables.push(busStopBodyGeo, busStopGlowGeo, this._busGlowMat);

    this._busBodyInst = new THREE.InstancedMesh(busStopBodyGeo, this._propMat, MAX_PROP_INSTANCES);
    this._busGlowInst = new THREE.InstancedMesh(busStopGlowGeo, this._busGlowMat, MAX_PROP_INSTANCES);
    this._busBodyInst.name = 'Inst_BusStops_Body';
    this._busGlowInst.name = 'Inst_BusStops_Glow';
    this._busBodyInst.castShadow = true;
    this._busBodyInst.frustumCulled = false;
    this._busGlowInst.frustumCulled = false;
    this.group.add(this._busBodyInst, this._busGlowInst);

    // 4. Fire Hydrants (flange, red barrel, dome cap, twin side nozzles)
    const hydrantGeo = mergeParts([
      propCyl(0.058, 0.068, 0.04, 8, { y: 0.02, colorHex: 0x8f241c }),
      propCyl(0.044, 0.048, 0.22, 8, { y: 0.14, colorHex: 0xd93025 }),
      propCyl(0.018, 0.048, 0.06, 8, { y: 0.27, colorHex: 0xe5e7eb }),
      propBox(0.13, 0.036, 0.036, { y: 0.18, colorHex: 0xd1d5db }),
    ]);
    this._disposables.push(hydrantGeo);
    this._hydrantInst = new THREE.InstancedMesh(hydrantGeo, this._propMat, MAX_PROP_INSTANCES);
    this._hydrantInst.name = 'Inst_FireHydrants';
    this._hydrantInst.castShadow = true;
    this._hydrantInst.frustumCulled = false;
    this.group.add(this._hydrantInst);

    // 5. Street Trash Bins (base, green/slate slatted bin, domed hood)
    const binGeo = mergeParts([
      propBox(0.14, 0.22, 0.14, { y: 0.11, colorHex: 0x2f5e48 }),
      propBox(0.16, 0.05, 0.16, { y: 0.24, colorHex: 0x1f2937 }),
      propBox(0.12, 0.03, 0.12, { y: 0.28, colorHex: 0x374151 }),
    ]);
    this._disposables.push(binGeo);
    this._binInst = new THREE.InstancedMesh(binGeo, this._propMat, MAX_PROP_INSTANCES);
    this._binInst.name = 'Inst_TrashBins';
    this._binInst.castShadow = true;
    this._binInst.frustumCulled = false;
    this.group.add(this._binInst);

    // 6. Utility Poles (tapered pole, crossarm, ceramic insulators, transformer drum)
    const poleGeo = mergeParts([
      propCyl(0.04, 0.06, 2.05, 8, { y: 1.025, colorHex: 0x5c4636 }),
      propBox(0.56, 0.05, 0.05, { y: 1.92, colorHex: 0x4b382a }),
      propCyl(0.02, 0.022, 0.07, 6, { x: -0.22, y: 1.97, colorHex: 0xd1d5db }),
      propCyl(0.02, 0.022, 0.07, 6, { x: 0.22, y: 1.97, colorHex: 0xd1d5db }),
      propCyl(0.085, 0.085, 0.24, 8, { x: 0.11, y: 1.56, colorHex: 0x6b7280 }),
    ]);
    this._disposables.push(poleGeo);
    this._poleInst = new THREE.InstancedMesh(poleGeo, this._propMat, MAX_PROP_INSTANCES);
    this._poleInst.name = 'Inst_UtilityPoles';
    this._poleInst.castShadow = true;
    this._poleInst.frustumCulled = false;
    this.group.add(this._poleInst);
  }

  _bindEvents() {
    this._unsubs.push(
      this.state.events.on('grid:tileChanged', () => this.rebuild()),
      this.state.events.on('state:loaded', () => this.rebuild())
    );
  }

  _composeMatrix(wx, y, wz, yaw) {
    this._tmpPos.set(wx, y, wz);
    this._tmpEuler.set(0, yaw, 0);
    this._tmpQuat.setFromEuler(this._tmpEuler);
    this._tmpScale.set(1, 1, 1);
    this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
    return this._tmpMatrix;
  }

  /**
   * Re-place all roadside props based on current road network topology.
   */
  rebuild() {
    let lampCount = 0;
    let busCount = 0;
    let hydrantCount = 0;
    let binCount = 0;
    let poleCount = 0;
    this._signalEntries.length = 0;

    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const surfaceY = LAND_LEVEL + 0.11; // rests cleanly atop raised sidewalk apron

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

        // Intersections (T-junction or 4-way): place timed Traffic Lights on corners!
        if (degree >= 3) {
          const corners = [
            { req: [1, 8], ox: -0.78, oz: -0.78, yaw: 0, axis: 'NS' },
            { req: [2, 1], ox: 0.78, oz: -0.78, yaw: -Math.PI * 0.5, axis: 'EW' },
            { req: [4, 2], ox: 0.78, oz: 0.78, yaw: Math.PI, axis: 'NS' },
            { req: [8, 4], ox: -0.78, oz: 0.78, yaw: Math.PI * 0.5, axis: 'EW' },
          ];
          for (const c of corners) {
            if (this._signalEntries.length >= MAX_SIGNAL_INSTANCES) break;
            if ((mask & c.req[0]) !== 0 || (mask & c.req[1]) !== 0) {
              const mat = this._composeMatrix(wp.x + c.ox, surfaceY, wp.z + c.oz, c.yaw).clone();
              this._signalEntries.push({ matrix: mat, axis: c.axis });
            }
          }
          // Fire hydrant at intersection corner
          if (hydrantCount < MAX_PROP_INSTANCES && (gx + gz) % 2 === 0) {
            this._hydrantInst.setMatrixAt(
              hydrantCount++,
              this._composeMatrix(wp.x + 0.84, surfaceY, wp.z - 0.84, 0)
            );
          }
          continue;
        }

        // Straight or Corner or Dead-end roads: find an open (non-road) sidewalk edge
        const openSides = [];
        if ((mask & 8) === 0) openSides.push({ ox: -0.82, oz: 0, yaw: 0, side: 'W' });
        if ((mask & 2) === 0) openSides.push({ ox: 0.82, oz: 0, yaw: Math.PI, side: 'E' });
        if ((mask & 1) === 0) openSides.push({ ox: 0, oz: -0.82, yaw: -Math.PI * 0.5, side: 'N' });
        if ((mask & 4) === 0) openSides.push({ ox: 0, oz: 0.82, yaw: Math.PI * 0.5, side: 'S' });

        if (openSides.length === 0) continue;

        // Rhythmic Streetlights every 2 tiles
        if ((gx + gz) % 2 === 0 && lampCount < MAX_LAMP_INSTANCES) {
          const s = openSides[(gx + gz) % openSides.length];
          const m = this._composeMatrix(wp.x + s.ox, surfaceY, wp.z + s.oz, s.yaw);
          this._lampBodyInst.setMatrixAt(lampCount, m);
          this._lampLensInst.setMatrixAt(lampCount, m);
          lampCount++;
        }

        // Bus Stop Shelter every 5 straight tiles
        if ((mask === 5 || mask === 10) && (gx * 3 + gz * 5) % 5 === 0 && busCount < MAX_PROP_INSTANCES) {
          const s = openSides[0];
          const facingYaw = s.side === 'W' ? Math.PI * 0.5 : s.side === 'E' ? -Math.PI * 0.5 : s.side === 'N' ? 0 : Math.PI;
          const m = this._composeMatrix(wp.x + s.ox * 0.96, surfaceY, wp.z + s.oz * 0.96, facingYaw);
          this._busBodyInst.setMatrixAt(busCount, m);
          this._busGlowInst.setMatrixAt(busCount, m);
          busCount++;
        } else if ((gx + gz) % 3 === 1 && binCount < MAX_PROP_INSTANCES) {
          const s = openSides[openSides.length - 1];
          this._binInst.setMatrixAt(
            binCount++,
            this._composeMatrix(wp.x + s.ox * 0.98, surfaceY, wp.z + s.oz * 0.98, s.yaw)
          );
        }

        // Utility Poles on opposite side every 4 tiles
        if ((gx * 7 + gz * 11) % 4 === 0 && openSides.length >= 2 && poleCount < MAX_PROP_INSTANCES) {
          const s = openSides[1];
          this._poleInst.setMatrixAt(
            poleCount++,
            this._composeMatrix(wp.x + s.ox * 1.04, surfaceY, wp.z + s.oz * 1.04, s.yaw)
          );
        }
      }
    }

    this._lampBodyInst.count = lampCount;
    this._lampLensInst.count = lampCount;
    this._busBodyInst.count = busCount;
    this._busGlowInst.count = busCount;
    this._hydrantInst.count = hydrantCount;
    this._binInst.count = binCount;
    this._poleInst.count = poleCount;
    this._sigBodyInst.count = this._signalEntries.length;

    for (let i = 0; i < this._signalEntries.length; i++) {
      this._sigBodyInst.setMatrixAt(i, this._signalEntries[i].matrix);
    }

    this._lampBodyInst.instanceMatrix.needsUpdate = true;
    this._lampLensInst.instanceMatrix.needsUpdate = true;
    this._busBodyInst.instanceMatrix.needsUpdate = true;
    this._busGlowInst.instanceMatrix.needsUpdate = true;
    this._hydrantInst.instanceMatrix.needsUpdate = true;
    this._binInst.instanceMatrix.needsUpdate = true;
    this._poleInst.instanceMatrix.needsUpdate = true;
    this._sigBodyInst.instanceMatrix.needsUpdate = true;

    this._lastPhaseBucket = -1;
    this._syncSignalLights(0);
  }

  _syncSignalLights(elapsed) {
    if (this._signalEntries.length === 0) {
      this._sigRedInst.count = 0;
      this._sigYelInst.count = 0;
      this._sigGrnInst.count = 0;
      return;
    }

    const t = elapsed % this._cycleDuration;
    // 0: NS=G, EW=R | 1: NS=Y, EW=R | 2: NS=R, EW=G | 3: NS=R, EW=Y
    const bucket = t < 5.5 ? 0 : t < 7.0 ? 1 : t < 12.5 ? 2 : 3;
    if (bucket === this._lastPhaseBucket) return;
    this._lastPhaseBucket = bucket;

    let rCount = 0;
    let yCount = 0;
    let gCount = 0;

    for (let i = 0; i < this._signalEntries.length; i++) {
      const entry = this._signalEntries[i];
      let color = 'R';
      if (entry.axis === 'NS') {
        color = bucket === 0 ? 'G' : bucket === 1 ? 'Y' : 'R';
      } else {
        color = bucket === 2 ? 'G' : bucket === 3 ? 'Y' : 'R';
      }

      if (color === 'R') this._sigRedInst.setMatrixAt(rCount++, entry.matrix);
      else if (color === 'Y') this._sigYelInst.setMatrixAt(yCount++, entry.matrix);
      else this._sigGrnInst.setMatrixAt(gCount++, entry.matrix);
    }

    this._sigRedInst.count = rCount;
    this._sigYelInst.count = yCount;
    this._sigGrnInst.count = gCount;
    this._sigRedInst.instanceMatrix.needsUpdate = true;
    this._sigYelInst.instanceMatrix.needsUpdate = true;
    this._sigGrnInst.instanceMatrix.needsUpdate = true;
  }

  update(_delta, elapsed) {
    this._syncSignalLights(elapsed);
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    this._nightFactor = nightFactor;
    if (this._lampEmisMat) {
      this._lampEmisMat.emissiveIntensity = 0.2 + nightFactor * 2.75;
    }
    if (this._busGlowMat) {
      this._busGlowMat.emissiveIntensity = 0.25 + nightFactor * 1.85;
    }
    const sigBoost = 1.6 + nightFactor * 1.4;
    this._redMat.emissiveIntensity = sigBoost;
    this._yelMat.emissiveIntensity = sigBoost;
    this._grnMat.emissiveIntensity = sigBoost;
  }

  onWeatherUpdate({ wetness = 0 }) {
    if (this._propMat) {
      this._propMat.roughness = THREE.MathUtils.lerp(0.48, 0.18, wetness);
    }
  }

  dispose() {
    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;

    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    }
    this._disposables.length = 0;
  }
}
