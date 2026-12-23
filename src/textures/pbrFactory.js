import * as THREE from 'three';

/**
 * Deterministic seeded PRNG (Mulberry32) so all procedural PBR textures
 * render identically across sessions and devices with zero external images.
 */
function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Seamless periodic integer hash in [0, 1].
 */
function hashPeriodic(ix, iy, periodX, periodY, seed) {
  const x = ((ix % periodX) + periodX) % periodX;
  const y = ((iy % periodY) + periodY) % periodY;
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * Seamless periodic 2D value noise in [0, 1].
 */
function valueNoisePeriodic(u, v, freqX, freqY, seed) {
  const x = u * freqX;
  const y = v * freqY;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);

  const n00 = hashPeriodic(x0, y0, freqX, freqY, seed);
  const n10 = hashPeriodic(x0 + 1, y0, freqX, freqY, seed);
  const n01 = hashPeriodic(x0, y0 + 1, freqX, freqY, seed);
  const n11 = hashPeriodic(x0 + 1, y0 + 1, freqX, freqY, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

/**
 * Multi-octave seamless periodic fBM noise in [0, 1].
 */
function fbmPeriodic(u, v, baseFreq, seed, octaves = 4) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoisePeriodic(u, v, freq, freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function createCanvasPair(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

function finalizeTexture(canvas, { colorSpace = THREE.NoColorSpace, repeatX = 1, repeatY = 1, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = colorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawTiledLine(ctx, size, x0, y0, x1, y1) {
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      ctx.beginPath();
      ctx.moveTo(x0 + ox * size, y0 + oy * size);
      ctx.lineTo(x1 + ox * size, y1 + oy * size);
      ctx.stroke();
    }
  }
}

function drawTiledRect(ctx, size, x, y, w, h) {
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      const rx = x + ox * size;
      const ry = y + oy * size;
      if (rx + w >= 0 && rx <= size && ry + h >= 0 && ry <= size) {
        ctx.fillRect(rx, ry, w, h);
      }
    }
  }
}

/**
 * Metadata catalog for the 6 core procedural PBR material sets introduced in Day 2.
 */
export const PBR_MATERIAL_SPECS = Object.freeze({
  asphalt: {
    id: 'asphalt',
    label: '柏油路面',
    shortLabel: '柏油路',
    description: '粗顆粒瀝青、輪胎磨痕、柏油裂縫修補與標線（暴雨自動呈現低粗糙度濕滑反光）',
    channels: ['map', 'roughnessMap', 'bumpMap'],
    metalness: 0.06,
    baseRoughness: 0.96,
    wetRoughness: 0.22,
    bumpScale: 0.065,
    emissive: 0x000000,
    emissiveDay: 0,
    emissiveNight: 0,
    envMapIntensity: 1.0,
    hasEmissive: false,
  },
  sidewalk: {
    id: 'sidewalk',
    label: '人行道磚',
    shortLabel: '人行道',
    description: '交錯花崗岩地磚、深凹勾縫、導盲黃磚與微青苔石縫層次',
    channels: ['map', 'roughnessMap', 'bumpMap'],
    metalness: 0.04,
    baseRoughness: 0.92,
    wetRoughness: 0.28,
    bumpScale: 0.095,
    emissive: 0x000000,
    emissiveDay: 0,
    emissiveNight: 0,
    envMapIntensity: 0.9,
    hasEmissive: false,
  },
  brick: {
    id: 'brick',
    label: '紅磚砌牆',
    shortLabel: '紅磚',
    description: '窯燒赤陶色階變化、石灰凹縫、微白華鹽斑與凹凸手工磚面',
    channels: ['map', 'roughnessMap', 'bumpMap'],
    metalness: 0.02,
    baseRoughness: 0.95,
    wetRoughness: 0.42,
    bumpScale: 0.13,
    emissive: 0x000000,
    emissiveDay: 0,
    emissiveNight: 0,
    envMapIntensity: 0.75,
    hasEmissive: false,
  },
  concrete: {
    id: 'concrete',
    label: '清水水泥',
    shortLabel: '清水模',
    description: '安藤風清水模分縫板、對稱拉桿圓孔、模板木紋微痕與雨水垂漬',
    channels: ['map', 'roughnessMap', 'bumpMap'],
    metalness: 0.05,
    baseRoughness: 0.9,
    wetRoughness: 0.34,
    bumpScale: 0.085,
    emissive: 0x000000,
    emissiveDay: 0,
    emissiveNight: 0,
    envMapIntensity: 0.85,
    hasEmissive: false,
  },
  curtainGlass: {
    id: 'curtainGlass',
    label: '玻璃帷幕',
    shortLabel: '玻璃帷幕',
    description: '陽極鋁合金龍骨、層間金屬腰帶、雙層天光反射玻璃與夜間冷暖商辦燈火',
    channels: ['map', 'roughnessMap', 'bumpMap', 'emissiveMap'],
    metalness: 0.42,
    baseRoughness: 0.88,
    wetRoughness: 0.38,
    bumpScale: 0.09,
    emissive: 0xffffff,
    emissiveDay: 0.04,
    emissiveNight: 1.55,
    envMapIntensity: 1.35,
    hasEmissive: true,
  },
  nightWindows: {
    id: 'nightWindows',
    label: '夜間錯峰窗格',
    shortLabel: '夜景窗格',
    description: '住宅／商住混用外牆與錯峰點燈窗格，含百葉簾、暖鎢絲與冷白螢光色溫層次',
    channels: ['map', 'roughnessMap', 'bumpMap', 'emissiveMap'],
    metalness: 0.14,
    baseRoughness: 0.92,
    wetRoughness: 0.44,
    bumpScale: 0.115,
    emissive: 0xffffff,
    emissiveDay: 0.03,
    emissiveNight: 1.85,
    envMapIntensity: 1.0,
    hasEmissive: true,
  },
});

/**
 * 1. Procedural Asphalt PBR Set (diffuse, roughness, bump)
 * Seamless coarse tarmac with tire wear bands, aggregate speckles,
 * branching tar-sealed cracks, oil stains, and optional lane markings.
 */
export function buildAsphaltPBR({ size = 512, marked = false, seed = 2021 } = {}) {
  const diff = createCanvasPair(size);
  const rough = createCanvasPair(size);
  const bump = createCanvasPair(size);

  const dImg = diff.ctx.createImageData(size, size);
  const rImg = rough.ctx.createImageData(size, size);
  const bImg = bump.ctx.createImageData(size, size);
  const rand = createRng(seed);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const macro = fbmPeriodic(u, v, 4, seed, 3);
      const grain = fbmPeriodic(u, v, 24, seed + 31, 3);
      const micro = valueNoisePeriodic(u, v, 96, 96, seed + 77);
      const sparkle = hashPeriodic(x, y, size, size, seed + 113);

      // Subtle vertical tire tracks slightly darker & smoother
      const t1 = Math.exp(-Math.pow((u - 0.28) / 0.085, 2));
      const t2 = Math.exp(-Math.pow((u - 0.72) / 0.085, 2));
      const tireWear = Math.max(t1, t2);

      // Puddle-ready low-roughness smooth patches (revealed dramatically during storms)
      const puddleMask = Math.max(0, (fbmPeriodic(u, v, 3, seed + 199, 2) - 0.56) * 2.4);

      const base = 42 + macro * 20 + (grain - 0.5) * 18 + (micro - 0.5) * 14;
      const quartz = sparkle > 0.965 ? 28 : sparkle < 0.04 ? -14 : 0;
      const wornTone = tireWear * -8 - puddleMask * 5;
      const luma = clampByte(base + quartz + wornTone);

      const rVal = clampByte(lerp(228, 138, tireWear * 0.55) - puddleMask * 78 + (micro - 0.5) * 26 - (sparkle > 0.965 ? 20 : 0));
      const bVal = clampByte(120 + (grain - 0.5) * 65 + (micro - 0.5) * 58 + (sparkle > 0.96 ? 38 : 0) - tireWear * 18);

      const i = (y * size + x) * 4;
      dImg.data[i] = luma;
      dImg.data[i + 1] = clampByte(luma + 2);
      dImg.data[i + 2] = clampByte(luma + 6);
      dImg.data[i + 3] = 255;

      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
      rImg.data[i + 3] = 255;

      bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bVal;
      bImg.data[i + 3] = 255;
    }
  }

  diff.ctx.putImageData(dImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);
  bump.ctx.putImageData(bImg, 0, 0);

  // Subtle oil stains tiled seamlessly across edges
  for (let s = 0; s < 5; s++) {
    const ox = rand() * size;
    const oy = rand() * size;
    const radius = 14 + rand() * 28;
    for (let tx = -1; tx <= 1; tx++) {
      for (let ty = -1; ty <= 1; ty++) {
        const cx = ox + tx * size;
        const cy = oy + ty * size;
        if (cx + radius < 0 || cx - radius > size || cy + radius < 0 || cy - radius > size) continue;

        const dGrad = diff.ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
        dGrad.addColorStop(0, 'rgba(18, 20, 26, 0.34)');
        dGrad.addColorStop(1, 'rgba(18, 20, 26, 0)');
        diff.ctx.fillStyle = dGrad;
        diff.ctx.beginPath();
        diff.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        diff.ctx.fill();

        const rGrad = rough.ctx.createRadialGradient(cx, cy, 2, cx, cy, radius);
        rGrad.addColorStop(0, 'rgba(56, 56, 56, 0.65)');
        rGrad.addColorStop(1, 'rgba(56, 56, 56, 0)');
        rough.ctx.fillStyle = rGrad;
        rough.ctx.beginPath();
        rough.ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        rough.ctx.fill();
      }
    }
  }

  // Branching tar-sealed hairline cracks (tiled cleanly across edges)
  for (let c = 0; c < 6; c++) {
    let cx = rand() * size;
    let cy = rand() * size;
    let angle = rand() * Math.PI * 2;
    const steps = 10 + Math.floor(rand() * 14);
    for (let st = 0; st < steps; st++) {
      const len = 10 + rand() * 18;
      angle += (rand() - 0.5) * 0.85;
      const nx = cx + Math.cos(angle) * len;
      const ny = cy + Math.sin(angle) * len;

      diff.ctx.strokeStyle = 'rgba(18, 20, 24, 0.72)';
      diff.ctx.lineWidth = 2.0;
      drawTiledLine(diff.ctx, size, cx, cy, nx, ny);

      // Tar sealant is noticeably glossier than surrounding aggregate
      rough.ctx.strokeStyle = 'rgba(62, 62, 62, 0.85)';
      rough.ctx.lineWidth = 3.2;
      drawTiledLine(rough.ctx, size, cx, cy, nx, ny);

      bump.ctx.strokeStyle = 'rgba(32, 32, 32, 0.85)';
      bump.ctx.lineWidth = 2.2;
      drawTiledLine(bump.ctx, size, cx, cy, nx, ny);

      cx = ((nx % size) + size) % size;
      cy = ((ny % size) + size) % size;
    }
  }

  // Optional crisp traffic markings (dashed center + solid shoulder lines)
  if (marked) {
    // Solid shoulder edge stripes
    const edgeOffset = size * 0.085;
    const edgeW = Math.max(4, size * 0.022);
    diff.ctx.fillStyle = 'rgba(232, 234, 230, 0.88)';
    diff.ctx.fillRect(edgeOffset, 0, edgeW, size);
    diff.ctx.fillRect(size - edgeOffset - edgeW, 0, edgeW, size);

    // Subtle yellow double-dashed centerline
    const dashW = Math.max(6, size * 0.024);
    const dashLen = size * 0.22;
    const gap = size * 0.28;
    diff.ctx.fillStyle = 'rgba(242, 198, 65, 0.9)';
    for (let y = size * 0.05; y < size; y += dashLen + gap) {
      diff.ctx.fillRect(size * 0.5 - dashW * 0.5, y, dashW, dashLen);
    }

    // Paint wears slightly smoother in roughness & slightly raised in bump
    rough.ctx.fillStyle = 'rgba(138, 138, 138, 0.55)';
    rough.ctx.fillRect(edgeOffset, 0, edgeW, size);
    rough.ctx.fillRect(size - edgeOffset - edgeW, 0, edgeW, size);
    for (let y = size * 0.05; y < size; y += dashLen + gap) {
      rough.ctx.fillRect(size * 0.5 - dashW * 0.5, y, dashW, dashLen);
    }

    bump.ctx.fillStyle = 'rgba(175, 175, 175, 0.45)';
    bump.ctx.fillRect(edgeOffset, 0, edgeW, size);
    bump.ctx.fillRect(size - edgeOffset - edgeW, 0, edgeW, size);

    // Subtle tire abrasion chipping over painted stripes
    diff.ctx.fillStyle = 'rgba(48, 52, 58, 0.26)';
    for (let k = 0; k < 240; k++) {
      const px = rand() < 0.35 ? size * 0.5 + (rand() - 0.5) * dashW : rand() < 0.5 ? edgeOffset + rand() * edgeW : size - edgeOffset - rand() * edgeW;
      diff.ctx.fillRect(px, rand() * size, 2 + rand() * 4, 2 + rand() * 5);
    }
  }

  return {
    map: finalizeTexture(diff.canvas, { colorSpace: THREE.SRGBColorSpace }),
    roughnessMap: finalizeTexture(rough.canvas),
    bumpMap: finalizeTexture(bump.canvas),
  };
}

