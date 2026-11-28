# 项目级规则：《迷你小窝》MENG Studio

本文件只约束本项目。全局规则（`~/.config/opencode/AGENTS.md`）仍然有效。

## 1. 项目定位

- 单机休闲收纳游戏，Phaser 3 + TypeScript + Vite，逻辑画布 720×1280，竖屏。
- 目标形态：可在手机浏览器试玩的本地版本；后续可选 GitHub Pages 部署（**未获用户授权前不得发布**）。
- 当前阶段：逻辑验收版本。**正式美术全部由 ChatGPT 提供，本仓库不得自行生成、绘制或"美化"正式素材。**

## 2. 硬性约束

1. 不修改、不覆盖用户原始文件：`桌面/MiniHome_OpenCode.txt`、`桌面/迷你小窝.rar`、`public/assets/original/concept/*.png`。
2. 缺素材时使用占位图形，并保留 `PLACEHOLDER_FLAG = '调试占位'` 与画面上的显式标注；不得用低质量代码图形冒充正式美术。
3. 曾小咪形象固定：银白蓬松长毛、蓝灰眼睛、额头灰纹、黑色项圈 + 圆形吊牌。
4. 端口固定 **5188**（strictPort），预览 5189；不要占用其它项目端口。
5. 不结束共享进程、不改全局 OpenCode 配置、不影响紫鸢项目。
6. 每关 `challengeId` 独立；提示 3 次上限不得被刷新、退出、切关绕过；只有「重新开始整关」才重置。
7. 错误操作不扣星、不消耗体力、不导致失败——这是验收硬指标。

## 3. 常用命令

```powershell
npm.cmd run dev            # 5188
npm.cmd run build          # tsc --noEmit && vite build
npm.cmd run test           # 104 项逻辑单测（node --experimental-strip-types）
npm.cmd run validate:levels
```

必须用 `npm.cmd` / `npx.cmd`，`npm.ps1` 会被执行策略拦截。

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
  systems/ArtManifest.ts   正式美术清单 → 贴图替换
  entities/DragManager.ts  统一拖拽（含 pointercancel/touchcancel）
  entities/ItemView.ts     物品容器（贴图/标签/层级/命中区）
  entities/RoomView.ts     房间绘制 + 正式背景覆盖
  entities/PetView.ts      曾小咪（气泡冷却、拖拽时抑制气泡）
  scenes/GameScene.ts      关卡主循环（最复杂，改动前先通读）
```

正式美术接入：`public/assets/art.manifest.json` + `ART_KEYS`，见 `docs/ART_REQUEST.md`。

## 5. 本项目已验证的两个 Phaser 坑

1. **Phaser 3.90 不响应合成的 PointerEvent**。自动化测试必须派发 `MouseEvent`（mousedown/mousemove/mouseup），坐标用 `canvas.getBoundingClientRect()` 把 720×1280 逻辑坐标换算成 CSS 像素（换算系数是 `rect.width / 720`，别写反）。
2. **Container 的 hitArea 起点是 (0,0)，不是中心**。Phaser 会自动加 `displayOrigin`，所以 `setInteractive(new Rectangle(-w/2,-h/2,w,h))` 只有左上角可点。一律写 `Rectangle(0, 0, w, h)`。

## 6. 截图/回归方法

- 应用内浏览器对 WebGL 画布直接截图会是空白；用页面内 `game.renderer.snapshot(cb, 'image/png')` 拿真实画面。
- 本地回传服务：`C:\Users\79122\AppData\Local\Temp\opencode\shot-server.mjs`（5399 端口，`POST /shot?name=xxx`）。
- 通关回归脚本思路：取箱 → 找 `canPlace()` 为真的 anchor → 拖拽 → 清洁 → 点 (566,1168) 结算 → 确认框 (470,744) → 等 Result 场景。

## 7. 改动纪律

- 改 `GameScene.ts` 后必须跑 `npm.cmd run build` + 单测 + 至少第 1 关手动通关。
- 改关卡数据后必须跑 `npm.cmd run validate:levels`（0 error 才提交）。
- 新增关卡物品时，锚点必须带尺寸落在房间内、避开曾小咪活动区，否则校验器会报 `anchor-clipped` / `item-overlaps-pet`。
- 提交信息用中文，格式：`阶段N: 做了什么`。
- 不提交 `node_modules/`、`dist/`、`.temp/`、任何用户隐私数据。
