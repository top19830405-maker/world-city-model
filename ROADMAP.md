# ROADMAP.md — Living 3D World Model 15 天深度開發路線圖

本專案採 **「每日專注 1 個 Day、極致美術細節與效能並重」** 原則開發。所有實作皆須嚴格遵守 [QUALITY_STANDARDS.md](./QUALITY_STANDARDS.md)，並於當日完成 `npm run build` 驗證與 [PROGRESS.md](./PROGRESS.md) 更新。

---

## 15 天開發計畫（15 / 15）

- [x] **Day 1：48×48 多層次河岸地形、物理天空與阻尼鏡頭系統**
  - **目標檔案**：`src/world/terrain.js`、`src/world/river.js`、`src/world/index.js`、`src/core/cameraController.js`、`src/ui/perfMonitor.js`、`src/core/engine.js`
  - **核心內容**：建立 48×48 多層次河岸地形（草地、階梯式石砌河堤護欄、河床深淺漸層與動態波紋高光河道）、配置 Three.js 物理天空球（`Sky`）與方向光陰影、實作阻尼軌道相機＋WASD 鍵盤平移移動，並於右上角顯示即時 FPS／Draw Call／三角形數效能監控面板。
  - **驗收標準**：河面波紋流暢動畫且有水面反光；石砌河堤護欄以 InstancedMesh 鋪設無穿模；WASD 與滑鼠阻尼操作順滑；右上角 FPS 與 Draw Call 數據即時更新且初始 Draw Calls < 40。

- [x] **Day 2：程式化 PBR 材質工廠與互動建造編輯核心**
  - **目標檔案**：`src/textures/pbrFactory.js`、`src/textures/index.js`、`src/world/gridInteraction.js`、`src/core/history.js`、`src/core/state.js`
  - **核心內容**：以純 Canvas2D 打造完整程式化 PBR 貼圖組（柏油路、人行道磚、紅磚、清水水泥、玻璃帷幕、夜間錯峰窗格的 Diffuse / Roughness / Bump / Emissive 貼圖）；實作滑鼠 Raycasting 48×48 格線半透明預覽游標、按住拖曳連續鋪設、建築旋轉（`R` 鍵）、拆除工具與支援多步驟的 Undo / Redo 堆疊（`Ctrl+Z` / `Ctrl+Y`）。
  - **驗收標準**：零外部圖片依賴；所有貼圖具備快取與 `dispose()`；拖曳鋪設、旋轉、拆除與 Undo/Redo 狀態完全一致且不產生殘留 Mesh。

- [x] **Day 3：進階自動連接道路與街道微景觀系統**
  - **目標檔案**：`src/world/roadSystem.js`、`src/world/streetProps.js`、`src/world/bridges.js`、`src/world/index.js`
  - **核心內容**：道路依四鄰狀態自動位元遮罩拼接直線／轉角／T 字／十字路口，含斑馬線、停止線、隆起人行道與自動生成的跨河大橋；沿道路兩側以 `InstancedMesh` 自動配置夜間發光路燈、具時序變燈（紅／黃／綠）的紅綠燈、公車站牌、消防栓、垃圾桶與電線桿，並註冊至晝夜與天氣系統。
  - **驗收標準**：鋪設與拆除道路時相鄰路口即時無縫重算；跨河道路自動生成帶護欄與橋墩的橋梁；紅綠燈周期正確切換；路燈與街景道具皆為 InstancedMesh 且無 Z-fighting。

- [x] **Day 4：高細節住宅建築工坊（Lv1～Lv3，每級 3 種變體）**
  - **目標檔案**：`src/buildings/residential.js`、`src/buildings/buildingUtils.js`、`src/buildings/index.js`
  - **核心內容**：打造 Lv1（獨棟／連棟透天）、Lv2（中層公寓大樓）、Lv3（高層景觀住宅塔樓）各 3 種外觀變體（共 9 款），每座皆含 ≥ 6 種精細幾何細節：陽台欄杆、冷氣室外機、雨遮、斜屋頂瓦片或屋頂水塔／曬衣架、一樓鐵捲門與庭院樹叢，並連動夜間錯峰點燈窗格。
  - **驗收標準**：所有 9 款住宅皆可旋轉擺放與拆除；近看立面與屋頂細節豐富無簡陋方塊感；夜間窗格自動錯峰點亮；共用材質並良好控制 Draw Call。

