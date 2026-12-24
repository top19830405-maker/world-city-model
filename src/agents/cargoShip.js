import * as THREE from 'three';
import { WATER_LEVEL, getRiverCenterGz, gridToWorld } from '../world/terrain.js';

/**
 * Day 22: Procedural Ocean-Going Container Cargo Ship cruising the winding river channel.
 * Multi-part hull, bridge tower, stacked deck containers, bow wake foam, and night cabin lights.
 */
export class CargoShipSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'CargoShipSystem';

    this.nightFactor = 0;
    this._progress = 0.15;
    this._dir = 1;
    this._disposables = [];

    this._buildShip();
    this.engine.scene.add(this.group);
    this._unsubDayNight = this.state.registerDayNightReceiver(this);
  }

  _buildShip() {
    this._ship = new THREE.Group();

    const hullMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65, metalness: 0.25 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    this._bridgeWinMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 0.1,
      roughness: 0.2,
    });
    const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.45 });
    this._disposables.push(hullMat, deckMat, whiteMat, this._bridgeWinMat, wakeMat);

    const add = (geo, mat, x, y, z) => {
      this._disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this._ship.add(m);
      return m;
    };

    // Hull & Deck
    add(new THREE.BoxGeometry(5.6, 0.75, 1.65), hullMat, 0, 0.3, 0);
    add(new THREE.ConeGeometry(0.86, 1.4, 4), hullMat, 3.45, 0.35, 0).rotation.set(0, Math.PI * 0.25, -Math.PI * 0.5);
    add(new THREE.BoxGeometry(5.3, 0.14, 1.5), deckMat, 0, 0.72, 0);

    // Rear Superstructure Bridge & Funnel
    add(new THREE.BoxGeometry(1.15, 1.55, 1.35), whiteMat, -2.0, 1.5, 0);
    add(new THREE.BoxGeometry(0.28, 0.35, 1.25), this._bridgeWinMat, -1.42, 1.85, 0);
    add(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 8), hullMat, -2.25, 2.5, 0);

    // Colorful Deck Containers
    const colors = [0x0284c7, 0xd97706, 0x059669, 0xe11d48];
    const cGeo = new THREE.BoxGeometry(0.95, 0.55, 0.58);
    this._disposables.push(cGeo);
    for (let x = 0; x < 3; x++) {
      for (let z = 0; z < 2; z++) {
        const cMat = new THREE.MeshStandardMaterial({ color: colors[(x + z) % colors.length], roughness: 0.5 });
        this._disposables.push(cMat);
        const m = new THREE.Mesh(cGeo, cMat);
        m.position.set(-0.65 + x * 1.05, 1.05 + ((x + z) % 2) * 0.22, z === 0 ? -0.34 : 0.34);
        this._ship.add(m);
      }
    }

    // Subtle wake trail behind stern
    add(new THREE.PlaneGeometry(3.2, 1.4), wakeMat, -4.4, 0.05, 0).rotation.x = -Math.PI * 0.5;

    this.group.add(this._ship);
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
  }

  update(delta) {
    this._progress += delta * 0.016 * this._dir;
    if (this._progress > 0.92) {
      this._progress = 0.92;
      this._dir = -1;
    } else if (this._progress < 0.08) {
      this._progress = 0.08;
      this._dir = 1;
    }

    const gx = 3 + this._progress * (this.state.gridSize - 6);
    const gz = getRiverCenterGz(gx);
    const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);

    const nextGx = gx + this._dir * 0.5;
    const nextWp = gridToWorld(nextGx, getRiverCenterGz(nextGx), this.state.gridSize, this.state.tileSize);

    this._ship.position.set(wp.x, WATER_LEVEL + 0.02, wp.z);
    this._ship.rotation.y = Math.atan2(-(nextWp.z - wp.z), nextWp.x - wp.x);

    if (this._bridgeWinMat) {
      this._bridgeWinMat.emissiveIntensity = 0.1 + this.nightFactor * 2.2;
    }
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this.engine.scene.remove(this.group);
  }
}
