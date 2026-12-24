import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';
import { RESIDENTIAL_SPECS, buildResidentialModelLayers } from './residential.js';
import { COMMERCIAL_SPECS, buildCommercialModelLayers } from './commercial.js';
import {
  INDUSTRIAL_SPECS,
  buildIndustrialModelLayers,
  ChimneySmokeSystem,
} from './industrial.js';
import { SignageCanvasSystem } from '../textures/signageCanvas.js';
import { NeonSignageSystem } from './neonSignage.js';
import { LandmarkSystem, LANDMARK_SPECS } from './landmarks.js';
import { ConstructionUpgradeSystem } from './construction.js';
import { RooftopDetailsSystem } from './rooftopDetails.js';

const MAX_INSTANCES_PER_MODEL = 3072;

/**
 * Building Manager: coordinates residential (Day 4), commercial & neon signage (Day 5),
 * industrial (Day 6), construction scaffolds (Day 13), rooftop details (Day 26), and 5 landmarks (Day 7).
 * Uses InstancedMesh pools per variant with O(1) swap-remove and shared PBR materials.
 */
export class BuildingManager {
  constructor(engine, state, textures) {
    this.engine = engine;
    this.state = state;
    this.textures = textures;

    this.root = new THREE.Group();
    this.root.name = 'BuildingsRoot';
    this.engine.scene.add(this.root);

    this._disposables = [];
    this._unsubs = [];
    this._pools = new Map(); // modelId -> { spec, isCommercial, wall, trim, emis, slots, tileToSlot }

    // Reusable scratch math objects
    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);
    this._tmpEuler = new THREE.Euler();
    this._nightFactor = this.state.nightFactor ?? 0;

    this._initSharedMaterials();
    this._initResidentialPools();
    this._initCommercialPools();
    this._initIndustrialPools();

    this.signageCanvas = new SignageCanvasSystem(this.textures);
    this.neonSignage = new NeonSignageSystem(this.root, this.state, this.signageCanvas);
    this.smokeSystem = new ChimneySmokeSystem(this.root, this.state);
    this.landmarks = new LandmarkSystem(this.root, this.state, this.textures);
    this.construction = new ConstructionUpgradeSystem(this.root, this.state);
    this.rooftopDetails = new RooftopDetailsSystem(this.root, this.state);

    this._bindEvents();

    this._unsubs.push(this.state.registerDayNightReceiver(this));
    this._unsubs.push(this.state.registerWeatherReceiver(this));

