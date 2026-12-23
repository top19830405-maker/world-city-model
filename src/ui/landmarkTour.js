import * as THREE from 'three';
import { CAMERA_MODES } from '../core/state.js';
import { LAND_LEVEL, getRiverCenterGz, gridToWorld } from '../world/terrain.js';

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
    const riverGz = Math.round(getRiverCenterGz(23));

    const presets = {
      overview: { pos: { x: 34, y: 30, z: 36 }, look: { x: 0, y: 2, z: 0 } },
      bamboo: this._gridPreset(21, 17, 16, 18, 16, gs, ts),
      ferris: this._gridPreset(20, 32, 16, 15, 16, gs, ts),
      stadium: this._gridPreset(14, 32, 18, 16, 18, gs, ts),
      lighthouse: this._gridPreset(41, 18, 14, 12, 14, gs, ts),
      watershow: this._gridPreset(23, riverGz, 15, 11, 15, gs, ts),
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
