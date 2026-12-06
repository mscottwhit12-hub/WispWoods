# Wispwoods game contract (DRAFT)

> Status: **draft**. Details marked *(draft)* may change before Wispwoods is built.
> Paste this whole document into the instructions of any LLM that makes a game for Wispwoods.

Wispwoods is a self-hosted game library. It installs a game by downloading a ready-built zip from the game's GitHub Releases and serving its files in the browser. Wispwoods never builds or runs your repo's code on its server. Follow every rule below.

## 1. What a game is

- A **browser-only** game: HTML, CSS, JavaScript, canvas, WebGL, WebAssembly, or a web export from an engine (Godot, Unity, etc.).
- **No server of its own.** No backend process, no database, no required calls to outside services. The only server the game may talk to is Wispwoods, through the API in section 5.
- It must work **offline** once loaded. Bundle every asset (images, audio, fonts, libraries) in the zip. Don't load anything from CDNs.
- No ads, analytics or trackers.

## 2. Repo layout

The source layout is up to you. What matters is the **built output** (`dist/` or similar), which must look like this:

```
index.html        ← entry point, at the root of the output
game.json         ← manifest, at the root of the output
thumbnail.webp    ← (or .png/.jpg) path named in game.json
...everything else the game needs
```

## 3. Paths: relative only

The game is served from a sub-folder, `/games/<id>/`, not from the site root.

- Use **relative** paths everywhere: `./assets/hero.png`, not `/assets/hero.png`.
- Vite: set `base: './'` in `vite.config.js`.
- Other bundlers: set the public path / base URL to `./`.
- Test the built output from a sub-folder before release.

## 4. `game.json` manifest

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
  "input": ["keyboard", "touch"],
  "crossOriginIsolated": false
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `id` | yes | Lowercase letters, digits and `-` only. Unique. Never changes after the first release. |
| `name` | yes | Display name, max 40 characters. |
| `description` | yes | Max 200 characters. |
| `version` | yes | Semantic version. Must match the release tag without the `v` (tag `v1.2.0` → `"1.2.0"`). |
| `thumbnail` | yes | Relative path to a 16:9 image, 640×360 or larger, under 500 KB. |
| `features.saves` | yes | `true` if the game uses the save API. |
| `features.highScores` | yes | `true` if the game submits scores. |
| `input` | no | Any of `keyboard`, `mouse`, `touch`, `gamepad`. |
| `crossOriginIsolated` | no | `true` if the game needs `SharedArrayBuffer` (for example, Godot 4 web exports with threads). Wispwoods then serves it with the needed headers. *(draft)* |

## 5. Wispwoods API (saves and high scores) *(draft)*

The game runs inside a sandboxed frame. It talks to Wispwoods through a small script that Wispwoods provides. Saves and scores belong to whichever profile is signed in; the game never handles accounts.

```js
// Available as window.Wispwoods when running inside Wispwoods; undefined otherwise.
const ww = window.Wispwoods;

if (ww) {
  await ww.ready();                    // resolves when the bridge is connected
  const data = await ww.load();        // your last saved object, or null
  await ww.save({ level: 3, coins: 120 }); // any JSON-serialisable object, max 1 MB
  await ww.submitScore(4821);          // a number; higher is better
  const top = await ww.getScores(10);  // [{ profile, score, at }, ...]
}
```

Rules:
- **Check whether `window.Wispwoods` exists.** If it doesn't, the game must still run (for local testing). Fall back to no saving, or to `localStorage`.
- **Don't rely on `localStorage` or IndexedDB for progress inside Wispwoods.** Use `save` and `load`, so progress follows the profile across devices.
- Save at sensible moments: level end, checkpoint, or pause. Don't save every frame.

## 6. Behaviour in the frame

- Fill the frame and handle resize. Don't assume a fixed window size.
- Support fullscreen if you can; Wispwoods also has its own fullscreen button.
- Pause when the tab is hidden (`visibilitychange`).
- Start audio only after the first click or keypress (browsers block it before then).
- Support touch where it makes sense; family members may play on tablets.

## 7. Publishing a release (GitHub Actions)

Every release must have one asset named exactly **`game.zip`**: the built output with `index.html` and `game.json` at the zip's root, not inside a sub-folder.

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

## 8. Limits

- `game.zip` under 100 MB *(draft)*.
- No files outside the zip are fetched at runtime.
- The game must not try to read or change anything outside its own frame.

## Checklist before a release

- [ ] `index.html` and `game.json` at the root of `game.zip`
- [ ] All paths relative; tested from a sub-folder
- [ ] `game.json` valid, `version` matches the tag
- [ ] Thumbnail is 16:9, under 500 KB
- [ ] Runs with `window.Wispwoods` missing
- [ ] No outside network requests
- [ ] Pauses when hidden; resizes correctly
