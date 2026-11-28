import { C } from '../core/constants.ts';
import type { LevelDef } from '../core/types.ts';
import { LEVELS } from '../levels/index.ts';
import { defineLevel } from '../levels/define.ts';
import { HintBudget, pickHintTarget } from '../systems/HintSystem.ts';
import { validateLevel, validateLevels } from '../systems/LevelValidator.ts';
import { evaluate } from '../systems/Scoring.ts';
import { PetBrain } from '../systems/PetBrain.ts';
import { TutorialRunner } from '../systems/TutorialRunner.ts';
import { SaveSystem, createMemoryStorage } from '../systems/SaveSystem.ts';
import {
  TRAY_GAP,
  TRAY_PAD,
  isTrayVisible,
  measureTray,
  scrollToReveal,
  trayItemWidth,
  trayScale,
} from '../entities/trayLayout.ts';

let passed = 0;
const failures: string[] = [];

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed += 1;
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function eq<T>(name: string, actual: T, expected: T): void {
  check(name, Object.is(actual, expected), `期望 ${String(expected)}，实际 ${String(actual)}`);
}

function near(name: string, actual: number, expected: number, tolerance = 0.01): void {
  check(
    name,
    Math.abs(actual - expected) <= tolerance,
    `期望约 ${expected}，实际 ${actual}`,
  );
}

function section(title: string): void {
  console.log(`\n▌${title}`);
}

// ---------------- 合成关卡工具 ----------------
function demoLevel(): LevelDef {
  return defineLevel({
    id: '99',
    index: 1,
    name: '测试关',
    subtitle: 'test',
    previewColor: C.pink,
    theme: { wall: C.pinkSoft, floor: C.woodLight, accent: C.pinkDeep, rug: C.pink },
    fixtures: [],
    items: [
      ['a', '核心A', 80, 80, 'core', 'soft', C.pink, [[200, 400]], '核心A提示'],
      ['b', '核心B', 80, 80, 'core', 'box', C.mint, [[300, 400]], '核心B提示'],
      ['c', '主要C', 80, 80, 'main', 'round', C.taro, [[400, 400]], '主要C提示'],
      ['d', '额外D', 80, 80, 'extra', 'flat', C.sky, [[500, 400]], '额外D提示'],
    ],
    chores: [['t', '垃圾', 'trash', 'core', 250, 700, 30, '垃圾提示']],
  });
}

// ---------------- 1. 关卡配置 ----------------
section('关卡配置与可通关性');
check('10 个关卡', LEVELS.length === 10, `实际 ${LEVELS.length}`);
const issues = validateLevels(LEVELS);
const errors = issues.filter((i) => i.severity === 'error');
check('全部关卡无 error', errors.length === 0, JSON.stringify(errors, null, 2));
const targetCounts = [8, 12, 14, 16, 18, 20, 22, 24, 26, 32];
LEVELS.forEach((level, i) => {
  const total = level.items.length + level.chores.length;
  eq(`第${level.index}关物品数（目标 ${targetCounts[i]}）`, total, targetCounts[i]);
});

for (const level of LEVELS) {
  const placed = new Set(level.items.map((i) => i.id));
  const cleaned = new Set(level.chores.map((c) => c.id));
  const ev = evaluate(level, { placed, cleaned });
  eq(`第${level.index}关全完成=三星`, ev.stars, 3);
  check(`第${level.index}关有 core 目标`, level.items.some((i) => i.tier === 'core'));
  // 每件物品至少一个合法落点，且落点互不重叠到无法摆放
  const anchors = level.items.flatMap((i) => i.anchors.map((a) => ({ id: i.id, x: a.x, y: a.y })));
  let minDist = Infinity;
  for (let i = 0; i < anchors.length; i += 1) {
    for (let j = i + 1; j < anchors.length; j += 1) {
      if (anchors[i].id === anchors[j].id) continue;
      minDist = Math.min(minDist, Math.hypot(anchors[i].x - anchors[j].x, anchors[i].y - anchors[j].y));
    }
  }
  check(`第${level.index}关落点分散（≥30px）`, minDist >= 30, `最近 ${minDist.toFixed(1)}px`);
}

