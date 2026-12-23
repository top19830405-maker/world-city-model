import * as THREE from 'three';

const STAR_COUNT = 900;

/**
 * Night Sky Starfield & Orbiting Moon System (Day 11).
 * Fades in smoothly after sunset and orbits opposite the sun.
 */
export class SkyStarsSystem {
  constructor(root) {
    this.root = root;
    this._disposables = [];

    this._group = new THREE.Group();
    this._group.name = 'SkyStarsAndMoon';
    this._group.visible = false;
    this.root.add(this._group);

    this._initStars();
    this._initMoon();
  }

  _initStars() {
    const positions = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(0.12 + Math.random() * 0.88);
      const r = 210 + Math.random() * 25;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this._starMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 1.15,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    this._stars = new THREE.Points(geo, this._starMat);
    this._stars.frustumCulled = false;
    this._group.add(this._stars);
    this._disposables.push(geo, this._starMat);
  }

  _initMoon() {
    const moonGeo = new THREE.SphereGeometry(5.2, 16, 12);
    this._moonMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this._moon = new THREE.Mesh(moonGeo, this._moonMat);
    this._moon.position.set(-120, 95, -90);
    this._group.add(this._moon);
    this._disposables.push(moonGeo, this._moonMat);
  }

  update(_delta, elapsed, { nightFactor = 0, timeOfDay = 12 } = {}) {
    const visible = nightFactor > 0.05;
    this._group.visible = visible;
    if (!visible) return;

    this._starMat.opacity = THREE.MathUtils.clamp((nightFactor - 0.05) * 1.05, 0, 0.92);
    this._moonMat.opacity = THREE.MathUtils.clamp((nightFactor - 0.1) * 1.1, 0, 0.95);
    this._stars.rotation.y = elapsed * 0.004;

    // Moon orbits opposite the sun
    const moonPhase = ((timeOfDay + 6) / 24) * Math.PI * 2;
    this._moon.position.set(
      Math.cos(moonPhase) * 175,
      Math.max(18, Math.sin(moonPhase) * 135),
      -85
    );
  }

  dispose() {
    this.root.remove(this._group);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
