import * as THREE from 'three';

/**
 * Weather & 24-Hour Day/Night Manager (Days 10–11).
 * Drives Sky uniforms, sun/moon lighting, fog, bloom intensity, GPU rain,
 * lightning flashes, wet road roughness, and broadcasts updates to all registered receivers.
 */
export class WeatherManager {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this.root = new THREE.Group();
    this.root.name = 'WeatherRoot';
    this.engine.scene.add(this.root);
  }

  update(_delta, _elapsed) {
    // 24h cycle and dynamic weather particle/lightning updates live here
  }

  dispose() {
    this.engine.scene.remove(this.root);
  }
}
