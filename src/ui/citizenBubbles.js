const QUOTES = {
  res: [
    '「今晚河岸煙火太美了，陽台就是搖滾區！」',
    '「樓下公園櫻花開得很茂盛，散步超舒服。」',
    '「搭高架捷運通勤只要 5 分鐘，真方便！」',
  ],
  com: [
    '「這棟摩天大樓的夜景霓虹是全城地標！」',
    '「剛簽下跨國大單，頂樓停機坪馬上起飛！」',
    '「河景辦公室讓團隊效率提升 200%！」',
  ],
  ind: [
    '「貨櫃碼頭今天吞吐量創歷史新高！」',
    '「屋頂太陽能與潔淨物流系統全速運轉中。」',
  ],
  landmark: [
    '「遊客蜂擁而至，這裡是打卡第一名景點！」',
    '「從觀景台俯瞰雙岸燈火，簡直像電影畫面。」',
  ],
  default: ['「整座城市充滿活力與未來感！」'],
};

/**
 * Day 27: Citizen Micro-Story & Live Building Telemetry Toast.
 * Displays an interactive citizen quote & stats bubble whenever a tile is selected.
 */
export class CitizenInspectorWidget {
  constructor(state) {
    this.state = state;
    this._el = null;
    this._hideTimer = null;

    if (typeof document !== 'undefined') {
      this._mount();
    }

    this._unsub = this.state.events.on('grid:selected', ({ gx, gz }) => {
      const tile = this.state.getTile(gx, gz);
      if (tile?.content) this.showForTile(gx, gz, tile.content);
    });
  }

  _mount() {
    const el = document.createElement('div');
    el.className = 'citizen-bubble glass-panel hidden';
    const hud = document.getElementById('hud-layer') || document.body;
    hud.appendChild(el);
    this._el = el;
  }

  showForTile(gx, gz, content) {
    if (!this._el) return;
    const type = content.type || '';
    const cat = type.startsWith('res')
      ? 'res'
      : type.startsWith('com')
      ? 'com'
      : type.startsWith('ind')
      ? 'ind'
      : type.startsWith('lm_')
      ? 'landmark'
      : 'default';

    const list = QUOTES[cat] || QUOTES.default;
    const quote = list[(gx * 7 + gz * 13) % list.length];
    const pop = cat === 'res' ? 40 + ((gx + gz) % 4) * 35 : cat === 'com' ? 85 : cat === 'landmark' ? 240 : 12;
    const tax = cat === 'com' ? 420 : cat === 'res' ? 180 : cat === 'ind' ? 260 : 95;

    this._el.innerHTML = `
      <div class="citizen-title">市民動態 · (${gx}, ${gz}) [${type}]</div>
      <div class="citizen-quote">${quote}</div>
      <div class="citizen-meta">活耀人口: ${pop} 人 · 預估稅收: +$${tax}/週期</div>
    `;
    this._el.classList.remove('hidden');

    if (this._hideTimer) clearTimeout(this._hideTimer);
    this._hideTimer = setTimeout(() => {
      if (this._el) this._el.classList.add('hidden');
    }, 5500);
  }

  dispose() {
    if (this._unsub) this._unsub();
    if (this._hideTimer) clearTimeout(this._hideTimer);
    if (this._el && this._el.parentNode) this._el.parentNode.removeChild(this._el);
  }
}
