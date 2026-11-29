import Phaser from 'phaser';
import { C, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../core/constants.ts';
import { audio, save, syncAudioSettings } from '../core/services.ts';
import { PetView } from '../entities/PetView.ts';
import { LEVELS } from '../levels/index.ts';
import { UIButton, toast } from '../ui/Widgets.ts';

/** 首页四角拍立得用的道具图（都是 V3.0 已接入的正式素材） */
const PHOTOS = [
  { key: 'home_photo_lamp', file: 'assets/art/items/level_01/item_lamp.png' },
  { key: 'home_photo_plant', file: 'assets/art/items/level_01/item_plant.png' },
  { key: 'home_photo_headset', file: 'assets/art/items/level_02/item_headset.png' },
  { key: 'home_photo_storage', file: 'assets/art/items/level_10/item_storage.png' },
];

export class HomeScene extends Phaser.Scene {
  private pet?: PetView;

  constructor() {
    super('Home');
  }

  preload(): void {
    for (const p of PHOTOS) {
      if (!this.textures.exists(p.key)) this.load.image(p.key, p.file);
    }
  }

  create(data: { notice?: string | null }): void {
    syncAudioSettings();
    audio.setMood('home');
    this.buildBackground();
    this.buildSign();
    this.buildCushion();
    this.buildPet();
    this.buildPhotos();
    this.buildMenu();
    this.buildFooter();

    if (data?.notice) {
      this.time.delayedCall(400, () => toast(this, data.notice as string, 700, 2600));
    }
    if (save.notice) {
      this.time.delayedCall(1200, () => toast(this, save.notice as string, 780, 2400));
      save.notice = null;
    }

    this.input.once('pointerdown', () => {
      audio.unlock();
      audio.sfx('tap');
    });
  }

  private buildBackground(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0xfff7ec, 0xfffbf5, 0xf6e3d5, 0xf9ecdf, 1);
    g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // 暖阳：右上方斜射下来的光带
    g.fillStyle(0xffe9b8, 0.28);
    g.fillTriangle(430, 0, 720, 0, 720, 470);
    g.fillStyle(0xfff2d4, 0.22);
    g.fillTriangle(520, 0, 720, 0, 720, 300);

    // 左侧书架
    g.fillStyle(0xdcb692, 0.85);
    g.fillRoundedRect(26, 248, 132, 434, 12);
    g.fillStyle(0xf8eada, 1);
    g.fillRoundedRect(34, 258, 116, 414, 8);
    g.fillStyle(0xd8b48e, 0.9);
    for (let i = 0; i < 5; i += 1) g.fillRoundedRect(34, 356 + i * 78, 116, 10, 4);
    const spines = [0xf3b6c8, 0xa8d8c0, 0xbcd4ef, 0xf0d49b, 0xd9c3ec, 0xf5c9a8];
    for (let i = 0; i < 4; i += 1) {
      let bx = 42;
      for (let j = 0; j < 5; j += 1) {
        const bw = 12 + ((i + j) % 3) * 4;
        const hh = 44 + ((i * 5 + j) % 3) * 8;
        g.fillStyle(spines[(i * 5 + j) % spines.length], 1);
        g.fillRoundedRect(bx, 348 + i * 78 + (48 - hh), bw, hh, 3);
        g.fillStyle(0xffffff, 0.4);
        g.fillRect(bx + 2, 352 + i * 78 + (48 - hh), 2.5, hh - 10);
        bx += bw + 4;
      }
    }

    // 右侧窗：天空渐变 + 窗格 + 窗台
    g.fillStyle(0xf3ddc8, 1);
    g.fillRoundedRect(548, 236, 152, 214, 16);
    g.fillStyle(0xcfeaf7, 1);
    g.fillRoundedRect(562, 250, 124, 186, 12);
    g.fillStyle(0xf4fbff, 0.85);
    g.fillRoundedRect(562, 340, 124, 96, { tl: 0, tr: 0, bl: 12, br: 12 });
    g.fillStyle(0xd6f0e4, 0.95);
    g.fillEllipse(600, 418, 130, 62);
    g.fillStyle(0xb9e2c8, 0.9);
    g.fillEllipse(654, 408, 96, 48);
    g.fillStyle(0xf7c3d6, 1);
    g.fillRoundedRect(534, 228, 40, 234, 12);
    g.fillRoundedRect(674, 228, 40, 234, 12);
    g.fillStyle(0xfddbe7, 0.8);
    for (let i = 0; i < 3; i += 1) {
      g.fillRoundedRect(540 + i * 11, 242, 5, 204, 2);
      g.fillRoundedRect(680 + i * 11, 242, 5, 204, 2);
    }
    g.lineStyle(4, 0xffffff, 0.92);
    g.lineBetween(624, 250, 624, 436);
    g.lineBetween(562, 336, 686, 336);
    g.lineStyle(3, 0xffffff, 0.85);
    g.strokeRoundedRect(562, 250, 124, 186, 12);
    g.fillStyle(0xe0b894, 1);
    g.fillRoundedRect(544, 440, 160, 14, 6);

    // 地板：只留淡淡的木板缝，避免看起来像瓷砖
    g.fillStyle(0xf0d2b4, 1);
    g.fillRect(0, 792, GAME_WIDTH, GAME_HEIGHT - 792);
    g.fillStyle(0xe5bd99, 0.22);
    for (let i = 0; i < 9; i += 1) g.fillRect(0, 812 + i * 54, GAME_WIDTH, 2);
    g.fillStyle(0xdcae88, 0.14);
    for (let i = 0; i < 16; i += 1) {
      const y = 796 + ((i * 41) % 470);
      const x = (i * 103) % 560;
      g.fillRect(x, y, 130 + (i % 4) * 46, 1.5);
    }

    // 光尘
    g.fillStyle(0xffffff, 0.5);
    for (const [x, y, r] of [
      [180, 320, 4], [300, 250, 3], [470, 300, 5], [530, 430, 3],
      [120, 520, 3], [640, 620, 4], [250, 700, 3],
    ]) {
      g.fillCircle(x, y, r);
    }
  }

  private buildSign(): void {
    const g = this.add.graphics();
    // 屋顶
    g.fillStyle(0xd08a4f, 1);
    g.fillTriangle(246, 100, 474, 100, 360, 34);
    g.fillStyle(0xe8a868, 1);
    g.fillTriangle(258, 100, 462, 100, 360, 48);
    // 烟囱
    g.fillStyle(0xd08a4f, 1);
    g.fillRoundedRect(424, 56, 26, 46, 6);

    // 牌体
    g.fillStyle(0xfdf5e8, 1);
    g.fillRoundedRect(258, 96, 204, 112, 20);
    g.lineStyle(6, 0xd08a4f, 1);
    g.strokeRoundedRect(258, 96, 204, 112, 20);

    this.add
      .text(360, 152, '迷你小窝', {
        fontFamily: FONT_FAMILY,
        fontSize: '46px',
        color: '#b4703a',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setStroke('#fff6e2', 6)
      .setShadow(0, 3, '#d9a06a', 2, false, true);

    // 粉色丝带
    g.fillStyle(0xf4a8c4, 1);
    g.fillRoundedRect(276, 202, 168, 34, 10);
    g.fillStyle(0xe88fae, 1);
    g.fillTriangle(276, 202, 262, 210, 276, 236);
    g.fillTriangle(444, 202, 458, 210, 444, 236);

    this.add
      .text(360, 219, '轻松整理，治愈每一天', {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: '#ffffff',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    // 两侧挂绿藤与小星
    g.lineStyle(3, 0x8fc98f, 0.9);
    g.lineBetween(258, 120, 226, 176);
    g.lineBetween(462, 120, 494, 176);
    g.fillStyle(0x9bd39b, 1);
    for (const [x, y] of [[246, 140], [234, 166], [474, 140], [486, 166]]) g.fillCircle(x, y, 7);
    g.fillStyle(0xf7c3d6, 1);
    for (const [x, y] of [[230, 190], [490, 190]]) g.fillCircle(x, y, 5);
  }

  private buildCushion(): void {
    const g = this.add.graphics();
    g.fillStyle(0xe59ab8, 0.35);
    g.fillEllipse(360, 700, 348, 92);
    g.fillStyle(0xf9c6d9, 1);
    g.fillEllipse(360, 690, 336, 88);
    g.fillStyle(0xfddbe7, 1);
    g.fillEllipse(360, 682, 296, 70);
    g.lineStyle(2, 0xefb0c8, 0.9);
    g.strokeEllipse(360, 682, 258, 56);
    g.strokeEllipse(360, 682, 190, 40);
    g.fillStyle(0xf2a7c4, 1);
    g.fillCircle(330, 700, 7);
    g.fillCircle(360, 706, 7);
    g.fillCircle(390, 700, 7);
  }

  private buildPet(): void {
    this.pet = new PetView(this, 366, 516, {
      chatter: save.data.settings.chatter,
      onSpeak: () => undefined,
      hideLabel: true,
    });
    this.pet.setScale(2.2);
    this.pet.setDepth(50);

    this.add
      .text(360, 776, '摸摸曾小咪', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.5);
  }

  private buildPhotos(): void {
    const layout: [number, number, string, number, number][] = [
      [126, 372, 'home_photo_lamp', -9, 96],
      [96, 528, 'home_photo_headset', 7, 88],
      [596, 400, 'home_photo_plant', 8, 100],
      [612, 552, 'home_photo_storage', -6, 92],
    ];
    for (const [x, y, key, angle, size] of layout) {
      const card = this.add.container(x, y).setAngle(angle).setDepth(30);
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.06);
      g.fillRoundedRect(-size / 2 - 5, -size / 2 - 3, size + 12, size + 30, 10);
      g.fillStyle(0xfffdf8, 1);
      g.fillRoundedRect(-size / 2 - 6, -size / 2 - 6, size + 12, size + 30, 10);
      g.lineStyle(1.5, 0xead6c2, 1);
      g.strokeRoundedRect(-size / 2 - 6, -size / 2 - 6, size + 12, size + 30, 10);
      card.add(g);

      if (this.textures.exists(key)) {
        const img = this.add.image(0, -3, key);
        const s = Math.min(size / img.width, size / img.height);
        img.setScale(s);
        card.add(img);
      } else {
        card.add(this.add.rectangle(0, -3, size, size, 0xf3e3d2));
      }

      // 小星贴纸
      const star = this.add
        .text(size / 2 - 2, -size / 2 - 4, '★', {
          fontFamily: FONT_FAMILY,
          fontSize: '16px',
          color: '#f7c948',
        })
        .setOrigin(0.5);
      card.add(star);

      this.tweens.add({
        targets: card,
        y: y - 6,
        duration: 2200 + Math.round(x % 700),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private buildMenu(): void {
    const active = save.data.active;
    const nextLevel = this.nextPlayableLevel();

    new UIButton(this, {
      x: 360,
      y: 846,
      width: 440,
      height: 94,
      label: active ? '继续整理' : '开始整理',
      subLabel: active ? `第${active.levelId}关进行中` : `第${nextLevel.index}关 · ${nextLevel.name}`,
      color: 0xf5c46a,
      textColor: 0x7a4a1e,
      fontSize: 30,
      onClick: () => {
        audio.sfx('tap');
        if (active) this.startLevel(active.levelId, false);
        else this.startLevel(nextLevel.id, false);
      },
    });

    new UIButton(this, {
      x: 250,
      y: 962,
      width: 216,
      height: 72,
      label: '关卡选择',
      color: 0xd6c6ec,
      textColor: 0x5c4a72,
      fontSize: 24,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('LevelSelect');
      },
    });

    new UIButton(this, {
      x: 470,
      y: 962,
      width: 216,
      height: 72,
      label: '玩法攻略',
      color: 0xf9c6d9,
      textColor: 0x8a4a62,
      fontSize: 24,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Guide');
      },
    });
  }

  private buildFooter(): void {
    new UIButton(this, {
      x: 236,
      y: 1068,
      width: 190,
      height: 62,
      label: '回忆相册',
      color: 0xbfe3d0,
      textColor: 0x3d6b55,
      fontSize: 20,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Album');
      },
    });

    new UIButton(this, {
      x: 484,
      y: 1068,
      width: 190,
      height: 62,
      label: '设置',
      color: 0xf0dfc9,
      textColor: 0x7a5f42,
      fontSize: 20,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Settings', { from: 'Home' });
      },
    });

    const done = LEVELS.filter((l) => save.starsOf(l.id) > 0).length;
    this.add
      .text(360, 1138, `已完成 ${done}/10 间房 · 累计 ${save.totalStars()}/30 星`, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.75);

    this.add
      .text(360, 1236, 'MENG Studio · V3.1', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.6);
  }

  private nextPlayableLevel() {
    const active = save.data.active;
    if (active) {
      const found = LEVELS.find((l) => l.id === active.levelId);
      if (found) return found;
    }
    const firstUncleared = LEVELS.find((l) => save.starsOf(l.id) === 0 && save.isUnlocked(l.index));
    return firstUncleared ?? LEVELS[LEVELS.length - 1];
  }

  private startLevel(levelId: string, restart: boolean): void {
    const level = LEVELS.find((l) => l.id === levelId);
    if (!level) return;
    if (!save.isUnlocked(level.index)) {
      toast(this, '先把上一关整理好，才能解锁这一关哦～');
      return;
    }
    this.scene.start('Game', { levelId, restart });
  }

  update(now: number): void {
    this.pet?.updatePet(now, false);
  }
}
