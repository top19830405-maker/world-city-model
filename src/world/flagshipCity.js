import { PBR_PALETTE_MAP } from './gridInteraction.js';
import { getRiverCenterGz, getRiverHalfWidth } from './terrain.js';

/**
 * 200x200 Twin Cities + Intercity High-Speed Rail Corridor Masterplan (40,000 tiles).
 *  - WEST CITY 「海灣新都心」 (gx = 12..89):
 *      Warm coastal modern CBD, Twin Bamboo Towers, Ferris Wheel, Stadium, Museum,
 *      Garden Suburbs, 4 Cross-River Bridges & 2 N-S Elevated Metro Lines.
 *  - INTERCITY GREEN VALLEY (gx = 90..113):
 *      Open emerald countryside traversed by the East-West High-Speed Rail Viaduct
 *      (dual 6-car bullet trains!) and twin Intercity Expressways linking both cities.
 *  - EAST CITY 「天際科技城與國際港」 (gx = 114..188):
 *      Cool-minimalist futuristic Tech-CBD, East Central HSR Hub, Cultural Quarter,
 *      East Terraces, 5-Facility Heavy Industrial & Container Port, 4 Bridges & 2 N-S Metro Lines.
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

  const hash2D = (x, z) => {
    const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };

  // Safe global waterfront boulevard rows outside the winding river
  let minNorthBank = gs;
  let maxSouthBank = 0;
  for (let gx = 10; gx <= gs - 10; gx++) {
    const c = getRiverCenterGz(gx, gs);
    const hw = getRiverHalfWidth(gx, gs);
    minNorthBank = Math.min(minNorthBank, Math.floor(c - hw - 3));
    maxSouthBank = Math.max(maxSouthBank, Math.ceil(c + hw + 3));
  }
  const northBoulevardGz = Math.max(30, minNorthBank);
  const southBoulevardGz = Math.min(gs - 31, maxSouthBank);

  // Twin City x-boundaries (with an open scenic green valley at gx = 90..113)
  const westStart = 12;
  const westEnd = Math.round(gs * 0.445); // ~89
  const eastStart = Math.round(gs * 0.57); // ~114
  const eastEnd = gs - 12; // ~188

  // 1. INTERCITY HIGH-SPEED RAIL TRUNK LINE (East-West Elevated Viaduct connecting BOTH cities!)
  const hsrNorthGz = northBoulevardGz - 6;
  const hsrSouthGz = southBoulevardGz + 6;
  const hsrStations = new Set([
    westStart + 10,
    Math.round((westStart + westEnd) * 0.5),
    westEnd - 6,
    eastStart + 6,
    Math.round((eastStart + eastEnd) * 0.5),
    eastEnd - 12,
  ]);

  for (let gx = westStart + 4; gx <= eastEnd - 4; gx++) {
    const isSt = hsrStations.has(gx);
    addTile(gx, hsrNorthGz, isSt ? 'metro_station' : 'metro_rail', 0, 1);
  }
  // Secondary South-Bank Intercity Commuter Rail Trunk
  for (let gx = westStart + 8; gx <= eastEnd - 8; gx++) {
    const isSt = hsrStations.has(gx);
    addTile(gx, hsrSouthGz, isSt ? 'metro_station' : 'metro_rail', 0, 1);
  }

  // 2. Four North-South Cross-River Metro Lines (2 in West City, 2 in East City)
  const nsMetroCols = [
    Math.round(gs * 0.21),
    Math.round(gs * 0.34),
    Math.round(gs * 0.67),
    Math.round(gs * 0.79),
  ];
  for (const mx of nsMetroCols) {
    for (let gz = northBoulevardGz - 26; gz <= southBoulevardGz + 26; gz++) {
      const isSt =
        gz === northBoulevardGz - 22 ||
        gz === northBoulevardGz - 12 ||
        gz === southBoulevardGz + 12 ||
        gz === southBoulevardGz + 22;
      addTile(mx, gz, isSt ? 'metro_station' : 'metro_rail', 0, 0);
    }
  }

  // 3. Intercity Twin Expressways linking West City <-> Green Valley <-> East City
  for (let gx = westStart; gx <= eastEnd; gx++) {
    addTile(gx, northBoulevardGz, 'road');
    addTile(gx, southBoulevardGz, 'road');
  }

  // Internal E-W avenues within West City and East City (leaving Green Valley natural!)
  const cityEwRows = [
    northBoulevardGz - 10,
    northBoulevardGz - 18,
    northBoulevardGz - 26,
    southBoulevardGz + 10,
    southBoulevardGz + 18,
    southBoulevardGz + 26,
  ];
  for (const gz of cityEwRows) {
    for (let gx = westStart; gx <= westEnd; gx++) addTile(gx, gz, 'road');
    for (let gx = eastStart; gx <= eastEnd; gx++) addTile(gx, gz, 'road');
  }

  // 4. Eight Cross-River Grand Bridges (4 in West City, 4 in East City)
  const bridgeCols = [
    westStart + 8,
    westStart + 26,
    westStart + 46,
    westEnd - 8,
    eastStart + 8,
    eastStart + 28,
    eastStart + 48,
    eastEnd - 10,
  ];
  for (const gx of bridgeCols) {
    for (let gz = northBoulevardGz - 26; gz <= southBoulevardGz + 26; gz++) {
      addTile(gx, gz, 'road');
    }
  }

  // Neighborhood feeder roads inside both cities
  for (const [cStart, cEnd] of [[westStart, westEnd], [eastStart, eastEnd]]) {
    for (let gx = cStart + 14; gx <= cEnd - 6; gx += 12) {
      for (let gz = northBoulevardGz - 26; gz <= northBoulevardGz; gz++) addTile(gx, gz, 'road');
      for (let gz = southBoulevardGz; gz <= southBoulevardGz + 26; gz++) addTile(gx, gz, 'road');
    }
  }

  // 5. Fourteen Signature Landmarks across West City & East Tech City
  const westMid = Math.round((westStart + westEnd) * 0.5);
  const eastMid = Math.round((eastStart + eastEnd) * 0.5);
  const landmarks = [
    // West City Landmarks
    [westMid - 6, northBoulevardGz - 3, 'lm_bamboo_tower', 0],
    [westMid + 10, northBoulevardGz - 4, 'lm_bamboo_tower', 0],
    [westMid - 18, northBoulevardGz - 3, 'lm_museum', 0],
    [westMid - 4, southBoulevardGz + 3, 'lm_ferris_wheel', 1],
    [westMid - 20, southBoulevardGz + 13, 'lm_stadium', 0],
    [westStart + 16, Math.round(getRiverCenterGz(westStart + 16, gs)), 'lm_cable_bridge', 0],
    // East Tech City Landmarks
    [eastMid - 4, northBoulevardGz - 3, 'lm_bamboo_tower', 0],
    [eastMid + 12, southBoulevardGz + 3, 'lm_bamboo_tower', 0],
    [eastMid - 14, southBoulevardGz + 3, 'lm_museum', 2],
    [eastStart + 14, northBoulevardGz - 3, 'lm_ferris_wheel', 1],
    [eastMid + 6, southBoulevardGz + 13, 'lm_stadium', 0],
    [eastEnd - 20, Math.round(getRiverCenterGz(eastEnd - 20, gs)), 'lm_cable_bridge', 0],
  ];
  for (const [gx, gz, type, rot] of landmarks) {
    addTile(gx, gz, type, 0, rot);
  }

  // 6. Populate West City (Harbor Metropolis) & East City (Skyline Tech City + Industrial Port)
  const resTypes = ['res_lv1', 'res_lv2', 'res_lv3'];
  const comTypes = ['com_lv1', 'com_lv2', 'com_lv3'];

  const populateCity = (cStart, cEnd, cMid, isEastCity) => {
    const populateBand = (zStart, zEnd, isNorth) => {
      for (let gx = cStart + 1; gx <= cEnd - 1; gx++) {
        for (let gz = zStart; gz <= zEnd; gz++) {
          if (occupied.has(`${gx},${gz}`)) continue;

          const r = hash2D(gx, gz);
          const r2 = hash2D(gx + 23, gz + 59);
          const distX = Math.abs(gx - cMid);
          const depth = isNorth ? northBoulevardGz - gz : gz - southBoulevardGz;
          const rot = Math.floor(r2 * 4);
          const variant = Math.floor(r * 3);

          // Organic breathing pockets (auto-populated with shade trees, night-market stalls & floodlights)
          if (r < 0.28) continue;

          // Waterfront fountain park promenade
          if (depth === 1 && r < 0.48) {
            addTile(gx, gz, 'park_fountain', 0, isNorth ? 0 : 2);
            continue;
          }

          // East City Far-East Heavy Industrial & Energy Port (5 distinct industrial facilities)
          if (isEastCity && gx > gs * 0.8) {
            if (r < 0.4) continue;
            let indType;
            if (depth <= 7 && r > 0.76) indType = 'ind_powerplant';
            else if (gx > gs * 0.86 && r > 0.56) indType = 'ind_refinery';
            else if (r > 0.68) indType = 'ind_steelmill';
            else if (r > 0.52) indType = 'ind_logistics';
            else indType = 'ind_factory';
            addTile(gx, gz, indType, 0, rot);
            continue;
          }

          // City Core Skyscraper CBD (West = Coastal Financial CBD, East = Futuristic Tech Hub)
          if (distX < 18 && depth <= 15) {
            if (r < 0.36) {
              addTile(gx, gz, 'park_fountain', 0, rot);
            } else {
              const tier = distX < 10 && depth <= 10 ? (r > 0.4 ? 2 : 1) : Math.floor(r2 * 3);
              addTile(gx, gz, comTypes[tier], variant, rot);
            }
            continue;
          }

          // Outer Garden Suburbs & Residential Terraces
          if (r < 0.36) continue;
          if (r > 0.91) {
            addTile(gx, gz, 'park_fountain', 0, rot);
          } else if (r > 0.82) {
            addTile(gx, gz, comTypes[r > 0.87 ? 1 : 0], variant, rot);
          } else {
            const tier = distX < 28 && r > 0.58 ? 2 : r > 0.45 ? 1 : 0;
            addTile(gx, gz, resTypes[tier], variant, rot);
          }
        }
      }
    };

    populateBand(northBoulevardGz - 25, northBoulevardGz - 1, true);
    populateBand(southBoulevardGz + 1, southBoulevardGz + 25, false);
  };

  populateCity(westStart, westEnd, westMid, false);
  populateCity(eastStart, eastEnd, eastMid, true);

  // Scenic Intercity Valley Rest-Stop Park along the expressway
  const valleyMid = Math.round((westEnd + eastStart) * 0.5);
  addTile(valleyMid - 2, northBoulevardGz - 2, 'park_fountain', 0, 0);
  addTile(valleyMid + 2, northBoulevardGz - 2, 'park_fountain', 0, 0);
  addTile(valleyMid, southBoulevardGz + 2, 'park_fountain', 0, 2);

  if (recordHistory && state.history) {
    state.history.beginBatch('載入雙城高鐵大都會');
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
