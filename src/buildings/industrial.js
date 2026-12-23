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
