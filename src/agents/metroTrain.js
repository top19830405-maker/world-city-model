import * as THREE from 'three';
import { boxPart, cylPart, mergeOrNull } from '../buildings/buildingUtils.js';

const CAR_COUNT = 3;

/**
 * Streamlined Multi-Car Elevated Metro Train (Day 6).
 * Smoothly traverses connected ElevatedRailSystem tracks, decelerates and stops
 * at Metro Stations, and lights up passenger windows & headlights at night.
 */
export class MetroTrainSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;

    this._waypoints = [];
    this._segLengths = [];
    this._totalLength = 0;
    this._distance = 0;
    this._speed = 0;
    this._maxSpeed = 6.2;
    this._dwellTimer = 0;
    this._lastStoppedStationKey = '';
    this._disposables = [];

    this._group = new THREE.Group();
    this._group.name = 'ElevatedMetroTrain';
    this._group.visible = false;
    this.root.add(this._group);

    this._cars = [];
    this._buildTrainCars();

    this._unsubRail = this.state.events.on('rail:updated', (pts) => this.setWaypoints(pts));
    this._unsubDayNight = this.state.registerDayNightReceiver(this);
  }

  _buildTrainCars() {
    const bodyGeo = mergeOrNull([
      // Aerodynamic streamlined carriage shell
      boxPart(0.56, 0.38, 1.38, { y: 0.24, colorHex: 0xf1f5f9 }),
      boxPart(0.58, 0.1, 1.4, { y: 0.1, colorHex: 0x0284c7 }),
      boxPart(0.48, 0.08, 1.24, { y: 0.46, colorHex: 0x64748b }),
      // Bogies
      cylPart(0.06, 0.06, 0.58, 8, { y: 0.06, z: -0.42, rx: Math.PI * 0.5, colorHex: 0x1e293b }),
      cylPart(0.06, 0.06, 0.58, 8, { y: 0.06, z: 0.42, rx: Math.PI * 0.5, colorHex: 0x1e293b }),
    ]);

    const winGeo = mergeOrNull([
      // Side passenger window strips (night emissive!)
      boxPart(0.58, 0.13, 1.06, { y: 0.28 }),
      // Front & rear headlights
      boxPart(0.12, 0.07, 0.03, { x: -0.16, y: 0.16, z: 0.7 }),
      boxPart(0.12, 0.07, 0.03, { x: 0.16, y: 0.16, z: 0.7 }),
    ]);

    this._bodyMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.35,
      metalness: 0.45,
    });
    this._winMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: new THREE.Color(0x7dd3fc),
      emissiveIntensity: 0.45,
      roughness: 0.18,
    });
    this._disposables.push(bodyGeo, winGeo, this._bodyMat, this._winMat);

    for (let i = 0; i < CAR_COUNT; i++) {
      const car = new THREE.Group();
      const bMesh = new THREE.Mesh(bodyGeo, this._bodyMat);
      bMesh.castShadow = true;
      const wMesh = new THREE.Mesh(winGeo, this._winMat);
      car.add(bMesh, wMesh);
      this._group.add(car);
      this._cars.push(car);
    }
  }

  setWaypoints(waypoints) {
    this._waypoints = Array.isArray(waypoints) ? waypoints : [];
    this._segLengths = [];
    this._totalLength = 0;
    this._lastStoppedStationKey = '';
    this._dwellTimer = 0;

    if (this._waypoints.length < 2) {
      this._group.visible = false;
      return;
    }

    for (let i = 0; i < this._waypoints.length - 1; i++) {
      const a = this._waypoints[i];
      const b = this._waypoints[i + 1];
      const d = Math.hypot(b.wx - a.wx, b.wz - a.wz);
      this._segLengths.push(d);
      this._totalLength += d;
    }

    this._group.visible = this._totalLength > 1;
    this._distance = this._distance % Math.max(1, this._totalLength);
    this._positionCars();
  }

  _sampleAtDistance(dist) {
    if (this._totalLength <= 0 || this._waypoints.length < 2) return null;
    let d = ((dist % this._totalLength) + this._totalLength) % this._totalLength;

    for (let i = 0; i < this._segLengths.length; i++) {
      const len = this._segLengths[i];
      if (d <= len || i === this._segLengths.length - 1) {
        const t = len > 1e-4 ? d / len : 0;
        const a = this._waypoints[i];
        const b = this._waypoints[i + 1];
        return {
          x: a.wx + (b.wx - a.wx) * t,
          y: a.wy + (b.wy - a.wy) * t,
          z: a.wz + (b.wz - a.wz) * t,
          yaw: Math.atan2(b.wx - a.wx, b.wz - a.wz),
          nearStation: t < 0.28 && a.isStation ? a.key : t > 0.72 && b.isStation ? b.key : null,
        };
      }
      d -= len;
    }
    return null;
  }

  _positionCars() {
    const spacing = 1.52;
    for (let i = 0; i < this._cars.length; i++) {
      const sample = this._sampleAtDistance(this._distance - i * spacing);
      if (!sample) continue;
      this._cars[i].position.set(sample.x, sample.y, sample.z);
      this._cars[i].rotation.y = sample.yaw;
    }
  }

  update(delta) {
    if (!this._group.visible || this._totalLength <= 1) return;

    if (this._dwellTimer > 0) {
      this._dwellTimer -= delta;
      this._speed = 0;
      return;
    }

    const head = this._sampleAtDistance(this._distance);
    if (head && head.nearStation && head.nearStation !== this._lastStoppedStationKey) {
      this._lastStoppedStationKey = head.nearStation;
      this._dwellTimer = 1.8;
      this._speed = 0;
      return;
    }

    if (head && !head.nearStation) {
      this._lastStoppedStationKey = '';
    }

    const targetSpeed = this._maxSpeed;
    this._speed += (targetSpeed - this._speed) * Math.min(1, delta * 3.2);
    this._distance = (this._distance + this._speed * delta) % this._totalLength;
    this._positionCars();
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    if (this._winMat) {
      this._winMat.emissiveIntensity = 0.42 + nightFactor * 2.35;
    }
  }

  dispose() {
    if (this._unsubRail) this._unsubRail();
    if (this._unsubDayNight) this._unsubDayNight();
    this.root.remove(this._group);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
