# Wispwoods

A self-hosted family game library with an immersive low-poly 3D interface. Each screen is its own place in one big world (Firefly Glade, the Wispwood Citadel, Crystal Hollow, Skyfall Isles, Emberleaf Vale) and the camera flies between them.

- Netflix-style "Who's playing?" profiles with passwords. The first profile is the admin.
- Games are browser-only and live in their own GitHub repos. The admin adds one by **pasting its GitHub link** in Manage → Add game. Wispwoods downloads the latest release's zip (`game.zip`, or else the first `.zip`, e.g. a Unity `Sniper-Web.zip`); it never runs repo code on the server.
- Per-profile saves and family high scores for every game.
- One small container (Node.js + SQLite), one data folder.

Game makers: follow [`docs/GAME_CONTRACT.md`](docs/GAME_CONTRACT.md).

## Deploy

The image is built by GitHub Actions on every push to `main` and published as `ghcr.io/mscottwhit12-hub/wispwoods:latest`.

### 1. Create the data folder

```bash
mkdir -p /home/<user>/jellyfin/wispwoods
```

`mkdir -p` creates the folder (and any missing parent folders) and does nothing if it already exists. Run it as your normal user so the folder belongs to you (user ID 1000), which is the account the container runs as.

### 2. Add the service to `docker-compose.yml`

Add this under `services:`, indented like your other services. Change the left-hand port if 8790 is taken.

```yaml
  wispwoods:
    image: ghcr.io/mscottwhit12-hub/wispwoods:latest
    container_name: wispwoods
    restart: unless-stopped
    user: "1000:1000"
    ports:
      - "8790:8080"
    volumes:
      - /home/<user>/jellyfin/wispwoods:/data
    environment:
      - WISPWOODS_GITHUB_TOKEN=${WISPWOODS_GITHUB_TOKEN:-}
    mem_limit: 256m
```

| Line | What it does |
| --- | --- |
| `image` | Where Docker downloads the app from (GitHub's container registry). `latest` is the newest build of `main`. |
| `container_name` | A fixed name, so `docker logs wispwoods` works. |
| `restart: unless-stopped` | Starts it again after a crash or reboot, unless you stopped it yourself. |
| `user: "1000:1000"` | Runs as your user account instead of root, so files in the data folder belong to you. Same job as `PUID`/`PGID` on LinuxServer images. |
| `ports: "8790:8080"` | `HOST:CONTAINER`. The app listens on 8080 inside; you open port 8790 on the VM. |
| `volumes` | The data folder on the VM becomes `/data` inside: database, profiles, saves, scores and installed games. Survives updates. This is what you back up. |
| `WISPWOODS_GITHUB_TOKEN` | Only for **private** game repos. Reads the value from `.env`; empty means "no token", which is fine for public repos. |
| `mem_limit: 256m` | Caps its RAM so it can't crowd the other containers. |

### 3. Start only this service

```bash
cd /home/<user>/jellyfin && docker compose up -d wispwoods
```

`up -d wispwoods` downloads the image, creates the container and starts it in the background. Naming the service means **no other container is touched**.

### 4. Open it

`http://<vm-tailscale-name>:8790` from any device on your tailnet. The first screen asks you to create the admin profile.

## Operate

- **Add a game:** sign in as admin → Manage → Add game → paste the repo link (`https://github.com/owner/repo`) → check the preview → Install. Any `.zip` asset works; `game.json` is optional (without it, edit the name and description in the preview). A release link (`…/releases/tag/v1.2.0`) pins that exact version.
- **Update a game:** Manage shows "vX available" (checked every night, or press "Check for updates") → Update.
- **Remove a game:** Manage → Remove. You choose whether to keep saves and scores.
- **Forgotten password:** admin → Manage → Profiles → Set new password.
- **Update Wispwoods itself:** `docker compose pull wispwoods && docker compose up -d wispwoods` (downloads the newest image, then recreates only this container; data is kept).
- **Back up:** `/home/<user>/jellyfin/wispwoods/` (stop the container first for a perfectly consistent copy of `wispwoods.db`).
- **Logs:** `docker logs --tail 100 wispwoods`.

### Private game repos

Create a fine-grained GitHub token with **read-only "Contents"** access to the game repos. Put it in the `.env` file next to `docker-compose.yml` yourself:

```
WISPWOODS_GITHUB_TOKEN=<your token>
```

Then `docker compose up -d wispwoods` to apply it. Never paste the token into the compose file or a chat.

## Remove Wispwoods

1. `docker compose stop wispwoods && docker compose rm -f wispwoods`
2. Delete the `wispwoods:` block from `docker-compose.yml`.
3. Optionally delete `/home/<user>/jellyfin/wispwoods/` (this deletes all profiles, saves and games).

## Develop

```bash
npm install
npm run vendor   # copies three.min.js into public/vendor
npm start        # http://localhost:8080, data in ./data
```

Layout: `server/` (Node, no framework; `games.js` is the game content type), `public/` (UI: `index.html`, `app.js`, `world.js` 3D world, `sdk/` game bridge), `prototype/` (the original design prototype), `docs/`.
