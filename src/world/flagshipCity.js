import { PBR_PALETTE_MAP } from './gridInteraction.js';
import { getRiverCenterGz, getRiverHalfWidth } from './terrain.js';

/**
 * 10x Scale Organic 7-District Metropolis (152x152 = 23,104 tiles).
 * Replaces monotonous uniform grids with distinct, breathing urban neighborhoods:
 *  1. North-Center Financial CBD (staggered neon skyscrapers + pocket night-market plazas)
 *  2. South-Center Cultural & Waterfront Entertainment District (Ferris wheel, museum, stadium, boutiques)
 *  3. West-Bank Garden Suburbs (low/mid-rise cottages & townhouses broken up by lush greenbelts)
 *  4. North-West Midtown Mixed-Use (varied residential towers + corner shops + avenue groves)
 *  5. East-Bank Heavy Industrial & Energy Complex (Power Plants, Refineries, Steel Mills, Sawtooth Factories, Logistics)
 *  6. Waterfront Greenbelt Promenades & Fountain Plazas
 *  7. Dual Elevated Metro Corridors & 6 Cross-River Grand Bridges
 */
export function loadFlagshipCity(state, { recordHistory = true } = {}) {
  if (!state) return 0;

  const gs = state.gridSize;
  const placements = [];
  const occupied = new Set();

  const addTile = (gx, gz, type, variant = 0, rotation = 0) => {
    if (gx < 4 || gx >= gs - 4 || gz < 4 || gz >= gs - 4) return;
    const key = `${gx},${gz}`;
    if (occupied.has(key)) return;
    occupied.add(key);
    placements.push({ gx, gz, type, variant, rotation });
  };

  // Smooth deterministic 2D pseudo-noise for organic district edges & breathing pocket parks
  const hash2D = (x, z) => {
    const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  let minNorthBank = gs;
  let maxSouthBank = 0;
  for (let gx = 12; gx <= gs - 12; gx++) {
    const c = getRiverCenterGz(gx, gs);
    const hw = getRiverHalfWidth(gx, gs);
    minNorthBank = Math.min(minNorthBank, Math.floor(c - hw - 3));
    maxSouthBank = Math.max(maxSouthBank, Math.ceil(c + hw + 3));
  }
  const northBoulevardGz = Math.max(24, minNorthBank);
  const southBoulevardGz = Math.min(gs - 25, maxSouthBank);

  const westEdge = 16;
  const eastEdge = gs - 17;

  // 1. Grand East-West Avenues
  const ewRows = [
    northBoulevardGz,
    northBoulevardGz - 8,
    northBoulevardGz - 16,
    northBoulevardGz - 24,
    southBoulevardGz,
    southBoulevardGz + 8,
    southBoulevardGz + 16,
    southBoulevardGz + 24,
  ];
  for (const gz of ewRows) {
    for (let gx = westEdge; gx <= eastEdge; gx++) {
      addTile(gx, gz, 'road');
    }
  }

  // 2. Six Cross-River Grand Bridges
  const crossRiverCols = [
    Math.round(gs * 0.2),
    Math.round(gs * 0.32),
    Math.round(gs * 0.44),
    Math.round(gs * 0.56),
    Math.round(gs * 0.68),
    Math.round(gs * 0.8),
  ];
  for (const gx of crossRiverCols) {
    for (let gz = northBoulevardGz - 24; gz <= southBoulevardGz + 24; gz++) {
      addTile(gx, gz, 'road');
    }
  }

  // Secondary neighborhood feeder roads
  for (let gx = westEdge + 6; gx <= eastEdge - 6; gx += 10) {
    for (let gz = northBoulevardGz - 24; gz <= northBoulevardGz; gz++) addTile(gx, gz, 'road');
    for (let gz = southBoulevardGz; gz <= southBoulevardGz + 24; gz++) addTile(gx, gz, 'road');
  }

  // 3. Dual Elevated Metro Corridors spanning the river with 10 stations
  const metroCols = [Math.round(gs * 0.49), Math.round(gs * 0.63)];
  for (const mx of metroCols) {
    for (let gz = northBoulevardGz - 22; gz <= southBoulevardGz + 22; gz++) {
      const isStation =
        gz === northBoulevardGz - 20 ||
        gz === northBoulevardGz - 10 ||
        gz === northBoulevardGz - 2 ||
        gz === southBoulevardGz + 4 ||
        gz === southBoulevardGz + 18;
      addTile(mx, gz, isStation ? 'metro_station' : 'metro_rail', 0, 0);
    }
  }

  // 4. Ten Signature Landmarks framing distinct districts
  const mid = Math.floor(gs * 0.5);
  const landmarkSpots = [
    [mid - 4, northBoulevardGz - 3, 'lm_bamboo_tower', 0],
    [mid + 16, northBoulevardGz - 4, 'lm_bamboo_tower', 0],
    [mid - 26, northBoulevardGz - 3, 'lm_museum', 0],
    [mid + 24, southBoulevardGz + 3, 'lm_museum', 2],
    [mid - 6, southBoulevardGz + 4, 'lm_ferris_wheel', 1],
    [mid + 28, northBoulevardGz - 3, 'lm_ferris_wheel', 1],
    [mid - 20, southBoulevardGz + 5, 'lm_stadium', 0],
    [mid + 12, southBoulevardGz + 12, 'lm_stadium', 0],
    [Math.round(gs * 0.26), Math.round(getRiverCenterGz(Math.round(gs * 0.26), gs)), 'lm_cable_bridge', 0],
    [Math.round(gs * 0.74), Math.round(getRiverCenterGz(Math.round(gs * 0.74), gs)), 'lm_cable_bridge', 0],
  ];
  for (const [gx, gz, type, rot] of landmarkSpots) {
    addTile(gx, gz, type, 0, rot);
  }

  // 5. Organic 7-District Zoning with Open Pocket Plazas, Night-Market Alleys & Diverse Industrial Complexes
  const resTypes = ['res_lv1', 'res_lv2', 'res_lv3'];
  const comTypes = ['com_lv1', 'com_lv2', 'com_lv3'];
  const indTypes = ['ind_factory', 'ind_logistics', 'ind_powerplant', 'ind_refinery', 'ind_steelmill'];

  const populateDistrict = (zStart, zEnd, isNorth) => {
    for (let gx = westEdge + 1; gx <= eastEdge - 1; gx++) {
      for (let gz = zStart; gz <= zEnd; gz++) {
        if (occupied.has(`${gx},${gz}`)) continue;

        const r = hash2D(gx, gz);
        const r2 = hash2D(gx + 19, gz + 43);
        const distX = Math.abs(gx - mid);
        const depthFromWater = isNorth ? northBoulevardGz - gz : gz - southBoulevardGz;
        const rot = Math.floor(r2 * 4);
        const variant = Math.floor(r * 3);

        // Leave organic open breathing pockets (StreetscapeDecorSystem turns these into shade-tree groves,
        // night-market kiosks, and industrial floodlight yards!)
        if (r < 0.24) continue;

        // Waterfront greenbelt plazas right along the boulevard
        if (depthFromWater === 1 && r < 0.42) {
          addTile(gx, gz, 'park_fountain', 0, isNorth ? 0 : 2);
          continue;
        }

        // District A: East-Bank Heavy Industrial, Energy & Logistics Complex (5 distinct facility archetypes!)
        if (gx > gs * 0.7) {
          // Industrial yards need open space for pipe racks, floodlights & trucks
          if (r < 0.36) continue;
          let indType;
          if (depthFromWater <= 6 && r > 0.74) indType = 'ind_powerplant';
          else if (gx > gs * 0.78 && r > 0.56) indType = 'ind_refinery';
          else if (r > 0.68) indType = 'ind_steelmill';
          else if (r > 0.5) indType = 'ind_logistics';
          else indType = 'ind_factory';
          addTile(gx, gz, indType, 0, rot);
          continue;
        }

        // District B: North-Center Financial Skyscraper CBD
        if (isNorth && distX < gs * 0.17 && depthFromWater <= 14) {
          if (r < 0.32) {
            addTile(gx, gz, 'park_fountain', 0, 0);
          } else {
            const tier = distX < gs * 0.09 && depthFromWater <= 9 ? (r > 0.45 ? 2 : 1) : Math.floor(r2 * 3);
            addTile(gx, gz, comTypes[tier], variant, rot);
          }
          continue;
        }

        // District C: South-Center Waterfront Culture & Boutique Shopping District
        if (!isNorth && distX < gs * 0.16 && depthFromWater <= 11) {
          if (r < 0.38) {
            addTile(gx, gz, 'park_fountain', 0, 2);
          } else {
            const tier = r > 0.78 ? 2 : r > 0.48 ? 1 : 0;
            addTile(gx, gz, comTypes[tier], variant, rot);
          }
          continue;
        }

        // District D: West-Bank Garden Suburbs (low-density cottages, townhouses & abundant parks)
        if (gx < gs * 0.34) {
          if (r < 0.34) continue; // Wide green garden courtyards
          if (r > 0.91) {
            addTile(gx, gz, 'park_fountain', 0, rot);
          } else if (r > 0.84) {
            addTile(gx, gz, 'com_lv1', variant, rot); // Corner neighborhood cafe/shop
          } else {
            const tier = r > 0.62 ? 1 : 0; // Mostly Lv1 cottages & Lv2 townhouses
            addTile(gx, gz, resTypes[tier], variant, rot);
          }
          continue;
        }

        // District E: Mid-Ring Mixed-Use Residential & Commercial Neighborhoods
        if (r > 0.92) {
          addTile(gx, gz, 'park_fountain', 0, rot);
        } else if (r > 0.78) {
          addTile(gx, gz, comTypes[r > 0.86 ? 1 : 0], variant, rot);
        } else {
          const tier = depthFromWater <= 10 && r > 0.55 ? 2 : r > 0.42 ? 1 : 0;
          addTile(gx, gz, resTypes[tier], variant, rot);
        }
      }
    }
  };

  populateDistrict(northBoulevardGz - 23, northBoulevardGz - 1, true);
  populateDistrict(southBoulevardGz + 1, southBoulevardGz + 23, false);

  if (recordHistory && state.history) {
    state.history.beginBatch('載入 10 倍多元分區大都會');
  }

  for (let gz = 0; gz < gs; gz++) {
    for (let gx = 0; gx < gs; gx++) {
      const tile = state.getTile(gx, gz);
      if (tile && tile.content) {
        const prev = { ...tile.content };
        state.clearTileContent(gx, gz, { silent: true });
        if (recordHistory && state.history) {
          state.history.recordInBatch(gx, gz, prev, null);
        }
      }
    }
  }

  let placedCount = 0;
  let lastPlaced = null;
  for (const p of placements) {
    const tile = state.getTile(p.gx, p.gz);
    const spec = PBR_PALETTE_MAP[p.type];
    if (!tile || (!tile.buildable && !(spec && spec.allowWater))) continue;
    const before = tile.content ? { ...tile.content } : null;
    const next = {
      type: p.type,
      variant: p.variant ?? 0,
      rotation: p.rotation ?? 0,
      level: 1,
    };
    state.setTileContent(p.gx, p.gz, next, { silent: true });
    if (recordHistory && state.history) {
      state.history.recordInBatch(p.gx, p.gz, before, next);
    }
    lastPlaced = { gx: p.gx, gz: p.gz, tile, next };
    placedCount++;
  }

  if (recordHistory && state.history) {
    state.history.commitBatch();
  }

  if (lastPlaced) {
    state.events.emit('grid:tileChanged', {
      gx: lastPlaced.gx,
      gz: lastPlaced.gz,
      prev: null,
      next: lastPlaced.next,
      tile: lastPlaced.tile,
    });
  }
  state.events.emit('grid:loaded', { placedCount });

  return placedCount;
}
