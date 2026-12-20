# 第三方來源

本倉庫的原創程式、文字與程式生成的畫面和聲音：Copyright (c) 2026 waydefu，MIT 授權，全文見 [`LICENSE`](LICENSE)。

`assets/hikari.bin`（光莉的模型與走路動作）不屬於 MIT 授權，依下面「光莉」一節的兩份授權。因為其中的動作資料限非商業使用，**含這個檔案的遊戲不能商用**。

以下檔案含有取自或改寫自 [Noniv/abyssal-garden](https://github.com/Noniv/abyssal-garden) 的片段；`source/src/` 的三個檔案建置後也會進入 `index.html` 與 `lake.html`：

- `source/build.mjs`
- `source/src/math.js`
- `source/src/render.js`
- `source/src/shaders.js`

該專案的授權全文：

```text
MIT License

Copyright (c) 2026 Maksymilian Dendura

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 光莉（`assets/hikari.bin`）

這個檔案由 `tools/figure-pack.py` 與 `tools/moves-pack.py` 轉出，包含兩部分：

### 模型與貼圖

- 作品：「光莉」夏裝（VRoid Hub），作者 あわ
- 來源：<https://hub.vroid.com/characters/7574619046991064867/models/6603969751213041362>
- 授權（模型內的 VRM 授權資訊）：<https://hub.vroid.com/license?allowed_to_use_user=everyone&characterization_allowed_user=everyone&corporate_commercial_use=allow&credit=unnecessary&modification=allow&personal_commercial_use=profit&redistribution=allow&sexual_expression=allow&version=1&violent_expression=allow>（允許改造、再發布與商用，不需標示作者）
- 改動：轉成本專案的格式；身高縮放到 150 公分；新增閉嘴淺笑與開心眉兩個表情。

### 走路動作

- 作品：Bandai Namco Research Motion Dataset（dataset-2 `walk_normal_004`），Copyright (c) Bandai Namco Research Inc.
- 來源：<https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset>
- 授權：[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)（姓名標示、非商業性）
- 改動：套到光莉的骨架上；修正著地判定；軀幹、脖子與頭扣掉錄製時的前傾，改成挺直；手臂擺幅縮小到六成；只取一個走路循環。
