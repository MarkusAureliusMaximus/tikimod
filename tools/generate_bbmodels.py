#!/usr/bin/env python3
"""Build kid-friendly Blockbench projects for each Tiki NPC skin.

Each role shares geometry.tiki_body (or geometry.tiki_boss) but gets its own
texture path baked into a .bbmodel so opening "Warrior" never loads Host.
"""
from __future__ import annotations

import json
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RP = ROOT / "resource_packs" / "tikimod_rp"
OUT_DIR = ROOT / "working" / "blockbench"
BODY_GEO = RP / "models" / "entity" / "tiki_body.geo.json"
BOSS_GEO = RP / "models" / "entity" / "tiki_boss.geo.json"
TEX = RP / "textures" / "entity"

# label, texture stem, geo path
ROLES: list[tuple[str, str, Path]] = [
    ("Host", "tiki_host", BODY_GEO),
    ("Host Moss", "tiki_host_moss", BODY_GEO),
    ("Host Ember", "tiki_host_ember", BODY_GEO),
    ("Chief", "tiki_chief", BODY_GEO),
    ("Warrior", "tiki_warrior", BODY_GEO),
    ("Guard", "tiki_guard", BODY_GEO),
    ("Villager", "tiki_villager", BODY_GEO),
    ("Gatherer", "tiki_gatherer", BODY_GEO),
    ("Shaman", "tiki_shaman", BODY_GEO),
    ("Scout", "tiki_scout", BODY_GEO),
    ("Miner", "tiki_miner", BODY_GEO),
    ("Boss", "tiki_boss", BOSS_GEO),
]


def uid() -> str:
    return str(uuid.uuid4())


def geo_to_bbmodel(geo_path: Path, texture_path: Path, project_name: str) -> dict:
    geo = json.loads(geo_path.read_text(encoding="utf-8"))
    geom = geo["minecraft:geometry"][0]
    desc = geom["description"]
    bones = geom["bones"]

    tw = int(desc.get("texture_width", 64))
    th = int(desc.get("texture_height", 64))
    identifier = desc.get("identifier", "geometry.tiki_body")
    vbw = float(desc.get("visible_bounds_width", 2))
    vbh = float(desc.get("visible_bounds_height", 1.5))
    vbo = desc.get("visible_bounds_offset", [0, 0.75, 0])
    # Blockbench visible_box: [width, height, offset_y] (approx)
    visible_box = [vbw, vbh, float(vbo[1]) if len(vbo) > 1 else 0.75]

    elements: list[dict] = []
    # bone_name -> {uuid, origin, children uuids/names}
    groups: dict[str, dict] = {}
    bone_parent: dict[str, str | None] = {}

    for bone in bones:
        name = bone["name"]
        pivot = bone.get("pivot", [0, 0, 0])
        parent = bone.get("parent")
        bone_parent[name] = parent
        g_uuid = uid()
        groups[name] = {
            "name": name,
            "origin": list(pivot),
            "uuid": g_uuid,
            "children": [],
            "export": True,
        }
        for cube in bone.get("cubes") or []:
            ox, oy, oz = cube["origin"]
            sx, sy, sz = cube["size"]
            uv = cube.get("uv", [0, 0])
            if isinstance(uv, list):
                uv_offset = [int(uv[0]), int(uv[1])]
            else:
                uv_offset = [0, 0]
            e_uuid = uid()
            el = {
                "name": name,
                "from": [ox, oy, oz],
                "to": [ox + sx, oy + sy, oz + sz],
                "autouv": 0,
                "color": abs(hash(name)) % 8,
                "origin": list(pivot),
                "uv_offset": uv_offset,
                "uuid": e_uuid,
            }
            if "inflate" in cube:
                el["inflate"] = cube["inflate"]
            if cube.get("mirror"):
                el["shade"] = True
                el["mirror_uv"] = True
            elements.append(el)
            groups[name]["children"].append(e_uuid)

    # Nest groups: parent children include child group uuids
    for name, parent in bone_parent.items():
        if parent and parent in groups:
            groups[parent]["children"].append(groups[name]["uuid"])

    def group_node(name: str) -> dict:
        g = groups[name]
        children_out = []
        for child in g["children"]:
            # element uuid or nested group uuid
            if any(c["uuid"] == child for c in groups.values()):
                # find group by uuid
                for gn, gv in groups.items():
                    if gv["uuid"] == child:
                        children_out.append(group_node(gn))
                        break
            else:
                children_out.append(child)
        return {
            "name": g["name"],
            "origin": g["origin"],
            "uuid": g["uuid"],
            "export": True,
            "children": children_out,
        }

    roots = [n for n, p in bone_parent.items() if not p]
    outliner = [group_node(r) for r in roots]

    tex_uuid = uid()
    tex_abs = str(texture_path.resolve())
    bb = {
        "meta": {
            "format_version": "4.10",
            "model_format": "bedrock",
            "box_uv": True,
        },
        "name": project_name,
        "model_identifier": identifier,
        "visible_box": visible_box,
        "variable_placeholders": "",
        "variable_placeholder_buttons": [],
        "bedrock_animation_mode": "entity",
        "resolution": {"width": tw, "height": th},
        "elements": elements,
        "outliner": outliner,
        "textures": [
            {
                "path": tex_abs,
                "name": texture_path.name,
                "folder": "",
                "namespace": "",
                "id": "0",
                "group": "",
                "width": tw,
                "height": th,
                "uv_width": tw,
                "uv_height": th,
                "particle": True,
                "use_as_default": True,
                "layers_enabled": False,
                "sync_to_project": "",
                "render_mode": "default",
                "render_sides": "auto",
                "frame_time": 1,
                "frame_order_type": "loop",
                "frame_order": "",
                "frame_interpolate": False,
                "visible": True,
                "internal": False,
                "saved": True,
                "uuid": tex_uuid,
                "relative_path": tex_abs,
            }
        ],
    }
    return bb


def write_all() -> list[Path]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for label, stem, geo in ROLES:
        tex = TEX / f"{stem}.png"
        if not geo.is_file():
            print(f"skip {label}: missing geo {geo}")
            continue
        if not tex.is_file():
            print(f"skip {label}: missing texture {tex}")
            continue
        safe = stem  # filename
        out = OUT_DIR / f"{safe}.bbmodel"
        model = geo_to_bbmodel(geo, tex, project_name=f"Tiki {label}")
        out.write_text(json.dumps(model, indent="\t") + "\n", encoding="utf-8")
        written.append(out)
        print(f"wrote {out.relative_to(ROOT)}  →  {tex.name}")
    # index for the launcher menu
    index = {
        "roles": [
            {
                "label": label,
                "stem": stem,
                "bbmodel": str((OUT_DIR / f"{stem}.bbmodel").resolve()),
                "texture": str((TEX / f"{stem}.png").resolve()),
            }
            for label, stem, _ in ROLES
            if (OUT_DIR / f"{stem}.bbmodel").is_file()
        ]
    }
    (OUT_DIR / "index.json").write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")
    return written


def main() -> None:
    paths = write_all()
    print(f"done: {len(paths)} Blockbench projects in {OUT_DIR}")


if __name__ == "__main__":
    main()
