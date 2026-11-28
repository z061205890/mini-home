import Phaser from 'phaser';
import { C, FONT_FAMILY, GAME_WIDTH } from '../core/constants.ts';
import { PetBrain } from '../systems/PetBrain.ts';
import type { PetMood } from '../systems/PetBrain.ts';
import { ensurePetTexture } from './PlaceholderFactory.ts';
import { ART_KEYS, artTexture } from '../systems/ArtManifest.ts';

const MOOD_TEXT: Record<PetMood, string> = {
  idle: '待机',
  blink: '眨眼',
  breathe: '呼吸',
  look: '张望',
  tail_wag: '摇尾',
  happy: '开心',
  confused: '疑惑',
  hint: '提示中',
  lick_paw: '舔爪',
  yawn: '打哈欠',
  stretch: '伸懒腰',
  rub: '撒娇',
  sleep: 'Zzz 睡觉',
  wake: '醒来',
  cheer: '庆祝',
  walk: '走动',
  enter_bed: '进猫窝',
};

export interface PetViewOptions {
  chatter: boolean;
  onSpeak?: (text: string) => void;
  onPet?: () => void;
  /** 首页等场景不需要「曾小咪」名牌与情绪小字 */
  hideLabel?: boolean;
}

/**
 * 曾小咪视图（当前为标注占位，正式立绘与连续动作由 ChatGPT 提供）。
 * 互动：点击开心、滑动头部抚摸、空闲入睡、拖拽时安静、通关庆祝。
 * 不遮挡交互：固定在安全区，拖拽中隐藏气泡。
 */
export class PetView extends Phaser.GameObjects.Container {
  readonly brain: PetBrain;
  private chatter: boolean;
  private opts: PetViewOptions;
  private frame: Phaser.GameObjects.Image;
  private moodLabel: Phaser.GameObjects.Text;
  private bubble: Phaser.GameObjects.Container | null = null;
  private bubbleTimer: Phaser.Time.TimerEvent | null = null;
  private heartLayer: Phaser.GameObjects.Container;
  private ring: Phaser.GameObjects.Graphics;
  private pointerStart: { x: number; y: number; id: number } | null = null;
  private petted = false;
  private suppressed = false;
  private sleepyTween?: Phaser.Tweens.Tween;
  private lastMoodValue: PetMood = 'idle';
  private usingOfficialArt = false;

  get moodLabelText(): string {
    return MOOD_TEXT[this.lastMoodValue];
  }

  constructor(scene: Phaser.Scene, x: number, y: number, opts: PetViewOptions) {
    super(scene, x, y);
    this.opts = opts;
    this.chatter = opts.chatter;
    this.brain = new PetBrain();

    this.ring = scene.add.graphics();
    this.add(this.ring);

    const officialKey = artTexture(scene, ART_KEYS.pet('idle'));
    const key = officialKey ?? ensurePetTexture(scene);
    this.usingOfficialArt = !!officialKey;
    this.frame = scene.add.image(0, 0, key);
    if (this.usingOfficialArt) {
      // 正式立绘按高度等比缩放，绝不拉伸
      this.frame.setScale(150 / this.frame.height);
    } else {
      this.frame.setDisplaySize(136, 150);
    }
    this.add(this.frame);

    const name = scene.add
      .text(0, this.usingOfficialArt ? -96 : -34, '曾小咪', {
        fontFamily: FONT_FAMILY,
        fontSize: this.usingOfficialArt ? '13px' : '15px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setStroke('#ffffff', this.usingOfficialArt ? 4 : 0)
      .setVisible(!opts.hideLabel);
    this.add(name);

    if (!this.usingOfficialArt) {
      const tag = scene.add
        .text(0, 4, '立绘待接入', {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: `#${C.pinkDeep.toString(16)}`,
        })
        .setOrigin(0.5);
      this.add(tag);
    }

    this.moodLabel = scene.add
      .text(0, this.usingOfficialArt ? 86 : 62, this.usingOfficialArt ? '' : '[占位] 待机', {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.8);
    this.add(this.moodLabel);

    this.heartLayer = scene.add.container(0, 0);
    this.add(this.heartLayer);

    this.setSize(150, 170);
    this.setInteractive(new Phaser.Geom.Rectangle(0, 0, 150, 170), Phaser.Geom.Rectangle.Contains);
    this.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      this.pointerStart = { x: p.x, y: p.y, id: p.id };
      this.petted = false;
    });
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
      scene.input.off(Phaser.Input.Events.POINTER_UP, this.onPointerUp, this);
    });

