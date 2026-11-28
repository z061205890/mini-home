import Phaser from 'phaser';
import { C, FONT_FAMILY, HINT_LIMIT, ROOM } from '../core/constants.ts';
import type { LevelDef } from '../core/types.ts';
import { StarRow, UIButton, roundedPanel } from './Widgets.ts';

export interface HUDHooks {
  onBack: () => void;
  onHint: () => void;
  onSettle: () => void;
}

/**
 * 游戏内抬头显示：关卡名 / 星级预览 / 提示次数 / 结算按钮。
 * 提示按钮与曾小咪摸头互动完全分离。
 */
export class HUD {
  private stars: StarRow;
  private hintBtn: UIButton;
  private settleBtn: UIButton;
  private progressText: Phaser.GameObjects.Text;
  private container: Phaser.GameObjects.Container;
  private hintLabel: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, level: LevelDef, hooks: HUDHooks) {
    this.container = scene.add.container(0, 0).setDepth(5000);

    const panel = roundedPanel(scene, 20, 14, 680, 196, C.paper, 30, 5001);
    this.container.add(panel);

    const back = new UIButton(scene, {
      x: 68,
      y: 62,
      width: 68,
      height: 62,
      label: '≡',
      fontSize: 26,
      color: C.creamDeep,
      depth: 5002,
      onClick: () => hooks.onBack(),
    });
    this.container.add(back);

    const title = scene.add
      .text(368, 52, `第${level.index}关 · ${level.name}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '28px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5002);
    this.container.add(title);

    const sub = scene.add
      .text(368, 88, level.subtitle, {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(5002);
    this.container.add(sub);

    this.stars = new StarRow(scene, 300, 128, 3, 18, 10);
    this.stars.setDepth(5002);
    this.container.add(this.stars);

    this.hintBtn = new UIButton(scene, {
      x: 596,
      y: 112,
      width: 156,
      height: 78,
      label: '提示',
      color: C.taro,
      fontSize: 22,
      depth: 5002,
      onClick: () => hooks.onHint(),
    });
    this.container.add(this.hintBtn);

    this.hintLabel = scene.add
      .text(596, 146, `剩余 ${HINT_LIMIT}/${HINT_LIMIT}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.ink.toString(16)}`,
      })
      .setOrigin(0.5)
      .setDepth(5003);
    this.container.add(this.hintLabel);

    this.progressText = scene.add
      .text(40, 1032, '已归位 0/0', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: `#${C.ink.toString(16)}`,
      })
      .setOrigin(0, 0.5)
      .setDepth(5002);
    this.container.add(this.progressText);

    this.settleBtn = new UIButton(scene, {
      x: 566,
      y: 1168,
      width: 230,
      height: 84,
      label: '完成结算',
      subLabel: '核心完成后可结算',
      color: C.mintDeep,
      textColor: C.white,
      fontSize: 24,
      depth: 5002,
      onClick: () => hooks.onSettle(),
    });
    this.container.add(this.settleBtn);
    this.settleBtn.setDisabled(true);

    // 房间底部提示条
    const tip = scene.add
      .text(ROOM.x + ROOM.w / 2, ROOM.y + ROOM.h + 16, '拖动物品到虚线落点 · 松手自动吸附', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5, 0)
      .setDepth(5002)
      .setAlpha(0.75);
    this.container.add(tip);
  }

  setProgress(text: string): void {
    this.progressText.setText(text);
  }

  setStars(stars: number): void {
    this.stars.setStars(stars);
    if (stars > 0) this.stars.pop();
  }

  setHints(remaining: number): void {
    this.hintLabel.setText(`剩余 ${remaining}/3`);
    this.hintBtn.setDisabled(remaining <= 0);
  }

  setSettleEnabled(enabled: boolean): void {
    this.settleBtn.setDisabled(!enabled);
  }

  destroy(): void {
    this.container.destroy(true);
  }
}