/**
 * 2. Procedural Sidewalk Paver PBR Set (diffuse, roughness, bump)
 * Interlocking granite/concrete paving tiles with chamfered bevels,
 * subtle moss/grime joints, and an optional tactile yellow guide strip.
 */
export function buildSidewalkPBR({ size = 512, tactileStrip = false, seed = 3037 } = {}) {
  const diff = createCanvasPair(size);
  const rough = createCanvasPair(size);
  const bump = createCanvasPair(size);
  const rand = createRng(seed);

  // Dark recessed mortar base
  diff.ctx.fillStyle = '#4c5156';
  diff.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = '#f0f0f0'; // gritty matte mortar
  rough.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#1f1f1f'; // deeply recessed mortar
  bump.ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const cellH = size / rows;
  const cellW = size / cols;
  const gap = Math.max(4, Math.round(size * 0.01));

  for (let r = 0; r < rows; r++) {
    const rowOffset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cellW + rowOffset + gap * 0.5;
      const y = r * cellH + gap * 0.5;
      const w = cellW - gap;
      const h = cellH - gap;

      // Per-paver warm/cool stone drift
      const tone = 166 + (rand() - 0.5) * 32;
      const warm = (rand() - 0.45) * 14;
      const rr = clampByte(tone + warm);
      const gg = clampByte(tone + warm * 0.45 + (rand() - 0.5) * 6);
      const bb = clampByte(tone - warm * 0.35 + 4);

      diff.ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
      diff.ctx.fillRect(x, y, w, h);

      // Subtle bevel edge highlight (top/left) & shadow (bottom/right)
      diff.ctx.fillStyle = 'rgba(255,255,255,0.16)';
      diff.ctx.fillRect(x, y, w, 3);
      diff.ctx.fillRect(x, y, 3, h);
      diff.ctx.fillStyle = 'rgba(20,25,30,0.22)';
      diff.ctx.fillRect(x, y + h - 3, w, 3);
      diff.ctx.fillRect(x + w - 3, y, 3, h);

      // Subtle granite speckle inside each paver
      for (let s = 0; s < 55; s++) {
        const sx = x + 3 + rand() * (w - 6);
        const sy = y + 3 + rand() * (h - 6);
        const dark = rand() > 0.48;
        diff.ctx.fillStyle = dark ? 'rgba(55,60,66,0.16)' : 'rgba(248,248,250,0.18)';
        diff.ctx.fillRect(sx, sy, 2 + rand() * 2, 2 + rand() * 2);
      }

      // Roughness per stone (honed stone centers slightly glossier than edges)
      const rv = clampByte(142 + (rand() - 0.5) * 44);
      rough.ctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rough.ctx.fillRect(x, y, w, h);
      rough.ctx.strokeStyle = 'rgba(220,220,220,0.5)';
      rough.ctx.lineWidth = 3;
      rough.ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

      // Chamfered bump plate
      const bv = clampByte(192 + (rand() - 0.5) * 26);
      bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bump.ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
      bump.ctx.strokeStyle = '#9a9a9a';
      bump.ctx.lineWidth = 2;
      bump.ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    }
  }

  // Subtle organic moss hints in a few mortar corners
  diff.ctx.fillStyle = 'rgba(72, 98, 56, 0.28)';
  for (let m = 0; m < 38; m++) {
    const mr = Math.floor(rand() * rows);
    const mc = Math.floor(rand() * cols);
    const mx = mc * cellW + (mr % 2) * (cellW * 0.5) + (rand() - 0.5) * 8;
    const my = mr * cellH + (rand() - 0.5) * 4;
    diff.ctx.beginPath();
    diff.ctx.ellipse(mx, my, 4 + rand() * 8, 2 + rand() * 3, rand() * Math.PI, 0, Math.PI * 2);
    diff.ctx.fill();
  }

  // Optional bright yellow tactile guidance strip (great visual cue for tile rotation)
  if (tactileStrip) {
    const stripY = Math.round(size * 0.72);
    const stripH = Math.round(size * 0.14);
    const tileCount = 4;
    const tw = size / tileCount;

    for (let i = 0; i < tileCount; i++) {
      const tx = i * tw;
      diff.ctx.fillStyle = '#e5b822';
      diff.ctx.fillRect(tx + 2, stripY + 2, tw - 4, stripH - 4);
      diff.ctx.strokeStyle = '#9c7810';
      diff.ctx.lineWidth = 2;
      diff.ctx.strokeRect(tx + 2, stripY + 2, tw - 4, stripH - 4);

      rough.ctx.fillStyle = '#b4b4b4';
      rough.ctx.fillRect(tx + 2, stripY + 2, tw - 4, stripH - 4);
      bump.ctx.fillStyle = '#bdbdbd';
      bump.ctx.fillRect(tx + 2, stripY + 2, tw - 4, stripH - 4);

      // Raised tactile longitudinal ribs
      const ribCount = 4;
      for (let rb = 0; rb < ribCount; rb++) {
        const ry = stripY + 12 + rb * ((stripH - 24) / (ribCount - 1));
        diff.ctx.fillStyle = 'rgba(255, 240, 160, 0.55)';
        diff.ctx.fillRect(tx + 10, ry - 2, tw - 20, 4);
        diff.ctx.fillStyle = 'rgba(128, 92, 8, 0.4)';
        diff.ctx.fillRect(tx + 10, ry + 2, tw - 20, 2);

        bump.ctx.fillStyle = '#f8f8f8';
        bump.ctx.fillRect(tx + 10, ry - 3, tw - 20, 6);
      }
    }
  }

  return {
    map: finalizeTexture(diff.canvas, { colorSpace: THREE.SRGBColorSpace }),
    roughnessMap: finalizeTexture(rough.canvas),
    bumpMap: finalizeTexture(bump.canvas),
  };
}

