import * as THREE from 'three';
import { LAND_LEVEL } from '../world/terrain.js';

const MAX_ROCKETS = 12;
const MAX_SPARKS = 420;
const PALETTE = [0xffd166, 0x38bdf8, 0xf472b6, 0x34d399, 0xfb7185, 0xa78bfa, 0xfef08a];

/**
 * Day 16: Procedural Riverfront Fireworks Celebration System.
 * Uses 2 InstancedMeshes (rockets + burst sparks) for <= 2 Draw Calls,
 * integrates with Day/Night + Weather + Web Audio SFX, and supports
 * on-demand salvos via 'ui:launchFireworks' or 'F' key.
 */
export class FireworksSystem {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'FireworksSystem';

    this.nightFactor = 0;
    this.weather = 'clear';
    this.autoEnabled = true;
    this._autoTimer = 2.5;
    this._salvoQueue = 0;
    this._salvoDelay = 0;

    this._rockets = [];
    for (let i = 0; i < MAX_ROCKETS; i++) {
      this._rockets.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        targetY: 22,
        colorHex: 0xffd166,
      });
    }

    this._sparks = [];
    for (let i = 0; i < MAX_SPARKS; i++) {
      this._sparks.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        life: 0,
        maxLife: 1.4,
        colorHex: 0xffd166,
      });
    }

    // Scratch objects (zero per-frame allocations)
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    // 1. Rocket InstancedMesh
    this._rocketGeo = new THREE.CylinderGeometry(0.08, 0.14, 0.9, 6);
    this._rocketMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      transparent: true,
      opacity: 0.95,
    });
    this._rocketMesh = new THREE.InstancedMesh(this._rocketGeo, this._rocketMat, MAX_ROCKETS);
    this._rocketMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._rocketMesh.frustumCulled = false;
    this._rocketMesh.count = 0;
    this.group.add(this._rocketMesh);

    // 2. Spark InstancedMesh (additive glowing burst)
    this._sparkGeo = new THREE.OctahedronGeometry(0.18, 0);
    this._sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this._sparkMesh = new THREE.InstancedMesh(this._sparkGeo, this._sparkMat, MAX_SPARKS);
    this._sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._sparkMesh.frustumCulled = false;
    this._sparkMesh.count = 0;
    this.group.add(this._sparkMesh);

    // 3. Dynamic flash light for sky illumination
    this._flashLight = new THREE.PointLight(0xffd166, 0, 55, 1.5);
    this._flashLight.position.set(0, 24, 0);
    this.group.add(this._flashLight);

    this.engine.scene.add(this.group);

    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubWeather = this.state.registerWeatherReceiver(this);
    this._unsubLaunch = this.state.events.on('ui:launchFireworks', () => this.triggerSalvo(5));

    this._onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        this.triggerSalvo(5);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
    }
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
  }

  onWeatherUpdate({ weather }) {
    this.weather = weather || 'clear';
  }

  triggerSalvo(count = 5) {
    this._salvoQueue += count;
    this._salvoDelay = 0;
  }

  launchRocket() {
    const slot = this._rockets.find((r) => !r.active);
    if (!slot) return false;
    slot.active = true;
    slot.x = (Math.random() - 0.5) * 140;
    slot.y = LAND_LEVEL + 0.8;
    slot.z = (Math.random() - 0.5) * 36;
    slot.vx = (Math.random() - 0.5) * 2.8;
    slot.vy = 24 + Math.random() * 10;
    slot.vz = (Math.random() - 0.5) * 2.8;
    slot.targetY = 26 + Math.random() * 20;
    slot.colorHex = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    return true;
  }

  _explode(rocket) {
    const burstCount = 34;
    let spawned = 0;
    const secondaryHex = PALETTE[(PALETTE.indexOf(rocket.colorHex) + 2) % PALETTE.length];

    for (let i = 0; i < MAX_SPARKS && spawned < burstCount; i++) {
      const sp = this._sparks[i];
      if (sp.active) continue;

      // Golden-spiral spherical distribution with slight randomness
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const speed = 6.5 + Math.random() * 7.5;

      sp.active = true;
      sp.x = rocket.x;
      sp.y = rocket.y;
      sp.z = rocket.z;
      sp.vx = Math.sin(phi) * Math.cos(theta) * speed;
      sp.vy = Math.cos(phi) * speed + 1.5;
      sp.vz = Math.sin(phi) * Math.sin(theta) * speed;
      sp.maxLife = 1.1 + Math.random() * 0.85;
      sp.life = sp.maxLife;
      sp.colorHex = spawned % 4 === 0 ? secondaryHex : rocket.colorHex;
      spawned++;
    }

    this._flashLight.color.setHex(rocket.colorHex);
    this._flashLight.position.set(rocket.x, rocket.y, rocket.z);
    this._flashLight.intensity = 18;

    this.state.events.emit('fx:fireworkBurst', {
      x: rocket.x,
      y: rocket.y,
      z: rocket.z,
      color: rocket.colorHex,
    });
  }

  update(delta) {
    const dt = Math.min(delta, 0.05);

    // Salvo queue processing
    if (this._salvoQueue > 0) {
      this._salvoDelay -= dt;
      if (this._salvoDelay <= 0) {
        if (this.launchRocket()) {
          this._salvoQueue--;
          this._salvoDelay = 0.22 + Math.random() * 0.2;
        }
      }
    }

    // Automatic riverfront night fireworks when sky is clear/cloudy
    if (
      this.autoEnabled &&
      this.nightFactor > 0.55 &&
      this.weather !== 'storm' &&
      this.weather !== 'fog'
    ) {
      this._autoTimer -= dt;
      if (this._autoTimer <= 0) {
        this.launchRocket();
        this._autoTimer = 2.6 + Math.random() * 3.4;
      }
    }

    // Decay flash light
    if (this._flashLight.intensity > 0.05) {
      this._flashLight.intensity *= Math.exp(-5.5 * dt);
    } else {
      this._flashLight.intensity = 0;
    }

    // Update rockets
    let activeRockets = 0;
    for (let i = 0; i < MAX_ROCKETS; i++) {
      const r = this._rockets[i];
      if (!r.active) continue;

      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.vy -= 4.2 * dt;

      if (r.y >= r.targetY || r.vy <= 2.5) {
        r.active = false;
        this._explode(r);
        continue;
      }

      this._dummy.position.set(r.x, r.y, r.z);
      this._dummy.rotation.set(0, 0, 0);
      this._dummy.scale.set(1, 1, 1);
      this._dummy.updateMatrix();
      this._rocketMesh.setMatrixAt(activeRockets, this._dummy.matrix);
      this._color.setHex(r.colorHex);
      this._rocketMesh.setColorAt(activeRockets, this._color);
      activeRockets++;
    }
    this._rocketMesh.count = activeRockets;
    if (activeRockets > 0) {
      this._rocketMesh.instanceMatrix.needsUpdate = true;
      if (this._rocketMesh.instanceColor) this._rocketMesh.instanceColor.needsUpdate = true;
    }

    // Update burst sparks
    let activeSparks = 0;
    const drag = Math.exp(-1.55 * dt);
    for (let i = 0; i < MAX_SPARKS; i++) {
      const sp = this._sparks[i];
      if (!sp.active) continue;

      sp.life -= dt;
      if (sp.life <= 0) {
        sp.active = false;
        continue;
      }

      sp.vx *= drag;
      sp.vy = sp.vy * drag - 6.8 * dt;
      sp.vz *= drag;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.z += sp.vz * dt;

      const t = sp.life / sp.maxLife;
      const twinkle = 0.75 + 0.25 * Math.sin(sp.life * 28 + i);
      const scale = Math.max(0.05, t * 1.35 * twinkle);

      this._dummy.position.set(sp.x, sp.y, sp.z);
      this._dummy.rotation.set(sp.life * 3, i, 0);
      this._dummy.scale.setScalar(scale);
      this._dummy.updateMatrix();
      this._sparkMesh.setMatrixAt(activeSparks, this._dummy.matrix);
      this._color.setHex(sp.colorHex).multiplyScalar(0.55 + t * 0.9);
      this._sparkMesh.setColorAt(activeSparks, this._color);
      activeSparks++;
    }
    this._sparkMesh.count = activeSparks;
    if (activeSparks > 0) {
      this._sparkMesh.instanceMatrix.needsUpdate = true;
      if (this._sparkMesh.instanceColor) this._sparkMesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubWeather) this._unsubWeather();
    if (this._unsubLaunch) this._unsubLaunch();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
    }
    this._rocketGeo.dispose();
    this._rocketMat.dispose();
    this._sparkGeo.dispose();
    this._sparkMat.dispose();
    this.engine.scene.remove(this.group);
  }
}
