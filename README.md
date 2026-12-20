# webgpu-anime-game

日系動畫背景風的瀏覽器遊戲。純 WebGPU＋WGSL，不用遊戲引擎，畫面與聲音全部以程式生成，打包成單一 HTML 檔。

**《去看海》第一站　汐音**：搭電車到海邊的無人車站，照著外公留下的老照片，幫外婆再拍一張。約 5 分鐘，手機、電腦都能玩，直拿橫拿都可以。

- 遊戲：<https://waydefu.github.io/webgpu-anime-game/>
- 畫風測試場景（湖畔、櫻花）：<https://waydefu.github.io/webgpu-anime-game/lake.html>

## 執行

`index.html` 是遊戲，`lake.html` 是湖畔場景，兩個檔案各自獨立。WebGPU 只在安全連線下可用，請用 https 或 localhost 開啟：

```bash
python3 -m http.server 8123 --bind 127.0.0.1
```

再用支援 WebGPU 的瀏覽器（例如新版 Chrome）開 `http://127.0.0.1:8123/`。瀏覽器必須能用顯示晶片：以 `--disable-gpu` 啟動的 Chromium 會顯示「拿不到顯示晶片」。

| 遊戲操作 | 觸控 | 鍵鼠 |
|---|---|---|
| 走路 | 左邊拖曳 | WASD 或方向鍵 |
| 看四周 | 右邊拖曳，往哪邊拖就轉向哪邊 | 滑鼠拖曳，抓著畫面移動 |
| 對話繼續 | 點一下 | 點一下、空白鍵 |
| 動作 | 按鈕 | E |
| 拍照 | 快門鈕，兩指縮放 | 空白鍵，滾輪縮放 |

| 湖畔操作 | 觸控 | 鍵鼠 |
|---|---|---|
| 轉動視角 | 單指拖曳，往哪邊拖就轉向哪邊 | 滑鼠拖曳，抓著畫面移動 |
| 拉近拉遠 | 兩指縮放 | 滾輪 |
| 換鏡頭 | 下方箭頭 | 左右鍵或 1–6 |
| 隱藏介面 | 右上按鈕，點右下角恢復 | H |

畫質有低、中、高三級，按右上按鈕切換（遊戲在標題畫面切換）。解析度會依實際幀率自動調整。回報畫面問題時，在湖畔頁點一下 FPS 數字會顯示顯示晶片與實際繪圖解析度（再點一次恢復），請連同「畫質」按鈕一起截圖。

## 開發

```bash
npm install
npm run build
```

- `source/src/`：共用的畫質分級、數學工具、著色器、渲染器與頁面迴圈；`sea/` 是遊戲（場景、台詞、聲音、操作），`lake/` 是湖畔。`source/build.mjs` 依序串接成兩個 HTML 檔。
- `tools/shot.mjs`：不開瀏覽器，用 Node 版的 WebGPU（npm 套件 `webgpu`，需另外安裝）跑同一套渲染器，輸出截圖、每幀時間和飛行錄影。用法寫在檔案開頭；海邊的鏡頭列在 `tools/sea-views.mjs`。

## 文件

- [研究紀錄（2026-12-19）](研究紀錄-20261219.md)：技術選擇、畫風與類型選項、尚未決定的事。

## 回報問題與貢獻

- 畫面或操作問題請開 [Issue](https://github.com/waydefu/webgpu-anime-game/issues/new/choose)，附裝置、瀏覽器版本、畫質等級與截圖。
- 歡迎 PR。改 `source/` 之後請執行 `npm run build`，把重新產生的 `index.html` 與 `lake.html` 一起提交。
- 請維持這個專案的做法：不用遊戲引擎，不放圖片、模型或音檔。唯一的例外是車站上的人物光莉（`assets/hikari.bin`）。

## 授權

[MIT](LICENSE)。部分程式取自 [Noniv/abyssal-garden](https://github.com/Noniv/abyssal-garden)（MIT），範圍與原授權見 [NOTICE.md](NOTICE.md)。

例外：`assets/hikari.bin` 不屬於 MIT。人物模型是 VRoid Hub「光莉」（作者 あわ）；走路動作改自 Bandai Namco Research Motion Dataset，授權 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)，所以含這個檔案的遊戲不能商用。詳見 [NOTICE.md](NOTICE.md)。