/**
 * 3. Procedural Red Brick Masonry PBR Set (diffuse, roughness, bump)
 * Kiln-fired running bond terracotta brick with varied firing tones,
 * sandy mortar recesses, scorching specks, and subtle efflorescence.
 */
export function buildBrickPBR({ size = 512, seed = 4111 } = {}) {
  const diff = createCanvasPair(size);
  const rough = createCanvasPair(size);
  const bump = createCanvasPair(size);
  const rand = createRng(seed);

  // Warm sandy-gray mortar bed
  diff.ctx.fillStyle = '#a8a095';
  diff.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = '#f2f2f2';
  rough.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#242424';
  bump.ctx.fillRect(0, 0, size, size);

  const mortarNoise = createRng(seed + 5);
  for (let i = 0; i < 4500; i++) {
    const nx = mortarNoise() * size;
    const ny = mortarNoise() * size;
    const tone = mortarNoise() > 0.5 ? 'rgba(210,204,195,0.22)' : 'rgba(90,82,74,0.22)';
    diff.ctx.fillStyle = tone;
    diff.ctx.fillRect(nx, ny, 2, 2);
  }

  const rows = 12;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const mortar = Math.max(4, Math.round(size * 0.011));

  const palette = [
    [154, 66, 48],
    [140, 56, 42],
    [168, 78, 54],
    [126, 48, 38],
    [176, 92, 62],
    [108, 44, 38], // dark clinker brick
  ];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + mortar * 0.5;
      const y = r * rowH + mortar * 0.5;
      const w = colW - mortar;
      const h = rowH - mortar;

      const pick = palette[Math.floor(rand() * palette.length)];
      const jitter = (rand() - 0.5) * 20;
      const br = clampByte(pick[0] + jitter);
      const bg = clampByte(pick[1] + jitter * 0.55);
      const bb = clampByte(pick[2] + jitter * 0.45);

      diff.ctx.fillStyle = `rgb(${br},${bg},${bb})`;
      diff.ctx.fillRect(x, y, w, h);

      // Subtle kiln gradient across brick face
      const grad = diff.ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, 'rgba(255, 224, 198, 0.14)');
      grad.addColorStop(0.65, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(1, 'rgba(24, 10, 8, 0.24)');
      diff.ctx.fillStyle = grad;
      diff.ctx.fillRect(x, y, w, h);

      // Firing speckles & subtle chipped texture
      for (let s = 0; s < 26; s++) {
        const sx = x + 2 + rand() * (w - 4);
        const sy = y + 2 + rand() * (h - 4);
        diff.ctx.fillStyle = rand() > 0.35 ? 'rgba(38, 16, 12, 0.26)' : 'rgba(232, 198, 174, 0.2)';
        diff.ctx.fillRect(sx, sy, 1 + rand() * 3, 1 + rand() * 2);
      }

      // Clinker bricks slightly smoother/satin in roughnessMap
      const isClinker = pick[0] < 120;
      const rv = clampByte(isClinker ? 148 + rand() * 25 : 196 + (rand() - 0.5) * 32);
      rough.ctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rough.ctx.fillRect(x, y, w, h);

      // Elevated handmade brick height in bumpMap
      const bv = clampByte(188 + (rand() - 0.5) * 38);
      bump.ctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bump.ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      bump.ctx.fillStyle = 'rgba(130, 130, 130, 0.55)';
      bump.ctx.fillRect(x, y, w, 2);
      bump.ctx.fillRect(x, y + h - 2, w, 2);

      // Micro bump pits on clay
      for (let p = 0; p < 14; p++) {
        const pv = clampByte(bv - 30 - rand() * 35);
        bump.ctx.fillStyle = `rgb(${pv},${pv},${pv})`;
        bump.ctx.fillRect(x + 3 + rand() * (w - 6), y + 3 + rand() * (h - 6), 2, 2);
      }
    }
  }

  // Subtle vertical rainwater efflorescence streaks
  for (let e = 0; e < 7; e++) {
    const ex = rand() * size;
    const ey = rand() * size * 0.4;
    const ew = 16 + rand() * 36;
    const eh = 70 + rand() * 160;
    const grad = diff.ctx.createLinearGradient(ex, ey, ex, ey + eh);
    grad.addColorStop(0, 'rgba(226, 220, 212, 0.14)');
    grad.addColorStop(1, 'rgba(226, 220, 212, 0)');
    diff.ctx.fillStyle = grad;
    diff.ctx.fillRect(ex, ey, ew, eh);
  }

  return {
    map: finalizeTexture(diff.canvas, { colorSpace: THREE.SRGBColorSpace }),
    roughnessMap: finalizeTexture(rough.canvas),
    bumpMap: finalizeTexture(bump.canvas),
  };
}

