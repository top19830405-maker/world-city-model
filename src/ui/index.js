import { PerfMonitor } from './perfMonitor.js';

/**
 * Glassmorphism HUD & UI Controller (Days 1, 12, 15).
 * Manages performance telemetry, grid toggle, build toolbar, inspector cards,
 * land-value/power heatmap toggles, and camera mode switches.
 */
export class UIManager {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this._statsEl = document.getElementById('hud-stats');
    this._toolbarEl = document.getElementById('hud-toolbar');
    this._gridVisible = true;

    this.perfMonitor = new PerfMonitor(state, this._statsEl);
    this._renderDay1Toolbar();

    this._onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyG') {
        this._toggleGrid();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  _renderDay1Toolbar() {
    if (!this._toolbarEl) return;
    this._toolbarEl.innerHTML = '';

    this._gridBtn = document.createElement('button');
    this._gridBtn.type = 'button';
    this._gridBtn.className = 'hud-btn active';
    this._gridBtn.textContent = '格線顯示 (G)';
    this._gridBtn.addEventListener('click', () => this._toggleGrid());

    const hint = document.createElement('span');
    hint.className = 'toolbar-placeholder';
    hint.textContent = 'WASD / 方向鍵平移 · Shift 加速 · Q/E 旋轉 · 滑鼠左鍵旋轉 / 右鍵平移 / 滾輪縮放';

    this._toolbarEl.appendChild(this._gridBtn);
    this._toolbarEl.appendChild(hint);
  }

  _toggleGrid() {
    this._gridVisible = !this._gridVisible;
    if (this._gridBtn) {
      this._gridBtn.classList.toggle('active', this._gridVisible);
    }
    this.state.events.emit('ui:toggleGrid', this._gridVisible);
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    if (this.perfMonitor) {
      this.perfMonitor.dispose();
    }
  }
}
