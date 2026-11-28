import Phaser from 'phaser';
import { C, FONT_FAMILY, GAME_WIDTH } from '../core/constants.ts';
import { album, audio, save, syncAudioSettings } from '../core/services.ts';
import { UIButton, confirmDialog, roundedPanel, toast } from '../ui/Widgets.ts';

interface SettingsData {
  from?: 'Home' | 'Game';
  overlay?: boolean;
}

export class SettingsScene extends Phaser.Scene {
  private overlay = false;

  constructor() {
    super('Settings');
  }

  init(data: SettingsData): void {
    this.overlay = data.overlay === true;
  }

  create(): void {
    audio.setMood('home');
    const g = this.add.graphics();
    g.fillGradientStyle(0xfffaf4, 0xfffaf4, 0xf3e6da, 0xf3e6da, 1);
    g.fillRect(0, 0, GAME_WIDTH, 1280);

    roundedPanel(this, 20, 16, 680, 104, C.paper, 26);
    this.add
      .text(380, 68, '设置', {
        fontFamily: FONT_FAMILY,
        fontSize: '32px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const rows: { label: string; desc?: string; state: () => string; onTap: () => void; disabled?: boolean }[] = [
      {
        label: '背景音乐',
        desc: '木琴与尤克里里风格 (程序化原创，无版权风险)',
        state: () => (save.data.settings.music ? '开' : '关'),
        onTap: () => {
          save.setSetting('music', !save.data.settings.music);
          syncAudioSettings();
          if (save.data.settings.music) audio.setMood('home');
        },
      },
      {
        label: '游戏音效',
        desc: '拖拽、吸附、清洁提示音（程序化合成）',
        state: () => (save.data.settings.sfx ? '开' : '关'),
        onTap: () => {
          save.setSetting('sfx', !save.data.settings.sfx);
          syncAudioSettings();
        },
      },
      {
        label: '宠物音效',
        desc: '曾小咪的喵声与互动音',
        state: () => (save.data.settings.petSfx ? '开' : '关'),
        onTap: () => {
          save.setSetting('petSfx', !save.data.settings.petSfx);
          syncAudioSettings();
        },
      },
      {
        label: '猫咪闲聊',
        desc: '关闭后不再自动冒气泡（提示按钮仍可用）',
        state: () => (save.data.settings.chatter ? '开' : '关'),
        onTap: () => {
          save.setSetting('chatter', !save.data.settings.chatter);
        },
      },
      {
        label: '画面质量',
        desc: '自动：跟随设备性能',
        state: () => ({ auto: '自动', high: '高', low: '低' })[save.data.settings.quality],
        onTap: () => {
          const order: ('auto' | 'high' | 'low')[] = ['auto', 'high', 'low'];
          const next = order[(order.indexOf(save.data.settings.quality) + 1) % order.length];
          save.setSetting('quality', next);
        },
      },
    ];

    rows.forEach((row, i) => {
      const y = 170 + i * 108;
      roundedPanel(this, 40, y, 640, 92, C.paper, 20);
      this.add
        .text(70, y + 30, row.label, {
          fontFamily: FONT_FAMILY,
          fontSize: '21px',
          color: `#${C.ink.toString(16)}`,
          fontStyle: 'bold',
        })
        .setOrigin(0, 0.5);
      if (row.desc) {
        this.add
          .text(70, y + 62, row.desc, {
            fontFamily: FONT_FAMILY,
            fontSize: '13px',
            color: `#${C.inkSoft.toString(16)}`,
          })
          .setOrigin(0, 0.5)
          .setAlpha(0.9);
      }
      const stateBtn = new UIButton(this, {
        x: 590,
        y: y + 46,
        width: 120,
        height: 56,
        label: row.state(),
        fontSize: 18,
        color: row.disabled ? C.creamDeep : C.mint,
        depth: 3000,
        onClick: () => {
          row.onTap();
          stateBtn.setLabel(row.state());
          stateBtn.setDisabled(row.disabled === true);
        },
      });
      if (row.disabled) stateBtn.setDisabled(true);
    });

    new UIButton(this, {
      x: 190,
      y: 760,
      width: 286,
      height: 62,
      label: '导出存档',
      color: C.taro,
      fontSize: 19,
      onClick: () => this.exportSave(),
    });

    new UIButton(this, {
      x: 530,
      y: 760,
      width: 286,
      height: 62,
      label: '导入存档',
      color: C.taro,
      fontSize: 19,
      onClick: () => this.importSave(),
    });

    new UIButton(this, {
      x: 360,
      y: 846,
      width: 380,
      height: 76,
      label: '重置全部进度',
      color: C.danger,
      textColor: C.white,
      fontSize: 21,
      onClick: () => void this.resetAll(),
    });

    this.add
      .text(360, 906, '会同时清空星级、解锁状态与纪念相册照片', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.8);

    roundedPanel(this, 40, 930, 640, 150, C.paper, 22);
    this.add
      .text(70, 956, '关于', {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        color: `#${C.ink.toString(16)}`,
        fontStyle: 'bold',
      })
      .setOrigin(0, 0.5);
    this.add
      .text(
        70,
        992,
        '《迷你小窝》V2.0 · MENG Studio\n曾小咪的温馨之家 · 十间小屋\n美术：ChatGPT　工程：OpenCode',
        {
          fontFamily: FONT_FAMILY,
          fontSize: '14px',
          color: `#${C.inkSoft.toString(16)}`,
          lineSpacing: 6,
        },
      )
      .setOrigin(0, 0);

    new UIButton(this, {
      x: 360,
      y: 1150,
      width: 320,
      height: 78,
      label: this.overlay ? '返回游戏' : '返回首页',
      color: C.pinkDeep,
      textColor: C.white,
      fontSize: 22,
      onClick: () => this.close(),
    });

    this.add
      .text(360, 1232, `存档版本 v${save.data.version} · 相册 ${save.data.albumCount} 张`, {
        fontFamily: FONT_FAMILY,
        fontSize: '12px',
        color: `#${C.inkSoft.toString(16)}`,
      })
      .setOrigin(0.5)
      .setAlpha(0.7);
  }

  private exportSave(): void {
    audio.sfx('tap');
    try {
      const text = save.exportText();
      const blob = new Blob([text], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `minihome-save-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      this.time.delayedCall(2000, () => URL.revokeObjectURL(url));
      toast(this, '存档已导出，请保存好这个文件', 720, 2400);
    } catch {
      toast(this, '导出失败，浏览器可能不支持下载', 720, 2400);
    }
  }

  private importSave(): void {
    audio.sfx('tap');
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'application/json,.json';
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const result = save.importText(String(reader.result ?? ''));
          toast(this, result.message, 720, 2800);
          if (result.ok) {
            audio.sfx('unlock');
            this.time.delayedCall(1000, () => {
              this.scene.stop();
              this.scene.start('Home');
            });
          }
        };
        reader.onerror = () => toast(this, '读取文件失败', 720, 2200);
        reader.readAsText(file);
      };
      input.click();
    } catch {
      toast(this, '导入失败，请换一个文件再试', 720, 2400);
    }
  }

  private async resetAll(): Promise<void> {
    const first = await confirmDialog(this, {
      title: '重置全部进度？',
      text: '星级、解锁状态、当前挑战与相册都会被清空，且无法恢复。',
      confirmLabel: '继续',
      danger: true,
    });
    if (!first) return;
    const second = await confirmDialog(this, {
      title: '再次确认',
      text: '真的要清空所有进度吗？这是最后一次确认。',
      confirmLabel: '确认清空',
      cancelLabel: '算了',
      danger: true,
    });
    if (!second) return;
    save.resetAll();
    await album.clear();
    audio.sfx('unlock');
    toast(this, '进度已重置', 700, 1600);
    this.time.delayedCall(600, () => {
      this.scene.stop();
      this.scene.start('Home');
    });
  }

  private close(): void {
    audio.sfx('tap');
    if (this.overlay) {
      this.scene.stop();
      if (this.scene.isPaused('Game')) this.scene.resume('Game');
      return;
    }
    this.scene.start('Home');
  }
}
