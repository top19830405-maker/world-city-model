import * as THREE from 'three';
import { boxPart, cylPart, addRollingShutter, mergeOrNull } from './buildingUtils.js';

export const INDUSTRIAL_SPECS = Object.freeze({
  ind_factory: {
    id: 'ind_factory',
    level: 1,
    label: '鋸齒綠能廠房',
    height: 3.1,
    hasChimney: true,
    chimneyOffset: { x: -0.56, y: 3.05, z: -0.45 },
    description: '工業廠房：三連鋸齒天窗屋頂、屋頂太陽能板陣列、紅白警示排煙煙囪（動態煙霧粒子）與卸貨鐵捲門',
  },
  ind_logistics: {
    id: 'ind_logistics',
    level: 2,
    label: '儲油槽與貨櫃場',
    height: 2.35,
    hasChimney: false,
    description: '物流儲運場：雙座銀白金屬儲油槽（含連通管線）、彩色貨櫃堆疊、龍門吊架與夜間投光燈',
  },
  ind_powerplant: {
    id: 'ind_powerplant',
    level: 3,
    label: '雙塔火力發電廠',
    height: 4.1,
    hasChimney: true,
    chimneyOffset: { x: -0.42, y: 3.85, z: -0.35 },
    description: '大型能源設施：雙座雙曲線冷卻水塔、渦輪機組廠房、高壓變電站礙子與航空紅燈',
  },
  ind_refinery: {
    id: 'ind_refinery',
    level: 3,
    label: '石化精煉廠',
    height: 4.2,
    hasChimney: true,
    chimneyOffset: { x: 0.55, y: 4.05, z: -0.52 },
    description: '高精細煉油廠：球型 LPG 儲氣槽、多層維修環廊蒸餾塔、高架管廊與燃燒塔火炬',
  },
  ind_steelmill: {
    id: 'ind_steelmill',
    level: 3,
    label: '重工煉鋼廠',
    height: 3.9,
    hasChimney: true,
    chimneyOffset: { x: -0.52, y: 3.75, z: -0.42 },
    description: '重型冶金廠：深鋼高爐廠房、雙斜向輸送帶棧橋、雙聯煙囪與夜間熔爐暖橘光帶',
  },
});

/**
 * Build merged 3-layer geometry ({ wallGeo, trimGeo, emisGeo }) for Industrial buildings.
 */