- [x] **Day 5：商辦大樓外牆與立體發光招牌系統（Lv1～Lv3）**
  - **目標檔案**：`src/buildings/commercial.js`、`src/buildings/neonSignage.js`、`src/textures/signageCanvas.js`、`src/buildings/index.js`
  - **核心內容**：打造 Lv1～Lv3 商業與摩天商辦大樓，具備高反光玻璃帷幕分段外牆、一樓騎樓與露天遮陽傘；外牆自動掛載立體直式／橫式發光霓虹招牌，屋頂設置大型動態 LED 廣告看板（Canvas 捲動文字與霓虹漸層動畫），全數連動晝夜自發光與 Bloom。
  - **驗收標準**：玻璃帷幕於白天呈現清晰反光層次、夜晚呈現暖冷交錯室內燈火；屋頂 LED 看板文字流暢捲動；霓虹招牌具立體支架與夜間強烈自發光。

- [x] **Day 6：工業區與高架捷運系統**
  - **目標檔案**：`src/buildings/industrial.js`、`src/world/elevatedRail.js`、`src/agents/metroTrain.js`、`src/world/index.js`、`src/agents/index.js`
  - **核心內容**：實作工業建築群（鋸齒狀廠房、動態粒子排煙煙囪、金屬儲油槽、彩色貨櫃堆、屋頂太陽能板）；實作可鋪設且自動拼接彎道／站台的高架捷運軌道（混凝土橋墩＋軌道護牆），以及沿軌道自動巡迴行駛的流線型發光多節列車（含夜間車廂窗光與站點短暫停靠減速動畫）。
  - **驗收標準**：煙囪粒子緩緩上升擴散並受風勢影響；貨櫃與太陽能板具高辨識度細節；鋪設封閉或折返高架軌道後列車平滑轉彎、過站停靠並亮起車頭燈。

- [x] **Day 7：5 座高細節特色地標建築**
  - **目標檔案**：`src/buildings/landmarks.js`、`src/buildings/index.js`
  - **核心內容**：建構 5 座佔地多格的頂級精細地標：（1）層疊竹節造型摩天觀景塔（含頂端紅光閃爍避雷針）、（2）持續旋轉並帶夜間漸層燈效的巨型摩天輪（含多組座艙）、（3）大型圓頂棒球場（含內場草皮、看台與夜間強力投射燈光柱）、（4）幾何現代美術館（懸挑量體與玻璃中庭）、（5）跨河斜張景觀大橋（雙塔、拉索與橋塔洗牆燈）。
  - **驗收標準**：5 座地標皆擁有遠超 6 個幾何構件的博物館級細節；摩天輪平滑旋轉、避雷針紅燈規律閃爍、棒球場夜間投射光柱震撼吸睛。

- [x] **Day 8：智慧多車種交通系統（InstancedMesh 優化）**
  - **目標檔案**：`src/agents/trafficSystem.js`、`src/agents/vehicleModels.js`、`src/agents/index.js`
  - **核心內容**：以 `InstancedMesh` 建構 5 類以上車種：一般轎車、黃色計程車、雙層／市區公車、貨卡、頂燈紅藍閃爍的警車／救護車；依道路網路靠右分道行駛，路口遇紅燈自動排隊減速煞車、保持車距、轉彎閃爍方向燈，夜間自動點亮車頭燈光錐與紅色尾燈。
  - **驗收標準**：同時運行 100+ 輛車仍維持高 FPS 與極低 Draw Call；紅燈排隊與綠燈起步自然不穿模；緊急車輛頂燈交替閃爍、夜間頭尾燈與光錐清晰可見。

- [x] **Day 9：活體行人與城市生態系統**
  - **目標檔案**：`src/agents/pedestrians.js`、`src/agents/wildlifeAndFerry.js`、`src/world/parkProps.js`、`src/agents/index.js`
  - **核心內容**：實作沿人行道雙向步行的多色系行人（InstancedMesh 擺手跨步動畫、遇紅燈停在斑馬線前等待，並預留雨傘展開介面供 Day 10 暴雨連動）；新增公園噴水池（動態水花粒子）、長椅、空中盤旋拍翼飛鳥與河面緩行小渡輪（含尾波與夜間船艙燈）。
  - **驗收標準**：行人只在人行道與斑馬線移動並遵守紅綠燈；噴水池水花、盤旋飛鳥與河面渡輪讓城市充滿生機且效能穩定。

