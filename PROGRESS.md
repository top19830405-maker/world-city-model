# PROGRESS.md — 開發進度與效能基準紀錄

本檔案追蹤 **Living 3D World Model** 每日實作成果、檔案異動、視覺亮點與 Draw Call／幾何複雜度效能狀態。

---

## 專案狀態總覽
- **當前進度**：Phase 3 終極完工 — **Day 30 / 30**（3.0 終極大都會：跨河纜車、國際貨櫃商港與貨輪、緊急勤務車、長曝車流光軌、河面水燈節、屋頂停機坪／泳池／太陽能板、市民動態氣泡、經濟折線圖、AI 自動擴建、5 色濾鏡攝影棚與 URL 分享碼全數完成）
- **技術棧**：Vite 6 + Three.js (`OrbitControls`、`Sky`、`EffectComposer`、`UnrealBloomPass`、`OutputPass`、`BufferGeometryUtils`) + 原生 ES Modules JavaScript + Web Audio API
- **建置驗證狀態**：
  - 全專案 **73 個 JS 模組** `node --check` 零語法錯誤、零外部圖片／音檔 URL、ES 模組 import/export 完整性 0 錯誤、Mock Three.js Days 21–30 全系統與 URL 分享碼往返測試全數通過。

---

## Day 21 ～ Day 30 完成紀錄（Phase 3 — 30 / 30 終極完工）
- **Day 21（跨河觀光纜車）**：`src/world/cableCar.js` — 南北岸鋼架觀景塔、雙向懸垂鋼纜與 4 節夜間發光玻璃車廂。
- **Day 22（國際商港貨櫃碼頭＋大型貨輪）**：`src/world/containerPort.js`、`src/agents/cargoShip.js` — 3 座吊臂運轉門式起重機、48 只 `InstancedMesh` 貨櫃堆場與沿河航行貨櫃輪。
- **Day 23（緊急勤務巡邏車）**：`src/agents/emergencyVehicles.js` — 警車與救護車沿市區道路巡邏並附紅藍爆閃頂燈。
- **Day 24（夜間長曝車流光軌）**：`src/weather/lightTrails.js` — 2 Draw Calls `InstancedMesh` 車頭白光與車尾紅光流光模式。
- **Day 25（河面水燈節慶）**：`src/weather/festivalShow.js` — 140 盞 `InstancedMesh` 暖光祈福水燈隨河漂流。
- **Day 26（建築屋頂進階細節）**：`src/buildings/rooftopDetails.js` — 3 Draw Calls 為 Lv2/Lv3 建築加上發光停機坪、無邊際泳池與太陽能板。
- **Day 27（市民動態故事氣泡）**：`src/ui/citizenBubbles.js` — 點擊地塊彈出即時人口、稅收與市民微語錄。
- **Day 28（經濟趨勢折線圖＋AI 自動擴建）**：`src/ui/economyCharts.js`、`src/core/autoPlanner.js` — 純 Canvas2D 資金／人口趨勢圖與「AI 擴建」自主都市成長。
- **Day 29（濾鏡攝影棚＋PNG 輸出）**：`src/core/photoStudio.js` — 5 種色彩濾鏡（原色／電影／賽博／復古／移軸微縮景深）與一鍵下載 PNG。
- **Day 30（URL 分享碼＋3.0 總成）**：`src/core/shareCode.js` — `#city=...` 壓縮分享連結自動還原與一鍵複製。

---

## Day 17 ～ Day 20 完成紀錄（Phase 2 — 20 / 20）
- **Day 17（空中交通＋河面水舞）**：
  - `src/agents/airTraffic.js`：`AirTrafficSystem` 打造 3 顆 Canvas2D 彩紋熱氣球（含夜間燃燒器暖光閃爍）與 2 架雙旋翼觀光直升機（附紅綠航行燈與防撞頻閃燈）。
  - `src/world/waterShow.js`：`WaterShowSystem` 於河面中央打造 5 噴頭律動水舞浮台，單一 `InstancedMesh` 240 顆水珠於夜間自動切換 RGB 彩色光柱。
- **Day 18（小地圖雷達＋地標導覽）**：
  - `src/ui/minimap.js`：`MinimapRadar` 於左下角即時繪製 48×48 城市 Canvas2D 雷達與鏡頭十字準星，點擊任意處即飛往該座標。
  - `src/ui/landmarkTour.js`：`LandmarkTourController` 提供全景／高塔／摩天輪／球場／燈塔／水舞一鍵平滑運鏡導覽（手動拖拽即自動交還控制）。
