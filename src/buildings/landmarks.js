import * as THREE from 'three';
import { LAND_LEVEL, gridToWorld } from '../world/terrain.js';
import { boxPart, cylPart, conePart, mergeOrNull } from './buildingUtils.js';

export const LANDMARK_SPECS = Object.freeze({
  lm_bamboo_tower: {
    id: 'lm_bamboo_tower',
    label: '竹節摩天觀景塔',
    shortLabel: '竹節高塔',
    height: 11.5,
    allowWater: false,
    description: '8 段外擴斗狀竹節玻璃塔身、高空觀景台與頂端規律閃爍紅光避雷針',
  },
  lm_ferris_wheel: {
    id: 'lm_ferris_wheel',
    label: '巨型濱河摩天輪',
    shortLabel: '摩天輪',
    height: 7.4,
    allowWater: false,
    description: '雙 A 字鋼構塔架、16 根輻條與 16 座彩色座艙持續旋轉，夜間輪環綻放漸層霓虹光',
  },
  lm_stadium: {
    id: 'lm_stadium',
    label: '圓頂棒球場',
    shortLabel: '棒球場',
    height: 4.5,
    allowWater: false,
    description: '紅土內野與翠綠草皮、環形階梯看台、半罩鋼拱屋頂與 4 座夜間強力投射燈光柱',
  },
  lm_museum: {
    id: 'lm_museum',
    label: '現代幾何美術館',
    shortLabel: '美術館',
    height: 3.6,
    allowWater: false,
    description: '鏡面水景廣場、懸挑清水模幾何量體、斜切玻璃中庭與戶外紅鋼雕塑',
  },
  lm_cable_bridge: {
    id: 'lm_cable_bridge',
    label: '跨河斜張景觀大橋',
    shortLabel: '斜張大橋',
    height: 6.2,
    allowWater: true,
    description: '雙座人字形高塔、16 條對稱扇形斜張鋼纜、橋面車道與夜間橋塔洗牆燈',
  },
});

/**
 * 5 Signature Multi-Part Landmarks System (Day 7).
 * Supports dynamic rotation, demolition, Undo/Redo, Day/Night Bloom,
 * and continuous animations (Ferris wheel rotation, beacon blink, stadium light beams).
 */
