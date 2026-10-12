#!/usr/bin/env bash
# Assemble the sellable Shorts System package from this repo → dist/shorts-system-<version>/ (+ .zip).
# Ships only what the MoneyShort engine needs; never ships .env, keys, lab runs, or private content.
set -euo pipefail
VERSION="${1:-0.1.0}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$REPO/dist/shorts-system-$VERSION"
rm -rf "$OUT"; mkdir -p "$OUT"/{src,scripts,public,voices/kokoro,content,out,templates}

# engine (React/Remotion) — explainer + rig, with a slim Root that registers only the Shorts composition
cp -r "$REPO/src/explainer" "$REPO/src/rig" "$REPO/src/components" "$OUT/src/"
cp "$REPO/src/index.ts" "$OUT/src/"
cat > "$OUT/src/Root.tsx" <<'TSX'
import React from 'react';
import {Composition} from 'remotion';
import {calculateExplainerMetadata, FPS, type ExplainerProps} from './explainer/Explainer';
import {MoneyShort} from './explainer/MoneyShort';

export const Root: React.FC = () => (
  <Composition id="MoneyShort" component={MoneyShort} durationInFrames={FPS * 60} fps={FPS} width={1080} height={1920}
    defaultProps={{slug: 'example-dream'} as ExplainerProps} calculateMetadata={calculateExplainerMetadata} />
);
TSX
cp "$REPO/tsconfig.json" "$REPO/remotion.config.ts" "$OUT/"
cat > "$OUT/package.json" <<'JSON'
{
  "name": "shorts-system",
  "private": true,
  "scripts": {"studio": "remotion studio", "make": ".venv/bin/python make.py"},
  "dependencies": {"@remotion/cli": "4.0.522", "react": "19.1.0", "react-dom": "19.1.0", "remotion": "4.0.522"},
  "devDependencies": {"@types/react": "19.1.0", "typescript": "5.8.3"}
}
JSON

# pipeline scripts
for f in tts.py genimg.py cutout.py manifest.py; do cp "$REPO/scripts/$f" "$OUT/scripts/"; done
# assets: art, hosts, sfx (not the retired synth set), music, fonts
cp -r "$REPO/public/assets" "$REPO/public/music" "$REPO/public/fonts" "$OUT/public/"
mkdir -p "$OUT/public/sfx"; cp "$REPO"/public/sfx/*.wav "$OUT/public/sfx/"
# local voice (Apache-2.0): the timed model + voice pack only
cp "$REPO/voices/kokoro/kokoro-v1.0.timed.int8.onnx" "$REPO/voices/kokoro/voices-v1.0.bin" "$OUT/voices/kokoro/"
# kit files
cp "$REPO/kit/make.py" "$REPO/kit/install.sh" "$REPO/kit/requirements.txt" "$REPO/kit/.env.example" \
   "$REPO/kit/README.md" "$REPO/kit/LICENSE.md" "$OUT/"
cp "$REPO"/kit/templates/*.md "$OUT/templates/"
# two worked examples (scripts only; buyers render them to test their install)
for ex in m10k-dream2:example-dream ai100k:example-blueprint; do
  src=${ex%%:*}; dst=${ex##*:}; mkdir -p "$OUT/content/$dst"; cp "$REPO/content/$src/script.json" "$OUT/content/$dst/"
done
printf '.env\n.venv/\nnode_modules/\nout/\n.render-tmp/\npublic/content/\n' > "$OUT/.gitignore"

# safety: no secrets in the package
if grep -rIl -E "POLLINATIONS_KEY=[A-Za-z0-9]|sk-ant-[A-Za-z0-9]" "$OUT" --exclude=.env.example 2>/dev/null; then
  echo "✗ found what looks like a secret in the package — aborting"; exit 1; fi
python3 -c "import shutil,sys; shutil.make_archive(sys.argv[1], 'zip', sys.argv[2], sys.argv[3])" "$REPO/dist/shorts-system-$VERSION" "$REPO/dist" "shorts-system-$VERSION"
du -sh "$OUT" "$REPO/dist/shorts-system-$VERSION.zip"
