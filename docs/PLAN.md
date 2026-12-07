# Wispwoods: plan

Status: **v1 built**. Image published by GitHub Actions; not yet deployed on the server.

## Goal

One self-hosted web app that hosts many browser games. Every game lives in its own GitHub repo. A game is added, updated and removed from inside the app (paste a GitHub link), never by editing `docker-compose.yml`. Wispwoods is the only service added to the compose file.

## Decisions

| Topic | Decision |
| --- | --- |
| Name | Wispwoods |
| Who uses it | Family, over Tailscale only. No public exposure, no port forwarding. |
| Kind of games | Browser-only (HTML/JS/canvas/WebGL/WebAssembly). No per-game server processes. Real-time multiplayer is out of scope for v1. |
| How games are built | **Option A:** each game repo builds itself (GitHub Actions or locally, e.g. Unity) and publishes a `.zip` Release asset (`game.zip` preferred, else the first `.zip`); `game.json` optional. Wispwoods only downloads and unpacks. The admin pastes the repo link (or a release / `game.zip` link) in Manage → Add game. |
| Profiles | "Who's playing?" screen listing every profile. Password per profile, minimum 4 characters (a PIN works). Anyone can create a player profile from that screen. |
| Admin | The first profile created is the admin. Admins add/update/remove games and set new passwords / delete profiles. |
| Password recovery | Admin sets a new password. An optional recovery email can be stored per profile; sending reset emails is not built (needs an outgoing mail account). |
| Shared services | Per-profile, per-game saves (≤1 MB) and one best score per profile per game, through a postMessage bridge the server injects into each game. |
| Game isolation | Games run in a sandboxed iframe with an opaque origin: no access to the app, cookies or browser storage. |
| UI | Immersive low-poly world (Three.js r128, served locally). Each screen is its own place; fast camera flights between them. Motion on by default with a switch. |
| Stack | Node.js 22 (built-in `node:sqlite`, `node:http`), two dependencies (`three`, `yauzl`). Image `node:22-alpine`. |
| Image | `ghcr.io/mscottwhit12-hub/wispwoods:latest`, built on every push to `main`. |

## Architecture

```
Browser ──Tailscale──▶ wispwoods container (port 8080 inside)
                        ├─ /                UI: index.html, app.js, world.js, vendor/three.min.js
                        ├─ /api/...         profiles, sessions, games, saves, scores, admin
                        ├─ /sdk/            bridge script injected into every game
                        └─ /games/<id>/     unpacked game files (CORS open, sandboxed on the page)
                       /data  →  /home/<user>/jellyfin/wispwoods/
                        ├─ wispwoods.db     SQLite
                        ├─ games/<id>/      one folder per installed game
                        └─ staging/         temporary downloads (cleared on start)
```

- **Add:** GitHub API → latest (or named) release → `game.zip` (≤200 MB) → unpack with path checks (≤500 MB, ≤20,000 files) → validate `game.json` → preview → install (atomic folder swap).
- **Update:** button per game; nightly check marks "vX available" (looks only, never auto-installs).
- **Remove:** deletes files; optionally keeps saves and scores.
- **Modular:** `server/games.js` is the "game" content type; other hosted content types can be added beside it.

## Server constraints (from the server's master record)

- Runs on VM 100 (Docker), Ubuntu 24.04, Docker Compose v2.
- Add **one** service block to `/home/<user>/jellyfin/docker-compose.yml`; touch nothing else.
- Data in `/home/<user>/jellyfin/wispwoods/`. Nothing on `/mnt/disk2`.
- `mem_limit: 256m`; no build tools on the server.
- No Docker socket mount.
- Only `docker compose up -d wispwoods` / pull / restart of this container. Never restart the stack, the VM or the host.

## Still to confirm before deploying

1. Free host port (default 8790): check `docker ps --format "table {{.Names}}\t{{.Ports}}"`.
2. User ID 1000:1000: check with `id`.
3. Public or private game repos (private needs `WISPWOODS_GITHUB_TOKEN` in `.env`).
4. The GHCR package is public (Package settings → visibility), so the server can pull without logging in.

## Next steps

1. Deploy (README → Deploy).
2. Make the endless runner follow `docs/GAME_CONTRACT.md` and publish its first release.
3. Add it from Manage → Add game.