export function buildIndustrialModelLayers(modelId) {
  const wallParts = [];
  const trimParts = [];
  const emisParts = [];

  switch (modelId) {
    case 'ind_factory': {
      // 1. Heavy concrete industrial slab
      trimParts.push(boxPart(1.94, 0.16, 1.94, { y: 0.08, colorHex: 0x525862 }));
      // 2. Main brick/industrial warehouse body (uses concrete PBR)
      wallParts.push(boxPart(1.72, 1.32, 1.56, { y: 0.82, uvScale: { u: 1.72, v: 1.32 } }));
      // 3. Sawtooth north-light roof (3 angled bays + skylight glazing)
      for (const rzOff of [-0.46, 0, 0.46]) {
        trimParts.push(
          boxPart(1.76, 0.08, 0.48, { y: 1.66, z: rzOff, rx: 0.42, colorHex: 0x3b4856 }),
          boxPart(1.7, 0.24, 0.05, { y: 1.62, z: rzOff + 0.18, colorHex: 0x7dd3fc })
        );
      }
      // 4. Rooftop blue solar panel array
      trimParts.push(
        boxPart(0.74, 0.04, 0.36, { x: 0.38, y: 1.82, z: -0.45, rx: 0.42, colorHex: 0x1d4ed8 }),
        boxPart(0.74, 0.04, 0.36, { x: 0.38, y: 1.82, z: 0.01, rx: 0.42, colorHex: 0x1d4ed8 })
      );
      // 5. Tall red-and-white striped smokestack chimney
      trimParts.push(
        cylPart(0.16, 0.22, 0.56, 10, { x: -0.56, y: 1.74, z: -0.45, colorHex: 0x64748b }),
        cylPart(0.12, 0.16, 0.65, 10, { x: -0.56, y: 2.34, z: -0.45, colorHex: 0xdc2626 }),
        cylPart(0.1, 0.12, 0.44, 10, { x: -0.56, y: 2.86, z: -0.45, colorHex: 0xf1f5f9 })
      );
      // 6. Loading dock rolling shutters + pipework
      addRollingShutter(trimParts, { x: -0.35, y: 0.42, z: 0.78, w: 0.58, h: 0.56 });
      addRollingShutter(trimParts, { x: 0.38, y: 0.42, z: 0.78, w: 0.58, h: 0.56 });
      trimParts.push(boxPart(1.48, 0.06, 0.2, { y: 0.78, z: 0.86, colorHex: 0xd97706 }));
      // 7. Warning beacon on chimney + loading dock lamps
      emisParts.push(cylPart(0.05, 0.05, 0.07, 8, { x: -0.56, y: 3.12, z: -0.45 }));
      emisParts.push(boxPart(0.12, 0.06, 0.06, { x: -0.35, y: 0.84, z: 0.9 }));
      emisParts.push(boxPart(0.12, 0.06, 0.06, { x: 0.38, y: 0.84, z: 0.9 }));
      break;
    }

    case 'ind_logistics': {
      // 1. Concrete yard pad
      trimParts.push(boxPart(1.94, 0.14, 1.94, { y: 0.07, colorHex: 0x646b75 }));
      // 2. Twin metallic cylindrical oil/chemical storage tanks + connecting pipe bridge
      for (const tx of [-0.46, 0.46]) {
        wallParts.push(cylPart(0.38, 0.38, 1.24, 14, { x: tx, y: 0.76, z: -0.36, uvScale: { u: 1.4, v: 1.2 } }));
        trimParts.push(
          cylPart(0.4, 0.4, 0.06, 14, { x: tx, y: 1.4, z: -0.36, colorHex: 0x94a3b8 }),
          cylPart(0.41, 0.41, 0.08, 14, { x: tx, y: 0.18, z: -0.36, colorHex: 0x334155 })
        );
      }
      trimParts.push(boxPart(0.95, 0.08, 0.1, { y: 1.25, z: -0.36, colorHex: 0xf59e0b }));
      // 3. Stacked colorful shipping containers (Red, Cobalt Blue, Amber Orange)
      trimParts.push(
        boxPart(0.76, 0.42, 0.44, { x: -0.44, y: 0.35, z: 0.46, colorHex: 0xdc2626 }),
        boxPart(0.76, 0.42, 0.44, { x: 0.44, y: 0.35, z: 0.46, colorHex: 0x2563eb }),
        boxPart(0.76, 0.42, 0.44, { x: -0.44, y: 0.77, z: 0.46, colorHex: 0xea580c })
      );
      // 4. Mini yellow yard gantry crane frame
      trimParts.push(
        boxPart(0.08, 1.28, 0.08, { x: -0.86, y: 0.78, z: 0.46, colorHex: 0xeab308 }),
        boxPart(0.08, 1.28, 0.08, { x: 0.86, y: 0.78, z: 0.46, colorHex: 0xeab308 }),
        boxPart(1.82, 0.1, 0.14, { y: 1.42, z: 0.46, colorHex: 0xeab308 })
      );
      // 5. Floodlights on gantry & tanks
      emisParts.push(boxPart(0.24, 0.06, 0.08, { y: 1.38, z: 0.56 }));
      break;
    }

    case 'ind_powerplant': {
      // 1. Concrete foundation pad
      trimParts.push(boxPart(1.96, 0.16, 1.96, { y: 0.08, colorHex: 0x4b5563 }));
      // 2. Twin Hyperbolic Cooling Towers (stacked tapered cylinders)
      for (const [tx, tz] of [[-0.42, -0.35], [0.46, -0.32]]) {
        wallParts.push(
          cylPart(0.32, 0.44, 1.45, 14, { x: tx, y: 0.88, z: tz, uvScale: { u: 1.5, v: 1.4 } }),
          cylPart(0.36, 0.32, 1.15, 14, { x: tx, y: 2.18, z: tz, uvScale: { u: 1.4, v: 1.1 } })
        );
        trimParts.push(
          cylPart(0.38, 0.38, 0.09, 14, { x: tx, y: 2.78, z: tz, colorHex: 0xdc2626 }),
          cylPart(0.45, 0.47, 0.14, 14, { x: tx, y: 0.22, z: tz, colorHex: 0x334155 })
        );
      }
      // 3. Tall exhaust stack with red/white bands + aviation warning beacon
      trimParts.push(
        cylPart(0.11, 0.15, 1.9, 10, { x: -0.42, y: 2.85, z: -0.35, colorHex: 0x94a3b8 }),
        cylPart(0.12, 0.13, 0.35, 10, { x: -0.42, y: 3.55, z: -0.35, colorHex: 0xdc2626 })
      );
      emisParts.push(cylPart(0.06, 0.06, 0.08, 8, { x: -0.42, y: 3.86, z: -0.35 }));
      // 4. Turbine generator hall + substation transformers
      wallParts.push(boxPart(1.62, 0.86, 0.68, { y: 0.59, z: 0.48, uvScale: { u: 1.6, v: 0.9 } }));
      trimParts.push(
        boxPart(1.68, 0.08, 0.72, { y: 1.05, z: 0.48, colorHex: 0x1e293b }),
        boxPart(0.28, 0.36, 0.28, { x: -0.62, y: 0.34, z: 0.85, colorHex: 0x475569 }),
        boxPart(0.28, 0.36, 0.28, { x: 0.62, y: 0.34, z: 0.85, colorHex: 0x475569 })
      );
      emisParts.push(boxPart(1.32, 0.14, 0.04, { y: 0.72, z: 0.84 }));
      break;
    }

    case 'ind_refinery': {
      // 1. Concrete industrial containment pad
      trimParts.push(boxPart(1.94, 0.14, 1.94, { y: 0.07, colorHex: 0x525862 }));
      // 2. Horton Sphere LPG Tank (octagonal sphere approximation on 4 steel legs)
      trimParts.push(
        cylPart(0.42, 0.42, 0.42, 12, { x: -0.44, y: 0.84, z: 0.38, colorHex: 0xe2e8f0 }),
        cylPart(0.26, 0.42, 0.22, 12, { x: -0.44, y: 1.16, z: 0.38, colorHex: 0xf1f5f9 }),
        cylPart(0.42, 0.26, 0.22, 12, { x: -0.44, y: 0.52, z: 0.38, colorHex: 0xcbd5e1 }),
        boxPart(0.08, 0.62, 0.08, { x: -0.68, y: 0.42, z: 0.14, colorHex: 0x334155 }),
        boxPart(0.08, 0.62, 0.08, { x: -0.2, y: 0.42, z: 0.14, colorHex: 0x334155 }),
        boxPart(0.08, 0.62, 0.08, { x: -0.68, y: 0.42, z: 0.62, colorHex: 0x334155 }),
        boxPart(0.08, 0.62, 0.08, { x: -0.2, y: 0.42, z: 0.62, colorHex: 0x334155 })
      );
      // 3. Tall Steel Distillation Columns + Catwalk Maintenance Rings
      wallParts.push(
        cylPart(0.2, 0.24, 3.1, 12, { x: 0.35, y: 1.68, z: -0.32, uvScale: { u: 1.0, v: 3.0 } }),
        cylPart(0.16, 0.19, 2.35, 10, { x: -0.22, y: 1.32, z: -0.48, uvScale: { u: 1.0, v: 2.2 } })
      );
      for (const ry of [1.2, 2.0, 2.8]) {
        trimParts.push(cylPart(0.32, 0.32, 0.05, 12, { x: 0.35, y: ry, z: -0.32, colorHex: 0xf59e0b }));
      }
      // 4. Overhead pipe rack + Flare stack with glowing flame tip
      trimParts.push(
        boxPart(1.25, 0.09, 0.14, { x: 0.05, y: 1.45, z: -0.1, colorHex: 0x64748b }),
        cylPart(0.05, 0.08, 3.7, 8, { x: 0.55, y: 1.98, z: -0.52, colorHex: 0x475569 })
      );
      emisParts.push(
        cylPart(0.04, 0.11, 0.28, 6, { x: 0.55, y: 3.98, z: -0.52 }),
        boxPart(0.55, 0.12, 0.06, { x: 0.42, y: 0.52, z: 0.62 })
      );
      break;
    }

    case 'ind_steelmill': {
      // 1. Heavy slag concrete foundation
      trimParts.push(boxPart(1.96, 0.16, 1.96, { y: 0.08, colorHex: 0x3f4650 }));
      // 2. Dark steel blast furnace hall + raised clerestory monitor roof
      wallParts.push(
        boxPart(1.78, 1.55, 1.28, { y: 0.92, z: 0.18, uvScale: { u: 1.8, v: 1.5 } }),
        boxPart(1.66, 0.45, 0.54, { y: 1.92, z: 0.18, uvScale: { u: 1.6, v: 0.5 } })
      );
      trimParts.push(
        boxPart(1.86, 0.1, 1.36, { y: 1.72, z: 0.18, colorHex: 0x1e293b }),
        boxPart(1.72, 0.08, 0.62, { y: 2.18, z: 0.18, colorHex: 0x334155 })
      );
      // 3. Angled ore conveyor gallery chute
      trimParts.push(
        boxPart(1.35, 0.24, 0.26, { x: 0.18, y: 1.42, z: -0.56, rz: 0.36, colorHex: 0xb45309 }),
        boxPart(0.12, 1.35, 0.12, { x: 0.68, y: 0.82, z: -0.56, colorHex: 0x334155 })
      );
      // 4. Twin tall furnace smokestacks
      for (const sx of [-0.52, -0.08]) {
        trimParts.push(
          cylPart(0.13, 0.18, 3.4, 10, { x: sx, y: 1.88, z: -0.42, colorHex: 0x475569 }),
          cylPart(0.15, 0.15, 0.24, 10, { x: sx, y: 3.35, z: -0.42, colorHex: 0xdc2626 })
        );
      }
      // 5. Molten furnace warm orange glow vents + stack beacons
      emisParts.push(
        boxPart(1.42, 0.18, 0.06, { y: 1.9, z: 0.48 }),
        boxPart(1.42, 0.22, 0.06, { y: 0.65, z: 0.84 }),
        cylPart(0.05, 0.05, 0.08, 6, { x: -0.52, y: 3.65, z: -0.42 })
      );
      break;
    }

    default:
      wallParts.push(boxPart(1.5, 1.2, 1.5, { y: 0.6, uvScale: { u: 1.5, v: 1.2 } }));
      break;
  }

  return {
    wallGeo: mergeOrNull(wallParts),
    trimGeo: mergeOrNull(trimParts),
    emisGeo: mergeOrNull(emisParts),
  };
}

