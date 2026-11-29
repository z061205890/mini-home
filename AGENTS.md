# 项目级规则：《迷你小窝》MENG Studio

本文件只约束本项目。全局规则（`~/.config/opencode/AGENTS.md`）仍然有效。

## 1. 项目定位

- 单机休闲收纳游戏，Phaser 3 + TypeScript + Vite，逻辑画布 720×1280，竖屏。
- 目标形态：可在手机浏览器试玩的版本，已上线 GitHub Pages（https://z061205890.github.io/mini-home/）。
- 当前阶段：**V3.0.0 已发布**。十关房间背景、曾小咪立绘与 6 种表情、首页、关卡选择、音频已完成；**物品美术 67/176 为正式素材，其余 109 件仍为占位**。
- 正式美术全部由 ChatGPT 提供，本仓库不得自行生成、绘制或"美化"正式素材。允许的操作只有：裁切、去背景、清理 alpha 边缘、等比缩放、格式转换、压缩、登记。

## 2. 硬性约束

1. 不修改、不覆盖用户原始文件：`桌面/MiniHome_OpenCode.txt`、`桌面/迷你小窝.rar`、`public/assets/original/concept/*.png`、`.temp/v12-art/candidates/*.png`（10 张房间原画）、`.temp/v20-ui/**`（UI 与角色设定图）。
2. 缺素材时使用占位图形，并保留 `PLACEHOLDER_FLAG = '调试占位'` 与画面上的显式标注；不得用低质量代码图形冒充正式美术。当前 176 件物品均为占位。
3. 曾小咪形象固定：银白蓬松长毛、蓝灰眼睛、额头灰色 M 形纹、深色耳尖、粉棕鼻子、黑色项圈 + 圆形吊牌。**禁止替换成其他猫，禁止加蝴蝶结/铃铛/衣服。**
4. 端口固定 **5188**（strictPort），预览 5189；不要占用其它项目端口。
5. 不结束共享进程、不改全局 OpenCode 配置、不影响紫鸢项目。
6. 每关 `challengeId` 独立；提示 3 次上限不得被刷新、退出、切关绕过；只有「重新开始整关」才重置。抚摸曾小咪、拍照、看日记不消耗提示次数。
7. 错误操作不扣星、不消耗体力、不导致失败——这是验收硬指标。
8. 存档字段只增不改：新增字段必须给默认值并走 `normalize()`，导入失败绝不许覆盖现有存档。

## 3. 常用命令

```powershell
npm.cmd run dev            # 5188
npm.cmd run build          # tsc --noEmit && vite build && strip-private
npm.cmd run test           # 126 项逻辑单测（node --experimental-strip-types）
npm.cmd run validate:levels
```

必须用 `npm.cmd` / `npx.cmd`，`npm.ps1` 会被执行策略拦截。

美术处理脚本（Python + Pillow / rembg）：

```powershell
python scripts/prepare-room-art.py    # 房间原画 → 1360×1464 JPEG
python scripts/prepare-pet-art.py     # 曾小咪立绘与表情头像
python scripts/room-overlay.py ...    # 生成网格+锚点校准图
```

## 4. 代码地图

```
src/
  core/constants.ts     画布、房间/纸箱/宠物区、调色板、存档键、提示上限
  core/types.ts         LevelDef / ItemDef / ChoreDef / TutorialStep ...
  core/services.ts      save / audio / album 单例
  levels/define.ts      关卡 DSL（物品 8 元组、清洁 7 元组）
  levels/level01..10.ts 10 关数据
  systems/SaveSystem.ts 版本+校验和、.bak 回退、跨关 parked
  systems/HintSystem.ts 选目标 + 3 次预算 + 750ms 防连点
  systems/Scoring.ts    逐级星级（core→1★，+main→2★，全清→3★）
  systems/LevelValidator.ts 启动时与 npm run validate:levels 共用
  systems/ArtManifest.ts   正式美术清单 → 贴图替换（支持 lazy 按需加载）
  entities/DragManager.ts  统一拖拽（含 pointercancel/touchcancel、方向判定）
  entities/ItemView.ts     物品容器（贴图/标签/层级/命中区/baseScale）
  entities/RoomView.ts     房间绘制 + 正式背景覆盖（28px 圆角遮罩、可重入）
  entities/PetView.ts      曾小咪（正式立绘/表情头像/气泡自适应/情绪映射）
  entities/StagingTray.ts  可滑动托盘（遮罩、滚动、回弹、可见性命中）
  entities/trayLayout.ts   托盘排版纯函数（可单测）
  entities/PlaceholderFactory.ts 占位图生成（浅白底+双层描边+名称标签）
  scenes/HomeScene.ts      首页（标题/大立绘/主次按钮/底部三按钮）
  scenes/LevelSelectScene.ts 关卡选择（真实缩略图卡片）
  scenes/GameScene.ts      关卡主循环（最复杂，改动前先通读）
```

