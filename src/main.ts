import Phaser from 'phaser';
import { C, GAME_HEIGHT, GAME_WIDTH } from './core/constants.ts';
import { audio } from './core/services.ts';
import { AlbumScene } from './scenes/AlbumScene.ts';
import { BootScene } from './scenes/BootScene.ts';
import { GameScene } from './scenes/GameScene.ts';
import { GuideScene } from './scenes/GuideScene.ts';
import { HomeScene } from './scenes/HomeScene.ts';
import { LevelSelectScene } from './scenes/LevelSelectScene.ts';
import { ResultScene } from './scenes/ResultScene.ts';
import { SettingsScene } from './scenes/SettingsScene.ts';

const VERSION = '3.1.0';

const baseConfig: Phaser.Types.Core.GameConfig = {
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

type Win = Window & {
  __MINIHOME__?: { game: Phaser.Game; version: string; audio: typeof audio };
  __MINIHOME_ERROR__?: string;
  __BOOT_TRACE__?: string[];
  __BOOT_FAIL__?: (reason: string, detail?: string) => void;
};

const win = window as Win;

function trace(msg: string): void {
  win.__BOOT_TRACE__?.push(`${new Date().toISOString().slice(11, 23)} ${msg}`);
}

function reportBootError(error: unknown): void {
  const text = error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error);
  win.__MINIHOME_ERROR__ = text;
  console.error('[MiniHome] 启动失败：', error);
  win.__BOOT_FAIL__?.('js-error', error instanceof Error ? error.message : String(error));
}

function bindCanvasGuards(game: Phaser.Game): void {
  const canvas = game.canvas;
  if (!canvas) return;
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

function createGame(type: number): Phaser.Game {
  const game = new Phaser.Game({ ...baseConfig, type });
  win.__MINIHOME__ = { game, version: VERSION, audio };
  trace(`game-created type=${type === Phaser.CANVAS ? 'canvas' : type === Phaser.WEBGL ? 'webgl' : 'auto'}`);
  if (game.canvas) bindCanvasGuards(game);
  else game.events.once(Phaser.Core.Events.READY, () => bindCanvasGuards(game));
  game.events.once(Phaser.Core.Events.READY, () => trace('game-ready'));
  return game;
}

let game: Phaser.Game;
try {
  trace('main-module-start');
  game = createGame(Phaser.AUTO);
} catch (firstError) {
  // AUTO 在个别内嵌浏览器里会在探测 WebGL 时抛错，直接退回 Canvas 再试一次
  trace('auto-failed, retry canvas');
  try {
    game = createGame(Phaser.CANVAS);
  } catch (secondError) {
    reportBootError(firstError);
    reportBootError(secondError);
    throw secondError;
  }
}

// 手机端：屏蔽长按菜单与双指缩放，避免拖拽时误触页面滚动
document.addEventListener('gesturestart', (event) => event.preventDefault());
document.addEventListener('contextmenu', (event) => {
  if (event.target === game.canvas) event.preventDefault();
});

export default game;