- **Day 19（四季切換＋冬雪飄雪）**：
  - `src/weather/seasons.js`、`src/weather/snowSystem.js`：支援春櫻／盛夏／秋楓／冬雪一鍵切換，動態變換樹冠與草地色調並於冬雪啟動 520 顆 `InstancedMesh` 飄雪（1 Draw Call）。
- **Day 20（旗艦 2.0＋自適應 60fps）**：
  - `src/world/flagshipCity.js` 擴充至 **288 格雙岸旗艦 2.0 都會**；新增 `src/core/perfTuner.js` 動態 DPR 調校與 `window.__LIVING_CITY__.getDiagnostics()` 即時效能診斷。

---

## Day 16 完成紀錄（Phase 2 — 16 / 20）
- **新增檔案**：
  - `src/weather/fireworks.js`：`FireworksSystem` 以雙 `InstancedMesh`（火箭＋420 顆加色混合閃爍星火）與動態天際 `PointLight` 實作河岸煙火慶典，支援夜間晴空自動綻放與 `F` 鍵／按鈕一鍵 5 連發齊射（僅增加 2 Draw Calls）。
  - `src/world/harborLighthouse.js`：`HarborLighthouseSystem` 於東岸河彎打造 12 構件紅白條紋燈塔與木棧碼頭（純 Canvas2D 磚紋條紋貼圖），搭配 360° 旋轉雙光錐與兩道市區夜間高空探照燈，於夜間與濃霧／暴雨自動增強亮度。
- **修改檔案**：
  - `src/audio/sfxSynth.js`、`src/audio/index.js`：新增純 Web Audio API 合成的 `playFireworkBurst()`（低頻氣壓爆裂＋高通濾波星火碎裂聲）並串接 `fx:fireworkBurst` 事件。
  - `src/weather/index.js`、`src/world/index.js`、`src/ui/index.js`、`index.html`：掛載煙火與燈塔系統、新增工具列「煙火 (F)」快捷鈕並更新進度為 `Day 16 / 20`。

---

## Day 15 完成紀錄（15 / 15）
- **新增檔案**：
  - `src/world/flagshipCity.js`：`loadFlagshipCity(state)` 動態偵測南北岸可建地，一次佈局 **260+ 格旗艦都會**（雙跨河大橋大道、貫穿河岸之高架捷運走廊與 3 座車站、5 座地標建築群、霓虹商辦大道、Lv1–Lv3 住宅社區、東岸工業港區與多座噴泉公園）。
  - `src/core/cameraModes.js`：`CameraModesController` 支援四重視角即時切換——`軌道`（OrbitControls + WASD 平移）、`空拍`（電影級 360° 俯瞰巡航）、`列車`（平滑跟隨高架捷運頭車視角）與 `街頭`（WASD + 滑鼠拖拽第一人稱街頭漫步，鎖定於 `LAND_LEVEL + 2.2` 防穿地）。
  - `src/core/saveManager.js`：`SaveManager` 提供 `localStorage` 防抖自動存檔／開局還原與 JSON 檔案匯出／匯入。
  - `src/ui/screenshotMode.js`：`ScreenshotModeController` 支援 `H` 快捷鍵與按鈕切換純淨無 HUD 截圖模式（附右上角浮動退出膠囊）。
- **修改檔案**：
  - `src/core/state.js`、`src/main.js`、`src/ui/index.js`、`src/style.css`、`index.html`：新增 `state.setCameraMode()`、串接旗艦都會／四重視角／JSON 存讀檔／截圖模式控制列，並將進度更新為 `Day 15 / 15`。

---

## Day 14 完成紀錄（14 / 15）
- **新增檔案**：
  - `src/audio/soundscape.js`：`ProceduralSoundscape` 以純 Web Audio API 粉紅噪／白噪濾波器與振盪器合成高空微風、低空車流、暴雨雨聲與閃電後延遲低頻雷鳴，依相機高度與天候即時平滑混音。
  - `src/audio/sfxSynth.js`：`ProceduralSfxSynth` 程式化合成建造木石敲擊、拆除降頻震動、收稅金幣雙音鈴響與建築升級和弦音效。
