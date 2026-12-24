import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAND_LEVEL, gridToWorld, worldToGrid } from './terrain.js';
import { TOOL_TYPES } from '../core/state.js';

/**
 * Day 2 Build Palette — 6 architectural prototype modules showcasing every
 * pure Canvas2D procedural PBR material set. Every module consists of 10–14
 * distinct architectural geometric parts batched into InstancedMesh pools
 * (2–3 Draw Calls per module type regardless of how many tiles are placed).
 */
export const PBR_PALETTE_ITEMS = Object.freeze([
  {
    id: 'road',
    pbrKey: 'asphalt',
    pbrOptions: { marked: true },
    allowWater: true,
    isRoadSystem: true,
    label: '自動道路／跨河橋',
    shortLabel: '道路/橋梁',
    height: 0.3,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '4向自動拼接直線/轉角/T字/十字路口（含斑馬線、路燈、紅綠燈），跨越河面自動生成跨河大橋',
    partsCount: 16,
  },
  {
    id: 'res_lv1',
    pbrKey: 'nightWindows',
    pbrOptions: { occupancy: 0.65 },
    isBuildingSystem: true,
    supportsVariants: true,
    label: '住宅 Lv1（透天別墅）',
    shortLabel: '住宅 Lv1',
    height: 2.1,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '3 種獨棟／連棟透天別墅變體：斜屋頂瓦片、一樓鐵捲門、陽台欄杆、冷氣機、雨遮與庭院樹叢',
    partsCount: 11,
  },
  {
    id: 'res_lv2',
    pbrKey: 'nightWindows',
    pbrOptions: { occupancy: 0.65 },
    isBuildingSystem: true,
    supportsVariants: true,
    label: '住宅 Lv2（中層公寓）',
    shortLabel: '住宅 Lv2',
    height: 3.7,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '3 種 5～6 層公寓華廈變體：騎樓柱廊、鐵捲門、多層陽台、冷氣機、屋頂水塔與曬衣架',
    partsCount: 14,
  },
  {
    id: 'res_lv3',
    pbrKey: 'nightWindows',
    pbrOptions: { occupancy: 0.65 },
    isBuildingSystem: true,
    supportsVariants: true,
    label: '住宅 Lv3（景觀塔樓）',
    shortLabel: '住宅 Lv3',
    height: 6.3,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '3 種 11～13 層高層住宅塔樓變體：柱廊基座、交錯玻璃陽台、空中花園與避雷針航空紅燈',
    partsCount: 16,
  },
  {
    id: 'com_lv1',
    pbrKey: 'curtainGlass',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '商辦 Lv1（咖啡商舖）',
    shortLabel: '商辦 Lv1',
    height: 2.35,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '街角咖啡商舖：花崗岩騎樓、條紋遮陽棚、露天遮陽傘座與立體發光霓虹招牌',
    partsCount: 12,
  },
  {
    id: 'com_lv2',
    pbrKey: 'curtainGlass',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '商辦 Lv2（百貨商辦）',
    shortLabel: '商辦 Lv2',
    height: 4.35,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '6 層商辦百貨：玻璃雨遮、遮陽傘廣場、高反光帷幕、立體霓虹招牌與屋頂動態 LED 看板',
    partsCount: 15,
  },
  {
    id: 'com_lv3',
    pbrKey: 'curtainGlass',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '商辦 Lv3（摩天商辦）',
    shortLabel: '商辦 Lv3',
    height: 6.95,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '14 層旗艦摩天商辦：三段退縮玻璃帷幕、巨柱鰭板、霓虹招牌、頂冠光環與屋頂動態 LED 看板',
    partsCount: 18,
  },
  {
    id: 'ind_factory',
    pbrKey: 'concrete',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '工業廠房（排煙／太陽能）',
    shortLabel: '工業廠房',
    height: 3.1,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '鋸齒採光廠房：屋頂太陽能板、紅白警示煙囪（動態煙霧粒子）與雙卸貨鐵捲門',
    partsCount: 14,
  },
  {
    id: 'ind_logistics',
    pbrKey: 'concrete',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '儲油槽與貨櫃場',
    shortLabel: '儲油貨櫃',
    height: 2.35,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '物流儲運場：雙銀白金屬儲油槽、彩色貨櫃堆疊、黃色龍門吊架與夜間投光燈',
    partsCount: 12,
  },
  {
    id: 'ind_powerplant',
    pbrKey: 'concrete',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '雙塔火力發電廠',
    shortLabel: '發電廠',
    height: 4.1,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '大型能源設施：雙座雙曲線冷卻水塔、渦輪機組廠房、高壓變電站與航空警示燈',
    partsCount: 14,
  },
  {
    id: 'ind_refinery',
    pbrKey: 'concrete',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '石化精煉廠',
    shortLabel: '煉油廠',
    height: 4.2,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '高精細煉油廠：球型 LPG 儲氣槽、多層維修環廊蒸餾塔、高架管廊與燃燒塔火炬',
    partsCount: 16,
  },
  {
    id: 'ind_steelmill',
    pbrKey: 'concrete',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '重工煉鋼廠',
    shortLabel: '煉鋼廠',
    height: 3.9,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '重型冶金廠：深鋼高爐廠房、斜向礦砂輸送棧橋、雙聯煙囪與夜間熔爐暖橘光帶',
    partsCount: 14,
  },
  {
    id: 'metro_rail',
    pbrKey: 'concrete',
    pbrOptions: {},
    allowWater: true,
    isRoadSystem: true,
    label: '高架捷運軌道',
    shortLabel: '高架捷運',
    height: 2.8,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '自動拼接彎道／跨河高架軌道（混凝土橋墩＋軌道護牆），連接兩站後列車自動巡迴行駛',
    partsCount: 10,
  },
  {
    id: 'metro_station',
    pbrKey: 'curtainGlass',
    pbrOptions: {},
    allowWater: true,
    isRoadSystem: true,
    label: '高架捷運車站',
    shortLabel: '捷運車站',
    height: 3.6,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '高架捷運站台：雙側候車月台、藍玻頂棚、階梯塔與夜間發光導引燈條（列車進站停靠）',
    partsCount: 12,
  },
  {
    id: 'lm_bamboo_tower',
    pbrKey: 'curtainGlass',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '地標：竹節摩天塔',
    shortLabel: '竹節高塔',
    height: 11.5,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '8 段外擴斗狀竹節玻璃塔身、高空觀景台與頂端規律閃爍紅光避雷針',
    partsCount: 28,
  },
  {
    id: 'lm_ferris_wheel',
    pbrKey: 'curtainGlass',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '地標：巨型摩天輪',
    shortLabel: '摩天輪',
    height: 7.4,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '雙 A 字鋼構塔架、16 座彩色座艙持續旋轉，夜間輪環綻放漸層霓虹光',
    partsCount: 38,
  },
  {
    id: 'lm_stadium',
    pbrKey: 'concrete',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '地標：圓頂棒球場',
    shortLabel: '棒球場',
    height: 4.5,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '紅土內野與翠綠草皮、環形看台、半罩屋頂與 4 座夜間強力投射燈光柱',
    partsCount: 22,
  },
  {
    id: 'lm_museum',
    pbrKey: 'concrete',
    pbrOptions: {},
    isBuildingSystem: true,
    label: '地標：現代美術館',
    shortLabel: '美術館',
    height: 3.6,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '鏡面水景廣場、懸挑清水模幾何量體、斜切玻璃中庭與戶外紅鋼雕塑',
    partsCount: 14,
  },
  {
    id: 'lm_cable_bridge',
    pbrKey: 'asphalt',
    pbrOptions: { marked: true },
    allowWater: true,
    isBuildingSystem: true,
    label: '地標：斜張景觀大橋',
    shortLabel: '斜張大橋',
    height: 6.2,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '雙座人字形高塔、16 條對稱扇形斜張鋼纜、橋面車道與夜間橋塔洗牆燈',
    partsCount: 26,
  },
  {
    id: 'park_fountain',
    pbrKey: 'sidewalk',
    pbrOptions: { tactileStrip: false },
    isRoadSystem: true,
    label: '公園噴水池廣場',
    shortLabel: '噴水公園',
    height: 0.9,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '花崗岩廣場、動態噴水池水花粒子、公園長椅、樹叢與夜間水池微光',
    partsCount: 11,
  },
  {
    id: 'pbr_asphalt',
    pbrKey: 'asphalt',
    pbrOptions: { marked: true },
    label: '柏油路面',
    shortLabel: '柏油路',
    height: 0.24,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '分層瀝青路基、花崗岩路緣石、排水格柵、反光貓眼與人孔蓋（暴雨濕滑反光）',
    partsCount: 11,
  },
  {
    id: 'pbr_sidewalk',
    pbrKey: 'sidewalk',
    pbrOptions: { tactileStrip: true },
    label: '人行道磚',
    shortLabel: '人行道',
    height: 0.58,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '階梯式花崗岩地磚廣場、導盲黃磚、夜間微光矮柱燈、石椅與排水飾蓋',
    partsCount: 12,
  },
  {
    id: 'pbr_brick',
    pbrKey: 'brick',
    pbrOptions: {},
    label: '紅磚騎樓',
    shortLabel: '紅磚',
    height: 2.15,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '石造基座、窯燒紅磚立面、雨遮棚架、凸窗台線腳、冷氣室外機、排水管與壁燈',
    partsCount: 13,
  },
  {
    id: 'pbr_concrete',
    pbrKey: 'concrete',
    pbrOptions: {},
    label: '清水水泥',
    shortLabel: '清水模',
    height: 2.55,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '清水模拉桿孔外牆、懸挑遮陽板、凹槽落地窗、女兒牆、屋頂水塔與線性洗牆燈',
    partsCount: 12,
  },
  {
    id: 'pbr_glass',
    pbrKey: 'curtainGlass',
    pbrOptions: {},
    label: '玻璃帷幕',
    shortLabel: '玻璃帷幕',
    description: '花崗岩基座、陽極鋁轉角柱、反光玻璃帷幕、水平遮陽鰭板、玻璃雨遮與機房冠頂',
    height: 3.35,
    uvTileU: 2.0,
    uvTileV: 2.0,
    partsCount: 13,
  },
  {
    id: 'pbr_night_windows',
    pbrKey: 'nightWindows',
    pbrOptions: { occupancy: 0.65 },
    label: '夜景錯峰窗格',
    shortLabel: '夜景窗格',
    height: 3.55,
    uvTileU: 2.0,
    uvTileV: 2.0,
    description: '多層錯峰點燈窗格、三層陽台欄杆、冷氣機組、屋頂空調塔與發光天台招牌框',
    partsCount: 14,
  },
]);

