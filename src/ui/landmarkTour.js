import * as THREE from 'three';
import { CAMERA_MODES } from '../core/state.js';
import { LAND_LEVEL, getRiverCenterGz, getRiverHalfWidth, gridToWorld } from '../world/terrain.js';

/**
 * Day 18: Landmark Guided Tour & Smooth Camera Fly-To Controller.
 * Provides instant cinematic flights to city landmarks, harbor lighthouse,
 * water fountain show, or overview. Cancels smoothly on user Orbit interaction.
 */
export class LandmarkTourController {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this._flying = false;
    this._targetPos = new THREE.Vector3();
    this._targetLook = new THREE.Vector3();

    this._unsubFly = this.state.events.on('camera:flyTo', ({ position, target }) => {
      if (this.state.cameraMode !== CAMERA_MODES.ORBIT) {
        this.state.setCameraMode(CAMERA_MODES.ORBIT);
      }
      this._targetPos.set(position.x, Math.max(LAND_LEVEL + 4, position.y), position.z);
      this._targetLook.set(target.x, target.y ?? 1.5, target.z);
      this._flying = true;
    });

    this._unsubTour = this.state.events.on('ui:tourLandmark', (presetId) => {
      this.flyToPreset(presetId);
    });

    this._onUserInteract = () => {
      this._flying = false;
    };
    if (this.engine?.controls && typeof this.engine.controls.addEventListener === 'function') {
      this.engine.controls.addEventListener('start', this._onUserInteract);
    }
  }

  flyToPreset(presetId) {
    const gs = this.state.gridSize;
    const ts = this.state.tileSize;
    const mid = Math.floor(gs * 0.5);
    const westMid = Math.round(gs * 0.25);
    const eastMid = Math.round(gs * 0.76);
    const riverGz = Math.round(getRiverCenterGz(mid, gs));
    const lhGx = Math.round(gs * 0.84);
    const lhGz = Math.max(4, Math.floor(getRiverCenterGz(lhGx, gs) - getRiverHalfWidth(lhGx, gs) - 1.5));

    const presets = {
      overview: { pos: { x: 118, y: 90, z: 146 }, look: { x: 0, y: 2, z: 0 } },
      westcity: this._gridPreset(westMid, riverGz - 14, 34, 32, 38, gs, ts),
      valleyhsr: this._gridPreset(mid, riverGz - 16, 28, 22, 34, gs, ts),
      eastcity: this._gridPreset(eastMid, riverGz - 14, 34, 32, 38, gs, ts),
      bamboo: this._gridPreset(westMid - 4, riverGz - 14, 18, 22, 18, gs, ts),
      ferris: this._gridPreset(westMid - 4, riverGz + 14, 18, 18, 18, gs, ts),
      lighthouse: this._gridPreset(lhGx, lhGz, 16, 14, 16, gs, ts),
      watershow: this._gridPreset(mid, riverGz, 18, 14, 18, gs, ts),
    };

    const p = presets[presetId] || presets.overview;
    this.state.events.emit('camera:flyTo', { position: p.pos, target: p.look });
  }

  _gridPreset(gx, gz, dx, dy, dz, gs, ts) {
    const wp = gridToWorld(gx, gz, gs, ts);
    return {
      pos: { x: wp.x + dx, y: LAND_LEVEL + dy, z: wp.z + dz },
      look: { x: wp.x, y: LAND_LEVEL + 2.5, z: wp.z },
    };
  }

  update(delta) {
    if (!this._flying) return;
    const cam = this.engine.camera;
    const controls = this.engine.controls;
    const blend = 1 - Math.exp(-4.5 * delta);

    cam.position.lerp(this._targetPos, blend);
    if (controls) {
      controls.target.lerp(this._targetLook, blend);
    }

    if (cam.position.distanceToSquared(this._targetPos) < 0.08) {
      this._flying = false;
    }
  }

  dispose() {
    if (this._unsubFly) this._unsubFly();
    if (this._unsubTour) this._unsubTour();
    if (this.engine?.controls && typeof this.engine.controls.removeEventListener === 'function') {
      this.engine.controls.removeEventListener('start', this._onUserInteract);
    }
  }
}
