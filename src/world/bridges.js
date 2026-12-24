import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAND_LEVEL, gridToWorld } from './terrain.js';
import { getRoadMask } from './roadSystem.js';

const MAX_BRIDGE_SPANS = 512;
const BRIDGE_DECK_Y = LAND_LEVEL + 0.26;

function prepBox(w, h, d, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, colorHex = 0xffffff } = {}) {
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

function prepCyl(rt, rb, h, segs, { x = 0, y = 0, z = 0, colorHex = 0xffffff } = {}) {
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

/**
 * Automatic Cross-River Bridge System (Day 3).
 * Whenever road tiles span across `terrain === 'water'`, generates multi-part
 * concrete girder decks, riverbed piers, steel truss guardrails, approach ramps,
 * and night-emissive bridge deck lamps — all batched into InstancedMesh pools.
 */
export class BridgeSystem {
  constructor(engine, state, textures) {
    this.engine = engine;
    this.state = state;
    this.textures = textures;

    this.group = new THREE.Group();
    this.group.name = 'BridgeSystem';

    this._disposables = [];
    this._unsubs = [];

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
    // 1. Bridge asphalt road surface (reuses procedural marked asphalt PBR!)
    const deckGeo = new THREE.BoxGeometry(1.56, 0.08, 2.0);
    deckGeo.translate(0, BRIDGE_DECK_Y + 0.04, 0);
    const asphaltMat = this.textures.getPBRMaterial('asphalt', { marked: true });
    this._disposables.push(deckGeo);

    this._deckInst = new THREE.InstancedMesh(deckGeo, asphaltMat, MAX_BRIDGE_SPANS);
    this._deckInst.name = 'Inst_Bridge_Deck';
    this._deckInst.count = 0;
    this._deckInst.castShadow = true;
    this._deckInst.receiveShadow = true;
    this._deckInst.frustumCulled = false;
    this.group.add(this._deckInst);

    // 2. Multi-part Bridge Structure (concrete slab, twin steel girders, side parapets, twin-bar guardrails, lamp posts)
    const structParts = [
      // Reinforced concrete bridge slab
      prepBox(1.98, 0.22, 2.0, { y: BRIDGE_DECK_Y - 0.09, colorHex: 0xaab2bc }),
      // Twin underside I-girders
      prepBox(0.24, 0.34, 2.0, { x: -0.62, y: BRIDGE_DECK_Y - 0.34, colorHex: 0x45505e }),
      prepBox(0.24, 0.34, 2.0, { x: 0.62, y: BRIDGE_DECK_Y - 0.34, colorHex: 0x45505e }),
      // Left & right raised concrete pedestrian curb parapets
      prepBox(0.22, 0.24, 2.0, { x: -0.88, y: BRIDGE_DECK_Y + 0.1, colorHex: 0xc2c8d0 }),
      prepBox(0.22, 0.24, 2.0, { x: 0.88, y: BRIDGE_DECK_Y + 0.1, colorHex: 0xc2c8d0 }),
      // Steel guardrails (top & mid horizontal rails + 4 vertical posts)
      prepBox(0.055, 0.055, 2.0, { x: -0.92, y: BRIDGE_DECK_Y + 0.56, colorHex: 0x323d4b }),
      prepBox(0.04, 0.04, 2.0, { x: -0.92, y: BRIDGE_DECK_Y + 0.36, colorHex: 0x323d4b }),
      prepBox(0.055, 0.055, 2.0, { x: 0.92, y: BRIDGE_DECK_Y + 0.56, colorHex: 0x323d4b }),
      prepBox(0.04, 0.04, 2.0, { x: 0.92, y: BRIDGE_DECK_Y + 0.36, colorHex: 0x323d4b }),
      prepBox(0.07, 0.42, 0.07, { x: -0.92, y: BRIDGE_DECK_Y + 0.38, z: -0.65, colorHex: 0x323d4b }),
      prepBox(0.07, 0.42, 0.07, { x: -0.92, y: BRIDGE_DECK_Y + 0.38, z: 0.65, colorHex: 0x323d4b }),
      prepBox(0.07, 0.42, 0.07, { x: 0.92, y: BRIDGE_DECK_Y + 0.38, z: -0.65, colorHex: 0x323d4b }),
      prepBox(0.07, 0.42, 0.07, { x: 0.92, y: BRIDGE_DECK_Y + 0.38, z: 0.65, colorHex: 0x323d4b }),
      // Slim bridge light poles
      prepCyl(0.038, 0.052, 1.35, 8, { x: -0.92, y: BRIDGE_DECK_Y + 0.85, z: 0, colorHex: 0x2b3440 }),
      prepCyl(0.038, 0.052, 1.35, 8, { x: 0.92, y: BRIDGE_DECK_Y + 0.85, z: 0, colorHex: 0x2b3440 }),
      prepBox(0.28, 0.05, 0.09, { x: -0.8, y: BRIDGE_DECK_Y + 1.5, z: 0, colorHex: 0x2b3440 }),
      prepBox(0.28, 0.05, 0.09, { x: 0.8, y: BRIDGE_DECK_Y + 1.5, z: 0, colorHex: 0x2b3440 }),
    ];

    const structGeo = mergeGeometries(structParts, false);
    for (const p of structParts) p.dispose();
    this._structMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.25,
    });
    this._disposables.push(structGeo, this._structMat);

    this._structInst = new THREE.InstancedMesh(structGeo, this._structMat, MAX_BRIDGE_SPANS);
    this._structInst.name = 'Inst_Bridge_Structure';
    this._structInst.count = 0;
    this._structInst.castShadow = true;
    this._structInst.receiveShadow = true;
    this._structInst.frustumCulled = false;
    this.group.add(this._structInst);

    // 3. Bridge Pier Columns extending into the riverbed (every 2nd span)
    const pierParts = [
      // Tapered crossbeam pier cap
      prepBox(1.82, 0.28, 0.44, { y: BRIDGE_DECK_Y - 0.54, colorHex: 0x8e96a0 }),
      // Twin cylindrical concrete piers extending to riverbed (-1.95)
      prepCyl(0.2, 0.25, 2.0, 10, { x: -0.58, y: -1.12, colorHex: 0x7b838d }),
      prepCyl(0.2, 0.25, 2.0, 10, { x: 0.58, y: -1.12, colorHex: 0x7b838d }),
      // Waterline concrete pile footings
      prepCyl(0.3, 0.34, 0.45, 10, { x: -0.58, y: -0.78, colorHex: 0x5c636d }),
      prepCyl(0.3, 0.34, 0.45, 10, { x: 0.58, y: -0.78, colorHex: 0x5c636d }),
    ];
    const pierGeo = mergeGeometries(pierParts, false);
    for (const p of pierParts) p.dispose();
    this._disposables.push(pierGeo);

    this._pierInst = new THREE.InstancedMesh(pierGeo, this._structMat, MAX_BRIDGE_SPANS);
    this._pierInst.name = 'Inst_Bridge_Piers';
    this._pierInst.count = 0;
    this._pierInst.castShadow = true;
    this._pierInst.receiveShadow = true;
    this._pierInst.frustumCulled = false;
    this.group.add(this._pierInst);

    // 4. Night-emissive Bridge Lamp Lenses
    const lampParts = [
      prepBox(0.18, 0.045, 0.09, { x: -0.72, y: BRIDGE_DECK_Y + 1.47, z: 0 }),
      prepBox(0.18, 0.045, 0.09, { x: 0.72, y: BRIDGE_DECK_Y + 1.47, z: 0 }),
    ];
    const lampGeo = mergeGeometries(lampParts, false);
    for (const p of lampParts) p.dispose();

    this._lampMat = new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: new THREE.Color(0xffbe55),
      emissiveIntensity: 0.2,
      roughness: 0.2,
      metalness: 0.1,
    });
    this._disposables.push(lampGeo, this._lampMat);

    this._lampInst = new THREE.InstancedMesh(lampGeo, this._lampMat, MAX_BRIDGE_SPANS);
    this._lampInst.name = 'Inst_Bridge_Lamps';
    this._lampInst.count = 0;
    this._lampInst.castShadow = false;
    this._lampInst.receiveShadow = false;
    this._lampInst.frustumCulled = false;
    this.group.add(this._lampInst);

    // 5. Smooth Bridge Approach Ramps connecting LAND_LEVEL to BRIDGE_DECK_Y on adjacent bank tiles
    const rampGeo = new THREE.BoxGeometry(1.86, 0.26, 0.72);
    rampGeo.rotateX(0.36);
    rampGeo.translate(0, LAND_LEVEL + 0.08, 0);
    this._disposables.push(rampGeo);

    this._rampInst = new THREE.InstancedMesh(rampGeo, this._structMat, MAX_BRIDGE_SPANS);
    this._rampInst.name = 'Inst_Bridge_Ramps';
    this._rampInst.count = 0;
    this._rampInst.castShadow = false;
    this._rampInst.receiveShadow = true;
    this._rampInst.frustumCulled = false;
    this.group.add(this._rampInst);
  }

  _bindEvents() {
    this._unsubs.push(
      this.state.events.on('grid:tileChanged', () => this.rebuild()),
      this.state.events.on('state:loaded', () => this.rebuild())
    );
  }

  rebuild() {
    let spanCount = 0;
    let pierCount = 0;
    let rampCount = 0;

    const N = this.state.gridSize;
    const T = this.state.tileSize;

    const isRoad = (x, z) => {
      const t = this.state.getTile(x, z);
      return Boolean(t && t.content && t.content.type === 'road');
    };

    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const tile = this.state.grid[gz][gx];
        if (!tile || !tile.content || tile.content.type !== 'road') continue;
        if (tile.terrain !== 'water') continue;
        if (spanCount >= MAX_BRIDGE_SPANS) break;

        const mask = getRoadMask(this.state, gx, gz);
        // Orient bridge along E-W if horizontal neighbors dominate, else N-S
        const hasNS = (mask & (1 | 4)) !== 0;
        const hasEW = (mask & (2 | 8)) !== 0;
        const yaw = !hasNS && hasEW ? Math.PI * 0.5 : 0;

        const wp = gridToWorld(gx, gz, N, T);
        this._tmpPos.set(wp.x, 0, wp.z);
        this._tmpEuler.set(0, yaw, 0);
        this._tmpQuat.setFromEuler(this._tmpEuler);
        this._tmpScale.set(1, 1, 1);
        this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);

        this._deckInst.setMatrixAt(spanCount, this._tmpMatrix);
        this._structInst.setMatrixAt(spanCount, this._tmpMatrix);
        this._lampInst.setMatrixAt(spanCount, this._tmpMatrix);
        spanCount++;

        // Place concrete riverbed piers on alternating spans
        if ((gx + gz) % 2 === 0 && pierCount < MAX_BRIDGE_SPANS) {
          this._pierInst.setMatrixAt(pierCount, this._tmpMatrix);
          pierCount++;
        }

        // Add transition ramps where bridge meets land/embankment roads
        const checks =
          yaw === 0
            ? [
                { nx: gx, nz: gz - 1, rz: -0.96, ry: 0 },
                { nx: gx, nz: gz + 1, rz: 0.96, ry: Math.PI },
              ]
            : [
                { nx: gx - 1, nz: gz, rz: -0.96, ry: Math.PI * 0.5 },
                { nx: gx + 1, nz: gz, rz: 0.96, ry: -Math.PI * 0.5 },
              ];

        for (const c of checks) {
          if (rampCount >= MAX_BRIDGE_SPANS) break;
          const nt = this.state.getTile(c.nx, c.nz);
          if (nt && nt.terrain !== 'water' && isRoad(c.nx, c.nz)) {
            const ox = yaw === 0 ? 0 : c.rz;
            const oz = yaw === 0 ? c.rz : 0;
            this._tmpPos.set(wp.x + ox, 0, wp.z + oz);
            this._tmpEuler.set(0, c.ry, 0);
            this._tmpQuat.setFromEuler(this._tmpEuler);
            this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
            this._rampInst.setMatrixAt(rampCount, this._tmpMatrix);
            rampCount++;
          }
        }
      }
    }

    this._deckInst.count = spanCount;
    this._structInst.count = spanCount;
    this._lampInst.count = spanCount;
    this._pierInst.count = pierCount;
    this._rampInst.count = rampCount;

    this._deckInst.instanceMatrix.needsUpdate = true;
    this._structInst.instanceMatrix.needsUpdate = true;
    this._lampInst.instanceMatrix.needsUpdate = true;
    this._pierInst.instanceMatrix.needsUpdate = true;
    this._rampInst.instanceMatrix.needsUpdate = true;
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    if (this._lampMat) {
      this._lampMat.emissiveIntensity = 0.2 + nightFactor * 2.55;
    }
  }

  onWeatherUpdate({ wetness = 0 }) {
    if (this._structMat) {
      this._structMat.roughness = THREE.MathUtils.lerp(0.64, 0.24, wetness);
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