// ---------------- 2. 星级逐级 ----------------
section('星级严格逐级');
const demo = demoLevel();
const empty = { placed: new Set<string>(), cleaned: new Set<string>() };
eq('全未完成=0星', evaluate(demo, empty).stars, 0);
eq('核心未完成=0星', evaluate(demo, { placed: new Set(['a']), cleaned: new Set(['t']) }).stars, 0);
eq('仅核心完成=1星', evaluate(demo, { placed: new Set(['a', 'b']), cleaned: new Set(['t']) }).stars, 1);
eq(
  '核心+主要=2星',
  evaluate(demo, { placed: new Set(['a', 'b', 'c']), cleaned: new Set(['t']) }).stars,
  2,
);
eq(
  '全部完成=3星',
  evaluate(demo, { placed: new Set(['a', 'b', 'c', 'd']), cleaned: new Set(['t']) }).stars,
  3,
);
check('剩余目标可列出', evaluate(demo, empty).remaining.length === 5);

// ---------------- 3. 校验器能抓到坏配置 ----------------
section('配置校验器');
const bad = defineLevel({
  id: '98',
  index: 2,
  name: '坏关卡',
  subtitle: 'bad',
  previewColor: C.pink,
  theme: { wall: C.pinkSoft, floor: C.woodLight, accent: C.pinkDeep, rug: C.pink },
  fixtures: [],
  items: [
    ['dup', '重复1', 80, 80, 'core', 'soft', C.pink, [[200, 400]], '提示'],
    ['dup', '重复2', 80, 80, 'core', 'soft', C.pink, [[600, 930]], '提示'],
    ['far', '越界', 80, 80, 'main', 'soft', C.pink, [[10, 10]], '提示'],
  ],
  chores: [['c1', '宠物区污渍', 'stain', 'core', 620, 900, 30, '提示']],
  containers: [{ id: 'box1', name: '小盒', capacity: 1, rect: [100, 100, 100, 100] }],
});
const badIssues = validateLevel(bad);
const codes = badIssues.filter((i) => i.severity === 'error').map((i) => i.code);
check('重复 ID 被捕获', codes.includes('duplicate-id'));
check('越界落点被捕获', codes.includes('anchor-outside'));
check('宠物区污渍被捕获', codes.includes('chore-in-pet-zone'));

// ---------------- 4. 提示系统 ----------------
section('提示系统');
const target = pickHintTarget(demo, empty);
eq('优先 core 目标', target?.id, 'a');
check('提示带台词', !!target?.hint);
const budget = new HintBudget(0);
const r1 = budget.request(1000, target);
eq('第一次提示展示', r1.status, 'shown');
eq('第一次提示为文字线索', r1.step, 1);
eq('剩余次数 2', r1.remaining, 2);
const quick = budget.request(1100, target);
eq('快速连点被拦截', quick.status, 'cooldown');
eq('连点不扣次数', budget.remaining, 2);
const r2 = budget.request(3000, target);
eq('第二次为区域高亮', r2.step, 2);
const r3 = budget.request(5000, target);
eq('第三次为轨迹演示', r3.step, 3);
eq('三次用尽', budget.remaining, 0);
const r4 = budget.request(9000, target);
eq('用尽后状态', r4.status, 'exhausted');
const full = new HintBudget(3);
eq('已用满', full.remaining, 0);
const emptyBudget = new HintBudget(0);
const noTarget = emptyBudget.request(1000, null);
eq('无目标状态', noTarget.status, 'empty');
eq('无目标不扣次数', emptyBudget.remaining, 3);

// ---------------- 5. 教程 ----------------
section('分步教程');
const runner = new TutorialRunner(LEVELS[0].tutorial, 0);
eq('教程首步', runner.current?.id, 't1');
runner.handle({ type: 'place', id: 'pillow' });
eq('不满足条件不推进', runner.current?.id, 't1');
runner.handle({ type: 'unbox' });
eq('开箱后推进', runner.current?.id, 't2');
runner.handle({ type: 'place', id: 'bear' });
eq('放错物品不推进', runner.current?.id, 't2');
runner.handle({ type: 'place', id: 'pillow' });
eq('放对后推进', runner.current?.id, 't3');
runner.handle({ type: 'clean', id: 'trash' });
check('教程完成', runner.done);
const skipRunner = new TutorialRunner(LEVELS[0].tutorial, 0);
skipRunner.skip();
check('可跳过教程', skipRunner.done && skipRunner.current === null);

