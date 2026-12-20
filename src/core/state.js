import { EventBus } from './eventBus.js';

export const GRID_SIZE = 48;
export const TILE_SIZE = 2;

export const WEATHER_TYPES = Object.freeze({
  HEATWAVE: 'heatwave',
  CLEAR: 'clear',
  OVERCAST: 'overcast',
  STORM: 'storm',
  FOG: 'fog',
});

export const CAMERA_MODES = Object.freeze({
  ORBIT: 'orbit',
  CINEMATIC: 'cinematic',
  FOLLOW: 'follow',
  STREET: 'street',
});

/**
 * Central state store & visual-sync registries (Day/Night & Weather).
 * Every building, road, or street prop created in subsequent days registers
 * here so lighting, emissive windows, wet reflections, and umbrellas stay synced.
 */
export class GameState {
  constructor() {
    this.events = new EventBus();
    this.gridSize = GRID_SIZE;
    this.tileSize = TILE_SIZE;

    // 2D city grid (row-major 48x48) — populated from Day 1 onwards
    this.grid = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => null)
    );

    // Environment state
    this.timeOfDay = 10.5; // 0..24 hours
    this.timeScale = 0; // hours per real second (0 = paused at Day 0)
    this.weather = WEATHER_TYPES.CLEAR;
    this.wetness = 0; // 0..1 surface wetness factor

    // Interaction state
    this.activeTool = 'inspect';
    this.buildRotation = 0; // 0, 1, 2, 3 (x 90 deg)
    this.cameraMode = CAMERA_MODES.ORBIT;
    this.heatmapMode = 'none'; // 'none' | 'landValue' | 'power'

    // Economy snapshot (expanded in Day 12)
    this.economy = {
      funds: 50000,
      population: 0,
      powerProduced: 0,
      powerUsed: 0,
      trafficScore: 100,
      happiness: 80,
    };

    // Visual synchronization registries mandated by QUALITY_STANDARDS.md
    this._dayNightReceivers = new Set();
    this._weatherReceivers = new Set();
  }

  /**
   * Register a receiver that responds to 24h day/night updates.
   * Receiver signature: { onDayNightUpdate(info) } where info = { timeOfDay, nightFactor, sunElevation }
   */
  registerDayNightReceiver(receiver) {
    this._dayNightReceivers.add(receiver);
    return () => this._dayNightReceivers.delete(receiver);
  }

  /**
   * Register a receiver that responds to weather transitions.
   * Receiver signature: { onWeatherUpdate(info) } where info = { weather, wetness, rainIntensity, windStrength }
   */
  registerWeatherReceiver(receiver) {
    this._weatherReceivers.add(receiver);
    return () => this._weatherReceivers.delete(receiver);
  }

  notifyDayNight(info) {
    for (const receiver of this._dayNightReceivers) {
      if (typeof receiver.onDayNightUpdate === 'function') {
        receiver.onDayNightUpdate(info);
      }
    }
    this.events.emit('environment:dayNight', info);
  }

  notifyWeather(info) {
    this.weather = info.weather ?? this.weather;
    this.wetness = info.wetness ?? this.wetness;
    for (const receiver of this._weatherReceivers) {
      if (typeof receiver.onWeatherUpdate === 'function') {
        receiver.onWeatherUpdate(info);
      }
    }
    this.events.emit('environment:weather', info);
  }

  serialize() {
    return {
      version: 1,
      gridSize: this.gridSize,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      economy: { ...this.economy },
      tiles: [],
    };
  }
}
