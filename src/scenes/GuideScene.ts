import Phaser from 'phaser';
import { C, FONT_FAMILY, GAME_WIDTH } from '../core/constants.ts';
import { audio } from '../core/services.ts';
import { UIButton, roundedPanel } from '../ui/Widgets.ts';

export class GuideScene extends Phaser.Scene {
  constructor() {
    super('Guide');
  }

  create(): void {
    audio.setMood('home');
    const g = this.add.graphics();
    g.fillGradientStyle(0xfffaf4, 0xfffaf4, 0xf3e6da, 0xf3e6da, 1);
    g.fillRect(0, 0, GAME_WIDTH, 1280);

    roundedPanel(this, 20, 16, 680, 104, C.paper, 26);
    new UIButton(this, {
      x: 70,
      y: 68,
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
      .text(380, 68, '玩法攻略', {
        fontFamily: FONT_FAMILY,
        fontSize: '30px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const blocks: { title: string; body: string }[] = [
      {
        title: '基本循环',
        body:
          '点纸箱取出物品 → 拖到房间里虚线落点 → 松手自动吸附。\n' +
          '放错了会弹回原位，不扣星、不扣体力、也不会失败。\n' +
          '已放好的物品可以再拖起来，重新换个位置。',
      },
      {
        title: '三星规则',
        body:
          '★ 一星：完成全部「必要」目标（通常 3~4 件）。\n' +
          '★★ 二星：完成必要 + 主要整理目标。\n' +
          '★★★ 三星：再加上额外装饰与清洁目标。\n' +
          '用时、误操作、使用提示都不影响星级。',
      },
      {
        title: '清洁玩法',
        body:
          '垃圾：点一下就收走。\n' +
          '污渍：按住并来回擦，擦够距离才干净。\n' +
          '开关 / 浇水：支持点击切换（后续关卡使用）。',
      },
      {
        title: '曾小咪提示',
        body:
          '每关每次挑战最多 3 次免费提示：\n' +
          '第 1 次 文字线索；第 2 次 高亮合法落点；第 3 次 拖拽轨迹演示。\n' +
          '次数用掉即保存，退出或刷新都不会恢复；只有「重开整关」才重置。\n' +
          '没有可提示的目标时不会扣次数。',
      },
      {
        title: '摸猫与提示分开',
        body:
          '点曾小咪是互动（开心、爱心、闲聊），不会消耗提示次数。\n' +
          '按住并滑动是抚摸撒娇；长时间不操作它会睡着，任何操作后醒来。\n' +
          '不强制喂食、没有签到、没有养成惩罚。',
      },
      {
        title: '存档与相册',
        body:
          '进度保存在本机浏览器，刷新页面会回到上次的位置。\n' +
          '完成结算后，房间实际布局会自动截图存入纪念相册。\n' +
          '相册只保存你真实完成的布局，不使用概念图。',
      },
    ];

    let y = 150;
    for (const block of blocks) {
      const lines = block.body.split('\n').length;
      const h = 54 + lines * 27;
      roundedPanel(this, 40, y, 640, h, C.paper, 22);
      this.add
        .text(66, y + 26, block.title, {
          fontFamily: FONT_FAMILY,
          fontSize: '20px',
          color: `#${C.ink.toString(16)}`,
          fontStyle: 'bold',
        })
        .setOrigin(0, 0.5);
      this.add
        .text(66, y + 54, block.body, {
          fontFamily: FONT_FAMILY,
          fontSize: '15px',
          color: `#${C.inkSoft.toString(16)}`,
          lineSpacing: 8,
          wordWrap: { width: 590 },
        })
        .setOrigin(0, 0);
      y += h + 20;
    }

    this.add
      .text(360, y + 10, 'MENG Studio · 《迷你小窝》V1.0', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.7);
  }
}
