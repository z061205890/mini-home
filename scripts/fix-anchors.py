"""只修「悬空 / 挂在墙上却无支撑」的锚点，其余保持 V1.0 已验证布局。"""

import re
import shutil
from pathlib import Path

# (关卡, 物品 id, 新全局坐标)
PATCH = [
    ("03", "bunny", (220, 808)),      # 床头板上方 → 床尾
    ("03", "plush", (320, 748)),      # 悬空 → 床头柜下方的地面
    ("03", "diffuser", (420, 780)),   # 墙面 → 地面
    ("03", "book", (470, 868)),       # 墙面 → 地面
    ("03", "spray", (500, 900)),      # 窗前 → 地面
    ("07", "frame", (580, 403)),      # 墙上 → 餐柜顶层
    ("07", "vase", (540, 428)),       # 吊灯下 → 餐柜中层
    ("07", "cupcake", (620, 428)),    # 墙上 → 餐柜中层
    ("07", "speaker", (620, 478)),    # 墙上 → 餐柜下层
    ("08", "dress", (205, 470)),      # 窗外 → 衣柜左格
    ("08", "coat", (205, 598)),       # 窗外 → 衣柜左下方
    ("08", "sunglass", (105, 538)),   # 窗帘上 → 左侧矮柜台面
]

ROW = re.compile(r"^\s*\['(?P<id>[A-Za-z0-9_]+)'(?P<body>.*)$")
ANCHOR = re.compile(r"\[\[\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\]\]")


def main() -> int:
    base = Path(__file__).resolve().parent.parent / "src" / "levels"
    by_level = {}
    for lid, iid, xy in PATCH:
        by_level.setdefault(lid, {})[iid] = xy
    for lid, want in by_level.items():
        path = base / f"level{lid}.ts"
        shutil.copyfile(path, path.with_suffix(".ts.bak"))
        lines = path.read_text(encoding="utf-8").splitlines(keepends=True)
        done = 0
        for i, line in enumerate(lines):
            m = ROW.match(line)
            if not m or m.group("id") not in want:
                continue
            iid = m.group("id")
            nx, ny = want[iid]
            new_line, n = ANCHOR.subn(f"[[{nx}, {ny}]]", line)
            if n:
                lines[i] = new_line
                done += 1
        path.write_text("".join(lines), encoding="utf-8")
        print(f"{lid}: {done}/{len(want)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
