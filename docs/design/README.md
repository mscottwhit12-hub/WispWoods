# Wispwoods design direction

Concept screens (private canvas): https://claude.ai/artifact/VDWk5Uusoy2Ht3eHKA1xTY
Open the **Low-poly forest** page. "Flat v1" is the earlier, rejected direction, kept for comparison.

## Direction

An immersive, low-poly fantasy forest. The app is not a game itself, but it should feel like stepping into a world: a clearing at dusk, fireflies, crystals, a castle on a distant cliff.

- **Background:** a live **Three.js** scene, flat-shaded low-poly (no textures), generated in code: trees, pines, rocks with moss, mushrooms, glowing crystals, a castle.
- **Motion:** slow camera drift, swaying trees, blinking fireflies, slight mouse parallax. Each screen has its own camera position (the profile picker in a clearing; the library further down the path).
- **UI:** normal 2D HTML panels floating over the scene: dark translucent "forest glass" with a faint warm border, so text stays sharp and readable.
- **Performance:** rendering runs on the viewer's device, not the server. The scene **pauses while a game is playing**. A "reduce motion / still background" setting, also chosen automatically on weak devices or when the system asks for reduced motion, swaps in a static image.

## Tokens (from the concept screens)

| Role | Value |
| --- | --- |
| Base / deep forest | `#12241C` |
| Panel | `rgba(14,26,22,0.66–0.78)` + `backdrop-filter: blur(10px)` |
| Panel border | `rgba(255,233,180,0.16)` |
| Text | `#F3EEDD` |
| Muted text | `#D6D0BA` / `#C8C3AE` |
| Accent (firefly amber) | `#FFC86B`; text on it `#1B2A22` |
| Secondary (moss) | `#9BD06B` / `#BFE39A` |
| Crystal | `#8E7CF0` |
| Display font | Cinzel 700 (headings, logo, uppercase-friendly) |
| Body font | Nunito 400/600/700 |

Profiles are faceted gem tiles, one colour per profile.

## Asset licensing

- Prefer procedural geometry (made in code).
- If ready-made models are used, only **CC0** packs (for example Kenney, Quaternius).
- Do **not** use Synty POLYGON assets: paid, and their license forbids redistributing them in a public repo.
- Reference images were used for style only; no characters or artwork are copied from them.