const MAX_SMOKE_PARTICLES = 180;

/**
 * Dynamic Chimney Smoke Particle System (InstancedMesh) responding to wind strength.
 */
export class ChimneySmokeSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;
    this.sources = []; // { x, y, z }

    this._particles = Array.from({ length: MAX_SMOKE_PARTICLES }, () => ({
      active: false,
      age: 0,
      life: 3.5,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0.8,
      vz: 0,
    }));
    this._cursor = 0;
    this._spawnAccum = 0;

    this._geo = new THREE.SphereGeometry(0.18, 7, 6);
    this._mat = new THREE.MeshStandardMaterial({
      color: 0xdbe2ea,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this._inst = new THREE.InstancedMesh(this._geo, this._mat, MAX_SMOKE_PARTICLES);
    this._inst.name = 'Inst_Industrial_Smoke';
    this._inst.count = 0;
    this._inst.frustumCulled = false;
    this.root.add(this._inst);

    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3();
  }

  setSources(sources) {
    this.sources = sources;
  }

  update(delta) {
    if (this.sources.length === 0) {
      if (this._inst.count !== 0) this._inst.count = 0;
      return;
    }

    const wind = this.state.windStrength ?? 0.25;
    this._spawnAccum += delta * Math.min(28, this.sources.length * 7);

    while (this._spawnAccum >= 1) {
      this._spawnAccum -= 1;
      const src = this.sources[Math.floor(Math.random() * this.sources.length)];
      const p = this._particles[this._cursor];
      this._cursor = (this._cursor + 1) % MAX_SMOKE_PARTICLES;

      p.active = true;
      p.age = 0;
      p.life = 2.6 + Math.random() * 1.4;
      p.x = src.x + (Math.random() - 0.5) * 0.08;
      p.y = src.y;
      p.z = src.z + (Math.random() - 0.5) * 0.08;
      p.vx = 0.25 + wind * 0.85 + (Math.random() - 0.5) * 0.18;
      p.vy = 0.72 + Math.random() * 0.35;
      p.vz = 0.12 + wind * 0.35 + (Math.random() - 0.5) * 0.18;
    }

    let count = 0;
    for (let i = 0; i < MAX_SMOKE_PARTICLES; i++) {
      const p = this._particles[i];
      if (!p.active) continue;
      p.age += delta;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      const t = p.age / p.life;
      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.z += p.vz * delta;

      const s = (0.45 + t * 2.15) * (1 - Math.pow(t, 3) * 0.6);
      this._tmpPos.set(p.x, p.y, p.z);
      this._tmpScale.set(s, s * 0.85, s);
      this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this._inst.setMatrixAt(count++, this._tmpMatrix);
    }

    this._inst.count = count;
    this._inst.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.root.remove(this._inst);
    this._geo.dispose();
    this._mat.dispose();
  }
}
