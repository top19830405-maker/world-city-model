/**
 * Day 20: Adaptive Performance Tuner & Diagnostics Provider.
 * Monitors rolling FPS and dynamically scales renderer pixel ratio within
 * [1.0, min(devicePixelRatio, 2.0)] to preserve smooth 60fps in dense metropolis scenes.
 */
export class PerfTuner {
  constructor(engine, state) {
    this.engine = engine;
    this.state = state;
    this._frames = 0;
    this._accum = 0;
    this.currentFps = 60;
    this._maxDpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    this._currentDpr = this._maxDpr;
  }

  update(delta) {
    this._frames++;
    this._accum += delta;
    if (this._accum < 2.0) return;

    this.currentFps = Math.round(this._frames / this._accum);
    this._frames = 0;
    this._accum = 0;

    if (!this.engine?.renderer || typeof this.engine.renderer.setPixelRatio !== 'function') return;

    if (this.currentFps < 38 && this._currentDpr > 1.0) {
      this._currentDpr = Math.max(1.0, Number((this._currentDpr - 0.25).toFixed(2)));
      this.engine.renderer.setPixelRatio(this._currentDpr);
    } else if (this.currentFps >= 56 && this._currentDpr < this._maxDpr) {
      this._currentDpr = Math.min(this._maxDpr, Number((this._currentDpr + 0.15).toFixed(2)));
      this.engine.renderer.setPixelRatio(this._currentDpr);
    }
  }

  getDiagnostics() {
    const info = this.engine?.renderer?.info;
    let placedTiles = 0;
    for (let gz = 0; gz < this.state.gridSize; gz++) {
      for (let gx = 0; gx < this.state.gridSize; gx++) {
        if (this.state.getTile(gx, gz)?.content) placedTiles++;
      }
    }
    return {
      fps: this.currentFps,
      pixelRatio: this._currentDpr,
      drawCalls: info?.render?.calls ?? 0,
      triangles: info?.render?.triangles ?? 0,
      placedTiles,
      season: this.state.season || 'spring',
      weather: this.state.weather,
      cameraMode: this.state.cameraMode,
    };
  }
}
