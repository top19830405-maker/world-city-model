import {
  boxPart,
  cylPart,
  conePart,
  addGableRoof,
  addBalcony,
  addACUnit,
  addRollingShutter,
  addWaterTank,
  addDryingRack,
  addCourtyardShrub,
  mergeOrNull,
} from './buildingUtils.js';

/**
 * Catalog of all 9 Residential Building models (Lv1..Lv3 x 3 variants).
 */
export const RESIDENTIAL_SPECS = Object.freeze({
  res_lv1_0: {
    id: 'res_lv1_0',
    baseType: 'res_lv1',
    variant: 0,
    level: 1,
    label: '紅磚斜頂透天',
    height: 1.95,
    wallPbr: 'nightWindows',
    description: 'Lv1 紅磚斜頂獨棟透天：一樓鐵捲門車庫、入口雨遮、二樓陽台欄杆、冷氣機與庭院樹叢',
  },
  res_lv1_1: {
    id: 'res_lv1_1',
    baseType: 'res_lv1',
    variant: 1,
    level: 1,
    label: '清水模連棟透天',
    height: 2.05,
    wallPbr: 'nightWindows',
    description: 'Lv1 日式清水模透天：錯層斜屋頂、木格柵陽台、雙開鐵捲門、太陽能板與庭院植栽',
  },
  res_lv1_2: {
    id: 'res_lv1_2',
    baseType: 'res_lv1',
    variant: 2,
    level: 1,
    label: '歐風雙拼別墅',
    height: 2.15,
    wallPbr: 'nightWindows',
    description: 'Lv1 歐風花園別墅：四坡紅瓦屋頂、煙囪、拱門雨遮、鍛鐵陽台、雙側冷氣機與前庭樹叢',
  },
  res_lv2_0: {
    id: 'res_lv2_0',
    baseType: 'res_lv2',
    variant: 0,
    level: 2,
    label: '騎樓中層公寓',
    height: 3.45,
    wallPbr: 'nightWindows',
    description: 'Lv2 經典騎樓公寓（5F）：柱廊騎樓、一樓鐵捲門、多層陽台欄杆、雨遮、冷氣機與屋頂水塔／曬衣架',
  },
  res_lv2_1: {
    id: 'res_lv2_1',
    baseType: 'res_lv2',
    variant: 1,
    level: 2,
    label: '現代簡約華廈',
    height: 3.85,
    wallPbr: 'nightWindows',
    description: 'Lv2 現代住宅華廈（6F）：石材迎賓大廳、玻璃陽台、遮陽雨遮、側牆冷氣機與屋頂太陽能水塔',
  },
  res_lv2_2: {
    id: 'res_lv2_2',
    baseType: 'res_lv2',
    variant: 2,
    level: 2,
    label: '階梯露台公寓',
    height: 3.6,
    wallPbr: 'nightWindows',
    description: 'Lv2 階梯退縮公寓（5F）：逐層退縮空中露台、紅磚腰帶、雨遮植栽、屋頂水塔與曬衣架',
  },
  res_lv3_0: {
    id: 'res_lv3_0',
    baseType: 'res_lv3',
    variant: 0,
    level: 3,
    label: '雙塔景觀住宅',
    height: 5.85,
    wallPbr: 'nightWindows',
    description: 'Lv3 高層景觀雙塔（11F）：挑高石材基座、車道鐵捲門、錯落陽台與避雷針航空紅燈',
  },
  res_lv3_1: {
    id: 'res_lv3_1',
    baseType: 'res_lv3',
    variant: 1,
    level: 3,
    label: '摩登玻璃陽台塔樓',
    height: 6.45,
    wallPbr: 'nightWindows',
    description: 'Lv3 摩登住宅塔樓（13F）：環繞遮陽翼、青藍玻璃陽台、退縮空中花園與發光冠頂',
  },
  res_lv3_2: {
    id: 'res_lv3_2',
    baseType: 'res_lv3',
    variant: 2,
    level: 3,
    label: '新古典冠頂豪宅',
    height: 6.3,
    wallPbr: 'nightWindows',
    description: 'Lv3 新古典豪宅塔樓（12F）：柱廊大廳、對稱雙凸陽台、腰帶線腳與金字塔冠頂避雷針',
  },
});

