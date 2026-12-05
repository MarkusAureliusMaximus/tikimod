#!/usr/bin/env python3
"""
Generate Bedrock geometry JSON for TikiMod attachables (v0.6).

Lesson for young modders
------------------------
An *attachable* is a 3D model that Minecraft draws on the player (or entity)
when they equip an item — helmet, held spear, etc.

Two files always work together:
  1) models/entity/<name>.geo.json   → the mesh (this script writes these)
  2) attachables/<name>.json         → binds mesh + texture to an item ID

Helmet meshes should use a bone named "head" so the game parents the model
to the player's head as they look around.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GEO = ROOT / "resource_packs" / "tikimod_rp" / "models" / "entity"


def write_geo(identifier: str, bones: list, texture_size=(32, 32), filename: str | None = None):
    data = {
        "format_version": "1.12.0",
        "minecraft:geometry": [
            {
                "description": {
                    "identifier": identifier,
                    "texture_width": texture_size[0],
                    "texture_height": texture_size[1],
                    "visible_bounds_width": 3,
                    "visible_bounds_height": 3,
                    "visible_bounds_offset": [0, 1.5, 0],
                },
                "bones": bones,
            }
        ],
    }
    name = filename or identifier.replace("geometry.", "") + ".geo.json"
    path = GEO / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n")
    print(f"wrote {path.relative_to(ROOT)}")


def mask_geo():
    """Ceremonial mask — sits on player head bone with open eye holes."""
    bones = [
        {"name": "root", "pivot": [0, 0, 0]},
        {
            "name": "head",
            "parent": "root",
            "pivot": [0, 24, 0],
            "cubes": [
                # Brow (above eyes)
                {
                    "origin": [-5, 29.2, -6.2],
                    "size": [10, 2.8, 2],
                    "uv": [0, 0],
                },
                # Left cheek / temple (west of left eye)
                {
                    "origin": [-5, 23, -6.2],
                    "size": [1.8, 6.2, 2],
                    "uv": [0, 12],
                },
                # Right cheek / temple
                {
                    "origin": [3.2, 23, -6.2],
                    "size": [1.8, 6.2, 2],
                    "uv": [0, 12],
                },
                # Nose bridge between the holes
                {
                    "origin": [-0.7, 27, -6.5],
                    "size": [1.4, 2.2, 2.3],
                    "uv": [12, 12],
                },
                # Mouth / chin plate (below eyes)
                {
                    "origin": [-3.2, 23, -6.2],
                    "size": [6.4, 4, 2],
                    "uv": [0, 20],
                },
                # Crown spikes
                {
                    "origin": [-4.5, 32, -5.5],
                    "size": [2, 3, 2],
                    "uv": [24, 0],
                },
                {
                    "origin": [-1, 32.5, -5.5],
                    "size": [2, 3.5, 2],
                    "uv": [24, 0],
                },
                {
                    "origin": [2.5, 32, -5.5],
                    "size": [2, 3, 2],
                    "uv": [24, 0],
                },
                # Cheek fins
                {
                    "origin": [-6.5, 25, -5.5],
                    "size": [1.5, 4, 2],
                    "uv": [20, 16],
                },
                {
                    "origin": [5, 25, -5.5],
                    "size": [1.5, 4, 2],
                    "uv": [20, 16],
                },
            ],
        },
    ]
    write_geo("geometry.tiki_mask", bones, (32, 32), "tiki_mask.geo.json")


def greaves_geo():
    """Bark greaves — wrap both legs (vanilla leftLeg/rightLeg bones)."""
    bones = [
        {"name": "root", "pivot": [0, 0, 0]},
        {
            "name": "leftLeg",
            "parent": "root",
            "pivot": [1.9, 12, 0],
            "cubes": [
                {
                    "origin": [1.65, 3, -2.25],
                    "size": [4.5, 9.2, 4.5],
                    "uv": [0, 0],
                },
                {
                    "origin": [1.4, 10.5, -2.5],
                    "size": [5.0, 1.6, 5.0],
                    "uv": [16, 0],
                },
            ],
        },
        {
            "name": "rightLeg",
            "parent": "root",
            "pivot": [-1.9, 12, 0],
            "cubes": [
                {
                    "origin": [-6.15, 3, -2.25],
                    "size": [4.5, 9.2, 4.5],
                    "uv": [0, 16],
                },
                {
                    "origin": [-6.4, 10.5, -2.5],
                    "size": [5.0, 1.6, 5.0],
                    "uv": [16, 16],
                },
            ],
        },
    ]
    write_geo("geometry.bark_greaves", bones, (32, 32), "bark_greaves.geo.json")


def sandals_geo():
    """Root sandals — wrap feet on leftLeg/rightLeg."""
    bones = [
        {"name": "root", "pivot": [0, 0, 0]},
        {
            "name": "leftLeg",
            "parent": "root",
            "pivot": [1.9, 12, 0],
            "cubes": [
                {
                    "origin": [1.7, -0.15, -2.4],
                    "size": [4.4, 3.1, 4.8],
                    "uv": [0, 0],
                },
                {
                    "origin": [2.3, 2.6, -1.6],
                    "size": [3.2, 1.4, 3.2],
                    "uv": [16, 0],
                },
            ],
        },
        {
            "name": "rightLeg",
            "parent": "root",
            "pivot": [-1.9, 12, 0],
            "cubes": [
                {
                    "origin": [-6.1, -0.15, -2.4],
                    "size": [4.4, 3.1, 4.8],
                    "uv": [0, 16],
                },
                {
                    "origin": [-5.5, 2.6, -1.6],
                    "size": [3.2, 1.4, 3.2],
                    "uv": [16, 16],
                },
            ],
        },
    ]
    write_geo("geometry.root_sandals", bones, (32, 32), "root_sandals.geo.json")


def spear_geo():
    """Grove spear — held in hand (right arm parent via attachable default)."""
    bones = [
        {"name": "root", "pivot": [0, 0, 0]},
        {
            "name": "rightitem",
            "parent": "root",
            "pivot": [0, 0, 0],
            "cubes": [
                # Long shaft
                {
                    "origin": [-0.6, -2, -0.6],
                    "size": [1.2, 22, 1.2],
                    "uv": [0, 0],
                },
                # Leaf wrap grip
                {
                    "origin": [-1, 6, -1],
                    "size": [2, 4, 2],
                    "uv": [8, 0],
                },
                # Spear tip
                {
                    "origin": [-1.2, 19.5, -1.2],
                    "size": [2.4, 5, 2.4],
                    "uv": [16, 0],
                },
                # Tip point
                {
                    "origin": [-0.5, 24, -0.5],
                    "size": [1, 3, 1],
                    "uv": [16, 12],
                },
            ],
        },
    ]
    write_geo("geometry.grove_spear", bones, (32, 32), "grove_spear.geo.json")


def satchel_geo():
    """Canopy satchel — worn on chest."""
    bones = [
        {"name": "root", "pivot": [0, 0, 0]},
        {
            "name": "body",
            "parent": "root",
            "pivot": [0, 24, 0],
            "cubes": [
                # Bag body
                {
                    "origin": [-4, 12, -3.5],
                    "size": [8, 8, 3],
                    "uv": [0, 0],
                },
                # Flap
                {
                    "origin": [-4, 18, -4],
                    "size": [8, 3, 1],
                    "uv": [0, 12],
                },
                # Strap L
                {
                    "origin": [-5, 16, -2],
                    "size": [1, 10, 1],
                    "uv": [22, 0],
                },
                # Strap R
                {
                    "origin": [4, 16, -2],
                    "size": [1, 10, 1],
                    "uv": [22, 0],
                },
            ],
        },
    ]
    write_geo("geometry.canopy_satchel", bones, (32, 32), "canopy_satchel.geo.json")


def vine_whip_geo():
    """Vine whip — coiled / elongated held item."""
    bones = [
        {"name": "root", "pivot": [0, 0, 0]},
        {
            "name": "rightitem",
            "parent": "root",
            "pivot": [0, 0, 0],
            "cubes": [
                # Handle
                {
                    "origin": [-0.7, -1, -0.7],
                    "size": [1.4, 5, 1.4],
                    "uv": [0, 0],
                },
                # Vine segments (stylized curve via offsets)
                {
                    "origin": [-0.5, 4, -0.5],
                    "size": [1, 4, 1],
                    "uv": [8, 0],
                },
                {
                    "origin": [-1.2, 7.5, -0.5],
                    "size": [1, 4, 1],
                    "uv": [8, 0],
                },
                {
                    "origin": [-0.2, 11, -0.5],
                    "size": [1, 4, 1],
                    "uv": [12, 0],
                },
                {
                    "origin": [-1.0, 14.5, -0.5],
                    "size": [1, 4, 1],
                    "uv": [12, 0],
                },
                # Leaf tip
                {
                    "origin": [-1.5, 18, -0.8],
                    "size": [2.5, 2, 1.6],
                    "uv": [16, 0],
                },
            ],
        },
    ]
    write_geo("geometry.vine_whip", bones, (32, 32), "vine_whip.geo.json")


def main():
    mask_geo()
    spear_geo()
    satchel_geo()
    vine_whip_geo()
    greaves_geo()
    sandals_geo()
    print("attachable geometries ready")


if __name__ == "__main__":
    main()
