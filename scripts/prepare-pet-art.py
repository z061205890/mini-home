"""从 ChatGPT 提供的曾小咪设定图裁切正式素材。

输入（只读）：.temp/v20-ui/MiniHome_UI_Xiaomi_Pack/
输出：public/assets/art/pet/*.png

- pet_idle.png：A 图坐姿全身（已由 rembg 去背），272×300 透明画布，等比居中。
- pet_wait / happy / confused / content / wink / sleep：C 图表情宫格，256×256。

不重绘任何内容，只做裁切、去边、缩放。
"""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

BASE = Path(__file__).resolve().parent.parent
SRC = BASE / ".temp" / "v20-ui" / "MiniHome_UI_Xiaomi_Pack"
WORK = BASE / ".temp" / "v20-ui"
OUT = BASE / "public" / "assets" / "art" / "pet"

# C 图表情格坐标（原图 1448x1086）。下界避开每格下方的中文标签，
# 右界避开格子外侧的爱心/星星装饰；「香甜小睡」的 Zzz 属于睡意表现，保留。
FACES = {
    "pet_wait": (1052, 86, 1214, 240),
    "pet_happy": (1257, 86, 1419, 240),
    "pet_confused": (1052, 293, 1214, 452),
    "pet_content": (1257, 293, 1419, 452),
    "pet_wink": (1052, 501, 1214, 660),
    "pet_sleep": (1257, 501, 1419, 660),
}


def clean_alpha(img: Image.Image, erode: int = 1) -> Image.Image:
    """去掉抠图残留的半透明灰边，再轻微羽化。"""
    img = img.convert("RGBA")
    r, g, b, a = img.split()
    if erode > 0:
        a = a.filter(ImageFilter.MinFilter(erode * 2 + 1))
    a = a.filter(ImageFilter.GaussianBlur(0.8))
    a = a.point(lambda v: 0 if v < 24 else v)
    return Image.merge("RGBA", (r, g, b, a))


def build_idle() -> None:
    src = WORK / "cut-a-wide.png"
    img = clean_alpha(Image.open(src))
    bbox = img.getbbox()
    if bbox:
        pad = 4
        img = img.crop(
            (
                max(0, bbox[0] - pad),
                max(0, bbox[1] - pad),
                min(img.width, bbox[2] + pad),
                min(img.height, bbox[3] + pad),
            )
        )
    target = (272, 300)
    scale = min(target[0] / img.width, target[1] / img.height)
    size = (max(1, round(img.width * scale)), max(1, round(img.height * scale)))
    img = img.resize(size, Image.LANCZOS)
    canvas = Image.new("RGBA", target, (0, 0, 0, 0))
    canvas.paste(img, ((target[0] - size[0]) // 2, (target[1] - size[1]) // 2), img)
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / "pet_idle.png"
    canvas.save(path, optimize=True)
    print("pet_idle.png", canvas.size, path.stat().st_size)


def build_faces() -> None:
    src = Image.open(SRC / "04_Xiaomi_Character_Option_C.png").convert("RGB")
    OUT.mkdir(parents=True, exist_ok=True)
    size = 256
    for key, box in FACES.items():
        cell = src.crop(box)
        inner = int(size * 0.84)
        w = inner
        h = max(1, round(cell.height * inner / cell.width))
        cell = cell.resize((w, h), Image.LANCZOS)
        canvas = Image.new("RGB", (size, size), (250, 240, 231))
        canvas.paste(cell, ((size - w) // 2, (size - h) // 2))
        canvas = canvas.convert("RGBA")
        # 圆形遮罩：四角的爱心/星星等装饰自然被裁掉
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
        canvas.putalpha(mask)
        # 外侧再补一圈白边，贴在花背景上也干净
        ring = ImageDraw.Draw(canvas)
        ring.ellipse((3, 3, size - 4, size - 4), outline=(255, 255, 255, 235), width=7)
        path = OUT / f"{key}.png"
        canvas.save(path, optimize=True)
        print(key, path.stat().st_size)


if __name__ == "__main__":
    build_idle()
    build_faces()
