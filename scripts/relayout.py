"""关卡物品锚点重排：优先保留原锚点，冲突的落到地面区按行装箱。

- 不改 ID、不改尺寸、不删目标，只平移坐标。
- 房间 680×732（全局 x20..700, y248..980），避开宠物区。
"""

import json
import sys
from pathlib import Path

ROOM = (20, 248, 700, 980)
PET = (540, 838, 700, 980)
GAP = 10
GROUND = (34, 520, 686, 976)  # 地面装箱区


def box(w, h, x, y):
    return (x - w / 2, y - h / 2, x + w / 2, y + h / 2)


def hit(a, b, gap=GAP):
    return (
        min(a[2], b[2]) - max(a[0], b[0]) + gap > 0
        and min(a[3], b[3]) - max(a[1], b[1]) + gap > 0
    )


def ok(w, h, x, y):
    x1, y1, x2, y2 = box(w, h, x, y)
    if x1 < ROOM[0] or x2 > ROOM[2] or y1 < ROOM[1] or y2 > ROOM[3]:
        return False
    if not (x2 <= PET[0] or x1 >= PET[2] or y2 <= PET[1] or y1 >= PET[3]):
        return False
    return True


def pack(items, placed_boxes):
    """把 items 按行装箱到 GROUND。返回 [(idx, x, y)]。"""
    area = sorted(range(len(items)), key=lambda i: -items[i]["h"])
    x = GROUND[0]
    y = GROUND[1]
    row_h = 0
    out = []
    for i in area:
        it = items[i]
        w, h = it["w"], it["h"]
        if x + w > GROUND[2]:
            x = GROUND[0]
            y += row_h + GAP
            row_h = 0
        cx, cy = x + w / 2, y + h / 2
        tries = 0
        while tries < 40:
            b = box(w, h, cx, cy)
            if cy + h / 2 <= GROUND[3] and ok(w, h, cx, cy) and not any(hit(b, o) for o in placed_boxes):
                break
            x += 12
            if x + w > GROUND[2]:
                x = GROUND[0]
                y += max(row_h, h) + GAP
                row_h = 0
            cx, cy = x + w / 2, y + h / 2
            tries += 1
        out.append((i, cx, cy))
        placed_boxes.append(box(w, h, cx, cy))
        x += w + GAP
        row_h = max(row_h, h)
    return out


def main() -> int:
    here = Path(__file__).resolve().parent.parent
    data = json.loads((here / ".temp" / "v12-art" / "levels.json").read_text(encoding="utf-8"))
    only = sys.argv[1:]
    report = {}
    for lv in data["levels"]:
        if only and lv["id"] not in only:
            continue
        items = lv["items"]
        keep = []
        keep_idx = []
        boxes = []
        pending = []
        for i, it in enumerate(items):
            a = it["anchors"][0]
            b = box(it["w"], it["h"], a["x"], a["y"])
            if ok(it["w"], it["h"], a["x"], a["y"]) and not any(hit(b, o) for o in boxes):
                keep_idx.append(i)
                boxes.append(b)
            else:
                pending.append(i)
        packed = pack([items[i] for i in pending], boxes)
        final = list(range(len(items)))
        for i in keep_idx:
            a = items[i]["anchors"][0]
            final[i] = (a["x"], a["y"])
        for (k, cx, cy) in packed:
            final[pending[k]] = (cx, cy)
        # 复检
        bad = 0
        for i in range(len(items)):
            for j in range(i + 1, len(items)):
                if hit(box(items[i]["w"], items[i]["h"], *final[i]), box(items[j]["w"], items[j]["h"], *final[j]), 0):
                    bad += 1
        report[lv["id"]] = [
            {
                "id": it["id"],
                "from": [round(it["anchors"][0]["x"]), round(it["anchors"][0]["y"])],
                "to": [round(final[i][0]), round(final[i][1])],
            }
            for i, it in enumerate(items)
        ]
        print(f"{lv['id']} 保留 {len(keep_idx)} 件 / 重排 {len(pending)} 件 / 残留重叠 {bad}")
    (here / ".temp" / "v12-art" / "relayout.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