- **修改檔案**：
  - `src/audio/index.js`：`AudioManager` 於首次 `pointerdown` / `keydown` 自動解鎖 `AudioContext`，串接 `grid:tileChanged`、`economy:taxTick`、`building:upgraded`、`weather:lightning` 與雙獨立靜音事件。
  - `src/ui/index.js`、`index.html`：於底部工具列加入獨立「環境音: 開/關」與「音效: 開/關」控制鈕，並更新進度為 `Day 14 / 15`。

---

## Day 13 完成紀錄（13 / 15）
- **新增檔案**：
  - `src/buildings/construction.js`：`ConstructionUpgradeSystem` 偵測符合道路＋公園條件之 Lv1 建築，觸發黃色鷹架與旋轉塔吊施工階段並自動升級。
  - `src/world/foliageWind.js`：`FoliageWindSystem` 以自訂 `onBeforeCompile` GPU 頂點著色器驅動 64 棵河岸櫻花樹與行道樹隨風搖曳。
  - `src/world/riverwalkPark.js`：`RiverwalkParkSystem` 沿河濱步道鋪設木棧道與夜間發光地燈。
- **修改檔案**：
  - `src/buildings/index.js`、`src/world/index.js`、`index.html`：掛載施工升級、風動植栽與木棧道系統並更新進度為 `Day 13 / 15`。

---

## Day 12 完成紀錄（12 / 15）
- **新增檔案**：
  - `src/core/economy.js`：`EconomySystem` 實作建築造價扣款／拆除退費、人口／發電量／用電量／幸福度即時計算及每 5 秒稅收結算。
  - `src/ui/heatmapOverlay.js`：`HeatmapOverlay` 以單一 `InstancedMesh` 繪製「地價熱力圖」與「電力覆蓋熱力圖」。
- **修改檔案**：
  - `src/main.js`、`src/ui/index.js`、`index.html`：頂部 HUD 顯示即時金幣／人口／電力／幸福度膠囊，右側面板新增「地價熱力／電力覆蓋」一鍵切換並更新進度為 `Day 12 / 15`。

---

## Day 11 完成紀錄（11 / 15）
- **新增檔案**：
  - `src/weather/dayNightCycle.js`：`DayNightCycle` 實作日出金光→正午→魔幻紫紅黃昏→午夜星空的 24 小時平滑天文光照與自動流逝。
  - `src/weather/skyStars.js`：`SkyStarsSystem` 建構 900 顆夜空星點與對向軌道發光月亮。
  - `src/core/postProcessing.js`：`PostProcessingController` 動態調校 `UnrealBloomPass` 門檻／強度與 `toneMappingExposure`。
- **修改檔案**：
  - `src/core/engine.js`、`src/weather/index.js`、`src/ui/index.js`、`index.html`：串接星月與自動時間流逝按鈕並更新進度為 `Day 11 / 15`。

---

## Day 10 完成紀錄（10 / 15）
- **新增檔案**：
  - `src/weather/weatherEngine.js`：`WeatherEngine` 支援 5 種天候（`heatwave`、`clear`、`overcast`、`storm`、`fog`）平滑過渡與自動循環，同步驅動霧氣濃度、大氣濁度、太陽光強、地面濕度乾燥／積水與全城 `WeatherReceiver`。
  - `src/weather/rainSystem.js`：`RainSystem` 以 GLSL GPU 著色器驅動 12,000 道雨絲粒子（1 Draw Call）及 180 個 `InstancedMesh` 地面雨滴漣漪。
  - `src/weather/lightning.js`：`LightningSystem` 於暴雨期間隨機觸發閃電照亮全城並發射 `weather:lightning` 事件。
- **修改檔案**：
  - `src/weather/index.js`、`src/ui/index.js`、`index.html`：掛載天候引擎、於右側面板提供 5 種天候一鍵切換按鈕並更新進度為 `Day 10 / 15`。
- **預估幾何複雜度與效能狀態**：
  - **新增 Draw Calls**：GPU 雨絲 1 Draw Call＋地面漣漪 1 Draw Call，全城約 **152～168 Draw Calls**。

---

## Day 9 完成紀錄（9 / 15）
- **新增檔案**：
  - `src/agents/pedestrians.js`：`PedestrianSystem` 以 `InstancedMesh` 運行雙向人行道多色行人（擺手跨步、斑馬線遇紅燈等待），並具備雨天自動展開彩色雨傘機制。
  - `src/world/parkProps.js`：`ParkPropsSystem` 實作 `park_fountain` 公園噴水池廣場（花崗岩池體、長椅、樹木、夜間池底藍光與 240 顆動態水花粒子）。
  - `src/agents/wildlifeAndFerry.js`：`WildlifeAndFerrySystem` 實作 3 群空中盤旋拍翼飛鳥與沿河道彎曲中心線航行的渡輪（含白色尾波泡沫與夜間船艙暖光）。