- [x] **Day 10：極端動態天候引擎（烈日／晴朗／陰天／暴雨／濃霧）**
  - **目標檔案**：`src/weather/weatherEngine.js`、`src/weather/rainSystem.js`、`src/weather/lightning.js`、`src/weather/index.js`
  - **核心內容**：支援手動切換與自動循環 5 種天候。「烈日」具備高色溫銳利長影、水面高光閃爍與微熱浪暖色調；「暴雨」具備上萬道 GPU 雨絲粒子、地面雨滴漣漪、陰沉烏雲、隨機閃電照亮全城、柏油路面動態切換低粗糙度濕滑積水倒影，且街道行人遇雨自動撐起五顏六色雨傘。
  - **驗收標準**：五種天候過渡平滑無閃爍；切到暴雨時雨絲、漣漪、閃電、濕滑反光路面與彩色雨傘同步到位；切回烈日時路面逐漸乾燥並恢復高光烈日氛圍。

- [x] **Day 11：電影級後處理與 24 小時晝夜循環**
  - **目標檔案**：`src/weather/dayNightCycle.js`、`src/core/postProcessing.js`、`src/weather/skyStars.js`、`src/core/engine.js`
  - **核心內容**：深度調校 `EffectComposer` + `UnrealBloomPass`，讓路燈、霓虹招牌、摩天輪、LED 看板與車燈呈現自然電影級輝光；實作日出金光→正午烈日→魔幻紫紅黃昏→午夜星空與月亮的 24 小時平滑過渡，並驅動全城建築窗戶依時段錯峰點燈／熄燈。
  - **驗收標準**：拖曳時間滑桿或開啟自動流逝時，天空色溫、陰影方向、星月顯現、Bloom 強度與全城夜景窗燈流暢同步，白天不過曝、夜晚具賽博都會層次感。

- [x] **Day 12：現代玻璃擬態 HUD、城市經濟與熱力圖系統**
  - **目標檔案**：`src/ui/hudToolbar.js`、`src/ui/inspectorCard.js`、`src/ui/heatmapOverlay.js`、`src/core/economy.js`、`src/ui/index.js`
  - **核心內容**：完整實作 Glassmorphism HUD：分頁建造選單（道路／住宅／商辦／工業／地標／公園／捷運）、時間與天氣控制台、金幣／人口／電力／交通／幸福度即時結算與稅收跳動；點擊建築彈出詳細檢視資訊卡（等級、居民／商戶、電力、拆除／升級）；一鍵切換「地價／電力覆蓋」3D 地面熱力圖模式。
  - **驗收標準**：所有介面具備玻璃擬態質感且不遮擋主視角；建造扣款與定時結算邏輯正確；點擊任一建築可檢視正確資訊；熱力圖開關即時著色並可乾淨還原。

- [x] **Day 13：施工動畫升級系統與微風自然景觀**
  - **目標檔案**：`src/buildings/construction.js`、`src/world/foliageWind.js`、`src/world/riverwalkPark.js`、`src/buildings/index.js`
  - **核心內容**：住宅與商辦滿足周邊道路、公園與電力覆蓋條件時，自動觸發「黃色鷹架＋旋轉塔吊」施工階段，完工後以彈跳動畫升級為高一級建築；新增採自訂頂點風動著色器的櫻花樹與行道樹、河濱散步木棧道與夜間發光地燈公園地塊。
  - **驗收標準**：建築升級過程清楚展示鷹架與旋轉塔吊，完成後正確替換並釋放舊幾何資源；櫻花樹與行道樹隨風速自然搖曳（暴雨時搖晃加劇）。

- [x] **Day 14：全方位動態環境音景與互動音效（純 Web Audio API）**
  - **目標檔案**：`src/audio/soundscape.js`、`src/audio/sfxSynth.js`、`src/audio/index.js`、`src/ui/audioControls.js`
  - **核心內容**：完全使用 Web Audio API 程式化合成（零外部音檔），依相機高度與當前天氣即時混音：低空車流與鳥鳴、高空微風、暴雨自動切入雨聲白噪濾波與閃電後的延遲低頻雷鳴、夜間蟲鳴；加上建造、拆除、收稅金幣、高架列車呼嘯與建築升級音效，於 HUD 提供獨立「環境音／音效」靜音開關。
  - **驗收標準**：首次點擊後自動解鎖 AudioContext；拉近／拉遠鏡頭與切換天氣時音景平滑過渡；獨立靜音開關即時生效且無爆音。

