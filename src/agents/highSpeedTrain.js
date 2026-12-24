import * as THREE from 'three';
import { RAIL_DECK_Y } from '../world/elevatedRail.js';
import { gridToWorld } from '../world/terrain.js';

/**
 * Intercity High-Speed Rail (HSR) Bullet Train System.
 * Runs 2 sleek 6-car aerodynamic express trains in opposite directions along the
 * East-West Intercity High-Speed Rail Trunk connecting West City <-> Green Valley <-> East Tech City,
 * complete with overhead catenary gantry arches, illuminated passenger windows, and headlights/taillights.
 */
export class HighSpeedTrainSystem {
  constructor(parentGroup, state) {
    this.parentGroup = parentGroup;
    this.state = state;
    this.group = new THREE.Group();
    this.group.name = 'HighSpeedTrainSystem';

    this.nightFactor = 0;
    this._disposables = [];
    this._trains = [];
    this._track = null; // { gz, minGx, maxGx, minX, maxX, z }

    this._buildTrainMeshes();
    this.parentGroup.add(this.group);

    this._unsubDayNight = this.state.registerDayNightReceiver(this);
    this._unsubGrid = this.state.events.on('grid:tileChanged', () => this.rebuildTrack());
    this.rebuildTrack();
  }

  _buildTrainMeshes() {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.35 });
    const blueStripeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 });
    const orangeStripeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.6 });
    this._winMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 0.25,
      roughness: 0.15,
      metalness: 0.5,
    });
    const headLightMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
    const tailLightMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    this._disposables.push(whiteMat, blueStripeMat, orangeStripeMat, darkMat, this._winMat, headLightMat, tailLightMat);

    const carBodyGeo = new THREE.BoxGeometry(2.15, 0.72, 0.72);
    const noseGeo = new THREE.ConeGeometry(0.42, 1.05, 8);
    const stripeGeo = new THREE.BoxGeometry(2.18, 0.11, 0.75);
    const winStripGeo = new THREE.BoxGeometry(1.75, 0.22, 0.75);
    const roofGeo = new THREE.BoxGeometry(1.85, 0.08, 0.54);
    const pantoGeo = new THREE.BoxGeometry(0.42, 0.26, 0.32);
    const lampGeo = new THREE.BoxGeometry(0.08, 0.1, 0.42);
    this._disposables.push(carBodyGeo, noseGeo, stripeGeo, winStripGeo, roofGeo, pantoGeo, lampGeo);

    const configs = [
      { dir: 1, laneZ: -0.34, progress: 0.18, stripeMat: orangeStripeMat, speed: 26 },
      { dir: -1, laneZ: 0.34, progress: 0.78, stripeMat: blueStripeMat, speed: 24 },
    ];

    for (const cfg of configs) {
      const trainGroup = new THREE.Group();
      const carCount = 6;
      const carSpacing = 2.34;

      for (let i = 0; i < carCount; i++) {
        const car = new THREE.Group();
        const xOff = (i - (carCount - 1) * 0.5) * carSpacing;
        car.position.set(xOff, 0.44, 0);

        const body = new THREE.Mesh(carBodyGeo, whiteMat);
        const stripe = new THREE.Mesh(stripeGeo, cfg.stripeMat);
        stripe.position.y = -0.14;
        const wins = new THREE.Mesh(winStripGeo, this._winMat);
        wins.position.y = 0.08;
        const roof = new THREE.Mesh(roofGeo, darkMat);
        roof.position.y = 0.38;
        car.add(body, stripe, wins, roof);

        if (i === 1 || i === 4) {
          const panto = new THREE.Mesh(pantoGeo, darkMat);
          panto.position.y = 0.54;
          car.add(panto);
        }

        // Aerodynamic sloped nose cones on both ends
        if (i === carCount - 1) {
          const nose = new THREE.Mesh(noseGeo, whiteMat);
          nose.rotation.z = -Math.PI * 0.5;
          nose.position.set(1.52, -0.06, 0);
          const hl = new THREE.Mesh(lampGeo, cfg.dir > 0 ? headLightMat : tailLightMat);
          hl.position.set(1.65, -0.16, 0);
          car.add(nose, hl);
        }
        if (i === 0) {
          const nose = new THREE.Mesh(noseGeo, whiteMat);
          nose.rotation.z = Math.PI * 0.5;
          nose.position.set(-1.52, -0.06, 0);
          const tl = new THREE.Mesh(lampGeo, cfg.dir > 0 ? tailLightMat : headLightMat);
          tl.position.set(-1.65, -0.16, 0);
          car.add(nose, tl);
        }

        trainGroup.add(car);
      }

      this.group.add(trainGroup);
      this._trains.push({
        group: trainGroup,
        dir: cfg.dir,
        laneZ: cfg.laneZ,
        progress: cfg.progress,
        speed: cfg.speed,
      });
    }
  }

  rebuildTrack() {
    const N = this.state.gridSize;
    const T = this.state.tileSize;

    // Find the longest continuous East-West elevated rail trunk row (Intercity HSR corridor)
    let bestRow = -1;
    let bestSpan = 0;
    let bestMinGx = 0;
    let bestMaxGx = 0;

    for (let gz = 0; gz < N; gz++) {
      let runStart = -1;
      for (let gx = 0; gx <= N; gx++) {
        const type = gx < N ? this.state.getTile(gx, gz)?.content?.type : null;
        const isRail = type === 'metro_rail' || type === 'metro_station';
        if (isRail) {
          if (runStart === -1) runStart = gx;
        } else if (runStart !== -1) {
          const span = gx - 1 - runStart;
          if (span > bestSpan) {
            bestSpan = span;
            bestRow = gz;
            bestMinGx = runStart;
            bestMaxGx = gx - 1;
          }
          runStart = -1;
        }
      }
    }

    if (bestRow === -1 || bestSpan < 16) {
      this._track = null;
      for (const tr of this._trains) tr.group.visible = false;
      return;
    }

    const startWp = gridToWorld(bestMinGx + 3, bestRow, N, T);
    const endWp = gridToWorld(bestMaxGx - 3, bestRow, N, T);
    this._track = {
      gz: bestRow,
      minX: startWp.x,
      maxX: endWp.x,
      length: Math.max(10, endWp.x - startWp.x),
      z: startWp.z,
    };

    for (const tr of this._trains) tr.group.visible = true;
  }

  onDayNightUpdate({ nightFactor }) {
    this.nightFactor = nightFactor ?? 0;
    if (this._winMat) {
      this._winMat.emissiveIntensity = 0.25 + this.nightFactor * 2.1;
    }
  }

  update(delta) {
    if (!this._track) return;
    const dt = Math.min(delta, 0.05);

    for (const tr of this._trains) {
      // Smoothly decelerate near West & East terminal stations, race at full speed across the valley!
      const edgeSlow = Math.min(1, Math.min(tr.progress, 1 - tr.progress) * 9 + 0.22);
      const step = (tr.speed * edgeSlow * dt) / this._track.length;
      tr.progress += step * tr.dir;

      if (tr.progress >= 1) {
        tr.progress = 1;
        tr.dir = -1;
      } else if (tr.progress <= 0) {
        tr.progress = 0;
        tr.dir = 1;
      }

      const x = THREE.MathUtils.lerp(this._track.minX, this._track.maxX, tr.progress);
      tr.group.position.set(x, RAIL_DECK_Y + 0.08, this._track.z + tr.laneZ);
    }
  }

  dispose() {
    if (this._unsubDayNight) this._unsubDayNight();
    if (this._unsubGrid) this._unsubGrid();
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') d.dispose();
    }
    this.parentGroup.remove(this.group);
  }
}