- **修改檔案**：
  - `src/world/index.js`、`src/agents/index.js`、`src/world/gridInteraction.js`、`index.html`：串接公園、行人與生態系統，於兩岸濱河地帶新增 2 座噴水公園並更新進度為 `Day 9 / 15`。
- **預估幾何複雜度與效能狀態**：
  - **新增 `InstancedMesh` 池**：行人 2 池＋公園 3 池＋飛鳥 1 池＋渡輪/尾波 3 池，全城約 **150～165 Draw Calls**（維持 60fps 流暢幀率）。

---

## Day 8 完成紀錄（8 / 15）
- **新增檔案**：
  - `src/agents/vehicleModels.js`：建構 5 類多構件車體（轎車 `sedan`、黃色計程車 `taxi`、雙層／市區公車 `bus`、箱型貨卡 `truck`、警消緊急車 `emergency`）。
  - `src/agents/trafficSystem.js`：`TrafficSystem` 以 `InstancedMesh` 運行 100+ 輛車靠右分道行駛，同步 14 秒紅綠燈週期排隊煞車、維持車距、轉彎閃爍方向燈、緊急車輛紅藍頂燈交替閃爍及夜間車頭燈光錐＋紅色尾燈。
- **修改檔案**：
  - `src/agents/index.js`、`index.html`：掛載 `TrafficSystem` 並更新進度為 `Day 8 / 15`。
- **預估幾何複雜度與效能狀態**：
  - **新增 `InstancedMesh` 池**：11 池（5 車體＋頭燈＋光錐＋尾燈＋紅藍閃燈＋方向燈），108+ 輛車僅佔 **11 Draw Calls**（全城約 **142～156 Draw Calls**）。

---

## Day 7 完成紀錄（7 / 15）
- **新增檔案**：
  - `src/buildings/landmarks.js`：`LandmarkSystem` 實作 5 座多構件特色地標——`lm_bamboo_tower`（8 段竹節玻璃觀景塔＋規律閃爍紅光避雷針）、`lm_ferris_wheel`（雙 A 字塔架＋16 座彩色座艙持續旋轉＋夜間漸層霓虹雙環）、`lm_stadium`（紅土內野／草皮／環形看台／半罩屋頂＋4 座夜間強力投射燈光柱）、`lm_museum`（水景廣場＋懸挑清水模量體＋斜切玻璃中庭＋戶外紅鋼雕塑）、`lm_cable_bridge`（跨河雙座人字形橋塔＋16 條對稱斜張鋼纜＋洗牆燈）。
- **修改檔案**：
  - `src/buildings/index.js`、`src/world/gridInteraction.js`、`src/ui/index.js`、`index.html`：整合 `LandmarkSystem` 生命週期、加入 5 座地標建造工具、並於東西兩岸天際線預先配置全部 5 座地標。
- **預估幾何複雜度與效能狀態**：
  - **新增幾何**：5 座地標採內部結構合併共用材質，合計僅增加約 **18 個 Draw Calls**（全城約 **130～145 Draw Calls**，維持 60fps 流暢幀率）。

---

## Day 6 完成紀錄（6 / 15）
- **新增檔案**：
  - `src/buildings/industrial.js`：實作 `ind_factory`（三連鋸齒天窗屋頂、太陽能板陣列、紅白煙囪、卸貨鐵捲門）與 `ind_logistics`（雙座銀白金屬儲油槽、彩色海運貨櫃、龍門吊架），以及 `ChimneySmokeSystem`（180 顆 `InstancedMesh` 風向連動動態煙霧粒子）。
  - `src/world/elevatedRail.js`：`ElevatedRailSystem` 支援陸地與跨河水面自動建構高架混凝土 T 型橋墩、箱梁護牆、直線／彎道軌道與雙側月台藍玻頂棚車站（`metro_rail`、`metro_station`）。
  - `src/agents/metroTrain.js`：`MetroTrainSystem` 3 節流線型高架列車沿軌道巡迴行駛，進站自動停靠 1.8 秒，夜間自動點亮車廂窗光與車頭燈。
