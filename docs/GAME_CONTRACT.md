# Wispwoods game contract (v1)

> Paste this whole document into the instructions of any LLM that makes a game for Wispwoods.

Wispwoods is a self-hosted game library. It installs a game by downloading a ready-built zip from the game's latest GitHub Release and serving its files in the browser. Wispwoods never builds or runs your repo's code on its server. Follow every rule below.

## 1. What a game is

- A **browser-only** game: HTML, CSS, JavaScript, canvas, WebGL, WebAssembly, or a web export from an engine (Godot, Unity, etc.). Engine exports that need browser storage or `SharedArrayBuffer` (threads) are not supported yet; see section 6.
- **No server of its own.** No backend process, no database, no required calls to outside services. The only server the game may talk to is Wispwoods, through the API in section 5.
- It must work **offline** once loaded. Bundle every asset (images, audio, fonts, libraries) in the zip. Don't load anything from CDNs.
- No ads, analytics or trackers.

## 2. Repo layout

The source layout is up to you. What matters is the **built output** (`dist/` or similar), which must look like this:

```
index.html        ← entry point, at the root of the output (required)
game.json         ← manifest, at the root of the output (optional, recommended)
thumbnail.webp    ← (or .png/.jpg) path named in game.json
...everything else the game needs
```

## 3. Paths: relative only

The game is served from a sub-folder, `/games/<id>/`, not from the site root.

- Use **relative** paths everywhere: `./assets/hero.png`, not `/assets/hero.png`.
- Vite: set `base: './'` in `vite.config.js`.
- Other bundlers: set the public path / base URL to `./`.
- Test the built output from a sub-folder before release.

## 4. `game.json` manifest (optional)

Without `game.json` the game still installs: the id comes from the repo name, the name and description from the repo (the admin can edit them before installing), the version from the release tag, and saves and high scores are off. Add `game.json` to set these yourself and to use saves and high scores.

```json
{
  "id": "endless-runner",
  "name": "Endless Runner",
  "description": "One or two sentences shown on the library card.",
  "version": "1.0.0",
  "thumbnail": "thumbnail.webp",
  "features": {
    "saves": true,
    "highScores": true
  },
  "input": ["keyboard", "touch"]
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `id` | no | Lowercase letters, digits and `-` only, max 64 characters. Unique. Never changes after the first release (it is the key for everyone’s saves and scores). |
| `name` | no | Display name, max 60 characters. |
| `description` | no | One or two sentences, max 300 characters. |
| `version` | no | Semantic version. Must match the release tag without the `v` (tag `v1.2.0` → `"1.2.0"`). |
| `thumbnail` | no | Relative path to a 16:9 PNG, JPG or WebP inside the zip, 640×360 or larger, under 500 KB. |
| `features.saves` | no | `true` if the game uses the save API. |
| `features.highScores` | no | `true` if the game submits scores. |
| `input` | no | Any of `keyboard`, `mouse`, `touch`, `gamepad`. |

## 5. Wispwoods API (saves and high scores)

Wispwoods adds a small script to your `index.html` automatically when it serves the game. **Do not include it yourself.** It gives you `window.Wispwoods`. Saves and scores belong to whichever profile is signed in; the game never handles accounts.

```js
// window.Wispwoods exists when running inside Wispwoods; it is undefined when you test locally.
const ww = window.Wispwoods;