/**
 * 4. Procedural Architectural Concrete (清水模) PBR Set (diffuse, roughness, bump)
 * Cast-in-place panel seams, symmetrical tie-rod cone holes with gentle drip stains,
 * faint formwork sheen, and seamless mineral mottling.
 */
export function buildConcretePBR({ size = 512, seed = 5199 } = {}) {
  const diff = createCanvasPair(size);
  const rough = createCanvasPair(size);
  const bump = createCanvasPair(size);
  const dImg = diff.ctx.createImageData(size, size);
  const rImg = rough.ctx.createImageData(size, size);
  const bImg = bump.ctx.createImageData(size, size);
  const rand = createRng(seed);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cloud = fbmPeriodic(u, v, 4, seed, 4);
      const streak = valueNoisePeriodic(u, v, 14, 3, seed + 23);
      const pore = valueNoisePeriodic(u, v, 64, 64, seed + 61);
      const speck = hashPeriodic(x, y, size, size, seed + 97);

      const base = 166 + (cloud - 0.5) * 28 + (streak - 0.5) * 14 + (pore - 0.5) * 10;
      const pin = speck < 0.025 ? -22 : speck > 0.985 ? 12 : 0;
      const luma = clampByte(base + pin);

      const rVal = clampByte(188 + (cloud - 0.5) * 44 + (pore - 0.5) * 24);
      const bVal = clampByte(142 + (pore - 0.5) * 40 + (cloud - 0.5) * 22 + (speck < 0.02 ? -42 : 0));

      const i = (y * size + x) * 4;
      dImg.data[i] = clampByte(luma - 2);
      dImg.data[i + 1] = luma;
      dImg.data[i + 2] = clampByte(luma + 4);
      dImg.data[i + 3] = 255;

      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = rVal;
      rImg.data[i + 3] = 255;

      bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bVal;
      bImg.data[i + 3] = 255;
    }
  }

  diff.ctx.putImageData(dImg, 0, 0);
  rough.ctx.putImageData(rImg, 0, 0);
  bump.ctx.putImageData(bImg, 0, 0);

  const cols = 2;
  const rows = 2;
  const pw = size / cols;
  const ph = size / rows;

  // Per-panel subtle tone shift
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = c * pw;
      const py = r * ph;
      const delta = (rand() - 0.5) * 16;
      diff.ctx.fillStyle = delta > 0 ? `rgba(255,255,255,${(delta / 255) * 0.7})` : `rgba(30,36,44,${(-delta / 255) * 0.85})`;
      diff.ctx.fillRect(px, py, pw, ph);

      // Horizontal seam shadow beneath top reveal
      const topGrad = diff.ctx.createLinearGradient(px, py, px, py + 24);
      topGrad.addColorStop(0, 'rgba(38, 44, 52, 0.14)');
      topGrad.addColorStop(1, 'rgba(38, 44, 52, 0)');
      diff.ctx.fillStyle = topGrad;
      diff.ctx.fillRect(px, py, pw, 24);

      // Recessed chamfered reveal joints
      diff.ctx.strokeStyle = 'rgba(54, 60, 68, 0.78)';
      diff.ctx.lineWidth = 4;
      diff.ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
      diff.ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      diff.ctx.lineWidth = 1.5;
      diff.ctx.strokeRect(px + 5, py + 5, pw - 10, ph - 10);

      rough.ctx.strokeStyle = 'rgba(232, 232, 232, 0.85)';
      rough.ctx.lineWidth = 5;
      rough.ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);

      bump.ctx.strokeStyle = '#2c2c2c';
      bump.ctx.lineWidth = 5;
      bump.ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);

      // Iconic architectural tie-rod cone holes (3x2 grid per panel)
      const hxCoords = [px + pw * 0.16, px + pw * 0.5, px + pw * 0.84];
      const hyCoords = [py + ph * 0.26, py + ph * 0.74];
      for (const hx of hxCoords) {
        for (const hy of hyCoords) {
          // Subtle drip stain below tie-rod hole
          const drip = diff.ctx.createLinearGradient(hx, hy, hx, hy + 28 + rand() * 14);
          drip.addColorStop(0, 'rgba(66, 62, 58, 0.28)');
          drip.addColorStop(1, 'rgba(66, 62, 58, 0)');
          diff.ctx.fillStyle = drip;
          diff.ctx.fillRect(hx - 4, hy + 4, 8, 36);

          // Inner recessed dark cone
          diff.ctx.fillStyle = 'rgba(58, 62, 68, 0.85)';
          diff.ctx.beginPath();
          diff.ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
          diff.ctx.fill();
          diff.ctx.fillStyle = 'rgba(130, 134, 140, 0.75)';
          diff.ctx.beginPath();
          diff.ctx.arc(hx + 1, hy + 1, 2.5, 0, Math.PI * 2);
          diff.ctx.fill();

          bump.ctx.fillStyle = '#141414';
          bump.ctx.beginPath();
          bump.ctx.arc(hx, hy, 6.2, 0, Math.PI * 2);
          bump.ctx.fill();

          rough.ctx.fillStyle = '#dcdcdc';
          rough.ctx.beginPath();
          rough.ctx.arc(hx, hy, 6.0, 0, Math.PI * 2);
          rough.ctx.fill();
        }
      }
    }
  }

  return {
    map: finalizeTexture(diff.canvas, { colorSpace: THREE.SRGBColorSpace }),
    roughnessMap: finalizeTexture(rough.canvas),
    bumpMap: finalizeTexture(bump.canvas),
  };
}