- **修改檔案**：
  - `src/world/index.js`、`src/agents/index.js`、`src/buildings/index.js`、`src/world/gridInteraction.js`、`src/ui/index.js`、`src/main.js`、`index.html`：串接軌道拓撲與列車路徑、開局預設配置跨河高架捷運線（含南北岸雙車站）與東岸工業區。
- **自我審查與即時修復**：
  - 修正東岸工業區落點至 `gz = 15..16`（避開河道東段北彎處），確保 2 座工廠與 1 座儲油貨櫃場 100% 落於乾燥陸地並正確噴發煙霧粒子。
- **預估幾何複雜度與效能狀態**：
  - **新增 `InstancedMesh` 池**：工業 6 池＋煙霧 1 池＋高架捷運 5 池＋列車 3 節（6 Mesh），全城約 **112～125 Draw Calls**，維持 60fps 流暢表現。

---

## Day 5 完成紀錄（5 / 15）
- **新增檔案**：
  - `src/textures/signageCanvas.js`：純 Canvas2D 2×2 立體霓虹招牌圖集（`CAFE 24H` / `霓虹拉麵` / `TECH HUB` / `銀星百貨` Diffuse + Emissive）與屋頂動態 LED 廣告看板（24fps 節流重繪捲動跑馬燈、賽博漸層與等化器動畫）。
  - `src/buildings/neonSignage.js`：`NeonSignageSystem` 以 `InstancedMesh` 批次渲染外牆直／橫式立體霓虹招牌支架＋燈箱，以及屋頂桁架大型動態 LED 看板，完整連動晝夜 Bloom 輝光。
  - `src/buildings/commercial.js`：Lv1（街角咖啡商舖）、Lv2（中層商辦百貨）、Lv3（三段退縮摩天商辦）共 3 級商業大樓，具備高反光 `curtainGlass` 帷幕、一樓騎樓、露天遮陽傘座、鋁合金巨柱鰭板與頂冠霓虹光環。
- **修改檔案**：
  - `src/buildings/index.js`、`src/world/gridInteraction.js`、`src/ui/index.js`、`index.html`：掛載 `com_lv1`～`com_lv3` 建造工具與 `SignageCanvasSystem` 動畫更新，並於南岸跨河廣場與北岸大道配置商辦示範群。
- **預估幾何複雜度與效能狀態**：
  - **新增 `InstancedMesh` 池**：商辦 9 池（3 級 × Glass/Trim/Emis）＋招牌/LED 4 池，合計新增 13 固定 Draw Calls（全城約 **98～110 Draw Calls**，維持 60fps 餘裕）。

---

## Day 4 完成紀錄（4 / 15）
- **新增檔案**：
  - `src/buildings/buildingUtils.js`：建築共用幾何正規化與細節元件工廠（`addGableRoof`、`addBalcony`、`addACUnit`、`addRollingShutter`、`addWaterTank`、`addDryingRack`、`addCourtyardShrub`）。
  - `src/buildings/residential.js`：實作 Lv1（紅磚斜頂透天／清水模連棟透天／歐風雙拼別墅）、Lv2（騎樓中層公寓／現代簡約華廈／階梯露台公寓）、Lv3（雙塔景觀住宅／摩登玻璃陽台塔樓／新古典冠頂豪宅）共 **9 款**住宅變體，每座具備 10～18 個幾何構件，共用 `nightWindows` PBR 錯峰點燈外牆與高光雨濕反應。
- **修改檔案**：
  - `src/buildings/index.js`：實作 `BuildingManager` `InstancedMesh` 建築實例池管理（9 款 × 3 材質層，O(1) swap-remove 回收與晝夜／天候連動）。
  - `src/core/state.js`、`src/world/gridInteraction.js`、`src/ui/index.js`、`src/main.js`、`index.html`：新增 `res_lv1` / `res_lv2` / `res_lv3` 建造工具與「變體：自動／A／B／C」切換鈕，並於北岸示範區預先擺放全部 9 款住宅變體。
- **自我審查與即時修復**：
  - 移除 `res_lv3_0` 避雷針處一處多餘未存入陣列的 `cylPart(...)` 呼叫，確保零暫時幾何體洩漏。
- **預估幾何複雜度與效能狀態**：
  - **新增 `InstancedMesh` 池**：27 池（9 款住宅 × Wall/Trim/Emis 3 層），共用 3 組材質，總 Draw Calls 約 **85～95 Draw Calls**，維持 60fps 流暢幀率。

---