    scene.add.existing(this);
    this.setDepth(2600);
  }

  setChatter(enabled: boolean): void {
    this.chatter = enabled;
    if (!enabled) this.hideBubble();
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.pointerStart || pointer.id !== this.pointerStart.id || this.petted) return;
    if (!pointer.isDown) return;
    const dist = Math.hypot(pointer.x - this.pointerStart.x, pointer.y - this.pointerStart.y);
    if (dist > 26) {
      this.petted = true;
      this.pet(pointer);
    }
  }

  private onPointerUp(pointer: Phaser.Input.Pointer): void {
    if (!this.pointerStart || pointer.id !== this.pointerStart.id) return;
    const wasPetted = this.petted;
    this.pointerStart = null;
    this.petted = false;
    if (!wasPetted) this.tap();
  }

  tap(): void {
    const mood = this.brain.touch(Date.now());
    this.applyMood();
    this.spawnHearts(2);
    this.scene.tweens.add({ targets: this, y: this.y - 8, duration: 120, yoyo: true, ease: 'Sine.easeOut' });
    this.opts.onPet?.();
    if (this.chatter && this.brain.canSpeak(Date.now())) {
      const lines = [
        '喵～需要帮忙吗？点右上角的提示也可以哦！',
        '摸头好舒服…再来一下嘛。',
        '小窝快收拾好啦，加油喵！',
        '这个角落还差一点点，你看出来了吗？',
      ];
      this.say(lines[Math.floor(Math.random() * lines.length)]);
    }
    this.lastMoodValue = mood;
  }

  pet(pointer: Phaser.Input.Pointer): void {
    this.brain.pet(Date.now());
    this.applyMood();
    this.spawnHearts(4);
    this.opts.onPet?.();
    if (this.chatter) this.say('呼噜呼噜…最喜欢被摸头了～');
    pointer.reset();
    this.lastMoodValue = 'rub';
  }

  say(text: string, force = false): void {
    if (!this.chatter && !force) return;
    if (this.suppressed) return;
    this.hideBubble();
    const scene = this.scene;
    const faceKey = this.usingOfficialArt
      ? artTexture(scene, ART_KEYS.pet(this.faceFor(this.brain.mood)))
      : null;
    const faceSize = 58;
    const wrapWidth = faceKey ? 166 : 210;
    const label = scene.add
      .text(0, 0, text, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        color: `#${C.ink.toString(16)}`,
        align: 'center',
        wordWrap: { width: wrapWidth, useAdvancedWrap: true },
      })
      .setOrigin(0.5);
    const padX = 16;
    const facePad = faceKey ? faceSize + 10 : 0;
    const w = Math.max(110, Math.min(label.width + padX * 2 + facePad, GAME_WIDTH - 24));
    const h = Math.max(label.height + 24, faceKey ? faceSize + 20 : 0);
    const g = scene.add.graphics();
    g.fillStyle(C.shadow, 0.1);
    g.fillRoundedRect(-w / 2 + 2, -h / 2 + 4, w, h, 16);
    g.fillStyle(C.white, 0.97);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 16);
    g.lineStyle(2, C.pink, 0.9);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
    g.fillStyle(C.white, 0.97);
    g.fillTriangle(-8, h / 2 - 1, 8, h / 2 - 1, 0, h / 2 + 12);

    // 曾小咪站在房间右下角，气泡必须夹在屏幕内，否则会被裁掉
    const bx = Math.min(Math.max(this.x, w / 2 + 10), GAME_WIDTH - w / 2 - 10);
    const bubble = scene.add.container(bx, this.y - 166, [g]);
    if (faceKey) {
      const face = scene.add
        .image(-w / 2 + padX + faceSize / 2, 0, faceKey)
        .setDisplaySize(faceSize, faceSize);
      bubble.add(face);
      label.setPosition(-w / 2 + padX + faceSize + 10 + label.width / 2, 0);
    }
    bubble.add(label);
    bubble.setDepth(6000).setAlpha(0);
    scene.tweens.add({ targets: bubble, alpha: 1, y: this.y - 174, duration: 180 });
    this.bubble = bubble;
    this.bubbleTimer?.remove();
    this.bubbleTimer = scene.time.delayedCall(3200, () => this.hideBubble());
  }

  /** 情绪 → 正式表情贴图后缀（缺图时 artTexture 返回 null，气泡退回纯文字）。 */
  private faceFor(mood: PetMood): string {
    switch (mood) {
      case 'happy':
      case 'cheer':
        return 'happy';
      case 'rub':
      case 'lick_paw':
      case 'yawn':
      case 'stretch':
        return 'content';
      case 'confused':
      case 'hint':
        return 'confused';
      case 'sleep':
      case 'wake':
        return 'sleep';
      case 'tail_wag':
      case 'look':
        return 'wink';
      default:
        return 'wait';
    }
  }

  hideBubble(): void {
    this.bubbleTimer?.remove();
    this.bubbleTimer = null;
    if (!this.bubble) return;
    const b = this.bubble;
    this.bubble = null;
    this.scene.tweens.add({
      targets: b,
      alpha: 0,
      y: b.y - 10,
      duration: 200,
      onComplete: () => b.destroy(true),
    });
  }

  setDragSuppressed(suppressed: boolean): void {
    this.suppressed = suppressed;
    if (suppressed) this.hideBubble();
  }

  spawnHearts(count: number): void {
    for (let i = 0; i < count; i += 1) {
      const heart = this.scene.add
        .text(this.x + Phaser.Math.Between(-26, 26), this.y - 40, '♥', {
          fontFamily: FONT_FAMILY,
          fontSize: `${Phaser.Math.Between(14, 20)}px`,
          color: `#${C.pinkDeep.toString(16)}`,
        })
        .setOrigin(0.5)
        .setDepth(6100)
        .setAlpha(0.9);
      this.scene.tweens.add({
        targets: heart,
        y: heart.y - Phaser.Math.Between(46, 80),
        alpha: 0,
        duration: Phaser.Math.Between(600, 900),
        delay: i * 70,
        ease: 'Sine.easeOut',
        onComplete: () => heart.destroy(),
      });
    }
  }

  updatePet(now: number, dragging: boolean): void {
    const changed = this.brain.update({ now, dragging });
    if (this.brain.sleeping) this.showSleepZ();
    if (changed) this.applyMood();
  }

  applyMood(): void {
    const mood = this.brain.mood;
    this.lastMoodValue = mood;
    this.moodLabel.setText(this.usingOfficialArt ? '' : `[占位] ${MOOD_TEXT[mood]}`);

    if (mood === 'sleep') {
      this.sleepyTween?.stop();
      if (this.usingOfficialArt) {
        // 正式立绘不做透明度呼吸，否则像半透明贴纸
        this.frame.setAlpha(1);
        this.sleepyTween = undefined;
      } else {
        this.frame.setAlpha(0.75);
        this.sleepyTween = this.scene.tweens.add({
          targets: this.frame,
          alpha: { from: 0.6, to: 0.85 },
          duration: 1700,
          yoyo: true,
          repeat: -1,
        });
      }
    } else {
      this.sleepyTween?.stop();
      this.sleepyTween = undefined;
      this.frame.setAlpha(1);
    }

    if (mood === 'cheer' || mood === 'happy') {
      this.scene.tweens.add({
        targets: this,
        scaleX: { from: 1, to: 1.08 },
        scaleY: { from: 1, to: 0.94 },
        duration: 160,
        yoyo: true,
        repeat: 1,
      });
    }

    this.ring.clear();
    if (mood === 'hint') {
      this.ring.lineStyle(3, C.taroDeep, 0.8);
      this.ring.strokeCircle(0, 8, 74);
    }
  }

  private showSleepZ(): void {
    if (this.bubble) return;
    const z = this.scene.add
      .text(this.x + 42, this.y - 56, 'z Z', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: `#${C.taroDeep.toString(16)}`,
      })
      .setDepth(6050)
      .setAlpha(0.9)
      .setOrigin(0.5);
    this.scene.tweens.add({
      targets: z,
      y: z.y - 26,
      alpha: 0,
      duration: 2200,
      onComplete: () => z.destroy(),
    });
  }

  cheer(): void {
    this.brain.cheer(Date.now());
    this.applyMood();
    this.spawnHearts(6);
    this.say('这一关完成啦！小咪给你鼓掌～', true);
  }

  hintNow(text: string): void {
    this.brain.hint(Date.now());
    this.applyMood();
    this.say(text, true);
  }

  restInBed(): void {
    this.brain.restInBed(Date.now());
    this.applyMood();
    this.spawnHearts(4);
    this.say('收拾好啦，小咪去猫窝里躺一会儿～', true);
  }
}
