#!/usr/bin/env python3
"""
Generate crisp 16×16 Bedrock item icons for TikiMod (v0.6).

Lesson: inventory icons are tiny — design for silhouette first.
Minecraft reads `textures/item_texture.json` keys, then the PNG path.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "resource_packs" / "tikimod_rp" / "textures" / "items"
STAGE = ROOT / "working" / "art" / "items"
PREVIEW = ROOT / "working" / "previews"


def save(name: str, img: Image.Image):
    STAGE.mkdir(parents=True, exist_ok=True)
    PREVIEW.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    img = img.convert("RGBA")
    img.save(STAGE / f"{name}.png")
    img.save(OUT / f"{name}.png")
    img.resize((128, 128), Image.NEAREST).save(PREVIEW / f"{name}_x8.png")
    print(f"icon {name} ({(OUT / f'{name}.png').stat().st_size} B)")


def put(px, x, y, c):
    if 0 <= x < 16 and 0 <= y < 16:
        if len(c) == 3:
            px[x, y] = (*c, 255)
        else:
            px[x, y] = c


def tiki_mask():
    m = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = m.load()
    wood, wood_d, wood_l = (150, 100, 50), (100, 65, 30), (190, 140, 80)
    gold, eye, mouth = (220, 175, 55), (25, 15, 10), (40, 20, 12)
    for y in range(16):
        for x in range(16):
            cx, cy = x - 7.5, y - 7.5
            if (cx * cx) / (6.8**2) + (cy * cy) / (7.5**2) <= 1:
                n = ((x * 7 + y * 13) % 5) / 5.0
                c = wood_l if n > 0.7 else (wood_d if n < 0.25 else wood)
                if y <= 2:
                    c = gold
                put(px, x, y, c)
    for x, y in [(4, 5), (5, 5), (4, 6), (5, 6), (10, 5), (11, 5), (10, 6), (11, 6)]:
        put(px, x, y, eye)
    put(px, 5, 6, (255, 200, 80))
    put(px, 10, 6, (255, 200, 80))
    for y in range(7, 10):
        put(px, 7, y, wood_d)
        put(px, 8, y, wood_d)
    for x in range(5, 11):
        put(px, x, 11, mouth)
        put(px, x, 12, mouth)
    put(px, 2, 8, gold)
    put(px, 13, 8, gold)
    save("tiki_mask", m)


def grove_idol():
    g = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = g.load()
    body, body_l, body_d = (120, 80, 40), (160, 115, 60), (80, 50, 25)
    glow = (255, 180, 40)
    for y in range(13, 16):
        for x in range(4, 12):
            put(px, x, y, body_d)
    for y in range(5, 13):
        for x in range(5, 11):
            put(px, x, y, body_l if (x + y) % 3 == 0 else body)
    for y in range(1, 5):
        for x in range(5, 11):
            put(px, x, y, body_l)
    for x in range(5, 11):
        put(px, x, 1, glow)
    put(px, 6, 3, (20, 12, 8))
    put(px, 9, 3, (20, 12, 8))
    for y in range(7, 11):
        put(px, 3, y, body)
        put(px, 12, y, body)
    put(px, 7, 8, glow)
    put(px, 8, 8, glow)
    put(px, 7, 9, (255, 140, 30))
    put(px, 8, 9, (255, 140, 30))
    save("grove_idol", g)


def canopy_fruit():
    f = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = f.load()
    leaf, leaf_d = (50, 140, 55), (30, 100, 40)
    for x, y in [(7, 1), (8, 1), (6, 2), (7, 2), (8, 2), (9, 2), (7, 3), (8, 3)]:
        put(px, x, y, leaf)
    put(px, 5, 2, leaf_d)
    put(px, 10, 2, leaf_d)
    for y in range(3, 15):
        for x in range(2, 14):
            cx, cy = x - 7.5, y - 9
            if (cx * cx) / (5.2**2) + (cy * cy) / (5.5**2) <= 1:
                t = (y - 3) / 12.0
                r = int(255 - t * 40)
                g_ = int(190 - t * 80)
                b = int(40 + t * 10)
                if x <= 5 and y <= 8:
                    r, g_, b = min(255, r + 30), min(255, g_ + 25), min(255, b + 10)
                if x >= 10 and y >= 11:
                    r, g_, b = int(r * 0.75), int(g_ * 0.75), int(b * 0.75)
                if (x * 3 + y * 5) % 7 == 0:
                    r, g_, b = int(r * 0.9), int(g_ * 0.85), int(b * 0.8)
                put(px, x, y, (r, g_, b))
    save("canopy_fruit", f)


def grove_spear():
    s = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = s.load()
    wood, wood_d = (130, 90, 45), (90, 55, 28)
    leaf, tip = (55, 140, 60), (200, 200, 210)
    # diagonal spear bottom-left to top-right
    for i in range(14):
        x, y = 1 + i, 14 - i
        put(px, x, y, wood if i < 10 else tip)
        put(px, x, y - 1, wood_d if i < 10 else (160, 160, 175))
        if 5 <= i <= 8:
            put(px, x + 1, y, leaf)
            put(px, x - 1, y, leaf)
    # tip gleam
    put(px, 13, 1, (240, 240, 255))
    put(px, 14, 1, tip)
    put(px, 13, 2, tip)
    save("grove_spear", s)


def canopy_satchel():
    s = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = s.load()
    bag, bag_d, bag_l = (110, 75, 40), (70, 45, 22), (150, 110, 60)
    strap, accent = (80, 120, 55), (220, 160, 50)
    # straps
    for y in range(2, 8):
        put(px, 3, y, strap)
        put(px, 12, y, strap)
    put(px, 4, 2, strap)
    put(px, 11, 2, strap)
    # bag body
    for y in range(6, 14):
        for x in range(3, 13):
            c = bag_l if y == 6 else (bag_d if x in (3, 12) or y == 13 else bag)
            put(px, x, y, c)
    # flap
    for x in range(3, 13):
        put(px, x, 6, bag_d)
        put(px, x, 7, bag_l)
    # clasp
    put(px, 7, 8, accent)
    put(px, 8, 8, accent)
    put(px, 7, 9, accent)
    put(px, 8, 9, (180, 120, 30))
    # fruit peek
    put(px, 5, 10, (255, 140, 50))
    put(px, 10, 11, (80, 180, 70))
    save("canopy_satchel", s)


def vine_whip():
    w = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = w.load()
    vine, vine_l, leaf = (40, 110, 50), (70, 160, 70), (90, 190, 80)
    handle = (100, 70, 35)
    # handle bottom-left
    for y in range(11, 16):
        put(px, 2, y, handle)
        put(px, 3, y, handle)
    # curved vine
    path = [
        (3, 10),
        (4, 9),
        (5, 8),
        (6, 7),
        (7, 6),
        (8, 5),
        (9, 4),
        (10, 3),
        (11, 3),
        (12, 2),
        (13, 2),
        (14, 1),
    ]
    for i, (x, y) in enumerate(path):
        put(px, x, y, vine_l if i % 2 == 0 else vine)
        put(px, x, y + 1, vine)
    # leaf tip
    put(px, 14, 0, leaf)
    put(px, 15, 0, leaf)
    put(px, 15, 1, leaf)
    put(px, 13, 1, leaf)
    save("vine_whip", w)


def bark_greaves():
    g = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = g.load()
    wood, wood_d, wood_l = (138, 92, 46), (92, 58, 28), (176, 128, 72)
    vine, gold = (46, 118, 52), (214, 168, 52)
    for y in range(1, 15):
        for x in range(3, 13):
            if y <= 2 and 5 <= x <= 10:
                put(px, x, y, gold)
            elif x in (3, 4, 11, 12) or 5 <= x <= 10:
                n = ((x * 5 + y * 9) % 4)
                c = wood_l if n == 0 else (wood_d if n == 3 else wood)
                put(px, x, y, c)
    for x in range(5, 11):
        put(px, x, 7, (0, 0, 0, 0))
        put(px, x, 8, (0, 0, 0, 0))
    for y in range(3, 14):
        put(px, 3, y, vine)
        put(px, 12, y, vine)
    put(px, 4, 4, gold)
    put(px, 11, 4, gold)
    save("bark_greaves", g)


def root_sandals():
    s = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = s.load()
    leather, dark, vine = (118, 78, 42), (78, 48, 24), (50, 122, 54)
    for y in range(10, 15):
        for x in range(2, 7):
            put(px, x, y, leather if (x + y) % 3 else dark)
        for x in range(9, 14):
            put(px, x, y, leather if (x + y) % 3 else dark)
    for x in range(3, 6):
        put(px, x, 9, vine)
        put(px, x + 7, 9, vine)
    put(px, 4, 8, vine)
    put(px, 11, 8, vine)
    put(px, 2, 12, dark)
    put(px, 6, 14, dark)
    put(px, 9, 12, dark)
    put(px, 13, 14, dark)
    save("root_sandals", s)


def grove_drum():
    d = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = d.load()
    wood, wood_d, wood_l = (132, 86, 40), (88, 54, 24), (176, 124, 64)
    hide, hide_l = (196, 154, 92), (228, 196, 130)
    hoop, gold = (54, 34, 16), (220, 170, 50)
    for y in range(4, 14):
        for x in range(3, 13):
            cx, cy = x - 7.5, y - 8.5
            if (cx * cx) / (5.2**2) + (cy * cy) / (4.4**2) <= 1:
                if y <= 6:
                    put(px, x, y, hide_l if (x + y) % 4 == 0 else hide)
                else:
                    n = ((x * 5 + y * 9) % 5) / 5.0
                    put(px, x, y, wood_l if n > 0.7 else (wood_d if n < 0.25 else wood))
    for x in range(4, 12):
        put(px, x, 6, hoop)
        put(px, x, 12, hoop)
    put(px, 2, 8, gold)
    put(px, 13, 8, gold)
    put(px, 7, 5, (40, 24, 12))
    put(px, 8, 5, (40, 24, 12))
    save("grove_drum", d)


def incense_cone():
    c = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    px = c.load()
    resin, resin_l, resin_d = (168, 102, 42), (212, 150, 72), (110, 62, 24)
    gold, ash = (220, 170, 50), (70, 48, 32)
    for y in range(3, 15):
        w = max(1, int((y - 2) * 0.45))
        for x in range(8 - w, 8 + w + 1):
            n = ((x * 3 + y * 7) % 5) / 5.0
            put(px, x, y, resin_l if n > 0.7 else (resin_d if n < 0.25 else resin))
    put(px, 8, 2, gold)
    put(px, 8, 3, gold)
    put(px, 7, 14, ash)
    put(px, 8, 14, ash)
    put(px, 9, 14, ash)
    save("incense_cone", c)


def main():
    tiki_mask()
    grove_idol()
    canopy_fruit()
    grove_spear()
    canopy_satchel()
    vine_whip()
    bark_greaves()
    root_sandals()
    grove_drum()
    incense_cone()
    print("all item icons ready")


if __name__ == "__main__":
    main()