## Day 3 完成紀錄（3 / 15）
- **新增檔案**：
  - `src/world/roadSystem.js`：4 向位元遮罩（N/E/S/W）自動拼接道路系統，涵蓋 `isolated`、`deadend`、`straight`、`corner`、`tee`、`cross` 6 種標準幾何＋旋轉，純 Canvas2D 繪製雙黃虛線、停止線、白斑馬線與暴雨積水粗糙度，並於未接鄰道路的邊緣自動以 `InstancedMesh` 生成花崗岩路緣石與隆起人行道磚帶。
  - `src/world/bridges.js`：跨河道路自動生成多構件鋼構混凝土大橋（高架柏油橋面、混凝土板梁、雙工字鋼梁、人行護欄與雙層欄杆、深入河床的混凝土橋墩與承台、兩岸斜坡引道、夜間發光橋面路燈），全數採 `InstancedMesh` 批次渲染並連動晝夜／雨濕。
  - `src/world/streetProps.js`：自動沿道路人行道配置 6 類 `InstancedMesh` 高細節街景道具——夜間發光懸臂路燈、具 14 秒相位同步（南北向／東西向綠→黃→紅交替）的紅綠燈、公車候車亭（含發光時刻表燈箱）、消防栓、分類垃圾桶與電線桿（含變壓器與絕緣礙子）。
- **修改檔案**：
  - `src/world/index.js`：整合 `RoadSystem`、`BridgeSystem`、`StreetPropsSystem`，確保初始示範道路與橋梁在首幀即正確生成。
  - `src/world/gridInteraction.js`：新增「自動道路／跨河橋 (`road`)」工具（支援於河道水域拖曳自動建橋並顯示青色預覽游標），並將預設開局示範區升級為「東西向濱河大道＋南北向跨河大道＋6 跨跨河大橋＋4 柱紅綠燈十字路口＋4 棟 PBR 示範建築」。
  - `src/core/state.js`、`src/ui/index.js`、`index.html`：預設工具設為 `road`、更新進度為 `Day 3 / 15`、於底部色票列顯示十字路口縮圖並於右側檢視卡即時辨識「跨河鋼構大橋」與自動拼接狀態。
- **預估幾何複雜度與效能狀態**：
  - **新增 `InstancedMesh` 池**：道路 8 池（6 種路型＋路緣石＋人行道）、橋梁 5 池（橋面＋結構＋橋墩＋引道＋橋燈）、街景 11 池（路燈桿/燈罩、紅綠燈桿/紅/黃/綠燈泡、公車站體/燈箱、消防栓、垃圾桶、電線桿），合計僅約 **24 個固定 Draw Calls**。
  - **預估場景總 Draw Calls**：約 **62～70 Draw Calls**，維持 60fps 極高餘裕。
- **自我審查與即時修復**：
  - 修正開局示範區東西向濱河大道範圍（`gx = 19..27`），避免東側河岸彎道處產生多餘的單格橋梁引道，確保開局即呈現乾淨的 6 跨跨河大橋＋2 座兩岸引道。

---

