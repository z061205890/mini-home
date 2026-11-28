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
    this.buildMenu();
    this.buildPet();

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
    g.fillGradientStyle(0xfffaf4, 0xfffaf4, 0xf8e8dc, 0xf8e8dc, 1);
    g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    g.fillStyle(C.pinkSoft, 0.5);
    g.fillCircle(80, 160, 120);
    g.fillStyle(C.mint, 0.28);
    g.fillCircle(660, 1080, 170);
    g.fillStyle(C.taro, 0.22);
    g.fillCircle(620, 240, 90);

    // 小屋顶装饰
    g.fillStyle(C.woodLight, 0.9);
    g.fillTriangle(250, 96, 470, 96, 360, 22);
    g.fillStyle(C.pinkDeep, 0.85);
    g.fillRoundedRect(300, 92, 120, 44, 10);
    g.lineStyle(3, C.white, 0.7);
    g.strokeRoundedRect(300, 92, 120, 44, 10);
  }

  private buildHeader(): void {
    this.add
      .text(360, 200, '迷你小窝', {
        fontFamily: FONT_FAMILY,
        fontSize: '70px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setShadow(0, 5, '#FFFFFF', 0, true, true);

    this.add
      .text(360, 268, 'Mini Home · 收纳装修小游戏', {
        fontFamily: FONT_FAMILY,
        fontSize: '19px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5);

    const total = save.totalStars();
    const stars = this.add
      .text(636, 92, `★ ${total}/30`, {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: `#${C.ink.toString(16)}`,
        backgroundColor: '#FFFDF9',
        padding: { x: 14, y: 8 },
      })
      .setOrigin(1, 0.5);
    stars.setAlpha(0.9);
  }

  private buildMenu(): void {
    const active = save.data.active;
    const nextLevel = this.nextPlayableLevel();
    const start = new UIButton(this, {
      x: 500,
      y: 412,
      width: 300,
      height: 82,
      label: active ? '继续整理' : '开始游戏',
      subLabel: active ? `第${active.levelId}关进行中` : `第${nextLevel.index}关 · ${nextLevel.name}`,
      color: C.pinkDeep,
      textColor: C.white,
      fontSize: 26,
      onClick: () => {
        audio.sfx('tap');
        if (active) this.startLevel(active.levelId, false);
        else this.startLevel(nextLevel.id, false);
      },
    });
    void start;

    new UIButton(this, {
      x: 500,
      y: 508,
      width: 300,
      height: 76,
      label: '关卡选择',
      color: C.taro,
      fontSize: 24,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('LevelSelect');
      },
    });

    new UIButton(this, {
      x: 500,
      y: 600,
      width: 300,
      height: 76,
      label: '纪念相册',
      color: C.mint,
      fontSize: 24,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Album');
      },
    });

    new UIButton(this, {
      x: 500,
      y: 692,
      width: 300,
      height: 76,
      label: '设置',
      color: C.creamDeep,
      fontSize: 24,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Settings', { from: 'Home' });
      },
    });

    new UIButton(this, {
      x: 500,
      y: 784,
      width: 300,
      height: 76,
      label: '玩法攻略',
      color: C.creamDeep,
      fontSize: 24,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Guide');
      },
    });

    this.add
      .text(360, 1230, 'MENG Studio · V1.0 · 逻辑验收版本（正式美术由 ChatGPT 提供）', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.7);
  }

  private buildPet(): void {
    this.pet = new PetView(this, 168, 960, {
      chatter: save.data.settings.chatter,
      onSpeak: () => undefined,
    });
    this.pet.setScale(1.15);
    const tag = this.add
      .text(168, 1068, '点我 / 摸摸头', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.7);
    void tag;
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
