import { AudioSystem } from '../systems/AudioSystem.ts';
import { AlbumStore } from '../systems/AlbumStore.ts';
import { SaveSystem } from '../systems/SaveSystem.ts';

/** 全局单例服务（每个游戏实例一份，跨场景共享） */
export const save = new SaveSystem();
export const audio = new AudioSystem();
export const album = new AlbumStore();

export function syncAudioSettings(): void {
  audio.configure({
    music: save.data.settings.music,
    sfx: save.data.settings.sfx,
    pet: save.data.settings.petSfx,
  });
}

syncAudioSettings();