正式美术接入：`public/assets/art.manifest.json` + `ART_KEYS`，见 `docs/ART_REQUEST.md`。

### V3.0 物品素材规则（必须遵守）

1. 物品 key 必须带关卡：`item_<关卡ID>_<物品ID>`，高清版 `..._2x`。**禁止全局同名覆盖**（多个关卡都有 pillow / cup / book / basket）。
2. 素材目录：`public/assets/art/items/level_XX/`（1x）、`art/items2x/level_XX/`（2x）、`art/dirt/level_01/`（纸团）。
3. 新增物品素材只许增量登记 manifest，**不得用素材包自带的 candidates manifest 覆盖现网 manifest**。
4. 素材包给的宽高与锚点只作参考，**以 `src/levels/*.ts` 为准**（第 1 关台灯等已调整过）。
5. 2x 是尺寸适配版，不是原生双倍画质，文档里不许说成高清重绘。
6. 候选素材未经逐关目视验收，不得宣称"正式美术完成"。
房间背景 `art/room_XX.jpg`（lazy），曾小咪 `art/pet/*.png`，缩略图 `art/thumb/room_XX.jpg`。

## 5. 本项目已验证的 Phaser 坑

1. **Phaser 3.90 不响应合成的 PointerEvent**。自动化测试必须派发 `MouseEvent`（mousedown/mousemove/mouseup），坐标用 `canvas.getBoundingClientRect()` 把 720×1280 逻辑坐标换算成 CSS 像素（换算系数是 `rect.width / 720`，别写反）。
2. **Container 的 hitArea 起点是 (0,0)，不是中心**。Phaser 会自动加 `displayOrigin`，所以 `setInteractive(new Rectangle(-w/2,-h/2,w,h))` 只有左上角可点。一律写 `Rectangle(0, 0, w, h)`。
3. **GeometryMask 只影响绘制，不影响命中**。被遮罩裁掉的托盘物品仍然会吃掉点击（`topOnly` 只派给最上层）。必须按可见性切 `item.input.enabled`。
4. **中文 `wordWrap` 不换行**。Phaser 默认按空格断词，中文整句被当成一个词。必须加 `useAdvancedWrap: true`。
5. **tween 会抢坐标**。任何"先 tween 到 A 再直接设坐标到 B"的流程，都要在设坐标前 `killTweensOf(target)`，否则会被拽回。
6. **点击 UI 必须分两步**：先 `mousemove`，等 ~80ms，再 `mousedown`/`mouseup`。同步连发会失效。
7. **WebGL 画布截图**要用页面内 `game.renderer.snapshot(cb, 'image/png')`，直接截 canvas 元素是空白；连续切场景后要等 `cameras.main.fadeEffect` 结束，否则截图发白（可主动 `fadeEffect.reset()`）。

## 6. 截图/回归方法

- 应用内浏览器对 WebGL 画布直接截图会是空白；用页面内 `game.renderer.snapshot(cb, 'image/png')` 拿真实画面。
- 本地回传服务：`C:\Users\79122\AppData\Local\Temp\opencode\shot-server.mjs`（5399 端口，`POST /shot?name=xxx`）。
- 通关回归脚本思路：取箱 → 找 `canPlace()` 为真的 anchor → 拖拽 → 清洁 → 点 (566,1168) 结算 → 确认框 (470,744) → 等 Result 场景。

## 7. 改动纪律

- 改 `GameScene.ts` 后必须跑 `npm.cmd run build` + 单测 + 至少第 1 关手动通关。
- 改关卡数据后必须跑 `npm.cmd run validate:levels`（0 error 才提交）。
- 新增关卡物品时，锚点必须带尺寸落在房间内、避开曾小咪活动区，否则校验器会报 `anchor-clipped` / `item-overlaps-pet`。
- **含中文的源文件只能用编辑器改**，不要用 PowerShell `Get-Content | Set-Content` 重写（会按 GBK 解码把整文件变乱码）。
- 提交信息用中文，格式：`阶段N: 做了什么`。
- 不提交 `node_modules/`、`dist/`、`.temp/`、任何用户隐私数据。
- 发布前必须确认 `dist/` 里没有 `original/`、`concept/`、`reference/`、`.temp/` 相关产物（`strip-private.mjs` 会自动清，但要复检）。
- 发布后必须强刷验证 `version` 与 `assets/index-*.js` 文件名都已更新（Pages CDN 缓存 600s，容易误判）。
