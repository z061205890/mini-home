import Phaser from 'phaser';
import { C, GAME_HEIGHT, GAME_WIDTH } from './core/constants.ts';
import { AlbumScene } from './scenes/AlbumScene.ts';
import { BootScene } from './scenes/BootScene.ts';
import { GameScene } from './scenes/GameScene.ts';
import { GuideScene } from './scenes/GuideScene.ts';
import { HomeScene } from './scenes/HomeScene.ts';
import { LevelSelectScene } from './scenes/LevelSelectScene.ts';
import { ResultScene } from './scenes/ResultScene.ts';
import { SettingsScene } from './scenes/SettingsScene.ts';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: `#${C.cream.toString(16)}`,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
  },
  render: {
    antialias: true,
    roundPixels: false,
    powerPreference: 'low-power',
  },
  fps: {
    target: 60,
    min: 30,
  },
  input: {
    activePointers: 3,
  },
  scene: [
    BootScene,
    HomeScene,
    LevelSelectScene,
    GameScene,
    ResultScene,
    AlbumScene,
    SettingsScene,
    GuideScene,
  ],
};

const game = new Phaser.Game(config);

// 手机端：屏蔽长按菜单与双指缩放，避免拖拽时误触页面滚动
game.canvas?.addEventListener('contextmenu', (event) => event.preventDefault());
document.addEventListener('gesturestart', (event) => event.preventDefault());
document.addEventListener('contextmenu', (event) => {
  if (event.target === game.canvas) event.preventDefault();
});

// 调试入口：便于自动化测试读取状态（只读）
(window as unknown as { __MINIHOME__: unknown }).__MINIHOME__ = {
  game,
  version: '1.0.0',
};

export default game;
