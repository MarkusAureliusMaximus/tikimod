#!/usr/bin/env bash
# Zip BP + RP into a .mcaddon (zip) for easy import on a client.
# Usage: ./tools/pack-mcaddon.sh [output-path]
# Does not expand content IDs; packages whatever is under behavior_packs/ and resource_packs/.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${1:-$ROOT/tikimod.mcaddon}"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

BP="$ROOT/behavior_packs/tikimod_bp"
RP="$ROOT/resource_packs/tikimod_rp"

if [[ ! -f "$BP/manifest.json" || ! -f "$RP/manifest.json" ]]; then
  echo "ERROR: missing BP/RP manifests under $ROOT" >&2
  exit 1
fi

mkdir -p "$STAGE"
cp -a "$BP" "$STAGE/tikimod_bp"
cp -a "$RP" "$STAGE/tikimod_rp"

# .mcaddon is a zip of the two pack folders
rm -f "$OUT"
(
  cd "$STAGE"
  # Prefer zip; fall back to Python if zip missing
  if command -v zip >/dev/null 2>&1; then
    zip -r -q "$OUT" tikimod_bp tikimod_rp
  else
    python3 - "$OUT" <<'PY'
import sys, zipfile, os
out = sys.argv[1]
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for root, _dirs, files in os.walk("."):
        for f in files:
            path = os.path.join(root, f)
            z.write(path, path)
print("wrote", out)
PY
  fi
)

echo "Wrote $OUT"
ls -la "$OUT"
