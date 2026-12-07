# Wispwoods design direction

Concept screens (private canvas): https://claude.ai/artifact/VDWk5Uusoy2Ht3eHKA1xTY
Open the **Low-poly forest** page. "Flat v1" is the earlier, rejected direction, kept for comparison.

## Direction

An immersive, low-poly fantasy forest. The app is not a game itself, but it should feel like stepping into a world: a clearing at dusk, fireflies, crystals, a castle on a distant cliff.

- **Background:** a live **Three.js** scene, flat-shaded low-poly (no textures), generated in code: trees, pines, rocks with moss, mushrooms, glowing crystals, a castle.
- **Motion:** slow camera drift, swaying trees, blinking fireflies, slight mouse parallax. Each screen has its own camera position (the profile picker in a clearing; the library further down the path).
- **UI:** normal 2D HTML panels floating over the scene: dark translucent "forest glass" with a faint warm border, so text stays sharp and readable.
- **Performance:** rendering runs on the viewer's device, not the server. The scene **pauses while a game is playing**. Motion is on by default (the user's choice); a "Motion" switch freezes the world. A fallback for very weak devices is still to decide.

## Places and camera flights

Working prototype: `prototype/index.html`. Each screen has its own place, miles apart in one large world with ridged mountain ranges between them and a ring of giant snow-capped peaks on the horizon. Changing screens launches a fast flight (about 2 s): a hard climb above the ridges, a rush across, a braking dive into the next place, with a wide field-of-view kick, speed streaks and the haze pulled back. Sky, fog and light blend by position on the way. The place name fades in on arrival.

| Screen | Place | Mood |
| --- | --- | --- |
| Who's playing | Firefly Glade | Dusk forest clearing, path, wisps, fireflies |
| Library / play | The Wispwood Citadel | Golden afternoon; castle on a mound in a wide valley, two wall rings, town, roads, fields, townsfolk and carts, windmills, chimney smoke, a circling dragon, balloons |
| Manage | Crystal Hollow | Night; giant glowing mushrooms, crystal spires, rising spores |
| Add game | Skyfall Isles | Bright lake, floating islands with waterfalls |
| Create profile | Emberleaf Vale | Autumn woods, falling leaves, stone circle |

Motion is on by default, with a switch to turn it off.

## The login cinematic: the Heartroot cavern

Plays once after signing in with a password (about 23 s, no UI; Esc or click skips; "Replay cinematic" at the top left of the Citadel screen). Path: Firefly Glade → cave mouth in the northern hillside → crystal-lined cave road down → the Heartroot cavern, circling three-quarters of the way round → second cave road up → out at ground level in the Citadel valley → castle view.

### The Rootkin (why everything is there)

| What you see | Who / why |
| --- | --- |
| The Heartroot (tree of life) | The reason the cavern is lived in: it keeps the cavern warm, its glowing fruit lights and feeds the people, its pale branch tips glow. |
| Skylight and light shafts | Sun reaches the floor and the terrace gardens; smoke from every hearth escapes through it. |
| Cliff terraces (6 levels) | The walls are too steep to live on, so the Rootkin carved flat ledges: one clan per level, every home facing the tree. Parapets at the edge keep children from falling. |
| Pod homes against the cliff | Round wooden houses with thatch or moss roofs, doors facing the tree, glowing window bands, some with chimneys. |
| Planter boxes at terrace edges | Gardens placed where the skylight light lands; crops in greens, yellows and oranges. |
| Council hearths on round platforms | Each clan level's meeting and cooking place: stone fire ring, cauldron on a tripod, log benches, people gathered round, smoke rising. |
| Kitchens and market stalls | Smaller fires with cooks between homes; stalls with pastel awnings for trading. |
| Carved stairs | Link each terrace level to the next along the cliff face. |
| Basket lifts | Haul water from the falls and food between levels; baskets move up and down on ropes. |
| Rope bridges to the trunk | Carry daily offerings and fruit harvests; people crossing. They arrive at shrine rings on the trunk lined with lanterns. |
| Standing stones round the pool | Festival gathering place; pilgrims walk circles around the pool with small offering lights. |
| Prayer-flag strings | From the top terrace up into the canopy. |
| Lantern strings and crystal lamps | Light every terrace; the pastel crystals are mined from the cave roads. |
| Cave roads with hanging lamps | The Rootkin's trade routes to the Glade and the Citadel. |
| Waterfalls | Fresh water from high ledges. |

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
