# Moving the Nivor ad generator: Chromebook → Dell (32 GB)

## What's in the bundle
| Folder | What it is |
|---|---|
| `stickman-skits/` | The film engine: Remotion comps (`src/`), render + Telegram scripts, voices, SFX/music/HDRI, lab, `dist/` packs, finals in `out/`, full git history |
| `nivor-ops/` | Sample autopilot (`samples/`), inbox autopilot, lead watch, social/Buffer, **`.env` with all API keys**, state (lead baselines, bot offsets) |
| `badads/` | Test renders + finals (launch-final, outro-v3, …) |
| `.claude/…/memory` | Claude's memory of every rule and decision, so the new machine knows the project |
| `adgen-move/` | This kit: requirements, cron list, setup script |

Left out because the setup rebuilds them: `node_modules`, Python `.venv`s, render frame dumps.

> ⚠️ The bundle contains live API keys (`nivor-ops/.env`). Move it by USB or your private Drive only. Don't post it anywhere.

## On the Chromebook
1. Plug in a USB drive (8 GB or more), or make a folder in Google Drive.
2. Files app → right-click the USB / Drive folder → **Share with Linux**.
3. In the terminal: `bash ~/adgen-move/pack.sh /mnt/chromeos/removable/<USB-NAME>/nivor-adgen`

## On the Dell
1. **Windows:** open PowerShell as admin and run `wsl --install -d Ubuntu`, then reboot.
   When Ubuntu asks for a username, use **`rj2985728`** so every path stays the same. (A different name also works, because the script rewrites the paths.)
   *If the Dell runs Ubuntu natively, skip this step.*
2. Copy the `nivor-adgen` folder from the USB into Ubuntu. From Windows it shows up as `\\wsl$\Ubuntu\home\rj2985728\`; in Ubuntu the USB is under `/mnt/d/…`.
3. `cd ~/nivor-adgen && bash setup-dell.sh`
4. Run `claude` and log in.
5. Smoke test: `cd ~/stickman-skits && npx remotion still NivorOutroV3 ~/badads/dell-test.png --frame=60`
6. Test Telegram: `python3 ~/stickman-skits/scripts/tg_send.py ~/badads/launch-final/NivorLaunch.mp4 "Dell test"`

## Cutover (do it in this order, or leads get double-emailed)
1. **Chromebook:** `crontab -e` and comment out the five `nivor-ops` lines. Two machines polling the same Telegram bot and inbox will fight over it.
2. **Dell:** `crontab ~/adgen-move/crontab-adgen.txt`. On WSL, cron also needs `sudo service cron start`. To start it on boot, add these two lines to `/etc/wsl.conf`: `[boot]` and `command="service cron start"`.
3. Watch `~/nivor-ops/samples/state/tick.log` for a minute.

## What 32 GB changes
The Chromebook rules ("render in halves", `--muted` splits, the 2-core limits, the `--gl=swangle` workaround) exist only because that machine had 2.7 GB of RAM and no swap. On the Dell, try full renders in one pass with `--concurrency=6` or so. Also try `--gl=angle` for 3D. Once that's confirmed, tell Claude so it can update its memory.
