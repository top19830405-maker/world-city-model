import './style.css';
import { createCityEngine } from './core/engine';
import { getRegisteredModules } from './modules';

const canvas = document.getElementById('city-canvas') as HTMLCanvasElement | null;
const controlsContainer = document.getElementById('hud-controls');

if (!canvas || !controlsContainer) {
  throw new Error('找不到初始化所需的畫布或控制面板元素');
}

const engine = createCityEngine(canvas, controlsContainer);
engine.registerModules(getRegisteredModules());
engine.start();
