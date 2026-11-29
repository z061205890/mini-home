"""按连通域分割结果批量裁切道具拼版，输出 1x/2x 并登记到 manifest 与点击区表。

映射表: .temp/v32-seg/cut-map.json
{
  "09": { "0": "pot1", "1": "succulent" },
  ...
}
索引对应 segment-sheets.py 生成的编号。
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SEG = ROOT / ".temp" / "v32-seg"
SHEETS = ROOT / ".temp" / "v31-art" / "02-道具原图"
ART = ROOT / "public" / "assets"
MANIFEST = ART / "art.manifest.json"
BOUNDS = ART / "art" / "item-bounds.json"
LEVELS = ROOT / ".temp" / "v30-items" / "levels-latest.json"

PAD = 2


def target_size(level_id: str, item_id: str) -> tuple[int, int] | None:
    data = json.loads(LEVELS.read_text(encoding="utf-8"))
    lv = next((l for l in data["levels"] if l["id"] == level_id), None)
    if not lv:
        return None
    it = next((i for i in lv["items"] if i["id"] == item_id), None)
    return (it["w"], it["h"]) if it else None


def fit(img: Image.Image, tw: int, th: int) -> Image.Image:
    """等比缩放后居中放进 tw×th 透明画布，不拉伸。"""
    sw, sh = img.size
    scale = min((tw - PAD * 2) / sw, (th - PAD * 2) / sh)
    nw, nh = max(1, round(sw * scale)), max(1, round(sh * scale))
    resized = img.resize((nw, nh), Image.LANCZOS)
    canvas = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    canvas.alpha_composite(resized, ((tw - nw) // 2, (th - nh) // 2))
    return canvas


def alpha_pad(img: Image.Image) -> list[int]:
    a = np.array(img)[:, :, 3]
    ys, xs = np.where(a > 8)
    if len(xs) == 0:
        return [0, 0, 0, 0]
    h, w = a.shape
    return [int(xs.min()), int(ys.min()), int(w - 1 - xs.max()), int(h - 1 - ys.max())]


def main() -> int:
    cut_map = json.loads((SEG / "cut-map.json").read_text(encoding="utf-8"))
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    bounds = json.loads(BOUNDS.read_text(encoding="utf-8"))
    have = {(e.get("key"), e.get("file")) for e in manifest.get("images", [])}
    keys = {e.get("key") for e in manifest.get("images", [])}

    added, skipped = [], []
    for level_id, spec in sorted(cut_map.items()):
        sheet_prefix = f"level_{level_id}_"
        sheet_path = next((p for p in SHEETS.glob("*.png") if p.name.startswith(sheet_prefix)), None)
        boxes_path = next((p for p in SEG.glob("*.json") if p.name.startswith(sheet_prefix)), None)
        if not sheet_path or not boxes_path:
            print(f"[跳过] {level_id} 找不到拼版或分割数据")
            continue
        boxes = json.loads(boxes_path.read_text(encoding="utf-8"))
        sheet = Image.open(sheet_path).convert("RGBA")
        for idx_str, item_id in spec.items():
            # "03/bunny" 显式指定关卡（拼版跨关时用）；"3+4" 表示合并多个编号
            lv_out, id_out = item_id.split("/", 1) if "/" in item_id else (level_id, item_id)
            idxs = [int(x) for x in idx_str.split("+")]
            if any(i >= len(boxes) for i in idxs):
                skipped.append((lv_out, id_out, "编号越界"))
                continue
            size = target_size(lv_out, id_out)
            if not size:
                skipped.append((lv_out, id_out, "关卡定义里没有该物品"))
                continue
            x0 = min(boxes[i]["x"] for i in idxs)
            y0 = min(boxes[i]["y"] for i in idxs)
            x1 = max(boxes[i]["x"] + boxes[i]["w"] for i in idxs)
            y1 = max(boxes[i]["y"] + boxes[i]["h"] for i in idxs)
            crop = sheet.crop((x0, y0, x1, y1))
            tw, th = size
            one = fit(crop, tw, th)
            two = fit(crop, tw * 2, th * 2)

            d1 = ART / "art" / "items" / f"level_{lv_out}"
            d2 = ART / "art" / "items2x" / f"level_{lv_out}"
            d1.mkdir(parents=True, exist_ok=True)
            d2.mkdir(parents=True, exist_ok=True)
            one.save(d1 / f"item_{id_out}.png")
            two.save(d2 / f"item_{id_out}.png")

            key = f"item_{lv_out}_{id_out}"
            rel1 = f"art/items/level_{lv_out}/item_{id_out}.png"
            rel2 = f"art/items2x/level_{lv_out}/item_{id_out}.png"
            for k, f, lazy in ((key, rel1, True), (f"{key}_2x", rel2, True)):
                if k not in keys:
                    manifest.setdefault("images", []).append({"key": k, "file": f, "lazy": lazy})
                    keys.add(k)
            bounds.setdefault(lv_out, {})[id_out] = alpha_pad(one)
            added.append(f"{lv_out}/{id_out}")

    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    BOUNDS.write_text(json.dumps(bounds, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"新增 {len(added)} 件: {', '.join(added)}")
    if skipped:
        print("跳过:", skipped)
    print(f"manifest 共 {len(manifest.get('images', []))} 条")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
