import { gridToWorld } from '../world/terrain.js';

const TYPE_COLORS = {
  road: '#475569',
  metro_rail: '#0ea5e9',
  metro_station: '#38bdf8',
  res_lv1: '#86efac',
  res_lv2: '#4ade80',
  res_lv3: '#22c55e',
  com_lv1: '#93c5fd',
  com_lv2: '#60a5fa',
  com_lv3: '#3b82f6',
  ind_factory: '#fb923c',
  ind_logistics: '#f97316',
  park_fountain: '#34d399',
  lm_bamboo_tower: '#fde047',
  lm_museum: '#f472b6',
  lm_ferris_wheel: '#e879f9',
  lm_stadium: '#facc15',
  lm_cable_bridge: '#fbbf24',
};

/**
 * Day 18: Interactive 48x48 Canvas2D Minimap Radar.
 * Renders river, land, zoned tiles, and live camera target crosshair.
 * Clicking anywhere on the radar teleports OrbitControls target to that location.
 */
export class MinimapRadar {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this._timer = 0;
    this._container = null;
    this._canvas = null;
    this._ctx = null;

    if (typeof document !== 'undefined') {
      this._mount();
    }
  }

  _mount() {
    const wrap = document.createElement('div');
    wrap.className = 'minimap-radar glass-panel';
    wrap.title = '點擊小地圖快速定位鏡頭';

    const label = document.createElement('div');
    label.className = 'minimap-label';
    label.textContent = '城市雷達 (點擊快傳)';

    const canvas = document.createElement('canvas');
    canvas.width = 144;
    canvas.height = 144;
    canvas.className = 'minimap-canvas';

    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const nz = (e.clientY - rect.top) / rect.height;
      const gx = Math.max(0, Math.min(this.state.gridSize - 1, Math.floor(nx * this.state.gridSize)));
      const gz = Math.max(0, Math.min(this.state.gridSize - 1, Math.floor(nz * this.state.gridSize)));
      const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
      this.state.events.emit('camera:flyTo', {
        target: { x: wp.x, y: 1.5, z: wp.z },
        position: { x: wp.x + 18, y: 20, z: wp.z + 18 },
      });
    });

    wrap.append(label, canvas);
    const hud = document.getElementById('hud-layer') || document.body;
    hud.appendChild(wrap);

    this._container = wrap;
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');
    this.redraw();
  }

  redraw() {
    if (!this._ctx || !this._canvas) return;
    const ctx = this._ctx;
    const size = this.state.gridSize;
    const cellPx = this._canvas.width / size;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, this._canvas.width, this._canvas.height);

    for (let gz = 0; gz < size; gz++) {
      for (let gx = 0; gx < size; gx++) {
        const cell = this.state.getTile(gx, gz);
        if (!cell) continue;
        let color = cell.terrain === 'water' ? '#0369a1' : '#1e293b';
        if (cell.content && cell.content.type) {
          color = TYPE_COLORS[cell.content.type] || '#cbd5e1';
        }
        ctx.fillStyle = color;
        ctx.fillRect(gx * cellPx, gz * cellPx, Math.ceil(cellPx), Math.ceil(cellPx));
      }
    }

    // Draw live camera target crosshair
    const target = this.engine?.controls?.target;
    if (target) {
      const worldSpan = size * this.state.tileSize;
      const cx = ((target.x + worldSpan * 0.5) / worldSpan) * this._canvas.width;
      const cz = ((target.z + worldSpan * 0.5) / worldSpan) * this._canvas.height;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cz, 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  update(delta) {
    this._timer += delta;
    if (this._timer >= 0.25) {
      this._timer = 0;
      this.redraw();
    }
  }

  dispose() {
    if (this._container && this._container.parentNode) {
      this._container.parentNode.removeChild(this._container);
    }
    this._container = null;
    this._canvas = null;
    this._ctx = null;
  }
}