/**
 * Build merged 3-layer geometry ({ wallGeo, trimGeo, emisGeo }) for any of the 9
 * residential variants (Lv1..Lv3 x 3 variants). Every model has 10–18 architectural details.
 */
export function buildResidentialModelLayers(modelId) {
  const wallParts = [];
  const trimParts = [];
  const emisParts = [];

  switch (modelId) {
    // ======================== LV 1 (3 Variants) ========================
    case 'res_lv1_0': {
      // 1. Stone foundation plinth
      trimParts.push(boxPart(1.86, 0.16, 1.86, { y: 0.08, colorHex: 0x6f747c }));
      // 2. Main house volume (nightWindows)
      wallParts.push(boxPart(1.48, 1.24, 1.38, { y: 0.78, uvScale: { u: 1.48, v: 1.24 } }));
      // 3. Pitched terracotta gable roof
      addGableRoof(trimParts, { w: 1.56, d: 1.44, yBase: 1.4, height: 0.44, roofHex: 0x9b3c2d });
      // 4. Garage rolling shutter door
      addRollingShutter(trimParts, { x: -0.32, y: 0.36, z: 0.69, w: 0.56, h: 0.48 });
      // 5. Entrance rain awning + doorstep
      trimParts.push(boxPart(0.54, 0.05, 0.28, { x: 0.36, y: 0.68, z: 0.8, rx: 0.18, colorHex: 0x3b4d5e }));
      trimParts.push(boxPart(0.5, 0.08, 0.24, { x: 0.36, y: 0.18, z: 0.78, colorHex: 0xb6b2a8 }));
      // 6. Second-floor balcony + railing
      addBalcony(trimParts, { x: 0.26, y: 0.76, z: 0.78, w: 0.68, d: 0.24 });
      // 7. AC condenser unit
      addACUnit(trimParts, { x: -0.42, y: 0.96, z: 0.75 });
      // 8. Courtyard shrub planter
      addCourtyardShrub(trimParts, { x: 0.74, y: 0.14, z: 0.72, scale: 0.92 });
      // 9. Porch lantern (night emissive)
      emisParts.push(boxPart(0.08, 0.11, 0.08, { x: 0.62, y: 0.56, z: 0.74 }));
      break;
    }

    case 'res_lv1_1': {
      // 1. Dark slate plinth
      trimParts.push(boxPart(1.88, 0.14, 1.88, { y: 0.07, colorHex: 0x4b525c }));
      // 2. Stepped twin-volume townhouse
      wallParts.push(boxPart(1.56, 1.38, 1.32, { y: 0.83, uvScale: { u: 1.56, v: 1.38 } }));
      // 3. Modern mono-pitch standing-seam metal roof
      trimParts.push(boxPart(1.66, 0.08, 1.48, { y: 1.62, rx: 0.16, colorHex: 0x384350 }));
      // 4. Double-width rolling shutter
      addRollingShutter(trimParts, { x: 0, y: 0.35, z: 0.66, w: 0.96, h: 0.46, frameHex: 0x262d36, slatHex: 0x626b75 });
      // 5. Timber louver balcony
      addBalcony(trimParts, { x: -0.22, y: 0.82, z: 0.75, w: 0.86, d: 0.24, slabHex: 0x9b968e, railHex: 0x7c5438 });
      // 6. Cantilevered rain awning
      trimParts.push(boxPart(1.32, 0.05, 0.26, { y: 0.66, z: 0.78, colorHex: 0x2c3440 }));
      // 7. AC condenser + rooftop solar panel
      addACUnit(trimParts, { x: 0.52, y: 1.02, z: 0.72 });
      trimParts.push(boxPart(0.68, 0.05, 0.46, { x: 0.28, y: 1.72, z: -0.1, rx: 0.22, colorHex: 0x1e3a5f }));
      // 8. Courtyard shrubs
      addCourtyardShrub(trimParts, { x: -0.74, y: 0.12, z: 0.74, scale: 0.88 });
      // 9. Linear wall accent light
      emisParts.push(boxPart(0.05, 0.55, 0.05, { x: 0.76, y: 0.98, z: 0.68 }));
      break;
    }

    case 'res_lv1_2': {
      // 1. Limestone plinth
      trimParts.push(boxPart(1.88, 0.18, 1.88, { y: 0.09, colorHex: 0x9e988c }));
      // 2. Villa main block
      wallParts.push(boxPart(1.54, 1.28, 1.38, { y: 0.82, uvScale: { u: 1.54, v: 1.28 } }));
      // 3. Hip roof + brick chimney
      trimParts.push(conePart(1.16, 0.56, 4, { y: 1.74, ry: Math.PI * 0.25, colorHex: 0xa64935 }));
      trimParts.push(boxPart(0.18, 0.36, 0.18, { x: 0.44, y: 1.78, z: -0.22, colorHex: 0x7c362c }));
      // 4. Rolling shutter + arched entrance portico
      addRollingShutter(trimParts, { x: 0.36, y: 0.36, z: 0.69, w: 0.52, h: 0.46 });
      trimParts.push(boxPart(0.56, 0.08, 0.32, { x: -0.34, y: 0.68, z: 0.82, colorHex: 0xd6cfc2 }));
      // 5. Wrought-iron balcony
      addBalcony(trimParts, { x: -0.32, y: 0.8, z: 0.78, w: 0.64, d: 0.22, railHex: 0x1f252e });
      // 6. Dual AC units
      addACUnit(trimParts, { x: 0.78, y: 0.96, z: 0.2, ry: Math.PI * 0.5 });
      // 7. Twin courtyard shrubs
      addCourtyardShrub(trimParts, { x: -0.74, y: 0.16, z: 0.74, scale: 0.85 });
      addCourtyardShrub(trimParts, { x: 0.74, y: 0.16, z: 0.74, scale: 0.85 });
      // 8. Warm villa sconces
      emisParts.push(boxPart(0.08, 0.12, 0.08, { x: -0.58, y: 0.54, z: 0.74 }));
      emisParts.push(boxPart(0.08, 0.12, 0.08, { x: -0.1, y: 0.54, z: 0.74 }));
      break;
    }

    // ======================== LV 2 (3 Variants) ========================
    case 'res_lv2_0': {
      // 1. Arcade podium & 4 colonnade pillars
      trimParts.push(boxPart(1.9, 0.18, 1.9, { y: 0.09, colorHex: 0x6c7078 }));
      for (const px of [-0.74, -0.25, 0.25, 0.74]) {
        trimParts.push(boxPart(0.14, 0.64, 0.14, { x: px, y: 0.5, z: 0.76, colorHex: 0xa59f94 }));
      }
      // 2. Main 5-story apartment shaft
      wallParts.push(boxPart(1.66, 2.38, 1.56, { y: 1.98, uvScale: { u: 1.66, v: 2.38 } }));
      wallParts.push(boxPart(1.48, 0.64, 1.38, { y: 0.5, z: -0.09, uvScale: { u: 1.48, v: 1.0 } }));
      // 3. Ground floor rolling shutters
      addRollingShutter(trimParts, { x: -0.36, y: 0.42, z: 0.6, w: 0.58, h: 0.5 });
      addRollingShutter(trimParts, { x: 0.36, y: 0.42, z: 0.6, w: 0.58, h: 0.5 });
      // 4. Arcade rain awning
      trimParts.push(boxPart(1.74, 0.06, 0.26, { y: 0.86, z: 0.86, rx: 0.18, colorHex: 0x8f342c }));
      // 5. Three tiers of balconies
      for (const by of [1.46, 2.04, 2.62]) {
        addBalcony(trimParts, { x: 0.28, y: by, z: 0.86, w: 0.78, d: 0.22 });
      }
      // 6. AC units
      addACUnit(trimParts, { x: -0.54, y: 1.68, z: 0.83 });
      addACUnit(trimParts, { x: -0.54, y: 2.26, z: 0.83 });
      // 7. Parapet + rooftop water tank + drying rack
      trimParts.push(boxPart(1.74, 0.12, 1.64, { y: 3.22, colorHex: 0x8c929a }));
      addWaterTank(trimParts, { x: 0.38, y: 3.28, z: -0.24, radius: 0.18, height: 0.3 });
      addDryingRack(trimParts, { x: -0.36, y: 3.28, z: 0.18 });
      // 8. Courtyard shrub & arcade lights
      addCourtyardShrub(trimParts, { x: -0.78, y: 0.16, z: 0.8, scale: 0.78 });
      emisParts.push(boxPart(1.36, 0.05, 0.05, { y: 0.76, z: 0.72 }));
      break;
    }

    case 'res_lv2_1': {
      // 1. Dark granite lobby podium
      trimParts.push(boxPart(1.9, 0.2, 1.9, { y: 0.1, colorHex: 0x3f4652 }));
      // 2. 6-story modern apartment volume
      wallParts.push(boxPart(1.62, 3.06, 1.54, { y: 1.73, uvScale: { u: 1.62, v: 3.06 } }));
      // 3. Entrance glass canopy + rolling service shutter
      trimParts.push(boxPart(0.86, 0.06, 0.36, { x: -0.26, y: 0.72, z: 0.88, colorHex: 0x5ea8cc }));
      addRollingShutter(trimParts, { x: 0.44, y: 0.42, z: 0.77, w: 0.52, h: 0.48 });
      // 4. Four tiers of wide glass-rail balconies
      for (const by of [1.22, 1.78, 2.34, 2.9]) {
        addBalcony(trimParts, { x: -0.24, y: by, z: 0.85, w: 0.88, d: 0.22, slabHex: 0xd0d5dc, railHex: 0x4b7794 });
      }
      // 5. Horizontal sunshade fins & AC units
      addACUnit(trimParts, { x: 0.54, y: 1.46, z: 0.82 });
      addACUnit(trimParts, { x: 0.54, y: 2.02, z: 0.82 });
      addACUnit(trimParts, { x: 0.54, y: 2.58, z: 0.82 });
      // 6. Penthouse mechanical box + water tank + solar array
      trimParts.push(boxPart(1.7, 0.12, 1.62, { y: 3.3, colorHex: 0x626b76 }));
      trimParts.push(boxPart(0.76, 0.32, 0.66, { x: -0.32, y: 3.5, z: -0.2, colorHex: 0x4a5462 }));
      addWaterTank(trimParts, { x: 0.44, y: 3.36, z: -0.22, radius: 0.16, height: 0.28 });
      trimParts.push(boxPart(0.7, 0.04, 0.42, { x: 0.1, y: 3.44, z: 0.36, rx: 0.22, colorHex: 0x1d4ed8 }));
      // 7. Shrubs & vertical LED accent
      addCourtyardShrub(trimParts, { x: -0.76, y: 0.18, z: 0.78, scale: 0.8 });
      emisParts.push(boxPart(0.05, 2.6, 0.05, { x: 0.82, y: 1.9, z: 0.78 }));
      break;
    }

    case 'res_lv2_2': {
      // 1. Stone base + courtyard shrubs
      trimParts.push(boxPart(1.9, 0.18, 1.9, { y: 0.09, colorHex: 0x7b7870 }));
      addCourtyardShrub(trimParts, { x: -0.74, y: 0.16, z: 0.76, scale: 0.85 });
      addCourtyardShrub(trimParts, { x: 0.74, y: 0.16, z: 0.76, scale: 0.85 });
      // 2. Terraced stepped-back apartment massing (3 tiers)
      wallParts.push(boxPart(1.68, 1.05, 1.62, { y: 0.7, uvScale: { u: 1.68, v: 1.05 } }));
      wallParts.push(boxPart(1.52, 0.98, 1.36, { y: 1.71, z: -0.1, uvScale: { u: 1.52, v: 0.98 } }));
      wallParts.push(boxPart(1.32, 0.92, 1.08, { y: 2.66, z: -0.22, uvScale: { u: 1.32, v: 0.92 } }));
      // 3. Terracotta belt courses & terrace railings
      addBalcony(trimParts, { x: 0, y: 1.24, z: 0.68, w: 1.46, d: 0.24, slabHex: 0xb05a46 });
      addBalcony(trimParts, { x: 0, y: 2.2, z: 0.44, w: 1.28, d: 0.24, slabHex: 0xb05a46 });
      // 4. Ground rolling shutter & rain canopy
      addRollingShutter(trimParts, { x: 0, y: 0.4, z: 0.81, w: 0.72, h: 0.48 });
      trimParts.push(boxPart(1.06, 0.05, 0.28, { y: 0.76, z: 0.88, rx: 0.16, colorHex: 0x3b4856 }));
      // 5. AC units & rooftop water tank + drying rack
      addACUnit(trimParts, { x: -0.62, y: 1.64, z: 0.62 });
      addACUnit(trimParts, { x: 0.52, y: 2.58, z: 0.36 });
      addWaterTank(trimParts, { x: 0.32, y: 3.12, z: -0.34, radius: 0.16, height: 0.26 });
      addDryingRack(trimParts, { x: -0.28, y: 3.12, z: -0.16 });
      // 6. Terrace step lights
      emisParts.push(boxPart(1.2, 0.04, 0.04, { y: 1.28, z: 0.8 }));
      emisParts.push(boxPart(1.0, 0.04, 0.04, { y: 2.24, z: 0.56 }));
      break;
    }

    // ======================== LV 3 (3 Variants) ========================
    case 'res_lv3_0': {
      // 1. Two-tier granite podium + driveway rolling shutter + lobby canopy
      trimParts.push(boxPart(1.92, 0.28, 1.92, { y: 0.14, colorHex: 0x454b54 }));
      addRollingShutter(trimParts, { x: -0.42, y: 0.44, z: 0.82, w: 0.64, h: 0.5 });
      trimParts.push(boxPart(0.84, 0.06, 0.38, { x: 0.34, y: 0.78, z: 0.94, colorHex: 0x2c3848 }));
      // 2. Twin-wing high-rise residential tower (11F)
      wallParts.push(boxPart(1.64, 4.95, 1.48, { y: 2.75, uvScale: { u: 1.64, v: 4.95 } }));
      // 3. Vertical architectural fins
      trimParts.push(boxPart(0.12, 5.0, 1.56, { x: -0.82, y: 2.76, colorHex: 0x626b78 }));
      trimParts.push(boxPart(0.12, 5.0, 1.56, { x: 0.82, y: 2.76, colorHex: 0x626b78 }));
      // 4. Staggered balconies across 6 levels
      for (let i = 0; i < 6; i++) {
        const by = 1.25 + i * 0.68;
        const bx = i % 2 === 0 ? -0.34 : 0.34;
        addBalcony(trimParts, { x: bx, y: by, z: 0.82, w: 0.72, d: 0.22 });
        addACUnit(trimParts, { x: -bx, y: by + 0.2, z: 0.79 });
      }
      // 5. Roof mechanical crown + dual water tanks + lightning rod
      trimParts.push(boxPart(1.74, 0.18, 1.58, { y: 5.3, colorHex: 0x4f5866 }));
      trimParts.push(boxPart(0.92, 0.36, 0.82, { x: -0.2, y: 5.56, z: -0.15, colorHex: 0x3b434f }));
      addWaterTank(trimParts, { x: 0.45, y: 5.38, z: -0.24, radius: 0.17, height: 0.32 });
      trimParts.push(cylPart(0.02, 0.035, 0.64, 6, { x: -0.2, y: 6.02, z: -0.15, colorHex: 0x94a3b8 }));
      // 6. Shrubs + crown beacon
      addCourtyardShrub(trimParts, { x: 0.74, y: 0.26, z: 0.8, scale: 0.82 });
      emisParts.push(cylPart(0.045, 0.045, 0.08, 8, { x: -0.2, y: 6.36, z: -0.15 }));
      emisParts.push(boxPart(1.76, 0.05, 1.6, { y: 5.22 }));
      break;
    }

    case 'res_lv3_1': {
      // 1. Podium + glass entrance canopy + rolling shutter
      trimParts.push(boxPart(1.92, 0.26, 1.92, { y: 0.13, colorHex: 0x303844 }));
      trimParts.push(boxPart(1.16, 0.06, 0.4, { y: 0.76, z: 0.96, colorHex: 0x52a8d8 }));
      addRollingShutter(trimParts, { x: 0.46, y: 0.42, z: 0.8, w: 0.52, h: 0.48 });
      // 2. Tall slender tower (13F) + stepped upper penthouse
      wallParts.push(boxPart(1.56, 5.25, 1.46, { y: 2.88, uvScale: { u: 1.56, v: 5.25 } }));
      wallParts.push(boxPart(1.12, 0.88, 1.06, { y: 5.88, z: -0.1, uvScale: { u: 1.12, v: 0.9 } }));
      // 3. Wraparound sky-blue glass balconies + horizontal eyebrow fins
      for (let i = 0; i < 6; i++) {
        const by = 1.2 + i * 0.72;
        addBalcony(trimParts, { x: 0, y: by, z: 0.82, w: 1.32, d: 0.22, slabHex: 0xd8dee6, railHex: 0x38bdf8 });
        if (i % 2 === 1) {
          addACUnit(trimParts, { x: -0.82, y: by + 0.18, z: 0.2, ry: -Math.PI * 0.5 });
        }
      }
      // 4. Rooftop sky garden planters + dual water tanks + spire
      addCourtyardShrub(trimParts, { x: 0.56, y: 5.5, z: 0.5, scale: 0.75 });
      addCourtyardShrub(trimParts, { x: -0.56, y: 5.5, z: 0.5, scale: 0.75 });
      addWaterTank(trimParts, { x: 0.26, y: 6.32, z: -0.15, radius: 0.15, height: 0.26 });
      trimParts.push(boxPart(1.22, 0.12, 1.16, { y: 6.36, z: -0.1, colorHex: 0x3c4858 }));
      // 5. Glowing sky-crown halo
      emisParts.push(boxPart(1.26, 0.06, 1.2, { y: 6.32, z: -0.1 }));
      break;
    }

    case 'res_lv3_2': {
      // 1. Neoclassical colonnade podium
      trimParts.push(boxPart(1.92, 0.3, 1.92, { y: 0.15, colorHex: 0x8e887e }));
      for (const px of [-0.72, -0.24, 0.24, 0.72]) {
        trimParts.push(cylPart(0.08, 0.095, 0.68, 8, { x: px, y: 0.64, z: 0.82, colorHex: 0xd6d0c4 }));
      }
      addRollingShutter(trimParts, { x: -0.36, y: 0.46, z: 0.72, w: 0.56, h: 0.48 });
      // 2. Main 12-story tower shaft
      wallParts.push(boxPart(1.62, 4.95, 1.5, { y: 2.78, uvScale: { u: 1.62, v: 4.95 } }));
      // 3. Classical cornice belt courses + symmetric twin balconies
      for (const by of [1.45, 2.75, 4.05]) {
        trimParts.push(boxPart(1.74, 0.08, 1.62, { y: by, colorHex: 0xcfc8bc }));
        addBalcony(trimParts, { x: -0.36, y: by + 0.08, z: 0.84, w: 0.54, d: 0.2, slabHex: 0xdad4c8, railHex: 0x2a3038 });
        addBalcony(trimParts, { x: 0.36, y: by + 0.08, z: 0.84, w: 0.54, d: 0.2, slabHex: 0xdad4c8, railHex: 0x2a3038 });
      }
      addACUnit(trimParts, { x: 0, y: 2.1, z: 0.8 });
      addACUnit(trimParts, { x: 0, y: 3.4, z: 0.8 });
      // 4. Stepped neoclassical pyramid crown + spire + water tank
      trimParts.push(boxPart(1.72, 0.16, 1.6, { y: 5.32, colorHex: 0xbcb5a8 }));
      trimParts.push(conePart(0.95, 0.68, 4, { y: 5.74, ry: Math.PI * 0.25, colorHex: 0x4b5c6e }));
      trimParts.push(cylPart(0.02, 0.035, 0.46, 6, { y: 6.22, colorHex: 0xd1d5db }));
      addWaterTank(trimParts, { x: 0.46, y: 5.4, z: -0.42, radius: 0.14, height: 0.24 });
      // 5. Spire beacon & lobby lantern glow
      emisParts.push(cylPart(0.045, 0.045, 0.08, 8, { y: 6.48 }));
      emisParts.push(boxPart(0.9, 0.05, 0.05, { y: 0.92, z: 0.84 }));
      break;
    }

    default:
      wallParts.push(boxPart(1.5, 1.5, 1.5, { y: 0.75, uvScale: { u: 1.5, v: 1.5 } }));
      break;
  }

  return {
    wallGeo: mergeOrNull(wallParts),
    trimGeo: mergeOrNull(trimParts),
    emisGeo: mergeOrNull(emisParts),
  };
}
