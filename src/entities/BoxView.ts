import Phaser from 'phaser';
import { C, FONT_FAMILY } from '../core/constants.ts';
import { ensureBoxTexture } from './PlaceholderFactory.ts';

/** 纸箱：显示剩余件数，点击取出一件，可直接拖出 */
export class BoxView extends Phaser.GameObjects.Container {
  private countLabel: Phaser.GameObjects.Text;
  private hintLabel: Phaser.GameObjects.Text;
  private remaining = 0;
  private onTap?: (pointer: Phaser.Input.Pointer) => void;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    const key = ensureBoxTexture(scene);
    const img = scene.add.image(0, 0, key);
    img.setDisplaySize(176, 132);
    this.add(img);

    this.countLabel = scene.add
      .text(0, 4, '还剩 0 件', {
        fontFamily: FONT_FAMILY,
        fontSize: '17px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.add(this.countLabel);

    this.hintLabel = scene.add
      .text(0, 84, '点击取出 · 可拖出', {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.8);
    this.add(this.hintLabel);

    const tag = scene.add
      .text(0, 66, '纸箱（占位）', {
        fontFamily: FONT_FAMILY,
        fontSize: '10px',
        color: `#${C.ink.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.4);
    this.add(tag);

    this.setSize(190, 150);
    this.setInteractive(new Phaser.Geom.Rectangle(0, 0, 190, 150), Phaser.Geom.Rectangle.Contains);
    this.on(Phaser.Input.Events.POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
      this.onTap?.(pointer);
    });
    scene.add.existing(this);
    this.setDepth(1000);
  }

  setTapHandler(handler: (pointer: Phaser.Input.Pointer) => void): void {
    this.onTap = handler;
  }

  setRemaining(count: number): void {
    this.remaining = count;
    this.countLabel.setText(`还剩 ${count} 件`);
    if (count === 0) {
      this.hintLabel.setText('箱子空啦');
      this.scene.tweens.add({ targets: this, alpha: 0.72, duration: 300 });
    } else {
      this.hintLabel.setText('点击取出 · 可拖出');
      this.setAlpha(1);
    }
  }

  get remainingCount(): number {
    return this.remaining;
  }

  bump(): void {
    this.scene.tweens.add({
      targets: this,
      scaleX: { from: 1, to: 1.06 },
      scaleY: { from: 1, to: 0.96 },
      duration: 110,
      yoyo: true,
    });
  }
}
