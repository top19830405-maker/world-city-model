import * as THREE from 'three';
import { PerfMonitor } from './perfMonitor.js';
import { HeatmapOverlay } from './heatmapOverlay.js';
import { TILE_ECONOMICS } from '../core/economy.js';
import { PBR_MATERIAL_SPECS } from '../textures/index.js';
import { PBR_PALETTE_ITEMS, PBR_PALETTE_MAP } from '../world/gridInteraction.js';
import { RESIDENTIAL_SPECS } from '../buildings/residential.js';
import { COMMERCIAL_SPECS } from '../buildings/commercial.js';
import { INDUSTRIAL_SPECS } from '../buildings/industrial.js';
import { LANDMARK_SPECS } from '../buildings/landmarks.js';
import { TOOL_TYPES, WEATHER_TYPES } from '../core/state.js';

const TERRAIN_LABELS = {
  land: '可建陸地',
  embankment: '河堤步道（可建）',
  water: '河道水面（禁建）',
};

/**
 * Glassmorphism HUD & UI Controller (Days 1, 2, 12, 15).
 * Day 2 adds interactive Inspect/Build/Demolish modes, 6 live Canvas2D PBR swatch
 * thumbnails, Rotation (R), Undo/Redo indicators, Tile Inspector, and lightweight
 * Day/Night + Wetness preview controls to verify PBR channels immediately.
 */
export class UIManager {
  constructor(engine, state, textures) {
    this.engine = engine;
    this.state = state;
    this.textures = textures;

    this._statsEl = document.getElementById('hud-stats');
    this._toolbarEl = document.getElementById('hud-toolbar');
    this._inspectorEl = document.getElementById('hud-inspector');
    this._gridVisible = true;
    this._unsubs = [];

    // Scratch colors for zero-alloc Day 2 environment preview slider
    this._dayBg = new THREE.Color(0x9bc4e8);
    this._sunsetBg = new THREE.Color(0xd97b54);
    this._nightBg = new THREE.Color(0x0b1224);
    this._dayFog = new THREE.Color(0xb8d4ec);
    this._sunsetFog = new THREE.Color(0xc78169);
    this._nightFog = new THREE.Color(0x0d1528);
    this._daySun = new THREE.Color(0xfff5e4);
    this._sunsetSun = new THREE.Color(0xff9b54);
    this._nightSun = new THREE.Color(0x8cb0e8);
    this._tmpBg = new THREE.Color();
    this._tmpFog = new THREE.Color();
    this._tmpSun = new THREE.Color();
    this._tmpSky = new THREE.Color();

    this.perfMonitor = new PerfMonitor(state, this._statsEl);
    this.heatmap = new HeatmapOverlay(engine.scene, state);
    this._activeCategory = 'all';
    this._initEconomyPills();
    this._renderToolbar();
    this._renderInspector();
    this._bindEvents();

    // Sync initial time-of-day preview visuals cleanly
    this._applyTimePreview(this.state.timeOfDay);
  }

  _initEconomyPills() {
    if (!this._statsEl) return;
    const mkPill = (id, text) => {
      const el = document.createElement('span');
      el.id = id;
      el.className = 'stat-pill';
      el.textContent = text;
      this._statsEl.prepend(el);
      return el;
    };
    this._happyPill = mkPill('stat-happy', '幸福 80%');
    this._powerPill = mkPill('stat-power', '電力 0/50');
    this._popPill = mkPill('stat-pop', '人口 0');
    this._fundsPill = mkPill('stat-funds', '$50,000');
    this._renderEconomy(this.state.economy);
  }

  _renderEconomy(eco) {
    if (!eco) return;
    if (this._fundsPill) this._fundsPill.textContent = `$${(eco.funds ?? 0).toLocaleString()}`;
    if (this._popPill) this._popPill.textContent = `人口 ${(eco.population ?? 0).toLocaleString()}`;
    if (this._powerPill) {
      this._powerPill.textContent = `電力 ${eco.powerUsed ?? 0}/${eco.powerProduced ?? 0}`;
      this._powerPill.dataset.health = (eco.powerUsed ?? 0) <= (eco.powerProduced ?? 0) ? 'good' : 'crit';
    }
    if (this._happyPill) {
      this._happyPill.textContent = `幸福 ${eco.happiness ?? 80}%`;
      this._happyPill.dataset.health = (eco.happiness ?? 80) >= 70 ? 'good' : 'warn';
    }
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyG' && !e.ctrlKey && !e.metaKey) {
        this._toggleGrid();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);

