import { LEVELS } from '../levels/index.ts';
import { validateLevels } from '../systems/LevelValidator.ts';

const issues = validateLevels(LEVELS);
const errors = issues.filter((i) => i.severity === 'error');
const warns = issues.filter((i) => i.severity === 'warn');

console.log('关卡数量：', LEVELS.length);
for (const level of LEVELS) {
  console.log(
    `  第${String(level.index).padStart(2, '0')}关 ${level.name}｜物品 ${level.items.length} + 清洁 ${level.chores.length}`,
  );
}
console.log(`\n校验结果：${errors.length} 错误 / ${warns.length} 警告`);
for (const issue of issues) {
  console.log(`  [${issue.severity}] ${issue.levelId} ${issue.code}: ${issue.message}`);
}

if (errors.length > 0) {
  throw new Error(`关卡配置存在 ${errors.length} 个错误`);
}
