import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAND_LEVEL, gridToWorld } from './terrain.js';

export const RAIL_DECK_Y = LAND_LEVEL + 2.55;
const MAX_RAIL_INSTANCES = 4096;

function rBox(w, h, d, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, colorHex = 0xffffff } = {}) {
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

function rCyl(rt, rb, h, segs, { x = 0, y = 0, z = 0, colorHex = 0xffffff } = {}) {
  const raw = new THREE.CylinderGeometry(rt, rb, h, segs);
  const geo = raw.toNonIndexed();
  raw.dispose();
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

function mergeList(parts) {
  const m = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return m;
}

export function isRailTileContent(content) {
  return Boolean(content && (content.type === 'metro_rail' || content.type === 'metro_station'));
}

export function getRailMask(state, gx, gz) {
  let mask = 0;
  const hasRail = (x, z) => {
    const t = state.getTile(x, z);
    return Boolean(t && isRailTileContent(t.content));
  };
  if (hasRail(gx, gz - 1)) mask |= 1; // N
  if (hasRail(gx + 1, gz)) mask |= 2; // E
  if (hasRail(gx, gz + 1)) mask |= 4; // S
  if (hasRail(gx - 1, gz)) mask |= 8; // W
  return mask;
}

/**
 * Auto-connecting Elevated Metro Viaduct & Station System (Day 6).
 * Builds concrete T-piers (reaching riverbed over water), viaduct girders,
 * twin steel rails, noise-barrier parapets, and glass-canopy stations.
 */
export class ElevatedRailSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this.group = new THREE.Group();
    this.group.name = 'ElevatedRailSystem';

    this._disposables = [];
    this._unsubs = [];
    this._trackLoop = []; // Ordered list of { gx, gz, wx, wy, wz, isStation }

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
    this._mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.25,
    });
    this._stationEmisMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    this._disposables.push(this._mat, this._stationEmisMat);

    // 1. Concrete Viaduct Pier (supports ground OR deep river)
    const pierGeo = mergeList([
      rBox(1.22, 0.26, 0.44, { y: RAIL_DECK_Y - 0.32, colorHex: 0x94a3b8 }),
      rCyl(0.2, 0.24, RAIL_DECK_Y + 1.6, 10, { y: (RAIL_DECK_Y - 1.6) * 0.5 - 0.2, colorHex: 0x64748b }),
    ]);

    // 2. Straight Viaduct Span (box girder + parapets + twin steel rails + sleepers)
    const straightParts = [
      rBox(1.18, 0.28, 2.0, { y: RAIL_DECK_Y - 0.14, colorHex: 0x9ca3af }),
      rBox(0.1, 0.26, 2.0, { x: -0.58, y: RAIL_DECK_Y + 0.12, colorHex: 0x475569 }),
      rBox(0.1, 0.26, 2.0, { x: 0.58, y: RAIL_DECK_Y + 0.12, colorHex: 0x475569 }),
      rBox(0.06, 0.06, 2.0, { x: -0.26, y: RAIL_DECK_Y + 0.04, colorHex: 0xd1d5db }),
      rBox(0.06, 0.06, 2.0, { x: 0.26, y: RAIL_DECK_Y + 0.04, colorHex: 0xd1d5db }),
    ];
    for (const sz of [-0.75, -0.25, 0.25, 0.75]) {
      straightParts.push(rBox(0.76, 0.03, 0.12, { y: RAIL_DECK_Y + 0.015, z: sz, colorHex: 0x3f3f46 }));
    }
    const straightGeo = mergeList(straightParts);

    // 3. Corner Viaduct Span (connects N (0,-1) to E (+1,0) at rot=0)
    const cornerGeo = mergeList([
      rBox(1.42, 0.28, 1.42, { x: 0.24, y: RAIL_DECK_Y - 0.14, z: -0.24, colorHex: 0x9ca3af }),
      rBox(0.12, 0.26, 1.68, { x: -0.54, y: RAIL_DECK_Y + 0.12, z: -0.14, ry: -0.35, colorHex: 0x475569 }),
      rBox(1.48, 0.26, 0.12, { x: 0.24, y: RAIL_DECK_Y + 0.12, z: 0.54, colorHex: 0x475569 }),
      rBox(0.06, 0.06, 1.15, { x: -0.22, y: RAIL_DECK_Y + 0.04, z: -0.45, colorHex: 0xd1d5db }),
      rBox(1.15, 0.06, 0.06, { x: 0.45, y: RAIL_DECK_Y + 0.04, z: 0.22, colorHex: 0xd1d5db }),
    ]);

    // 4. Elevated Metro Station Canopy + Side Platforms + Stair Tower
    const stationBodyGeo = mergeList([
      // Twin cantilevered passenger platforms
      rBox(0.54, 0.16, 2.0, { x: -0.88, y: RAIL_DECK_Y + 0.08, colorHex: 0xcbd5e1 }),
      rBox(0.54, 0.16, 2.0, { x: 0.88, y: RAIL_DECK_Y + 0.08, colorHex: 0xcbd5e1 }),
      // Steel roof arches & translucent blue canopy roof
      rBox(0.08, 0.92, 0.08, { x: -1.1, y: RAIL_DECK_Y + 0.56, z: -0.7, colorHex: 0x334155 }),
      rBox(0.08, 0.92, 0.08, { x: 1.1, y: RAIL_DECK_Y + 0.56, z: -0.7, colorHex: 0x334155 }),
      rBox(0.08, 0.92, 0.08, { x: -1.1, y: RAIL_DECK_Y + 0.56, z: 0.7, colorHex: 0x334155 }),
      rBox(0.08, 0.92, 0.08, { x: 1.1, y: RAIL_DECK_Y + 0.56, z: 0.7, colorHex: 0x334155 }),
      rBox(2.45, 0.08, 2.0, { y: RAIL_DECK_Y + 1.04, colorHex: 0x0284c7 }),
      // Ground access stair shaft
      rBox(0.46, RAIL_DECK_Y, 0.64, { x: 1.18, y: RAIL_DECK_Y * 0.5, colorHex: 0x475569 }),
    ]);
    const stationGlowGeo = mergeList([
      rBox(0.06, 0.05, 1.96, { x: -0.62, y: RAIL_DECK_Y + 0.18 }),
      rBox(0.06, 0.05, 1.96, { x: 0.62, y: RAIL_DECK_Y + 0.18 }),
      rBox(2.38, 0.05, 0.08, { y: RAIL_DECK_Y + 0.98, z: 0.96 }),
    ]);

    this._disposables.push(pierGeo, straightGeo, cornerGeo, stationBodyGeo, stationGlowGeo);

    this._pierInst = new THREE.InstancedMesh(pierGeo, this._mat, MAX_RAIL_INSTANCES);
    this._straightInst = new THREE.InstancedMesh(straightGeo, this._mat, MAX_RAIL_INSTANCES);
    this._cornerInst = new THREE.InstancedMesh(cornerGeo, this._mat, MAX_RAIL_INSTANCES);
    this._stationBodyInst = new THREE.InstancedMesh(stationBodyGeo, this._mat, MAX_RAIL_INSTANCES);
    this._stationGlowInst = new THREE.InstancedMesh(stationGlowGeo, this._stationEmisMat, MAX_RAIL_INSTANCES);

    for (const inst of [
      this._pierInst,
      this._straightInst,
      this._cornerInst,
      this._stationBodyInst,
      this._stationGlowInst,
    ]) {
      inst.count = 0;
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      this.group.add(inst);
    }
    this._stationGlowInst.castShadow = false;
  }

  _bindEvents() {
    this._unsubs.push(
      this.state.events.on('grid:tileChanged', () => this.rebuild()),
      this.state.events.on('state:loaded', () => this.rebuild())
    );
  }

  _compose(wx, y, wz, yaw) {
    this._tmpPos.set(wx, y, wz);
    this._tmpEuler.set(0, yaw, 0);
    this._tmpQuat.setFromEuler(this._tmpEuler);
    this._tmpScale.set(1, 1, 1);
    this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
    return this._tmpMatrix;
  }

  rebuild() {
    let pierCount = 0;
    let straightCount = 0;
    let cornerCount = 0;
    let stationCount = 0;

    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const railNodes = new Map();

    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const tile = this.state.grid[gz][gx];
        if (!tile || !isRailTileContent(tile.content)) continue;

        const mask = getRailMask(this.state, gx, gz);
        const wp = gridToWorld(gx, gz, N, T);
        const isStation = tile.content.type === 'metro_station';

        // Determine orientation
        let isCorner = false;
        let rot = 0;
        if (mask === 3) { isCorner = true; rot = 0; }
        else if (mask === 9) { isCorner = true; rot = 1; }
        else if (mask === 12) { isCorner = true; rot = 2; }
        else if (mask === 6) { isCorner = true; rot = 3; }
        else if ((mask & (2 | 8)) !== 0 && (mask & (1 | 4)) === 0) {
          rot = 1; // E-W straight
        }

        const yaw = rot * Math.PI * 0.5;
        const m = this._compose(wp.x, 0, wp.z, yaw);

        const isCrossJunction = (mask & (1 | 4)) !== 0 && (mask & (2 | 8)) !== 0 && !isCorner;
        if (isCrossJunction) {
          if (straightCount < MAX_RAIL_INSTANCES) {
            this._straightInst.setMatrixAt(straightCount++, this._compose(wp.x, 0, wp.z, 0));
          }
          if (straightCount < MAX_RAIL_INSTANCES) {
            this._straightInst.setMatrixAt(straightCount++, this._compose(wp.x, 0, wp.z, Math.PI * 0.5));
          }
        } else if (isCorner && !isStation) {
          if (cornerCount < MAX_RAIL_INSTANCES) this._cornerInst.setMatrixAt(cornerCount++, m);
        } else {
          if (straightCount < MAX_RAIL_INSTANCES) this._straightInst.setMatrixAt(straightCount++, m);
        }

        if (isStation && stationCount < MAX_RAIL_INSTANCES) {
          this._stationBodyInst.setMatrixAt(stationCount, m);
          this._stationGlowInst.setMatrixAt(stationCount, m);
          stationCount++;
        }

        if ((gx + gz) % 2 === 0 && pierCount < MAX_RAIL_INSTANCES) {
          this._pierInst.setMatrixAt(pierCount++, m);
        }

        railNodes.set(`${gx},${gz}`, {
          key: `${gx},${gz}`,
          gx,
          gz,
          wx: wp.x,
          wy: RAIL_DECK_Y + 0.08,
          wz: wp.z,
          isStation,
        });
      }
    }

    this._pierInst.count = pierCount;
    this._straightInst.count = straightCount;
    this._cornerInst.count = cornerCount;
    this._stationBodyInst.count = stationCount;
    this._stationGlowInst.count = stationCount;

    this._pierInst.instanceMatrix.needsUpdate = true;
    this._straightInst.instanceMatrix.needsUpdate = true;
    this._cornerInst.instanceMatrix.needsUpdate = true;
    this._stationBodyInst.instanceMatrix.needsUpdate = true;
    this._stationGlowInst.instanceMatrix.needsUpdate = true;

    this._rebuildTrackLoop(railNodes);
    this.state.events.emit('rail:updated', this._trackLoop);
  }

  /**
   * Trace connected rail tiles into an ordered polyline (closed loop or ping-pong).
   */
  _rebuildTrackLoop(railNodes) {
    this._trackLoop = [];
    if (railNodes.size < 2) return;

    const visited = new Set();
    const first = railNodes.values().next().value;
    let current = first;

    const dirs = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];

    while (current && !visited.has(current.key)) {
      visited.add(current.key);
      this._trackLoop.push(current);

      let nextNode = null;
      for (const [dx, dz] of dirs) {
        const cand = railNodes.get(`${current.gx + dx},${current.gz + dz}`);
        if (cand && !visited.has(cand.key)) {
          nextNode = cand;
          break;
        }
      }
      current = nextNode;
    }

    // If last node connects back to first, close the loop cleanly
    if (this._trackLoop.length >= 4) {
      const a = this._trackLoop[0];
      const b = this._trackLoop[this._trackLoop.length - 1];
      if (Math.abs(a.gx - b.gx) + Math.abs(a.gz - b.gz) === 1) {
        this._trackLoop.push({ ...a, isLoopClose: true });
      } else {
        // Ping-pong back along the line so trains reverse smoothly
        for (let i = this._trackLoop.length - 2; i >= 0; i--) {
          this._trackLoop.push({ ...this._trackLoop[i] });
        }
      }
    }
  }

  getTrackWaypoints() {
    return this._trackLoop;
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    if (this._stationEmisMat) {
      this._stationEmisMat.emissiveIntensity = 0.35 + nightFactor * 2.25;
    }
  }

  onWeatherUpdate({ wetness = 0 }) {
    if (this._mat) {
      this._mat.roughness = THREE.MathUtils.lerp(0.62, 0.25, wetness);
    }
  }

  dispose() {
    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
