import * as THREE from 'three';
import { LAND_LEVEL, getRiverCenterGz, getRiverHalfWidth, gridToWorld } from './terrain.js';

/**
 * Day 16: Procedural Riverfront Lighthouse Pier & Skyline Searchlights.
 * - 12-part harbor lighthouse on the east river bend with Canvas2D red/white
 *   painted masonry texture and rotating 360° volumetric beacon cones.
 * - Twin downtown rooftop searchlight beams sweeping the night sky.
 */
export class HarborLighthouseSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'HarborLighthouseSystem';

    this.nightFactor = 0;
    this.weather = 'clear';
    this._elapsed = 0;
    this._disposables = [];

    this._buildLighthouse();
    this._buildSkylineSearchlights();

    this.engine.scene.add(this.group);
    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubWeather = this.state.registerWeatherReceiver(this);
  }

  _createStripeTexture() {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const bands = 6;
    const bandH = canvas.height / bands;
    for (let i = 0; i < bands; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#d93829' : '#f1f5f9';
      ctx.fillRect(0, i * bandH, canvas.width, bandH);
      // Subtle masonry seams
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      for (let y = i * bandH; y < (i + 1) * bandH; y += 16) {
        ctx.fillRect(0, y, canvas.width, 1);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this._disposables.push(tex);
    return tex;
  }

  _buildLighthouse() {
    const gx = Math.round(this.state.gridSize * 0.84);
    const centerGz = getRiverCenterGz(gx, this.state.gridSize);
    const halfW = getRiverHalfWidth(gx, this.state.gridSize);
    const gz = Math.max(4, Math.floor(centerGz - halfW - 1.5));
    const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);

    const lh = new THREE.Group();
    lh.position.set(wp.x, LAND_LEVEL, wp.z);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.08 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.88, metalness: 0.05 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.72 });
    const stripeTex = this._createStripeTexture();
    const towerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stripeTex || null,
      roughness: 0.65,
      metalness: 0.08,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(0xfff3b0),
      emissiveIntensity: 0.2,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    });
    this._lanternGlassMat = glassMat;
    this._disposables.push(stoneMat, woodMat, darkMetalMat, towerMat, glassMat);

    const addPart = (geo, mat, x, y, z) => {
      this._disposables.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      lh.add(m);
      return m;
    };

    // 1. Stone pier foundation & plinth
    addPart(new THREE.CylinderGeometry(1.75, 2.05, 0.7, 8), stoneMat, 0, 0.35, 0);
    // 2. Wooden jetty extending toward the river
    addPart(new THREE.BoxGeometry(1.4, 0.18, 3.4), woodMat, 0, 0.28, 2.2);
    // 3-6. Four timber dock pilings
    for (const sx of [-0.55, 0.55]) {
      for (const sz of [1.4, 3.4]) {
        addPart(new THREE.CylinderGeometry(0.1, 0.12, 1.35, 6), woodMat, sx, -0.1, sz);
      }
    }
    // 7. Tapered octagonal red/white lighthouse tower
    addPart(new THREE.CylinderGeometry(0.76, 1.28, 6.2, 8), towerMat, 0, 3.8, 0);
    // 8. Entrance door alcove
    addPart(new THREE.BoxGeometry(0.55, 1.1, 0.32), darkMetalMat, 0, 1.25, 1.18);
    // 9. Cantilevered observation gallery deck
    addPart(new THREE.CylinderGeometry(1.16, 0.92, 0.28, 12), darkMetalMat, 0, 7.0, 0);
    // 10. Gallery railing ring
    addPart(new THREE.TorusGeometry(1.08, 0.045, 6, 16), darkMetalMat, 0, 7.55, 0).rotation.x = Math.PI * 0.5;
    // 11. Glass lantern room
    addPart(new THREE.CylinderGeometry(0.66, 0.66, 1.05, 10), glassMat, 0, 7.65, 0);
    // 12. Copper cupola dome & lightning spire
    addPart(new THREE.ConeGeometry(0.78, 0.72, 10), darkMetalMat, 0, 8.5, 0);
    addPart(new THREE.CylinderGeometry(0.03, 0.05, 0.9, 6), darkMetalMat, 0, 9.2, 0);

    // Rotating twin volumetric beacon beams
    this._beaconPivot = new THREE.Group();
    this._beaconPivot.position.set(0, 7.68, 0);
    const beamGeo = new THREE.ConeGeometry(2.6, 19, 16, 1, true);
    beamGeo.translate(0, -9.5, 0);
    beamGeo.rotateX(Math.PI * 0.5);
    this._beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this._disposables.push(beamGeo, this._beamMat);

    const beamA = new THREE.Mesh(beamGeo, this._beamMat);
    const beamB = new THREE.Mesh(beamGeo, this._beamMat);
    beamB.rotation.y = Math.PI;
    this._beaconPivot.add(beamA, beamB);
    lh.add(this._beaconPivot);

    this.group.add(lh);
  }

  _buildSkylineSearchlights() {
    this._searchlights = [];
    const coneGeo = new THREE.ConeGeometry(1.8, 32, 14, 1, true);
    coneGeo.translate(0, 16, 0);
    this._searchlightMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this._disposables.push(coneGeo, this._searchlightMat);

    const anchors = [
      { x: -12, y: LAND_LEVEL + 6.0, z: -12, phase: 0 },
      { x: 10, y: LAND_LEVEL + 5.5, z: 12, phase: 2.1 },
    ];
    for (const a of anchors) {
      const pivot = new THREE.Group();
      pivot.position.set(a.x, a.y, a.z);
      const cone = new THREE.Mesh(coneGeo, this._searchlightMat);
      pivot.add(cone);
      this.group.add(pivot);
      this._searchlights.push({ pivot, phase: a.phase });
    }
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
  }

  onWeatherUpdate({ weather }) {
    this.weather = weather || 'clear';
  }

  update(delta) {
    this._elapsed += delta;
    if (this._beaconPivot) {
      this._beaconPivot.rotation.y += delta * 0.95;
    }

    const weatherBoost = this.weather === 'fog' || this.weather === 'storm' ? 0.14 : 0;
    const beaconOpacity = THREE.MathUtils.clamp(this.nightFactor * 0.24 + weatherBoost, 0, 0.34);
    if (this._beamMat) {
      this._beamMat.opacity = beaconOpacity;
    }
    if (this._lanternGlassMat) {
      this._lanternGlassMat.emissiveIntensity = 0.25 + this.nightFactor * 2.4 + weatherBoost * 4;
    }

    const skyBeamOpacity = THREE.MathUtils.clamp((this.nightFactor - 0.3) * 0.18, 0, 0.14);
    if (this._searchlightMat) {
      this._searchlightMat.opacity = skyBeamOpacity;
    }
    for (const sl of this._searchlights) {
      sl.pivot.rotation.z = Math.sin(this._elapsed * 0.55 + sl.phase) * 0.34;
      sl.pivot.rotation.x = Math.cos(this._elapsed * 0.41 + sl.phase) * 0.28;
    }
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubWeather) this._unsubWeather();
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this.engine.scene.remove(this.group);
  }
}
