import Phaser from 'phaser';
import { C, FONT_FAMILY, PLACEHOLDER_FLAG, ROOM } from '../core/constants.ts';
import type { FixtureDef, LevelDef } from '../core/types.ts';
import { dashedRect } from './PlaceholderFactory.ts';
import { ART_KEYS, artTexture } from '../systems/ArtManifest.ts';

const FIXTURE_TINT: Record<string, number> = {
  bed: 0xf3dfe6,
  desk: 0xe8d3b8,
  shelf: 0xe3d2bb,
  rug: 0xf6e6ea,
  window: 0xd8ecf7,
  table: 0xe8d3b8,
  sofa: 0xefdcd0,
  cabinet: 0xe4d2b9,
  plant: 0xd6e8d6,
  other: 0xe8e0d6,
};

/**
 * 房间视图：墙体 / 地板 / 固定家具 / 光影，全部为「调试占位」，
 * 正式房间背景由 ChatGPT 提供后替换 buildBackground()。
 */
export class RoomView {
  readonly scene: Phaser.Scene;
  readonly level: LevelDef;
  readonly base: Phaser.GameObjects.Container;
  readonly floorTop: number;

  constructor(scene: Phaser.Scene, level: LevelDef) {
    this.scene = scene;
    this.level = level;
    this.base = scene.add.container(0, 0).setDepth(0);
    this.floorTop = ROOM.y + ROOM.h * 0.52;
    this.build();
    this.applyOfficialBackground();
  }

  /** 有正式房间背景图时盖住调试占位；没有就保持占位 */
  private applyOfficialBackground(): void {
    const key = artTexture(this.scene, ART_KEYS.room(this.level.id));
    if (!key) return;
    this.offImg?.destroy();
    const img = this.scene.add.image(ROOM.x + ROOM.w / 2, ROOM.y + ROOM.h / 2, key);
    img.setDisplaySize(ROOM.w, ROOM.h);
    // 背景图是方角，套一个和占位房间一致的圆角遮罩，四角才不会突出来
    const maskG = this.scene.make.graphics({}, false);
    maskG.fillStyle(0xffffff, 1);
    maskG.fillRoundedRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h, 28);
    img.setMask(maskG.createGeometryMask());
    this.offMask?.destroy();
    this.offMask = maskG;
    this.base.add(img);
    this.offImg = img;
  }

  /** 背景图异步到位后重新挂载（懒加载路径调用） */
  refreshOfficialBackground(): void {
    this.applyOfficialBackground();
  }

  private offImg?: Phaser.GameObjects.Image;

  private offMask?: Phaser.GameObjects.Graphics;

  private build(): void {
    const { theme } = this.level;
    const g = this.scene.add.graphics();
    this.base.add(g);

    // 墙体
    g.fillStyle(theme.wall, 1);
    g.fillRoundedRect(ROOM.x, ROOM.y, ROOM.w, this.floorTop - ROOM.y + 20, { tl: 26, tr: 26, bl: 0, br: 0 });
    // 墙纸竖纹
    g.lineStyle(2, C.white, 0.16);
    for (let x = ROOM.x + 40; x < ROOM.x + ROOM.w; x += 64) {
      g.lineBetween(x, ROOM.y + 12, x, this.floorTop + 8);
    }
    // 地板
    g.fillStyle(theme.floor, 1);
    g.fillRect(ROOM.x, this.floorTop, ROOM.w, ROOM.y + ROOM.h - this.floorTop);
    // 地板透视缝
    g.lineStyle(2, C.woodDeep, 0.14);
    for (let i = 0; i <= 6; i += 1) {
      const t = i / 6;
      const y = this.floorTop + (ROOM.y + ROOM.h - this.floorTop) * t;
      g.lineBetween(ROOM.x + 30, y, ROOM.x + ROOM.w - 30, y);
    }
    for (let i = 0; i <= 7; i += 1) {
      const t = i / 7;
      g.lineBetween(
        ROOM.x + ROOM.w * t,
        this.floorTop,
        ROOM.x + ROOM.w * (0.05 + t * 0.9),
        ROOM.y + ROOM.h,
      );
    }
    // 踢脚线
    g.fillStyle(C.white, 0.5);
    g.fillRect(ROOM.x, this.floorTop - 10, ROOM.w, 10);

    // 房间外框
    g.lineStyle(3, C.white, 0.85);
    g.strokeRoundedRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h, 28);

    for (const fixture of this.level.fixtures) this.drawFixture(fixture);

    // 明确的占位水印
    const badge = this.scene.add
      .text(ROOM.x + 16, ROOM.y + ROOM.h - 18, `房间背景${PLACEHOLDER_FLAG} · 等待正式美术`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: `#${C.ink.toString(16)}`,
      })
      .setAlpha(0.32)
      .setOrigin(0, 1);
    this.base.add(badge);
  }

  private drawFixture(fixture: FixtureDef): void {
    const tint = FIXTURE_TINT[fixture.kind] ?? FIXTURE_TINT.other;
    const g = this.scene.add.graphics();
    g.fillStyle(tint, 0.75);
    g.fillRoundedRect(fixture.x, fixture.y, fixture.w, fixture.h, fixture.kind === 'rug' ? 40 : 14);
    g.lineStyle(2, C.white, 0.6);
    g.strokeRoundedRect(fixture.x + 1, fixture.y + 1, fixture.w - 2, fixture.h - 2, fixture.kind === 'rug' ? 40 : 14);
    dashedRect(g, fixture.x + 4, fixture.y + 4, fixture.w - 8, fixture.h - 8, C.ink, 0.22, 1.2, 8, 6);

    if (fixture.kind === 'window') {
      g.fillStyle(0xffffff, 0.35);
      g.fillRoundedRect(fixture.x + 12, fixture.y + 12, fixture.w - 24, fixture.h - 24, 8);
      g.lineStyle(3, C.white, 0.8);
      g.lineBetween(fixture.x + fixture.w / 2, fixture.y + 8, fixture.x + fixture.w / 2, fixture.y + fixture.h - 8);
    }
    if (fixture.kind === 'rug') {
      g.lineStyle(2, C.white, 0.35);
      g.strokeEllipse(fixture.x + fixture.w / 2, fixture.y + fixture.h / 2, fixture.w - 26, fixture.h - 26);
    }

    this.base.add(g);
    const label = this.scene.add
      .text(fixture.x + 8, fixture.y + 8, fixture.name, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: `#${C.ink.toString(16)}`,
      })
      .setAlpha(0.45)
      .setOrigin(0, 0);
    this.base.add(label);
  }

  /** 让房间随进度微调：完成度越高，暖光越足 */
  applyWarmth(ratio: number): void {
    if (!this.warm) {
      this.warm = this.scene.add.graphics().setDepth(1);
      this.base.add(this.warm);
    }
    this.warm.clear();
    this.warm.fillStyle(0xfff2dc, 0.06 + 0.12 * Phaser.Math.Clamp(ratio, 0, 1));
    this.warm.fillRoundedRect(ROOM.x, ROOM.y, ROOM.w, ROOM.h, 28);
  }

  private warm?: Phaser.GameObjects.Graphics;

  destroy(): void {
    this.offMask?.destroy();
    this.base.destroy(true);
  }
}
