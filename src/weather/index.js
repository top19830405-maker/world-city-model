import * as THREE from 'three';
import { WeatherEngine } from './weatherEngine.js';
import { RainSystem } from './rainSystem.js';
import { LightningSystem } from './lightning.js';
import { DayNightCycle } from './dayNightCycle.js';
import { SkyStarsSystem } from './skyStars.js';
import { FireworksSystem } from './fireworks.js';
import { SnowSystem } from './snowSystem.js';
import { LightTrailsSystem } from './lightTrails.js';
import { FestivalShowSystem } from './festivalShow.js';

/**
 * Weather & 24-Hour Day/Night Manager (Days 10–11, 16 Fireworks, 19 Snow, 24 Trails, 25 Festival).
 */
export class WeatherManager {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this.root = new THREE.Group();
    this.root.name = 'WeatherRoot';
    this.engine.scene.add(this.root);

    this.dayNight = new DayNightCycle(engine, state);
    this.skyStars = new SkyStarsSystem(this.root);
    this.weatherEngine = new WeatherEngine(engine, state);
    this.rain = new RainSystem(this.root, state);
    this.snow = new SnowSystem(this.root, state);
    this.lightning = new LightningSystem(this.root, state);
    this.fireworks = new FireworksSystem(engine, state);
    this.lightTrails = new LightTrailsSystem(engine, state);
    this.festival = new FestivalShowSystem(engine, state);

    this._unsubs = [
      this.state.events.on('ui:setWeather', (type) => this.weatherEngine.setWeather(type)),
      this.state.events.on('ui:toggleWeatherCycle', (on) => this.weatherEngine.setAutoCycle(on)),
      this.state.events.on('ui:setTimeOfDay', (hour) => this.dayNight.setTimeOfDay(hour)),
      this.state.events.on('ui:toggleDayNightCycle', (on) => this.dayNight.setAutoAdvance(on)),
    ];
  }

  update(delta, elapsed) {
    this.dayNight.update(delta);
    this.skyStars.update(delta, elapsed, {
      nightFactor: this.state.nightFactor ?? 0,
      timeOfDay: this.dayNight.timeOfDay,
    });
    this.lightning.update(delta, { rainIntensity: this.weatherEngine.rainIntensity });
    this.weatherEngine.update(delta, this.lightning.flashIntensity);
    this.rain.update(delta, elapsed, {
      rainIntensity: this.weatherEngine.rainIntensity,
      windStrength: this.weatherEngine.windStrength,
    });
    this.snow.update(delta);
    this.fireworks.update(delta);
    this.lightTrails.update(delta);
    this.festival.update(delta);
  }

  dispose() {
    for (const u of this._unsubs) {
      if (typeof u === 'function') u();
    }
    this._unsubs.length = 0;
    this.festival.dispose();
    this.lightTrails.dispose();
    this.fireworks.dispose();
    this.snow.dispose();
    this.skyStars.dispose();
    this.rain.dispose();
    this.lightning.dispose();
    this.engine.scene.remove(this.root);
  }
}
