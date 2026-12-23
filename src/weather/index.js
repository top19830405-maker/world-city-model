import * as THREE from 'three';
import { WeatherEngine } from './weatherEngine.js';
import { RainSystem } from './rainSystem.js';
import { LightningSystem } from './lightning.js';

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

    this.weatherEngine = new WeatherEngine(engine, state);
    this.rain = new RainSystem(this.root, state);
    this.lightning = new LightningSystem(this.root, state);

    this._unsubs = [
      this.state.events.on('ui:setWeather', (type) => this.weatherEngine.setWeather(type)),
      this.state.events.on('ui:toggleWeatherCycle', (on) => this.weatherEngine.setAutoCycle(on)),
    ];
  }

  update(delta, elapsed) {
    this.lightning.update(delta, { rainIntensity: this.weatherEngine.rainIntensity });
    this.weatherEngine.update(delta, this.lightning.flashIntensity);
    this.rain.update(delta, elapsed, {
      rainIntensity: this.weatherEngine.rainIntensity,
      windStrength: this.weatherEngine.windStrength,
    });
  }

  dispose() {
    for (const u of this._unsubs) {
      if (typeof u === 'function') u();
    }
    this._unsubs.length = 0;
    this.rain.dispose();
    this.lightning.dispose();
    this.engine.scene.remove(this.root);
  }
}
