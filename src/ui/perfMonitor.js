/**
 * Top-right real-time performance telemetry monitor (FPS, Draw Calls, Triangles)
 * with color-coded health badges matching QUALITY_STANDARDS.md targets.
 */
export class PerfMonitor {
  constructor(state, containerEl) {
    this.state = state;
    this.containerEl = containerEl;

    this._fpsEl = document.getElementById('stat-fps');
    this._callsEl = document.getElementById('stat-calls');
    this._trisEl = document.getElementById('stat-tris');

    if (!this._trisEl && this.containerEl) {
      this._trisEl = document.createElement('span');
      this._trisEl.id = 'stat-tris';
      this._trisEl.className = 'stat-pill';
      this._trisEl.textContent = 'Tris --';
      this.containerEl.appendChild(this._trisEl);
    }

    this._unsub = this.state.events.on('engine:metrics', (metrics) => {
      this._render(metrics);
    });
  }

  _render(metrics) {
    if (this._fpsEl) {
      this._fpsEl.textContent = `FPS ${metrics.fps}`;
      this._fpsEl.dataset.health =
        metrics.fps >= 55 ? 'good' : metrics.fps >= 35 ? 'warn' : 'crit';
    }
    if (this._callsEl) {
      this._callsEl.textContent = `Draw Calls ${metrics.drawCalls}`;
      this._callsEl.dataset.health =
        metrics.drawCalls <= 120 ? 'good' : metrics.drawCalls <= 250 ? 'warn' : 'crit';
    }
    if (this._trisEl) {
      const kTris = (metrics.triangles / 1000).toFixed(1);
      this._trisEl.textContent = `Tris ${kTris}k`;
    }
  }

  dispose() {
    if (this._unsub) {
      this._unsub();
      this._unsub = null;
    }
  }
}
