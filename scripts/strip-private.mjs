// 构建后清理：用户原始概念图只用于本地对照，不进入公开产物。
// 对应 PROJECT_STATUS.md「私密素材不上传公开仓库与产物」的约束。
import { rm, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const PRIVATE_DIRS = [join(DIST, 'assets', 'original')];
const PRIVATE_HINTS = [/\.temp/i, /concept/i, /reference/i];

for (const dir of PRIVATE_DIRS) {
  if (existsSync(dir)) {
    await rm(dir, { recursive: true, force: true });
    console.log(`[strip-private] 已移除 ${dir}`);
  }
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full);
    } else if (PRIVATE_HINTS.some((re) => re.test(entry.name))) {
      await rm(full, { force: true });
      console.log(`[strip-private] 已移除可疑文件 ${full}`);
    }
  }
}

await walk(DIST);
console.log('[strip-private] 产物扫描完成');
