import Phaser from 'phaser';
import { C, FONT_FAMILY } from '../core/constants.ts';

export interface ButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  onClick: () => void;
  color?: number;
  textColor?: number;
  fontSize?: number;
  radius?: number;
  depth?: number;
  subLabel?: string;
  disabled?: boolean;
}

/** 圆润按钮：按下缩放反馈，支持禁用 */
export class UIButton extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private text: Phaser.GameObjects.Text;
  private sub?: Phaser.GameObjects.Text;
  private opts: ButtonOptions;
  private isDown = false;
  disabled = false;

  constructor(scene: Phaser.Scene, opts: ButtonOptions) {
    super(scene, opts.x, opts.y);
    this.opts = opts;
    const w = opts.width;
    const h = opts.height;
    const radius = opts.radius ?? Math.min(26, h / 2);

    this.bg = scene.add.graphics();
    const color = opts.color ?? C.pink;
    this.bg.fillStyle(C.shadow, 0.08);
    this.bg.fillRoundedRect(-w / 2 + 2, -h / 2 + 6, w, h, radius);
    this.bg.fillStyle(color, 1);
    this.bg.fillRoundedRect(-w / 2, -h / 2, w, h, radius);
    this.bg.fillStyle(C.white, 0.28);
    this.bg.fillRoundedRect(-w / 2 + 4, -h / 2 + 3, w - 8, h * 0.42, radius * 0.8);
    this.bg.lineStyle(2, C.white, 0.6);
    this.bg.strokeRoundedRect(-w / 2, -h / 2, w, h, radius);
    this.add(this.bg);

    this.text = scene.add
      .text(0, opts.subLabel ? -6 : 0, opts.label, {
        fontFamily: FONT_FAMILY,
        fontSize: `${opts.fontSize ?? 22}px`,
        color: `#${(opts.textColor ?? C.ink).toString(16).padStart(6, '0')}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);
    this.add(this.text);

    if (opts.subLabel) {
      this.sub = scene.add
        .text(0, 18, opts.subLabel, {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: `#${(opts.textColor ?? C.ink).toString(16).padStart(6, '0')}`,
        })
        .setOrigin(0.5)
        .setAlpha(0.75);
      this.add(this.sub);
    }

    this.setSize(w, h);
    this.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
    this.on(Phaser.Input.Events.POINTER_DOWN, () => {
      if (this.disabled) return;
      this.isDown = true;
      scene.tweens.add({ targets: this, scale: 0.95, duration: 70 });
    });
    this.on(Phaser.Input.Events.POINTER_UP, () => {
      if (this.disabled) return;
      const wasDown = this.isDown;
      this.isDown = false;
      scene.tweens.add({ targets: this, scale: 1, duration: 90 });
      if (wasDown) opts.onClick();
    });
    this.on(Phaser.Input.Events.POINTER_OUT, () => {
      if (!this.isDown) return;
      this.isDown = false;
      scene.tweens.add({ targets: this, scale: 1, duration: 90 });
    });

    this.setDepth(opts.depth ?? 4000);
    if (opts.disabled) this.setDisabled(true);
    scene.add.existing(this);
  }

  setDisabled(disabled: boolean): void {
    this.disabled = disabled;
    this.setAlpha(disabled ? 0.45 : 1);
  }

  setLabel(label: string): void {
    this.text.setText(label);
  }

  get label(): string {
    return this.opts.label;
  }
}

export function drawStar(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  r: number,
  color: number,
  alpha = 1,
): void {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const radius = i % 2 === 0 ? r : r * 0.46;
    pts.push(new Phaser.Math.Vector2(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius));
  }
  g.fillStyle(color, alpha);
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) g.lineTo(pts[i].x, pts[i].y);
  g.closePath();
  g.fillPath();
}

export class StarRow extends Phaser.GameObjects.Container {
  private g: Phaser.GameObjects.Graphics;
  private value = 0;
  private total: number;
  private size: number;
  private gap: number;

