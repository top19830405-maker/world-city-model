import * as THREE from 'three';
import { getRiverCenterGz, WATER_LEVEL } from '../world/terrain.js';
import { boxPart, cylPart, mergeOrNull } from '../buildings/buildingUtils.js';

const BIRD_COUNT = 18;
const WAKE_COUNT = 40;

/**
 * Urban Ecology & River Ferry System (Day 9).
 * - Circling flocks of wing-flapping birds above the riverfront & parks
 * - Animated river ferry cruising along the curved river channel with wake & night cabin lights
 */
export class WildlifeAndFerrySystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;

    this._disposables = [];
    this._unsubs = [];

    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);
    this._tmpEuler = new THREE.Euler();

    this._ferryProgress = 0.25;
    this._ferryDir = 1;
    this._wakeAccum = 0;
    this._wakeCursor = 0;
    this._wakes = Array.from({ length: WAKE_COUNT }, () => ({
      active: false,
      age: 0,
      life: 1.8,
      x: 0,
      z: 0,
    }));

    this._initBirds();
    this._initFerry();

    this._unsubs.push(this.state.registerDayNightReceiver(this));
  }

  _initBirds() {
    const birdGeo = mergeOrNull([
      boxPart(0.06, 0.04, 0.18, { colorHex: 0xf8fafc }),
      boxPart(0.28, 0.02, 0.08, { x: -0.14, y: 0.02, rz: 0.25, colorHex: 0xe2e8f0 }),
      boxPart(0.28, 0.02, 0.08, { x: 0.14, y: 0.02, rz: -0.25, colorHex: 0xe2e8f0 }),
    ]);
    this._birdMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.65,
    });
    this._disposables.push(birdGeo, this._birdMat);

    this._birdInst = new THREE.InstancedMesh(birdGeo, this._birdMat, BIRD_COUNT);
    this._birdInst.name = 'Inst_CirclingBirds';
    this._birdInst.count = BIRD_COUNT;
    this._birdInst.frustumCulled = false;
    this.root.add(this._birdInst);

    this._flocks = [
      { cx: -12, cz: 0, alt: 9.5, rad: 8.5, speed: 0.55 },
      { cx: 10, cz: -4, alt: 11.2, rad: 10.0, speed: 0.48 },
      { cx: 0, cz: 10, alt: 8.4, rad: 7.0, speed: 0.62 },
    ];
  }

  _initFerry() {
    const ferryBodyGeo = mergeOrNull([
      boxPart(0.92, 0.26, 2.25, { y: 0.12, colorHex: 0xf8fafc }),
      boxPart(0.94, 0.09, 2.28, { y: 0.06, colorHex: 0x0284c7 }),
      boxPart(0.74, 0.28, 1.35, { y: 0.36, z: -0.1, colorHex: 0xe2e8f0 }),
      boxPart(0.42, 0.18, 0.48, { y: 0.56, z: 0.2, colorHex: 0xf8fafc }),
      cylPart(0.06, 0.08, 0.26, 8, { y: 0.58, z: -0.45, colorHex: 0xe11d48 }),
    ]);

    const cabinGlowGeo = mergeOrNull([
      boxPart(0.76, 0.12, 1.15, { y: 0.38, z: -0.1 }),
      boxPart(0.1, 0.08, 0.06, { x: -0.35, y: 0.28, z: 1.1 }),
      boxPart(0.1, 0.08, 0.06, { x: 0.35, y: 0.28, z: 1.1 }),
    ]);

    this._ferryMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.25,
    });
    this._ferryGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: new THREE.Color(0xfbbf24),
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });

    const wakeGeo = new THREE.RingGeometry(0.15, 0.32, 10);
    wakeGeo.rotateX(-Math.PI * 0.5);
    this._wakeMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });

    this._disposables.push(
      ferryBodyGeo,
      cabinGlowGeo,
      wakeGeo,
      this._ferryMat,
      this._ferryGlowMat,
      this._wakeMat
    );

    this._ferryGroup = new THREE.Group();
    this._ferryGroup.name = 'RiverFerry';
    const hullMesh = new THREE.Mesh(ferryBodyGeo, this._ferryMat);
    hullMesh.castShadow = true;
    const glowMesh = new THREE.Mesh(cabinGlowGeo, this._ferryGlowMat);
    this._ferryGroup.add(hullMesh, glowMesh);
    this.root.add(this._ferryGroup);

    this._wakeInst = new THREE.InstancedMesh(wakeGeo, this._wakeMat, WAKE_COUNT);
    this._wakeInst.name = 'Inst_FerryWake';
    this._wakeInst.count = 0;
    this._wakeInst.frustumCulled = false;
    this.root.add(this._wakeInst);
  }

  update(delta, elapsed) {
    // 1. Update circling flapping birds
    for (let i = 0; i < BIRD_COUNT; i++) {
      const flock = this._flocks[i % this._flocks.length];
      const ang = elapsed * flock.speed + (i / BIRD_COUNT) * Math.PI * 2;
      const r = flock.rad + Math.sin(elapsed * 0.7 + i) * 1.4;
      const wx = flock.cx + Math.cos(ang) * r;
      const wz = flock.cz + Math.sin(ang) * r;
      const wy = flock.alt + Math.sin(elapsed * 3.5 + i * 0.8) * 0.45;
      const flapScaleY = 0.4 + Math.abs(Math.sin(elapsed * 11.0 + i * 1.3)) * 1.2;

      this._tmpPos.set(wx, wy, wz);
      this._tmpEuler.set(0, -ang, Math.sin(elapsed * 2 + i) * 0.12);
      this._tmpQuat.setFromEuler(this._tmpEuler);
      this._tmpScale.set(1, flapScaleY, 1);
      this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this._birdInst.setMatrixAt(i, this._tmpMatrix);
    }
    this._birdInst.instanceMatrix.needsUpdate = true;

    // 2. Update river ferry along curved river centerline (avoids bridge piers subtly)
    const N = this.state.gridSize;
    const T = this.state.tileSize;
    const span = N * T;

    this._ferryProgress += this._ferryDir * delta * 0.032;
    if (this._ferryProgress > 0.92) {
      this._ferryProgress = 0.92;
      this._ferryDir = -1;
    } else if (this._ferryProgress < 0.08) {
      this._ferryProgress = 0.08;
      this._ferryDir = 1;
    }

    const gx = this._ferryProgress * N;
    const gxNext = (this._ferryProgress + this._ferryDir * 0.01) * N;
    const wx = -span * 0.5 + this._ferryProgress * span;
    const wz = (getRiverCenterGz(gx, N) - N * 0.5) * T;
    const wxNext = -span * 0.5 + (this._ferryProgress + this._ferryDir * 0.01) * span;
    const wzNext = (getRiverCenterGz(gxNext, N) - N * 0.5) * T;

    const yaw = Math.atan2(wxNext - wx, wzNext - wz);
    const bob = Math.sin(elapsed * 2.4) * 0.025;

    this._ferryGroup.position.set(wx, WATER_LEVEL + 0.02 + bob, wz);
    this._ferryGroup.rotation.set(Math.sin(elapsed * 1.9) * 0.02, yaw, Math.cos(elapsed * 2.1) * 0.02);

    // 3. Ferry foam wake particles
    this._wakeAccum += delta * 12;
    if (this._wakeAccum >= 1) {
      this._wakeAccum -= 1;
      const w = this._wakes[this._wakeCursor];
      this._wakeCursor = (this._wakeCursor + 1) % WAKE_COUNT;
      w.active = true;
      w.age = 0;
      w.x = wx - Math.sin(yaw) * 1.1;
      w.z = wz - Math.cos(yaw) * 1.1;
    }

    let wakeCount = 0;
    for (let i = 0; i < WAKE_COUNT; i++) {
      const w = this._wakes[i];
      if (!w.active) continue;
      w.age += delta;
      if (w.age >= w.life) {
        w.active = false;
        continue;
      }
      const s = 1.0 + (w.age / w.life) * 2.4;
      this._tmpPos.set(w.x, WATER_LEVEL + 0.03, w.z);
      this._tmpQuat.set(0, 0, 0, 1);
      this._tmpScale.set(s, 1, s);
      this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this._wakeInst.setMatrixAt(wakeCount++, this._tmpMatrix);
    }
    this._wakeInst.count = wakeCount;
    this._wakeInst.instanceMatrix.needsUpdate = true;
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    this._ferryGlowMat.emissiveIntensity = 0.35 + nightFactor * 2.35;
  }

  dispose() {
    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;
    this.root.remove(this._birdInst, this._ferryGroup, this._wakeInst);
    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') item.dispose();
    }
    this._disposables.length = 0;
  }
}