/**
 * 5. Procedural Curtain-Wall Glass PBR Set (diffuse, roughness, bump, emissive)
 * Anodized aluminum mullion grid, reflective blue-teal glazing with sky gradients,
 * interior floor depth, and staggered modern commercial lighting at night.
 */
export function buildCurtainGlassPBR({ size = 512, seed = 6217 } = {}) {
  const diff = createCanvasPair(size);
  const rough = createCanvasPair(size);
  const bump = createCanvasPair(size);
  const emis = createCanvasPair(size);
  const rand = createRng(seed);

  // Dark anodized aluminum mullions background
  diff.ctx.fillStyle = '#253140';
  diff.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = '#5c5c5c'; // satin metal mullions (~0.36)
  rough.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#e0e0e0'; // protruding mullions
  bump.ctx.fillRect(0, 0, size, size);
  emis.ctx.fillStyle = '#000000';
  emis.ctx.fillRect(0, 0, size, size);

  const floors = 6;
  const cols = 6;
  const fh = size / floors;
  const cw = size / cols;
  const framePad = Math.max(4, Math.round(size * 0.01));

  // Diagonal sky reflection sheen across whole facade sheet
  const globalSheen = (u, v) => Math.sin((u * 0.7 + v * 1.1) * Math.PI * 2) * 0.5 + 0.5;

  for (let f = 0; f < floors; f++) {
    const floorLitChance = 0.25 + rand() * 0.55; // office floors light up in clusters
    const floorTempCool = rand() > 0.3;
    const spandrelH = Math.round(fh * 0.26);
    const glassH = fh - spandrelH;
    const fy = f * fh;

    for (let c = 0; c < cols; c++) {
      const fx = c * cw;
      const gx = fx + framePad * 0.5;
      const gy = fy + framePad * 0.5;
      const gw = cw - framePad;
      const gh = glassH - framePad * 0.5;

      // Glass pane sky reflection gradient
      const sheen = globalSheen((c + 0.5) / cols, (f + 0.5) / floors);
      const grad = diff.ctx.createLinearGradient(gx, gy, gx + gw * 0.4, gy + gh);
      const rTop = clampByte(34 + sheen * 42 + (rand() - 0.5) * 14);
      const gTop = clampByte(78 + sheen * 58 + (rand() - 0.5) * 14);
      const bTop = clampByte(116 + sheen * 64 + (rand() - 0.5) * 16);
      const rBot = clampByte(18 + sheen * 20);
      const gBot = clampByte(42 + sheen * 32);
      const bBot = clampByte(70 + sheen * 36);
      grad.addColorStop(0, `rgb(${rTop},${gTop},${bTop})`);
      grad.addColorStop(0.58, `rgb(${Math.round((rTop + rBot) * 0.5)},${Math.round((gTop + gBot) * 0.5)},${Math.round((bTop + bBot) * 0.5)})`);
      grad.addColorStop(1, `rgb(${rBot},${gBot},${bBot})`);
      diff.ctx.fillStyle = grad;
      diff.ctx.fillRect(gx, gy, gw, gh);

      // Subtle diagonal mirror highlight stripe
      diff.ctx.fillStyle = 'rgba(205, 236, 255, 0.14)';
      diff.ctx.beginPath();
      diff.ctx.moveTo(gx, gy + gh * 0.35);
      diff.ctx.lineTo(gx + gw * 0.55, gy);
      diff.ctx.lineTo(gx + gw * 0.85, gy);
      diff.ctx.lineTo(gx, gy + gh * 0.72);
      diff.ctx.closePath();
      diff.ctx.fill();

      // Interior faint ceiling/blind hint
      if (rand() > 0.45) {
        const blindH = gh * (0.2 + rand() * 0.35);
        diff.ctx.fillStyle = 'rgba(180, 200, 215, 0.14)';
        diff.ctx.fillRect(gx + 2, gy + 2, gw - 4, blindH);
      }

      // Ultra-low roughness on glazing panes (mirror sky & lights)
      const rv = clampByte(24 + rand() * 20);
      rough.ctx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rough.ctx.fillRect(gx, gy, gw, gh);

      // Recessed glass plane in bumpMap
      bump.ctx.fillStyle = '#404040';
      bump.ctx.fillRect(gx, gy, gw, gh);

      // Spandrel opaque architectural metal panel below glass
      const sy = fy + glassH;
      const sh = spandrelH - framePad * 0.5;
      const spGrad = diff.ctx.createLinearGradient(gx, sy, gx, sy + sh);
      spGrad.addColorStop(0, '#364659');
      spGrad.addColorStop(1, '#263242');
      diff.ctx.fillStyle = spGrad;
      diff.ctx.fillRect(gx, sy, gw, sh);

      rough.ctx.fillStyle = '#7e7e7e'; // satin-matte spandrel
      rough.ctx.fillRect(gx, sy, gw, sh);
      bump.ctx.fillStyle = '#9e9e9e';
      bump.ctx.fillRect(gx, sy, gw, sh);

      // Fine horizontal transom bevel line
      diff.ctx.fillStyle = 'rgba(155, 185, 215, 0.25)';
      diff.ctx.fillRect(gx, sy, gw, 2);

      // Nighttime staggered office emissive window
      if (rand() < floorLitChance) {
        const bright = 0.55 + rand() * 0.45;
        let er;
        let eg;
        let eb;
        if (floorTempCool && rand() > 0.2) {
          er = Math.round(182 * bright);
          eg = Math.round(224 * bright);
          eb = Math.round(255 * bright);
        } else {
          er = Math.round(255 * bright);
          eg = Math.round(212 * bright);
          eb = Math.round(138 * bright);
        }
        const eGrad = emis.ctx.createLinearGradient(gx, gy, gx, gy + gh);
        eGrad.addColorStop(0, `rgb(${er},${eg},${eb})`);
        eGrad.addColorStop(0.7, `rgb(${Math.round(er * 0.85)},${Math.round(eg * 0.82)},${Math.round(eb * 0.8)})`);
        eGrad.addColorStop(1, `rgb(${Math.round(er * 0.48)},${Math.round(eg * 0.48)},${Math.round(eb * 0.52)})`);
        emis.ctx.fillStyle = eGrad;
        emis.ctx.fillRect(gx + 2, gy + 2, gw - 4, gh - 4);

        // Occasional interior partition or blind silhouettes in emissive
        if (rand() > 0.55) {
          emis.ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          const bh = gh * (0.18 + rand() * 0.25);
          emis.ctx.fillRect(gx + 2, gy + 2, gw - 4, bh);
        }
        // Subtle lower-desk silhouette shadow
        emis.ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        emis.ctx.fillRect(gx + 2, gy + gh * 0.78, gw * (0.35 + rand() * 0.45), gh * 0.22);
      }
    }
  }

  return {
    map: finalizeTexture(diff.canvas, { colorSpace: THREE.SRGBColorSpace }),
    roughnessMap: finalizeTexture(rough.canvas),
    bumpMap: finalizeTexture(bump.canvas),
    emissiveMap: finalizeTexture(emis.canvas, { colorSpace: THREE.SRGBColorSpace }),
  };
}

