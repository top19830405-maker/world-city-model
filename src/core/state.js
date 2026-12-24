import { EventBus } from './eventBus.js';
import { HistoryStack } from './history.js';

export const GRID_SIZE = 200;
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

export const TOOL_TYPES = Object.freeze({
  INSPECT: 'inspect',
  BUILD: 'build',
  DEMOLISH: 'demolish',
});

/**
 * Central state store, Undo/Redo history manager, & visual-sync registries (Day/Night & Weather).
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

    // Undo / Redo command stack (Day 2)
    this.history = new HistoryStack(this, { maxSteps: 100 });

    // Environment state
    this.timeOfDay = 10.5; // 0..24 hours
    this.timeScale = 0; // hours per real second (0 = paused until Day 11 auto-cycle)
    this.nightFactor = 0; // 0 = bright day, 1 = deep night
    this.sunElevation = 34;
    this.weather = WEATHER_TYPES.CLEAR;
    this.wetness = 0; // 0..1 surface wetness factor
    this.rainIntensity = 0;
    this.windStrength = 0.25;

    // Interaction state
    this.activeTool = TOOL_TYPES.INSPECT;
    this.activePaletteItem = 'road';
    this.buildRotation = 0; // 0, 1, 2, 3 (x 90 deg)
    this.buildVariant = -1; // -1 = auto-variety (0/1/2), 0..2 = specific variant
    this.hoveredTile = null; // { gx, gz } | null
    this.selectedTile = null; // { gx, gz } | null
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

  isInBounds(gx, gz) {
    return gx >= 0 && gx < this.gridSize && gz >= 0 && gz < this.gridSize;
  }

  getTile(gx, gz) {
    if (!this.isInBounds(gx, gz)) return null;
    return this.grid[gz][gx];
  }

  canBuildAt(gx, gz, { allowWater = false, allowOccupied = false } = {}) {
    const tile = this.getTile(gx, gz);
    if (!tile) return false;
    if (!allowWater && !tile.buildable) return false;
    if (!allowOccupied && tile.content !== null) return false;
    return true;
  }

  setTileContent(gx, gz, content, { silent = false } = {}) {
    const tile = this.getTile(gx, gz);
    if (!tile) return false;
    const prev = tile.content ? { ...tile.content } : null;
    tile.content = content ? { ...content } : null;
    if (!silent) {
      this.events.emit('grid:tileChanged', { gx, gz, prev, next: tile.content, tile });
    }
    return true;
  }

  clearTileContent(gx, gz, opts) {
    return this.setTileContent(gx, gz, null, opts);
  }

  setActiveTool(tool, paletteItem) {
    let changed = false;
    if (tool && this.activeTool !== tool) {
      this.activeTool = tool;
      changed = true;
    }
    if (paletteItem !== undefined && this.activePaletteItem !== paletteItem) {
      this.activePaletteItem = paletteItem;
      changed = true;
    }
    if (changed) {
      this.events.emit('ui:toolChanged', {
        tool: this.activeTool,
        paletteItem: this.activePaletteItem,
      });
    }
  }

  rotateBuild(step = 1) {
    this.buildRotation = ((this.buildRotation + step) % 4 + 4) % 4;
    this.events.emit('ui:rotationChanged', {
      rotation: this.buildRotation,
      degrees: this.buildRotation * 90,
    });
    return this.buildRotation;
  }

  setBuildVariant(variant) {
    this.buildVariant = variant;
    this.events.emit('ui:variantChanged', { variant });
  }

  setHoveredTile(coords) {
    const prev = this.hoveredTile;
    const same =
      (prev === null && coords === null) ||
      (prev !== null && coords !== null && prev.gx === coords.gx && prev.gz === coords.gz);
    if (same) return;
    this.hoveredTile = coords ? { gx: coords.gx, gz: coords.gz } : null;
    this.events.emit('grid:hoverChanged', this.hoveredTile);
  }

  setSelectedTile(coords) {
    this.selectedTile = coords ? { gx: coords.gx, gz: coords.gz } : null;
    this.events.emit('grid:selectionChanged', this.selectedTile);
  }

  getDayNightInfo() {
    return {
      timeOfDay: this.timeOfDay,
      nightFactor: this.nightFactor,
      sunElevation: this.sunElevation,
    };
  }

  setCameraMode(mode) {
    if (!Object.values(CAMERA_MODES).includes(mode)) return;
    if (this.cameraMode === mode) return;
    this.cameraMode = mode;
    this.events.emit('camera:modeChanged', { mode });
  }

  getWeatherInfo() {
    return {
      weather: this.weather,
      wetness: this.wetness,
      rainIntensity: this.rainIntensity,
      windStrength: this.windStrength,
    };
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
    if (info.timeOfDay !== undefined) this.timeOfDay = info.timeOfDay;
    if (info.nightFactor !== undefined) this.nightFactor = info.nightFactor;
    if (info.sunElevation !== undefined) this.sunElevation = info.sunElevation;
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
    if (info.rainIntensity !== undefined) this.rainIntensity = info.rainIntensity;
    if (info.windStrength !== undefined) this.windStrength = info.windStrength;
    for (const receiver of this._weatherReceivers) {
      if (typeof receiver.onWeatherUpdate === 'function') {
        receiver.onWeatherUpdate(info);
      }
    }
    this.events.emit('environment:weather', info);
  }

  serialize() {
    const tiles = [];
    for (let gz = 0; gz < this.gridSize; gz++) {
      for (let gx = 0; gx < this.gridSize; gx++) {
        const cell = this.grid[gz][gx];
        if (cell && cell.content) {
          tiles.push({
            gx,
            gz,
            type: cell.content.type,
            variant: cell.content.variant ?? 0,
            rotation: cell.content.rotation ?? 0,
            level: cell.content.level ?? 1,
            meta: cell.content.meta ? { ...cell.content.meta } : undefined,
          });
        }
      }
    }
    return {
      version: 1,
      gridSize: this.gridSize,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      wetness: this.wetness,
      economy: { ...this.economy },
      tiles,
    };
  }

  deserialize(data) {
    if (!data || typeof data !== 'object') return false;
    if (typeof data.timeOfDay === 'number') this.timeOfDay = data.timeOfDay;
    if (typeof data.weather === 'string') this.weather = data.weather;
    if (typeof data.wetness === 'number') this.wetness = data.wetness;
    if (data.economy && typeof data.economy === 'object') {
      this.economy = { ...this.economy, ...data.economy };
    }

    // Clear existing contents
    for (let gz = 0; gz < this.gridSize; gz++) {
      for (let gx = 0; gx < this.gridSize; gx++) {
        if (this.grid[gz][gx]) {
          this.grid[gz][gx].content = null;
        }
      }
    }

    if (Array.isArray(data.tiles)) {
      for (const item of data.tiles) {
        if (this.isInBounds(item.gx, item.gz) && this.grid[item.gz][item.gx]) {
          this.grid[item.gz][item.gx].content = {
            type: item.type,
            variant: item.variant ?? 0,
            rotation: item.rotation ?? 0,
            level: item.level ?? 1,
            meta: item.meta ? { ...item.meta } : undefined,
          };
        }
      }
    }

    this.history.clear();
    this.events.emit('state:loaded', data);
    return true;
  }

  dispose() {
    this.history.dispose();
    this._dayNightReceivers.clear();
    this._weatherReceivers.clear();
    this.events.clear();
  }
}