  constructor(scene: Phaser.Scene, x: number, y: number, total = 3, size = 18, gap = 8) {
    super(scene, x, y);
    this.total = total;
    this.size = size;
    this.gap = gap;
    this.g = scene.add.graphics();
    this.add(this.g);
    this.setStars(0);
    scene.add.existing(this);
  }

  setStars(stars: number): void {
    this.value = stars;
    this.g.clear();
    const step = this.size * 1.7 + this.gap;
    const startX = -((this.total - 1) * step) / 2;
    for (let i = 0; i < this.total; i += 1) {
      drawStar(this.g, startX + i * step, 0, this.size, this.value > i ? C.star : C.starOff, this.value > i ? 1 : 0.85);
    }
  }

  pop(): void {
    this.scene.tweens.add({ targets: this, scale: { from: 1, to: 1.18 }, duration: 180, yoyo: true });
  }
}

export function roundedPanel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  color = C.paper,
  radius = 24,
  depth = 0,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(C.shadow, 0.12);
  g.fillRoundedRect(x + 3, y + 8, w, h, radius);
  g.fillStyle(color, 0.96);
  g.fillRoundedRect(x, y, w, h, radius);
  g.lineStyle(2, C.white, 0.8);
  g.strokeRoundedRect(x, y, w, h, radius);
  return g;
}

export function toast(scene: Phaser.Scene, text: string, y = 700, duration = 1500): void {
  const label = scene.add
    .text(360, y, text, {
      fontFamily: FONT_FAMILY,
      fontSize: '19px',
      color: `#${C.ink.toString(16).padStart(6, '0')}`,
      backgroundColor: '#FFFDF9',
      padding: { x: 20, y: 12 },
      align: 'center',
      wordWrap: { width: 520 },
    })
    .setOrigin(0.5)
    .setDepth(8000)
    .setAlpha(0);
  scene.tweens.add({ targets: label, alpha: 1, y: y - 12, duration: 160 });
  scene.tweens.add({
    targets: label,
    alpha: 0,
    y: y - 30,
    delay: duration,
    duration: 260,
    onComplete: () => label.destroy(),
  });
}

/** 二次确认弹窗，返回 Promise<boolean> */
export function confirmDialog(
  scene: Phaser.Scene,
  opts: { title: string; text: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean },
): Promise<boolean> {
  return new Promise((resolve) => {
    const layer = scene.add.container(0, 0).setDepth(9000);
    const blocker = scene.add
      .rectangle(360, 640, 720, 1280, C.shadow, 0.45)
      .setInteractive();
    layer.add(blocker);

    const w = 540;
    const h = 340;
    const panel = roundedPanel(scene, 360 - w / 2, 640 - h / 2, w, h, C.paper, 30, 9001);
    layer.add(panel);

    const title = scene.add
      .text(360, 640 - h / 2 + 62, opts.title, {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setDepth(9002);
    layer.add(title);

    const body = scene.add
      .text(360, 640 - h / 2 + 150, opts.text, {
        fontFamily: FONT_FAMILY,
        fontSize: '17px',
        color: `#${C.inkSoft.toString(16)}`,
        align: 'center',
        wordWrap: { width: w - 80 },
      })
      .setOrigin(0.5)
      .setDepth(9002);
    layer.add(body);

    const close = (value: boolean) => {
      layer.destroy(true);
      resolve(value);
    };

    const confirm = new UIButton(scene, {
      x: 360 + 110,
      y: 640 + h / 2 - 66,
      width: 200,
      height: 74,
      label: opts.confirmLabel ?? '确定',
      color: opts.danger ? C.danger : C.pinkDeep,
      textColor: C.white,
      depth: 9003,
      onClick: () => close(true),
    });
    const cancel = new UIButton(scene, {
      x: 360 - 110,
      y: 640 + h / 2 - 66,
      width: 200,
      height: 74,
      label: opts.cancelLabel ?? '取消',
      color: C.creamDeep,
      depth: 9003,
      onClick: () => close(false),
    });
    layer.add(confirm);
    layer.add(cancel);
  });
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
