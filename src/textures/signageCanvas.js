import * as THREE from 'three';

/**
 * Procedural Canvas2D Neon Sign Atlas + Live Scrolling Rooftop LED Billboard (Day 5).
 * Zero external image dependencies.
 */
export class SignageCanvasSystem {
  constructor(textures) {
    this.textures = textures;
    this._scrollOffset = 0;
    this._accum = 0;

    this._neonAtlas = this._buildNeonAtlas();
    this._ledCanvas = null;
    this._ledCtx = null;
    this._ledTexture = this._buildLiveLedTexture();
  }

  get neonAtlas() {
    return this._neonAtlas;
  }

  get ledTexture() {
    return this._ledTexture;
  }

  /**
   * 2x2 Quadrant Neon Signboard Atlas (512x512):
   * Q0 (top-left):     CYAN/PINK  "CAFE 24H"
   * Q1 (top-right):    AMBER/RED  "霓虹拉麵"
   * Q2 (bottom-left):  CYAN/BLUE  "TECH HUB"
   * Q3 (bottom-right): GOLD/PURP  "銀星百貨"
   */
  _buildNeonAtlas() {
    const drawAtlas = (isEmissive) => (ctx, w, h) => {
      ctx.fillStyle = isEmissive ? '#000000' : '#111827';
      ctx.fillRect(0, 0, w, h);

      const signs = [
        { qx: 0, qy: 0, bg: '#0f172a', border: '#38bdf8', text: 'CAFE 24H', sub: 'OPEN BAR', accent: '#f472b6' },
        { qx: 1, qy: 0, bg: '#1e1014', border: '#fb7185', text: '霓虹拉麵', sub: '深夜食堂', accent: '#fbbf24' },
        { qx: 0, qy: 1, bg: '#0c1629', border: '#22d3ee', text: 'TECH HUB', sub: 'AI TOWER', accent: '#818cf8' },
        { qx: 1, qy: 1, bg: '#1a1126', border: '#c084fc', text: '銀星百貨', sub: 'SKY PLAZA', accent: '#fcd34d' },
      ];

      const qw = w * 0.5;
      const qh = h * 0.5;

      for (const s of signs) {
        const x = s.qx * qw;
        const y = s.qy * qh;
        const pad = 14;

        if (!isEmissive) {
          ctx.fillStyle = s.bg;
          ctx.fillRect(x + 4, y + 4, qw - 8, qh - 8);
        }

        // Outer neon tube border
        ctx.strokeStyle = s.border;
        ctx.lineWidth = isEmissive ? 8 : 6;
        ctx.strokeRect(x + pad, y + pad, qw - pad * 2, qh - pad * 2);

        // Inner accent bar
        ctx.fillStyle = s.accent;
        ctx.fillRect(x + pad + 14, y + qh * 0.62, qw - (pad + 14) * 2, 5);

        // Main typography
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 40px "Noto Sans TC", "Inter", sans-serif';
        ctx.fillText(s.text, x + qw * 0.5, y + qh * 0.4);

        ctx.fillStyle = s.accent;
        ctx.font = 'bold 22px "Noto Sans TC", "Inter", sans-serif';
        ctx.fillText(s.sub, x + qw * 0.5, y + qh * 0.78);
      }
    };

    const map = this.textures.createCanvasTexture(
      'commercial_neon_atlas_map',
      512,
      512,
      drawAtlas(false),
      { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
    );

    const emissiveMap = this.textures.createCanvasTexture(
      'commercial_neon_atlas_emis',
      512,
      512,
      drawAtlas(true),
      { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping }
    );

    return { map, emissiveMap };
  }

  _buildLiveLedTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    this._ledCanvas = canvas;
    this._ledCtx = canvas.getContext('2d');

    this._redrawLed(0);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  _redrawLed(elapsed) {
    const ctx = this._ledCtx;
    if (!ctx) return;
    const w = 512;
    const h = 128;

    // Animated cyber gradient backdrop
    const hueShift = (elapsed * 22) % 360;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, `hsl(${hueShift}, 72%, 18%)`);
    grad.addColorStop(0.5, `hsl(${(hueShift + 55) % 360}, 78%, 22%)`);
    grad.addColorStop(1, `hsl(${(hueShift + 110) % 360}, 72%, 18%)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Neon top & bottom border rails
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 0, w, 6);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(0, h - 6, w, 6);

    // Subtle equalizer bars at bottom
    ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
    for (let i = 0; i < 32; i++) {
      const barH = 12 + Math.abs(Math.sin(elapsed * 4.5 + i * 0.45)) * 24;
      ctx.fillRect(i * 16 + 2, h - 8 - barH, 10, barH);
    }

    // Scrolling marquee text
    const msg = '★ LIVING 3D METROPOLIS · 歡迎來到數位都會 · SKYLINE PLAZA · 24H NEON DISTRICT ★   ';
    ctx.font = 'bold 42px "Noto Sans TC", "Inter", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    const textWidth = 1480;
    const x = -((this._scrollOffset) % textWidth);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(msg, x, h * 0.48);
    ctx.fillText(msg, x + textWidth, h * 0.48);

    // Subtle LED pixel scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }
  }

  update(delta, elapsed) {
    this._scrollOffset += delta * 95;
    this._accum += delta;
    if (this._accum >= 0.042) {
      this._accum = 0;
      this._redrawLed(elapsed);
      this._ledTexture.needsUpdate = true;
    }
  }

  dispose() {
    if (this._ledTexture) {
      this._ledTexture.dispose();
      this._ledTexture = null;
    }
    this._ledCanvas = null;
    this._ledCtx = null;
  }
}
