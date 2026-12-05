#!/usr/bin/env bash
# Install (if needed) + wire + smoke-test TikiMod on Linux BDS.
# Criteria: research/bds-smoke-criteria.md (session vault)
# Usage: ./tools/bds-smoke.sh
# Requires: curl, unzip, network (first run). Binaries stay under tools/bds/ (gitignored).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BDS_DIR="$ROOT/tools/bds"
ZIP_NAME="bedrock-server-1.26.34.3.zip"
PIN_URL="https://www.minecraft.net/bedrockdedicatedserver/bin-linux/${ZIP_NAME}"
BP_UUID="60644886-93b6-4ef7-ab69-50b011670270"
RP_UUID="cc5a9017-1dc6-4ef2-9d9c-d77d07a6b9e7"
LOG="$BDS_DIR/smoke-with-packs.log"

mkdir -p "$BDS_DIR"
cd "$BDS_DIR"

resolve_url() {
  local u
  u=$(curl -sL --max-time 20 "https://net-secondary.web.minecraft-services.net/api/v1.0/download/links" \
    | python3 -c "import sys,json; d=json.load(sys.stdin); print([x['downloadUrl'] for x in d['result']['links'] if x.get('downloadType')=='serverBedrockLinux'][0])" 2>/dev/null || true)
  if [[ -n "${u:-}" ]]; then echo "$u"; else echo "$PIN_URL"; fi
}

if [[ ! -x ./bedrock_server ]]; then
  URL="$(resolve_url)"
  echo "$URL" > bds-download-url.txt
  echo "Downloading $URL ..."
  curl --http1.1 -fL --retry 3 --max-time 600 -A "Mozilla/5.0" -o "$ZIP_NAME" "$URL"
  unzip -o -q "$ZIP_NAME"
  chmod +x bedrock_server
fi

# Wire packs (from project source each run)
rm -rf behavior_packs/tikimod_bp resource_packs/tikimod_rp
rm -rf development_behavior_packs/tikimod_bp development_resource_packs/tikimod_rp
mkdir -p behavior_packs resource_packs development_behavior_packs development_resource_packs
cp -a "$ROOT/behavior_packs/tikimod_bp" behavior_packs/tikimod_bp
cp -a "$ROOT/resource_packs/tikimod_rp" resource_packs/tikimod_rp
cp -a "$ROOT/behavior_packs/tikimod_bp" development_behavior_packs/tikimod_bp
cp -a "$ROOT/resource_packs/tikimod_rp" development_resource_packs/tikimod_rp

# First-boot world if missing
if [[ ! -d "worlds/Bedrock level" ]]; then
  export LD_LIBRARY_PATH="."
  ( sleep 15; echo stop ) | timeout 40 ./bedrock_server > smoke-firstboot.log 2>&1 || true
fi

# permissions
python3 - <<'PY'
import json
from pathlib import Path
p = Path("config/default/permissions.json")
if p.exists():
    data = json.loads(p.read_text())
else:
    data = {}
mods = list(data.get("allowed_modules") or [])
for m in ["@minecraft/server", "@minecraft/server-ui", "@minecraft/server-admin",
          "@minecraft/server-gametest", "@minecraft/server-editor", "@minecraft/debug-utilities"]:
    if m not in mods:
        mods.append(m)
data["allowed_modules"] = mods
p.parent.mkdir(parents=True, exist_ok=True)
p.write_text(json.dumps(data, indent=2) + "\n")
PY

# server.properties
touch server.properties
set_prop() {
  local key="$1" val="$2"
  if grep -q "^${key}=" server.properties 2>/dev/null; then
    sed -i "s/^${key}=.*/${key}=${val}/" server.properties
  else
    echo "${key}=${val}" >> server.properties
  fi
}
set_prop content-log-file-enabled true
set_prop content-log-console-output-enabled true
set_prop allow-cheats true
set_prop online-mode false
set_prop allow-list false

# world pack activation
WORLD="worlds/Bedrock level"
mkdir -p "$WORLD"
python3 - <<PY
import json
from pathlib import Path
w = Path("$WORLD")
(w / "world_behavior_packs.json").write_text(json.dumps([{"pack_id":"$BP_UUID","version":[1,0,0]}], indent=2)+"\n")
(w / "world_resource_packs.json").write_text(json.dumps([{"pack_id":"$RP_UUID","version":[1,0,0]}], indent=2)+"\n")
PY

export LD_LIBRARY_PATH="."
(
  sleep 10
  echo "summon tikimod:tiki_host 0 64 0"
  sleep 2
  echo "stop"
) | timeout 70 ./bedrock_server > "$LOG" 2>&1 || true

echo "=== smoke log: $LOG ==="
grep -iE 'tikimod|grove|script|error|Pack Stack|summon|unable|Server started' "$LOG" || true

if grep -q 'main.js loaded' "$LOG" || grep -q 'grove_awaken' "$LOG"; then
  echo "RESULT: S1 PASS (script loaded)"
  exit 0
fi
if grep -q 'Unable to summon' "$LOG"; then
  echo "RESULT: S2 FAIL (summon); S1 not found — A2-script incomplete"
  exit 1
fi
echo "RESULT: NO S1/S2 signal — see $LOG"
exit 1
