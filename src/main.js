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
import { CameraModesController } from './core/cameraModes.js';
import { SaveManager } from './core/saveManager.js';
import { ScreenshotModeController } from './ui/screenshotMode.js';
import { MinimapRadar } from './ui/minimap.js';
import { LandmarkTourController } from './ui/landmarkTour.js';
import { CitizenInspectorWidget } from './ui/citizenBubbles.js';
import { EconomyChartsWidget } from './ui/economyCharts.js';
import { AutoPlannerSystem } from './core/autoPlanner.js';
import { PhotoStudioController } from './core/photoStudio.js';
import { ShareCodeManager } from './core/shareCode.js';
import { SeasonSystem } from './weather/seasons.js';
import { PerfTuner } from './core/perfTuner.js';
import { loadFlagshipCity } from './world/flagshipCity.js';

function bootstrap() {
  const canvas = document.getElementById('city-canvas');
  if (!canvas) {
    throw new Error('找不到 #city-canvas 畫布元素');
  }

  const state = new GameState();
  const engine = new CityEngine(canvas, state);
  const textures = new TextureFactory();

  const world = new WorldManager(engine, state, textures);
  const saveManager = new SaveManager(state);
  const shareCode = new ShareCodeManager(state);
  if (!shareCode.tryLoadFromURL()) {
    if (!saveManager.restoreFromLocalStorage()) {
      loadFlagshipCity(state, { recordHistory: false });
    }
  }
  world.roads.rebuild();
  world.bridges.rebuild();
  world.elevatedRail.rebuild();
  world.parks.rebuild();
  world.streetProps.rebuild();
  world.streetscapeDecor.rebuild();

  const buildings = new BuildingManager(engine, state, textures);
  buildings.rebuildAll();
  const agents = new AgentManager(engine, state, textures);
  agents.metroTrain.setWaypoints(world.elevatedRail.getTrackWaypoints());
  const weather = new WeatherManager(engine, state);
  const seasons = new SeasonSystem(state, world);
  const audio = new AudioManager(state);
  const economy = new EconomySystem(state);
  const cameraModes = new CameraModesController(engine, state, agents);
  const landmarkTour = new LandmarkTourController(engine, state);
  const minimap = new MinimapRadar(engine, state);
  const citizenInspector = new CitizenInspectorWidget(state);
  const economyCharts = new EconomyChartsWidget(state);
  const autoPlanner = new AutoPlannerSystem(state, () => {
    buildings.rebuildAll();
    world.streetscapeDecor.rebuild();
    minimap.redraw();
  });
  const photoStudio = new PhotoStudioController(engine, state);
  const screenshotMode = new ScreenshotModeController(state);
  const perfTuner = new PerfTuner(engine, state);
  const ui = new UIManager(engine, state, textures);

  const rebuildAllWorldSystems = () => {
    world.roads.rebuild();
    world.bridges.rebuild();
    world.elevatedRail.rebuild();
    world.parks.rebuild();
    world.streetProps.rebuild();
    world.streetscapeDecor.rebuild();
    buildings.rebuildAll();
    agents.metroTrain.setWaypoints(world.elevatedRail.getTrackWaypoints());
    agents.highSpeedTrain.rebuildTrack();
    agents.traffic.rebuildNetwork();
    agents.pedestrians.rebuild();
    minimap.redraw();
  };

  state.events.on('ui:loadFlagshipCity', () => {
    loadFlagshipCity(state, { recordHistory: true });
    rebuildAllWorldSystems();
    saveManager.saveToLocalStorage();
  });
  state.events.on('ui:exportSave', () => saveManager.exportToFile());
  state.events.on('ui:importSave', (jsonText) => {
    try {
      saveManager.importFromJSONString(jsonText);
      rebuildAllWorldSystems();
    } catch (err) {
      console.error('匯入存檔失敗:', err);
    }
  });
  state.events.on('ui:shareCityUrl', () => shareCode.copyShareURL());

  engine.registerUpdatable(world);
  engine.registerUpdatable(buildings);
  engine.registerUpdatable(agents);
  engine.registerUpdatable(weather);
  engine.registerUpdatable(economy);
  engine.registerUpdatable(cameraModes);
  engine.registerUpdatable(landmarkTour);
  engine.registerUpdatable(minimap);
  engine.registerUpdatable(economyCharts);
  engine.registerUpdatable(autoPlanner);
  engine.registerUpdatable(perfTuner);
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
    seasons,
    audio,
    economy,
    cameraModes,
    landmarkTour,
    minimap,
    citizenInspector,
    economyCharts,
    autoPlanner,
    photoStudio,
    shareCode,
    perfTuner,
    saveManager,
    screenshotMode,
    ui,
    loadFlagshipCity: () => state.events.emit('ui:loadFlagshipCity'),
    getDiagnostics: () => perfTuner.getDiagnostics(),
  };
}

bootstrap();
