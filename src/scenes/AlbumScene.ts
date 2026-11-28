import Phaser from 'phaser';
import { C, FONT_FAMILY, GAME_WIDTH } from '../core/constants.ts';
import { album, audio, save } from '../core/services.ts';
import type { AlbumEntry } from '../systems/AlbumStore.ts';
import { StarRow, UIButton, roundedPanel, toast } from '../ui/Widgets.ts';

const SHOW_LIMIT = 12;

export class AlbumScene extends Phaser.Scene {
  private entries: AlbumEntry[] = [];
  private viewer?: Phaser.GameObjects.Container;

  constructor() {
    super('Album');
  }

  create(): void {
    audio.setMood('home');
    const g = this.add.graphics();
    g.fillGradientStyle(0xfffaf4, 0xfffaf4, 0xf3e6da, 0xf3e6da, 1);
    g.fillRect(0, 0, GAME_WIDTH, 1280);

    roundedPanel(this, 20, 16, 680, 110, C.paper, 26);
    new UIButton(this, {
      x: 70,
      y: 71,
      width: 70,
      height: 60,
      label: '←',
      fontSize: 26,
      color: C.creamDeep,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Home');
      },
    });
    this.add
      .text(380, 50, '纪念相册', {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.add
      .text(380, 90, '只保存你真实完成的房间布局，不使用效果图', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5);

    this.add
      .text(360, 700, '正在读取相册…', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setName('album-loading');

    void this.loadEntries();
  }

  private async loadEntries(): Promise<void> {
    this.entries = await album.list();
    this.children.getByName('album-loading')?.destroy();
    save.setAlbumCount(this.entries.length);
    this.renderGrid();
  }

  private renderGrid(): void {
    if (this.entries.length === 0) {
      this.add
        .text(360, 640, '还没有照片。\n完成一关并结算后，房间布局会自动存进相册。', {
          fontFamily: FONT_FAMILY,
          fontSize: '19px',
          color: `#${C.inkSoft.toString(16)}`,
          align: 'center',
          lineSpacing: 10,
        })
        .setOrigin(0.5);
      return;
    }

    const shown = this.entries.slice(0, SHOW_LIMIT);
    const cardW = 300;
    const cardH = 250;
    const gapX = 40;
    const gapY = 26;
    const startX = (GAME_WIDTH - (cardW * 2 + gapX)) / 2 + cardW / 2;
    const startY = 190;

    shown.forEach((entry, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      if (row > 3) return;
      const cx = startX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY) + cardH / 2;
      void this.buildCard(entry, cx, cy, cardW, cardH);
    });

    if (this.entries.length > SHOW_LIMIT) {
      this.add
        .text(360, 1250, `仅显示最近 ${SHOW_LIMIT} 张（共 ${this.entries.length} 张）`, {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          color: `#${C.inkSoft.toString(16)}`,
        })
        .setOrigin(0.5)
        .setAlpha(0.7);
    }
  }

  private async buildCard(entry: AlbumEntry, cx: number, cy: number, w: number, h: number): Promise<void> {
    const key = `shot_${entry.id}`;
    const ok = await this.ensureTexture(key, entry.dataUrl);
    if (!this.scene.isActive()) return;

    const card = this.add.container(cx, cy);
    const g = this.add.graphics();
    g.fillStyle(C.shadow, 0.1);
    g.fillRoundedRect(-w / 2 + 2, -h / 2 + 6, w, h, 20);
    g.fillStyle(C.white, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 20);
    card.add(g);

    if (ok) {
      const img = this.add.image(0, -22, key);
      const maxW = w - 20;
      const maxH = h - 74;
      const scale = Math.min(maxW / entry.width, maxH / entry.height);
      img.setDisplaySize(entry.width * scale, entry.height * scale);
      card.add(img);
    } else {
      card.add(
        this.add.text(0, -22, '缩略图加载失败', {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          color: `#${C.inkSoft.toString(16)}`,
        }).setOrigin(0.5),
      );
    }

    const name = this.add
      .text(-w / 2 + 16, h / 2 - 48, `第${entry.levelId}关 ${entry.levelName}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: `#${C.ink.toString(16)}`,
      })
      .setOrigin(0, 0.5);
    card.add(name);

    const stars = new StarRow(this, w / 2 - 52, h / 2 - 48, 3, 12, 5);
    stars.setStars(entry.stars);
    card.add(stars);

    const del = this.add
      .text(w / 2 - 60, h / 2 - 16, '删除', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: `#${C.danger.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.8)
      .setInteractive({ useHandCursor: true });
    del.on(Phaser.Input.Events.POINTER_UP, () => {
      void this.deleteEntry(entry);
    });
    card.add(del);

    card.setSize(w, h);
    card.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    card.on(Phaser.Input.Events.POINTER_UP, () => {
      if (ok) this.openViewer(entry, key);
    });
  }

  private openViewer(entry: AlbumEntry, key: string): void {
    this.viewer?.destroy(true);
    const layer = this.add.container(0, 0).setDepth(9000);
    const blocker = this.add.rectangle(360, 640, 720, 1280, C.shadow, 0.78).setInteractive();
    layer.add(blocker);

    const img = this.add.image(360, 560, key);
    const scale = Math.min(600 / entry.width, 800 / entry.height);
    img.setDisplaySize(entry.width * scale, entry.height * scale);
    layer.add(img);

    layer.add(
      this.add
        .text(360, 1080, `第${entry.levelId}关 ${entry.levelName} · ★${entry.stars}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '20px',
          color: '#FFFFFF',
        })
        .setOrigin(0.5),
    );

    const closeBtn = new UIButton(this, {
      x: 360,
      y: 1180,
      width: 220,
      height: 70,
      label: '关闭',
      color: C.pinkDeep,
      textColor: C.white,
      fontSize: 20,
      depth: 9001,
      onClick: () => {
        layer.destroy(true);
        this.viewer = undefined;
      },
    });
    layer.add(closeBtn);
    this.viewer = layer;
  }

  private async deleteEntry(entry: AlbumEntry): Promise<void> {
    await album.remove(entry.id);
    toast(this, '已删除这张照片', 700, 1200);
    this.entries = this.entries.filter((e) => e.id !== entry.id);
    save.setAlbumCount(this.entries.length);
    this.scene.restart();
  }

  private ensureTexture(key: string, dataUrl: string): Promise<boolean> {
    if (this.textures.exists(key)) return Promise.resolve(true);
    return new Promise((resolve) => {
      const handler = (added: string) => {
        if (added !== key) return;
        this.textures.off('addtexture', handler);
        resolve(true);
      };
      this.textures.on('addtexture', handler);
      this.textures.addBase64(key, dataUrl);
      this.time.delayedCall(3000, () => {
        this.textures.off('addtexture', handler);
        resolve(this.textures.exists(key));
      });
    });
  }
}
