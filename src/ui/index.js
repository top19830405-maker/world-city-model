/**
 * Glassmorphism HUD & UI Controller (Days 1, 12, 15).
 * Manages performance telemetry, build toolbar, inspector cards,
 * land-value/power heatmap toggles, and camera mode switches.
 */
export class UIManager {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;

    this._fpsEl = document.getElementById('stat-fps');
    this._callsEl = document.getElementById('stat-calls');

    this._unsubMetrics = this.state.events.on('engine:metrics', (metrics) => {
      if (this._fpsEl) {
        this._fpsEl.textContent = `FPS ${metrics.fps}`;
      }
      if (this._callsEl) {
        this._callsEl.textContent = `Draw Calls ${metrics.drawCalls}`;
      }
    });
  }

  dispose() {
    if (this._unsubMetrics) {
      this._unsubMetrics();
      this._unsubMetrics = null;
    }
  }
}
