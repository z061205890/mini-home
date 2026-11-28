import Phaser from 'phaser';
import { C, FONT_FAMILY, GAME_WIDTH } from '../core/constants.ts';
import { audio, save } from '../core/services.ts';
import { LEVELS } from '../levels/index.ts';
import { StarRow, UIButton, roundedPanel, toast } from '../ui/Widgets.ts';

export class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super('LevelSelect');
  }

  create(): void {
    audio.setMood('home');
    this.buildBackground();
    this.buildHeader();
    this.buildCards();
  }

  private buildBackground(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0xfffaf4, 0xfffaf4, 0xf3e4d8, 0xf3e4d8, 1);
    g.fillRect(0, 0, GAME_WIDTH, 1280);
    g.fillStyle(C.mint, 0.16);
    g.fillCircle(60, 1160, 160);
    g.fillStyle(C.taro, 0.16);
    g.fillCircle(660, 120, 120);
  }

  private buildHeader(): void {
    roundedPanel(this, 20, 16, 680, 120, C.paper, 28);
    new UIButton(this, {
      x: 70,
      y: 76,
      width: 70,
      height: 66,
      label: '←',
      fontSize: 28,
      color: C.creamDeep,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Home');
      },
    });
    this.add
      .text(376, 60, '关卡选择', {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.add
      .text(376, 100, `共 10 关 · 已获得 ★ ${save.totalStars()}/30`, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5);
    this.add
      .text(660, 100, '未开放部署', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(1, 0.5)
      .setAlpha(0.45);
  }

  private buildCards(): void {
    const w = 320;
    const h = 180;
    const gapX = 24;
    const gapY = 20;
    const startX = (GAME_WIDTH - (w * 2 + gapX)) / 2 + w / 2;
    const startY = 212;

    LEVELS.forEach((level, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = startX + col * (w + gapX);
      const cy = startY + row * (h + gapY) + h / 2;
      this.buildCard(level, cx, cy, w, h);
    });
  }

  private buildCard(
    level: (typeof LEVELS)[number],
    cx: number,
    cy: number,
    w: number,
    h: number,
  ): void {
    const locked = !save.isUnlocked(level.index);
    const stars = save.starsOf(level.id);

    const card = this.add.container(cx, cy);
    const g = this.add.graphics();
    g.fillStyle(C.shadow, 0.1);
    g.fillRoundedRect(-w / 2 + 2, -h / 2 + 6, w, h, 22);

    // 房间缩略（用主题色块示意，不冒充正式美术）
    g.fillStyle(level.theme.wall, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    g.fillStyle(level.theme.floor, 1);
    g.fillRoundedRect(-w / 2, -h / 2 + h * 0.58, w, h * 0.42, { tl: 0, tr: 0, bl: 22, br: 22 });
    g.fillStyle(C.white, 0.25);
    g.fillCircle(-w / 2 + 60, -h / 2 + 42, 34);
    g.fillStyle(level.previewColor, 0.45);
    g.fillCircle(w / 2 - 52, -h / 2 + 58, 26);
    g.lineStyle(3, C.white, 0.8);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    card.add(g);

    const indexBadge = this.add
      .text(-w / 2 + 18, -h / 2 + 18, `第 ${level.index} 关`, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.ink.toString(16)}`,
        backgroundColor: '#FFFDF9',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0, 0);
    card.add(indexBadge);

    const name = this.add
      .text(-w / 2 + 20, h / 2 - 54, level.name, {
        fontFamily: FONT_FAMILY,
        fontSize: '24px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0, 0);
    card.add(name);

    const sub = this.add
      .text(-w / 2 + 20, h / 2 - 22, `物品 ${level.items.length + level.chores.length} 件`, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0, 0);
    card.add(sub);

    const starRow = new StarRow(this, w / 2 - 58, h / 2 - 34, 3, 15, 6);
    starRow.setStars(stars);
    card.add(starRow);

    if (locked) {
      const mask = this.add.graphics();
      mask.fillStyle(C.ink, 0.38);
      mask.fillRoundedRect(-w / 2, -h / 2, w, h, 22);
      card.add(mask);
      const lock = this.add
        .text(0, -26, '🔒', { fontFamily: FONT_FAMILY, fontSize: '36px' })
        .setOrigin(0.5);
      card.add(lock);
      const hint = this.add
        .text(0, 14, '完成上一关解锁', {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          color: '#FFFFFF',
        })
        .setOrigin(0.5);
      card.add(hint);
    }

    card.setSize(w, h);
    card.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    card.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.tweens.add({ targets: card, scale: 0.97, duration: 70 });
    });
    card.on(Phaser.Input.Events.POINTER_UP, () => {
      this.tweens.add({ targets: card, scale: 1, duration: 90 });
      if (locked) {
        audio.sfx('reject');
        toast(this, '这一关还没解锁，先把前一关完成吧～');
        return;
      }
      audio.sfx('tap');
      this.scene.start('Game', { levelId: level.id, restart: false });
    });
  }
}
