import * as THREE from 'three';
import { WEATHER_TYPES } from '../core/state.js';

export const WEATHER_PRESETS = Object.freeze({
  [WEATHER_TYPES.HEATWAVE]: {
    label: '烈日',
    rainTarget: 0,
    wetTarget: 0,
    windTarget: 0.18,
    fogDensity: 0.0018,
    turbidity: 5.5,
    sunBoost: 1.28,
    ambientBoost: 1.05,
    skyTint: 0xffd7a8,
    fogTint: 0xf0d6b8,
  },
  [WEATHER_TYPES.CLEAR]: {
    label: '晴朗',
    rainTarget: 0,
    wetTarget: 0,
    windTarget: 0.28,
    fogDensity: 0.0026,
    turbidity: 3.8,
    sunBoost: 1.0,
    ambientBoost: 1.0,
    skyTint: 0x9bc4e8,
    fogTint: 0xb8d4ec,
  },
  [WEATHER_TYPES.OVERCAST]: {
    label: '陰天',
    rainTarget: 0.08,
    wetTarget: 0.25,
    windTarget: 0.48,
    fogDensity: 0.0052,
    turbidity: 9.5,
    sunBoost: 0.58,
    ambientBoost: 0.85,
    skyTint: 0x7c8b9c,
    fogTint: 0x8b99a8,
  },
  [WEATHER_TYPES.STORM]: {
    label: '暴雨',
    rainTarget: 1.0,
    wetTarget: 1.0,
    windTarget: 0.92,
    fogDensity: 0.0082,
    turbidity: 14.0,
    sunBoost: 0.34,
    ambientBoost: 0.62,
    skyTint: 0x2c3848,
    fogTint: 0x354252,
  },
  [WEATHER_TYPES.FOG]: {
    label: '濃霧',
    rainTarget: 0,
    wetTarget: 0.32,
    windTarget: 0.12,
    fogDensity: 0.0185,
    turbidity: 12.0,
    sunBoost: 0.62,
    ambientBoost: 0.9,
    skyTint: 0xc2ccd6,
    fogTint: 0xc8d2dc,
  },
});

const CYCLE_ORDER = [
  WEATHER_TYPES.CLEAR,
  WEATHER_TYPES.HEATWAVE,
  WEATHER_TYPES.OVERCAST,
  WEATHER_TYPES.STORM,
  WEATHER_TYPES.FOG,
];

/**
 * Dynamic 5-Weather Engine (Day 10).
 * Smoothly blends rain, surface wetness, wind, fog density, and atmospheric
 * sky/sun mood across Heatwave, Clear, Overcast, Storm, and Fog.
 */
export class WeatherEngine {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this.targetWeather = this.state.weather || WEATHER_TYPES.CLEAR;
    this.autoCycle = false;
    this._cycleTimer = 0;
    this._cycleIdx = 0;

    this.rainIntensity = this.state.rainIntensity ?? 0;
    this.wetness = this.state.wetness ?? 0;
    this.windStrength = this.state.windStrength ?? 0.28;
    this.fogDensity = 0.0026;
    this._sunBoost = 1.0;

    this._tmpColor = new THREE.Color();
    this._nightColor = new THREE.Color(0x0b1224);
  }

  setWeather(type) {
    if (!WEATHER_PRESETS[type]) return;
    this.targetWeather = type;
    this.state.weather = type;
  }

  setAutoCycle(enabled) {
    this.autoCycle = Boolean(enabled);
    this._cycleTimer = 0;
  }

  update(delta, lightningFlash = 0) {
    if (this.autoCycle) {
      this._cycleTimer += delta;
      if (this._cycleTimer >= 16) {
        this._cycleTimer = 0;
        this._cycleIdx = (this._cycleIdx + 1) % CYCLE_ORDER.length;
        this.setWeather(CYCLE_ORDER[this._cycleIdx]);
      }
    }

    const preset = WEATHER_PRESETS[this.targetWeather] || WEATHER_PRESETS[WEATHER_TYPES.CLEAR];
    const blend = 1 - Math.exp(-delta * 1.45);
    const wetBlend = 1 - Math.exp(-delta * (preset.wetTarget > this.wetness ? 0.95 : 0.45));

    const prevWet = this.wetness;
    const prevRain = this.rainIntensity;

    this.rainIntensity += (preset.rainTarget - this.rainIntensity) * blend;
    this.wetness += (preset.wetTarget - this.wetness) * wetBlend;
    this.windStrength += (preset.windTarget - this.windStrength) * blend;
    this.fogDensity += (preset.fogDensity - this.fogDensity) * blend;
    this._sunBoost += (preset.sunBoost - this._sunBoost) * blend;

    const night = this.state.nightFactor ?? 0;
    if (this.engine && this.engine.scene) {
      if (this.engine.scene.fog) {
        this.engine.scene.fog.density = this.fogDensity;
        this._tmpColor.setHex(preset.fogTint).lerp(this._nightColor, night * 0.85);
        if (lightningFlash > 0.05) {
          this._tmpColor.offsetHSL(0, 0, lightningFlash * 0.25);
        }
        this.engine.scene.fog.color.copy(this._tmpColor);
      }
      if (this.engine.scene.background) {
        this._tmpColor.setHex(preset.skyTint).lerp(this._nightColor, night * 0.9);
        if (lightningFlash > 0.05) {
          this._tmpColor.offsetHSL(0, 0, lightningFlash * 0.35);
        }
        this.engine.scene.background.copy(this._tmpColor);
      }
      if (this.engine.sunLight) {
        const baseSun = THREE.MathUtils.lerp(2.05, 0.38, night);
        this.engine.sunLight.intensity = baseSun * this._sunBoost;
      }
      if (this.engine.sky && this.engine.sky.material && this.engine.sky.material.uniforms) {
        this.engine.sky.material.uniforms.turbidity.value +=
          (preset.turbidity - this.engine.sky.material.uniforms.turbidity.value) * blend;
      }
    }

    if (
      Math.abs(this.wetness - prevWet) > 0.002 ||
      Math.abs(this.rainIntensity - prevRain) > 0.002
    ) {
      this.state.notifyWeather({
        weather: this.targetWeather,
        wetness: this.wetness,
        rainIntensity: this.rainIntensity,
        windStrength: this.windStrength,
      });
    }
  }
}
