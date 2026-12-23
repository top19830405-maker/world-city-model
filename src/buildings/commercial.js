import { boxPart, cylPart, conePart, addACUnit, mergeOrNull } from './buildingUtils.js';

/**
 * Commercial & Skyscraper Building Specifications (Lv1..Lv3).
 */
export const COMMERCIAL_SPECS = Object.freeze({
  com_lv1: {
    id: 'com_lv1',
    level: 1,
    label: '質感街角咖啡商舖',
    height: 2.35,
    description: 'Lv1 街角商舖：花崗岩騎樓、大片玻璃櫥窗、條紋遮陽棚、露天咖啡座遮陽傘與立體霓虹招牌',
  },
  com_lv2: {
    id: 'com_lv2',
    level: 2,
    label: '中層商辦百貨大樓',
    height: 4.35,
    description: 'Lv2 商辦百貨（6F）：挑高大廳雨遮、露天廣場傘座、高反光玻璃帷幕、外牆霓虹招牌與屋頂動態 LED 看板',
  },
  com_lv3: {
    id: 'com_lv3',
    level: 3,
    label: '旗艦摩天商辦塔樓',
    height: 6.95,
    description: 'Lv3 摩天商辦（14F）：三段退縮玻璃帷幕、鋁合金巨柱鰭板、霓虹招牌、頂冠光環與屋頂大型動態 LED 看板',
  },
});

/**
 * Outdoor cafe / plaza patio umbrella + bistro table detail.
 */
function addPatioUmbrella(trimParts, { x, y, z, canopyHex = 0xe11d48 }) {
  trimParts.push(
    cylPart(0.14, 0.14, 0.03, 8, { x, y: y + 0.16, z, colorHex: 0xf1f5f9 }),
    cylPart(0.015, 0.018, 0.38, 6, { x, y: y + 0.19, z, colorHex: 0x334155 }),
    conePart(0.24, 0.12, 8, { x, y: y + 0.38, z, colorHex: canopyHex })
  );
}

/**
 * Build merged 3-layer geometry ({ glassGeo, trimGeo, emisGeo }) for Lv1..Lv3
 * Commercial buildings. Every model uses curtainGlass PBR and 12–18 architectural details.
 */
