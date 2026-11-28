import Phaser from 'phaser';
import { C, FONT_FAMILY, GAME_WIDTH } from '../core/constants.ts';
import { audio, save } from '../core/services.ts';
import { PetView } from '../entities/PetView.ts';
import { LEVELS } from '../levels/index.ts';
import { StarRow, UIButton, formatDuration, roundedPanel, toast } from '../ui/Widgets.ts';

export interface ResultData {
  levelId: string;
  stars: number;
  elapsedMs: number;
  hintsUsed: number;
  mistakes: number;
  placedAll: number;
  totalAll: number;
  isNewBest: boolean;
  hasPhoto: boolean;
}

export class ResultScene extends Phaser.Scene {
  private result!: ResultData;
  private pet?: PetView;

  constructor() {
    super('Result');
  }

  init(data: ResultData): void {
    this.result = data;
  }

  create(): void {
    audio.setMood('home');
    const level = LEVELS.find((l) => l.id === this.result.levelId);
    const g = this.add.graphics();
    g.fillGradientStyle(0xfffaf4, 0xfffaf4, 0xf6e3d6, 0xf6e3d6, 1);
    g.fillRect(0, 0, GAME_WIDTH, 1280);
    g.fillStyle(C.pinkSoft, 0.6);
    g.fillCircle(90, 220, 130);
    g.fillStyle(C.mint, 0.3);
    g.fillCircle(650, 1120, 160);

    const titleText = this.result.stars >= 1 ? '关卡完成！' : '还差一点点';
    this.add
      .text(360, 132, titleText, {
        fontFamily: FONT_FAMILY,
        fontSize: '52px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.add
      .text(360, 196, `第${level?.index ?? ''}关 · ${level?.name ?? ''}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '20px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5);

    const starRow = new StarRow(this, 360, 300, 3, 52, 22);
    starRow.setStars(0);
    let shown = 0;
    this.time.addEvent({
      delay: 320,
      repeat: 2,
      callback: () => {
        shown += 1;
        starRow.setStars(shown);
        audio.sfx('star');
        starRow.pop();
      },
    });

    roundedPanel(this, 80, 400, 560, 300, C.paper, 28);
    const rows: [string, string][] = [
      ['完成度', `${this.result.placedAll}/${this.result.totalAll}`],
      ['用时', formatDuration(this.result.elapsedMs)],
      ['提示使用', `${this.result.hintsUsed}/3`],
      ['误操作', `${this.result.mistakes} 次`],
    ];
    rows.forEach(([label, value], i) => {
      const y = 452 + i * 62;
      this.add
        .text(130, y, label, {
          fontFamily: FONT_FAMILY,
          fontSize: '19px',
          color: `#${C.inkSoft.toString(16)}`,
        })
        .setOrigin(0, 0.5);
      this.add
        .text(590, y, value, {
          fontFamily: FONT_FAMILY,
          fontSize: '22px',
          color: `#${C.ink.toString(16)}`,
          fontStyle: 'bold',
        })
        .setOrigin(1, 0.5);
    });

    const tip =
      this.result.stars >= 3
        ? '三星达成，房间像样板间一样漂亮～'
        : this.result.stars >= 1
          ? '可以继续挑战三星：完成额外装饰与清洁目标。'
          : '核心目标还没完成，再试一次吧。';
    this.add
      .text(360, 730, tip, {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        color: `#${C.inkSoft.toString(16)}`,
        align: 'center',
        wordWrap: { width: 560 },
      })
      .setOrigin(0.5);

    if (this.result.hasPhoto) {
      this.add
        .text(360, 772, '本次布局已存入纪念相册', {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          color: `#${C.mintDeep.toString(16)}`,
        })
        .setOrigin(0.5);
    }

    // 曾小咪庆祝
    this.pet = new PetView(this, 360, 900, { chatter: false });
    this.pet.setScale(1.05);
    this.pet.cheer();

    const next = level ? LEVELS.find((l) => l.index === level.index + 1) : undefined;

    new UIButton(this, {
      x: 210,
      y: 1090,
      width: 260,
      height: 78,
      label: '重玩本关',
      color: C.creamDeep,
      fontSize: 22,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Game', { levelId: this.result.levelId, restart: true });
      },
    });

    new UIButton(this, {
      x: 510,
      y: 1090,
      width: 260,
      height: 78,
      label: next ? '下一关' : '返回首页',
      color: C.pinkDeep,
      textColor: C.white,
      fontSize: 22,
      onClick: () => {
        audio.sfx('tap');
        if (next) this.scene.start('Game', { levelId: next.id, restart: false });
        else this.scene.start('Home');
      },
    });

    new UIButton(this, {
      x: 210,
      y: 1188,
      width: 260,
      height: 68,
      label: '纪念相册',
      color: C.mint,
      fontSize: 19,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Album');
      },
    });

    new UIButton(this, {
      x: 510,
      y: 1188,
      width: 260,
      height: 68,
      label: '返回首页',
      color: C.taroSoft,
      fontSize: 19,
      onClick: () => {
        audio.sfx('tap');
        this.scene.start('Home');
      },
    });

    if (this.result.levelId === '10' && this.result.stars >= 1) {
      this.time.delayedCall(1400, () => {
        toast(this, '前十关全部完成！梦想小窝落成啦～', 600, 3200);
        save.setAlbumCount(save.data.albumCount);
      });
    }
    if (this.result.isNewBest) {
      this.time.delayedCall(700, () => toast(this, '刷新了本关最高星级！', 660, 1800));
    }
  }

  update(now: number): void {
    this.pet?.updatePet(now, false);
  }
}
