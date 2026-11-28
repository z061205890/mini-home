# 迷你小窝 Mini Home · V1.0 逻辑测试版

**在线试玩：https://z061205890.github.io/mini-home/**

MENG Studio 出品的 Q 版收纳装修小游戏。Phaser 3 + TypeScript + Vite，竖屏 720×1280，手机浏览器可直接玩。

> **当前版本状态：V1.0 逻辑测试版。**
> 十关玩法、三星评分、提示系统、存档、纪念相册均已实现并通过实测；
> **正式美术尚未接入**，画面中的房间、家具、物品与曾小咪全部是标注「调试占位」的程序化占位图形。
> 正式美术由 ChatGPT 按 `docs/ART_REQUEST.md` 制作，接入后沿用同一网址更新。

## 玩法

从纸箱取出物品，拖进房间里的正确位置；清理纸团、水渍、灰尘等小任务。
任务分三级：核心（★1）、主要（★2）、全部完成 + 清洁（★3）。
拖错不扣星、不扣体力、不会失败；每关 3 次曾小咪提示，刷新或退出都不会恢复，只有「重新开始整关」才重置。

## 本地开发

```bash
npm ci
npm run dev        # http://localhost:5188
npm run build      # tsc --noEmit && vite build
npm run test       # 104 项逻辑单测
npm run validate   # 10 关关卡配置校验
```

## 部署

静态站点发布在 `gh-pages` 分支（`main` 存源码）。更新：`npm run build` 后把 `dist/` 推到 `gh-pages`，GitHub Pages 自动重建。

## 目录

```
src/core        常量、类型、单例服务
src/levels      10 关关卡数据（DSL）与构建器
src/systems     存档、提示、评分、校验、美术清单
src/entities    物品、房间、纸箱、清洁点、曾小咪、拖拽
src/scenes      启动、首页、选关、关卡、结算、相册、设置、攻略
docs            美术需求清单、截图、演示视频
```

## 说明

仓库不含用户提供的原始美术概念稿（属私人素材，仅本地保留）。占位美术可自由替换，替换方式见 `docs/ART_REQUEST.md`。