if (ww) {
  const { profile } = await ww.ready();       // name of the signed-in profile
  const data = await ww.load();               // your last saved object, or null
  await ww.save({ level: 3, coins: 120 });    // any JSON-serialisable value, max 1 MB
  const { best } = await ww.submitScore(4821); // a number; higher is better. Returns this profile's best.
  const top = await ww.getScores(10);         // [{ profile, score, at }, ...] best first, max 20
}
```

Rules:
- **Check whether `window.Wispwoods` exists.** If it doesn't, the game must still run (for local testing) without saving.
- Every call returns a Promise and can reject (for example, if the network drops). Catch errors; never let a failed save crash the game.
- Each profile keeps **one best score** per game. Only submit numbers where higher is better (for "fastest time" games, submit a converted score).
- Save at sensible moments: level end, checkpoint, pause, game over. Don't save every frame.

## 6. The sandbox

Wispwoods runs each game in a sandboxed frame with no origin of its own. In practice:

- **Browser storage does not persist.** `localStorage` and `sessionStorage` work but only in memory (gone when the game closes); IndexedDB, the Cache API and cookies are unavailable. Keep progress in `Wispwoods.save` / `load`.
- Your own files load fine with relative paths (`fetch('./levels/1.json')`, images, audio, `.wasm`, ES modules).
- No popups, new windows, form submission or top-level navigation.
- **Downloads work:** e.g. a file built in the browser and saved with `<a download href="blob:...">`.
- **Clipboard:** copy is allowed, but browsers only offer `navigator.clipboard` on HTTPS. Over the plain `http://` tailnet address it is missing, so check for it and offer a fallback (show the text selected so the player can press Ctrl+C).
- Pointer lock, gamepads and audio work. Fullscreen: Wispwoods has a Fullscreen button; don't rely on your own.
- No outside network requests.

Behaviour in the frame:
- Fill the frame and handle resize. Don't assume a fixed window size.
- Pause when the tab is hidden (`visibilitychange`).
- Start audio only after the first click or keypress (browsers block it before then).
- Take keyboard focus on the first click; the frame may not have focus until then.
- Support touch where it makes sense; family members may play on tablets.

## 7. Publishing a release (GitHub Actions)

Every release must have a **`.zip`** asset: the built output with `index.html` at the zip's root (one wrapping folder is also accepted). Wispwoods takes the asset named `game.zip` if there is one, otherwise the first `.zip` (for example `Sniper-Web.zip`).

Example workflow, `.github/workflows/release.yml`, for an npm project that builds to `dist/`:

```yaml
name: Release
on:
  push:
    tags: ["v*"]          # runs when you push a tag like v1.2.0
permissions:
  contents: write         # lets the workflow create the release
jobs:
  release:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci
      - run: npm run build
      - name: Zip the build output
        run: cd dist && zip -r ../game.zip .
      - name: Create the release with game.zip attached
        env:
          GH_TOKEN: ${{ github.token }}
        run: gh release create "$GITHUB_REF_NAME" game.zip --title "$GITHUB_REF_NAME" --generate-notes
```

A game with no build step can skip the npm steps and zip its folder directly.

To release: update `version` in `game.json`, commit, then `git tag v1.2.0 && git push origin v1.2.0`.

### Unity WebGL builds

- Use **Decompression Fallback** (Player Settings → Publishing Settings), or set Compression Format to Disabled. With fallback on, the compressed files end in `.unityweb` and the build unpacks itself in the browser; Wispwoods needs no special server headers.
- Zip the build folder's contents (`index.html`, `Build/`, `TemplateData/`) and attach the zip to a release.
- Unity's data caching and `PlayerPrefs` storage do not persist in the sandbox: the game reloads its data each launch and `PlayerPrefs` reset when it closes.

## 8. Limits

- The zip under 200 MB, under 500 MB and 20,000 files when unpacked.
- No files outside the zip are fetched at runtime.
- The game must not try to read or change anything outside its own frame.

## Checklist before a release

- [ ] `index.html` at the root of the release zip
- [ ] All paths relative; tested from a sub-folder
- [ ] `game.json` valid, `version` matches the tag
- [ ] Thumbnail is 16:9, under 500 KB
- [ ] Runs with `window.Wispwoods` missing
- [ ] Doesn’t depend on `localStorage` / IndexedDB
- [ ] No outside network requests
- [ ] Pauses when hidden; resizes correctly
