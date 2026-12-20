# PROGRESS.md — 開發進度與效能基準紀錄

本檔案追蹤 **Living 3D World Model** 每日實作成果、檔案異動、視覺亮點與 Draw Call／幾何複雜度效能狀態。

---

## 專案狀態總覽
- **當前進度**：Day 1 / 15（48×48 多層次河岸地形、動態波紋河道、物理天空與阻尼 WASD 鏡頭完成）
- **技術棧**：Vite 6 + Three.js (`OrbitControls`、`Sky`、`EffectComposer`、`UnrealBloomPass`、`OutputPass`) + 原生 ES Modules JavaScript
- **建置狀態**：`npm run build` 零錯誤通過（32 modules transformed，2.78s）

---

## Day 1 完成紀錄（1 / 15）
- **新增檔案**：
  - `src/world/terrain.js`：48×48 多層次河岸地形（144×144 細分河道切割網格、深度頂點著色、純 Canvas2D 草地／花崗岩砌石／地層剖面 PBR 貼圖）、地層底座與南北外牆、以及全 `InstancedMesh` 建構的雙層階梯石砌河堤、斜角壓頂石、鍛鐵護欄（立柱＋雙層橫桿）、河岸暖光柱燈（支援晝夜點亮）與 64 顆水線花崗岩礁石，並提供可開關的 48×48 規劃格線。
  - `src/world/river.js`：貼合蜿蜒河道的自訂 GLSL 動態水面著色器，具備純 Canvas2D 雙層捲動波紋法線擾動、頂點微浪、淺綠至深藍水深漸層與焦散光紋、Fresnel 天空倒影、太陽高光閃爍點與河岸動態白沫，並完整註冊至晝夜與天氣系統。
  - `src/core/cameraController.js`：結合阻尼慣性平移（WASD／方向鍵、Shift 加速、高度自適應移動速度、世界邊界限制）與 Q/E 環繞旋轉，零每幀物件配置。
  - `src/ui/perfMonitor.js`：右上角即時 FPS／Draw Calls／三角形數（Tris）效能監控，依 `QUALITY_STANDARDS.md` 閾值顯示綠／黃／紅健康狀態色標。
- **修改檔案**：
  - `src/world/index.js`：移除 Day 0 暫時性參考格線，掛載 `TerrainSystem` 與 `RiverSystem` 並串接格線顯示切換事件。
  - `src/core/engine.js`：整合 `CameraController`、同步物理 `Sky` 太陽方位與方向光陰影（`setSunAngles()`）、設定 `renderer.info.autoReset = false` 以精準統計完整幀 Draw Calls。
  - `src/ui/index.js`、`src/style.css`、`index.html`：掛載 `PerfMonitor`、更新進度為 `Day 1 / 15`、新增底部「格線顯示 (G)」按鈕與操作提示。
- **預估幾何複雜度與效能狀態**：
  - **主要網格與實例**：1 個 144×144 地形網格（~41.5k Tris）、1 個 120×20 動態河道網格（~4.8k Tris）、9 組 `InstancedMesh`（合計 > 900 個石砌河堤、壓頂、護欄、柱燈與礁石實例僅佔 9 Draw Calls）。
  - **場景總 Draw Calls**：約 **16～22 Draw Calls**（遠低於 Day 1 驗收標準 `< 40`），維持 60fps 餘裕極高。
- **自我審查與即時修復**：
  - 修正地層底座高度，使其嚴格位於最深河床（`y = -1.92`）之下，避免底座方塊穿透河道水面。
  - 修正河堤曲線向外法向量方向，確保下層階梯護岸朝河側退縮、壓頂石／護欄／柱燈精準落於陸側河濱步道。
  - 預先配置 `RiverSystem` 夜間色彩快取，避免晝夜更新時產生暫時物件配置。

---

## 系統模組清單（Day 1 更新）
| 模組目錄 | 職責說明 | 主要檔案 |
| :--- | :--- | :--- |
| 入口與樣式 | HTML 掛載點、主啟動器與 Glassmorphism 基礎樣式 | `index.html`、`src/main.js`、`src/style.css` |
| `src/core/` | 場景、相機、WASD 阻尼控制、Sky、Bloom 後處理、EventBus 與狀態註冊表 | `engine.js`、`cameraController.js`、`state.js`、`eventBus.js` |
| `src/textures/` | 純 Canvas2D 程式化 PBR 貼圖與材質快取工廠 | `index.js` |
| `src/world/` | 48×48 河岸地形、動態波紋河道、自動道路、高架軌道與街景管理 | `index.js`、`terrain.js`、`river.js` |
| `src/buildings/` | 住宅、商辦、立體霓虹招牌、工業與 5 座地標生成器 | `index.js` |
| `src/agents/` | InstancedMesh 智慧車輛、紅綠燈、行人、飛鳥、渡輪與列車 | `index.js` |
| `src/weather/` | 24 小時晝夜循環與 5 種極端動態天候引擎 | `index.js` |
| `src/audio/` | 純 Web Audio API 合成環境音景與互動音效 | `index.js` |
| `src/ui/` | Glassmorphism HUD、FPS／Draw Call 監控、資訊卡與熱力圖 | `index.js`、`perfMonitor.js` |

---

## 後續開發備忘
1. **Day 2 啟動注意**：`src/world/terrain.js` 已將 48×48 網格分類寫入 `state.grid[gz][gx]`（`terrain: 'water' | 'embankment' | 'land'` 與 `buildable` 標記），Day 2 滑鼠 Raycasting 格線預覽可直接讀取此狀態區分可建／不可建區域。
2. **視覺連動規範**：自 Day 3 路燈與 Day 4 住宅起，所有發光與受潮物件務必呼叫 `state.registerDayNightReceiver()` 與 `state.registerWeatherReceiver()`。
3. **每日驗證紀律**：每次完成單一 Day 後務必執行 `npm run build` 確認零錯誤，並保留變更等待人工驗收，切勿自動 `git push`。
