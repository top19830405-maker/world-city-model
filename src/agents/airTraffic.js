import * as THREE from 'three';
import { LAND_LEVEL } from '../world/terrain.js';

/**
 * Day 17: Air Traffic System — Colorful Hot Air Balloons & Sightseeing Helicopters.
 * Pure procedural Three.js geometry + Canvas2D striped balloon textures,
 * night burner glow & helicopter navigation/strobe lights, clean dispose().
 */
export class AirTrafficSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'AirTrafficSystem';

    this.nightFactor = 0;
    this.windStrength = 0.25;
    this._elapsed = 0;
    this._disposables = [];

    this._balloons = [];
    this._helicopters = [];

    this._buildBalloons();
    this._buildHelicopters();

    this.engine.scene.add(this.group);
    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubWeather = this.state.registerWeatherReceiver(this);
  }

  _createBalloonTexture(colors) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const stripes = 8;
    const w = canvas.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(i * w, 0, w + 1, canvas.height);
    }
    // Horizontal decorative equator band
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(0, canvas.height * 0.44, canvas.width, canvas.height * 0.12);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    this._disposables.push(tex);
    return tex;
  }

  _buildBalloons() {
    const configs = [
      { radius: 64, alt: 28.5, speed: 0.055, phase: 0.4, colors: ['#ef4444', '#f8fafc', '#f59e0b'] },
      { radius: 92, alt: 34.0, speed: -0.045, phase: 2.5, colors: ['#0ea5e9', '#f8fafc', '#6366f1'] },
      { radius: 48, alt: 39.5, speed: 0.04, phase: 4.3, colors: ['#10b981', '#fef08a', '#ec4899'] },
    ];

    const envGeo = new THREE.SphereGeometry(1.75, 16, 12);
    const neckGeo = new THREE.CylinderGeometry(0.55, 0.35, 0.7, 10);
    const basketGeo = new THREE.BoxGeometry(0.68, 0.52, 0.68);
    const ropeGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.95, 4);
    const flameGeo = new THREE.ConeGeometry(0.18, 0.42, 6);
    const basketMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
    this._disposables.push(envGeo, neckGeo, basketGeo, ropeGeo, flameGeo, basketMat, ropeMat);

    for (const cfg of configs) {
      const root = new THREE.Group();
      const tex = this._createBalloonTexture(cfg.colors);
      const envMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex || null,
        emissive: new THREE.Color(0xffb703),
        emissiveIntensity: 0.05,
        roughness: 0.65,
      });
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xffedd5 });
      this._disposables.push(envMat, flameMat);

      const env = new THREE.Mesh(envGeo, envMat);
      env.scale.set(1, 1.18, 1);
      env.position.y = 2.05;
      root.add(env);

      const neck = new THREE.Mesh(neckGeo, envMat);
      neck.position.y = 0.28;
      root.add(neck);

      const basket = new THREE.Mesh(basketGeo, basketMat);
      basket.position.y = -0.85;
      root.add(basket);

      for (const sx of [-0.26, 0.26]) {
        for (const sz of [-0.26, 0.26]) {
          const rope = new THREE.Mesh(ropeGeo, ropeMat);
          rope.position.set(sx, -0.25, sz);
          root.add(rope);
        }
      }

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.y = 0.08;
      root.add(flame);

      this.group.add(root);
      this._balloons.push({ root, envMat, flame, cfg });
    }
  }

  _buildHelicopters() {
    const configs = [
      { rx: 98, rz: 54, alt: 24.5, speed: 0.16, phase: 0.0, bodyHex: 0x0284c7 },
      { rx: 72, rz: 86, alt: 30.0, speed: -0.14, phase: 3.1, bodyHex: 0xe11d48 },
    ];

    const bodyGeo = new THREE.BoxGeometry(0.95, 0.72, 2.0);
    const cockpitGeo = new THREE.SphereGeometry(0.5, 10, 8);
    const tailGeo = new THREE.BoxGeometry(0.2, 0.22, 1.9);
    const finGeo = new THREE.BoxGeometry(0.08, 0.65, 0.36);
    const skidGeo = new THREE.BoxGeometry(0.08, 0.06, 1.6);
    const rotorGeo = new THREE.BoxGeometry(3.4, 0.04, 0.14);
    const tailRotorGeo = new THREE.BoxGeometry(0.04, 0.68, 0.1);
    const navGeo = new THREE.SphereGeometry(0.08, 6, 6);

    const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.7 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.7 });
    const redNavMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const greenNavMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const strobeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this._disposables.push(
      bodyGeo, cockpitGeo, tailGeo, finGeo, skidGeo, rotorGeo, tailRotorGeo, navGeo,
      glassMat, darkMat, redNavMat, greenNavMat, strobeMat
    );

    for (const cfg of configs) {
      const root = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: cfg.bodyHex, roughness: 0.35, metalness: 0.45 });
      this._disposables.push(bodyMat);

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      root.add(body);

      const cockpit = new THREE.Mesh(cockpitGeo, glassMat);
      cockpit.position.set(0, 0.04, 0.88);
      cockpit.scale.set(0.95, 0.72, 1.0);
      root.add(cockpit);

      const tail = new THREE.Mesh(tailGeo, bodyMat);
      tail.position.set(0, 0.12, -1.75);
      root.add(tail);

      const fin = new THREE.Mesh(finGeo, bodyMat);
      fin.position.set(0, 0.36, -2.55);
      root.add(fin);

      for (const sx of [-0.45, 0.45]) {
        const skid = new THREE.Mesh(skidGeo, darkMat);
        skid.position.set(sx, -0.52, 0.05);
        root.add(skid);
      }

      const mainRotor = new THREE.Group();
      mainRotor.position.set(0, 0.56, 0.05);
      const bladeA = new THREE.Mesh(rotorGeo, darkMat);
      const bladeB = new THREE.Mesh(rotorGeo, darkMat);
      bladeB.rotation.y = Math.PI * 0.5;
      mainRotor.add(bladeA, bladeB);
      root.add(mainRotor);

      const tailRotor = new THREE.Mesh(tailRotorGeo, darkMat);
      tailRotor.position.set(0.14, 0.36, -2.58);
      root.add(tailRotor);

      const portLight = new THREE.Mesh(navGeo, redNavMat);
      portLight.position.set(-0.56, -0.1, 0.4);
      const stbdLight = new THREE.Mesh(navGeo, greenNavMat);
      stbdLight.position.set(0.56, -0.1, 0.4);
      const strobe = new THREE.Mesh(navGeo, strobeMat);
      strobe.position.set(0, 0.72, -2.55);
      root.add(portLight, stbdLight, strobe);

      this.group.add(root);
      this._helicopters.push({ root, mainRotor, tailRotor, strobe, cfg });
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

    for (let i = 0; i < this._balloons.length; i++) {
      const b = this._balloons[i];
      const ang = this._elapsed * b.cfg.speed + b.cfg.phase;
      const bob = Math.sin(this._elapsed * 0.7 + i * 2.1) * 1.15;
      b.root.position.set(
        Math.cos(ang) * b.cfg.radius,
        LAND_LEVEL + b.cfg.alt + bob,
        Math.sin(ang) * b.cfg.radius * 0.75
      );
      b.root.rotation.y = -ang;
      b.root.rotation.z = Math.sin(this._elapsed * 0.9 + i) * 0.05 * (1 + this.windStrength);

      const burnerPulse = 0.55 + 0.45 * Math.sin(this._elapsed * 3.8 + i * 1.7);
      b.envMat.emissiveIntensity = 0.06 + this.nightFactor * 0.85 * burnerPulse;
      b.flame.scale.setScalar(0.65 + burnerPulse * 0.55);
    }

    for (let i = 0; i < this._helicopters.length; i++) {
      const h = this._helicopters[i];
      const ang = this._elapsed * h.cfg.speed + h.cfg.phase;
      const nextAng = ang + (h.cfg.speed > 0 ? 0.04 : -0.04);
      const x = Math.cos(ang) * h.cfg.rx;
      const z = Math.sin(ang) * h.cfg.rz;
      const nx = Math.cos(nextAng) * h.cfg.rx;
      const nz = Math.sin(nextAng) * h.cfg.rz;
      h.root.position.set(x, LAND_LEVEL + h.cfg.alt + Math.sin(this._elapsed * 1.2 + i) * 0.45, z);
      h.root.rotation.y = Math.atan2(nx - x, nz - z);
      h.root.rotation.x = 0.08; // Slight forward pitch

      h.mainRotor.rotation.y += delta * 26;
      h.tailRotor.rotation.x += delta * 34;
      h.strobe.visible = Math.sin(this._elapsed * 9.0 + i * 2.0) > 0.65;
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
