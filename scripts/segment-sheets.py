"""把道具拼版按连通域切成独立物品候选，并输出带编号的检查图。

用法: python scripts/segment-sheets.py
输出: .temp/v32-seg/<sheet>.json  与 <sheet>-check.png
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SHEETS = ROOT / ".temp" / "v31-art" / "02-道具原图"
OUT = ROOT / ".temp" / "v32-seg"
FONT = "C:/Windows/Fonts/msyhbd.ttc"
MIN_AREA = 600


def segment(path: Path) -> list[dict]:
    im = Image.open(path).convert("RGBA")
    arr = np.array(im)
    mask = arr[:, :, 3] > 24
    # 膨胀后再标号，让一张图里的多部件（餐盘+食物、花+盆）归到一起
    grown = ndimage.binary_dilation(mask, iterations=6)
    labels, count = ndimage.label(grown)
    boxes = []
    for i in range(1, count + 1):
        part = (labels == i) & mask
        area = int(part.sum())
        if area < MIN_AREA:
            continue
        ys, xs = np.where(part)
        x0, y0, x1, y1 = int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1
        boxes.append({"x": x0, "y": y0, "w": x1 - x0, "h": y1 - y0, "area": area})
    # 按行排序：y 相近的算同一行，再按 x
    boxes.sort(key=lambda b: (round(b["y"] / 90), b["x"]))
    for idx, b in enumerate(boxes):
        b["index"] = idx
    return boxes


def annotate(path: Path, boxes: list[dict], out: Path) -> None:
    im = Image.open(path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 252, 246, 255))
    bg.alpha_composite(im)
    d = ImageDraw.Draw(bg)
    f = ImageFont.truetype(FONT, 22)
    for b in boxes:
        d.rectangle([b["x"], b["y"], b["x"] + b["w"], b["y"] + b["h"]], outline=(220, 40, 90, 255), width=2)
        label = str(b["index"])
        tw = d.textlength(label, font=f)
        d.rectangle([b["x"], b["y"], b["x"] + tw + 10, b["y"] + 26], fill=(220, 40, 90, 235))
        d.text((b["x"] + 5, b["y"] + 1), label, font=f, fill=(255, 255, 255, 255))
    bg.convert("RGB").save(out, quality=88)


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    for path in sorted(SHEETS.glob("*.png")):
        boxes = segment(path)
        stem = path.stem
        (OUT / f"{stem}.json").write_text(json.dumps(boxes, ensure_ascii=False, indent=1), encoding="utf-8")
        annotate(path, boxes, OUT / f"{stem}-check.png")
        print(f"{stem}: {len(boxes)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
