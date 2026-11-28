"""从 UI 设定图重新抠出曾小咪全身立绘（取最大连通域，去掉标题文字与装饰）。"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from rembg import remove
from scipy import ndimage

HERE = Path(__file__).resolve().parent.parent
SRC = HERE / ".temp" / "v20-ui" / "MiniHome_UI_Xiaomi_Pack" / "02_Xiaomi_Character_Option_A.png"
OUT = HERE / "public" / "assets" / "art" / "pet"


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    src = Image.open(SRC).convert("RGB")
    print("src", src.size)

    cut = remove(src, alpha_matting=False).convert("RGBA")
    arr = np.array(cut)
    alpha = arr[:, :, 3]

    solid = (alpha > 40).astype(np.uint8)
    labels, n = ndimage.label(solid)
    if n == 0:
        print("no foreground")
        return 1
    sizes = ndimage.sum(solid, labels, range(1, n + 1))
    keep = int(np.argmax(sizes)) + 1
    print("components", n, "keep", keep, "size", int(sizes[keep - 1]))

    mask = (labels == keep).astype(np.uint8)
    # 轻微闭运算，把胡须等细小断裂接回主体
    mask = ndimage.binary_closing(mask, structure=np.ones((5, 5)), iterations=2).astype(np.uint8)
    arr[:, :, 3] = (alpha * mask).astype(np.uint8)
    cut = Image.fromarray(arr, "RGBA")

    bbox = cut.getbbox()
    print("bbox", bbox)
    cut = cut.crop(bbox)

    # 清理半透明毛边
    a = cut.split()[3]
    a = a.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.7))
    a = a.point(lambda v: 0 if v < 22 else v)
    cut.putalpha(a)

    # 等比缩到高 320（首页大图 2 倍留白）
    h = 320
    w = round(cut.width * h / cut.height)
    cut = cut.resize((w, h), Image.LANCZOS)
    cut.save(OUT / "pet_idle_big.png")
    print("saved", OUT / "pet_idle_big.png", cut.size)

    # 验收图：浅灰 + 深灰双背景
    chk = Image.new("RGB", (cut.width * 2 + 30, cut.height + 20), (255, 255, 255))
    for i, bg in enumerate([(250, 246, 240), (40, 40, 46)]):
        plate = Image.new("RGB", (cut.width, cut.height), bg)
        plate.paste(cut, (0, 0), cut)
        chk.paste(plate, (i * (cut.width + 30) + 10, 10))
    chk.save(HERE / ".temp" / "v20-ui" / "check-big.png")
    return 0


if __name__ == "__main__":
    sys.exit(main())