## Day 2 完成紀錄（2 / 15）
- **新增檔案**：
  - `src/textures/pbrFactory.js`：零外部圖片依賴的純 Canvas2D 無縫（Periodic fBM）程式化 PBR 貼圖產生器，涵蓋 6 大核心材質全通道（`map` / `roughnessMap` / `bumpMap` / `emissiveMap`）：
    1. **柏油路面（`asphalt`）**：粗顆粒瀝青、輪胎磨痕、油漬（3×3 無縫跨邊）、柏油修補裂縫、雙黃虛線／白邊線與暴雨低粗糙度積水斑塊。
    2. **人行道磚（`sidewalk`）**：交錯花崗岩地磚、倒角勾縫、微青苔石縫與具方向性的導盲黃磚條。
    3. **紅磚砌牆（`brick`）**：窯燒赤陶色階、熟料深磚、石灰凹縫、微白華雨水垂漬與凹凸手工磚面。
    4. **清水水泥（`concrete`）**：安藤風清水模分縫板、對稱拉桿圓孔與垂漬、模板木紋微痕及礦物斑駁質感。
    5. **玻璃帷幕（`curtainGlass`）**：陽極鋁龍骨、金屬腰帶層間板、低粗糙度天光反射玻璃與夜間冷暖錯峰辦公燈火 `emissiveMap`。
    6. **夜間錯峰窗格（`nightWindows`）**：住宅／商住混用石材外牆、凸窗台、百葉簾／窗簾剪影與多色溫錯峰點燈 `emissiveMap`（暖鎢絲、琥珀、冷白螢光、微藍螢幕光）。
  - `src/core/history.js`：支援上限 100 步與「單次拖曳合併為單一交易」的 `HistoryStack` Undo/Redo 命令堆疊（`beginBatch` / `recordInBatch` / `commitBatch` / `cancelBatch`）。
  - `src/world/gridInteraction.js`：
    - 滑鼠精準平面 Raycasting 48×48 網格定位（複用暫存物件、零每幀配置）。
    - 多構件發光全像預覽游標（底板、4 組 L 型轉角框、阻尼旋轉方向箭頭、動態高度線框與垂直角柱，依陸地綠／河堤黃／河道紅／取代藍／拆除紅動態變色）。
    - 按住左鍵拖曳採用 Bresenham 直線插值連續鋪設／拆除，快速滑動絕不漏格；建造與拆除模式下自動切換左鍵給編輯操作並保留右鍵平移／滾輪縮放／Q-E 旋轉。
    - `R` / `Shift+R` 90° 旋轉、點擊既有格可原地轉向或替換、`Ctrl+Z` / `Ctrl+Y`（`Ctrl+Shift+Z`）多步復原與重做，並監聽 `pointercancel` 與 `blur` 防止拖曳卡死。
    - 內建 6 款具 **11～14 個建築幾何構件**的 PBR 樣品建築模組，透過 `mergeGeometries` 合併為 Hero PBR／Trim／Emissive 三層並全數以 `InstancedMesh` 池（每類上限 512 實例、O(1) swap-remove 回收）渲染，北岸預設載入可自由編輯／拆除的 12 格河濱 PBR 展示區。
- **修改檔案**：
  - `src/textures/index.js`：擴充 `TextureFactory`，新增 `getPBRSet()`、`getPBRMaterial()`、`preloadCorePBR()`、`getThumbnail()`、`updateEnvironment()` 與安全無重複 `dispose()`。
  - `src/core/state.js`：整合 `HistoryStack`、`isInBounds` / `getTile` / `canBuildAt` / `setTileContent` / `clearTileContent` / `setActiveTool` / `rotateBuild`、`nightFactor` 與天氣狀態持久化，並擴充 `serialize()` / `deserialize()` 向前相容地塊讀寫。
  - `src/world/index.js`：掛載 `GridInteractionSystem` 並串接更新與資源釋放。
  - `src/ui/index.js`、`src/style.css`、`index.html`、`src/main.js`：升級為 Glassmorphism Day 2 介面（`進度 Day 2 / 15`、檢視/建造/拆除切換、6 張即時 Canvas2D PBR 縮圖色票按鈕、旋轉/復原/重做/格線/展示區/清空按鈕、右側地塊 PBR 通道檢視卡與輕量級「晝夜時間滑桿 + 表面濕度滑桿」即時驗證預覽）。
- **順手修復 Day 1 視覺小瑕疵（`src/world/terrain.js`）**：
  - 新增貼合河床深淺曲線的東西側地層剖面外牆（`WestStrataWall`、`EastStrataWall`），徹底封閉 48×48 島盤兩側河道切口下方的空隙。
  - 修正河堤分段法向量正規化除數（改用未加寬度餘量的 `segHypot`），並補齊東側盡頭缺失的護欄收尾立柱。
- **預估幾何複雜度與效能狀態**：
  - **新增幾何與實例**：18 個 `InstancedMesh` 池（6 種模組 × 3 材質層，無論鋪設 12 格或 500 格皆維持固定 18 Draw Calls）；東西地層剖面外牆新增 2 Draw Calls（~576 Tris）；20 張 512×512 程式化 Canvas2D 貼圖全數快取共用。
  - **預估場景總 Draw Calls**：閒置展示區約 **38～42 Draw Calls**（游標懸浮時 +~14 Draw Calls，總量仍遠低於 `< 150` 中度城市與 `≤ 250` 旗艦都會上限），效能極佳。
- **自我審查與修正紀錄**：
  - 修正 `pbr_brick` 店面玻璃與窗框 Z-fighting、`pbr_concrete` 凹槽落地窗與側翼重疊及 LED 燈帶嵌牆問題、`pbr_glass` 頂冠光暈帶與女兒牆重疊 Z-fighting。
  - 將 `buildAsphaltPBR` 油漬改為 3×3 週期平鋪，確保相鄰柏油路面 100% 無接縫。
  - 將展示區前排調整為 4 格無縫花崗岩人行道＋4 格東西向柏油大道，並同步微調上午太陽仰角與方位以強化建築斜影層次。