- [x] **Day 15：旗艦級大型示範都會、三重視角漫遊與 60fps 終極調校**
  - **目標檔案**：`src/world/flagshipCity.js`、`src/core/cameraModes.js`、`src/core/saveManager.js`、`src/ui/screenshotMode.js`、`src/main.js`
  - **核心內容**：內建「一鍵載入繁華旗艦城市」（完整佈局河岸夜景、摩天輪、棒球場、竹節高塔、斜張橋、高架捷運、商辦霓虹大道與櫻花公園）；新增三種觀賞視角切換（電影級自動空拍巡航、跟隨列車／車輛視角、WASD 第一人稱街頭漫步視角）、隱藏 UI 截圖模式、LocalStorage 自動存檔與 JSON 匯出／匯入，並完成全系統 Draw Call 與 60fps 效能終極調校。
  - **驗收標準**：一鍵載入旗艦都會畫面震撼、全功能零報錯；三種攝影機視角平滑切換無穿地；JSON 存讀檔 100% 還原城市；旗艦都會場景下維持 ≤ 250 Draw Calls 與流暢幀率。

---

## Phase 2 擴充計畫（Day 16 ～ Day 20，目前 20 / 20）

- [x] **Day 16：璀璨河岸煙火慶典、高空探照燈與旋轉燈塔碼頭**
  - **目標檔案**：`src/weather/fireworks.js`、`src/world/harborLighthouse.js`、`src/audio/sfxSynth.js`、`src/ui/index.js`
  - **核心內容**：以雙 `InstancedMesh`（火箭＋多色球形星火）與動態天際閃光點光源實作河岸煙火慶典（夜間晴空自動綻放＋`F` 鍵與按鈕一鍵齊射 5 發連發＋Web Audio 合成低頻爆裂與高頻碎裂音效）；於東岸河彎打造 12 構件紅白條紋燈塔木棧碼頭，配備夜間／濃霧自動增強之 360° 旋轉光錐與兩道市區高空探照燈。
  - **驗收標準**：煙火僅耗 ≤ 2 Draw Calls、爆炸與閃光平滑衰減無 GC 壓力；燈塔光錐與高空探照燈於夜間與濃霧自動點亮並旋轉。

- [x] **Day 17：高空熱氣球、觀光直升機與河岸水舞秀**
  - **目標檔案**：`src/agents/airTraffic.js`、`src/world/waterShow.js`
  - **核心內容**：新增於城市上空緩慢巡航的多彩條紋熱氣球（夜間燃燒器暖光閃爍）與雙旋翼城市觀光直升機（附紅綠航行燈與防撞閃燈），並於河面中央設置夜間彩色水柱律動水舞秀（單一 `InstancedMesh` 240 顆水珠）。

- [x] **Day 18：城市即時小地圖雷達與地標導覽快傳**
  - **目標檔案**：`src/ui/minimap.js`、`src/ui/landmarkTour.js`
  - **核心內容**：於畫面左下角新增純 Canvas2D 即時 48×48 城市小地圖雷達（點擊直接飛往該座標），並提供全景／竹節高塔／摩天輪／棒球場／旋轉燈塔／河面水舞一鍵平滑運鏡導覽選單。

- [x] **Day 19：四季地景主題切換（春櫻／盛夏／秋楓／冬雪飄雪）**
  - **目標檔案**：`src/weather/seasons.js`、`src/weather/snowSystem.js`
  - **核心內容**：支援春夏秋冬四季一鍵切換，動態變換樹冠色彩、草地色調，並於冬雪自動啟動 520 顆 `InstancedMesh` 隨風飄雪系統（僅 1 Draw Call）。

- [x] **Day 20：全系統壓力測試、自適應 60fps 調校與 2.0 旗艦雙岸都會發布**
  - **目標檔案**：`src/world/flagshipCity.js`、`src/core/perfTuner.js`、`src/main.js`
  - **核心內容**：將旗艦都會擴充至 288 格雙岸高密度 2.0 佈局，加入 `PerfTuner` 自適應 DPR 60fps 調校與 `window.__LIVING_CITY__.getDiagnostics()` 即時診斷介面。

