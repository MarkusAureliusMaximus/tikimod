#!/usr/bin/env python3
"""Regenerate short grounded geometry.tiki_body (v0.8.1).

Writes: models/entity/tiki_body.geo.json  (identifier geometry.tiki_body)
Short stocky tiki (~1 block tall). Feet sit at y=0.
Boss uses a separate file: models/entity/tiki_boss.geo.json
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "resource_packs" / "tikimod_rp" / "models" / "entity" / "tiki_body.geo.json"

GEO = {
    "format_version": "1.12.0",
    "minecraft:geometry": [
        {
            "description": {
                "identifier": "geometry.tiki_body",
                "texture_width": 64,
                "texture_height": 64,
                "visible_bounds_width": 2,
                "visible_bounds_height": 1.5,
                "visible_bounds_offset": [0, 0.75, 0],
            },
            "bones": [
                {"name": "root", "pivot": [0, 0, 0]},
                {
                    "name": "body",
                    "parent": "root",
                    "pivot": [0, 6, 0],
                    "cubes": [
                        {"origin": [-3.5, 4, -2.5], "size": [7, 6, 5], "uv": [16, 16]}
                    ],
                },
                {
                    "name": "head",
                    "parent": "body",
                    "pivot": [0, 10, 0],
                    "cubes": [
                        {"origin": [-4, 10, -4], "size": [8, 6, 8], "uv": [0, 0]}
                    ],
                },
                {
                    "name": "leftArm",
                    "parent": "body",
                    "pivot": [4, 9, 0],
                    "cubes": [
                        {
                            "origin": [3.5, 4.5, -1.5],
                            "size": [2.5, 5, 3],
                            "uv": [40, 16],
                        }
                    ],
                },
                {
                    "name": "rightArm",
                    "parent": "body",
                    "pivot": [-4, 9, 0],
                    "cubes": [
                        {
                            "origin": [-6, 4.5, -1.5],
                            "size": [2.5, 5, 3],
                            "uv": [40, 32],
                        }
                    ],
                },
                {
                    "name": "leftLeg",
                    "parent": "root",
                    "pivot": [1.5, 4, 0],
                    "cubes": [
                        {
                            "origin": [0.25, 0, -1.5],
                            "size": [2.5, 4, 3],
                            "uv": [0, 16],
                        }
                    ],
                },
                {
                    "name": "rightLeg",
                    "parent": "root",
                    "pivot": [-1.5, 4, 0],
                    "cubes": [
                        {
                            "origin": [-2.75, 0, -1.5],
                            "size": [2.5, 4, 3],
                            "uv": [0, 32],
                        }
                    ],
                },
            ],
        }
    ],
}


def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(GEO, indent=2) + "\n")
    print(f"wrote short grounded {OUT}")


if __name__ == "__main__":
    main()
