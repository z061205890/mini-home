"""把 ChatGPT 提供的房间候选原画处理成游戏可用资源。

用法（在项目根目录）：
    python scripts/prepare-room-art.py <候选图目录> [--out public/assets/art]

处理规则（不重绘、不拉伸、不改变内容）：
- 原图 1209x1301 RGB → 等比缩放到高 1464（宽 1360），零裁边。
- 输出 1360x1464 JPEG，质量 90，4:4:4 无色度抽样，渐进式。
- 同时校验 art_index.json 里的 sha256 与 source_size，不一致就报错退出。
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

from PIL import Image

TARGET_W, TARGET_H = 1360, 1464
JPEG_QUALITY = 90


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def convert_one(src: Path, dst: Path) -> dict:
    im = Image.open(src)
    if im.mode != "RGB":
        im = im.convert("RGB")
    src_size = im.size

    # 等比缩放：以高度为准，宽度四舍五入；比例差异小于 1px 就不裁边
    scaled_w = round(src_size[0] * TARGET_H / src_size[1])
    im = im.resize((scaled_w, TARGET_H), Image.LANCZOS)

    cropped = 0
    if scaled_w > TARGET_W:
        left = (scaled_w - TARGET_W) // 2
        im = im.crop((left, 0, left + TARGET_W, TARGET_H))
        cropped = scaled_w - TARGET_W
    elif scaled_w < TARGET_W:
        # 理论上不会发生；宁可报错也不拉伸
        raise SystemExit(f"{src.name}: 等比缩放后宽度 {scaled_w} < {TARGET_W}，拒绝拉伸")

    dst.parent.mkdir(parents=True, exist_ok=True)
    im.save(dst, "JPEG", quality=JPEG_QUALITY, subsampling=0, optimize=True, progressive=True)
    return {
        "source_size": list(src_size),
        "scaled_width": scaled_w,
        "cropped_px": cropped,
        "output_size": list(im.size),
        "bytes": dst.stat().st_size,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("src", help="candidates 目录")
    ap.add_argument("--out", default="public/assets/art")
    ap.add_argument("--index", default=None, help="art_index.json 路径，默认在 src 上一级")
    args = ap.parse_args()

    src_dir = Path(args.src)
    out_dir = Path(args.out)
    index_path = Path(args.index) if args.index else src_dir.parent / "art_index.json"

    expected: dict[str, dict] = {}
    if index_path.exists():
        data = json.loads(index_path.read_text(encoding="utf-8"))
        for entry in data.get("images", []):
            expected[Path(entry["file"]).name] = entry
    else:
        print(f"[warn] 找不到 {index_path}，跳过哈希校验")

    if not src_dir.is_dir():
        print(f"[error] 目录不存在: {src_dir}")
        return 2

    files = sorted(src_dir.glob("room_*.png"))
    if not files:
        print(f"[error] {src_dir} 里没有 room_*.png")
        return 2

    report = []
    for src in files:
        exp = expected.get(src.name)
        digest = sha256_of(src)
        if exp:
            if exp.get("sha256") and exp["sha256"] != digest:
                print(f"[error] {src.name} 哈希不匹配，拒绝处理")
                return 3
            with Image.open(src) as probe:
                if list(probe.size) != list(exp["source_size"]):
                    print(f"[error] {src.name} 尺寸 {probe.size} 与清单 {exp['source_size']} 不符")
                    return 3
            level = exp.get("level", "")
            key = exp.get("key", src.stem)
        else:
            level, key = "", src.stem

        dst = out_dir / f"{src.stem}.jpg"
        info = convert_one(src, dst)
        info.update({"file": src.name, "key": key, "level": level, "sha256": digest})
        report.append(info)
        print(
            f"{src.name} {info['source_size']} -> {info['output_size']} "
            f"({info['bytes'] / 1024:.0f}KB, 裁边{info['cropped_px']}px) {level}"
        )

    total = sum(r["bytes"] for r in report)
    print(f"\n共 {len(report)} 张，合计 {total / 1024 / 1024:.2f}MB，输出到 {out_dir}")
    (out_dir / "conversion-report.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
