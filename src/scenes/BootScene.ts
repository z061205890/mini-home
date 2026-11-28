import Phaser from 'phaser';
import { audio, save } from '../core/services.ts';
import { LEVELS } from '../levels/index.ts';
import { validateLevels } from '../systems/LevelValidator.ts';
import { queueArt } from '../systems/ArtManifest.ts';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    // 正式美术清单：文件缺失或格式错误都不影响启动，回落到调试占位
    this.load.json('art-manifest', 'assets/art.manifest.json');
  }

  create(): void {
    // 首屏 HTML 遮罩需要在这里撤掉，否则会盖住画布导致“只看到正在布置中”
    document.getElementById('boot')?.classList.add('hidden');
    const bootHint = document.getElementById('boot-hint');
    if (bootHint) {
      bootHint.style.opacity = '0';
      bootHint.style.transition = 'opacity 220ms ease-out';
      window.setTimeout(() => bootHint.remove(), 260);
    }

    // 清单里登记了正式美术：先加载完再进首页
    const queued = queueArt(this);
    if (queued > 0) {
      this.load.once(Phaser.Loader.Events.COMPLETE, () => this.finishBoot());
      this.load.start();
      return;
    }
    this.finishBoot();
  }

  private finishBoot(): void {
    // 关卡配置自检：启动即校验，异常写入控制台与 registry
    const issues = validateLevels(LEVELS);
    const errors = issues.filter((i) => i.severity === 'error');
    if (issues.length > 0) {
      console.warn('[MiniHome] 关卡配置检查：', issues);
    }
    this.registry.set('levelIssues', issues);
    if (errors.length > 0) {
      console.error(`[MiniHome] 关卡配置存在 ${errors.length} 个错误`, errors);
    }

    this.input.on('pointerdown', () => audio.unlock(), this);
    this.input.once('pointerdown', () => audio.unlock());

    this.scene.start('Home', { notice: save.notice ?? null });
  }
}
