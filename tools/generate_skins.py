#!/usr/bin/env python3
"""Generate UV-correct 64x64 Tiki NPC skins for geometry.tiki_body (v0.5).

UV map (64x64):
  Head cube 8x8x8 @ [0,0]  — standard box unwrap (front at 8,8 size 8x8)
  Head overlay @ [32,0]    — optional crown/mask layer
  Body 8x12x4 @ [16,16]
  Arm0 3x12x3 @ [40,16]
  Arm1 3x12x3 @ [40,32]
  Leg0 3x6x3  @ [0,16]
  Leg1 3x6x3  @ [0,32]
"""
from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "resource_packs" / "tikimod_rp" / "textures" / "entity"
STAGE = ROOT / "working" / "art" / "skins"
PREVIEW = ROOT / "working" / "previews"

# --- Box UV helpers (Minecraft-style cube unwrap) ---
# For a cube of size (w,h,d) placed at uv (u,v):
#   top:    (u+d, v)         size w x d
#   bottom: (u+d+w, v)       size w x d
#   right:  (u, v+d)         size d x h
#   front:  (u+d, v+d)       size w x h
#   left:   (u+d+w, v+d)     size d x h
#   back:   (u+d+w+d, v+d)   size w x h


def clamp_rgb(c):
    return tuple(max(0, min(255, int(x))) for x in c)


def mix(a, b, t):
    return clamp_rgb(tuple(a[i] + (b[i] - a[i]) * t for i in range(3)))


def shade(c, f):
    return clamp_rgb((c[0] * f, c[1] * f, c[2] * f))


