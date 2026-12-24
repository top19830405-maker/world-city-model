import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from './terrain.js';

const MAX_ROAD_INSTANCES = 8192;
const MAX_CURB_INSTANCES = 16384;

/**
 * Compute 4-neighbor bitmask for a road tile at (gx, gz):
 * N = 1 (gz - 1), E = 2 (gx + 1), S = 4 (gz + 1), W = 8 (gx - 1).
 */
export function getRoadMask(state, gx, gz) {
  let mask = 0;
  const isRoad = (x, z) => {
    const t = state.getTile(x, z);
    return Boolean(t && t.content && t.content.type === 'road');
  };
  if (isRoad(gx, gz - 1)) mask |= 1; // N
  if (isRoad(gx + 1, gz)) mask |= 2; // E
  if (isRoad(gx, gz + 1)) mask |= 4; // S
  if (isRoad(gx - 1, gz)) mask |= 8; // W
  return mask;
}

/**
 * Map a 4-bit neighbor mask (0..15) to one of 6 canonical road shapes
 * plus a Y-axis rotation (0..3 x 90 deg CCW in Three.js).
 *
 * Canonical base orientations (rotation = 0):
 * - isolated: no neighbors
 * - deadend:  connects N (mask 1)
 * - straight: connects N & S (mask 5)
 * - corner:   connects N & E (mask 3)
 * - tee:      connects N, E, S (mask 7)
 * - cross:    connects N, E, S, W (mask 15)
 */
export function resolveRoadShape(mask) {
  switch (mask) {
    case 0:
      return { shape: 'isolated', rot: 0 };
    // Dead-ends (1 neighbor)
    case 1:
      return { shape: 'deadend', rot: 0 }; // N
    case 8:
      return { shape: 'deadend', rot: 1 }; // W (90° CCW from N)
    case 4:
      return { shape: 'deadend', rot: 2 }; // S
    case 2:
      return { shape: 'deadend', rot: 3 }; // E
    // Straight (2 opposite neighbors)
    case 5:
      return { shape: 'straight', rot: 0 }; // N-S
    case 10:
      return { shape: 'straight', rot: 1 }; // E-W
    // Corners (2 adjacent neighbors)
    case 3:
      return { shape: 'corner', rot: 0 }; // N-E
    case 9:
      return { shape: 'corner', rot: 1 }; // W-N
    case 12:
      return { shape: 'corner', rot: 2 }; // S-W
    case 6:
      return { shape: 'corner', rot: 3 }; // E-S
    // T-junctions (3 neighbors)
    case 7:
      return { shape: 'tee', rot: 0 }; // N-E-S (open W)
    case 11:
      return { shape: 'tee', rot: 1 }; // W-N-E (open S)
    case 13:
      return { shape: 'tee', rot: 2 }; // S-W-N (open E)
    case 14:
      return { shape: 'tee', rot: 3 }; // E-S-W (open N)
    // 4-way cross
    case 15:
      return { shape: 'cross', rot: 0 };
    default:
      return { shape: 'isolated', rot: 0 };
  }
}

/**
 * Draw procedural Canvas2D road markings (asphalt grain, curbs/shoulders,
 * dashed yellow centerlines, stop lines, and zebra crosswalks) for each canonical shape.
 * Plane UV convention: u = +X (East), v = 1 - (z + 1)/2 so top of canvas = -Z (North).
 */
