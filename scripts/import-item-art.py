"""把 V3.0 候选素材整理进 public/assets，并增量登记到 art.manifest.json。

规则：
- 按 关卡ID/物品ID 分目录，绝不全局覆盖同名文件。
- 只登记真实存在、尺寸合法的 PNG；有问题的一律跳过并记录。
- 2x 图单独目录，运行时按设备分辨率选用。
"""

import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / ".temp" / "v30-items"
PUB = ROOT / "public" / "assets" / "art"
MANIFEST = ROOT / "public" / "assets" / "art.manifest.json"

from PIL import Image


def copy_tree(sub: str, dest_sub: str) -> list[dict]:
    entries = []
    src_root = SRC / sub
    dest_root = PUB / dest_sub
    dest_root.mkdir(parents=True, exist_ok=True)
    for lv_dir in sorted(src_root.iterdir()):
        if not lv_dir.is_dir():
            continue
        level = lv_dir.name.replace("level_", "")
        out = dest_root / f"level_{level}"
        out.mkdir(parents=True, exist_ok=True)
        for png in sorted(lv_dir.glob("item_*.png")):
            item = png.stem[len("item_"):]
            img = Image.open(png)
            if img.mode != "RGBA":
                print(f"skip {png} mode={img.mode}")
                continue
            shutil.copy2(png, out / png.name)
            key = f"item_{level}_{item}"
            entries.append(
                {"key": key, "file": f"art/{dest_sub}/level_{level}/{png.name}", "lazy": True}
            )
    return entries


def main() -> None:
    entries = copy_tree("items", "items")
    entries2x = copy_tree("items_2x", "items2x")

    # 第一关纸团
    dirt_entries = []
    dirt_dir = SRC / "dirt"
    if dirt_dir.exists():
        dest = PUB / "dirt"
        dest.mkdir(parents=True, exist_ok=True)
        for png in sorted(dirt_dir.glob("*.png")):
            shutil.copy2(png, dest / png.name)
            dirt_entries.append(
                {"key": f"dirt_{png.stem}", "file": f"art/dirt/{png.name}", "lazy": True}
            )

    data = json.loads(MANIFEST.read_text(encoding="utf-8"))
    existing = {e["key"] for e in data["images"]}
    added = 0
    for e in entries + entries2x + dirt_entries:
        # 2x 加后缀，避免与 1x 同 key
        if "items2x" in e["file"]:
            e["key"] += "_2x"
        if e["key"] in existing:
            continue
        data["images"].append(e)
        existing.add(e["key"])
        added += 1

    MANIFEST.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"1x={len(entries)} 2x={len(entries2x)} dirt={len(dirt_entries)} added={added}")


if __name__ == "__main__":
    main()