export const PBR_PALETTE_MAP = Object.freeze(
  Object.fromEntries(PBR_PALETTE_ITEMS.map((item) => [item.id, item]))
);

const MAX_INSTANCES_PER_TYPE = 512;

/**
 * Normalize a BufferGeometry for safe mergeGeometries():
 * converts to non-indexed, guarantees position/normal/uv, applies optional transform
 * and optional flat vertex color.
 */
function normalizeGeo(rawGeo, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, colorHex = null, uvScale = null } = {}) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (rawGeo !== geo) rawGeo.dispose();

  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }

  // Remap UVs based on local box faces before translation/rotation so bricks & windows stay upright
  if (uvScale && geo.attributes.uv) {
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const uv = geo.attributes.uv;
    geo.computeBoundingBox();
    const minY = geo.boundingBox ? geo.boundingBox.min.y : 0;
    const su = uvScale.u || 2.0;
    const sv = uvScale.v || 2.0;

    for (let i = 0; i < pos.count; i++) {
      const nx = Math.abs(norm.getX(i));
      const ny = Math.abs(norm.getY(i));
      const px = pos.getX(i);
      const py = pos.getY(i) - minY;
      const pz = pos.getZ(i);
      if (nx > 0.5) {
        uv.setXY(i, pz / su + 0.5, py / sv);
      } else if (ny > 0.5) {
        uv.setXY(i, px / su + 0.5, pz / sv + 0.5);
      } else {
        uv.setXY(i, px / su + 0.5, py / sv);
      }
    }
    uv.needsUpdate = true;
  }

  if (rx !== 0) geo.rotateX(rx);
  if (ry !== 0) geo.rotateY(ry);
  if (rz !== 0) geo.rotateZ(rz);
  if (x !== 0 || y !== 0 || z !== 0) geo.translate(x, y, z);

  // Strip stray attributes so mergeGeometries never mismatches
  const allowed = colorHex !== null ? ['position', 'normal', 'uv', 'color'] : ['position', 'normal', 'uv'];
  for (const key of Object.keys(geo.attributes)) {
    if (!allowed.includes(key)) {
      geo.deleteAttribute(key);
    }
  }

  if (colorHex !== null) {
    const col = new THREE.Color(colorHex);
    const count = geo.attributes.position.count;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = col.r;
      arr[i * 3 + 1] = col.g;
      arr[i * 3 + 2] = col.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  }

  return geo;
}

function boxPart(w, h, d, opts = {}) {
  return normalizeGeo(new THREE.BoxGeometry(w, h, d), opts);
}

function cylPart(rt, rb, h, segs, opts = {}) {
  return normalizeGeo(new THREE.CylinderGeometry(rt, rb, h, segs), opts);
}

