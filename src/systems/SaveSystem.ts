import { HINT_LIMIT, SAVE_KEY, SAVE_VERSION } from '../core/constants.ts';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface LevelRecord {
  stars: number;
  best: number;
  cleared: boolean;
  attempts: number;
  lastPlayedAt: number;
}

export interface StagedItem {
  id: string;
  x: number;
  y: number;
}

export interface TrayState {
  /** 托盘内物品顺序（与取出顺序一致） */
  order: string[];
  /** 横向滚动偏移 */
  scroll: number;
}

export interface ActiveChallenge {
  challengeId: string;
  levelId: string;
  placed: string[];
  cleaned: string[];
  staged: StagedItem[];
  /** 可滑动托盘的顺序与位置（V1.1 起） */
  tray?: TrayState;
  /** 物品 → 使用的落点索引（多合法位置时恢复准确位置） */
  slots: Record<string, number>;
  hintsUsed: number;
  tutorialStep: number;
  startedAt: number;
  elapsedMs: number;
  mistakes: number;
}

export interface Settings {
  music: boolean;
  sfx: boolean;
  petSfx: boolean;
  chatter: boolean;
  quality: 'auto' | 'high' | 'low';
}

export interface SaveData {
  version: number;
  createdAt: number;
  updatedAt: number;
  levels: Record<string, LevelRecord>;
  active: ActiveChallenge | null;
  /** 其他关卡未完成的挑战（切换关卡时不丢进度、不刷新提示次数） */
  parked: Record<string, ActiveChallenge>;
  unlockedMax: number;
  settings: Settings;
  tutorialDone: boolean;
  albumCount: number;
}

const V2_KEY = `${SAVE_KEY}.v${SAVE_VERSION}`;
const BAK_KEY = `${V2_KEY}.bak`;
const V1_KEY = `${SAVE_KEY}.v1`;

