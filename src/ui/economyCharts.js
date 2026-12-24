/**
 * Day 28: Pure Canvas2D Economy Trend Sparkline Widget.
 * Plots real-time Funds (gold) & Population (cyan) growth curves above the minimap.
 */
export class EconomyChartsWidget {
  constructor(state) {
    this.state = state;
    this._fundsHistory = [];
    this._popHistory = [];
    this._timer = 0;
    this.visible = false;
    this._container = null;
    this._ctx = null;
    this._canvas = null;

    if (typeof document !== 'undefined') {
      this._mount();
    }

    this._unsubToggle = this.state.events.on('ui:toggleWidgets', (on) => {
      this.visible = typeof on === 'boolean' ? on : !this.visible;
      if (this._container) this._container.classList.toggle('hidden', !this.visible);
      if (this.visible) this.redraw();
    });
  }

  _mount() {
    const wrap = document.createElement('div');
    wrap.className = 'economy-chart glass-panel hidden';

    const title = document.createElement('div');
    title.className = 'minimap-label';
    title.textContent = '經濟趨勢 (資金 / 人口)';

    const canvas = document.createElement('canvas');
    canvas.width = 116;
    canvas.height = 46;
    canvas.className = 'economy-canvas';

    wrap.append(title, canvas);
    const hud = document.getElementById('hud-layer') || document.body;
    hud.appendChild(wrap);

    this._container = wrap;
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d');
  }

  recordSample() {
    const eco = this.state.economy || {};
    this._fundsHistory.push(eco.funds ?? 50000);
    this._popHistory.push(eco.population ?? 0);
    if (this._fundsHistory.length > 36) this._fundsHistory.shift();
    if (this._popHistory.length > 36) this._popHistory.shift();
    this.redraw();
  }

  redraw() {
    if (!this._ctx || !this._canvas) return;
    const ctx = this._ctx;
    const w = this._canvas.width;
    const h = this._canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.fillRect(0, 0, w, h);

    const drawSeries = (arr, color) => {
      if (arr.length < 2) return;
      const min = Math.min(...arr);
      const max = Math.max(...arr);
      const span = Math.max(1, max - min);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const x = (i / (arr.length - 1)) * (w - 8) + 4;
        const y = h - 6 - ((arr[i] - min) / span) * (h - 14);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    drawSeries(this._fundsHistory, '#facc15');
    drawSeries(this._popHistory, '#38bdf8');
  }

  update(delta) {
    this._timer += delta;
    if (this._timer >= 1.5) {
      this._timer = 0;
      this.recordSample();
    }
  }

  dispose() {
    if (this._container && this._container.parentNode) {
      this._container.parentNode.removeChild(this._container);
    }
  }
}