def noise(x, y, seed):
    n = math.sin((x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453)
    return n - math.floor(n)


def wood_pixel(base, accent, x, y, seed, grain=0.12):
    n = noise(x, y, seed)
    n2 = noise(x * 0.5, y * 2.0, seed + 3)
    grain_line = 0.08 * math.sin(y * 0.7 + n2 * 3)
    t = (n - 0.5) * grain + grain_line
    # slight vertical bark bands
    band = 0.04 * math.sin(x * 1.3 + seed)
    t += band
    if t >= 0:
        return mix(base, accent, min(1.0, t * 2))
    return mix(base, shade(base, 0.55), min(1.0, -t * 2))


def fill_rect(img, x0, y0, w, h, color_fn):
    px = img.load()
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            if 0 <= x < 64 and 0 <= y < 64:
                c = color_fn(x, y)
                if len(c) == 3:
                    px[x, y] = (*c, 255)
                else:
                    px[x, y] = c


def fill_cube(img, u, v, w, h, d, color_fn, face_tint=None):
    """Paint full box unwrap for a cube."""
    face_tint = face_tint or {}

    def paint(x0, y0, ww, hh, face):
        tint = face_tint.get(face, 1.0)

        def fn(x, y):
            c = color_fn(x, y)
            if tint != 1.0:
                c = shade(c, tint)
            return c

        fill_rect(img, x0, y0, ww, hh, fn)

    # top, bottom
    paint(u + d, v, w, d, "top")
    paint(u + d + w, v, w, d, "bottom")
    # right, front, left, back
    paint(u, v + d, d, h, "right")
    paint(u + d, v + d, w, h, "front")
    paint(u + d + w, v + d, d, h, "left")
    paint(u + d + w + d, v + d, w, h, "back")


def put(img, x, y, color, a=255):
    if 0 <= x < 64 and 0 <= y < 64:
        img.putpixel((x, y), (*clamp_rgb(color[:3]), a))


def draw_face(img, u, v, w, h, d, palette, role):
    """Carved tiki face on head front face."""
    fx = u + d  # front left
    fy = v + d  # front top
    eyes = palette["eyes"]
    mouth = palette["mouth"]
    accent = palette["accent"]
    glow = palette.get("glow")

    # brow ridge
    for x in range(fx + 1, fx + w - 1):
        put(img, x, fy + 2, shade(palette["base"], 0.65))

    # eyes — two carved sockets
    eye_y = fy + 3
    put(img, fx + 2, eye_y, shade(palette["base"], 0.35))
    put(img, fx + 5, eye_y, shade(palette["base"], 0.35))
    put(img, fx + 2, eye_y + 1, eyes)
    put(img, fx + 5, eye_y + 1, eyes)
    if glow:
        put(img, fx + 2, eye_y + 1, glow)
        put(img, fx + 5, eye_y + 1, glow)

    # nose ridge
    put(img, fx + 3, fy + 4, shade(palette["base"], 0.75))
    put(img, fx + 4, fy + 4, shade(palette["base"], 0.75))
    put(img, fx + 3, fy + 5, shade(palette["base"], 0.7))
    put(img, fx + 4, fy + 5, shade(palette["base"], 0.7))

    # mouth — open carved oval
    for x in range(fx + 2, fx + 6):
        put(img, x, fy + 6, mouth)
    put(img, fx + 2, fy + 5, shade(mouth, 1.2))
    put(img, fx + 5, fy + 5, shade(mouth, 1.2))

    # role face accent mark
    if role == "chief":
        # crown band on forehead
        for x in range(fx, fx + w):
            put(img, x, fy + 1, accent)
        put(img, fx + 3, fy, accent)
        put(img, fx + 4, fy, accent)
    elif role == "warrior":
        # cheek slash marks
        put(img, fx + 1, fy + 4, accent)
        put(img, fx + 6, fy + 4, accent)
    elif role == "guard":
        # solid brow plate
        for x in range(fx + 1, fx + 7):
            put(img, x, fy + 1, accent)
            put(img, x, fy + 2, shade(accent, 0.85))
    elif role == "shaman":
        # third eye / rune
        put(img, fx + 3, fy + 1, glow or accent)
        put(img, fx + 4, fy + 1, glow or accent)
        put(img, fx + 3, fy + 2, accent)
        put(img, fx + 4, fy + 2, accent)
    elif role == "scout":
        # leaf cheek
        put(img, fx + 1, fy + 5, accent)
        put(img, fx + 6, fy + 3, accent)
    elif role == "gatherer":
        # fruit blush
        put(img, fx + 1, fy + 4, accent)
        put(img, fx + 6, fy + 4, accent)
    elif role == "villager":
        # simple friendly smile boost
        put(img, fx + 3, fy + 6, shade(mouth, 1.3))
        put(img, fx + 4, fy + 6, shade(mouth, 1.3))
    elif role in ("host", "host_moss", "host_ember"):
        # warm smile dots
        put(img, fx + 1, fy + 5, accent)
        put(img, fx + 6, fy + 5, accent)


def draw_body_accents(img, u, v, w, h, d, palette, role):
    fx = u + d
    fy = v + d
    accent = palette["accent"]
    base = palette["base"]
    # torso wood grain already filled; paint role kit
    if role == "chief":
        # sash + amulet
        for x in range(fx, fx + w):
            put(img, x, fy + 3, accent)
            put(img, x, fy + 4, shade(accent, 0.8))
        put(img, fx + 3, fy + 5, palette.get("glow", accent))
        put(img, fx + 4, fy + 5, palette.get("glow", accent))
        put(img, fx + 3, fy + 6, shade(accent, 0.9))
        put(img, fx + 4, fy + 6, shade(accent, 0.9))
    elif role == "warrior":
        # chest strap / armor plate
        for y in range(fy + 2, fy + 9):
            put(img, fx + 1, y, shade(accent, 0.75))
            put(img, fx + 6, y, shade(accent, 0.75))
        for x in range(fx + 2, fx + 6):
            put(img, x, fy + 4, accent)
            put(img, x, fy + 5, shade(accent, 0.85))
    elif role == "guard":
        # full plate-ish band
        for y in range(fy + 1, fy + 10):
            for x in range(fx + 1, fx + 7):
                if (x + y) % 2 == 0:
                    put(img, x, y, shade(accent, 0.7))
        for x in range(fx, fx + w):
            put(img, x, fy + 2, accent)
    elif role == "shaman":
        # vine swirls / mystic marks
        for i, (dx, dy) in enumerate([(1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 7)]):
            put(img, fx + dx, fy + dy, palette.get("glow", accent) if i % 2 else accent)
        put(img, fx + 3, fy + 8, accent)
        put(img, fx + 4, fy + 8, accent)
    elif role == "scout":
        # bandolier diagonal
        for i in range(8):
            put(img, fx + i, fy + 1 + i, accent if i < w else base)
            if i + 1 < w:
                put(img, fx + i, fy + 2 + i, shade(accent, 0.8))
    elif role == "gatherer":
        # basket strap + leaf
        for x in range(fx, fx + w):
            put(img, x, fy + 6, accent)
        put(img, fx + 2, fy + 3, palette.get("glow", accent))
        put(img, fx + 5, fy + 3, palette.get("glow", accent))
        put(img, fx + 3, fy + 2, shade(accent, 1.1))
        put(img, fx + 4, fy + 2, shade(accent, 1.1))
    elif role == "villager":
        # apron / craft sash
        for x in range(fx + 1, fx + 7):
            put(img, x, fy + 7, accent)
            put(img, x, fy + 8, shade(accent, 0.85))
            put(img, x, fy + 9, shade(accent, 0.75))
    elif role == "host":
        # welcome beads
        for x in range(fx + 1, fx + 7):
            put(img, x, fy + 2, accent if x % 2 else shade(accent, 0.7))
    elif role == "host_moss":
        for y in range(fy + 1, fy + 11, 2):
            put(img, fx + (y % 3) + 1, y, accent)
            put(img, fx + (y % 3) + 3, y, shade(accent, 0.9))
    elif role == "host_ember":
        for y in range(fy + 2, fy + 10):
            put(img, fx + 3, y, palette.get("glow", accent))
            put(img, fx + 4, y, shade(palette.get("glow", accent), 0.85))


def draw_overlay_head(img, palette, role):
    """Optional second layer at [32,0] for crown/mask fringe (inflate cube)."""
    u, v, w, h, d = 32, 0, 8, 8, 8
    accent = palette["accent"]
    if role not in ("chief", "shaman", "guard", "host_ember"):
        return

    def accent_fn(x, y):
        # mostly transparent except top fringe
        return (0, 0, 0, 0)

    # only paint top face fringe for crown/hat
    px = img.load()
    top_x, top_y = u + d, v
    if role == "chief":
        for yy in range(d):
            for xx in range(w):
                if yy <= 2 or xx in (0, w - 1):
                    c = accent if (xx + yy) % 2 == 0 else shade(accent, 0.75)
                    px[top_x + xx, top_y + yy] = (*c, 255)
        # spikes on front top edge of overlay front
        fx, fy = u + d, v + d
        for xx in (1, 3, 4, 6):
            px[fx + xx, fy] = (*shade(accent, 1.05), 220)
    elif role == "shaman":
        fx, fy = u + d, v + d
        for xx in range(w):
            px[fx + xx, fy] = (*palette.get("glow", accent), 200)
            px[fx + xx, fy + 1] = (*shade(accent, 0.9), 160)
    elif role == "guard":
        fx, fy = u + d, v + d
        for xx in range(1, w - 1):
            px[fx + xx, fy] = (*accent, 230)
            px[fx + xx, fy + 1] = (*shade(accent, 0.8), 200)
    elif role == "host_ember":
        fx, fy = u + d, v + d
        for xx in (2, 3, 4, 5):
            px[fx + xx, fy] = (*palette.get("glow", accent), 180)


# Palettes: carved living wood fantasy (not real-world culture replica)
ROLES = {
    "tiki_host": {
        "role": "host",
        "base": (139, 90, 43),
        "accent": (232, 168, 56),
        "eyes": (40, 28, 18),
        "mouth": (60, 30, 20),
        "light": (188, 140, 80),
        "seed": 11,
    },
    "tiki_host_moss": {
        "role": "host_moss",
        "base": (92, 110, 58),
        "accent": (72, 160, 70),
        "eyes": (30, 40, 22),
        "mouth": (40, 50, 28),
        "light": (130, 150, 90),
        "glow": (120, 200, 90),
        "seed": 22,
    },
    "tiki_host_ember": {
        "role": "host_ember",
        "base": (120, 58, 36),
        "accent": (220, 90, 40),
        "eyes": (40, 18, 12),
        "mouth": (50, 20, 14),
        "light": (180, 100, 55),
        "glow": (255, 140, 40),
        "seed": 33,
    },
    "tiki_chief": {
        "role": "chief",
        "base": (110, 72, 38),
        "accent": (212, 175, 55),
        "eyes": (35, 22, 12),
        "mouth": (55, 28, 16),
        "light": (160, 120, 70),
        "glow": (255, 210, 80),
        "seed": 44,
    },
    "tiki_warrior": {
        "role": "warrior",
        "base": (107, 63, 36),
        "accent": (196, 92, 38),
        "eyes": (30, 16, 10),
        "mouth": (50, 22, 14),
        "light": (150, 95, 55),
        "seed": 55,
    },
    "tiki_guard": {
        "role": "guard",
        "base": (88, 78, 68),
        "accent": (160, 155, 145),
        "eyes": (25, 25, 28),
        "mouth": (40, 38, 36),
        "light": (120, 115, 105),
        "seed": 66,
    },
    "tiki_villager": {
        "role": "villager",
        "base": (150, 110, 65),
        "accent": (90, 140, 70),
        "eyes": (40, 30, 20),
        "mouth": (70, 40, 25),
        "light": (190, 150, 100),
        "seed": 77,
    },
    "tiki_gatherer": {
        "role": "gatherer",
        "base": (120, 95, 48),
        "accent": (70, 150, 65),
        "eyes": (35, 40, 20),
        "mouth": (55, 45, 25),
        "light": (160, 140, 80),
        "glow": (230, 90, 70),
        "seed": 88,
    },
    "tiki_shaman": {
        "role": "shaman",
        "base": (78, 58, 92),
        "accent": (140, 90, 190),
        "eyes": (30, 20, 45),
        "mouth": (50, 30, 60),
        "light": (120, 95, 140),
        "glow": (180, 120, 255),
        "seed": 99,
    },
    "tiki_scout": {
        "role": "scout",
        "base": (95, 105, 55),
        "accent": (60, 130, 90),
        "eyes": (25, 35, 20),
        "mouth": (40, 50, 28),
        "light": (130, 145, 80),
        "seed": 111,
    },
}


def make_skin(name: str, cfg: dict) -> Image.Image:
    img = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    base = cfg["base"]
    light = cfg["light"]
    seed = cfg["seed"]
    role = cfg["role"]

    def wood_fn(x, y):
        return wood_pixel(base, light, x, y, seed)

    # Head 8x8x8 @ 0,0
    fill_cube(
        img,
        0,
        0,
        8,
        8,
        8,
        wood_fn,
        face_tint={"top": 1.08, "bottom": 0.75, "back": 0.88, "left": 0.92, "right": 0.92},
    )
    draw_face(img, 0, 0, 8, 8, 8, cfg, role)

    # Body 8x12x4 @ 16,16
    fill_cube(
        img,
        16,
        16,
        8,
        12,
        4,
        wood_fn,
        face_tint={"top": 1.05, "bottom": 0.7, "back": 0.9},
    )
    draw_body_accents(img, 16, 16, 8, 12, 4, cfg, role)

    # Arms 3x12x3
    fill_cube(img, 40, 16, 3, 12, 3, wood_fn, face_tint={"front": 1.0, "back": 0.85})
    fill_cube(img, 40, 32, 3, 12, 3, wood_fn, face_tint={"front": 1.0, "back": 0.85})
    # arm band accents
    accent = cfg["accent"]
    for ax, ay in ((40 + 3, 16 + 3 + 2), (40 + 3, 32 + 3 + 2)):
        for i in range(3):
            put(img, ax + i, ay, accent)
            put(img, ax + i, ay + 1, shade(accent, 0.85))

    # Legs 3x6x3
    fill_cube(img, 0, 16, 3, 6, 3, wood_fn, face_tint={"front": 0.95, "bottom": 0.65})
    fill_cube(img, 0, 32, 3, 6, 3, wood_fn, face_tint={"front": 0.95, "bottom": 0.65})
    # foot tips slightly darker
    for u, v in ((0, 16), (0, 32)):
        for x in range(u + 3, u + 3 + 3):
            put(img, x, v + 3 + 5, shade(base, 0.55))

    draw_overlay_head(img, cfg, role)
    return img


def preview_sheet(skins: dict[str, Image.Image]) -> Image.Image:
    """Simple front-face crop grid for human review."""
    names = list(skins.keys())
    cols = 5
    rows = math.ceil(len(names) / cols)
    cell = 96
    sheet = Image.new("RGBA", (cols * cell, rows * cell), (30, 28, 24, 255))
    for i, name in enumerate(names):
        skin = skins[name]
        # head front is at (8,8) size 8x8 in UV — scale up
        face = skin.crop((8, 8, 16, 16)).resize((64, 64), Image.NEAREST)
        body = skin.crop((20, 20, 28, 32)).resize((64, 96), Image.NEAREST)
        # composite mini
        mini = Image.new("RGBA", (cell, cell), (45, 42, 38, 255))
        mini.paste(body, (16, 28), body)
        mini.paste(face, (16, 4), face)
        r, c = divmod(i, cols)
        sheet.paste(mini, (c * cell, r * cell))
        # label strip
        d = ImageDraw.Draw(sheet)
        d.rectangle(
            [c * cell, r * cell + cell - 12, c * cell + cell - 1, r * cell + cell - 1],
            fill=(20, 18, 16, 255),
        )
        d.text((c * cell + 4, r * cell + cell - 11), name.replace("tiki_", ""), fill=(220, 200, 160))
    return sheet


def main():
    STAGE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    PREVIEW.mkdir(parents=True, exist_ok=True)
    skins = {}
    for name, cfg in ROLES.items():
        im = make_skin(name, cfg)
        skins[name] = im
        stage_path = STAGE / f"{name}.png"
        out_path = OUT / f"{name}.png"
        im.save(stage_path)
        im.save(out_path)
        print(f"wrote {out_path} ({out_path.stat().st_size} B)")
    sheet = preview_sheet(skins)
    sheet_path = PREVIEW / "npc_skin_preview.png"
    sheet.save(sheet_path)
    print(f"preview {sheet_path}")


if __name__ == "__main__":
    main()