---

## Phase 3 終極進化計畫（Day 21 ～ Day 30，待啟動）

- [ ] **Day 21：跨河觀光纜車系統與高空玻璃車廂**
  - **目標檔案**：`src/world/cableCar.js`
  - **核心內容**：於南北岸觀景塔之間架設雙向懸垂鋼纜與多節夜間點燈玻璃纜車車廂，並支援切換至「纜車景觀視角」。

- [ ] **Day 22：國際商港貨櫃碼頭、旋轉門式起重機與大型貨輪進出港**
  - **目標檔案**：`src/world/containerPort.js`、`src/agents/cargoShip.js`
  - **核心內容**：於東側河口打造貨櫃堆場、可擺動吊臂的橘紅門式起重機，以及沿航道緩慢駛入／鳴笛停靠的程式化貨櫃輪與尾浪水紋。

- [ ] **Day 23：緊急勤務系統（警車／救護車／消防車鳴笛與紅藍爆閃燈）**
  - **目標檔案**：`src/agents/emergencyVehicles.js`、`src/audio/sirenSynth.js`
  - **核心內容**：於既有道路網動態派遣附紅藍爆閃頂燈的緊急車輛，遇紅燈優先通行並搭配純 Web Audio 合成都卜勒警笛音效。

- [ ] **Day 24：高密度立體高架交流道與夜間車流光軌長曝模式**
  - **目標檔案**：`src/world/highwayOverpass.js`、`src/weather/lightTrails.js`
  - **核心內容**：新增跨區雙層高架快速道路與「夜景攝影光軌模式」，將夜間車頭白光與車尾紅光延展為電影級絲滑長曝流光。

- [ ] **Day 25：城市節慶模式（跨年 101 倒數燈光秀＋河面花燈水燈）**
  - **目標檔案**：`src/weather/festivalShow.js`
  - **核心內容**：於竹節高塔外牆同步點亮動態倒數跑馬燈光秀，並在河面施放數百盞隨波逐流發光的祈福水燈。

- [ ] **Day 26：建築進階細節升級（屋頂停機坪、太陽能板、屋頂泳池與空中花園）**
  - **目標檔案**：`src/buildings/rooftopDetails.js`
  - **核心內容**：為 Lv3 商辦與豪宅屋頂批次加上 `InstancedMesh` 屋頂停機坪（含夜間綠燈圈）、傾斜太陽能陣列與發光無邊際空中泳池。

- [ ] **Day 27：互動式市民故事氣泡與建築資訊卡（點擊建築查看人口／電力／滿意度）**
  - **目標檔案**：`src/ui/buildingInspector.js`、`src/ui/citizenBubbles.js`
  - **核心內容**：點擊任意建築可彈出 3D 追蹤資訊卡顯示即時入住人數、稅收貢獻、地價等級與市民動態微語錄。

- [ ] **Day 28：城市經濟趨勢折線圖與自動都市規劃師（AI Auto-Builder）**
  - **目標檔案**：`src/ui/economyCharts.js`、`src/core/autoPlanner.js`
  - **核心內容**：於 HUD 加入純 Canvas2D 即時人口／資金／電力曲線圖，並提供「AI 自動擴建」開關，讓城市隨時間自主鋪路、蓋住宅與商辦成長。

- [ ] **Day 29：動態濾鏡攝影棚（電影色調／賽博龐克／復古底片／移軸微縮模型景深）**
  - **目標檔案**：`src/core/photoStudio.js`、`src/ui/photoControls.js`
  - **核心內容**：結合截圖模式提供 4 種即時色彩濾鏡、移軸微縮景深（Tilt-Shift）與一鍵下載高解析 PNG 攝影作品。

- [ ] **Day 30：3.0 終極大都會總成、全自動化回歸測試與全球分享預設檔**
  - **目標檔案**：`src/world/megacityPreset.js`、`src/core/shareCode.js`
  - **核心內容**：整合 30 天全系統打造 3.0 終極大都會預設檔、支援壓縮 URL 分享碼讓好友一鍵開啟你的城市，並完成 60fps 終極壓力驗證。


