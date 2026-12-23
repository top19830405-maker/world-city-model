import { PBR_PALETTE_MAP } from './gridInteraction.js';

/**
 * Day 15: Flagship Metropolis preset layout.
 * Populates a dense, scenic 48x48 riverfront city featuring dual cross-river
 * avenues & bridges, an elevated metro corridor with 3 stations, all 5
 * signature landmarks, neon commercial downtown, Lv1-Lv3 residential
 * neighborhoods, industrial port, and waterfront fountain parks.
 */
export function loadFlagshipCity(state, { recordHistory = true } = {}) {
  if (!state) return 0;

  // Dynamically locate the primary north-shore buildable row around gz = 18..22
  let northBoulevardGz = 19;
  for (let gz = 25; gz >= 13; gz--) {
    let allLand = true;
    for (let gx = 12; gx <= 34; gx++) {
      const t = state.getTile(gx, gz);
      const back = state.getTile(gx, gz - 1);
      if (!t || t.terrain !== 'land' || !back || back.terrain !== 'land') {
        allLand = false;
        break;
      }
    }
    if (allLand) {
      northBoulevardGz = gz;
      break;
    }
  }

  // Dynamically locate primary south-shore buildable row around gz = 29..32
  let southBoulevardGz = 30;
  for (let gz = 26; gz <= 36; gz++) {
    let allLand = true;
    for (let gx = 12; gx <= 34; gx++) {
      const t = state.getTile(gx, gz);
      const back = state.getTile(gx, gz + 1);
      if (!t || t.terrain !== 'land' || !back || back.terrain !== 'land') {
        allLand = false;
        break;
      }
    }
    if (allLand) {
      southBoulevardGz = gz;
      break;
    }
  }

  const placements = [];
  const occupied = new Set();
  const addTile = (gx, gz, type, variant = 0, rotation = 0) => {
    const key = `${gx},${gz}`;
    if (occupied.has(key)) return;
    occupied.add(key);
    placements.push({ gx, gz, type, variant, rotation });
  };

  // 1. Primary East-West Avenues (North & South banks)
  for (let gx = 10; gx <= 36; gx++) {
    addTile(gx, northBoulevardGz, 'road');
    addTile(gx, northBoulevardGz - 5, 'road');
    addTile(gx, southBoulevardGz, 'road');
    addTile(gx, southBoulevardGz + 5, 'road');
  }

  // 2. Dual North-South Cross-River Avenues (auto-spawns 2 multi-span Cross-River Bridges!)
  for (let gz = northBoulevardGz - 5; gz <= southBoulevardGz + 5; gz++) {
    addTile(17, gz, 'road');
    addTile(29, gz, 'road');
  }

  // Secondary cross-streets on north and south banks
  for (let gz = northBoulevardGz - 5; gz <= northBoulevardGz; gz++) {
    addTile(11, gz, 'road');
    addTile(23, gz, 'road');
    addTile(35, gz, 'road');
  }
  for (let gz = southBoulevardGz; gz <= southBoulevardGz + 5; gz++) {
    addTile(11, gz, 'road');
    addTile(23, gz, 'road');
    addTile(35, gz, 'road');
  }

  // 3. Elevated Metro Line spanning the river at gx = 26 with 3 stations
  for (let gz = northBoulevardGz - 6; gz <= southBoulevardGz + 5; gz++) {
    const isStation =
      gz === northBoulevardGz - 2 || gz === southBoulevardGz + 2 || gz === northBoulevardGz - 6;
    addTile(26, gz, isStation ? 'metro_station' : 'metro_rail', 0, 0);
  }

  // 4. Five Signature Landmarks framing the skyline & riverfront
  addTile(21, northBoulevardGz - 2, 'lm_bamboo_tower', 0, 0);
  addTile(15, northBoulevardGz - 2, 'lm_museum', 0, 0);
  addTile(20, southBoulevardGz + 2, 'lm_ferris_wheel', 0, 1);
  addTile(14, southBoulevardGz + 2, 'lm_stadium', 0, 0);
  addTile(13, 24, 'lm_cable_bridge', 0, 0);

  // 5. Neon Commercial Downtown (North & South waterfront plazas)
  const commercialSpots = [
    [22, northBoulevardGz - 1, 'com_lv3', 0, 0],
    [24, northBoulevardGz - 1, 'com_lv3', 1, 0],
    [25, northBoulevardGz - 1, 'com_lv2', 0, 0],
    [22, northBoulevardGz - 2, 'com_lv2', 1, 0],
    [24, northBoulevardGz - 2, 'com_lv3', 0, 0],
    [25, northBoulevardGz - 2, 'com_lv1', 0, 0],
    [20, northBoulevardGz - 1, 'com_lv2', 0, 0],
    [19, northBoulevardGz - 1, 'com_lv1', 1, 0],
    [24, southBoulevardGz + 1, 'com_lv3', 0, 2],
    [25, southBoulevardGz + 1, 'com_lv2', 1, 2],
    [22, southBoulevardGz + 1, 'com_lv2', 0, 2],
    [24, southBoulevardGz + 2, 'com_lv3', 1, 2],
    [25, southBoulevardGz + 2, 'com_lv1', 0, 2],
  ];
  for (const [gx, gz, type, variant, rot] of commercialSpots) {
    addTile(gx, gz, type, variant, rot);
  }

  // 6. Waterfront Fountain Parks & Civic Plazas
  const parkSpots = [
    [18, northBoulevardGz - 1, 0],
    [21, northBoulevardGz - 1, 0],
    [27, northBoulevardGz - 1, 0],
    [18, southBoulevardGz + 1, 2],
    [21, southBoulevardGz + 1, 2],
    [27, southBoulevardGz + 1, 2],
    [19, northBoulevardGz - 3, 0],
    [27, southBoulevardGz + 3, 2],
  ];
  for (const [gx, gz, rot] of parkSpots) {
    addTile(gx, gz, 'park_fountain', 0, rot);
  }

  // 7. Residential Neighborhoods (Lv1 cottages, Lv2 apartments, Lv3 towers)
  const resTypes = ['res_lv1', 'res_lv2', 'res_lv3'];
  for (let gx = 12; gx <= 16; gx++) {
    for (let gz = northBoulevardGz - 4; gz <= northBoulevardGz - 1; gz++) {
      const idx = (gx + gz) % 3;
      addTile(gx, gz, resTypes[idx], (gx * 2 + gz) % 3, 0);
    }
  }
  for (let gx = 18; gx <= 28; gx++) {
    for (let gz = northBoulevardGz - 4; gz <= northBoulevardGz - 3; gz++) {
      const idx = (gx + gz + 1) % 3;
      addTile(gx, gz, resTypes[idx], (gx + gz) % 3, 0);
    }
  }
  for (let gx = 24; gx <= 34; gx++) {
    for (let gz = southBoulevardGz + 3; gz <= southBoulevardGz + 4; gz++) {
      const idx = (gx + gz) % 3;
      addTile(gx, gz, resTypes[idx], (gx + gz * 2) % 3, 2);
    }
  }

  // 8. East-Bank Industrial Port & Logistics Hub
  const industrialSpots = [
    [30, northBoulevardGz - 1, 'ind_factory', 0, 0],
    [31, northBoulevardGz - 1, 'ind_logistics', 0, 0],
    [32, northBoulevardGz - 1, 'ind_factory', 0, 0],
    [33, northBoulevardGz - 1, 'ind_logistics', 0, 0],
    [30, northBoulevardGz - 2, 'ind_logistics', 0, 0],
    [31, northBoulevardGz - 2, 'ind_factory', 0, 0],
    [32, northBoulevardGz - 2, 'ind_logistics', 0, 0],
    [30, southBoulevardGz + 1, 'ind_factory', 0, 2],
    [31, southBoulevardGz + 1, 'ind_logistics', 0, 2],
    [32, southBoulevardGz + 1, 'ind_factory', 0, 2],
    [33, southBoulevardGz + 1, 'ind_logistics', 0, 2],
  ];
  for (const [gx, gz, type, variant, rot] of industrialSpots) {
    addTile(gx, gz, type, variant, rot);
  }

  // 9. Day 20 Flagship 2.0 West-Bank Hillside Residences & South Waterfront Promenade
  for (let gx = 8; gx <= 10; gx++) {
    for (let gz = northBoulevardGz - 4; gz <= northBoulevardGz - 1; gz++) {
      addTile(gx, gz, resTypes[(gx + gz) % 3], (gx + gz) % 3, 1);
    }
    for (let gz = southBoulevardGz + 1; gz <= southBoulevardGz + 4; gz++) {
      addTile(gx, gz, resTypes[(gx + gz + 2) % 3], (gx * 2 + gz) % 3, 3);
    }
  }
  addTile(34, northBoulevardGz - 3, 'park_fountain', 0, 0);
  addTile(34, southBoulevardGz + 2, 'park_fountain', 0, 2);

  if (recordHistory && state.history) {
    state.history.beginBatch('載入旗艦繁華都會');
  }

  // Clear existing tiles first so layout is clean and consistent
  for (let gz = 0; gz < state.gridSize; gz++) {
    for (let gx = 0; gx < state.gridSize; gx++) {
      const tile = state.getTile(gx, gz);
      if (tile && tile.content) {
        const prev = { ...tile.content };
        state.clearTileContent(gx, gz);
        if (recordHistory && state.history) {
          state.history.recordInBatch(gx, gz, prev, null);
        }
      }
    }
  }

  let placedCount = 0;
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
    state.setTileContent(p.gx, p.gz, next);
    if (recordHistory && state.history) {
      state.history.recordInBatch(p.gx, p.gz, before, next);
    }
    placedCount++;
  }

  if (recordHistory && state.history) {
    state.history.commitBatch();
  }

  return placedCount;
}
