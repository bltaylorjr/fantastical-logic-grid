# Vox on the Oracle server

Bobby asked on 2026-11-05 to keep Vox, the voice engine, on the Oracle server
once it's running, so the admin app can use it on any device (Windows, Mac,
phone, any browser) with nothing to download. Until then, the Windows admin app
runs Vox on the computer (desktop-admin/README.md), and nothing changes.

```
admin dashboard (any device) ──HTTPS, signed in──▶ Worker flg-api ──Cloudflare Tunnel (PUZZLES)──▶ puzzle server ──▶ flg-vox
  Voice engine page            /admin/v1/vox/v1/...   admins only, adds PUZZLE_KEY   /vox/v1/...    adds Vox's   172.30.0.11:5150
                                                                                  172.30.0.10    own key
```

- **Private.** Vox listens only on the server's private `flg` network. The
  Worker reaches it through the puzzle server (2026-12-12, Bobby: "build vox
  into admin app instead of pc files"): the same tunnel and key as the puzzles
  (`PUZZLES`, `PUZZLE_KEY`), for signed-in admins only. The puzzle server passes
  `/vox/v1/...` on to Vox and adds Vox's own admin key, `/opt/flg-puzzles/vox/key`,
  which the deploy workflow makes the first time. No key reaches a browser, and
  nothing is set up in Cloudflare or GitHub for Vox.
- **Whisper included.** The container installs `vox-engine/requirements.txt`
  (CPU PyTorch, faster-whisper and the rest) into `/opt/flg-vox/data/venv` and
  downloads Whisper's small model. It does this again only when the list changes.
- **Real voices from the start.** Vox installs its base voices (Kokoro, an open
  model that runs on a processor) by itself, and speaks with them until its own
  model, trained on Kaggle's free GPU, is clearer (docs/VOX-GPU-TRAINING.md).
  The image includes espeak-ng for their pronunciation, so an existing server
  needs `sudo bash /opt/flg/setup.sh` run once more to rebuild the image.
- **Data stays put.** Voices, models, learning and the cache live in
  `/opt/flg-vox/data`; releases only replace the code.
- **Updates on their own.** `.github/workflows/vox-server.yml` deploys every
  change to `vox-engine/` on main: it copies the release next to the puzzle
  server's, switches `current`, and the container restarts on it within
  15 seconds. If the admin app can reach Vox but the new release doesn't answer
  within 10 minutes, the previous release is put back.
- **Trains itself, inside the free size.** On the server automatic training is on
  (`VOX_AUTOTRAIN=1`; see `vox-engine/vox/autotrain.py` and the Voice engine page,
  Learning > Automatic training). Each night from 1 to 6 a.m., when the server
  isn't busy, using one core:
  - it gathers openly licensed speech by single dictionary words (no names,
    places or channels), and Whisper transcribes and identifies the language;
  - it learns dialect pace and melody from recordings that name their region,
    and counts vocabulary per language;
  - it trains, and puts a new model live only if Whisper hears more of its
    words than the live model's;
  - it checks accuracy on a rotating sample of dictionary words.

  All of it stays inside a 40 GB storage budget.
- **Daily cleanup and repair** of the whole server: docs/SERVER-MAINTENANCE.md.
- **The page switches by itself.** When `GET /admin/v1/vox-server` says ready,
  the Voice engine page uses the server on every device. In the Windows app it
  stops the computer's own Vox, turns off starting it with the app, and offers
  "Use Vox on this computer instead" (and back).

| Part | Where |
| --- | --- |
| `vox-engine/deploy/run.sh` | What the container runs: install, Whisper, practice model, `vox serve`, restart on a new release |
| `scripts/runner/oracle-cloud-init.sh` (step "Vox voice engine") | Folders, the key in `/opt/flg/vox.env`, the small base image, the `flg-vox` container |
| `server/src/vox.js` | The Worker's pass-through (`/admin/v1/vox/...`), `vox-server` status, public `vox-health` (release only) |
| `puzzle-server/server.mjs` (`voxPass`) | Passes `/vox/v1/...` on to Vox with Vox's key; 503 `vox_not_set_up` until the key exists |
| `.github/workflows/vox-server.yml` | Makes Vox's key once, deploys and checks each release (whenever the Oracle runners are on) |

## Turning it on (once the Oracle server is running)

The puzzle server must be answering (docs/PUZZLE-SERVER.md). One step, about
15 minutes, most of it waiting:

1. Connect to the server, as in the puzzle-server steps, get the newest setup
   script and run it so it adds the Vox container:
   `curl -fsSL https://raw.githubusercontent.com/bltaylorjr/fantastical-logic-grid/main/scripts/runner/oracle-cloud-init.sh | sudo tee /opt/flg/setup.sh >/dev/null && sudo bash /opt/flg/setup.sh`
   (Skip this if `sudo docker ps` already lists `flg-vox`.)
2. That's all. **Deploy Vox to the server** runs by itself on every Vox change
   (or run it from the Actions tab). The first start installs PyTorch and
   Whisper (about 10 minutes); then the **Voice engine** page on any device
   says **Connected to Vox on the server**, and the Windows admin app stops
   running Vox on the computer.

Older set-ups that made a `flg-vox` VPC Service and a `VOX_KEY` secret don't
need them any more; both can be deleted.

To bring your voices over from the Windows computer, copy the `voices` and
`learning` folders from the app's Vox data folder (Voice engine > More > Open
Vox's data folder) to `/opt/flg-vox/data` on the server. Claude can do this for you.

## Checking on it

- Container: `sudo docker logs --tail 40 flg-vox`
- From anywhere: `https://flg-api.btay74.workers.dev/admin/v1/vox-health`
  answers `{"ok":true,"release":"…"}`
- Memory: the container is capped at 6 GB, next to the puzzle server (6 GB)
  and the runners (5 GB each), with 8 GB of swap. Training a large model there
  is slow; for training, use a computer with a graphics card or Kaggle (Vox's README).