// ---------------- 6. 存档 ----------------
section('存档系统');
const storage = createMemoryStorage();
const now = 1_700_000_000_000;
const s1 = new SaveSystem(storage, now);
check('初始解锁第 1 关', s1.isUnlocked(1) && !s1.isUnlocked(2));
const ch = s1.beginChallenge('01', 1, false, now);
check('生成独立 challengeId', /^ch_01_/.test(ch.challengeId));
eq('初始提示 3 次', ch.hintsUsed, 0);
s1.updateActive({
  placed: ['pillow', 'bear'],
  cleaned: ['trash'],
  staged: [{ id: 'book', x: 300, y: 1100 }],
  slots: { pillow: 0, bear: 0 },
  hintsUsed: 2,
  elapsedMs: 12345,
});
s1.markHintUsed();
const s2 = new SaveSystem(storage, now + 1000);
eq('刷新后挑战仍在', s2.data.active?.challengeId, ch.challengeId);
eq('刷新后提示次数保留（不恢复）', s2.data.active?.hintsUsed, 3);
eq('刷新后已归位保留', s2.data.active?.placed.length, 2);
eq('刷新后暂存位置保留', s2.data.active?.staged[0]?.id, 'book');
eq('刷新后落点索引保留', s2.data.active?.slots.bear, 0);
const restarted = s2.beginChallenge('01', 1, true, now + 2000);
check('重开生成新 challengeId', restarted.challengeId !== ch.challengeId);
eq('重开重置提示次数', restarted.hintsUsed, 0);
eq('重开清空已归位', restarted.placed.length, 0);

s2.finishChallenge('01', 1, 2, now + 3000);
eq('记录星级', s2.starsOf('01'), 2);
check('解锁第 2 关', s2.isUnlocked(2));
s2.finishChallenge('01', 1, 1, now + 4000);
eq('星级取最高', s2.starsOf('01'), 2);
eq('结算后清空挑战', s2.data.active, null);

s2.setSetting('sfx', false);
const s3 = new SaveSystem(storage, now + 5000);
eq('设置持久化', s3.data.settings.sfx, false);
s3.resetAll(now + 6000);
eq('重置后星级清空', s3.starsOf('01'), 0);

// 损坏恢复
const storage2 = createMemoryStorage();
const a = new SaveSystem(storage2, now);
a.finishChallenge('01', 1, 3, now);
a.finishChallenge('02', 2, 2, now + 100);
storage2.setItem('minihome.save.v2', '{"broken": true');
const recovered = new SaveSystem(storage2, now + 200);
check('损坏时给出恢复提示', !!recovered.notice);
check('损坏时回退备份仍有进度', recovered.starsOf('01') >= 1, JSON.stringify(recovered.data.levels));

// v1 迁移
const legacy = createMemoryStorage({
  'minihome.save.v1': JSON.stringify({ stars: { '01': 2 }, unlocked: 3 }),
});
const migrated = new SaveSystem(legacy, now);
eq('v1 迁移星级', migrated.starsOf('01'), 2);
eq('v1 迁移解锁', migrated.data.unlockedMax, 3);

// ---------------- 7. 宠物 ----------------
section('曾小咪状态机');
const brain = new PetBrain(0);
for (let t = 0; t <= 70_000; t += 5_000) brain.update({ dragging: false, now: t });
check('长时间空闲入睡', brain.sleeping && brain.mood === 'sleep');
const woken = brain.touch(80_000);
eq('点击后醒来', woken, 'wake');
check('唤醒后不再睡', !brain.sleeping);
brain.pet(81_000);
eq('抚摸撒娇', brain.mood, 'rub');
brain.canSpeak(81_500);
check('气泡冷却', brain.canSpeak(81_900) === false);
check('冷却结束后可说话', brain.canSpeak(95_000));
const brain2 = new PetBrain(0);
brain2.hint(100);
eq('提示动作', brain2.mood, 'hint');
brain2.cheer(200);
eq('庆祝动作', brain2.mood, 'cheer');
brain2.update({ dragging: true, now: 300 });
eq('拖拽时保持安静', brain2.mood, 'idle');
brain2.nap(400);
check('可进入睡眠', brain2.mood === 'sleep');
brain2.restInBed(500);
eq('进猫窝动画状态', brain2.mood, 'enter_bed');

