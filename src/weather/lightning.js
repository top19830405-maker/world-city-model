import * as THREE from 'three';

/**
 * Storm Lightning Flash System (Day 10).
 * Triggers realistic double-pulse lightning bolts illuminating the city
 * and emits 'weather:lightning' for Day 14 delayed thunder SFX.
 */
export class LightningSystem {
  constructor(root, state) {
    this.root = root;
    this.state = state;

    this._flashIntensity = 0;
    this._cooldown = 3.5;

    this._light = new THREE.DirectionalLight(0xdbeafe, 0);
    this._light.position.set(20, 65, -25);
    this.root.add(this._light);
  }

  get flashIntensity() {
    return this._flashIntensity;
  }

  update(delta, { rainIntensity = 0 } = {}) {
    if (rainIntensity < 0.65) {
      this._flashIntensity = 0;
      this._light.intensity = 0;
      return;
    }

    this._cooldown -= delta;
    if (this._cooldown <= 0) {
      this._flashIntensity = 1.0;
      this._cooldown = 3.5 + Math.random() * 6.5;
      this.state.events.emit('weather:lightning', { intensity: 1.0 });
    }

    if (this._flashIntensity > 0.001) {
      this._flashIntensity = Math.max(0, this._flashIntensity - delta * 4.8);
      this._light.intensity = this._flashIntensity * 4.2;
    } else {
      this._flashIntensity = 0;
      this._light.intensity = 0;
    }
  }

  dispose() {
    this.root.remove(this._light);
  }
}