function mergeOrNull(parts) {
  if (!parts || parts.length === 0) return null;
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

/**
 * Construct detailed multi-part architectural geometry layers (hero PBR, trim/metal/stone,
 * and night-emissive glow) for each of the 6 Day 2 procedural PBR sample modules.
 * Front face orientation at rotation=0 points toward +Z.
 */
function buildModuleGeometryLayers(itemId) {
  const heroParts = [];
  const trimParts = [];
  const emisParts = [];

  switch (itemId) {
    case 'pbr_asphalt': {
      // 1. Sub-base concrete apron curb
      trimParts.push(boxPart(1.98, 0.08, 1.98, { y: 0.04, colorHex: 0x626973 }));
      // 2. Main asphalt road deck (hero PBR)
      heroParts.push(boxPart(1.62, 0.09, 1.96, { y: 0.075, uvScale: { u: 1.62, v: 1.96 } }));
      // 3-4. Raised left/right granite curbs
      trimParts.push(boxPart(0.18, 0.14, 1.96, { x: -0.9, y: 0.07, colorHex: 0xb0b7c0 }));
      trimParts.push(boxPart(0.18, 0.14, 1.96, { x: 0.9, y: 0.07, colorHex: 0xb0b7c0 }));
      // 5-6. Storm drain iron grates along curb gutters
      trimParts.push(boxPart(0.16, 0.025, 0.44, { x: -0.71, y: 0.122, colorHex: 0x2b313a }));
      trimParts.push(boxPart(0.16, 0.025, 0.44, { x: 0.71, y: 0.122, colorHex: 0x2b313a }));
      // 7. Cast-iron manhole cover ring
      trimParts.push(cylPart(0.19, 0.2, 0.02, 12, { x: 0.34, y: 0.126, z: -0.35, colorHex: 0x3a404a }));
      trimParts.push(cylPart(0.15, 0.15, 0.026, 10, { x: 0.34, y: 0.128, z: -0.35, colorHex: 0x282d35 }));
      // 8-9. Wheel stop / corner bollard caps
      trimParts.push(boxPart(0.08, 0.18, 0.08, { x: -0.9, y: 0.19, z: 0.85, colorHex: 0x3b4452 }));
      trimParts.push(boxPart(0.08, 0.18, 0.08, { x: 0.9, y: 0.19, z: 0.85, colorHex: 0x3b4452 }));
      // 10-11. Amber cat-eye lane reflector studs (night emissive!)
      emisParts.push(boxPart(0.06, 0.025, 0.08, { x: 0, y: 0.128, z: 0.72 }));
      emisParts.push(boxPart(0.06, 0.025, 0.08, { x: 0, y: 0.128, z: -0.72 }));
      break;
    }

    case 'pbr_sidewalk': {
      // 1. Stone foundation bed
      trimParts.push(boxPart(1.98, 0.09, 1.98, { y: 0.045, colorHex: 0x707780 }));
      // 2. Main granite paver deck with tactile yellow strip (hero PBR)
      heroParts.push(boxPart(1.88, 0.11, 1.88, { y: 0.095, uvScale: { u: 1.88, v: 1.88 } }));
      // 3-4. Front/back chamfered coping edge curbs
      trimParts.push(boxPart(1.96, 0.16, 0.08, { y: 0.08, z: 0.94, colorHex: 0xbcc2ca }));
      trimParts.push(boxPart(1.96, 0.16, 0.08, { y: 0.08, z: -0.94, colorHex: 0xadb4bd }));
      // 5. Drainage medallion frame
      trimParts.push(boxPart(0.38, 0.02, 0.38, { x: -0.58, y: 0.156, z: -0.5, colorHex: 0x363e47 }));
      // 6-8. Public park bench (legs + slatted seat + backrest)
      trimParts.push(boxPart(0.08, 0.16, 0.28, { x: 0.18, y: 0.23, z: -0.58, colorHex: 0x2f3640 }));
      trimParts.push(boxPart(0.08, 0.16, 0.28, { x: 0.68, y: 0.23, z: -0.58, colorHex: 0x2f3640 }));
      trimParts.push(boxPart(0.72, 0.055, 0.32, { x: 0.43, y: 0.32, z: -0.58, colorHex: 0x9b6e46 }));
      trimParts.push(boxPart(0.72, 0.18, 0.05, { x: 0.43, y: 0.44, z: -0.71, rx: -0.15, colorHex: 0x8f643e }));
      // 9-10. Corner low stone/steel bollard lights
      trimParts.push(cylPart(0.075, 0.09, 0.38, 8, { x: -0.76, y: 0.34, z: 0.72, colorHex: 0x39434f }));
      trimParts.push(cylPart(0.075, 0.09, 0.38, 8, { x: 0.76, y: 0.34, z: 0.72, colorHex: 0x39434f }));
      // 11-12. Night emissive bollard lenses
      emisParts.push(cylPart(0.068, 0.068, 0.08, 8, { x: -0.76, y: 0.54, z: 0.72 }));
      emisParts.push(cylPart(0.068, 0.068, 0.08, 8, { x: 0.76, y: 0.54, z: 0.72 }));
      break;
    }

    case 'pbr_brick': {
      // 1. Granite plinth foundation
      trimParts.push(boxPart(1.92, 0.22, 1.92, { y: 0.11, colorHex: 0x6c6e73 }));
      // 2. Main red-brick volume (hero PBR)
      heroParts.push(boxPart(1.74, 1.56, 1.66, { y: 1.0, uvScale: { u: 1.74, v: 1.56 } }));
      // 3. Recessed storefront bay frame & dark glass shopfront (stepped cleanly to avoid Z-fighting)
      trimParts.push(boxPart(1.16, 0.62, 0.1, { y: 0.53, z: 0.82, colorHex: 0x313842 }));
      trimParts.push(boxPart(1.02, 0.5, 0.06, { y: 0.51, z: 0.85, colorHex: 0x1c2b3a }));
      // 4. Striped arcade storefront awning canopy
      trimParts.push(boxPart(1.36, 0.06, 0.42, { y: 0.9, z: 0.94, rx: 0.26, colorHex: 0x8f2d26 }));
      // 5-6. Upper stone window lintel & projecting sill
      trimParts.push(boxPart(0.92, 0.12, 0.16, { y: 1.54, z: 0.84, colorHex: 0xd0c9bc }));
      trimParts.push(boxPart(0.96, 0.08, 0.18, { y: 1.12, z: 0.86, colorHex: 0xc8c1b4 }));
      // 7. Upper recessed window glazing & mullion
      trimParts.push(boxPart(0.76, 0.36, 0.08, { y: 1.33, z: 0.82, colorHex: 0x203244 }));
      // 8. Exterior copper rain downspout pipe
      trimParts.push(cylPart(0.036, 0.036, 1.76, 6, { x: 0.86, y: 1.0, z: 0.78, colorHex: 0x5c3c2e }));
      // 9. AC outdoor condenser unit & bracket
      trimParts.push(boxPart(0.38, 0.26, 0.22, { x: -0.62, y: 1.24, z: 0.88, colorHex: 0xd4d6d8 }));
      trimParts.push(cylPart(0.09, 0.09, 0.04, 8, { x: -0.68, y: 1.24, z: 0.99, rx: Math.PI / 2, colorHex: 0x2c3238 }));
      // 10. Stepped stone parapet cornice & gravel roof cap
      trimParts.push(boxPart(1.88, 0.14, 1.8, { y: 1.84, colorHex: 0xc7bfb2 }));
      trimParts.push(boxPart(1.56, 0.2, 1.48, { y: 1.98, colorHex: 0x565b62 }));
      // 11. Warm rooftop skylight / vent box
      trimParts.push(boxPart(0.56, 0.16, 0.44, { x: -0.28, y: 2.1, z: -0.22, colorHex: 0x8d959e }));
      // 12-13. Wall lantern sconce + warm shopfront window glow (emissive at night)
      emisParts.push(boxPart(0.1, 0.14, 0.1, { x: 0.68, y: 0.74, z: 0.92 }));
      emisParts.push(boxPart(0.86, 0.34, 0.02, { y: 0.51, z: 0.892 }));
      break;
    }

    case 'pbr_concrete': {
      // 1. Dark architectural podium slab
      trimParts.push(boxPart(1.94, 0.2, 1.94, { y: 0.1, colorHex: 0x4b515a }));
      // 2. Main board-formed concrete monolith volume (hero PBR)
      heroParts.push(boxPart(1.66, 1.95, 1.56, { y: 1.175, uvScale: { u: 1.66, v: 1.95 } }));
      // 3. Secondary offset concrete wing (hero PBR)
      heroParts.push(boxPart(0.76, 1.38, 0.42, { x: -0.46, y: 0.89, z: 0.72, uvScale: { u: 1.5, v: 1.5 } }));
      // 4. Cantilevered timber-metal sun louver overhang
      trimParts.push(boxPart(1.76, 0.08, 0.46, { y: 1.82, z: 0.86, colorHex: 0x2e353f }));
      // 5. Recessed horizontal dark slot window + mullion (strictly right of concrete wing)
      trimParts.push(boxPart(0.72, 0.46, 0.1, { x: 0.28, y: 1.38, z: 0.78, colorHex: 0x162432 }));
      trimParts.push(boxPart(0.05, 0.46, 0.12, { x: 0.28, y: 1.38, z: 0.8, colorHex: 0x3b444e }));
      // 6. Ground-level recessed entrance glass & awning
      trimParts.push(boxPart(0.68, 0.62, 0.1, { x: 0.36, y: 0.51, z: 0.78, colorHex: 0x1d2e40 }));
      // 7. Rooftop parapet coping
      trimParts.push(boxPart(1.74, 0.12, 1.64, { y: 2.18, colorHex: 0x8e96a0 }));
      // 8-9. Stainless steel rooftop water tank on legs
      trimParts.push(cylPart(0.24, 0.24, 0.42, 12, { x: 0.38, y: 2.52, z: -0.26, colorHex: 0xbac3cd }));
      trimParts.push(cylPart(0.03, 0.03, 0.22, 6, { x: 0.26, y: 2.25, z: -0.14, colorHex: 0x454d58 }));
      trimParts.push(cylPart(0.03, 0.03, 0.22, 6, { x: 0.5, y: 2.25, z: -0.38, colorHex: 0x454d58 }));
      // 10. Vent pipe stack
      trimParts.push(cylPart(0.06, 0.06, 0.36, 8, { x: -0.45, y: 2.38, z: -0.25, colorHex: 0x5c646e }));
      // 11-12. Linear architectural LED accent strip & lobby overhang light (emissive at night)
      emisParts.push(boxPart(0.05, 1.32, 0.05, { x: -0.845, y: 0.9, z: 0.935 }));
      emisParts.push(boxPart(1.06, 0.04, 0.04, { x: 0.28, y: 1.78, z: 1.02 }));
      break;
    }

    case 'pbr_glass': {
      // 1. Dark granite lobby podium
      trimParts.push(boxPart(1.94, 0.34, 1.94, { y: 0.17, colorHex: 0x2f3742 }));
      // 2. Reflective curtain-wall glass shaft (hero PBR + emissiveMap!)
      heroParts.push(boxPart(1.68, 2.52, 1.68, { y: 1.6, uvScale: { u: 1.68, v: 2.52 } }));
      // 3-6. Anodized aluminum corner pilasters
      const pxOff = 0.84;
      trimParts.push(boxPart(0.11, 2.56, 0.11, { x: -pxOff, y: 1.6, z: -pxOff, colorHex: 0x384658 }));
      trimParts.push(boxPart(0.11, 2.56, 0.11, { x: pxOff, y: 1.6, z: -pxOff, colorHex: 0x384658 }));
      trimParts.push(boxPart(0.11, 2.56, 0.11, { x: -pxOff, y: 1.6, z: pxOff, colorHex: 0x384658 }));
      trimParts.push(boxPart(0.11, 2.56, 0.11, { x: pxOff, y: 1.6, z: pxOff, colorHex: 0x384658 }));
      // 7-9. Horizontal projecting aluminum sunshade fins (3 tiers)
      for (const fy of [1.12, 1.82, 2.52]) {
        trimParts.push(boxPart(1.82, 0.045, 1.82, { y: fy, colorHex: 0x627488 }));
      }
      // 10. Cantilevered entrance glass canopy
      trimParts.push(boxPart(1.24, 0.055, 0.42, { y: 0.62, z: 0.96, colorHex: 0x7cb8d8 }));
      // 11. Rooftop mechanical penthouse crown
      trimParts.push(boxPart(1.78, 0.24, 1.78, { y: 2.94, colorHex: 0x313e4e }));
      trimParts.push(boxPart(1.06, 0.28, 1.06, { y: 3.16, colorHex: 0x4b5868 }));
      // 12. Cooling louver unit
      trimParts.push(boxPart(0.54, 0.18, 0.4, { x: 0.24, y: 3.32, z: -0.18, colorHex: 0x7a8592 }));
      // 13. Crown accent halo strip (proud of crown rim to prevent Z-fighting) + aviation beacon
      emisParts.push(boxPart(1.84, 0.055, 1.84, { y: 2.86 }));
      emisParts.push(cylPart(0.045, 0.045, 0.14, 8, { y: 3.4, z: 0 }));
      break;
    }

    case 'pbr_night_windows': {
      // 1. Stone residential/mixed-use podium
      trimParts.push(boxPart(1.94, 0.36, 1.94, { y: 0.18, colorHex: 0x565a62 }));
      // 2. Main staggered night-window tower shaft (hero PBR + rich emissiveMap!)
      heroParts.push(boxPart(1.64, 2.74, 1.56, { y: 1.73, uvScale: { u: 1.64, v: 2.74 } }));
      // 3-5. Three tiers of projecting balcony slabs with slim railing bars
      for (const by of [1.06, 1.78, 2.5]) {
        trimParts.push(boxPart(0.76, 0.05, 0.26, { x: 0.24, y: by, z: 0.88, colorHex: 0xc2beb6 }));
        trimParts.push(boxPart(0.76, 0.035, 0.035, { x: 0.24, y: by + 0.16, z: 0.99, colorHex: 0x2f3742 }));
        trimParts.push(boxPart(0.035, 0.16, 0.035, { x: -0.12, y: by + 0.08, z: 0.99, colorHex: 0x2f3742 }));
        trimParts.push(boxPart(0.035, 0.16, 0.035, { x: 0.6, y: by + 0.08, z: 0.99, colorHex: 0x2f3742 }));
      }
      // 6-7. Exterior AC condenser units
      trimParts.push(boxPart(0.32, 0.2, 0.18, { x: -0.58, y: 1.44, z: 0.85, colorHex: 0xd0d4d8 }));
      trimParts.push(boxPart(0.32, 0.2, 0.18, { x: -0.58, y: 2.16, z: 0.85, colorHex: 0xd0d4d8 }));
      // 8. Cornice parapet rim
      trimParts.push(boxPart(1.78, 0.14, 1.7, { y: 3.14, colorHex: 0x777d86 }));
      // 9-10. Twin rooftop HVAC chiller units
      trimParts.push(boxPart(0.56, 0.28, 0.48, { x: -0.36, y: 3.3, z: -0.22, colorHex: 0x8e969e }));
      trimParts.push(boxPart(0.42, 0.24, 0.42, { x: 0.36, y: 3.28, z: -0.24, colorHex: 0x747d86 }));
      // 11. Rooftop signboard steel frame
      trimParts.push(boxPart(1.12, 0.32, 0.06, { y: 3.36, z: 0.62, colorHex: 0x2a313b }));
      // 12. Antenna mast
      trimParts.push(cylPart(0.025, 0.04, 0.56, 6, { x: 0.56, y: 3.48, z: 0.1, colorHex: 0x454e59 }));
      // 13-14. Glowing rooftop sign panel & beacon mast tip (emissive at night)
      emisParts.push(boxPart(1.02, 0.22, 0.08, { y: 3.36, z: 0.62 }));
      emisParts.push(cylPart(0.045, 0.045, 0.09, 8, { x: 0.56, y: 3.78, z: 0.1 }));
      break;
    }

    default:
      heroParts.push(boxPart(1.6, 1.0, 1.6, { y: 0.5, uvScale: { u: 1.6, v: 1.0 } }));
      break;
  }

  return {
    heroGeo: mergeOrNull(heroParts),
    trimGeo: mergeOrNull(trimParts),
    emisGeo: mergeOrNull(emisParts),
  };
}

/**
 * Bresenham 2D integer line generator so fast drag-painting across the 48x48 grid
 * never leaves gaps between tiles.
 */
function gridLineCells(x0, z0, x1, z1) {
  const cells = [];
  let dx = Math.abs(x1 - x0);
  let dz = Math.abs(z1 - z0);
  const sx = x0 < x1 ? 1 : -1;
  const sz = z0 < z1 ? 1 : -1;
  let err = dx - dz;
  let x = x0;
  let z = z0;

  while (true) {
    cells.push({ gx: x, gz: z });
    if (x === x1 && z === z1) break;
    const e2 = err * 2;
    if (e2 > -dz) {
      err -= dz;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      z += sz;
    }
  }
  return cells;
}

/**
 * Interactive 48x48 grid raycasting, translucent animated holographic cursor,
 * continuous drag-paint / drag-demolish with Bresenham interpolation,
 * rotation (R), Undo/Redo synchronization, and InstancedMesh PBR showcase pools.
 */
export class GridInteractionSystem {
  constructor(engine, state, textures) {
    this.engine = engine;
    this.state = state;
    this.textures = textures;

    this.group = new THREE.Group();
    this.group.name = 'GridInteractionSystem';

    this._disposables = [];
    this._pools = new Map(); // moduleId -> { hero, trim, emis, slots, tileToSlot, emisMat }
    this._unsubs = [];

    // Shared materials for instanced prototype details
    this._trimMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.62,
      metalness: 0.28,
    });
    this._disposables.push(this._trimMaterial);

    // Scratch objects for zero per-frame GC allocations
    this._raycaster = new THREE.Raycaster();
    this._pointerNdc = new THREE.Vector2();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -LAND_LEVEL);
    this._hitPoint = new THREE.Vector3();
    this._tmpMatrix = new THREE.Matrix4();
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3(1, 1, 1);
    this._tmpEuler = new THREE.Euler();
    this._tmpColor = new THREE.Color();

    // Pointer & drag state
    this._isDragging = false;
    this._dragMode = null;
    this._lastDragCell = null;
    this._cursorWorldPos = new THREE.Vector3();
    this._cursorTargetRotY = 0;
    this._cursorCurrentRotY = 0;
    this._cursorVisible = false;
    this._nightFactor = this.state.nightFactor ?? 0;

    // Pre-warm procedural PBR cache
    this.textures.preloadCorePBR();

    this._initModulePools();
    this._buildHolographicCursor();
    this._bindEvents();

    // Sync Day/Night & Weather receivers
    this._unsubs.push(this.state.registerDayNightReceiver(this));
    this._unsubs.push(this.state.registerWeatherReceiver(this));

    // Seed initial neat removable 6-material showcase gallery along north shore
    this.loadShowcaseStrip({ recordHistory: false });
    this._syncOrbitButtons();
  }

  _initModulePools() {
    const emissiveAccents = {
      pbr_asphalt: 0xffb347,       // amber cat-eye road studs
      pbr_sidewalk: 0xffd78a,      // warm bollard light caps
      pbr_brick: 0xffbe68,         // warm lantern & shopfront glow
      pbr_concrete: 0x8ad8ff,      // cool architectural LED strip
      pbr_glass: 0x8be2ff,         // cyan curtain crown halo
      pbr_night_windows: 0xffd088, // warm rooftop sign & beacon
    };

    for (const item of PBR_PALETTE_ITEMS) {
      if (item.isRoadSystem || item.isBuildingSystem) continue;
      const layers = buildModuleGeometryLayers(item.id);
      const pbrMat = this.textures.getPBRMaterial(item.pbrKey, item.pbrOptions);

      const pool = {
        item,
        hero: null,
        trim: null,
        emis: null,
        emisMat: null,
        slots: [], // dense array of { key, gx, gz, rotation, variant }
        tileToSlot: new Map(),
      };

      if (layers.heroGeo) {
        const inst = new THREE.InstancedMesh(layers.heroGeo, pbrMat, MAX_INSTANCES_PER_TYPE);
        inst.name = `Inst_${item.id}_Hero`;
        inst.count = 0;
        inst.castShadow = item.height >= 1.0;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        this.group.add(inst);
        pool.hero = inst;
        this._disposables.push(layers.heroGeo);
      }

      if (layers.trimGeo) {
        const inst = new THREE.InstancedMesh(layers.trimGeo, this._trimMaterial, MAX_INSTANCES_PER_TYPE);
        inst.name = `Inst_${item.id}_Trim`;
        inst.count = 0;
        inst.castShadow = true;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        this.group.add(inst);
        pool.trim = inst;
        this._disposables.push(layers.trimGeo);
      }

      if (layers.emisGeo) {
        const accentHex = emissiveAccents[item.id] ?? 0xffd580;
        const emisMat = new THREE.MeshStandardMaterial({
          color: accentHex,
          emissive: new THREE.Color(accentHex),
          emissiveIntensity: 0.25,
          roughness: 0.25,
          metalness: 0.1,
        });
        this._disposables.push(emisMat);
        pool.emisMat = emisMat;

        const inst = new THREE.InstancedMesh(layers.emisGeo, emisMat, MAX_INSTANCES_PER_TYPE);
        inst.name = `Inst_${item.id}_Emissive`;
        inst.count = 0;
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = false;
        this.group.add(inst);
        pool.emis = inst;
        this._disposables.push(layers.emisGeo);
      }

      this._pools.set(item.id, pool);
    }
  }

  /**
   * Builds a multi-part animated holographic cursor (base pad, 4 corner L-brackets,
   * directional rotation chevron, vertical guide posts, and footprint ghost frame).
   */
  _buildHolographicCursor() {
    this._cursorGroup = new THREE.Group();
    this._cursorGroup.name = 'PlacementHologramCursor';
    this._cursorGroup.visible = false;

    this._cursorMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this._cursorFrameMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this._cursorGhostMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this._disposables.push(this._cursorMat, this._cursorFrameMat, this._cursorGhostMat);

    // 1. Translucent glowing base pad (slightly elevated to avoid Z-fighting)
    const padGeo = new THREE.PlaneGeometry(1.92, 1.92);
    padGeo.rotateX(-Math.PI / 2);
    const padMesh = new THREE.Mesh(padGeo, this._cursorMat);
    padMesh.position.y = LAND_LEVEL + 0.045;
    this._cursorGroup.add(padMesh);
    this._disposables.push(padGeo);

    // 2. Rotating sub-group for brackets + directional chevron + vertical preview ghost
    this._cursorRotGroup = new THREE.Group();
    this._cursorGroup.add(this._cursorRotGroup);

    // 4 Corner L-brackets (8 bars)
    const barLen = 0.54;
    const barThick = 0.075;
    const barH = 0.05;
    const cornerOff = 0.96;
    const barGeoX = new THREE.BoxGeometry(barLen, barH, barThick);
    const barGeoZ = new THREE.BoxGeometry(barThick, barH, barLen);
    this._disposables.push(barGeoX, barGeoZ);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bx = new THREE.Mesh(barGeoX, this._cursorFrameMat);
        bx.position.set(sx * (cornerOff - barLen * 0.5), LAND_LEVEL + 0.07, sz * (cornerOff - barThick * 0.5));
        const bz = new THREE.Mesh(barGeoZ, this._cursorFrameMat);
        bz.position.set(sx * (cornerOff - barThick * 0.5), LAND_LEVEL + 0.07, sz * (cornerOff - barLen * 0.5));
        this._cursorRotGroup.add(bx, bz);
      }
    }

    // Directional forward arrow chevron pointing toward +Z at rotation = 0
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.34);
    arrowShape.lineTo(-0.34, -0.18);
    arrowShape.lineTo(-0.14, -0.18);
    arrowShape.lineTo(0, 0.04);
    arrowShape.lineTo(0.14, -0.18);
    arrowShape.lineTo(0.34, -0.18);
    arrowShape.closePath();

    const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
      depth: 0.04,
      bevelEnabled: false,
    });
    arrowGeo.rotateX(Math.PI / 2);
    const arrowMesh = new THREE.Mesh(arrowGeo, this._cursorFrameMat);
    arrowMesh.position.set(0, LAND_LEVEL + 0.14, 0.42);
    this._cursorRotGroup.add(arrowMesh);
    this._disposables.push(arrowGeo);

    // Ghost wireframe box scaled dynamically to selected module's height
    const ghostBox = new THREE.BoxGeometry(1.74, 1.0, 1.66);
    ghostBox.translate(0, 0.5, 0);
    const ghostEdges = new THREE.EdgesGeometry(ghostBox);
    ghostBox.dispose();
    this._ghostWireframe = new THREE.LineSegments(ghostEdges, this._cursorGhostMat);
    this._ghostWireframe.position.y = LAND_LEVEL + 0.05;
    this._cursorRotGroup.add(this._ghostWireframe);
    this._disposables.push(ghostEdges);

    // 4 subtle vertical corner beacon posts
    const postGeo = new THREE.BoxGeometry(0.04, 1.0, 0.04);
    postGeo.translate(0, 0.5, 0);
    this._ghostPosts = new THREE.Group();
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, this._cursorFrameMat);
        post.position.set(sx * 0.94, LAND_LEVEL + 0.05, sz * 0.94);
        this._ghostPosts.add(post);
      }
    }
    this._cursorRotGroup.add(this._ghostPosts);
    this._disposables.push(postGeo);

    this.group.add(this._cursorGroup);
  }

  _bindEvents() {
    const dom = this.engine.renderer.domElement;
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._onPointerUp = this._handlePointerUp.bind(this);
    this._onPointerLeave = this._handlePointerLeave.bind(this);
    this._onKeyDown = this._handleKeyDown.bind(this);

    dom.addEventListener('pointermove', this._onPointerMove);
    dom.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('blur', this._onPointerUp);
    dom.addEventListener('pointerleave', this._onPointerLeave);
    window.addEventListener('keydown', this._onKeyDown);

    this._unsubs.push(
      this.state.events.on('ui:toolChanged', () => {
        this._syncOrbitButtons();
        this._refreshCursorVisual();
      }),
      this.state.events.on('ui:rotationChanged', ({ rotation }) => {
        this._cursorTargetRotY = rotation * (Math.PI * 0.5);
        this._refreshCursorVisual();
      }),
      this.state.events.on('grid:tileChanged', ({ gx, gz, prev, next }) => {
        this._syncTileVisual(gx, gz, prev, next);
      }),
      this.state.events.on('state:loaded', () => {
        this.rebuildAllInstances();
      }),
      this.state.events.on('ui:loadShowcase', () => {
        this.loadShowcaseStrip({ recordHistory: true });
      }),
      this.state.events.on('ui:clearAllTiles', () => {
        this.clearAllTiles({ recordHistory: true });
      })
    );
  }

  /**
   * Prevent left-drag from orbiting camera when actively painting/demolishing;
   * right-drag pan, wheel zoom, WASD, and Q/E orbit stay 100% responsive.
   */
  _syncOrbitButtons() {
    const controls = this.engine.controls;
    if (!controls || !controls.mouseButtons) return;
    if (this.state.activeTool === TOOL_TYPES.INSPECT) {
      controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    } else {
      controls.mouseButtons.LEFT = null;
    }
  }

  _raycastGrid(clientX, clientY) {
    const rect = this.engine.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this._pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this._raycaster.setFromCamera(this._pointerNdc, this.engine.camera);
    const hit = this._raycaster.ray.intersectPlane(this._groundPlane, this._hitPoint);
    if (!hit) return null;

    const { gx, gz } = worldToGrid(this._hitPoint.x, this._hitPoint.z, this.state.gridSize, this.state.tileSize);
    if (!this.state.isInBounds(gx, gz)) return null;
    return { gx, gz };
  }

  _handlePointerMove(e) {
    const coords = this._raycastGrid(e.clientX, e.clientY);
    this.state.setHoveredTile(coords);

    if (coords) {
      const worldPos = gridToWorld(coords.gx, coords.gz, this.state.gridSize, this.state.tileSize);
      this._cursorWorldPos.set(worldPos.x, 0, worldPos.z);
      this._cursorVisible = true;
      this._cursorGroup.position.copy(this._cursorWorldPos);
      this._refreshCursorVisual();
    } else {
      this._cursorVisible = false;
      this._cursorGroup.visible = false;
    }

    if (this._isDragging && coords) {
      const prev = this._lastDragCell;
      const line = prev ? gridLineCells(prev.gx, prev.gz, coords.gx, coords.gz) : [coords];
      for (const cell of line) {
        this._applyToolToTile(cell.gx, cell.gz, true);
      }
      this._lastDragCell = coords;
    }
  }

  _handlePointerDown(e) {
    if (e.button !== 0) return;
    const coords = this._raycastGrid(e.clientX, e.clientY);
    if (!coords) return;

    this.state.setHoveredTile(coords);
    const tool = this.state.activeTool;

    if (tool === TOOL_TYPES.INSPECT) {
      this.state.setSelectedTile(coords);
      return;
    }

    this._isDragging = true;
    this._dragMode = tool;
    this._lastDragCell = coords;

    const batchLabel =
      tool === TOOL_TYPES.DEMOLISH
        ? '拆除區塊'
        : `鋪設 ${PBR_PALETTE_MAP[this.state.activePaletteItem]?.label || '物件'}`;
    this.state.history.beginBatch(batchLabel);
    this._applyToolToTile(coords.gx, coords.gz, true);
  }

  _handlePointerUp() {
    if (this._isDragging) {
      this._isDragging = false;
      this._dragMode = null;
      this._lastDragCell = null;
      this.state.history.commitBatch();
      this._refreshCursorVisual();
    }
  }

  _handlePointerLeave() {
    this._cursorVisible = false;
    this._cursorGroup.visible = false;
    this.state.setHoveredTile(null);
  }

  _handleKeyDown(e) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

    const isMod = e.ctrlKey || e.metaKey;
    if (isMod && e.code === 'KeyZ') {
      e.preventDefault();
      if (e.shiftKey) {
        this.state.history.redo();
      } else {
        this.state.history.undo();
      }
      this._refreshCursorVisual();
      return;
    }
    if (isMod && e.code === 'KeyY') {
      e.preventDefault();
      this.state.history.redo();
      this._refreshCursorVisual();
      return;
    }

    if (isMod || e.altKey) return;

    switch (e.code) {
      case 'KeyR':
        e.preventDefault();
        this.state.rotateBuild(e.shiftKey ? -1 : 1);
        break;
      case 'KeyV':
      case 'Escape':
        this.state.setActiveTool(TOOL_TYPES.INSPECT);
        break;
      case 'KeyB':
        this.state.setActiveTool(TOOL_TYPES.BUILD, this.state.activePaletteItem);
        break;
      case 'KeyX':
        this.state.setActiveTool(TOOL_TYPES.DEMOLISH);
        break;
      case 'KeyP':
        this.loadShowcaseStrip({ recordHistory: true });
        break;
      default:
        break;
    }
  }

  _applyToolToTile(gx, gz, inBatch) {
    const tile = this.state.getTile(gx, gz);
    if (!tile) return;

    if (this._dragMode === TOOL_TYPES.DEMOLISH || this.state.activeTool === TOOL_TYPES.DEMOLISH) {
      if (!tile.content) return;
      const before = { ...tile.content };
      const cmd = {
        label: `拆除 (${gx},${gz})`,
        do: () => this.state.clearTileContent(gx, gz),
        undo: () => this.state.setTileContent(gx, gz, before),
      };
      cmd.do();
      if (inBatch) this.state.history.recordInBatch(cmd);
      else this.state.history.push(cmd);
      return;
    }

    if (this._dragMode === TOOL_TYPES.BUILD || this.state.activeTool === TOOL_TYPES.BUILD) {
      const itemId = this.state.activePaletteItem;
      const spec = PBR_PALETTE_MAP[itemId];
      if (!itemId || !spec) return;
      if (!tile.buildable && !spec.allowWater) return;

      const before = tile.content ? { ...tile.content } : null;
      const resolvedVariant = spec.supportsVariants
        ? this.state.buildVariant >= 0
          ? this.state.buildVariant % 3
          : (gx * 7 + gz * 13) % 3
        : 0;
      const next = {
        type: itemId,
        variant: resolvedVariant,
        rotation: this.state.buildRotation,
        level: itemId.endsWith('lv3') ? 3 : itemId.endsWith('lv2') ? 2 : 1,
      };

      // Skip exact no-op repainting
      if (
        before &&
        before.type === next.type &&
        before.rotation === next.rotation &&
        (before.variant ?? 0) === next.variant
      ) {
        return;
      }

      const cmd = {
        label: `鋪設 ${spec.shortLabel}`,
        do: () => this.state.setTileContent(gx, gz, next),
        undo: () => this.state.setTileContent(gx, gz, before),
      };
      cmd.do();
      if (inBatch) this.state.history.recordInBatch(cmd);
      else this.state.history.push(cmd);
    }
  }

  _refreshCursorVisual() {
    const hovered = this.state.hoveredTile;
    if (!this._cursorVisible || !hovered) {
      this._cursorGroup.visible = false;
      return;
    }

    const tile = this.state.getTile(hovered.gx, hovered.gz);
    if (!tile) {
      this._cursorGroup.visible = false;
      return;
    }

    this._cursorGroup.visible = true;
    const tool = this.state.activeTool;

    if (tool === TOOL_TYPES.DEMOLISH) {
      const hasContent = Boolean(tile.content);
      this._tmpColor.setHex(hasContent ? 0xf87171 : 0x94a3b8);
      this._ghostWireframe.visible = hasContent;
      this._ghostPosts.visible = hasContent;
      const h = hasContent ? (PBR_PALETTE_MAP[tile.content.type]?.height ?? 1.0) : 0.4;
      this._ghostWireframe.scale.set(1.04, h, 1.04);
      this._ghostPosts.scale.set(1, h, 1);
    } else if (tool === TOOL_TYPES.BUILD) {
      const spec = PBR_PALETTE_MAP[this.state.activePaletteItem];
      const h = spec ? spec.height : 1.0;
      this._ghostWireframe.visible = true;
      this._ghostPosts.visible = true;
      this._ghostWireframe.scale.set(1, h, 1);
      this._ghostPosts.scale.set(1, Math.min(h * 0.45 + 0.35, h), 1);

      if (!tile.buildable) {
        this._tmpColor.setHex(spec && spec.allowWater ? 0x22d3ee : 0xef4444); // cyan bridge-ready or blocked red
      } else if (tile.terrain === 'embankment') {
        this._tmpColor.setHex(0xfbbf24); // embankment promenade warning amber
      } else if (tile.content) {
        this._tmpColor.setHex(0x38bdf8); // replace/rotate existing tile
      } else {
        this._tmpColor.setHex(0x34d399); // valid emerald land
      }
    } else {
      // Inspect hover highlight
      this._tmpColor.setHex(tile.content ? 0x38bdf8 : tile.buildable ? 0x93c5fd : 0xf87171);
      this._ghostWireframe.visible = Boolean(tile.content);
      this._ghostPosts.visible = false;
      if (tile.content) {
        const h = PBR_PALETTE_MAP[tile.content.type]?.height ?? 1.0;
        this._ghostWireframe.scale.set(1.03, h, 1.03);
      }
    }

    this._cursorMat.color.copy(this._tmpColor);
    this._cursorFrameMat.color.copy(this._tmpColor);
    this._cursorGhostMat.color.copy(this._tmpColor);
  }

  /**
   * Synchronize a single tile's InstancedMesh slot when state.grid changes.
   * Uses O(1) swap-remove so zero orphan Meshes or gaps ever accumulate.
   */
  _syncTileVisual(gx, gz, prev, next) {
    const key = `${gx},${gz}`;

    if (prev && prev.type && this._pools.has(prev.type)) {
      this._removeSlot(this._pools.get(prev.type), key);
    }

    if (next && next.type && this._pools.has(next.type)) {
      this._upsertSlot(this._pools.get(next.type), key, gx, gz, next.rotation ?? 0, next.variant ?? 0);
    }
  }

  _writeInstanceMatrix(pool, slotIndex, gx, gz, rotation) {
    const wp = gridToWorld(gx, gz, this.state.gridSize, this.state.tileSize);
    this._tmpPos.set(wp.x, LAND_LEVEL, wp.z);
    this._tmpEuler.set(0, rotation * (Math.PI * 0.5), 0);
    this._tmpQuat.setFromEuler(this._tmpEuler);
    this._tmpScale.set(1, 1, 1);
    this._tmpMatrix.compose(this._tmpPos, this._tmpQuat, this._tmpScale);

    if (pool.hero) {
      pool.hero.setMatrixAt(slotIndex, this._tmpMatrix);
      pool.hero.instanceMatrix.needsUpdate = true;
    }
    if (pool.trim) {
      pool.trim.setMatrixAt(slotIndex, this._tmpMatrix);
      pool.trim.instanceMatrix.needsUpdate = true;
    }
    if (pool.emis) {
      pool.emis.setMatrixAt(slotIndex, this._tmpMatrix);
      pool.emis.instanceMatrix.needsUpdate = true;
    }
  }

  _upsertSlot(pool, key, gx, gz, rotation, variant) {
    let idx = pool.tileToSlot.get(key);
    if (idx === undefined) {
      if (pool.slots.length >= MAX_INSTANCES_PER_TYPE) return;
      idx = pool.slots.length;
      pool.slots.push({ key, gx, gz, rotation, variant });
      pool.tileToSlot.set(key, idx);
      const count = pool.slots.length;
      if (pool.hero) pool.hero.count = count;
      if (pool.trim) pool.trim.count = count;
      if (pool.emis) pool.emis.count = count;
    } else {
      pool.slots[idx].rotation = rotation;
      pool.slots[idx].variant = variant;
    }
    this._writeInstanceMatrix(pool, idx, gx, gz, rotation);
  }

  _removeSlot(pool, key) {
    const idx = pool.tileToSlot.get(key);
    if (idx === undefined) return;
    const lastIdx = pool.slots.length - 1;
    pool.tileToSlot.delete(key);

    if (idx !== lastIdx) {
      const moved = pool.slots[lastIdx];
      pool.slots[idx] = moved;
      pool.tileToSlot.set(moved.key, idx);
      this._writeInstanceMatrix(pool, idx, moved.gx, moved.gz, moved.rotation);
    }

    pool.slots.pop();
    const count = pool.slots.length;
    if (pool.hero) pool.hero.count = count;
    if (pool.trim) pool.trim.count = count;
    if (pool.emis) pool.emis.count = count;
  }

  /**
   * Re-sync every InstancedMesh pool strictly from state.grid (e.g. after JSON load).
   */
  rebuildAllInstances() {
    for (const pool of this._pools.values()) {
      pool.slots.length = 0;
      pool.tileToSlot.clear();
      if (pool.hero) pool.hero.count = 0;
      if (pool.trim) pool.trim.count = 0;
      if (pool.emis) pool.emis.count = 0;
    }

    const N = this.state.gridSize;
    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const cell = this.state.grid[gz][gx];
        if (cell && cell.content && this._pools.has(cell.content.type)) {
          this._upsertSlot(
            this._pools.get(cell.content.type),
            `${gx},${gz}`,
            gx,
            gz,
            cell.content.rotation ?? 0,
            cell.content.variant ?? 0
          );
        }
      }
    }
  }

  /**
   * Place a clean, compact 12-tile waterfront showcase demonstrating all 6 procedural
   * PBR textures side by side along the north shore. Fully editable, rotatable,
   * demolishable, and undoable!
   */
  loadShowcaseStrip({ recordHistory = true } = {}) {
    const gs = this.state.gridSize;
    const mid = Math.floor(gs * 0.5);
    let frontGz = mid - 10;
    for (let gz = mid; gz >= 8; gz--) {
      let allLand = true;
      for (let gx = mid - 12; gx <= mid + 12; gx++) {
        const t = this.state.getTile(gx, gz);
        const back = this.state.getTile(gx, gz - 1);
        if (!t || t.terrain !== 'land' || !back || back.terrain !== 'land') {
          allLand = false;
          break;
        }
      }
      if (allLand) {
        frontGz = gz;
        break;
      }
    }

    const placements = [];
    // East-West Waterfront Boulevard
    for (let gx = mid - 14; gx <= mid + 14; gx++) {
      placements.push({ gx, gz: frontGz, type: 'road', rotation: 0 });
    }
    // North-South Cross-River Avenue
    for (let gz = frontGz - 12; gz <= mid + 18; gz++) {
      placements.push({ gx: mid, gz, type: 'road', rotation: 0 });
    }

    // North-shore pedestrian sidewalk strip & showcase of Day 2 PBR + Day 4 all 9 Residential variants!
    placements.push(
      { gx: 19, gz: frontGz - 1, type: 'res_lv1', variant: 0, rotation: 0 },
      { gx: 20, gz: frontGz - 1, type: 'res_lv1', variant: 1, rotation: 0 },
      { gx: 21, gz: frontGz - 1, type: 'res_lv1', variant: 2, rotation: 0 },
      { gx: 22, gz: frontGz - 1, type: 'res_lv2', variant: 0, rotation: 0 },
      { gx: 24, gz: frontGz - 1, type: 'res_lv2', variant: 1, rotation: 0 },
      { gx: 25, gz: frontGz - 1, type: 'res_lv2', variant: 2, rotation: 0 },
      { gx: 26, gz: frontGz - 1, type: 'res_lv3', variant: 0, rotation: 0 },
      { gx: 27, gz: frontGz - 1, type: 'res_lv3', variant: 1, rotation: 0 },
      // Second row behind avenue: Lv3-2 + Day 5 Commercial Skyscrapers across the south bridge!
      { gx: 22, gz: frontGz - 2, type: 'res_lv3', variant: 2, rotation: 0 },
      { gx: 24, gz: frontGz - 2, type: 'com_lv3', variant: 0, rotation: 0 },
      { gx: 20, gz: frontGz - 2, type: 'pbr_brick', variant: 0, rotation: 0 },
      { gx: 26, gz: frontGz - 2, type: 'com_lv2', variant: 0, rotation: 0 },
      // South-shore Commercial Plaza across the Cross-River Bridge (facing north toward the bridge!)
      { gx: 22, gz: 30, type: 'com_lv1', variant: 0, rotation: 2 },
      { gx: 24, gz: 30, type: 'com_lv2', variant: 0, rotation: 2 },
      { gx: 24, gz: 31, type: 'com_lv3', variant: 0, rotation: 2 },
      // East-bank Industrial Zone (sawtooth factory with chimney smoke + oil tanks & containers)
      { gx: 30, gz: 16, type: 'ind_factory', variant: 0, rotation: 0 },
      { gx: 31, gz: 16, type: 'ind_logistics', variant: 0, rotation: 0 },
      { gx: 30, gz: 15, type: 'ind_factory', variant: 0, rotation: 0 },
      // Day 7 Five Signature Landmarks framing the waterfront skyline!
      { gx: 16, gz: frontGz - 2, type: 'lm_bamboo_tower', variant: 0, rotation: 0 },
      { gx: 16, gz: frontGz, type: 'lm_museum', variant: 0, rotation: 0 },
      { gx: 18, gz: 30, type: 'lm_ferris_wheel', variant: 0, rotation: 1 },
      { gx: 13, gz: 31, type: 'lm_stadium', variant: 0, rotation: 0 },
      { gx: 14, gz: 24, type: 'lm_cable_bridge', variant: 0, rotation: 0 },
      // Day 9 Waterfront Fountain Parks
      { gx: 18, gz: frontGz - 1, type: 'park_fountain', variant: 0, rotation: 0 },
      { gx: 21, gz: 30, type: 'park_fountain', variant: 0, rotation: 2 }
    );

    // Day 6 Starter Elevated Metro Line spanning the river at gx=28 (with 2 stations!)
    for (let gz = 16; gz <= 31; gz++) {
      const isStation = gz === 18 || gz === 30;
      placements.push({
        gx: 28,
        gz,
        type: isStation ? 'metro_station' : 'metro_rail',
        variant: 0,
        rotation: 0,
      });
    }

    if (recordHistory) this.state.history.beginBatch('載入道路與住宅示範區');
    for (const p of placements) {
      const tile = this.state.getTile(p.gx, p.gz);
      const spec = PBR_PALETTE_MAP[p.type];
      if (!tile || (!tile.buildable && !(spec && spec.allowWater))) continue;
      const before = tile.content ? { ...tile.content } : null;
      const next = {
        type: p.type,
        variant: p.variant ?? 0,
        rotation: p.rotation,
        level: p.type.endsWith('lv3') ? 3 : p.type.endsWith('lv2') ? 2 : 1,
      };
      if (
        before &&
        before.type === next.type &&
        before.rotation === next.rotation &&
        (before.variant ?? 0) === next.variant
      ) {
        continue;
      }
      const cmd = {
        label: `示範區 ${spec.shortLabel}`,
        do: () => this.state.setTileContent(p.gx, p.gz, next),
        undo: () => this.state.setTileContent(p.gx, p.gz, before),
      };
      cmd.do();
      if (recordHistory) this.state.history.recordInBatch(cmd);
    }
    if (recordHistory) this.state.history.commitBatch();
  }

  clearAllTiles({ recordHistory = true } = {}) {
    const N = this.state.gridSize;
    if (recordHistory) this.state.history.beginBatch('清空測試區塊');
    for (let gz = 0; gz < N; gz++) {
      for (let gx = 0; gx < N; gx++) {
        const tile = this.state.getTile(gx, gz);
        if (tile && tile.content) {
          const before = { ...tile.content };
          const cmd = {
            label: `清除 (${gx},${gz})`,
            do: () => this.state.clearTileContent(gx, gz),
            undo: () => this.state.setTileContent(gx, gz, before),
          };
          cmd.do();
          if (recordHistory) this.state.history.recordInBatch(cmd);
        }
      }
    }
    if (recordHistory) this.state.history.commitBatch();
  }

  onDayNightUpdate({ nightFactor = 0 }) {
    this._nightFactor = nightFactor;
    this.textures.updateEnvironment({ nightFactor });
    for (const pool of this._pools.values()) {
      if (pool.emisMat) {
        pool.emisMat.emissiveIntensity = 0.16 + nightFactor * 2.25;
      }
    }
  }

  onWeatherUpdate({ wetness = 0 }) {
    this.textures.updateEnvironment({ wetness });
    this._trimMaterial.roughness = THREE.MathUtils.lerp(0.62, 0.24, wetness);
  }

  update(delta, elapsed) {
    // Smooth shortest-arc cursor rotation interpolation
    const diff = Math.atan2(
      Math.sin(this._cursorTargetRotY - this._cursorCurrentRotY),
      Math.cos(this._cursorTargetRotY - this._cursorCurrentRotY)
    );
    if (Math.abs(diff) > 0.0005) {
      this._cursorCurrentRotY += diff * (1 - Math.exp(-16 * delta));
      this._cursorRotGroup.rotation.y = this._cursorCurrentRotY;
    }

    // Gentle holographic breathing animation
    if (this._cursorGroup.visible) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
      this._cursorMat.opacity = 0.16 + pulse * 0.16;
      this._cursorFrameMat.opacity = 0.78 + pulse * 0.22;
    }

    // Subtle aviation beacon pulse on tall glass & night-window towers at dusk/night
    if (this._nightFactor > 0.15) {
      const blink = 0.72 + 0.28 * Math.sin(elapsed * 2.8);
      const glassPool = this._pools.get('pbr_glass');
      if (glassPool && glassPool.emisMat) {
        glassPool.emisMat.emissiveIntensity = (0.16 + this._nightFactor * 2.15) * blink;
      }
    }
  }

  dispose() {
    const dom = this.engine.renderer.domElement;
    dom.removeEventListener('pointermove', this._onPointerMove);
    dom.removeEventListener('pointerdown', this._onPointerDown);
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('blur', this._onPointerUp);
    dom.removeEventListener('pointerleave', this._onPointerLeave);
    window.removeEventListener('keydown', this._onKeyDown);

    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;

    // Restore left-button orbit cleanly on teardown
    if (this.engine.controls && this.engine.controls.mouseButtons) {
      this.engine.controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
    }

    for (const pool of this._pools.values()) {
      pool.slots.length = 0;
      pool.tileToSlot.clear();
      if (pool.hero) this.group.remove(pool.hero);
      if (pool.trim) this.group.remove(pool.trim);
      if (pool.emis) this.group.remove(pool.emis);
    }
    this._pools.clear();

    for (const item of this._disposables) {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    }
    this._disposables.length = 0;
  }
}