function createRoadShapeTextures(textures, shape) {
  const baseAsphalt = textures.getPBRSet('asphalt', { marked: false });
  const size = 256;

  const mapTex = textures.createCanvasTexture(
    `road_tile_${shape}_map`,
    size,
    size,
    (ctx, w, h) => {
      if (baseAsphalt.map && baseAsphalt.map.image) {
        ctx.drawImage(baseAsphalt.map.image, 0, 0, w, h);
      } else {
        ctx.fillStyle = '#2d3239';
        ctx.fillRect(0, 0, w, h);
      }

      const mid = w * 0.5;
      const roadHalf = w * 0.34; // road surface spans 68% of tile width (leaving 16% curb/sidewalk each side)
      const left = mid - roadHalf;
      const right = mid + roadHalf;

      // Subtle darker worn asphalt lane band
      ctx.fillStyle = 'rgba(18, 22, 28, 0.24)';
      const paintArm = (dir) => {
        ctx.save();
        ctx.translate(mid, mid);
        ctx.rotate(dir * Math.PI * 0.5);
        ctx.fillRect(-roadHalf * 0.82, -mid, roadHalf * 1.64, mid);
        ctx.restore();
      };

      const arms = {
        isolated: [],
        deadend: [0],
        straight: [0, 2],
        corner: [0, 1],
        tee: [0, 1, 2],
        cross: [0, 1, 2, 3],
      }[shape];

      for (const a of arms) paintArm(a);

      // White edge shoulder lines on straight/deadend arms
      ctx.fillStyle = 'rgba(232, 236, 240, 0.82)';
      const lineW = 4;

      if (shape === 'straight') {
        ctx.fillRect(left + 6, 0, lineW, h);
        ctx.fillRect(right - 6 - lineW, 0, lineW, h);
        // Dashed yellow centerline
        ctx.fillStyle = 'rgba(244, 198, 68, 0.92)';
        for (let y = 14; y < h; y += 54) {
          ctx.fillRect(mid - 3, y, 6, 30);
        }
      } else if (shape === 'deadend') {
        ctx.fillRect(left + 6, 0, lineW, mid + roadHalf * 0.4);
        ctx.fillRect(right - 6 - lineW, 0, lineW, mid + roadHalf * 0.4);
        ctx.fillRect(left + 6, mid + roadHalf * 0.4, roadHalf * 2 - 12, lineW + 1);
        ctx.fillStyle = 'rgba(244, 198, 68, 0.92)';
        ctx.fillRect(mid - 3, 14, 6, 34);
        ctx.fillRect(mid - 3, 72, 6, 34);
      } else if (shape === 'corner') {
        // Curved dashed yellow centerline from North (mid, 0) to East (w, mid)
        ctx.strokeStyle = 'rgba(244, 198, 68, 0.92)';
        ctx.lineWidth = 6;
        ctx.setLineDash([22, 18]);
        ctx.beginPath();
        ctx.arc(w, 0, mid, Math.PI * 0.5, Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);

        // Outer & inner shoulder arc
        ctx.strokeStyle = 'rgba(232, 236, 240, 0.82)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w, 0, mid + roadHalf - 8, Math.PI * 0.5, Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w, 0, mid - roadHalf + 8, Math.PI * 0.5, Math.PI);
        ctx.stroke();
      } else if (shape === 'tee' || shape === 'cross') {
        // Zebra crosswalks + stop bars on every connected approach arm
        for (const dir of arms) {
          ctx.save();
          ctx.translate(mid, mid);
          ctx.rotate(dir * Math.PI * 0.5);

          // Stop bar
          ctx.fillStyle = 'rgba(240, 244, 248, 0.9)';
          ctx.fillRect(4, -mid + 44, roadHalf - 12, 6);

          // Zebra crosswalk stripes near tile entry
          ctx.fillStyle = 'rgba(242, 245, 248, 0.88)';
          const stripeCount = 5;
          const span = (roadHalf - 10) * 2;
          const step = span / stripeCount;
          for (let s = 0; s < stripeCount; s++) {
            const sx = -roadHalf + 10 + s * step + step * 0.2;
            ctx.fillRect(sx, -mid + 8, step * 0.55, 28);
          }

          ctx.restore();
        }
      } else if (shape === 'isolated') {
        // Helipad / roundabout mini plaza circle
        ctx.strokeStyle = 'rgba(232, 236, 240, 0.8)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(mid, mid, roadHalf * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );

  return {
    map: mapTex,
    roughnessMap: baseAsphalt.roughnessMap,
    bumpMap: baseAsphalt.bumpMap,
  };
}

/**
 * Auto-connecting 4-neighbor bitmask Road System with zebra crosswalks,
 * stop lines, raised granite sidewalk aprons/curbs, and wet-weather PBR sync.
 */
export class RoadSystem {
  constructor(engine, state, textures) {
    this.engine = engine;
    this.state = state;
    this.textures = textures;

    this.group = new THREE.Group();
    this.group.name = 'RoadSystem';

    this._disposables = [];
    this._unsubs = [];
    this._roadPools = new Map(); // shape -> InstancedMesh
    this._roadMaterials = [];
    this._curbInst = null;
    this._sidewalkApronInst = null;

    // Reusable scratch objects (zero per-frame allocations)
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
    const shapes = ['isolated', 'deadend', 'straight', 'corner', 'tee', 'cross'];
    const roadDeckGeo = new THREE.BoxGeometry(2.0, 0.08, 2.0);
    roadDeckGeo.translate(0, 0.04, 0);
    this._disposables.push(roadDeckGeo);

    for (const shape of shapes) {
      const texSet = createRoadShapeTextures(this.textures, shape);
      const mat = new THREE.MeshStandardMaterial({
        name: `RoadMat_${shape}`,
        map: texSet.map,
        roughnessMap: texSet.roughnessMap,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.06,
        roughness: 0.94,
        metalness: 0.05,
      });
      this._disposables.push(mat);
      this._roadMaterials.push(mat);

      const inst = new THREE.InstancedMesh(roadDeckGeo, mat, MAX_ROAD_INSTANCES);
      inst.name = `Inst_Road_${shape}`;
      inst.count = 0;
      inst.castShadow = false;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      this.group.add(inst);
      this._roadPools.set(shape, inst);
    }

    // Raised granite curb bars along non-connected edges of land road tiles
    const curbGeo = new THREE.BoxGeometry(2.0, 0.14, 0.18);
    curbGeo.translate(0, 0.07, 0);
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xbac0c8,
      roughness: 0.72,
      metalness: 0.06,
    });
    this._disposables.push(curbGeo, curbMat);
    this._curbMat = curbMat;

    this._curbInst = new THREE.InstancedMesh(curbGeo, curbMat, MAX_CURB_INSTANCES);
    this._curbInst.name = 'Inst_Road_Curbs';
    this._curbInst.count = 0;
    this._curbInst.castShadow = true;
    this._curbInst.receiveShadow = true;
    this._curbInst.frustumCulled = false;
    this.group.add(this._curbInst);

    // Raised sidewalk paver strips flanking road edges (uses procedural sidewalk PBR!)
    const apronGeo = new THREE.BoxGeometry(2.0, 0.11, 0.28);
    apronGeo.translate(0, 0.055, 0);
    const sidewalkMat = this.textures.getPBRMaterial('sidewalk', { tactileStrip: false });
    this._disposables.push(apronGeo);

    this._sidewalkApronInst = new THREE.InstancedMesh(apronGeo, sidewalkMat, MAX_CURB_INSTANCES);
    this._sidewalkApronInst.name = 'Inst_Road_SidewalkAprons';
    this._sidewalkApronInst.count = 0;
    this._sidewalkApronInst.castShadow = false;
    this._sidewalkApronInst.receiveShadow = true;
    this._sidewalkApronInst.frustumCulled = false;
    this.group.add(this._sidewalkApronInst);
  }

  _bindEvents() {
    this._unsubs.push(
      this.state.events.on('grid:tileChanged', () => this.rebuild()),
      this.state.events.on('state:loaded', () => this.rebuild())
    );
  }

  /**
   * Recompute all land road bitmasks, orientations, and non-connected curb/sidewalk edges.
   * Water road tiles are handled by BridgeSystem so they seamlessly elevate over the river.
   */
  rebuild() {
    const counts = new Map();
    for (const key of this._roadPools.keys()) {
      counts.set(key, 0);
    }
    let curbCount = 0;

    const N = this.state.gridSize;
    const T = this.state.tileSize;

    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const tile = this.state.grid[gz][gx];
        if (!tile || !tile.content || tile.content.type !== 'road') continue;

        // Water tiles become bridges (BridgeSystem); land & embankment render ground asphalt
        if (tile.terrain === 'water') continue;

        const mask = getRoadMask(this.state, gx, gz);
        const { shape, rot } = resolveRoadShape(mask);
        const pool = this._roadPools.get(shape);
        const wp = gridToWorld(gx, gz, N, T);

        if (pool) {
          const idx = counts.get(shape);
          if (idx < MAX_ROAD_INSTANCES) {
            this._tmpPos.set(wp.x, LAND_LEVEL, wp.z);
            this._tmpEuler.set(0, rot * Math.PI * 0.5, 0);
            this._tmpQuat.setFromEuler(this._tmpEuler);
            this._tmpScale.set(1, 1, 1);
            this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
            pool.setMatrixAt(idx, this._tmpMatrix);
            counts.set(shape, idx + 1);
          }
        }

        // Add raised granite curbs & sidewalk aprons on every non-connected edge (N=1, E=2, S=4, W=8)
        const edgeDefs = [
          { bit: 1, dx: 0, dz: -0.91, yaw: 0, apronOffset: -0.78 },          // North edge
          { bit: 2, dx: 0.91, dz: 0, yaw: Math.PI * 0.5, apronOffset: 0.78 }, // East edge
          { bit: 4, dx: 0, dz: 0.91, yaw: 0, apronOffset: 0.78 },            // South edge
          { bit: 8, dx: -0.91, dz: 0, yaw: Math.PI * 0.5, apronOffset: -0.78 }, // West edge
        ];

        for (const edge of edgeDefs) {
          if ((mask & edge.bit) !== 0) continue;
          if (curbCount >= MAX_CURB_INSTANCES) break;

          this._tmpPos.set(wp.x + edge.dx, LAND_LEVEL, wp.z + edge.dz);
          this._tmpEuler.set(0, edge.yaw, 0);
          this._tmpQuat.setFromEuler(this._tmpEuler);
          this._tmpScale.set(1, 1, 1);
          this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
          this._curbInst.setMatrixAt(curbCount, this._tmpMatrix);

          // Inner sidewalk strip hugging the curb
          const ax = edge.dx === 0 ? 0 : edge.apronOffset;
          const az = edge.dz === 0 ? 0 : edge.apronOffset;
          this._tmpPos.set(wp.x + ax, LAND_LEVEL, wp.z + az);
          this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
          this._sidewalkApronInst.setMatrixAt(curbCount, this._tmpMatrix);

          curbCount++;
        }
      }
    }

    for (const [shape, pool] of this._roadPools.entries()) {
      pool.count = counts.get(shape) || 0;
      pool.instanceMatrix.needsUpdate = true;
    }

    this._curbInst.count = curbCount;
    this._curbInst.instanceMatrix.needsUpdate = true;
    this._sidewalkApronInst.count = curbCount;
    this._sidewalkApronInst.instanceMatrix.needsUpdate = true;
  }

  onWeatherUpdate({ wetness = 0 }) {
    const wetRough = THREE.MathUtils.lerp(0.94, 0.22, wetness);
    for (const mat of this._roadMaterials) {
      mat.roughness = wetRough;
    }
    if (this._curbMat) {
      this._curbMat.roughness = THREE.MathUtils.lerp(0.72, 0.24, wetness);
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
