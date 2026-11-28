"""生成房间背景 + 网格 + 现有锚点/家具 的校准叠加图。

用法： python scripts/room-overlay.py <背景目录> <关号> [<关号> ...]
输出到 .temp/v12-art/overlay/<level>.png
"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOM_X, ROOM_Y = 20, 248
FONT = "C:/Windows/Fonts/msyhbd.ttc"
FONT_S = "C:/Windows/Fonts/msyh.ttc"


def load_level(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> int:
    bg_dir = Path(sys.argv[1])
    ids = sys.argv[2:]
    here = Path(__file__).resolve().parent.parent
    levels_json = here / ".temp" / "v12-art" / "levels.json"
    data = json.loads(levels_json.read_text(encoding="utf-8"))
    out_dir = here / ".temp" / "v12-art" / "overlay"
    out_dir.mkdir(parents=True, exist_ok=True)

    f = ImageFont.truetype(FONT, 13)
    fs = ImageFont.truetype(FONT_S, 11)

    for lid in ids:
        lv = next(l for l in data["levels"] if l["id"] == lid)
        src = bg_dir / f"room_{lid}.jpg"
        im = Image.open(src).convert("RGB").resize((680, 732), Image.LANCZOS)
        d = ImageDraw.Draw(im, "RGBA")
        for x in range(0, 681, 50):
            d.line([(x, 0), (x, 732)], fill=(0, 110, 255, 55), width=1)
            d.text((x + 1, 1), str(x), font=fs, fill=(0, 80, 210, 220))
        for y in range(0, 733, 50):
            d.line([(0, y), (680, y)], fill=(0, 110, 255, 55), width=1)
            d.text((1, y + 1), str(y), font=fs, fill=(0, 80, 210, 220))

        for fx in lv.get("fixtures", []):
            lx, ly = fx["x"] - ROOM_X, fx["y"] - ROOM_Y
            d.rectangle([lx, ly, lx + fx["w"], ly + fx["h"]], outline=(255, 0, 200, 190), width=2)
            d.text((lx + 2, ly + 1), fx["name"].split("（")[0], font=fs, fill=(220, 0, 170, 255))

        for it in lv.get("items", []):
            for a in it.get("anchors", [])[:1]:
                lx, ly = a["x"] - ROOM_X, a["y"] - ROOM_Y
                d.rectangle([lx - it["w"] / 2, ly - it["h"] / 2, lx + it["w"] / 2, ly + it["h"] / 2],
                            outline=(230, 0, 0, 150), width=1)
                d.ellipse([lx - 4, ly - 4, lx + 4, ly + 4], fill=(230, 0, 0, 220))
                d.text((lx + 5, ly - 6), it["name"], font=fs, fill=(190, 0, 0, 255))

        for ch in lv.get("chores", []):
            lx, ly = ch["x"] - ROOM_X, ch["y"] - ROOM_Y
            d.ellipse([lx - ch["r"], ly - ch["r"], lx + ch["r"], ly + ch["r"]],
                      outline=(255, 140, 0, 230), width=2)

        p = lv["pet"]
        px, py = p["x"] - ROOM_X, p["y"] - ROOM_Y
        d.rectangle([px - 75, py - 85, px + 75, py + 85], outline=(120, 0, 255, 200), width=2)
        d.text((px - 70, py - 100), "曾小咪", font=f, fill=(110, 0, 235, 255))

        im.save(out_dir / f"{lid}.png")
        print(out_dir / f"{lid}.png")
    return 0


if __name__ == "__main__":
    sys.exit(main())