---

## Day 1 完成紀錄（1 / 15）
- **新增檔案**：
  - `src/world/terrain.js`：48×48 多層次河岸地形（144×144 細分河道切割網格、深度頂點著色、純 Canvas2D 草地／花崗岩砌石／地層剖面 PBR 貼圖）、地層底座與南北外牆、以及全 `InstancedMesh` 建構的雙層階梯石砌河堤、斜角壓頂石、鍛鐵護欄（立柱＋雙層橫桿）、河岸暖光柱燈（支援晝夜點亮）與 64 顆水線花崗岩礁石，並提供可開關的 48×48 規劃格線。
  - `src/world/river.js`：貼合蜿蜒河道的自訂 GLSL 動態水面著色器，具備純 Canvas2D 雙層捲動波紋法線擾動、頂點微浪、淺綠至深藍水深漸層與焦散光紋、Fresnel 天空倒影、太陽高光閃爍點與河岸動態白沫，並完整註冊至晝夜與天氣系統。
  - `src/core/cameraController.js`：結合阻尼慣性平移（WASD／方向鍵、Shift 加速、高度自適應移動速度、世界邊界限制）與 Q/E 環繞旋轉，零每幀物件配置。
  - `src/ui/perfMonitor.js`：右上角即時 FPS／Draw Calls／三角形數（Tris）效能監控，依 `QUALITY_STANDARDS.md` 閾值顯示綠／黃／紅健康狀態色標。
- **修改檔案**：
  - `src/world/index.js`、`src/core/engine.js`、`src/ui/index.js`、`src/style.css`、`index.html`
- **預估幾何複雜度與效能狀態**：約 16～22 Draw Calls（初始 `< 40`）。
- **自我審查與即時修復**：修正地層底座高度、河堤法向量方向及快取 `RiverSystem` 夜間色彩物件。

---

## 系統模組清單（Day 2 更新）
| 模組目錄 | 職責說明 | 主要檔案 |
| :--- | :--- | :--- |
| 入口與樣式 | HTML 掛載點、主啟動器與 Glassmorphism 基礎樣式 | `index.html`、`src/main.js`、`src/style.css` |
| `src/core/` | 場景、相機、WASD 阻尼控制、Sky、Bloom 後處理、Undo/Redo、EventBus 與狀態註冊表 | `engine.js`、`cameraController.js`、`history.js`、`state.js`、`eventBus.js` |
| `src/textures/` | 純 Canvas2D 程式化 PBR 貼圖與材質快取工廠 | `index.js`、`pbrFactory.js` |
| `src/world/` | 48×48 河岸地形、動態波紋河道、互動建造編輯核心與 PBR 展示區 | `index.js`、`terrain.js`、`river.js`、`gridInteraction.js` |
| `src/buildings/` | 住宅、商辦、立體霓虹招牌、工業與 5 座地標生成器 | `index.js` |
| `src/agents/` | InstancedMesh 智慧車輛、紅綠燈、行人、飛鳥、渡輪與列車 | `index.js` |
| `src/weather/` | 24 小時晝夜循環與 5 種極端動態天候引擎 | `index.js` |
| `src/audio/` | 純 Web Audio API 合成環境音景與互動音效 | `index.js` |
| `src/ui/` | Glassmorphism HUD、FPS／Draw Call 監控、PBR 色票列與檢視/預覽面板 | `index.js`、`perfMonitor.js` |

---

## 後續開發備忘
1. **Day 3 啟動注意**：`src/world/roadSystem.js` 可直接沿用 `TextureFactory.getPBRMaterial('asphalt')`、`getPBRMaterial('sidewalk')`、`GridInteractionSystem` 的左鍵拖曳與 `HistoryStack` 批次 Undo/Redo 介面，並串接 `state.grid[gz][gx].content`（自動位元遮罩拼接與跨河大橋）。
2. **本機建置確認**：請在使用者本機端執行一次 `npm install && npm run build` 確認 Vite 打包綠燈（遠端沙盒無法連線 npm registry）。
3. **每日驗證紀律**：每次完成單一 Day 後務必保留變更等待人工驗收，切勿自動 `git push`。