export function buildCommercialModelLayers(modelId) {
  const glassParts = [];
  const trimParts = [];
  const emisParts = [];

  switch (modelId) {
    case 'com_lv1': {
      // 1. Stone sidewalk plaza base
      trimParts.push(boxPart(1.94, 0.14, 1.94, { y: 0.07, colorHex: 0x707780 }));
      // 2. Ground arcade columns
      for (const px of [-0.72, 0, 0.72]) {
        trimParts.push(boxPart(0.12, 0.68, 0.12, { x: px, y: 0.48, z: 0.72, colorHex: 0x374151 }));
      }
      // 3. Curtain-wall 2F glass storefront & upper studio
      glassParts.push(boxPart(1.58, 1.48, 1.42, { y: 0.88, uvScale: { u: 1.58, v: 1.48 } }));
      // 4. Striped commercial rain awning canopy
      trimParts.push(boxPart(1.68, 0.06, 0.34, { y: 0.82, z: 0.82, rx: 0.22, colorHex: 0xbe123c }));
      // 5. Outdoor cafe patio umbrellas & tables
      addPatioUmbrella(trimParts, { x: -0.45, y: 0.14, z: 0.84, canopyHex: 0x0284c7 });
      addPatioUmbrella(trimParts, { x: 0.45, y: 0.14, z: 0.84, canopyHex: 0xe11d48 });
      // 6. Roof parapet & AC condenser units
      trimParts.push(boxPart(1.68, 0.12, 1.52, { y: 1.68, colorHex: 0x334155 }));
      addACUnit(trimParts, { x: -0.46, y: 1.82, z: -0.22 });
      addACUnit(trimParts, { x: 0.46, y: 1.82, z: -0.22 });
      // 7. Storefront warm arcade cove light
      emisParts.push(boxPart(1.38, 0.04, 0.05, { y: 0.74, z: 0.72 }));
      break;
    }

    case 'com_lv2': {
      // 1. Granite podium plaza
      trimParts.push(boxPart(1.94, 0.2, 1.94, { y: 0.1, colorHex: 0x475569 }));
      // 2. Ground colonnade & glass entrance canopy
      for (const px of [-0.74, -0.25, 0.25, 0.74]) {
        trimParts.push(boxPart(0.13, 0.72, 0.13, { x: px, y: 0.56, z: 0.8, colorHex: 0x26303d }));
      }
      trimParts.push(boxPart(1.26, 0.06, 0.38, { y: 0.88, z: 0.92, colorHex: 0x38bdf8 }));
      // 3. Plaza patio umbrellas
      addPatioUmbrella(trimParts, { x: -0.68, y: 0.2, z: 0.86, canopyHex: 0xf59e0b });
      addPatioUmbrella(trimParts, { x: 0.68, y: 0.2, z: 0.86, canopyHex: 0x0ea5e9 });
      // 4. Mid-rise curtain-wall glass shaft (6F)
      glassParts.push(boxPart(1.66, 3.24, 1.54, { y: 1.92, uvScale: { u: 1.66, v: 3.24 } }));
      // 5. Anodized aluminum vertical ribs & horizontal spandrel fins
      for (const rx of [-0.82, 0, 0.82]) {
        trimParts.push(boxPart(0.08, 3.28, 1.6, { x: rx, y: 1.92, colorHex: 0x334155 }));
      }
      for (const fy of [1.6, 2.55]) {
        trimParts.push(boxPart(1.76, 0.05, 1.66, { y: fy, colorHex: 0x64748b }));
      }
      // 6. Rooftop mechanical penthouse & cooling tower
      trimParts.push(boxPart(1.74, 0.18, 1.62, { y: 3.62, colorHex: 0x2b3645 }));
      trimParts.push(boxPart(0.86, 0.32, 0.72, { x: -0.25, y: 3.84, z: -0.28, colorHex: 0x475569 }));
      addACUnit(trimParts, { x: 0.48, y: 3.8, z: -0.3 });
      // 7. Crown neon halo strip
      emisParts.push(boxPart(1.78, 0.05, 1.66, { y: 3.55 }));
      break;
    }

    case 'com_lv3': {
      // 1. Grand granite podium & porte-cochere glass canopy
      trimParts.push(boxPart(1.96, 0.26, 1.96, { y: 0.13, colorHex: 0x2c3542 }));
      trimParts.push(boxPart(1.48, 0.07, 0.44, { y: 0.92, z: 0.96, colorHex: 0x38bdf8 }));
      addPatioUmbrella(trimParts, { x: -0.74, y: 0.26, z: 0.86, canopyHex: 0x06b6d4 });
      addPatioUmbrella(trimParts, { x: 0.74, y: 0.26, z: 0.86, canopyHex: 0xec4899 });
      // 2. Three-tier setback glass curtain-wall skyscraper (14F)
      glassParts.push(boxPart(1.72, 2.35, 1.62, { y: 1.44, uvScale: { u: 1.72, v: 2.35 } }));
      glassParts.push(boxPart(1.52, 2.15, 1.44, { y: 3.69, uvScale: { u: 1.52, v: 2.15 } }));
      glassParts.push(boxPart(1.26, 1.48, 1.2, { y: 5.5, uvScale: { u: 1.26, v: 1.48 } }));
      // 3. Structural aluminum mega-columns & setback horizontal sun-fins
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          trimParts.push(boxPart(0.11, 4.5, 0.11, { x: sx * 0.84, y: 2.48, z: sz * 0.79, colorHex: 0x384658 }));
        }
      }
      trimParts.push(boxPart(1.82, 0.08, 1.72, { y: 2.62, colorHex: 0x64748b }));
      trimParts.push(boxPart(1.62, 0.08, 1.54, { y: 4.76, colorHex: 0x64748b }));
      // 4. Rooftop crown frame + twin cooling units + spire mast
      trimParts.push(boxPart(1.34, 0.22, 1.28, { y: 6.32, colorHex: 0x263140 }));
      trimParts.push(boxPart(0.68, 0.26, 0.54, { x: -0.2, y: 6.52, z: -0.22, colorHex: 0x475569 }));
      trimParts.push(cylPart(0.025, 0.045, 0.86, 6, { x: 0.45, y: 6.82, z: -0.35, colorHex: 0xcbd5e1 }));
      // 5. Skyscraper crown cyan/magenta neon rings + aviation beacon
      emisParts.push(boxPart(1.66, 0.055, 1.58, { y: 4.72 }));
      emisParts.push(boxPart(1.38, 0.06, 1.32, { y: 6.24 }));
      emisParts.push(cylPart(0.045, 0.045, 0.09, 8, { x: 0.45, y: 7.26, z: -0.35 }));
      break;
    }

    default:
      glassParts.push(boxPart(1.5, 2.0, 1.5, { y: 1.0, uvScale: { u: 1.5, v: 2.0 } }));
      break;
  }

  return {
    glassGeo: mergeOrNull(glassParts),
    trimGeo: mergeOrNull(trimParts),
    emisGeo: mergeOrNull(emisParts),
  };
}