    this._unsubs.push(
      this.state.events.on('ui:toolChanged', () => {
        this._syncToolbarStates();
        this._updateInspectorTile();
      }),
      this.state.events.on('ui:rotationChanged', () => {
        this._syncToolbarStates();
        this._updateInspectorTile();
      }),
      this.state.events.on('ui:variantChanged', () => {
        this._syncToolbarStates();
        this._updateInspectorTile();
      }),
      this.state.events.on('history:changed', (summary) => {
        this._syncHistoryButtons(summary);
      }),
      this.state.events.on('grid:hoverChanged', () => {
        this._updateInspectorTile();
      }),
      this.state.events.on('grid:selectionChanged', () => {
        this._updateInspectorTile();
      }),
      this.state.events.on('grid:tileChanged', () => {
        this._updateInspectorTile();
      }),
      this.state.events.on('economy:updated', (eco) => {
        this._renderEconomy(eco);
      })
    );
  }

  _renderToolbar() {
    if (!this._toolbarEl) return;
    this._toolbarEl.innerHTML = '';

    // Row 1: Interaction modes & editing actions
    const topRow = document.createElement('div');
    topRow.className = 'toolbar-row';

    this._inspectBtn = this._makeBtn('檢視', () => {
      this.state.setActiveTool(TOOL_TYPES.INSPECT);
      if (this._buildDrawer) this._buildDrawer.classList.add('hidden');
    });
    this._buildBtn = this._makeBtn('建造 ▾', () => {
      const opening = this._buildDrawer?.classList.contains('hidden');
      this.state.setActiveTool(TOOL_TYPES.BUILD, this.state.activePaletteItem);
      if (this._buildDrawer) this._buildDrawer.classList.toggle('hidden', !opening);
      if (opening && this._moreDrawer) this._moreDrawer.classList.add('hidden');
    });
    this._demolishBtn = this._makeBtn('拆除', () => {
      this.state.setActiveTool(TOOL_TYPES.DEMOLISH);
      if (this._buildDrawer) this._buildDrawer.classList.add('hidden');
    });
    this._demolishBtn.classList.add('danger');

    this._rotBtn = this._makeBtn('旋轉 0°', () => this.state.rotateBuild(1));
    this._variantBtn = this._makeBtn('變體: 自動', () => {
      const order = [-1, 0, 1, 2];
      const nextIdx = (order.indexOf(this.state.buildVariant) + 1) % order.length;
      this.state.setBuildVariant(order[nextIdx]);
    });
    this._undoBtn = this._makeBtn('復原', () => this.state.history.undo());
    this._redoBtn = this._makeBtn('重做', () => this.state.history.redo());

    // Compact View Mode cycler
    const camModes = [
      { id: 'orbit', label: '視角: 軌道' },
      { id: 'cinematic', label: '視角: 空拍' },
      { id: 'follow', label: '視角: 列車' },
      { id: 'street', label: '視角: 街頭' },
    ];
    let camIdx = 0;
    this._camModeCycleBtn = this._makeBtn(camModes[0].label, () => {
      camIdx = (camIdx + 1) % camModes.length;
      this.state.setCameraMode(camModes[camIdx].id);
    });
    this.state.events.on('camera:modeChanged', ({ mode }) => {
      const foundIdx = camModes.findIndex((c) => c.id === mode);
      if (foundIdx >= 0) {
        camIdx = foundIdx;
        this._camModeCycleBtn.textContent = camModes[camIdx].label;
      }
    });

    // Landmark / Twin-City Tour cycler
    const tourOrder = [
      { id: 'overview', label: '導覽: 雙城全景' },
      { id: 'westcity', label: '導覽: 西岸海灣城' },
      { id: 'valleyhsr', label: '導覽: 城際高鐵谷' },
      { id: 'eastcity', label: '導覽: 東岸科技城' },
      { id: 'bamboo', label: '導覽: 竹節高塔' },
      { id: 'ferris', label: '導覽: 摩天輪' },
      { id: 'lighthouse', label: '導覽: 旋轉燈塔' },
      { id: 'watershow', label: '導覽: 河面水舞' },
    ];
    let tourIdx = 0;
    this._tourBtn = this._makeBtn(tourOrder[0].label, () => {
      tourIdx = (tourIdx + 1) % tourOrder.length;
      const cur = tourOrder[tourIdx];
      this._tourBtn.textContent = cur.label;
      this.state.events.emit('ui:tourLandmark', cur.id);
    });

    // NEW: Simulation Speed cycler (Pause / 1x / 2x / 4x)
    const speedOrder = [
      { val: 1, label: '倍速: 1×' },
      { val: 2, label: '倍速: 2×' },
      { val: 4, label: '倍速: 4×' },
      { val: 0, label: '倍速: 暫停' },
    ];
    let speedIdx = 0;
    this._speedBtn = this._makeBtn(speedOrder[0].label, () => {
      speedIdx = (speedIdx + 1) % speedOrder.length;
      const cur = speedOrder[speedIdx];
      this._speedBtn.textContent = cur.label;
      this._speedBtn.classList.toggle('active', cur.val !== 1);
      if (this.engine?.setTimeScale) this.engine.setTimeScale(cur.val);
    });

    // NEW: Quick Time-of-Day preset cycler
    const timePresets = [
      { h: 9.5, label: '時段: 早晨' },
      { h: 13.5, label: '時段: 正午' },
      { h: 17.8, label: '時段: 黃昏' },
      { h: 22.0, label: '時段: 深夜' },
    ];
    let timeIdx = 0;
    this._timePresetBtn = this._makeBtn(timePresets[0].label, () => {
      timeIdx = (timeIdx + 1) % timePresets.length;
      const cur = timePresets[timeIdx];
      this._timePresetBtn.textContent = cur.label;
      this.state.events.emit('ui:setTimeOfDay', cur.h);
    });

    // NEW: Quick Weather cycler
    const weatherPresets = [
      { id: 'clear', label: '天氣: 晴朗' },
      { id: 'cloudy', label: '天氣: 多雲' },
      { id: 'rain', label: '天氣: 細雨' },
      { id: 'storm', label: '天氣: 暴雨' },
      { id: 'fog', label: '天氣: 濃霧' },
    ];
    let weatherIdx = 0;
    this._weatherPresetBtn = this._makeBtn(weatherPresets[0].label, () => {
      weatherIdx = (weatherIdx + 1) % weatherPresets.length;
      const cur = weatherPresets[weatherIdx];
      this._weatherPresetBtn.textContent = cur.label;
      this.state.events.emit('ui:setWeather', cur.id);
    });

    // Season cycler
    const seasonOrder = [
      { id: 'spring', label: '季節: 春櫻' },
      { id: 'summer', label: '季節: 盛夏' },
      { id: 'autumn', label: '季節: 秋楓' },
      { id: 'winter', label: '季節: 冬雪' },
    ];
    let seasonIdx = 0;
    this._seasonBtn = this._makeBtn(seasonOrder[0].label, () => {
      seasonIdx = (seasonIdx + 1) % seasonOrder.length;
      const cur = seasonOrder[seasonIdx];
      this._seasonBtn.textContent = cur.label;
      this.state.events.emit('ui:setSeason', cur.id);
    });

    // NEW: Graphics Quality preset cycler (Low / Medium / High)
    const qualityOrder = [
      { id: 'medium', label: '畫質: 中' },
      { id: 'low', label: '畫質: 極速' },
      { id: 'high', label: '畫質: 高' },
    ];
    let qualityIdx = 0;
    this._qualityBtn = this._makeBtn(qualityOrder[0].label, () => {
      qualityIdx = (qualityIdx + 1) % qualityOrder.length;
      const cur = qualityOrder[qualityIdx];
      this._qualityBtn.textContent = cur.label;
      if (this.engine?.setQuality) this.engine.setQuality(cur.id);
    });

    // More Options drawer toggle
    this._moreBtn = this._makeBtn('更多選項 ▾', () => {
      const opening = this._moreDrawer?.classList.contains('hidden');
      if (this._moreDrawer) this._moreDrawer.classList.toggle('hidden', !opening);
      this._moreBtn.classList.toggle('active', opening);
      if (opening && this._buildDrawer) this._buildDrawer.classList.add('hidden');
    });

    topRow.append(
      this._inspectBtn,
      this._buildBtn,
      this._demolishBtn,
      this._makeDivider(),
      this._rotBtn,
      this._undoBtn,
      this._redoBtn,
      this._makeDivider(),
      this._camModeCycleBtn,
      this._tourBtn,
      this._speedBtn,
      this._makeDivider(),
      this._timePresetBtn,
      this._weatherPresetBtn,
      this._seasonBtn,
      this._makeDivider(),
      this._qualityBtn,
      this._moreBtn
    );

    // Collapsible Advanced Controls Drawer (hidden by default so viewport stays ultra-clean!)
    const moreDrawer = document.createElement('div');
    moreDrawer.className = 'more-drawer hidden';
    this._moreDrawer = moreDrawer;

    // Drawer Row A: Performance & Camera
    const perfRow = document.createElement('div');
    perfRow.className = 'toolbar-row';

    let shadowsOn = true;
    const shadowsBtn = this._makeBtn('陰影: 開', () => {
      shadowsOn = !shadowsOn;
      shadowsBtn.textContent = shadowsOn ? '陰影: 開' : '陰影: 關';
      shadowsBtn.classList.toggle('active', shadowsOn);
      if (this.engine?.setShadowsEnabled) this.engine.setShadowsEnabled(shadowsOn);
    });
    shadowsBtn.classList.add('active');

    let bloomOn = true;
    const bloomBtn = this._makeBtn('泛光: 開', () => {
      bloomOn = !bloomOn;
      bloomBtn.textContent = bloomOn ? '泛光: 開' : '泛光: 關';
      bloomBtn.classList.toggle('active', bloomOn);
      if (this.engine?.setBloomEnabled) this.engine.setBloomEnabled(bloomOn);
    });
    bloomBtn.classList.add('active');

    const resetCamBtn = this._makeBtn('重置鏡頭', () => {
      if (this.engine?.resetCamera) this.engine.resetCamera();
    });

    let widgetsOn = false;
    const widgetsBtn = this._makeBtn('雷達/圖表: 關', () => {
      widgetsOn = !widgetsOn;
      widgetsBtn.textContent = widgetsOn ? '雷達/圖表: 開' : '雷達/圖表: 關';
      widgetsBtn.classList.toggle('active', widgetsOn);
      this.state.events.emit('ui:toggleWidgets', widgetsOn);
    });

    let inspectorOn = false;
    const inspectorBtn = this._makeBtn('右側面板: 關', () => {
      inspectorOn = !inspectorOn;
      inspectorBtn.textContent = inspectorOn ? '右側面板: 開' : '右側面板: 關';
      inspectorBtn.classList.toggle('active', inspectorOn);
      if (this._inspectorEl) this._inspectorEl.classList.toggle('hidden', !inspectorOn);
    });
    if (this._inspectorEl) this._inspectorEl.classList.add('hidden');

    this._gridBtn = this._makeBtn('格線 (G)', () => this._toggleGrid());
    this._gridBtn.classList.add('active');

    perfRow.append(shadowsBtn, bloomBtn, resetCamBtn, this._makeDivider(), widgetsBtn, inspectorBtn, this._gridBtn, this._variantBtn);

    // Drawer Row B: City, FX & Photo Studio
    const fxRow = document.createElement('div');
    fxRow.className = 'toolbar-row';

    this._flagshipBtn = this._makeBtn('雙城旗艦', () => this.state.events.emit('ui:loadFlagshipCity'));
    this._showcaseBtn = this._makeBtn('示範區', () => this.state.events.emit('ui:loadShowcase'));
    this._clearBtn = this._makeBtn('清空', () => this.state.events.emit('ui:clearAllTiles'));

    let aiOn = false;
    this._aiPlannerBtn = this._makeBtn('AI 擴建', () => {
      aiOn = !aiOn;
      this._aiPlannerBtn.classList.toggle('active', aiOn);
      this.state.events.emit('ui:toggleAutoPlanner', aiOn);
    });

    this._fireworksBtn = this._makeBtn('煙火 (F)', () => this.state.events.emit('ui:launchFireworks'));

    let trailsOn = false;
    this._trailsBtn = this._makeBtn('光軌', () => {
      trailsOn = !trailsOn;
      this._trailsBtn.classList.toggle('active', trailsOn);
      this.state.events.emit('ui:toggleLightTrails', trailsOn);
    });

    let festivalOn = false;
    this._festivalBtn = this._makeBtn('水燈節', () => {
      festivalOn = !festivalOn;
      this._festivalBtn.classList.toggle('active', festivalOn);
      this.state.events.emit('ui:toggleFestival', festivalOn);
    });

    this._filterBtn = this._makeBtn('濾鏡: 原色', () => this.state.events.emit('ui:cyclePhotoFilter'));
    this.state.events.on('photo:filterChanged', (p) => {
      if (this._filterBtn && p?.label) this._filterBtn.textContent = p.label;
    });
    this._pngBtn = this._makeBtn('拍 PNG', () => this.state.events.emit('ui:capturePng'));
    this._screenshotBtn = this._makeBtn('截圖 (H)', () => this.state.events.emit('ui:toggleScreenshotMode'));

    fxRow.append(
      this._flagshipBtn,
      this._showcaseBtn,
      this._aiPlannerBtn,
      this._clearBtn,
      this._makeDivider(),
      this._fireworksBtn,
      this._trailsBtn,
      this._festivalBtn,
      this._filterBtn,
      this._pngBtn,
      this._screenshotBtn
    );

    // Drawer Row C: Save / Share / Audio
    const ioRow = document.createElement('div');
    ioRow.className = 'toolbar-row';

    this._exportBtn = this._makeBtn('匯出 JSON', () => this.state.events.emit('ui:exportSave'));
    const importInput = document.createElement('input');
    importInput.type = 'file';
    importInput.accept = '.json,application/json';
    importInput.style.display = 'none';
    importInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      this.state.events.emit('ui:importSave', text);
      importInput.value = '';
    });
    this._importBtn = this._makeBtn('匯入 JSON', () => importInput.click());
    this._shareBtn = this._makeBtn('分享連結', () => {
      this.state.events.emit('ui:shareCityUrl');
      this._shareBtn.textContent = '已複製連結!';
      setTimeout(() => {
        if (this._shareBtn) this._shareBtn.textContent = '分享連結';
      }, 2000);
    });

    let ambMuted = false;
    this._ambientMuteBtn = this._makeBtn('環境音: 開', () => {
      ambMuted = !ambMuted;
      this._ambientMuteBtn.textContent = ambMuted ? '環境音: 關' : '環境音: 開';
      this._ambientMuteBtn.classList.toggle('active', !ambMuted);
      this.state.events.emit('ui:toggleAmbientMute', ambMuted);
    });
    this._ambientMuteBtn.classList.add('active');

    let sfxMuted = false;
    this._sfxMuteBtn = this._makeBtn('音效: 開', () => {
      sfxMuted = !sfxMuted;
      this._sfxMuteBtn.textContent = sfxMuted ? '音效: 關' : '音效: 開';
      this._sfxMuteBtn.classList.toggle('active', !sfxMuted);
      this.state.events.emit('ui:toggleSfxMute', sfxMuted);
    });
    this._sfxMuteBtn.classList.add('active');

    ioRow.append(
      this._exportBtn,
      this._importBtn,
      importInput,
      this._shareBtn,
      this._makeDivider(),
      this._ambientMuteBtn,
      this._sfxMuteBtn
    );

    moreDrawer.append(perfRow, fxRow, ioRow);

    // Collapsible Build Palette Drawer (hidden by default until clicking 建造!)
    const swatchRow = document.createElement('div');
    swatchRow.className = 'swatch-row hidden';
    this._buildDrawer = swatchRow;
    this._swatchBtns = new Map();

    for (const item of PBR_PALETTE_ITEMS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn';
      btn.title = item.description;

      const thumb = document.createElement('img');
      thumb.className = 'swatch-thumb';
      thumb.alt = item.label;
      if (this.textures) {
        if (item.isRoadSystem) {
          const crossTex = this.textures._textureCache.get('road_tile_cross_map');
          thumb.src = this.textures.getThumbnail(item.pbrKey, item.pbrOptions, 40);
          if (crossTex && crossTex.image && typeof crossTex.image.toDataURL === 'function') {
            thumb.src = crossTex.image.toDataURL('image/png');
          }
        } else {
          thumb.src = this.textures.getThumbnail(item.pbrKey, item.pbrOptions, 40);
        }
      }

      const meta = document.createElement('span');
      meta.className = 'swatch-meta';
      const title = document.createElement('span');
      title.textContent = item.shortLabel;
      meta.append(title);

      btn.append(thumb, meta);
      btn.addEventListener('click', () => {
        this.state.setActiveTool(TOOL_TYPES.BUILD, item.id);
      });
      this._swatchBtns.set(item.id, btn);
      swatchRow.appendChild(btn);
    }

    this._hintEl = document.createElement('span');
    this._hintEl.className = 'toolbar-placeholder hidden';

    this._toolbarEl.append(moreDrawer, swatchRow, topRow, this._hintEl);
    this._syncToolbarStates();
    this._syncHistoryButtons(this.state.history.getSummary());
  }

  _renderInspector() {
    if (!this._inspectorEl) return;
    this._inspectorEl.innerHTML = '';

    // Section 1: Tile & PBR channel inspection
    const tileSec = document.createElement('div');
    tileSec.className = 'inspector-section';
    const tileTitle = document.createElement('div');
    tileTitle.className = 'inspector-title';
    tileTitle.textContent = '格線與 PBR 材質檢視';

    this._tileCoordsEl = this._makeInfoRow(tileSec, '座標 / 地形', '--');
    this._tileObjEl = this._makeInfoRow(tileSec, '物件', '空地');
    this._tileRotEl = this._makeInfoRow(tileSec, '朝向 / 構件', '--');

    this._tileDescEl = document.createElement('div');
    this._tileDescEl.className = 'inspector-desc';
    this._tileChannelsEl = document.createElement('div');
    this._tileChannelsEl.className = 'channel-badges';

    tileSec.prepend(tileTitle);
    tileSec.append(this._tileDescEl, this._tileChannelsEl);

    const divider = document.createElement('div');
    divider.className = 'inspector-divider';

    // Section 2: Lightweight Day/Night & Wetness PBR Verification Preview
    const envSec = document.createElement('div');
    envSec.className = 'inspector-section';
    const envTitle = document.createElement('div');
    envTitle.className = 'inspector-title';
    envTitle.textContent = 'PBR 晝夜 / 雨濕預覽';

    // Time slider
    const timeRow = document.createElement('div');
    timeRow.className = 'inspector-row';
    const timeLbl = document.createElement('span');
    timeLbl.className = 'inspector-label';
    timeLbl.textContent = '時間（驗證夜間窗燈）';
    this._timeValEl = document.createElement('span');
    this._timeValEl.className = 'inspector-value';
    timeRow.append(timeLbl, this._timeValEl);

    this._timeSlider = document.createElement('input');
    this._timeSlider.type = 'range';
    this._timeSlider.min = '0';
    this._timeSlider.max = '24';
    this._timeSlider.step = '0.25';
    this._timeSlider.value = String(this.state.timeOfDay);
    this._timeSlider.className = 'preview-slider';
    this._timeSlider.addEventListener('input', () => {
      this._applyTimePreview(parseFloat(this._timeSlider.value));
    });

    const timeChips = document.createElement('div');
    timeChips.className = 'chip-row';
    const presets = [
      { label: '正午', h: 12.0 },
      { label: '黃昏', h: 18.25 },
      { label: '深夜', h: 22.5 },
    ];
    for (const p of presets) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-btn';
      chip.textContent = p.label;
      chip.addEventListener('click', () => {
        this._timeSlider.value = String(p.h);
        this.state.events.emit('ui:setTimeOfDay', p.h);
        this._applyTimePreview(p.h);
      });
      timeChips.appendChild(chip);
    }
    let autoTime = false;
    const autoTimeChip = document.createElement('button');
    autoTimeChip.type = 'button';
    autoTimeChip.className = 'chip-btn';
    autoTimeChip.textContent = '自動流逝';
    autoTimeChip.addEventListener('click', () => {
      autoTime = !autoTime;
      autoTimeChip.classList.toggle('active', autoTime);
      this.state.events.emit('ui:toggleDayNightCycle', autoTime);
    });
    timeChips.appendChild(autoTimeChip);

    // Wetness slider
    const wetRow = document.createElement('div');
    wetRow.className = 'inspector-row';
    const wetLbl = document.createElement('span');
    wetLbl.className = 'inspector-label';
    wetLbl.textContent = '表面濕度（暴雨反光）';
    this._wetValEl = document.createElement('span');
    this._wetValEl.className = 'inspector-value';
    wetRow.append(wetLbl, this._wetValEl);

    this._wetSlider = document.createElement('input');
    this._wetSlider.type = 'range';
    this._wetSlider.min = '0';
    this._wetSlider.max = '1';
    this._wetSlider.step = '0.05';
    this._wetSlider.value = String(this.state.wetness);
    this._wetSlider.className = 'preview-slider';
    this._wetSlider.addEventListener('input', () => {
      this._applyWetnessPreview(parseFloat(this._wetSlider.value));
    });

    const wetChips = document.createElement('div');
    wetChips.className = 'chip-row';
    const weatherPresets = [
      { label: '烈日', type: WEATHER_TYPES.HEATWAVE },
      { label: '晴朗', type: WEATHER_TYPES.CLEAR },
      { label: '陰天', type: WEATHER_TYPES.OVERCAST },
      { label: '暴雨', type: WEATHER_TYPES.STORM },
      { label: '濃霧', type: WEATHER_TYPES.FOG },
    ];
    for (const p of weatherPresets) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-btn';
      chip.textContent = p.label;
      chip.addEventListener('click', () => {
        this.state.events.emit('ui:setWeather', p.type);
      });
      wetChips.appendChild(chip);
    }

    // Heatmap 3D Overlay toggles
    const hmRow = document.createElement('div');
    hmRow.className = 'inspector-row';
    const hmLbl = document.createElement('span');
    hmLbl.className = 'inspector-label';
    hmLbl.textContent = '3D 城市熱力圖';
    hmRow.append(hmLbl);

    const hmChips = document.createElement('div');
    hmChips.className = 'chip-row';
    const hmButtons = [];
    for (const h of [
      { label: '關閉', mode: 'none' },
      { label: '地價熱力', mode: 'landValue' },
      { label: '電力覆蓋', mode: 'power' },
    ]) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `chip-btn${h.mode === 'none' ? ' active' : ''}`;
      chip.textContent = h.label;
      chip.addEventListener('click', () => {
        for (const b of hmButtons) b.classList.remove('active');
        chip.classList.add('active');
        this.state.events.emit('ui:setHeatmap', h.mode);
      });
      hmButtons.push(chip);
      hmChips.appendChild(chip);
    }

    envSec.append(envTitle, timeRow, this._timeSlider, timeChips, wetRow, this._wetSlider, wetChips, hmRow, hmChips);

    this._inspectorEl.append(tileSec, divider, envSec);
    this._updateInspectorTile();
    this._wetValEl.textContent = `${Math.round(this.state.wetness * 100)}%`;
  }

  _applyTimePreview(hour) {
    const h = ((hour % 24) + 24) % 24;
    const hh = Math.floor(h);
    const mm = Math.round((h - hh) * 60) % 60;
    if (this._timeValEl) {
      this._timeValEl.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }

    // Smooth solar elevation & diagonal azimuth sweep for rich architectural shadows
    const phase = ((h - 6) / 12) * Math.PI;
    const sunSin = Math.sin(phase);
    const elevationDeg = THREE.MathUtils.clamp(sunSin * 44, -18, 44);
    const azimuthDeg = 112 + (h / 24) * 140;
    const nightFactor = THREE.MathUtils.smoothstep(-sunSin, -0.18, 0.35);
    const duskFactor = Math.exp(-Math.pow((Math.abs(sunSin) - 0.08) / 0.22, 2)) * (1 - nightFactor * 0.55);

    this.engine.setSunAngles(Math.max(elevationDeg, 4), azimuthDeg);

    // Blend sky / fog / sun light colors smoothly
    this._tmpBg.copy(this._dayBg).lerp(this._sunsetBg, duskFactor * 0.72).lerp(this._nightBg, nightFactor);
    this._tmpFog.copy(this._dayFog).lerp(this._sunsetFog, duskFactor * 0.75).lerp(this._nightFog, nightFactor);
    this._tmpSun.copy(this._daySun).lerp(this._sunsetSun, duskFactor * 0.85).lerp(this._nightSun, nightFactor);
    this._tmpSky.copy(this._tmpBg);

    this.engine.scene.background.copy(this._tmpBg);
    this.engine.scene.fog.color.copy(this._tmpFog);
    this.engine.scene.fog.density = THREE.MathUtils.lerp(0.0026, 0.0044, nightFactor);
    this.engine.sunLight.color.copy(this._tmpSun);
    this.engine.sunLight.intensity = THREE.MathUtils.lerp(2.05, 0.38, nightFactor);
    this.engine.ambientLight.intensity = THREE.MathUtils.lerp(0.72, 0.26, nightFactor);

    // Adjust physical Sky dome turbidity & toggle cleanly at deep night
    const uniforms = this.engine.sky.material.uniforms;
    uniforms.turbidity.value = THREE.MathUtils.lerp(3.8, 10.5, duskFactor);
    uniforms.rayleigh.value = THREE.MathUtils.lerp(1.65, 3.2, duskFactor) * (1 - nightFactor * 0.88);
    uniforms.mieCoefficient.value = THREE.MathUtils.lerp(0.0045, 0.015, duskFactor);
    this.engine.sky.visible = nightFactor < 0.86;

    // Gentle Bloom boost at night so staggered windows & bollards glow cinematically
    this.engine.bloomPass.strength = THREE.MathUtils.lerp(0.24, 0.58, nightFactor);

    this.state.notifyDayNight({
      timeOfDay: h,
      nightFactor,
      sunElevation: elevationDeg,
      sunColor: this._tmpSun,
      skyColor: this._tmpSky,
    });
  }

  _applyWetnessPreview(wetness) {
    const w = THREE.MathUtils.clamp(wetness, 0, 1);
    if (this._wetValEl) {
      this._wetValEl.textContent = `${Math.round(w * 100)}%`;
    }
    const weather = w >= 0.7 ? WEATHER_TYPES.STORM : w >= 0.25 ? WEATHER_TYPES.OVERCAST : WEATHER_TYPES.CLEAR;
    this.state.notifyWeather({
      weather,
      wetness: w,
      rainIntensity: w >= 0.7 ? 0.92 : w * 0.35,
      windStrength: 0.25 + w * 0.65,
    });
  }

  _updateInspectorTile() {
    if (!this._tileCoordsEl) return;
    const focus = this.state.hoveredTile || this.state.selectedTile;
    const activeItem = PBR_PALETTE_MAP[this.state.activePaletteItem];

    if (!focus) {
      this._tileCoordsEl.textContent = '移動滑鼠至棋盤';
      this._tileObjEl.textContent =
        this.state.activeTool === TOOL_TYPES.BUILD && activeItem ? `預備：${activeItem.label}` : '未選取';
      this._tileRotEl.textContent = `${this.state.buildRotation * 90}°`;
      const showSpec =
        this.state.activeTool === TOOL_TYPES.BUILD && activeItem
          ? PBR_MATERIAL_SPECS[activeItem.pbrKey]
          : null;
      this._tileDescEl.textContent = showSpec ? showSpec.description : '支援滑鼠拖曳連續鋪設、R 鍵旋轉與 Ctrl+Z/Y 復原重做。';
      this._renderChannelBadges(showSpec);
      return;
    }

    const tile = this.state.getTile(focus.gx, focus.gz);
    if (!tile) return;

    this._tileCoordsEl.textContent = `(${focus.gx}, ${focus.gz}) · ${TERRAIN_LABELS[tile.terrain] || tile.terrain}`;

    if (tile.content && PBR_PALETTE_MAP[tile.content.type]) {
      const mod = PBR_PALETTE_MAP[tile.content.type];
      const spec = PBR_MATERIAL_SPECS[mod.pbrKey];
      const isBridge = mod.isRoadSystem && tile.terrain === 'water';
      const resKey = mod.supportsVariants ? `${tile.content.type}_${(tile.content.variant ?? 0) % 3}` : null;
      const resSpec = resKey ? RESIDENTIAL_SPECS[resKey] : null;
      const comSpec = COMMERCIAL_SPECS[tile.content.type] || null;
      const indSpec = INDUSTRIAL_SPECS[tile.content.type] || null;
      const lmSpec = LANDMARK_SPECS[tile.content.type] || null;
      const isMetro = tile.content.type === 'metro_rail' || tile.content.type === 'metro_station';
      this._tileObjEl.textContent = resSpec
        ? `${resSpec.label} (Lv${resSpec.level})`
        : comSpec
          ? `${comSpec.label} (Lv${comSpec.level})`
          : indSpec
            ? indSpec.label
            : lmSpec
              ? lmSpec.label
              : isBridge && !isMetro
                ? '跨河鋼構大橋'
                : mod.label;
      this._tileRotEl.textContent = isMetro
        ? `高架系統 / ${tile.content.type === 'metro_station' ? '雙側月台+列車停靠' : '跨河高架橋墩'}`
        : mod.isRoadSystem
          ? `自動拼接 / ${isBridge ? '橋墩+護欄+路燈' : '人行道+街景'}`
          : resSpec
            ? `${(tile.content.rotation ?? 0) * 90}° / 變體 ${['A', 'B', 'C'][resSpec.variant]}`
            : comSpec
              ? `${(tile.content.rotation ?? 0) * 90}° / 霓虹+LED看板`
              : lmSpec
                ? `${(tile.content.rotation ?? 0) * 90}° / 特色地標`
                : `${(tile.content.rotation ?? 0) * 90}° / ${mod.partsCount} 構件`;
      this._tileDescEl.textContent = resSpec
        ? resSpec.description
        : comSpec
          ? comSpec.description
          : indSpec
            ? indSpec.description
            : lmSpec
              ? lmSpec.description
              : mod.description;
      this._renderChannelBadges(spec);
    } else {
      this._tileObjEl.textContent = '空地';
      this._tileRotEl.textContent = `游標 ${this.state.buildRotation * 90}°`;
      const spec =
        this.state.activeTool === TOOL_TYPES.BUILD && activeItem
          ? PBR_MATERIAL_SPECS[activeItem.pbrKey]
          : null;
      this._tileDescEl.textContent = tile.buildable
        ? spec
          ? `準備鋪設：${activeItem.description}`
          : '可建造區塊：點選下方材質或「道路/橋梁」即可拖曳鋪設。'
        : activeItem && activeItem.allowWater && this.state.activeTool === TOOL_TYPES.BUILD
          ? '河道水域：使用「道路/橋梁」拖曳跨越河面將自動生成跨河大橋！'
          : '此格為河道水域，請切換「道路/橋梁」跨河建橋。';
      this._renderChannelBadges(spec);
    }
  }

  _renderChannelBadges(spec) {
    if (!this._tileChannelsEl) return;
    this._tileChannelsEl.innerHTML = '';
    if (!spec) return;
    for (const ch of spec.channels) {
      const b = document.createElement('span');
      b.className = `channel-badge${ch === 'emissiveMap' ? ' emissive' : ''}`;
      b.textContent = ch;
      this._tileChannelsEl.appendChild(b);
    }
  }

  _syncToolbarStates() {
    const tool = this.state.activeTool;
    if (this._inspectBtn) this._inspectBtn.classList.toggle('active', tool === TOOL_TYPES.INSPECT);
    if (this._buildBtn) this._buildBtn.classList.toggle('active', tool === TOOL_TYPES.BUILD);
    if (this._demolishBtn) this._demolishBtn.classList.toggle('active', tool === TOOL_TYPES.DEMOLISH);
    if (this._rotBtn) this._rotBtn.textContent = `旋轉 ${this.state.buildRotation * 90}° (R)`;
    if (this._variantBtn) {
      const vLabels = { '-1': '變體: 自動', '0': '變體: A', '1': '變體: B', '2': '變體: C' };
      this._variantBtn.textContent = vLabels[String(this.state.buildVariant)] || '變體: 自動';
    }

    if (this._swatchBtns) {
      for (const [id, btn] of this._swatchBtns.entries()) {
        btn.classList.toggle('active', tool === TOOL_TYPES.BUILD && this.state.activePaletteItem === id);
      }
    }

    if (this._hintEl) {
      if (tool === TOOL_TYPES.BUILD) {
        this._hintEl.textContent =
          '建造模式：左鍵按住拖曳連續鋪設 · 右鍵平移 · 滾輪縮放 · Q/E 轉視角 · R 轉物件 · Ctrl+Z/Y 復原重做';
      } else if (tool === TOOL_TYPES.DEMOLISH) {
        this._hintEl.textContent =
          '拆除模式：左鍵按住拖曳連續拆除 · 右鍵平移 · 滾輪縮放 · Esc 返回檢視 · Ctrl+Z 立即還原';
      } else {
        this._hintEl.textContent =
          '檢視模式：WASD 平移 · Shift 加速 · 左鍵旋轉 / 右鍵平移 / 滾輪縮放 · 點選下方 PBR 材質開始鋪設';
      }
    }
  }

  _syncHistoryButtons(summary) {
    if (this._undoBtn) {
      this._undoBtn.disabled = !summary.canUndo;
      this._undoBtn.textContent = summary.undoCount > 0 ? `復原 (${summary.undoCount})` : '復原';
      this._undoBtn.title = summary.lastUndoLabel ? `復原：${summary.lastUndoLabel}` : '無可復原步驟';
    }
    if (this._redoBtn) {
      this._redoBtn.disabled = !summary.canRedo;
      this._redoBtn.textContent = summary.redoCount > 0 ? `重做 (${summary.redoCount})` : '重做';
      this._redoBtn.title = summary.lastRedoLabel ? `重做：${summary.lastRedoLabel}` : '無可重做步驟';
    }
  }

  _makeBtn(label, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-btn';
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    return btn;
  }

  _makeDivider() {
    const d = document.createElement('span');
    d.className = 'toolbar-divider';
    return d;
  }

  _makeInfoRow(parent, label, initialValue) {
    const row = document.createElement('div');
    row.className = 'inspector-row';
    const lbl = document.createElement('span');
    lbl.className = 'inspector-label';
    lbl.textContent = label;
    const val = document.createElement('span');
    val.className = 'inspector-value';
    val.textContent = initialValue;
    row.append(lbl, val);
    parent.appendChild(row);
    return val;
  }

  _toggleGrid() {
    this._gridVisible = !this._gridVisible;
    if (this._gridBtn) {
      this._gridBtn.classList.toggle('active', this._gridVisible);
    }
    this.state.events.emit('ui:toggleGrid', this._gridVisible);
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    for (const unsub of this._unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    this._unsubs.length = 0;
    if (this.heatmap) {
      this.heatmap.dispose();
    }
    if (this.perfMonitor) {
      this.perfMonitor.dispose();
    }
  }
}
