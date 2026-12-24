/**
 * Day 28: Autonomous AI City Planner (Auto-Builder).
 * When enabled, periodically selects valid buildable land tiles adjacent to roads
 * and organically expands residences, commercial towers, and waterfront parks.
 */
export class AutoPlannerSystem {
  constructor(state, onRebuild = null) {
    this.state = state;
    this.onRebuild = onRebuild;
    this.enabled = false;
    this._timer = 0;

    this._unsub = this.state.events.on('ui:toggleAutoPlanner', (on) => {
      this.enabled = typeof on === 'boolean' ? on : !this.enabled;
    });
  }

  stepOnce() {
    const candidates = [];
    const gs = this.state.gridSize;
    for (let gz = 6; gz < gs - 6; gz++) {
      for (let gx = 6; gx < gs - 6; gx++) {
        const cell = this.state.getTile(gx, gz);
        if (!cell || !cell.buildable || cell.content) continue;
        // Prefer tiles adjacent to an existing road
        const nearRoad =
          this.state.getTile(gx + 1, gz)?.content?.type === 'road' ||
          this.state.getTile(gx - 1, gz)?.content?.type === 'road' ||
          this.state.getTile(gx, gz + 1)?.content?.type === 'road' ||
          this.state.getTile(gx, gz - 1)?.content?.type === 'road';
        if (nearRoad) candidates.push({ gx, gz });
      }
    }
    if (candidates.length === 0) return false;

    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const pool = ['res_lv1', 'res_lv2', 'res_lv3', 'com_lv1', 'com_lv2', 'com_lv3', 'park_fountain'];
    const type = pool[Math.floor(Math.random() * pool.length)];
    this.state.setTileContent(pick.gx, pick.gz, {
      type,
      variant: Math.floor(Math.random() * 3),
      rotation: Math.floor(Math.random() * 4),
      level: 1,
    });
    if (typeof this.onRebuild === 'function') this.onRebuild();
    return true;
  }

  update(delta) {
    if (!this.enabled) return;
    this._timer += delta;
    if (this._timer >= 2.2) {
      this._timer = 0;
      this.stepOnce();
    }
  }

  dispose() {
    if (this._unsub) this._unsub();
  }
}
