"""检查 V3.0 候选道具素材：尺寸、透明通道、内容边界、2x 一致性。

用法：python scripts/inspect-item-art.py [素材根目录]
输出：控制台表格 + .temp/v30-items/inspect.json
"""

import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(".temp/v30-items")


def edge_alpha(alpha) -> tuple[int, int]:
    """返回 (pixel with alpha>8 的数量, 半透明像素数量)。"""
    hist = alpha.histogram()
    solid = sum(hist[9:])
    semi = sum(hist[1:255])
    return solid, semi


def main() -> int:
    rows = []
    for p in sorted(ROOT.glob("items/level_*/*.png")):
        im = Image.open(p)
        rgba = im.convert("RGBA")
        a = rgba.getchannel("A")
        bbox = a.getbbox()
        w, h = im.size
        solid, semi = edge_alpha(a)
        pad = None
        if bbox:
            pad = (bbox[0], bbox[1], w - bbox[2], h - bbox[3])
        p2 = ROOT / "items_2x" / p.relative_to(ROOT / "items")
        size2 = Image.open(p2).size if p2.exists() else None
        rows.append(
            {
                "path": str(p.relative_to(ROOT)).replace("\\", "/"),
                "level": p.parent.name.replace("level_", ""),
                "id": p.stem.replace("item_", ""),
                "size": [w, h],
                "size2": list(size2) if size2 else None,
                "mode": im.mode,
                "bbox": list(bbox) if bbox else None,
                "pad": list(pad) if pad else None,
                "solid_pct": round(solid / (w * h) * 100, 2),
                "semi_pct": round(semi / (w * h) * 100, 2),
            }
        )

    bad = []
    for r in rows:
        w, h = r["size"]
        issues = []
        if r["mode"] != "RGBA":
            issues.append(f"mode={r['mode']}")
        if not r["bbox"]:
            issues.append("全透明")
        else:
            l, t, rr, b = r["pad"]
            if min(l, t, rr, b) >= max(w, h) * 0.18:
                issues.append(f"边距过大 {r['pad']}")
            if max(l, t, rr, b) == 0:
                issues.append("内容贴边（可能被裁切）")
        if r["size2"] and (r["size2"][0] < w or r["size2"][1] < h):
            issues.append(f"2x 尺寸更小 {r['size2']}")
        if issues:
            bad.append((r["path"], issues))

    print(f"总数 {len(rows)}")
    print(f"{'path':46s} {'size':11s} {'2x':11s} {'solid%':>7s} {'pad':>18s}")
    for r in rows:
        print(
            f"{r['path'][:46]:46s} {str(r['size']):11s} {str(r['size2']):11s} "
            f"{r['solid_pct']:7.1f} {str(r['pad']):>18s}"
        )
    print(f"\n可疑 {len(bad)} 条：")
    for path, issues in bad:
        print("  ", path, issues)

    out = ROOT / "inspect.json"
    out.write_text(json.dumps({"count": len(rows), "rows": rows, "suspect": bad}, ensure_ascii=False, indent=1), "utf-8")
    print(f"\n写出 {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