// ---------------- 8. 暂存托盘排版 ----------------
section('暂存托盘排版');
const TRAY_W = 460;
const TRAY_H = 116;

const emptyTray = measureTray([], TRAY_W, TRAY_H);
eq('空托盘总宽', emptyTray.contentWidth, 0);
eq('空托盘不可滚动', emptyTray.maxScroll, 0);
eq('空托盘无偏移', emptyTray.offsets.length, 0);

const single = measureTray([{ w: 150, h: 90 }], TRAY_W, TRAY_H);
near('单件不缩放', trayScale(90, TRAY_H), 1);
near('单件宽度含呼吸位', trayItemWidth(150, 90, TRAY_H), 160);
near('单件居中偏移', single.offsets[0], 230);
eq('单件一屏放下', single.maxScroll, 0);

near('高物品等比缩小', trayScale(200, TRAY_H), 112 / 200);
near('缩小后宽度', trayItemWidth(150, 200, TRAY_H), 150 * 0.56 + 10);

// 第一关 7 件物品的真实尺寸
const level01Sizes = [
  { w: 150, h: 90 },
  { w: 110, h: 120 },
  { w: 76, h: 130 },
  { w: 56, h: 56 },
  { w: 110, h: 46 },
  { w: 90, h: 100 },
  { w: 100, h: 140 },
];
const seven = measureTray(level01Sizes, TRAY_W, TRAY_H);
check('7 件超出窗口', seven.maxScroll > 0, `maxScroll=${seven.maxScroll}`);
near(
  '最大滚动量公式',
  seven.maxScroll,
  seven.contentWidth + TRAY_PAD * 2 - TRAY_W,
);
let increasing = true;
for (let i = 1; i < seven.offsets.length; i += 1) {
  if (seven.offsets[i] <= seven.offsets[i - 1]) increasing = false;
}
check('物品中心严格递增', increasing);
let noOverlap = true;
for (let i = 1; i < seven.offsets.length; i += 1) {
  const halfPrev = (level01Sizes[i - 1].w * seven.scales[i - 1] + 10) / 2;
  const halfCurr = (level01Sizes[i].w * seven.scales[i] + 10) / 2;
  if (seven.offsets[i] - seven.offsets[i - 1] < halfPrev + halfCurr) noOverlap = false;
}
check('相邻物品不重叠', noOverlap);
check('至少留出规定间距', TRAY_GAP >= 12);

// 滚入可见区
const lastIndex = seven.offsets.length - 1;
const lastHalf = (level01Sizes[lastIndex].w * seven.scales[lastIndex] + 10) / 2;
const revealLast = scrollToReveal(seven.offsets[lastIndex], lastHalf, 0, TRAY_W);
check('末件自动滚入可见区', revealLast > 0, `scroll=${revealLast}`);
check('末件滚入后完整可见', seven.offsets[lastIndex] - revealLast + lastHalf <= TRAY_W - TRAY_PAD + 0.01);
const firstHalf = (level01Sizes[0].w * seven.scales[0] + 10) / 2;
const revealFirst = scrollToReveal(seven.offsets[0], firstHalf, seven.maxScroll, TRAY_W);
check('首件可滚回可见区', revealFirst < seven.maxScroll);
eq('已可见时滚动量不变', scrollToReveal(230, 80, 0, TRAY_W), 0);

// 命中开关
check('窗口内可见', isTrayVisible(300, 60, TRAY_W));
check('左边缘半露可见', isTrayVisible(20, 60, TRAY_W));
check('完全滚出左侧不可见', !isTrayVisible(-100, 60, TRAY_W));
check('完全滚出右侧不可见', !isTrayVisible(TRAY_W + 100, 60, TRAY_W));

// ---------------- 结果 ----------------
console.log(`\n通过 ${passed} 项，失败 ${failures.length} 项`);
if (failures.length > 0) {
  for (const f of failures) console.error(`  ✗ ${f}`);
  console.log('\n测试未全部通过');
  throw new Error(`${failures.length} 项测试失败`);
} else {
  console.log('全部通过 ✓');
}
