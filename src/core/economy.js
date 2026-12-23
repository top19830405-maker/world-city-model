/**
 * City Economy, Population, Power Grid & Tax Simulation (Day 12).
 */
export const TILE_ECONOMICS = Object.freeze({
  road: { cost: 40, pop: 0, power: 0, tax: 0, landBoost: 2 },
  metro_rail: { cost: 120, pop: 0, power: -1, tax: 0, landBoost: 4 },
  metro_station: { cost: 450, pop: 0, power: -6, tax: 15, landBoost: 14 },
  res_lv1: { cost: 180, pop: 18, power: -4, tax: 12, landBoost: 2 },
  res_lv2: { cost: 420, pop: 65, power: -10, tax: 34, landBoost: 3 },
  res_lv3: { cost: 950, pop: 180, power: -24, tax: 85, landBoost: 5 },
  com_lv1: { cost: 260, pop: 0, power: -8, tax: 42, landBoost: 4 },
  com_lv2: { cost: 680, pop: 0, power: -22, tax: 115, landBoost: 8 },
  com_lv3: { cost: 1500, pop: 0, power: -48, tax: 260, landBoost: 14 },
  ind_factory: { cost: 520, pop: 0, power: 110, tax: 95, landBoost: -8 },
  ind_logistics: { cost: 460, pop: 0, power: 60, tax: 80, landBoost: -6 },
  park_fountain: { cost: 220, pop: 0, power: -2, tax: 5, landBoost: 18 },
  lm_bamboo_tower: { cost: 3500, pop: 0, power: -40, tax: 420, landBoost: 28 },
  lm_ferris_wheel: { cost: 2800, pop: 0, power: -32, tax: 320, landBoost: 24 },
  lm_stadium: { cost: 3200, pop: 0, power: -50, tax: 360, landBoost: 22 },
  lm_museum: { cost: 2400, pop: 0, power: -20, tax: 220, landBoost: 26 },
  lm_cable_bridge: { cost: 4200, pop: 0, power: -15, tax: 180, landBoost: 20 },
});

export class EconomySystem {
  constructor(state) {
    this.state = state;
    this._taxTimer = 0;
    this._taxInterval = 5.0; // settle taxes every 5 seconds

    this._unsubTile = this.state.events.on('grid:tileChanged', ({ prev, next }) => {
      this._handleTileDelta(prev, next);
      this.recalculate();
    });
    this._unsubLoaded = this.state.events.on('state:loaded', () => this.recalculate());

    this.recalculate();
  }

  _handleTileDelta(prev, next) {
    if (prev && TILE_ECONOMICS[prev.type]) {
      this.state.economy.funds += Math.round(TILE_ECONOMICS[prev.type].cost * 0.4);
    }
    if (next && TILE_ECONOMICS[next.type]) {
      this.state.economy.funds -= TILE_ECONOMICS[next.type].cost;
    }
  }

  recalculate() {
    let population = 0;
    let powerProduced = 50; // base municipal generator
    let powerUsed = 0;
    let roadCount = 0;
    let parkCount = 0;
    let taxPerCycle = 0;

    const N = this.state.gridSize;
    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const cell = this.state.grid[gz][gx];
        if (!cell || !cell.content) continue;
        const spec = TILE_ECONOMICS[cell.content.type];
        if (!spec) continue;

        population += spec.pop;
        if (spec.power >= 0) powerProduced += spec.power;
        else powerUsed += -spec.power;
        taxPerCycle += spec.tax;
        if (cell.content.type === 'road') roadCount++;
        if (cell.content.type === 'park_fountain' || cell.content.type.startsWith('lm_')) parkCount++;
      }
    }

    const powerRatio = powerUsed > 0 ? Math.min(1, powerProduced / powerUsed) : 1;
    const happiness = Math.round(
      Math.max(25, Math.min(100, 68 + parkCount * 3 - (1 - powerRatio) * 35))
    );
    const trafficScore = Math.round(Math.min(100, 65 + Math.min(35, roadCount * 1.2)));

    this.state.economy.population = population;
    this.state.economy.powerProduced = powerProduced;
    this.state.economy.powerUsed = powerUsed;
    this.state.economy.happiness = happiness;
    this.state.economy.trafficScore = trafficScore;
    this._lastTaxPerCycle = taxPerCycle;

    this.state.events.emit('economy:updated', {
      ...this.state.economy,
      taxPerCycle,
    });
  }

  update(delta) {
    this._taxTimer += delta;
    if (this._taxTimer >= this._taxInterval) {
      this._taxTimer -= this._taxInterval;
      const income = this._lastTaxPerCycle || 0;
      if (income !== 0) {
        this.state.economy.funds += income;
        this.state.events.emit('economy:taxTick', { income, funds: this.state.economy.funds });
        this.state.events.emit('economy:updated', {
          ...this.state.economy,
          taxPerCycle: income,
        });
      }
    }
  }

  dispose() {
    if (this._unsubTile) this._unsubTile();
    if (this._unsubLoaded) this._unsubLoaded();
  }
}
