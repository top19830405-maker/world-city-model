# Living 3D World Model（高密度動態 3D 互動城市建模）

基於 **Vite + Three.js + 原生 JavaScript** 打造的模組化 3D 互動城市建模網頁遊戲。採用 15 天深度遞進開發路線，嚴格遵守 `QUALITY_STANDARDS.md` 的高密度美術細節、全程式化 PBR 貼圖、InstancedMesh 60fps 效能防護與晝夜／天氣視覺連動規範。

## 技術棧
- **建置工具**：Vite 6
- **3D 引擎**：Three.js（含 `OrbitControls`、`Sky`、`EffectComposer`、`UnrealBloomPass`）
- **程式語言**：原生 ES Modules JavaScript（零前端框架，高度解耦）
- **貼圖與音效**：純 Canvas2D 程式化 PBR 貼圖 + 純 Web Audio API 合成音景

## 模組架構
- `src/core/`：場景、相機、渲染器、後處理管線、主迴圈與狀態／存檔管理
- `src/textures/`：純 `CanvasTexture` 程式化 PBR 材質與貼圖工廠
- `src/world/`：48×48 河岸地形、河道、自動連接道路、高架軌道與街景微景觀
- `src/buildings/`：住宅、商辦、立體霓虹招牌、工業區與 5 座特色地標生成器
- `src/agents/`：InstancedMesh 智慧車輛、紅綠燈控制、行人、飛鳥、渡輪與高架列車
- `src/weather/`：24 小時晝夜循環與烈日／晴朗／陰天／暴雨／濃霧系統
- `src/audio/`：純 Web Audio API 合成動態環境音景與互動音效
- `src/ui/`：玻璃擬態（Glassmorphism）HUD、建造工具列、資訊卡、熱力圖與攝影機視角

## 本地啟動與建置
```bash
npm install
npm run dev
npm run build
```

## 專案文件
- [QUALITY_STANDARDS.md](./QUALITY_STANDARDS.md)：高密度美術與效能鐵律
- [ROADMAP.md](./ROADMAP.md)：15 天開發路線圖與每日驗收標準
- [PROGRESS.md](./PROGRESS.md)：開發進度與效能基準紀錄
