import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';
import { boxPart, mergeOrNull } from './buildingUtils.js';

/**
 * Construction Scaffold & Rotating Tower Crane Upgrade System (Day 13).
 * Automatically upgrades eligible Lv1/Lv2 residential & commercial buildings
 * near roads/parks through a yellow-scaffold + rotating crane phase,
 * emitting 'building:upgraded' when complete.
 */
export class ConstructionUpgradeSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;

    this._activeSites = new Map(); // key -> { gx, gz, targetType, timer, duration, group, crane }
    this._scanTimer = 3.0;
    this._disposables = [];

    this._scaffoldGeo = mergeOrNull([
      // Yellow steel scaffolding frame + safety netting bars
      boxPart(1.68, 1.85, 0.06, { y: 0.92, z: 0.82, colorHex: 0xfacc15 }),
      boxPart(1.68, 1.85, 0.06, { y: 0.92, z: -0.82, colorHex: 0xfacc15 }),
      boxPart(0.06, 1.85, 1.68, { x: -0.82, y: 0.92, colorHex: 0xfacc15 }),
      boxPart(0.06, 1.85, 1.68, { x: 0.82, y: 0.92, colorHex: 0xfacc15 }),
      boxPart(1.56, 1.65, 1.56, { y: 0.82, colorHex: 0x64748b }),
      // Tower crane mast
      boxPart(0.16, 2.95, 0.16, { x: 0.45, y: 1.48, z: 0.45, colorHex: 0xeab308 }),
    ]);

    this._craneArmGeo = mergeOrNull([
      boxPart(1.65, 0.1, 0.12, { x: 0.35, y: 0, z: 0, colorHex: 0xf59e0b }),
      boxPart(0.32, 0.18, 0.18, { x: -0.38, y: 0, z: 0, colorHex: 0x334155 }),
      boxPart(0.03, 0.55, 0.03, { x: 0.95, y: -0.28, z: 0, colorHex: 0xcbd5e1 }),
    ]);

    this._mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.55,
      metalness: 0.35,
    });
    this._disposables.push(this._scaffoldGeo, this._craneArmGeo, this._mat);
  }

  _hasNearbyRoadAndAmenity(gx, gz) {
    let hasRoad = false;
    let hasPark = false;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const t = this.state.getTile(gx + dx, gz + dz);
        if (!t || !t.content) continue;
        if (t.content.type === 'road') hasRoad = true;
        if (t.content.type === 'park_fountain' || t.content.type === 'riverwalk_park' || t.content.type.startsWith('lm_')) {
          hasPark = true;
        }
      }
    }
    return hasRoad && hasPark;
  }

  startUpgrade(gx, gz, targetType) {
    const key = `${gx},${gz}`;
    if (this._activeSites.has(key)) return false;

    const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
    const group = new THREE.Group();
    group.position.set(wp.x, LAND_LEVEL, wp.z);

    const scaf = new THREE.Mesh(this._scaffoldGeo, this._mat);
    scaf.castShadow = true;
    const crane = new THREE.Mesh(this._craneArmGeo, this._mat);
    crane.position.set(0.45, 2.98, 0.45);
    crane.castShadow = true;

    group.add(scaf, crane);
    this.root.add(group);

    this._activeSites.set(key, {
      gx,
      gz,
      targetType,
      timer: 0,
      duration: 3.2,
      group,
      crane,
    });
    return true;
  }

  update(delta) {
    // 1. Periodically scan for eligible Lv1/Lv2 buildings to auto-upgrade (capped at 1 active at a time)
    this._scanTimer -= delta;
    if (this._scanTimer <= 0) {
      this._scanTimer = 7.5;
      if (this._activeSites.size === 0) {
        const N = this.state.gridSize;
        for (let gz = 0; gz < N && this._activeSites.size === 0; gz++) {
          for (let gx = 0; gx < N && this._activeSites.size === 0; gx++) {
            const tile = this.state.grid[gz][gx];
            if (!tile || !tile.content) continue;
            const t = tile.content.type;
            if ((t === 'res_lv1' || t === 'com_lv1') && this._hasNearbyRoadAndAmenity(gx, gz)) {
              const target = t === 'res_lv1' ? 'res_lv2' : 'com_lv2';
              this.startUpgrade(gx, gz, target);
            }
          }
        }
      }
    }

    // 2. Animate active cranes & finalize completed upgrades
    for (const [key, site] of [...this._activeSites.entries()]) {
      site.timer += delta;
      site.crane.rotation.y += delta * 1.35;

      if (site.timer >= site.duration) {
        this.root.remove(site.group);
        this._activeSites.delete(key);

        const tile = this.state.getTile(site.gx, site.gz);
        if (tile && tile.content) {
          this.state.setTileContent(site.gx, site.gz, {
            ...tile.content,
            type: site.targetType,
            level: site.targetType.endsWith('lv3') ? 3 : 2,
          });
          this.state.events.emit('building:upgraded', {
            gx: site.gx,
            gz: site.gz,
            type: site.targetType,
          });
        }
      }
    }
  }

  dispose() {
    for (const site of this._activeSites.values()) {
      this.root.remove(site.group);
    }
    this._activeSites.clear();
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
