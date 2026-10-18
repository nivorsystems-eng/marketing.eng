# marketing.eng — Nivor ad generator

| Folder | What it is |
|---|---|
| `stickman-skits/` | Film engine: Remotion comps (`src/`), render, SFX and Telegram scripts, voices, playbooks |
| `nivor-ops/` | Sample autopilot (`samples/`), inbox autopilot, lead watch, social/Buffer |
| `adgen-move/` | Machine setup kit: requirements, cron list, `SETUP-DELL.md` |

Not in git (sent separately via PairDrop as `keys-and-state.tar.gz`): both `.env` key files, the bot state folders, Claude memory.

## New machine (Ubuntu / WSL, user `rj2985728`)
```bash
gh auth login
gh repo clone nivorsystems-eng/marketing.eng ~/marketing.eng
for d in stickman-skits nivor-ops adgen-move; do ln -s ~/marketing.eng/$d ~/$d; done   # scripts expect ~/stickman-skits, ~/nivor-ops
tar -xzf ~/Downloads/keys-and-state.tar.gz -C ~
cd ~/stickman-skits && bash scripts/cloud-setup.sh
python3 -m venv ~/nivor-ops/.venv && ~/nivor-ops/.venv/bin/pip install -r ~/adgen-move/requirements-nivor-ops.txt
```
Then follow the cutover in `adgen-move/SETUP-DELL.md`: turn off the Chromebook crons **first**, then run `crontab ~/adgen-move/crontab-adgen.txt`.
