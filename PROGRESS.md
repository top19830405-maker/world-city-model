# PROGRESS.md — 開發進度與效能基準紀錄

本檔案追蹤 **Living 3D World Model** 每日實作成果、檔案異動、視覺亮點與 Draw Call／幾何複雜度效能狀態。

---

## 專案狀態總覽
- **當前進度**：Day 0 / 15（開發環境與模組骨架初始化完成）
- **技術棧**：Vite 6 + Three.js (`OrbitControls`、`Sky`、`EffectComposer`、`UnrealBloomPass`、`OutputPass`) + 原生 ES Modules JavaScript
- **建置狀態**：`npm install` 與 `npm run build` 驗證通過（待每次 Day 實作持續回歸驗證）

---

## 系統模組清單（Day 0 基準）
| 模組目錄 | 職責說明 | 初始檔案 |
| :--- | :--- | :--- |
| 入口與樣式 | HTML 掛載點、主啟動器與 Glassmorphism 基礎樣式 | `index.html`、`src/main.js`、`src/style.css` |
| `src/core/` | 場景、相機、渲染器、Sky、Bloom 後處理、主迴圈、EventBus 與狀態／視覺連動註冊表 | `engine.js`、`state.js`、`eventBus.js` |
| `src/textures/` | 純 Canvas2D 程式化 PBR 貼圖與材質快取工廠 | `index.js` |
| `src/world/` | 48×48 河岸地形、河道、自動道路、高架軌道與街景管理 | `index.js` |
| `src/buildings/` | 住宅、商辦、立體霓虹招牌、工業與 5 座地標生成器 | `index.js` |
| `src/agents/` | InstancedMesh 智慧車輛、紅綠燈、行人、飛鳥、渡輪與列車 | `index.js` |
| `src/weather/` | 24 小時晝夜循環與 5 種極端動態天候引擎 | `index.js` |
| `src/audio/` | 純 Web Audio API 合成環境音景與互動音效 | `index.js` |
| `src/ui/` | Glassmorphism HUD、FPS／Draw Call 監控、資訊卡與熱力圖 | `index.js` |

---

## Day 0 效能與物件基準（空載基礎場景）
- **場景基準物件**：1 個 `Sky` 物理天空球 + 1 個 48×48 參考格線（`GridHelper`）+ 2 盞基礎光源（`HemisphereLight`、`DirectionalLight`）
- **後處理管線**：`EffectComposer`（`RenderPass` → `UnrealBloomPass` → `OutputPass`）已預先串接就緒
- **預估基準 Draw Calls**：~2（基礎場景渲染，未計後處理全螢幕 Pass）
- **記憶體基準**：2 Geometries / 0 CanvasTextures（待 Day 2 貼圖工廠建立後開始追蹤）

---

## 後續開發備忘
1. **Day 1 啟動注意**：建立 48×48 河岸地形時，移除 `src/world/index.js` 的 Day 0 暫時性 `_placeholderGrid`，改由真實地形、河道與石砌河堤取代，並保留可開關的建造格線。
2. **視覺連動規範**：自 Day 3 路燈與 Day 4 住宅起，所有發光與受潮物件務必呼叫 `state.registerDayNightReceiver()` 與 `state.registerWeatherReceiver()`。
3. **InstancedMesh 優先**：自 Day 1 河堤護欄與 Day 3 街景道具起，即嚴格遵守 `QUALITY_STANDARDS.md` 的實例化規範，避免後期重構。
4. **每日驗證紀律**：每次完成單一 Day 後務必執行 `npm run build` 確認零錯誤，並保留變更等待人工驗收，切勿自動 `git push`。
