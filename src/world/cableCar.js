import * as THREE from 'three';
import { LAND_LEVEL, getRiverCenterGz, getRiverHalfWidth, gridToWorld } from './terrain.js';

/**
 * Day 21: Cross-River Sightseeing Cable Car System.
 * Dual steel lattice towers on north & south riverbanks, catenary suspension cables,
 * and 4 illuminated glass gondolas looping smoothly across the river.
 */
export class CableCarSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'CableCarSystem';

    this.nightFactor = 0;
    this.windStrength = 0.25;
    this._elapsed = 0;
    this._disposables = [];
    this._cabins = [];

    this._buildSystem();
    this.engine.scene.add(this.group);

    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubWeather = this.state.registerWeatherReceiver(this);
  }

  _buildSystem() {
    const gx = Math.round(this.state.gridSize * 0.34);
    const centerGz = getRiverCenterGz(gx, this.state.gridSize);
    const halfW = getRiverHalfWidth(gx, this.state.gridSize);
    const northGz = Math.max(4, Math.floor(centerGz - halfW - 1.5));
    const southGz = Math.min(this.state.gridSize - 5, Math.ceil(centerGz + halfW + 1.5));

    const northWp = gridToWorld(gx, northGz, this.state.gridSize, this.state.tileSize);
    const southWp = gridToWorld(gx, southGz, this.state.gridSize, this.state.tileSize);
    this._northZ = northWp.z;
    this._southZ = southWp.z;
    this._x = northWp.x;
    this._towerTopY = LAND_LEVEL + 10.5;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.35 });
    const cableMat = new THREE.LineBasicMaterial({ color: 0x94a3b8 });
    this._cabinGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: 0.15,
      roughness: 0.15,
      metalness: 0.25,
      transparent: true,
      opacity: 0.82,
    });
    this._disposables.push(steelMat, accentMat, cableMat, this._cabinGlassMat);

    // Build North & South Cable Car Pylon Towers
    const baseGeo = new THREE.BoxGeometry(2.2, 1.0, 2.2);
    const mastGeo = new THREE.CylinderGeometry(0.28, 0.48, 10.2, 8);
    const crossArmGeo = new THREE.BoxGeometry(3.2, 0.36, 0.55);
    const wheelGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.18, 12);
    this._disposables.push(baseGeo, mastGeo, crossArmGeo, wheelGeo);

    for (const zPos of [this._northZ, this._southZ]) {
      const tower = new THREE.Group();
      tower.position.set(this._x, LAND_LEVEL, zPos);

      const base = new THREE.Mesh(baseGeo, steelMat);
      base.position.y = 0.5;
      tower.add(base);

      const mast = new THREE.Mesh(mastGeo, steelMat);
      mast.position.y = 5.4;
      tower.add(mast);

      const arm = new THREE.Mesh(crossArmGeo, accentMat);
      arm.position.y = 10.2;
      tower.add(arm);

      for (const sx of [-1.25, 1.25]) {
        const wheel = new THREE.Mesh(wheelGeo, steelMat);
        wheel.rotation.z = Math.PI * 0.5;
        wheel.position.set(sx, 10.2, 0);
        tower.add(wheel);
      }
      this.group.add(tower);
    }

    // Dual catenary cables (outbound x - 1.25, return x + 1.25)
    for (const laneOffset of [-1.25, 1.25]) {
      const pts = [];
      const steps = 20;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const z = THREE.MathUtils.lerp(this._northZ, this._southZ, t);
        const sag = 4 * t * (1 - t) * 1.45;
        pts.push(new THREE.Vector3(this._x + laneOffset, this._towerTopY - 0.3 - sag, z));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      this._disposables.push(lineGeo);
      this.group.add(new THREE.Line(lineGeo, cableMat));
    }

    // 4 Illuminated Glass Gondola Cabins
    const hangerGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.05, 5);
    const roofGeo = new THREE.BoxGeometry(0.92, 0.16, 1.15);
    const glassGeo = new THREE.BoxGeometry(0.84, 0.72, 1.05);
    const floorGeo = new THREE.BoxGeometry(0.92, 0.24, 1.15);
    this._disposables.push(hangerGeo, roofGeo, glassGeo, floorGeo);

    const cabinColors = [0xef4444, 0x0ea5e9, 0x10b981, 0xf59e0b];
    for (let i = 0; i < 4; i++) {
      const cabin = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: cabinColors[i], roughness: 0.4, metalness: 0.3 });
      this._disposables.push(bodyMat);

      const hanger = new THREE.Mesh(hangerGeo, steelMat);
      hanger.position.y = -0.52;
      const roof = new THREE.Mesh(roofGeo, bodyMat);
      roof.position.y = -1.05;
      const glass = new THREE.Mesh(glassGeo, this._cabinGlassMat);
      glass.position.y = -1.48;
      const floor = new THREE.Mesh(floorGeo, bodyMat);
      floor.position.y = -1.94;
      cabin.add(hanger, roof, glass, floor);

      this.group.add(cabin);
      this._cabins.push({
        group: cabin,
        lane: i < 2 ? -1.25 : 1.25,
        dir: i < 2 ? 1 : -1,
        phase: (i % 2) * 0.5,
      });
    }
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
  }

  onWeatherUpdate({ windStrength }) {
    this.windStrength = windStrength ?? 0.25;
  }

  update(delta) {
    this._elapsed += delta;
    if (this._cabinGlassMat) {
      this._cabinGlassMat.emissiveIntensity = 0.12 + this.nightFactor * 1.9;
    }

    for (let i = 0; i < this._cabins.length; i++) {
      const c = this._cabins[i];
      const rawT = (this._elapsed * 0.045 + c.phase) % 1;
      const t = c.dir > 0 ? rawT : 1 - rawT;
      const z = THREE.MathUtils.lerp(this._northZ, this._southZ, t);
      const sag = 4 * t * (1 - t) * 1.45;

      c.group.position.set(this._x + c.lane, this._towerTopY - 0.3 - sag, z);
      c.group.rotation.z = Math.sin(this._elapsed * 1.8 + i * 1.7) * 0.045 * (1 + this.windStrength);
    }
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubWeather) this._unsubWeather();
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this.engine.scene.remove(this.group);
  }
}
