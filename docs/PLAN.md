# Wispwoods: plan

Status: **planning**. No app code yet.

## Goal

One self-hosted web app that hosts many browser games. Every game lives in its own GitHub repo. A game is added, updated and removed from inside the app (paste a GitHub URL), never by editing `docker-compose.yml`. Wispwoods is the only service added to the compose file.

## Decisions so far

| Topic | Decision | Status |
| --- | --- | --- |
| Name | Wispwoods | Decided |
| Who uses it | Family, over Tailscale only. No public exposure, no port forwarding. | Decided |
| Kind of games | Browser-only (HTML/JS/canvas/WebGL/WebAssembly, Godot or Unity web exports). No per-game server processes. | Proposed; waiting to confirm nothing needs real-time multiplayer |
| How games are built | **Option A:** each game repo builds itself with GitHub Actions and publishes a `game.zip` Release asset. Wispwoods only downloads and unpacks. No game code runs on the server. The admin adds a game by pasting its repo link (or a release / `game.zip` link) in Manage → Add game. | Decided |
| Profiles | Netflix-style "Who's playing?" screen listing every profile. Each profile has a password. | Decided |
| Password recovery | Optional recovery email per profile. Recommendation: build admin reset first; add email later (it needs an outgoing mail account in `.env`). Password vs 4-digit PIN still open. | Open |
| Admin | One admin profile manages games and profiles. | Assumed; to confirm |
| Shared services | Per-profile, per-game saves and high scores, through a small API in Wispwoods (SQLite). | Decided |
| UI style | Immersive low-poly fantasy nature. Live Three.js world behind 2D panels; each screen has its own place and the camera flies between them. See `docs/design/README.md` and `prototype/`. | Decided |
| Frontend | JavaScript + Three.js | Decided (forced by the UI style) |
| Backend | Small, light, single process, SQLite. Language not chosen yet. | Open |

## Architecture (sketch)

```
Browser ──Tailscale──▶ Wispwoods container (one port)
                        ├─ /                UI (profile picker, library, player, admin)
                        ├─ /api/...         profiles, sessions, saves, scores, game management
                        └─ /games/<slug>/   unpacked static game files
                       data volume → /home/<user>/jellyfin/wispwoods/
                        ├─ wispwoods.db     SQLite: profiles, saves, scores, game list
                        └─ games/<slug>/    one folder per installed game
```

- **Add a game:** admin pastes a repo URL. Wispwoods reads the latest GitHub Release, downloads `game.zip`, checks `game.json`, unpacks it to `games/<slug>/` and lists it.
- **Update a game:** an "Update" button, plus an optional nightly check for new releases. No webhooks, because GitHub can't reach a Tailscale-only server.
- **Remove a game:** deletes its folder. You choose whether to keep or delete its saves and scores.
- **Isolation:** games run in a sandboxed iframe and talk to Wispwoods only through a small message API (save, load, submit score). Whether games can also use their own browser storage depends on the sandbox setting; to be decided at build time.
- **Modular:** "game" is one content type behind a common interface (fetch → validate manifest → unpack → serve). Other kinds of hosted web content can be added later as new types without a rewrite.

## Server constraints (from the server's master record)

- Runs on VM 100 (Docker), Ubuntu 24.04, Docker Compose v2.
- Add **one** service block to `/home/<user>/jellyfin/docker-compose.yml`; touch nothing else.
- Data in `/home/<user>/jellyfin/wispwoods/`. Nothing on `/mnt/disk2`.
- 8 GB RAM shared with about 18 containers: keep it light, no build tools running on the server.
- No Docker socket mount.
- Only `docker compose up -d wispwoods` or a restart of this container. Never restart the stack, the VM or the host.
- The image is published to a registry and the source lives here, so it can be rebuilt if the server dies.

## Open questions

1. Will any game need real-time multiplayer or its own server?
2. Recovery email now, or admin reset first? Password or PIN?
3. Who is admin?
4. Public or private game repos? (Private needs a GitHub token in `.env`.)
5. Your comfort with GitHub Actions and web development.
6. Port.
7. Backend language preference.

## Next steps

1. Answer the open questions.
2. Finalise `docs/GAME_CONTRACT.md`.
3. Build the first endless runner against the contract.
4. Build Wispwoods.
