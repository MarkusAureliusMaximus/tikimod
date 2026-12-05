#!/usr/bin/env python3
"""TikiMod F3 content scaffold — dry-run by default; writes only under tools/out/ with --apply.

Never writes into behavior_packs/ or resource_packs/ unless --out is forced there
(discouraged; blocked by default safety check).
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TEMPLATES = ROOT / "tools" / "templates"
DEFAULT_OUT = ROOT / "tools" / "out"

NAME_RE = re.compile(r"^[a-z][a-z0-9_]*$")
NS_RE = re.compile(r"^[a-z][a-z0-9_]*$")

# Kind → list of (template_file, relative_output_path under tools/out/<name>/)
KIND_FILES: dict[str, list[tuple[str, str]]] = {
    "entity": [
        ("entity.bp.json.stub", "bp/entities/{{NAME}}.json"),
        ("entity.rp.json.stub", "rp/entity/{{NAME}}.entity.json"),
        ("content-row.js.stub", "snippets/content-row.js"),
        ("lang.line.stub", "snippets/en_US.lang.fragment"),
    ],
    "item": [
        ("item.bp.json.stub", "bp/items/{{NAME}}.json"),
        ("content-row.js.stub", "snippets/content-row.js"),
        ("lang.line.stub", "snippets/en_US.lang.fragment"),
    ],
    "block": [
        ("block.bp.json.stub", "bp/blocks/{{NAME}}.json"),
        ("content-row.js.stub", "snippets/content-row.js"),
        ("lang.line.stub", "snippets/en_US.lang.fragment"),
    ],
}

PACK_ROOTS = (
    ROOT / "behavior_packs",
    ROOT / "resource_packs",
)


def title_from_name(name: str) -> str:
    return " ".join(p.capitalize() for p in name.split("_"))


BP_FOLDER = {"entity": "entities", "item": "items", "block": "blocks"}


def build_tokens(
    *,
    kind: str,
    name: str,
    namespace: str,
    display: str | None,
    stack_size: int,
    scripted: bool,
    format_version: str,
) -> dict[str, str]:
    full_id = f"{namespace}:{name}"
    return {
        "NAMESPACE": namespace,
        "NAME": name,
        "ID": full_id,
        "KIND": kind,
        "BP_FOLDER": BP_FOLDER[kind],
        "FORMAT_VERSION": format_version,
        "DISPLAY_NAME": display or title_from_name(name),
        "STACK_SIZE": str(stack_size),
        "SCRIPTED": "true" if scripted else "false",
    }


def substitute(text: str, tokens: dict[str, str]) -> str:
    out = text
    for key, val in tokens.items():
        out = out.replace("{{" + key + "}}", val)
    return out


def path_under_live_packs(path: Path) -> bool:
    try:
        resolved = path.resolve()
    except OSError:
        return False
    for root in PACK_ROOTS:
        try:
            resolved.relative_to(root.resolve())
            return True
        except ValueError:
            continue
    return False


def main() -> int:
    ap = argparse.ArgumentParser(
        description="Scaffold TikiMod content stubs (dry-run default; --apply → tools/out/)."
    )
    ap.add_argument(
        "--type",
        required=True,
        choices=sorted(KIND_FILES.keys()),
        help="Content kind: entity | item | block",
    )
    ap.add_argument(
        "--name",
        required=True,
        help="Local snake_case name (e.g. example_relic) — not a full id",
    )
    ap.add_argument(
        "--namespace",
        default="tikimod",
        help="Namespace prefix (default: tikimod)",
    )
    ap.add_argument(
        "--display",
        default=None,
        help="Display name (default: Title Case from --name)",
    )
    ap.add_argument(
        "--stack-size",
        type=int,
        default=16,
        help="Item stack size (items only; default 16)",
    )
    ap.add_argument(
        "--scripted",
        action="store_true",
        help="Mark content-row snippet as scripted: true",
    )
    ap.add_argument(
        "--format-version",
        default="1.21.0",
        help="format_version for JSON stubs (default 1.21.0)",
    )
    ap.add_argument(
        "--apply",
        action="store_true",
        help="Write files under --out (default off = dry-run)",
    )
    ap.add_argument(
        "--out",
        type=Path,
        default=DEFAULT_OUT,
        help=f"Output root (default: {DEFAULT_OUT})",
    )
    args = ap.parse_args()

    if not NAME_RE.match(args.name):
        print(f"ERROR: --name must match {NAME_RE.pattern}", file=sys.stderr)
        return 2
    if not NS_RE.match(args.namespace):
        print(f"ERROR: --namespace must match {NS_RE.pattern}", file=sys.stderr)
        return 2

    # Reserved thin-slice names — scaffolding them would confuse freeze docs
    reserved = {"tiki_host", "tiki_torch", "tiki_mask"}
    if args.name in reserved:
        print(
            f"ERROR: '{args.name}' is a frozen thin-slice name; pick a different --name",
            file=sys.stderr,
        )
        return 2

    tokens = build_tokens(
        kind=args.type,
        name=args.name,
        namespace=args.namespace,
        display=args.display,
        stack_size=args.stack_size,
        scripted=args.scripted,
        format_version=args.format_version,
    )

    out_root = (args.out if args.out.is_absolute() else (ROOT / args.out)).resolve()
    piece_root = out_root / args.type / args.name

    if path_under_live_packs(piece_root):
        print(
            "ERROR: refusing to write under behavior_packs/ or resource_packs/. "
            "Use tools/out/ (default) and promote manually after LEAD + allow-list update.",
            file=sys.stderr,
        )
        return 2

    mode = "APPLY" if args.apply else "DRY-RUN"
    print(f"=== scaffold-content {mode} ===")
    print(f"kind={args.type} id={tokens['ID']} display={tokens['DISPLAY_NAME']!r}")
    print(f"out={piece_root}")
    print("tokens:", ", ".join(f"{k}={v}" for k, v in tokens.items()))
    print("---")

    missing = 0
    written = 0
    for tmpl_name, rel_pat in KIND_FILES[args.type]:
        tmpl_path = TEMPLATES / tmpl_name
        rel = substitute(rel_pat, tokens)
        dest = piece_root / rel
        if not tmpl_path.is_file():
            print(f"MISSING template {tmpl_path}")
            missing += 1
            continue
        body = substitute(tmpl_path.read_text(encoding="utf-8"), tokens)
        # Safety: leftover unreplaced tokens
        leftover = re.findall(r"\{\{[A-Z_]+\}\}", body)
        if leftover:
            print(f"WARN unreplaced tokens in {tmpl_name}: {leftover}")
        print(f"{'WRITE' if args.apply else 'PLAN '} {dest.relative_to(ROOT)}")
        if args.apply:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(body, encoding="utf-8")
            written += 1

    if missing:
        print(f"FAIL: {missing} template(s) missing")
        return 1

    print("---")
    if args.apply:
        print(f"OK wrote {written} file(s) under {piece_root.relative_to(ROOT)}")
        print(
            "NOTE: tools/out/ is NOT live packs. Promote only after LEAD replan "
            "and tools/validate-packs.py ALLOWED_IDS update."
        )
    else:
        print("OK dry-run (no files written). Re-run with --apply to write tools/out/.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
