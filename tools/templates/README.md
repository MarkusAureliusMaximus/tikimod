# TikiMod content templates (F2)

Scaffold source for **new** content pieces. Stubs use DESIGNER tokens only — **no live pack IDs**.

## Tokens

| Token | Meaning | Example |
|-------|---------|---------|
| `{{NAMESPACE}}` | pack namespace | `tikimod` |
| `{{NAME}}` | local snake_case name | `tiki_drum` |
| `{{ID}}` | full identifier | `tikimod:tiki_drum` |
| `{{KIND}}` | `entity` \| `block` \| `item` | `item` |
| `{{FORMAT_VERSION}}` | BP/RP format | `1.21.0` |
| `{{DISPLAY_NAME}}` | human label | `Tiki Drum` |
| `{{STACK_SIZE}}` | items only | `16` |
| `{{SCRIPTED}}` | content.js row | `false` |
| `{{BP_FOLDER}}` | BP subfolder | `entities` / `items` / `blocks` |

## Naming

- Content IDs: `{{NAMESPACE}}:{{NAME}}` with `NAME` = `[a-z][a-z0-9_]*`
- BP folders: `entities/` · `items/` · `blocks/`
- Do **not** invent new `tikimod:` IDs in live packs without LEAD replan + validate allow-list update

## Files

| Stub | Purpose |
|------|---------|
| `entity.bp.json.stub` | BP entity definition |
| `item.bp.json.stub` | BP item definition |
| `block.bp.json.stub` | BP block definition |
| `entity.rp.json.stub` | RP client entity (entities only) |
| `content-row.js.stub` | snippet for future `content.js` row |
| `lang.line.stub` | en_US.lang key hints |

## Usage

```bash
# Dry-run (default) — print plan, write nothing
python3 tools/scaffold-content.py --type item --name example_relic

# Apply — write only under tools/out/ (never behavior_packs/ by default)
python3 tools/scaffold-content.py --type item --name example_relic --apply
```

See `tools/scaffold-content.py --help`.