export class LandmarkSystem {
  constructor(root, state, textures) {
    this.root = root;
    this.state = state;
    this.textures = textures;

    this._group = new THREE.Group();
    this._group.name = 'LandmarksGroup';
    this.root.add(this._group);

    this._instances = new Map(); // key -> { type, group, disposables }
    this._ferrisWheels = [];
    this._beacons = [];
    this._stadiumBeams = [];

    this._trimMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.3,
    });
    this._beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff3b30,
      emissive: new THREE.Color(0xff2211),
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    this._glowCyanMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    this._glowGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfde68a,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    this._beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.04,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this._nightFactor = this.state.nightFactor ?? 0;
  }

  _buildBambooTower() {
    const g = new THREE.Group();
    const disposables = [];
    const glassMat = this.textures.getPBRMaterial('curtainGlass');

    const glassParts = [];
    const trimParts = [
      boxPart(3.4, 0.42, 3.4, { y: 0.21, colorHex: 0x475569 }),
      boxPart(2.9, 0.65, 2.9, { y: 0.74, colorHex: 0x64748b }),
      boxPart(1.8, 0.08, 0.55, { y: 0.95, z: 1.65, colorHex: 0x38bdf8 }),
    ];

    // 8 outward-flaring bamboo segments
    for (let i = 0; i < 8; i++) {
      const y = 1.55 + i * 0.95;
      const w = 1.95 - i * 0.08;
      glassParts.push(boxPart(w, 0.88, w, { y, uvScale: { u: w, v: 0.9 } }));
      // Gold/bronze ruyi collar belt + outward flared eaves
      trimParts.push(
        boxPart(w + 0.24, 0.14, w + 0.24, { y: y + 0.44, colorHex: 0xd97706 }),
        boxPart(0.18, 0.92, 0.18, { x: w * 0.5, y, z: w * 0.5, colorHex: 0x334155 }),
        boxPart(0.18, 0.92, 0.18, { x: -w * 0.5, y, z: w * 0.5, colorHex: 0x334155 }),
        boxPart(0.18, 0.92, 0.18, { x: w * 0.5, y, z: -w * 0.5, colorHex: 0x334155 }),
        boxPart(0.18, 0.92, 0.18, { x: -w * 0.5, y, z: -w * 0.5, colorHex: 0x334155 })
      );
    }

    // Observation deck + spire mast
    trimParts.push(
      cylPart(0.95, 1.15, 0.35, 8, { y: 9.25, colorHex: 0x334155 }),
      cylPart(0.05, 0.14, 1.95, 8, { y: 10.35, colorHex: 0xe2e8f0 })
    );

    const glassGeo = mergeOrNull(glassParts);
    const trimGeo = mergeOrNull(trimParts);
    const ringGeo = boxPart(1.9, 0.08, 1.9, { y: 9.1 });
    const beaconGeo = new THREE.SphereGeometry(0.12, 10, 8);
    beaconGeo.translate(0, 11.42, 0);

    disposables.push(glassGeo, trimGeo, ringGeo, beaconGeo);

    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.castShadow = true;
    glassMesh.receiveShadow = true;
    const trimMesh = new THREE.Mesh(trimGeo, this._trimMat);
    trimMesh.castShadow = true;
    trimMesh.receiveShadow = true;
    const ringMesh = new THREE.Mesh(ringGeo, this._glowGoldMat);
    const beaconMesh = new THREE.Mesh(beaconGeo, this._beaconMat);

    g.add(glassMesh, trimMesh, ringMesh, beaconMesh);
    this._beacons.push(beaconMesh);
    return { group: g, disposables };
  }

  _buildFerrisWheel() {
    const g = new THREE.Group();
    const disposables = [];

    // Static A-frame steel legs + boarding platform
    const baseParts = [
      boxPart(3.4, 0.22, 2.8, { y: 0.11, colorHex: 0x64748b }),
      boxPart(1.4, 0.52, 0.9, { y: 0.48, z: 0.9, colorHex: 0x0284c7 }),
      // Left & Right A-frames
      boxPart(0.16, 4.1, 0.16, { x: -0.78, y: 2.0, z: -0.42, rx: 0.24, colorHex: 0xe2e8f0 }),
      boxPart(0.16, 4.1, 0.16, { x: -0.78, y: 2.0, z: 0.42, rx: -0.24, colorHex: 0xe2e8f0 }),
      boxPart(0.16, 4.1, 0.16, { x: 0.78, y: 2.0, z: -0.42, rx: 0.24, colorHex: 0xe2e8f0 }),
      boxPart(0.16, 4.1, 0.16, { x: 0.78, y: 2.0, z: 0.42, rx: -0.24, colorHex: 0xe2e8f0 }),
      cylPart(0.18, 0.18, 1.85, 10, { y: 3.85, rz: Math.PI * 0.5, colorHex: 0x334155 }),
    ];
    const baseGeo = mergeOrNull(baseParts);
    disposables.push(baseGeo);
    const baseMesh = new THREE.Mesh(baseGeo, this._trimMat);
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    g.add(baseMesh);

    // Rotating wheel hub
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 3.85, 0);
    g.add(wheelGroup);

    const rimRadius = 2.85;
    const wheelParts = [];
    const spokeCount = 16;
    const cabinColors = [0xef4444, 0xf59e0b, 0x10b981, 0x38bdf8, 0xa855f7, 0xec4899];

    for (let i = 0; i < spokeCount; i++) {
      const ang = (i / spokeCount) * Math.PI * 2;
      const cy = Math.sin(ang) * (rimRadius * 0.5);
      const cz = Math.cos(ang) * (rimRadius * 0.5);
      wheelParts.push(
        boxPart(0.05, 0.05, rimRadius, { x: -0.42, y: cy, z: cz, rx: -ang, colorHex: 0xf8fafc }),
        boxPart(0.05, 0.05, rimRadius, { x: 0.42, y: cy, z: cz, rx: -ang, colorHex: 0xf8fafc })
      );

      // Gondola cabin
      const cabY = Math.sin(ang) * rimRadius;
      const cabZ = Math.cos(ang) * rimRadius;
      wheelParts.push(
        boxPart(0.46, 0.34, 0.36, {
          y: cabY,
          z: cabZ,
          colorHex: cabinColors[i % cabinColors.length],
        })
      );
    }

    const wheelGeo = mergeOrNull(wheelParts);
    const neonRingGeo = new THREE.TorusGeometry(rimRadius, 0.075, 8, 36);
    neonRingGeo.rotateY(Math.PI * 0.5);

    disposables.push(wheelGeo, neonRingGeo);

    const wheelMesh = new THREE.Mesh(wheelGeo, this._trimMat);
    wheelMesh.castShadow = true;
    const neonL = new THREE.Mesh(neonRingGeo, this._glowCyanMat);
    neonL.position.x = -0.42;
    const neonR = new THREE.Mesh(neonRingGeo, this._glowGoldMat);
    neonR.position.x = 0.42;

    wheelGroup.add(wheelMesh, neonL, neonR);
    this._ferrisWheels.push(wheelGroup);
    return { group: g, disposables };
  }

  _buildStadium() {
    const g = new THREE.Group();
    const disposables = [];

    const parts = [
      // Outer stadium bowl + base plaza
      cylPart(2.85, 2.95, 0.25, 20, { y: 0.125, colorHex: 0x64748b }),
      cylPart(2.65, 2.45, 1.35, 20, { y: 0.92, colorHex: 0xcbd5e1 }),
      // Lush outfield grass & dirt diamond
      cylPart(2.05, 2.05, 0.18, 20, { y: 0.3, colorHex: 0x2e7d32 }),
      boxPart(1.18, 0.2, 1.18, { y: 0.31, z: 0.32, ry: Math.PI * 0.25, colorHex: 0xb45309 }),
      // Stepped grandstands
      cylPart(2.55, 2.15, 0.72, 20, { y: 0.72, colorHex: 0x1e40af }),
      // Partial cantilevered canopy roof arch
      boxPart(3.8, 0.18, 1.65, { y: 1.92, z: -1.15, rx: 0.15, colorHex: 0xf8fafc }),
    ];

    // 4 tall floodlight towers around perimeter
    const towerCoords = [
      [-1.95, -1.65],
      [1.95, -1.65],
      [-2.1, 1.45],
      [2.1, 1.45],
    ];
    const lampGlowParts = [];
    const beamGeos = [];
    for (const [tx, tz] of towerCoords) {
      parts.push(
        cylPart(0.08, 0.12, 2.45, 8, { x: tx, y: 2.0, z: tz, colorHex: 0x334155 }),
        boxPart(0.55, 0.32, 0.14, { x: tx, y: 3.25, z: tz, colorHex: 0x1e293b })
      );
      lampGlowParts.push(boxPart(0.48, 0.24, 0.16, { x: tx, y: 3.25, z: tz }));
      const beam = new THREE.ConeGeometry(1.15, 4.4, 12, 1, true);
      beam.translate(tx * 0.55, 2.2, tz * 0.55);
      beamGeos.push(beam);
    }

    const bodyGeo = mergeOrNull(parts);
    const glowGeo = mergeOrNull(lampGlowParts);
    const beamGeo = mergeOrNull(beamGeos);
    disposables.push(bodyGeo, glowGeo, beamGeo);

    const bodyMesh = new THREE.Mesh(bodyGeo, this._trimMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    const glowMesh = new THREE.Mesh(glowGeo, this._glowGoldMat);
    const beamMesh = new THREE.Mesh(beamGeo, this._beamMat);

    g.add(bodyMesh, glowMesh, beamMesh);
    this._stadiumBeams.push(beamMesh);
    return { group: g, disposables };
  }

  _buildMuseum() {
    const g = new THREE.Group();
    const disposables = [];
    const concreteMat = this.textures.getPBRMaterial('concrete');
    const glassMat = this.textures.getPBRMaterial('curtainGlass');

    const wallGeo = mergeOrNull([
      boxPart(2.8, 1.15, 1.65, { x: -0.25, y: 0.72, z: -0.35, uvScale: { u: 2.8, v: 1.2 } }),
      boxPart(2.95, 1.05, 1.35, { x: 0.28, y: 1.82, z: 0.38, uvScale: { u: 2.9, v: 1.1 } }),
    ]);
    const glassGeo = mergeOrNull([
      boxPart(1.38, 1.48, 1.42, { x: 0.52, y: 0.92, z: 0.2, ry: 0.22, uvScale: { u: 1.4, v: 1.5 } }),
    ]);
    const trimGeo = mergeOrNull([
      boxPart(3.8, 0.16, 3.4, { y: 0.08, colorHex: 0x64748b }),
      // Reflecting pool
      boxPart(1.45, 0.05, 1.15, { x: -0.85, y: 0.17, z: 0.85, colorHex: 0x0284c7 }),
      // Red geometric outdoor sculpture
      boxPart(0.32, 0.75, 0.12, { x: -0.85, y: 0.56, z: 0.85, rz: 0.35, colorHex: 0xe11d48 }),
      boxPart(0.65, 0.14, 0.14, { x: -0.78, y: 0.78, z: 0.85, rz: -0.25, colorHex: 0xe11d48 }),
    ]);
    const glowGeo = boxPart(2.88, 0.05, 0.06, { x: 0.28, y: 1.28, z: 1.06 });

    disposables.push(wallGeo, glassGeo, trimGeo, glowGeo);

    const wallMesh = new THREE.Mesh(wallGeo, concreteMat);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.castShadow = true;
    const trimMesh = new THREE.Mesh(trimGeo, this._trimMat);
    trimMesh.receiveShadow = true;
    const glowMesh = new THREE.Mesh(glowGeo, this._glowCyanMat);

    g.add(wallMesh, glassMesh, trimMesh, glowMesh);
    return { group: g, disposables };
  }

  _buildCableBridge() {
    const g = new THREE.Group();
    const disposables = [];
    const asphaltMat = this.textures.getPBRMaterial('asphalt', { marked: true });

    const spanLen = 14.0;
    const deckY = 0.42;
    const deckGeo = boxPart(1.9, 0.12, spanLen, { y: deckY + 0.08, uvScale: { u: 1.9, v: 2.0 } });

    const trimParts = [
      // Bridge concrete deck & guardrails
      boxPart(2.3, 0.24, spanLen, { y: deckY - 0.08, colorHex: 0x94a3b8 }),
      boxPart(0.14, 0.38, spanLen, { x: -1.08, y: deckY + 0.22, colorHex: 0xe2e8f0 }),
      boxPart(0.14, 0.38, spanLen, { x: 1.08, y: deckY + 0.22, colorHex: 0xe2e8f0 }),
    ];

    // Twin A-shaped Cable-Stayed Pylon Towers + riverbed footings + 16 stay cables
    const glowParts = [];
    for (const pz of [-3.4, 3.4]) {
      // Pier footings into riverbed
      trimParts.push(
        boxPart(2.6, 2.2, 0.72, { y: -0.95, z: pz, colorHex: 0x64748b }),
        // Twin angled pylon legs meeting at apex (y=5.6)
        boxPart(0.28, 5.4, 0.34, { x: -0.78, y: 2.85, z: pz, rz: -0.14, colorHex: 0xf8fafc }),
        boxPart(0.28, 5.4, 0.34, { x: 0.78, y: 2.85, z: pz, rz: 0.14, colorHex: 0xf8fafc }),
        // Crossbeam
        boxPart(1.75, 0.26, 0.36, { y: 2.35, z: pz, colorHex: 0xe2e8f0 }),
        boxPart(0.55, 0.42, 0.4, { y: 5.55, z: pz, colorHex: 0xf1f5f9 })
      );
      glowParts.push(boxPart(0.45, 0.28, 0.44, { y: 5.35, z: pz }));

      // 4 pairs of stay cables per pylon (8 cables per pylon)
      for (const sideX of [-1.04, 1.04]) {
        for (let k = 1; k <= 4; k++) {
          const anchorZ = pz + (pz < 0 ? -1 : 1) * k * 0.85;
          const anchorZIn = pz - (pz < 0 ? -1 : 1) * k * 0.78;
          for (const az of [anchorZ, anchorZIn]) {
            const dz = az - pz;
            const dy = 5.2 - deckY;
            const len = Math.hypot(dz, dy);
            const ang = Math.atan2(dz, dy);
            trimParts.push(
              cylPart(0.022, 0.022, len, 5, {
                x: sideX * 0.72,
                y: (5.2 + deckY) * 0.5,
                z: (pz + az) * 0.5,
                rx: ang,
                colorHex: 0xe2e8f0,
              })
            );
          }
        }
      }
    }

    const trimGeo = mergeOrNull(trimParts);
    const glowGeo = mergeOrNull(glowParts);
    disposables.push(deckGeo, trimGeo, glowGeo);

    const deckMesh = new THREE.Mesh(deckGeo, asphaltMat);
    deckMesh.receiveShadow = true;
    const trimMesh = new THREE.Mesh(trimGeo, this._trimMat);
    trimMesh.castShadow = true;
    trimMesh.receiveShadow = true;
    const glowMesh = new THREE.Mesh(glowGeo, this._glowCyanMat);

    g.add(deckMesh, trimMesh, glowMesh);
    return { group: g, disposables };
  }

  _createLandmark(type) {
    switch (type) {
      case 'lm_bamboo_tower':
        return this._buildBambooTower();
      case 'lm_ferris_wheel':
        return this._buildFerrisWheel();
      case 'lm_stadium':
        return this._buildStadium();
      case 'lm_museum':
        return this._buildMuseum();
      case 'lm_cable_bridge':
        return this._buildCableBridge();
      default:
        return null;
    }
  }

  syncTile(gx, gz, prev, next) {
    const key = `${gx},${gz}`;
    if (prev && LANDMARK_SPECS[prev.type]) {
      this._removeInstance(key);
    }
    if (next && LANDMARK_SPECS[next.type]) {
      this._removeInstance(key);
      const built = this._createLandmark(next.type);
      if (built) {
        const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
        built.group.position.set(wp.x, LAND_LEVEL, wp.z);
        built.group.rotation.y = (next.rotation ?? 0) * Math.PI * 0.5;
        this._group.add(built.group);
        this._instances.set(key, { type: next.type, ...built });
      }
    }
  }

  _removeInstance(key) {
    const entry = this._instances.get(key);
    if (!entry) return;
    this._instances.delete(key);
    this._group.remove(entry.group);

    // Clean animation lists
    this._ferrisWheels = this._ferrisWheels.filter((w) => !entry.group.children.includes(w));
    this._beacons = this._beacons.filter((b) => !entry.group.children.includes(b));
    this._stadiumBeams = this._stadiumBeams.filter((m) => !entry.group.children.includes(m));

    for (const d of entry.disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
  }

  rebuildAll() {
    for (const key of [...this._instances.keys()]) {
      this._removeInstance(key);
    }
    const N = this.state.gridSize;
    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const cell = this.state.grid[gz][gx];
        if (cell && cell.content && LANDMARK_SPECS[cell.content.type]) {
          this.syncTile(gx, gz, null, cell.content);
        }
      }
    }
  }

  update(delta, elapsed) {
    for (const wheel of this._ferrisWheels) {
      wheel.rotation.x += delta * 0.28;
    }
    if (this._beacons.length > 0) {
      const pulse = 0.6 + 2.4 * Math.max(0, Math.sin(elapsed * 3.4));
      this._beaconMat.emissiveIntensity = pulse;
    }
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    this._nightFactor = nightFactor;
    this._glowCyanMat.emissiveIntensity = 0.4 + nightFactor * 2.4;
    this._glowGoldMat.emissiveIntensity = 0.4 + nightFactor * 2.4;
    this._beamMat.opacity = 0.02 + nightFactor * 0.16;
  }

  onWeatherUpdate({ wetness = 0 }) {
    this._trimMat.roughness = THREE.MathUtils.lerp(0.52, 0.22, wetness);
  }

  dispose() {
    for (const key of [...this._instances.keys()]) {
      this._removeInstance(key);
    }
    this.root.remove(this._group);
    this._trimMat.dispose();
    this._beaconMat.dispose();
    this._glowCyanMat.dispose();
    this._glowGoldMat.dispose();
    this._beamMat.dispose();
  }
}