/**
 * 6. Procedural Staggered Night Windows PBR Set (diffuse, roughness, bump, emissive)
 * Architectural plaster/concrete facade with deeply recessed framed windows,
 * stone sills, drawn curtains/blinds, and warm/cool staggered night illumination.
 */
export function buildNightWindowsPBR({ size = 512, seed = 7331, occupancy = 0.62 } = {}) {
  const diff = createCanvasPair(size);
  const rough = createCanvasPair(size);
  const bump = createCanvasPair(size);
  const emis = createCanvasPair(size);
  const rand = createRng(seed);

  // Subtle architectural stone-plaster wall
  diff.ctx.fillStyle = '#c8c4bc';
  diff.ctx.fillRect(0, 0, size, size);
  rough.ctx.fillStyle = '#d8d8d8'; // matte wall
  rough.ctx.fillRect(0, 0, size, size);
  bump.ctx.fillStyle = '#b4b4b4';
  bump.ctx.fillRect(0, 0, size, size);
  emis.ctx.fillStyle = '#000000';
  emis.ctx.fillRect(0, 0, size, size);

  // Delicate architectural plaster speckle & horizontal floor courses
  for (let i = 0; i < 4200; i++) {
    const px = rand() * size;
    const py = rand() * size;
    diff.ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(92,88,80,0.14)';
    diff.ctx.fillRect(px, py, 2 + rand() * 2, 2);
  }

  const rows = 5;
  const cols = 4;
  const cellH = size / rows;
  const cellW = size / cols;

  const palette = [
    [255, 206, 128], // warm tungsten living room
    [255, 174, 88],  // cozy amber bedroom
    [216, 238, 255], // cool daylight fluorescent study/kitchen
    [255, 224, 168], // soft neutral lamp
    [138, 208, 255], // subtle TV / monitor glow
  ];

  for (let r = 0; r < rows; r++) {
    const fy = r * cellH;
    // Floor stringcourse molding band
    diff.ctx.fillStyle = '#aca79d';
    diff.ctx.fillRect(0, fy + cellH - 12, size, 12);
    diff.ctx.fillStyle = 'rgba(255,255,255,0.28)';
    diff.ctx.fillRect(0, fy + cellH - 12, size, 2);
    bump.ctx.fillStyle = '#dcdcdc';
    bump.ctx.fillRect(0, fy + cellH - 12, size, 12);

    for (let c = 0; c < cols; c++) {
      const fx = c * cellW;
      const winW = cellW * 0.58;
      const winH = cellH * 0.58;
      const wx = fx + (cellW - winW) * 0.5;
      const wy = fy + cellH * 0.16;

      // Exterior recess shadow border
      diff.ctx.fillStyle = '#6f6c66';
      diff.ctx.fillRect(wx - 4, wy - 4, winW + 8, winH + 8);
      bump.ctx.fillStyle = '#525252';
      bump.ctx.fillRect(wx - 3, wy - 3, winW + 6, winH + 6);

      // Daytime reflective dark glass pane
      const glassGrad = diff.ctx.createLinearGradient(wx, wy, wx, wy + winH);
      glassGrad.addColorStop(0, '#2a3e54');
      glassGrad.addColorStop(0.55, '#192636');
      glassGrad.addColorStop(1, '#101824');
      diff.ctx.fillStyle = glassGrad;
      diff.ctx.fillRect(wx, wy, winW, winH);

      // Daytime curtain glimpse
      if (rand() > 0.45) {
        diff.ctx.fillStyle = 'rgba(220, 214, 200, 0.22)';
        const cwSide = winW * (0.18 + rand() * 0.15);
        diff.ctx.fillRect(wx + 2, wy + 2, cwSide, winH - 4);
        diff.ctx.fillRect(wx + winW - cwSide - 2, wy + 2, cwSide, winH - 4);
      }

      // Smooth low-roughness window glass
      rough.ctx.fillStyle = '#202020';
      rough.ctx.fillRect(wx, wy, winW, winH);

      // Recessed glazing depth in bumpMap
      bump.ctx.fillStyle = '#1e1e1e';
      bump.ctx.fillRect(wx + 1, wy + 1, winW - 2, winH - 2);

      // Dark anodized window frame & center mullion
      diff.ctx.strokeStyle = '#31363d';
      diff.ctx.lineWidth = 4;
      diff.ctx.strokeRect(wx, wy, winW, winH);
      diff.ctx.fillStyle = '#31363d';
      diff.ctx.fillRect(wx + winW * 0.5 - 2, wy, 4, winH);
      if (rand() > 0.35) {
        diff.ctx.fillRect(wx, wy + winH * 0.58, winW, 3);
      }

      bump.ctx.fillStyle = '#9c9c9c';
      bump.ctx.fillRect(wx + winW * 0.5 - 2, wy, 4, winH);

      // Projecting stone window sill
      diff.ctx.fillStyle = '#dad5ca';
      diff.ctx.fillRect(wx - 7, wy + winH + 1, winW + 14, 8);
      diff.ctx.fillStyle = 'rgba(40,36,32,0.34)';
      diff.ctx.fillRect(wx - 6, wy + winH + 9, winW + 12, 4);
      bump.ctx.fillStyle = '#f2f2f2';
      bump.ctx.fillRect(wx - 7, wy + winH + 1, winW + 14, 8);

      // Staggered Night Emissive Illumination
      if (rand() < occupancy) {
        const col = palette[Math.floor(rand() * palette.length)];
        const intensity = 0.55 + rand() * 0.45;
        const er = Math.round(col[0] * intensity);
        const eg = Math.round(col[1] * intensity);
        const eb = Math.round(col[2] * intensity);

        // Soft interior ceiling-downward light gradient
        const eGrad = emis.ctx.createLinearGradient(wx, wy, wx, wy + winH);
        eGrad.addColorStop(0, `rgb(${er},${eg},${eb})`);
        eGrad.addColorStop(0.65, `rgb(${Math.round(er * 0.88)},${Math.round(eg * 0.83)},${Math.round(eb * 0.78)})`);
        eGrad.addColorStop(1, `rgb(${Math.round(er * 0.5)},${Math.round(eg * 0.45)},${Math.round(eb * 0.45)})`);
        emis.ctx.fillStyle = eGrad;
        emis.ctx.fillRect(wx + 2, wy + 2, winW - 4, winH - 4);

        // Optional drawn curtains or slatted blinds
        const drapeStyle = rand();
        if (drapeStyle < 0.32) {
          emis.ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
          const sideW = winW * (0.2 + rand() * 0.14);
          emis.ctx.fillRect(wx + 2, wy + 2, sideW, winH - 4);
          emis.ctx.fillRect(wx + winW - sideW - 2, wy + 2, sideW, winH - 4);
        } else if (drapeStyle < 0.62) {
          emis.ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
          const dropH = winH * (0.25 + rand() * 0.25);
          for (let sy = wy + 4; sy < wy + dropH; sy += 6) {
            emis.ctx.fillRect(wx + 2, sy, winW - 4, 3);
          }
        } else if (drapeStyle < 0.75) {
          // One side lit, one side shadowed
          emis.ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
          const half = rand() > 0.5 ? wx + 2 : wx + winW * 0.5 + 1;
          emis.ctx.fillRect(half, wy + 2, winW * 0.5 - 3, winH - 4);
        }

        // Crisp dark window frame bars over emissive light
        emis.ctx.fillStyle = '#000000';
        emis.ctx.fillRect(wx + winW * 0.5 - 2.5, wy, 5, winH);
        emis.ctx.fillRect(wx, wy + winH * 0.58 - 1, winW, 4);
      }
    }
  }

  return {
    map: finalizeTexture(diff.canvas, { colorSpace: THREE.SRGBColorSpace }),
    roughnessMap: finalizeTexture(rough.canvas),
    bumpMap: finalizeTexture(bump.canvas),
    emissiveMap: finalizeTexture(emis.canvas, { colorSpace: THREE.SRGBColorSpace }),
  };
}

/**
 * Dispatcher mapping a named PBR material key to its pure Canvas2D generator.
 */
export function generatePBRSet(name, options = {}) {
  switch (name) {
    case 'asphalt':
      return buildAsphaltPBR(options);
    case 'sidewalk':
      return buildSidewalkPBR(options);
    case 'brick':
      return buildBrickPBR(options);
    case 'concrete':
      return buildConcretePBR(options);
    case 'curtainGlass':
      return buildCurtainGlassPBR(options);
    case 'nightWindows':
      return buildNightWindowsPBR(options);
    default:
      throw new Error(`未知的程式化 PBR 貼圖類型：${name}`);
  }
}

/**
 * Utility to render a small data URL preview swatch from a cached CanvasTexture
 * so the HUD build toolbar displays authentic procedural PBR thumbnails.
 */
export function textureToThumbnailDataURL(texture, size = 48) {
  if (!texture || !texture.image) return '';
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.drawImage(texture.image, 0, 0, size, size);
  return c.toDataURL('image/png');
}

export { drawTiledRect };
