import * as THREE from 'three';

/**
 * Damped Orbit + WASD / Arrow keyboard panning controller.
 * Keeps camera smoothly clamped within the 48x48 city bounds and scales
 * pan speed proportionally to camera altitude for natural precision.
 */
export class CameraController {
  constructor(camera, controls, state) {
    this.camera = camera;
    this.controls = controls;
    this.state = state;

    this.enabled = true;
    this.basePanSpeed = 28;
    this.damping = 10;
    this.maxPanRadius = (state.gridSize * state.tileSize) * 0.56;

    this._keys = new Set();
    this._velocity = new THREE.Vector3();

    // Reusable scratch vectors (zero per-frame GC allocation)
    this._forward = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._moveDir = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._handleBlur.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  _handleKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
      return;
    }
    this._keys.add(e.code);
  }

  _handleKeyUp(e) {
    this._keys.delete(e.code);
  }

  _handleBlur() {
    this._keys.clear();
  }

  update(delta) {
    if (!this.enabled) return;

    // Derive horizontal forward/right basis from camera look direction
    this.camera.getWorldDirection(this._forward);
    this._forward.y = 0;
    if (this._forward.lengthSq() > 1e-6) {
      this._forward.normalize();
    } else {
      this._forward.set(0, 0, -1);
    }
    this._right.crossVectors(this._forward, this._up).normalize();

    this._moveDir.set(0, 0, 0);
    if (this._keys.has('KeyW') || this._keys.has('ArrowUp')) this._moveDir.add(this._forward);
    if (this._keys.has('KeyS') || this._keys.has('ArrowDown')) this._moveDir.sub(this._forward);
    if (this._keys.has('KeyD') || this._keys.has('ArrowRight')) this._moveDir.add(this._right);
    if (this._keys.has('KeyA') || this._keys.has('ArrowLeft')) this._moveDir.sub(this._right);

    const speedMultiplier = this._keys.has('ShiftLeft') || this._keys.has('ShiftRight') ? 1.85 : 1.0;
    const altitudeFactor = THREE.MathUtils.clamp(this.camera.position.y / 32, 0.45, 2.2);
    const targetSpeed = this.basePanSpeed * speedMultiplier * altitudeFactor;

    if (this._moveDir.lengthSq() > 0) {
      this._moveDir.normalize().multiplyScalar(targetSpeed);
    }

    // Exponentially damped velocity blend for buttery inertia
    const blend = 1 - Math.exp(-this.damping * delta);
    this._velocity.lerp(this._moveDir, blend);

    if (this._velocity.lengthSq() > 1e-5) {
      const dx = this._velocity.x * delta;
      const dz = this._velocity.z * delta;

      const nextTargetX = THREE.MathUtils.clamp(
        this.controls.target.x + dx,
        -this.maxPanRadius,
        this.maxPanRadius
      );
      const nextTargetZ = THREE.MathUtils.clamp(
        this.controls.target.z + dz,
        -this.maxPanRadius,
        this.maxPanRadius
      );

      const appliedDx = nextTargetX - this.controls.target.x;
      const appliedDz = nextTargetZ - this.controls.target.z;

      this.controls.target.x = nextTargetX;
      this.controls.target.z = nextTargetZ;
      this.camera.position.x += appliedDx;
      this.camera.position.z += appliedDz;
    }

    // Optional Q / E smooth yaw orbit around target
    const yawSpeed = 1.15;
    let yawDelta = 0;
    if (this._keys.has('KeyQ')) yawDelta += yawSpeed * delta;
    if (this._keys.has('KeyE')) yawDelta -= yawSpeed * delta;

    if (yawDelta !== 0) {
      const offsetX = this.camera.position.x - this.controls.target.x;
      const offsetZ = this.camera.position.z - this.controls.target.z;
      const cos = Math.cos(yawDelta);
      const sin = Math.sin(yawDelta);
      this.camera.position.x = this.controls.target.x + offsetX * cos - offsetZ * sin;
      this.camera.position.z = this.controls.target.z + offsetX * sin + offsetZ * cos;
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    this._keys.clear();
  }
}