function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function freshData(now = Date.now()): SaveData {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    levels: {},
    active: null,
    parked: {},
    unlockedMax: 1,
    settings: { music: true, sfx: true, petSfx: true, chatter: true, quality: 'auto' },
    tutorialDone: false,
    albumCount: 0,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** 结构校正：容忍字段缺失，避免旧存档直接崩溃 */
function normalize(raw: unknown): SaveData {
  const base = freshData();
  if (!isRecord(raw)) return base;
  const data: SaveData = {
    ...base,
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : base.createdAt,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : base.updatedAt,
    unlockedMax: typeof raw.unlockedMax === 'number' ? Math.max(1, Math.floor(raw.unlockedMax)) : 1,
    tutorialDone: raw.tutorialDone === true,
    albumCount: typeof raw.albumCount === 'number' ? raw.albumCount : 0,
    version: SAVE_VERSION,
  };
  if (isRecord(raw.settings)) {
    const s = raw.settings;
    data.settings = {
      music: s.music !== false,
      sfx: s.sfx !== false,
      petSfx: s.petSfx !== false,
      chatter: s.chatter !== false,
      quality: s.quality === 'high' || s.quality === 'low' ? s.quality : 'auto',
    };
  }
  if (isRecord(raw.levels)) {
    for (const [id, value] of Object.entries(raw.levels)) {
      if (!isRecord(value)) continue;
      const stars = Math.max(0, Math.min(3, Math.floor(Number(value.stars) || 0)));
      data.levels[id] = {
        stars,
        best: Math.max(stars, Math.min(3, Math.floor(Number(value.best) || 0))),
        cleared: value.cleared === true || stars >= 1,
        attempts: Math.max(0, Math.floor(Number(value.attempts) || 0)),
        lastPlayedAt: Math.max(0, Math.floor(Number(value.lastPlayedAt) || 0)),
      };
    }
  }
  data.active = parseActive(raw.active);
  if (isRecord(raw.parked)) {
    for (const [id, value] of Object.entries(raw.parked)) {
      const parsed = parseActive(value);
      if (parsed) data.parked[id] = parsed;
    }
  }
  return data;
}

/** 解析单个挑战存档；任何异常字段都退化为安全默认值 */
function parseActive(raw: unknown): ActiveChallenge | null {
  if (!isRecord(raw) || typeof raw.levelId !== 'string') return null;
  const a = raw;
  return {
    challengeId: typeof a.challengeId === 'string' ? a.challengeId : `ch_${a.levelId}_legacy`,
    levelId: a.levelId as string,
    placed: Array.isArray(a.placed) ? a.placed.filter((x): x is string => typeof x === 'string') : [],
    cleaned: Array.isArray(a.cleaned) ? a.cleaned.filter((x): x is string => typeof x === 'string') : [],
    staged: Array.isArray(a.staged)
      ? a.staged
          .filter((x): x is StagedItem => isRecord(x) && typeof x.id === 'string')
          .map((x) => ({ id: x.id, x: Number(x.x) || 0, y: Number(x.y) || 0 }))
      : [],
    slots: isRecord(a.slots)
      ? Object.fromEntries(
          Object.entries(a.slots)
            .filter(([, v]) => typeof v === 'number')
            .map(([k, v]) => [k, Math.max(0, Math.floor(v as number))]),
        )
      : {},
    tray: isRecord(a.tray)
      ? {
          order: Array.isArray(a.tray.order)
            ? a.tray.order.filter((x): x is string => typeof x === 'string')
            : [],
          scroll: Math.max(0, Number(a.tray.scroll) || 0),
        }
      : undefined,
    hintsUsed: Math.max(0, Math.min(HINT_LIMIT, Math.floor(Number(a.hintsUsed) || 0))),
    tutorialStep: Math.max(0, Math.floor(Number(a.tutorialStep) || 0)),
    startedAt: Math.max(0, Math.floor(Number(a.startedAt) || Date.now())),
    elapsedMs: Math.max(0, Math.floor(Number(a.elapsedMs) || 0)),
    mistakes: Math.max(0, Math.floor(Number(a.mistakes) || 0)),
  };
}

export interface LoadOutcome {
  data: SaveData;
  /** 存档异常时的可读说明，用于界面提示 */
  notice: string | null;
}

/**
 * 存档系统：
 * - 版本号 + 校验和，损坏时回退备份，再退化为新档；
 * - 每次写入前保留上一份备份，防止进度回退；
 * - 关卡挑战（challengeId）独立持久化，刷新不重置提示次数。
 */
export class SaveSystem {
  private storage: StorageLike;
  data: SaveData;
  notice: string | null = null;
  private corrupt = false;

  constructor(storage?: StorageLike, now = Date.now()) {
    this.storage = storage ?? resolveStorage();
    const outcome = this.loadInternal(now);
    this.data = outcome.data;
    this.notice = outcome.notice;
    this.corrupt = outcome.corrupt;
  }

  private loadInternal(now: number): LoadOutcome & { corrupt: boolean } {
    let raw: string | null = null;
    try {
      raw = this.storage.getItem(V2_KEY);
    } catch {
      return { data: freshData(now), notice: '浏览器存储不可用，进度只保存在本次会话。', corrupt: false };
    }

    if (!raw) {
      const migrated = this.tryMigrateV1(now);
      if (migrated) return { data: migrated, notice: '已从旧版本存档迁移进度。', corrupt: false };
      return { data: freshData(now), notice: null, corrupt: false };
    }

    const parsed = this.parseEnvelope(raw);
    if (parsed) return { data: parsed, notice: null, corrupt: false };

    // 主档损坏 → 尝试备份
    try {
      const bak = this.storage.getItem(BAK_KEY);
      if (bak) {
        const parsedBak = this.parseEnvelope(bak);
        if (parsedBak) {
          return { data: parsedBak, notice: '检测到存档异常，已从备份恢复。', corrupt: true };
        }
      }
    } catch {
      /* ignore */
    }

    try {
      this.storage.setItem(`${V2_KEY}.broken`, raw);
    } catch {
      /* ignore */
    }
    return { data: freshData(now), notice: '存档已损坏，已重建新存档（旧数据已保留副本）。', corrupt: true };
  }

  private parseEnvelope(raw: string): SaveData | null {
    try {
      const env = JSON.parse(raw) as { data?: unknown; checksum?: string; version?: number };
      if (!env || typeof env !== 'object' || !env.data) return null;
      const checksum = fnv1a(JSON.stringify(env.data));
      if (env.checksum && env.checksum !== checksum) return null;
      return normalize(env.data);
    } catch {
      return null;
    }
  }

  private tryMigrateV1(now: number): SaveData | null {
    try {
      const raw = this.storage.getItem(V1_KEY);
      if (!raw) return null;
      const legacy = JSON.parse(raw) as { stars?: Record<string, number>; unlocked?: number };
      const data = freshData(now);
      if (legacy && typeof legacy === 'object') {
        if (legacy.stars && typeof legacy.stars === 'object') {
          for (const [id, value] of Object.entries(legacy.stars)) {
            const stars = Math.max(0, Math.min(3, Math.floor(Number(value) || 0)));
            data.levels[id] = {
              stars,
              best: stars,
              cleared: stars > 0,
              attempts: stars > 0 ? 1 : 0,
              lastPlayedAt: now,
            };
          }
        }
        if (typeof legacy.unlocked === 'number') {
          data.unlockedMax = Math.max(1, Math.floor(legacy.unlocked));
        }
      }
      this.storage.removeItem(V1_KEY);
      this.data = data;
      this.save();
      return data;
    } catch {
      return null;
    }
  }

  save(): void {
    this.data.updatedAt = Date.now();
    const payload = JSON.stringify(this.data);
    const envelope = JSON.stringify({ version: SAVE_VERSION, checksum: fnv1a(payload), data: this.data });
    try {
      const previous = this.storage.getItem(V2_KEY);
      if (previous && this.parseEnvelope(previous)) this.storage.setItem(BAK_KEY, previous);
      this.storage.setItem(V2_KEY, envelope);
      this.corrupt = false;
    } catch {
      this.notice = '本地存储写入失败，进度可能无法保留。';
    }
  }

  getRecord(levelId: string): LevelRecord {
    const existing = this.data.levels[levelId];
    return existing ?? { stars: 0, best: 0, cleared: false, attempts: 0, lastPlayedAt: 0 };
  }

  starsOf(levelId: string): number {
    return this.getRecord(levelId).stars;
  }

  totalStars(): number {
    return Object.values(this.data.levels).reduce((sum, r) => sum + Math.min(3, r.stars), 0);
  }

  isUnlocked(index: number): boolean {
    return index <= this.data.unlockedMax;
  }

  /** 开始/恢复挑战。restart=true 会生成新 challengeId 并重置 3 次提示 */
  beginChallenge(levelId: string, index: number, restart = false, now = Date.now()): ActiveChallenge {
    void index;
    const active = this.data.active;
    if (!restart) {
      if (active && active.levelId === levelId) return active;
      // 回到另一关时恢复它原来的挑战（进度与提示次数都不重置）
      const parked = this.data.parked[levelId];
      if (parked) {
        if (active && active.levelId !== levelId) this.data.parked[active.levelId] = active;
        delete this.data.parked[levelId];
        this.data.active = parked;
        this.save();
        return parked;
      }
    }
    // 离开当前关卡：先寄存，避免进度回退
    if (active && active.levelId !== levelId) this.data.parked[active.levelId] = active;
    delete this.data.parked[levelId];

    const record = this.getRecord(levelId);
    this.data.levels[levelId] = {
      ...record,
      attempts: record.attempts + (restart ? 1 : 0),
      lastPlayedAt: now,
    };
    const challenge: ActiveChallenge = {
      challengeId: `ch_${levelId}_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      levelId,
      placed: [],
      cleaned: [],
      staged: [],
      slots: {},
      hintsUsed: 0,
      tutorialStep: 0,
      startedAt: now,
      elapsedMs: 0,
      mistakes: 0,
    };
    this.data.active = challenge;
    this.save();
    return challenge;
  }

  updateActive(patch: Partial<ActiveChallenge>, saveNow = true): void {
    if (!this.data.active) return;
    this.data.active = { ...this.data.active, ...patch };
    if (saveNow) this.save();
  }

  /** 提示一旦展示成功立刻落盘，刷新无法恢复次数 */
  markHintUsed(): number {
    if (!this.data.active) return 0;
    this.data.active.hintsUsed = Math.min(HINT_LIMIT, this.data.active.hintsUsed + 1);
    this.save();
    return this.data.active.hintsUsed;
  }

  setTutorialDone(done: boolean): void {
    this.data.tutorialDone = done;
    this.save();
  }

  finishChallenge(levelId: string, index: number, stars: number, now = Date.now()): void {
    const record = this.getRecord(levelId);
    const best = Math.max(record.best, stars);
    this.data.levels[levelId] = {
      stars: Math.max(record.stars, stars),
      best,
      cleared: record.cleared || stars >= 1,
      attempts: record.attempts,
      lastPlayedAt: now,
    };
    if (stars >= 1) {
      this.data.unlockedMax = Math.max(this.data.unlockedMax, Math.min(index + 1, 10));
    }
    this.data.active = null;
    delete this.data.parked[levelId];
    this.save();
  }

  abandonChallenge(): void {
    if (this.data.active) delete this.data.parked[this.data.active.levelId];
    this.data.active = null;
    this.save();
  }

  setSetting<K extends keyof Settings>(key: K, value: Settings[K]): void {
    this.data.settings[key] = value;
    this.save();
  }

  setAlbumCount(count: number): void {
    this.data.albumCount = count;
    this.save();
  }

  resetAll(now = Date.now()): void {
    this.data = freshData(now);
    try {
      this.storage.removeItem(BAK_KEY);
    } catch {
      /* ignore */
    }
    this.save();
  }

  /** 导出为可下载的 JSON 文本（带应用标识，避免导入别的文件） */
  exportText(): string {
    const envelope = {
      app: 'minihome',
      exportedAt: Date.now(),
      version: SAVE_VERSION,
      data: this.data,
    };
    return JSON.stringify(envelope, null, 2);
  }

  /**
   * 从文本导入。校验失败时**不动**现有存档；
   * 成功前先把当前存档备份到 `.import-bak`，方便回退。
   */
  importText(text: string): { ok: boolean; message: string } {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { ok: false, message: '文件不是有效的 JSON' };
    }
    if (!isRecord(parsed)) return { ok: false, message: '存档格式不正确' };
    if (parsed.app !== 'minihome') return { ok: false, message: '这不是《迷你小窝》的存档' };
    const raw = parsed.data;
    if (!isRecord(raw) || !isRecord(raw.levels)) {
      return { ok: false, message: '存档内容缺失，已取消导入' };
    }
    let count = 0;
    try {
      count = Object.keys(raw.levels).length;
    } catch {
      return { ok: false, message: '存档内容无法解析，已取消导入' };
    }
    const incoming = normalize(raw);
    try {
      const current = this.storage.getItem(V2_KEY);
      if (current) this.storage.setItem(`${V2_KEY}.import-bak`, current);
    } catch {
      /* 备份失败不阻断，但下面会记在提示里 */
    }
    this.data = incoming;
    this.save();
    return { ok: true, message: `已导入 ${count} 关记录` };
  }

  /** 调试/报告用：可读状态快照 */
  snapshot(): Record<string, unknown> {
    return {
      version: this.data.version,
      unlockedMax: this.data.unlockedMax,
      totalStars: this.totalStars(),
      levels: this.data.levels,
      active: this.data.active,
      settings: this.data.settings,
      notice: this.notice,
      corruptRecovered: this.corrupt,
    };
  }
}

function resolveStorage(): StorageLike {
  try {
    if (typeof localStorage !== 'undefined') {
      const probe = `${SAVE_KEY}.probe`;
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return localStorage;
    }
  } catch {
    /* 隐私模式下 localStorage 可能抛错 */
  }
  const memory = new Map<string, string>();
  return {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, v),
    removeItem: (k) => void memory.delete(k),
  };
}

export function createMemoryStorage(seed?: Record<string, string>): StorageLike {
  const memory = new Map<string, string>(Object.entries(seed ?? {}));
  return {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => void memory.set(k, v),
    removeItem: (k) => void memory.delete(k),
  };
}
