import './style.css';
import { GameState } from './core/state.js';
import { CityEngine } from './core/engine.js';
import { TextureFactory } from './textures/index.js';
import { WorldManager } from './world/index.js';
import { BuildingManager } from './buildings/index.js';
import { AgentManager } from './agents/index.js';
import { WeatherManager } from './weather/index.js';
import { AudioManager } from './audio/index.js';
import { UIManager } from './ui/index.js';
import { EconomySystem } from './core/economy.js';

function bootstrap() {
  const canvas = document.getElementById('city-canvas');
  if (!canvas) {
    throw new Error('找不到 #city-canvas 畫布元素');
  }

  const state = new GameState();
  const engine = new CityEngine(canvas, state);
  const textures = new TextureFactory();

  const world = new WorldManager(engine, state, textures);
  const buildings = new BuildingManager(engine, state, textures);
  buildings.rebuildAll();
  const agents = new AgentManager(engine, state, textures);
  agents.metroTrain.setWaypoints(world.elevatedRail.getTrackWaypoints());
  const weather = new WeatherManager(engine, state);
  const audio = new AudioManager(state);
  const economy = new EconomySystem(state);
  const ui = new UIManager(engine, state, textures);

  engine.registerUpdatable(world);
  engine.registerUpdatable(buildings);
  engine.registerUpdatable(agents);
  engine.registerUpdatable(weather);
  engine.registerUpdatable(economy);
  engine.registerUpdatable({
    update: (delta) => audio.update(delta, engine.camera.position.y),
  });

  engine.start();

  // Expose app handle for debugging & verification
  window.__LIVING_CITY__ = {
    state,
    engine,
    textures,
    world,
    buildings,
    agents,
    weather,
    audio,
    economy,
    ui,
  };
}

bootstrap();
