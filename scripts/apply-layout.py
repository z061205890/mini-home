"""把 relayout.json 里的建议坐标写回 src/levels/levelXX.ts。

只替换每个物品元组末尾的 [[x, y]]，不动 id、尺寸、tier、颜色和文案。
"""

import json
import re
import shutil
import sys
from pathlib import Path

LEVELS = Path(__file__).resolve().parent.parent / "src" / "levels"
ROW = re.compile(r"^\s*\['(?P<id>[A-Za-z0-9_]+)'(?P<body>.*)$")
ANCHOR = re.compile(r"\[\[\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\]\]")


def main() -> int:
    here = Path(__file__).resolve().parent.parent
    data = json.loads((here / ".temp" / "v12-art" / "relayout.json").read_text(encoding="utf-8"))
    only = sys.argv[1:]
    total = 0
    for lid, rows in data.items():
        if only and lid not in only:
            continue
        path = LEVELS / f"level{lid}.ts"
        lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
        want = {r["id"]: r["to"] for r in rows if r["to"] != r["from"]}
        if not want:
            continue
        shutil.copyfile(path, path.with_suffix(".ts.bak"))
        hit = 0
        for i, line in enumerate(lines):
            m = ROW.match(line)
            if not m:
                continue
            iid = m.group("id")
            if iid not in want:
                continue
            nx, ny = want[iid]
            new_line, n = ANCHOR.subn(f"[[{nx}, {ny}]]", line)
            if n:
                lines[i] = new_line
                hit += 1
        path.write_text("".join(lines), encoding="utf-8")
        total += hit
        print(f"{lid}: 写入 {hit} 件（文件内有 {len(want)} 件待改）")
    print("合计", total)
    return 0


if __name__ == "__main__":
    sys.exit(main())
