import Phaser from 'phaser';
import { C, FONT_FAMILY } from '../core/constants.ts';
import type { ChoreDef } from '../core/types.ts';

/**
 * 清洁目标（垃圾 / 污渍 / 开关 / 浇水）。
 * 目前关卡使用垃圾与污渍；开关与浇水接口预留，便于后续关卡扩展。
 */
export class ChoreView extends Phaser.GameObjects.Container {
  readonly def: ChoreDef;
  done = false;
  private onDone: (chore: ChoreDef) => void;
  private art: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private erase = 0;
  private required = 160;
  private lastPoint: { x: number; y: number } | null = null;

  constructor(scene: Phaser.Scene, def: ChoreDef, onDone: (chore: ChoreDef) => void) {
    super(scene, def.x, def.y);
    this.def = def;
    this.onDone = onDone;

    this.art = scene.add.graphics();
    this.add(this.art);
    this.label = scene.add
      .text(0, def.r + 12, `${def.name}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: `#${C.ink.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.6);
    this.add(this.label);

    this.draw();
    this.setSize(def.r * 2 + 20, def.r * 2 + 20);
    // 容器没有贴图，命中区要用局部坐标；Phaser 会再加上 displayOrigin(半宽半高)，
    // 所以这里用 (0,0,w,h) 的矩形，换算回来正好以中心对齐。
    this.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, def.r * 2 + 20, def.r * 2 + 20),
      Phaser.Geom.Rectangle.Contains,
    );
    this.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.done) return;
      if (def.kind === 'trash' || def.kind === 'switch' || def.kind === 'water') this.complete();
    });
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onMove, this);
      scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
    });
    scene.add.existing(this);
    this.setDepth(80);
  }

  private draw(): void {
    const { kind, r, color } = this.def;
    const g = this.art;
    g.clear();
    if (kind === 'trash') {
      g.fillStyle(0xf0e2c8, 1);
      g.fillCircle(0, 0, r * 0.8);
      g.lineStyle(2, 0xc8b090, 0.9);
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        g.lineBetween(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
      }
      g.lineStyle(2, C.ink, 0.35);
      g.strokeCircle(0, 0, r * 0.85);
    } else if (kind === 'stain') {
      g.fillStyle(color, 0.32);
      g.fillEllipse(0, 0, r * 1.7, r * 1.25);
      g.fillEllipse(-r * 0.5, r * 0.25, r * 0.8, r * 0.7);
      g.fillEllipse(r * 0.62, -r * 0.22, r * 0.7, r * 0.6);
      g.lineStyle(2, C.ink, 0.22);
      g.strokeEllipse(0, 0, r * 1.7, r * 1.25);
    } else if (kind === 'switch') {
      g.fillStyle(0xf7f2ea, 1);
      g.fillRoundedRect(-r, -r, r * 2, r * 2, 10);
      g.fillStyle(C.star, 1);
      g.fillCircle(0, 0, r * 0.45);
    } else {
      g.fillStyle(C.sky, 0.8);
      g.fillCircle(0, 0, r * 0.7);
      g.lineStyle(2, C.white, 0.8);
      g.strokeCircle(0, 0, r * 0.7);
    }
    this.label.setText(this.def.name);
  }

  private onDown(pointer: Phaser.Input.Pointer): void {
    this.lastPoint = { x: pointer.x, y: pointer.y };
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (this.done || this.def.kind !== 'stain') return;
    if (!pointer.isDown) return;
    const d = Phaser.Math.Distance.Between(pointer.x, pointer.y, this.x, this.y);
    if (d > this.def.r + 14) return;
    if (!this.lastPoint) {
      this.lastPoint = { x: pointer.x, y: pointer.y };
      return;
    }
    const dist = Phaser.Math.Distance.Between(pointer.x, pointer.y, this.lastPoint.x, this.lastPoint.y);
    this.lastPoint = { x: pointer.x, y: pointer.y };
    if (dist <= 0) return;
    this.erase = Math.min(this.required, this.erase + dist * 0.6);
    const ratio = 1 - this.erase / this.required;
    this.art.setAlpha(Math.max(0.08, ratio));
    if (this.erase >= this.required) this.complete();
  }

  private complete(): void {
    if (this.done) return;
    this.done = true;
    this.disableInteractive();
    this.scene.tweens.add({
      targets: this,
      alpha: 0,
      scale: 0.6,
      duration: 220,
      onComplete: () => this.setVisible(false),
    });
    this.onDone(this.def);
  }

  setDoneImmediately(): void {
    this.done = true;
    this.disableInteractive();
    this.setVisible(false);
    this.art.setAlpha(0);
  }

  highlight(): void {
    const ring = this.scene.add.graphics().setDepth(2400);
    ring.lineStyle(4, C.ok, 0.9);
    ring.strokeCircle(this.x, this.y, this.def.r + 16);
    this.scene.tweens.add({
      targets: ring,
      alpha: { from: 1, to: 0.15 },
      duration: 520,
      yoyo: true,
      repeat: 3,
      onComplete: () => ring.destroy(),
    });
  }
}
