#!/usr/bin/env bash
# Kid-friendly Tiki NPC skin editor launcher for Blockbench.
# Pick a character → opens the shared body with THAT character's texture.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BB_DIR="$ROOT/working/blockbench"
GEN="$ROOT/tools/generate_bbmodels.py"
INDEX="$BB_DIR/index.json"

die() {
  if command -v zenity >/dev/null 2>&1; then
    zenity --error --title="Tiki Skin Editor" --text="$1" --width=400 2>/dev/null || true
  fi
  echo "error: $1" >&2
  exit 1
}

# Refresh bbmodels so texture paths stay correct
if [[ ! -f "$GEN" ]]; then
  die "Missing $GEN"
fi
python3 "$GEN" >/tmp/tiki-bbmodel-gen.log 2>&1 || die "Could not build skin projects. See /tmp/tiki-bbmodel-gen.log"

if [[ ! -f "$INDEX" ]]; then
  die "No skin index at $INDEX"
fi

# Build zenity list from index.json
mapfile -t LINES < <(python3 - <<'PY' "$INDEX"
import json, sys
from pathlib import Path
idx = json.loads(Path(sys.argv[1]).read_text())
for r in idx["roles"]:
    # zenity list: one column print per row; we pass label then path on next "virtual" col
    print(r["label"])
    print(r["bbmodel"])
PY
)

if [[ ${#LINES[@]} -lt 2 ]]; then
  die "No skins found to edit."
fi

# Optional CLI: ./launch-skin-editor.sh Warrior
if [[ "${1:-}" != "" ]]; then
  WANT="$(echo "$1" | tr '[:upper:]' '[:lower:]')"
  CHOICE=""
  for ((i=0; i<${#LINES[@]}; i+=2)); do
    lab="${LINES[i]}"
    path="${LINES[i+1]}"
    stem="$(basename "$path" .bbmodel)"
    if [[ "$(echo "$lab" | tr '[:upper:]' '[:lower:]')" == "$WANT" ]] \
      || [[ "$stem" == *"$WANT"* ]] \
      || [[ "$WANT" == "$(echo "$lab" | tr '[:upper:]' '[:lower:]' | tr -d ' ')" ]]; then
      CHOICE="$path"
      LABEL="$lab"
      break
    fi
  done
  [[ -n "$CHOICE" ]] || die "Unknown character: $1\nTry: Host, Warrior, Guard, Chief, Boss, …"
else
  if ! command -v zenity >/dev/null 2>&1; then
    die "zenity is required for the menu. Install with: sudo apt install zenity"
  fi
  # Build --column args: Label + hidden path
  ZARGS=(--list --title="Edit Tiki Skins 🎨" --text="Who do you want to paint?"
         --width=420 --height=480 --column="Character" --column="path" --hide-column=2)
  for ((i=0; i<${#LINES[@]}; i+=2)); do
    ZARGS+=("${LINES[i]}" "${LINES[i+1]}")
  done
  CHOICE="$(zenity "${ZARGS[@]}" 2>/dev/null || true)"
  if [[ -z "${CHOICE:-}" ]]; then
    exit 0  # cancelled
  fi
  # zenity with two columns returns only the first column when selected... 
  # With --hide-column=2 it still returns column1 only by default.
  # Re-resolve path from label:
  LABEL="$CHOICE"
  CHOICE=""
  for ((i=0; i<${#LINES[@]}; i+=2)); do
    if [[ "${LINES[i]}" == "$LABEL" ]]; then
      CHOICE="${LINES[i+1]}"
      break
    fi
  done
  [[ -n "$CHOICE" ]] || die "Could not find project for: $LABEL"
fi

[[ -f "$CHOICE" ]] || die "Missing project file:\n$CHOICE"

# Tip dialog (non-blocking-ish short)
if command -v zenity >/dev/null 2>&1; then
  zenity --info --title="Tiki Skin Editor" --width=440 --timeout=8 \
    --text="<b>${LABEL:-Skin}</b> is opening in Blockbench.\n\n\
• Paint on the model or UV view\n\
• <b>Save the texture</b> (File → Save, or Ctrl+S on the PNG)\n\
• This is the real game skin — not the Host by mistake!\n\n\
Shared body mesh: all friends use the same shape." 2>/dev/null || true
fi

# Flatpak Blockbench needs home access for Desktop project paths
if flatpak info net.blockbench.Blockbench >/dev/null 2>&1; then
  exec flatpak run --filesystem=home net.blockbench.Blockbench "$CHOICE"
elif command -v blockbench >/dev/null 2>&1; then
  exec blockbench "$CHOICE"
else
  die "Blockbench not found.\nInstall: flatpak install flathub net.blockbench.Blockbench"
fi