    this.rebuildAll();
  }

  _initSharedMaterials() {
    this._trimMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.18,
    });
    this._emisMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 0.24,
      roughness: 0.22,
      metalness: 0.08,
    });
    this._comEmisMat = new THREE.MeshStandardMaterial({
      color: 0xbbeeff,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.38,
      roughness: 0.18,
      metalness: 0.12,
    });
    this._disposables.push(this._trimMat, this._emisMat, this._comEmisMat);
  }

  _initResidentialPools() {
    const wallMat = this.textures.getPBRMaterial('nightWindows', { occupancy: 0.65 });

    for (const [modelId, spec] of Object.entries(RESIDENTIAL_SPECS)) {
      const layers = buildResidentialModelLayers(modelId);
      const pool = {
        spec,
        isCommercial: false,
        wall: null,
        trim: null,
        emis: null,
        slots: [],
        tileToSlot: new Map(),
      };

      if (layers.wallGeo) {
        const inst = new THREE.InstancedMesh(layers.wallGeo, wallMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Wall`;
        inst.count = 0;
        inst.castShadow = true;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.wall = inst;
        this._disposables.push(layers.wallGeo);
      }

      if (layers.trimGeo) {
        const inst = new THREE.InstancedMesh(layers.trimGeo, this._trimMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Trim`;
        inst.count = 0;
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.trim = inst;
        this._disposables.push(layers.trimGeo);
      }

      if (layers.emisGeo) {
        const inst = new THREE.InstancedMesh(layers.emisGeo, this._emisMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Emis`;
        inst.count = 0;
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.emis = inst;
        this._disposables.push(layers.emisGeo);
      }

      this._pools.set(modelId, pool);
    }
  }

  _initCommercialPools() {
    const glassMat = this.textures.getPBRMaterial('curtainGlass');

    for (const [modelId, spec] of Object.entries(COMMERCIAL_SPECS)) {
      const layers = buildCommercialModelLayers(modelId);
      const pool = {
        spec,
        isCommercial: true,
        wall: null,
        trim: null,
        emis: null,
        slots: [],
        tileToSlot: new Map(),
      };

      if (layers.glassGeo) {
        const inst = new THREE.InstancedMesh(layers.glassGeo, glassMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Glass`;
        inst.count = 0;
        inst.castShadow = true;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.wall = inst;
        this._disposables.push(layers.glassGeo);
      }

      if (layers.trimGeo) {
        const inst = new THREE.InstancedMesh(layers.trimGeo, this._trimMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Trim`;
        inst.count = 0;
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.trim = inst;
        this._disposables.push(layers.trimGeo);
      }

      if (layers.emisGeo) {
        const inst = new THREE.InstancedMesh(layers.emisGeo, this._comEmisMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Emis`;
        inst.count = 0;
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.emis = inst;
        this._disposables.push(layers.emisGeo);
      }

      this._pools.set(modelId, pool);
    }
  }

  _initIndustrialPools() {
    const concreteMat = this.textures.getPBRMaterial('concrete');

    for (const [modelId, spec] of Object.entries(INDUSTRIAL_SPECS)) {
      const layers = buildIndustrialModelLayers(modelId);
      const pool = {
        spec,
        isCommercial: false,
        isIndustrial: true,
        wall: null,
        trim: null,
        emis: null,
        slots: [],
        tileToSlot: new Map(),
      };

      if (layers.wallGeo) {
        const inst = new THREE.InstancedMesh(layers.wallGeo, concreteMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Wall`;
        inst.count = 0;
        inst.castShadow = true;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.wall = inst;
        this._disposables.push(layers.wallGeo);
      }

      if (layers.trimGeo) {
        const inst = new THREE.InstancedMesh(layers.trimGeo, this._trimMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Trim`;
        inst.count = 0;
        inst.castShadow = false;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.trim = inst;
        this._disposables.push(layers.trimGeo);
      }

      if (layers.emisGeo) {
        const inst = new THREE.InstancedMesh(layers.emisGeo, this._emisMat, MAX_INSTANCES_PER_MODEL);
        inst.name = `Inst_${modelId}_Emis`;
        inst.count = 0;
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = false;
        this.root.add(inst);
        pool.emis = inst;
        this._disposables.push(layers.emisGeo);
      }

      this._pools.set(modelId, pool);
    }
  }

  _bindEvents() {
    this._unsubs.push(
      this.state.events.on('grid:tileChanged', ({ gx, gz, prev, next }) => {
        this._syncTile(gx, gz, prev, next);
      }),
      this.state.events.on('state:loaded', () => this.rebuildAll())
    );
  }

  _resolveModelId(content) {
    if (!content || !content.type) return null;
    if (content.type.startsWith('res_lv')) {
      const variant = ((content.variant ?? 0) % 3 + 3) % 3;
      const candidate = `${content.type}_${variant}`;
      return this._pools.has(candidate) ? candidate : null;
    }
    if (content.type.startsWith('com_lv') || content.type.startsWith('ind_')) {
      return this._pools.has(content.type) ? content.type : null;
    }
    return null;
  }

  _syncTile(gx, gz, prev, next) {
    const key = `${gx},${gz}`;
    const prevId = this._resolveModelId(prev);
    const nextId = this._resolveModelId(next);

    if (prevId && this._pools.has(prevId)) {
      this._removeSlot(this._pools.get(prevId), key);
    }
    if (nextId && this._pools.has(nextId)) {
      this._upsertSlot(this._pools.get(nextId), key, gx, gz, next.rotation ?? 0);
    }

    if ((prevId && prevId.startsWith('com_')) || (nextId && nextId.startsWith('com_'))) {
      this._syncCommercialSignage();
    }
    if ((prevId && prevId.startsWith('ind_')) || (nextId && nextId.startsWith('ind_'))) {
      this._syncSmokeSources();
    }
    if (this.landmarks && ((prev && LANDMARK_SPECS[prev.type]) || (next && LANDMARK_SPECS[next.type]))) {
      this.landmarks.syncTile(gx, gz, prev, next);
    }
  }

  _syncSmokeSources() {
    if (!this.smokeSystem) return;
    const sources = [];
    const factoryPool = this._pools.get('ind_factory');
    if (factoryPool) {
      const off = INDUSTRIAL_SPECS.ind_factory.chimneyOffset;
      for (const s of factoryPool.slots) {
        const wp = gridToWorld(s.gx, s.gz, this.state.gridSize, this.state.tileSize);
        const yaw = (s.rotation ?? 0) * Math.PI * 0.5;
        const cos = Math.cos(yaw);
        const sin = Math.sin(yaw);
        sources.push({
          x: wp.x + off.x * cos + off.z * sin,
          y: LAND_LEVEL + off.y,
          z: wp.z - off.x * sin + off.z * cos,
        });
      }
    }
    this.smokeSystem.setSources(sources);
  }

  _syncCommercialSignage() {
    if (!this.neonSignage) return;
    const comSlots = [];
    for (const pool of this._pools.values()) {
      if (!pool.isCommercial) continue;
      for (const s of pool.slots) {
        comSlots.push({
          gx: s.gx,
          gz: s.gz,
          rotation: s.rotation,
          level: pool.spec.level,
        });
      }
    }
    this.neonSignage.syncFromPlacements(
      comSlots,
      gridToWorld,
      this.state.gridSize,
      this.state.tileSize,
      LAND_LEVEL
    );
  }

  _writeMatrix(pool, idx, gx, gz, rotation) {
    const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
    // Deterministic per-tile hash for organic skyline height & facade variety (zero extra Draw Calls!)
    const h = Math.abs(Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin(gx * 269.5 + gz * 183.3) * 19531.1234) % 1;

    let sx = 1;
    let sy = 1;
    let sz = 1;
    let tintHex = 0xffffff;

    const isEastCity = gx > this.state.gridSize * 0.54;

    if (pool.isCommercial) {
      sx = 0.9 + h2 * 0.14;
      sz = 0.9 + (1 - h2) * 0.14;
      sy = 0.8 + h * 0.72; // Dramatic architectural skyscraper skyline
      // West City: warm champagne, sapphire & pearl glass; East Tech City: titanium, ice-cyan & smoked bronze glass
      const comPalette = isEastCity
        ? [0xdbeafe, 0xcffafe, 0xe2e8f0, 0xd6d3d1, 0xcbd5e1, 0xe0f2fe]
        : [0xf2ece1, 0xdbeafe, 0xe6ece8, 0xe2e8f0, 0xede5d8, 0xd4e6f1];
      tintHex = comPalette[Math.floor(h2 * comPalette.length) % comPalette.length];
    } else if (pool.isIndustrial) {
      sx = 0.92 + h2 * 0.12;
      sz = 0.92 + (1 - h2) * 0.12;
      sy = 0.88 + h * 0.38;
      // Weathered architectural concrete, brushed zinc, oxidized ochre & slate steel
      const indPalette = [0xd6d3d1, 0xcbd5e1, 0xe5dccb, 0xdedbd2, 0xc7d2dc, 0xe2d5c4];
      tintHex = indPalette[Math.floor(h2 * indPalette.length) % indPalette.length];
    } else {
      sx = 0.91 + h2 * 0.12;
      sz = 0.91 + (1 - h2) * 0.12;
      sy = 0.85 + h * 0.44;
      // Refined travertine, warm limestone, ivory plaster, soft terracotta & coastal slate
      const resPalette = isEastCity
        ? [0xeef2f6, 0xe2e8f0, 0xe8e4dc, 0xdbe5ec, 0xe6e9e4, 0xf1f5f9]
        : [0xf4eee4, 0xebe3d5, 0xe8d9cb, 0xe2e8ee, 0xe3ebe5, 0xf2ece4, 0xdfd8cd];
      tintHex = resPalette[Math.floor(h2 * resPalette.length) % resPalette.length];
    }

    this._tmpPos.set(wp.x, LAND_LEVEL, wp.z);
    this._tmpEuler.set(0, rotation * (Math.PI * 0.5), 0);
    this._tmpQuat.setFromEuler(this._tmpEuler);
    this._tmpScale.set(sx, sy, sz);
    this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);

    if (!this._tmpColor) this._tmpColor = new THREE.Color();
    this._tmpColor.setHex(tintHex);

    if (pool.wall) {
      pool.wall.setMatrixAt(idx, this._tmpMatrix);
      pool.wall.setColorAt(idx, this._tmpColor);
      pool.wall.instanceMatrix.needsUpdate = true;
      if (pool.wall.instanceColor) pool.wall.instanceColor.needsUpdate = true;
    }
    if (pool.trim) {
      pool.trim.setMatrixAt(idx, this._tmpMatrix);
      pool.trim.instanceMatrix.needsUpdate = true;
    }
    if (pool.emis) {
      pool.emis.setMatrixAt(idx, this._tmpMatrix);
      pool.emis.instanceMatrix.needsUpdate = true;
    }
  }

  _upsertSlot(pool, key, gx, gz, rotation) {
    let idx = pool.tileToSlot.get(key);
    if (idx === undefined) {
      if (pool.slots.length >= MAX_INSTANCES_PER_MODEL) return;
      idx = pool.slots.length;
      pool.slots.push({ key, gx, gz, rotation });
      pool.tileToSlot.set(key, idx);
      const count = pool.slots.length;
      if (pool.wall) pool.wall.count = count;
      if (pool.trim) pool.trim.count = count;
      if (pool.emis) pool.emis.count = count;
    } else {
      pool.slots[idx].rotation = rotation;
    }
    this._writeMatrix(pool, idx, gx, gz, rotation);
  }

  _removeSlot(pool, key) {
    const idx = pool.tileToSlot.get(key);
    if (idx === undefined) return;
    const lastIdx = pool.slots.length - 1;
    pool.tileToSlot.delete(key);

    if (idx !== lastIdx) {
      const moved = pool.slots[lastIdx];
      pool.slots[idx] = moved;
      pool.tileToSlot.set(moved.key, idx);
      this._writeMatrix(pool, idx, moved.gx, moved.gz, moved.rotation);
    }

    pool.slots.pop();
    const count = pool.slots.length;
    if (pool.wall) pool.wall.count = count;
    if (pool.trim) pool.trim.count = count;
    if (pool.emis) pool.emis.count = count;
  }

  rebuildAll() {
    for (const pool of this._pools.values()) {
      pool.slots.length = 0;
      pool.tileToSlot.clear();
      if (pool.wall) pool.wall.count = 0;
      if (pool.trim) pool.trim.count = 0;
      if (pool.emis) pool.emis.count = 0;
    }

    const N = this.state.gridSize;
    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const cell = this.state.grid[gz][gx];
        if (cell && cell.content) {
          const id = this._resolveModelId(cell.content);
          if (id) {
            this._upsertSlot(this._pools.get(id), `${gx},${gz}`, gx, gz, cell.content.rotation ?? 0);
          }
        }
      }
    }
    this._syncCommercialSignage();
    this._syncSmokeSources();
    if (this.landmarks) {
      this.landmarks.rebuildAll();
    }
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    this._nightFactor = nightFactor;
    this.textures.updateEnvironment({ nightFactor });
    if (this._emisMat) {
      this._emisMat.emissiveIntensity = 0.22 + nightFactor * 2.45;
    }
    if (this._comEmisMat) {
      this._comEmisMat.emissiveIntensity = 0.35 + nightFactor * 2.55;
    }
    if (this.neonSignage) {
      this.neonSignage.onDayNightUpdate({ nightFactor });
    }
    if (this.landmarks) {
      this.landmarks.onDayNightUpdate({ nightFactor });
    }
  }

  onWeatherUpdate({ wetness = 0 }) {
    this.textures.updateEnvironment({ wetness });
    if (this._trimMat) {
      this._trimMat.roughness = THREE.MathUtils.lerp(0.65, 0.26, wetness);
    }
    if (this.landmarks) {
      this.landmarks.onWeatherUpdate({ wetness });
    }
  }

  update(delta, elapsed) {
    if (this.signageCanvas) {
      this.signageCanvas.update(delta, elapsed);
    }
    if (this.smokeSystem) {
      this.smokeSystem.update(delta);
    }
    if (this.landmarks) {
      this.landmarks.update(delta, elapsed);
    }
    if (this.construction) {
      this.construction.update(delta);
    }
  }

  dispose() {
    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;

    if (this.construction) {
      this.construction.dispose();
    }
    if (this.landmarks) {
      this.landmarks.dispose();
    }
    if (this.smokeSystem) {
      this.smokeSystem.dispose();
    }
    if (this.neonSignage) {
      this.neonSignage.dispose();
    }
    if (this.signageCanvas) {
      this.signageCanvas.dispose();
    }

    for (const pool of this._pools.values()) {
      pool.slots.length = 0;
      pool.tileToSlot.clear();
      if (pool.wall) this.root.remove(pool.wall);
      if (pool.trim) this.root.remove(pool.trim);
      if (pool.emis) this.root.remove(pool.emis);
    }
    this._pools.clear();

    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    }
    this._disposables.length = 0;

    this.engine.scene.remove(this.root);
  }
}
