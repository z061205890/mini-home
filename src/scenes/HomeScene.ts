import Phaser from 'phaser';
import { C, FONT_FAMILY, GAME_HEIGHT, GAME_WIDTH } from '../core/constants.ts';
import { audio, save, syncAudioSettings } from '../core/services.ts';
import { PetView } from '../entities/PetView.ts';
import { LEVELS } from '../levels/index.ts';
import { UIButton, toast } from '../ui/Widgets.ts';

export class HomeScene extends Phaser.Scene {
  private pet?: PetView;

  constructor() {
    super('Home');
  }

  create(data: { notice?: string | null }): void {
    syncAudioSettings();
    audio.setMood('home');
    this.buildBackground();
    this.buildHeader();
    this.buildPet();
    this.buildMenu();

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
    g.fillGradientStyle(0xfffbf5, 0xfffbf5, 0xf9e8dd, 0xf9e8dd, 1);
    g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // 柔和光斑：只用低透明度大圆，避免抢标题
    g.fillStyle(0xffffff, 0.55);
    g.fillCircle(96, 120, 150);
    g.fillStyle(C.pinkSoft, 0.42);
    g.fillCircle(646, 208, 118);
    g.fillStyle(0xffffff, 0.4);
    g.fillCircle(650, 1120, 210);
    g.fillStyle(C.mint, 0.2);
    g.fillCircle(70, 1090, 160);

    // 底部地面：让曾小咪看起来坐在上面
    g.fillStyle(0xf3ddc9, 0.75);
    g.fillEllipse(360, 706, 520, 108);
    g.fillStyle(0xffffff, 0.5);
    g.fillEllipse(360, 700, 430, 78);

    // 标题上方的屋顶小屋檐
    g.fillStyle(C.pinkSoft, 0.85);
    g.fillRoundedRect(268, 54, 184, 8, 4);
    g.fillStyle(C.creamDeep, 0.9);
    g.fillTriangle(292, 54, 428, 54, 360, 22);
  }

  private buildHeader(): void {
    this.add
      .text(360, 148, '迷你小窝', {
        fontFamily: FONT_FAMILY,
        fontSize: '66px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setShadow(0, 4, '#ffffff', 6, true, true);

    this.add
      .text(360, 212, '曾小咪的温馨之家', {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.9);

    const total = save.totalStars();
    const pill = this.add.graphics();
    pill.fillStyle(0xffffff, 0.9);
    pill.fillRoundedRect(548, 34, 132, 48, 24);
    pill.lineStyle(2, C.pinkDeep, 0.25);
    pill.strokeRoundedRect(548, 34, 132, 48, 24);
    this.add
      .text(614, 58, `★ ${total}/30`, {
        fontFamily: FONT_FAMILY,
        fontSize: '19px',
        color: `#${C.ink.toString(16)}`,
      })
      .setOrigin(0.5);
  }

  private buildPet(): void {
    this.pet = new PetView(this, 378, 505, {
      chatter: save.data.settings.chatter,
      onSpeak: () => undefined,
      hideLabel: true,
    });
    this.pet.setScale(2.4);
    this.pet.setDepth(50);

    this.add
      .text(360, 736, '摸摸曾小咪', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.55);
  }

  private buildMenu(): void {
    const active = save.data.active;
    const nextLevel = this.nextPlayableLevel();
    const cleared = LEVELS.filter((l) => save.starsOf(l.id) > 0).length;
    const total = save.totalStars();

    new UIButton(this, {
      x: 360,
      y: 800,
      width: 470,
      height: 96,
      label: active ? '继续整理' : '开始整理',
      subLabel: active
        ? `第${active.levelId.replace(/^0/, '')}关 · ${LEVELS.find((l) => l.id === active.levelId)?.name ?? ''}`
        : `第${nextLevel.index}关 · ${nextLevel.name}`,
      color: C.pinkDeep,
      textColor: C.white,
      fontSize: 30,
      onClick: () => {
        audio.sfx('tap');
        if (active) this.startLevel(active.levelId, false);
        else this.startLevel(nextLevel.id, false);
      },
    });

    new UIButton(this, {
      x: 360,
      y: 912,
      width: 300,
      height: 72,
      label: '关卡选择',
      color: C.taro,
      textColor: C.white,
      fontSize: 23,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('LevelSelect');
      },
    });

    const small = [
      { x: 122, label: '回忆相册', color: C.mint, go: 'Album' },
      { x: 360, label: '玩法攻略', color: C.creamDeep, go: 'Guide' },
      { x: 598, label: '设置', color: C.creamDeep, go: 'Settings' },
    ] as const;
    for (const item of small) {
      new UIButton(this, {
        x: item.x,
        y: 1014,
        width: 196,
        height: 64,
        label: item.label,
        color: item.color,
        textColor: C.ink,
        fontSize: 19,
        onClick: () => {
          audio.sfx('tap');
          if (item.go === 'Settings') this.scene.start('Settings', { from: 'Home' });
          else this.scene.start(item.go);
        },
      });
    }

    this.add
      .text(360, 1102, `已完成 ${cleared}/10 间房　·　累计 ${total}/30 星`, {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.85);

    this.add
      .text(360, 1232, 'MENG Studio · V2.0', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.55);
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
