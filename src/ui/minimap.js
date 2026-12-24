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
  ind_powerplant: '#ea580c',
  ind_refinery: '#f59e0b',
  ind_steelmill: '#d97706',
  park_fountain: '#34d399',
  lm_bamboo_tower: '#fde047',
  lm_museum: '#f472b6',
  lm_ferris_wheel: '#e879f9',
  lm_stadium: '#facc15',
  lm_cable_bridge: '#fbbf24',
};

/**
 * Day 18 (Performance-Optimized): Interactive Offscreen-Cached Canvas2D Minimap Radar.
 * Caches the 200x200 terrain/tile bitmap on an offscreen canvas (rebuilt ONLY on grid edits)
 * so per-tick crosshair refresh costs <0.05ms instead of 40,000 fillRect calls.
 * Starts collapsed by default to keep the viewport clean; toggleable from HUD.
 */
export class MinimapRadar {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this._timer = 0;
    this._dirty = true;
    this.visible = false;
    this._container = null;
    this._canvas = null;
    this._ctx = null;
    this._staticCanvas = null;
    this._staticCtx = null;

    if (typeof document !== 'undefined') {
      this._mount();
    }

    this._unsubs = [
      this.state.events.on('grid:tileChanged', () => {
        this._dirty = true;
      }),
      this.state.events.on('grid:loaded', () => {
        this._dirty = true;
      }),
      this.state.events.on('ui:toggleWidgets', (on) => {
        this.setVisible(typeof on === 'boolean' ? on : !this.visible);
      }),
    ];
  }

  _mount() {
    const wrap = document.createElement('div');
    wrap.className = 'minimap-radar glass-panel hidden';
    wrap.title = '點擊小地圖快速定位鏡頭';

    const label = document.createElement('div');
    label.className = 'minimap-label';
    label.textContent = '雙城雷達 (點擊快傳)';

    const canvas = document.createElement('canvas');
    canvas.width = 116;
    canvas.height = 116;
    canvas.className = 'minimap-canvas';

    const off = document.createElement('canvas');
    off.width = 116;
    off.height = 116;
    this._staticCanvas = off;
    this._staticCtx = off.getContext('2d');

    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const nz = (e.clientY - rect.top) / rect.height;
      const gx = Math.max(0, Math.min(this.state.gridSize - 1, Math.floor(nx * this.state.gridSize)));
      const gz = Math.max(0, Math.min(this.state.gridSize - 1, Math.floor(nz * this.state.gridSize)));
      const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
      this.state.events.emit('camera:flyTo', {
        target: { x: wp.x, y: 1.5, z: wp.z },
        position: { x: wp.x + 26, y: 28, z: wp.z + 26 },
      });
    });

    wrap.append(label, canvas);
    const hud = document.getElementById('hud-layer') || document.body;
    hud.appendChild(wrap);

    this._container = wrap;
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');
  }

  setVisible(visible) {
    this.visible = Boolean(visible);
    if (this._container) {
      this._container.classList.toggle('hidden', !this.visible);
    }
    if (this.visible) {
      this._dirty = true;
      this._renderCrosshair();
    }
  }

  redraw() {
    this._dirty = true;
    if (this.visible) this._renderCrosshair();
  }

  _rebuildStaticCache() {
    if (!this._staticCtx || !this._staticCanvas) return;
    const ctx = this._staticCtx;
    const size = this.state.gridSize;
    const w = this._staticCanvas.width;
    const h = this._staticCanvas.height;
    const step = Math.max(1, Math.floor(size / w));
    const cellPx = (w / size) * step;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    for (let gz = 0; gz < size; gz += step) {
      for (let gx = 0; gx < size; gx += step) {
        const cell = this.state.getTile(gx, gz);
        if (!cell) continue;
        let color = cell.terrain === 'water' ? '#0369a1' : '#1e293b';
        if (cell.content && cell.content.type) {
          color = TYPE_COLORS[cell.content.type] || '#cbd5e1';
        }
        ctx.fillStyle = color;
        ctx.fillRect((gx / size) * w, (gz / size) * h, Math.ceil(cellPx), Math.ceil(cellPx));
      }
    }
    this._dirty = false;
  }

  _renderCrosshair() {
    if (!this._ctx || !this._canvas || !this._staticCanvas) return;
    if (this._dirty) this._rebuildStaticCache();

    const ctx = this._ctx;
    ctx.drawImage(this._staticCanvas, 0, 0);

    const target = this.engine?.controls?.target;
    if (target) {
      const worldSpan = this.state.gridSize * this.state.tileSize;
      const cx = ((target.x + worldSpan * 0.5) / worldSpan) * this._canvas.width;
      const cz = ((target.z + worldSpan * 0.5) / worldSpan) * this._canvas.height;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cz, 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  update(delta) {
    if (!this.visible) return;
    this._timer += delta;
    if (this._timer >= 0.35) {
      this._timer = 0;
      this._renderCrosshair();
    }
  }

  dispose() {
    for (const u of this._unsubs) u();
    if (this._container && this._container.parentNode) {
      this._container.parentNode.removeChild(this._container);
    }
    this._container = null;
    this._canvas = null;
    this._ctx = null;
  }
}
