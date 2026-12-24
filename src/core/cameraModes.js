import * as THREE from 'three';
import { CAMERA_MODES } from './state.js';
import { LAND_LEVEL } from '../world/terrain.js';

/**
 * Day 15: Four-Mode Camera Controller:
 *  - orbit: standard OrbitControls + WASD panning
 *  - cinematic: smooth aerial flyover orbit around the riverfront skyline
 *  - follow: chases the elevated metro train lead car (with graceful fallback)
 *  - street: WASD first-person street-level walk clamped above LAND_LEVEL
 */
export class CameraModesController {
  constructor(engine, state, agents = null) {
    this.engine = engine;
    this.state = state;
    this.agents = agents;

    this._elapsed = 0;
    this._keys = new Set();
    this._streetYaw = 0;
    this._streetPitch = -0.05;
    this._draggingLook = false;
    this._lastPointerX = 0;
    this._lastPointerY = 0;

    // Reusable scratch vectors (zero per-frame GC allocation)
    this._desiredPos = new THREE.Vector3();
    this._desiredTarget = new THREE.Vector3();
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);

    this._onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      this._keys.add(e.code);
    };
    this._onKeyUp = (e) => this._keys.delete(e.code);
    this._onPointerDown = (e) => {
      if (this.state.cameraMode !== CAMERA_MODES.STREET) return;
      this._draggingLook = true;
      this._lastPointerX = e.clientX;
      this._lastPointerY = e.clientY;
    };
    this._onPointerMove = (e) => {
      if (!this._draggingLook || this.state.cameraMode !== CAMERA_MODES.STREET) return;
      const dx = e.clientX - this._lastPointerX;
      const dy = e.clientY - this._lastPointerY;
      this._lastPointerX = e.clientX;
      this._lastPointerY = e.clientY;
      this._streetYaw -= dx * 0.0045;
      this._streetPitch = THREE.MathUtils.clamp(this._streetPitch - dy * 0.0035, -0.45, 0.55);
    };
    this._onPointerUp = () => {
      this._draggingLook = false;
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
    }

    this._unsubMode = this.state.events.on('camera:modeChanged', ({ mode }) => {
      this._applyModeState(mode);
    });

    this._applyModeState(this.state.cameraMode);
  }

  _applyModeState(mode) {
    const isOrbit = mode === CAMERA_MODES.ORBIT;
    if (this.engine.cameraController) {
      this.engine.cameraController.enabled = isOrbit;
    }
    if (this.engine.controls) {
      this.engine.controls.enabled = isOrbit;
    }

    if (mode === CAMERA_MODES.STREET) {
      const cam = this.engine.camera;
      const bound = (this.state.gridSize * this.state.tileSize) * 0.44;
      cam.position.set(
        THREE.MathUtils.clamp(cam.position.x, -bound, bound),
        LAND_LEVEL + 2.2,
        THREE.MathUtils.clamp(cam.position.z, -bound, bound)
      );
      this.engine.camera.getWorldDirection(this._forward);
      this._streetYaw = Math.atan2(this._forward.x, this._forward.z);
      this._streetPitch = -0.04;
    }
  }

  update(delta) {
    const mode = this.state.cameraMode;
    if (mode === CAMERA_MODES.ORBIT) return;

    const cam = this.engine.camera;
    const controls = this.engine.controls;
    this._elapsed += delta;
    const smooth = 1 - Math.exp(-3.5 * delta);

    if (mode === CAMERA_MODES.CINEMATIC) {
      const angle = this._elapsed * 0.1;
      const radius = 108 + Math.sin(this._elapsed * 0.2) * 18;
      const height = 56 + Math.sin(this._elapsed * 0.27) * 12;
      this._desiredPos.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
      this._desiredTarget.set(Math.sin(angle * 0.5) * 18, 4.0, Math.cos(angle * 0.5) * 12);
      cam.position.lerp(this._desiredPos, smooth);
      if (controls) {
        controls.target.lerp(this._desiredTarget, smooth);
        cam.lookAt(controls.target);
      } else {
        cam.lookAt(this._desiredTarget);
      }
      return;
    }

    if (mode === CAMERA_MODES.FOLLOW) {
      const train = this.agents?.metroTrain;
      const leadCar = train?._cars?.[0];
      if (leadCar) {
        const p = leadCar.position;
        const yaw = leadCar.rotation?.y || 0;
        this._desiredPos.set(
          p.x - Math.sin(yaw) * 11,
          Math.max(LAND_LEVEL + 5.5, p.y + 4.8),
          p.z - Math.cos(yaw) * 11
        );
        this._desiredTarget.set(
          p.x + Math.sin(yaw) * 6,
          p.y + 1.2,
          p.z + Math.cos(yaw) * 6
        );
      } else {
        const angle = this._elapsed * 0.2;
        this._desiredPos.set(Math.cos(angle) * 26, 14, Math.sin(angle) * 26);
        this._desiredTarget.set(0, 2.5, 0);
      }
      cam.position.lerp(this._desiredPos, Math.min(1, smooth * 1.4));
      if (controls) {
        controls.target.lerp(this._desiredTarget, Math.min(1, smooth * 1.6));
        cam.lookAt(controls.target);
      } else {
        cam.lookAt(this._desiredTarget);
      }
      return;
    }

    if (mode === CAMERA_MODES.STREET) {
      if (this._keys.has('KeyQ')) this._streetYaw += 1.6 * delta;
      if (this._keys.has('KeyE')) this._streetYaw -= 1.6 * delta;

      this._forward.set(Math.sin(this._streetYaw), 0, Math.cos(this._streetYaw)).normalize();
      this._right.crossVectors(this._forward, this._up).normalize();

      const sprint = this._keys.has('ShiftLeft') || this._keys.has('ShiftRight') ? 2.0 : 1.0;
      const speed = 11.0 * sprint * delta;

      if (this._keys.has('KeyW') || this._keys.has('ArrowUp')) {
        cam.position.addScaledVector(this._forward, speed);
      }
      if (this._keys.has('KeyS') || this._keys.has('ArrowDown')) {
        cam.position.addScaledVector(this._forward, -speed);
      }
      if (this._keys.has('KeyD') || this._keys.has('ArrowRight')) {
        cam.position.addScaledVector(this._right, speed);
      }
      if (this._keys.has('KeyA') || this._keys.has('ArrowLeft')) {
        cam.position.addScaledVector(this._right, -speed);
      }

      const bound = (this.state.gridSize * this.state.tileSize) * 0.46;
      cam.position.x = THREE.MathUtils.clamp(cam.position.x, -bound, bound);
      cam.position.z = THREE.MathUtils.clamp(cam.position.z, -bound, bound);
      cam.position.y = LAND_LEVEL + 2.2;

      this._desiredTarget.set(
        cam.position.x + this._forward.x * 10,
        cam.position.y + Math.sin(this._streetPitch) * 10,
        cam.position.z + this._forward.z * 10
      );
      if (controls) {
        controls.target.copy(this._desiredTarget);
      }
      cam.lookAt(this._desiredTarget);
    }
  }

  dispose() {
    if (this._unsubMode) this._unsubMode();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('pointerdown', this._onPointerDown);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
    }
  }
}
