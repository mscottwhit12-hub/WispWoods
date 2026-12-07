# Wispwoods UI prototype

A single self-contained page (`index.html`) showing the look and the motion of the Wispwoods interface. **Not the real app**: no server, no real games, no GitHub calls. Profiles and slots are stored only in the browser that opens it.

## Open it

Download `index.html` and open it in a browser. Needs internet access the first time to load Three.js r128 (from cdnjs) and the Google fonts.

## What it shows

Every screen has its own low-poly place, miles apart in one big world with mountain ranges between them and giant snow-capped peaks on the horizon. Changing screens launches a fast flight (about 2 seconds) over the mountains, with a wide field-of-view rush and speed streaks.

| Screen | Place |
| --- | --- |
| Who's playing (profile picker) | Firefly Glade |
| Library and play screen | The Wispwood Citadel: a castle town in a wide valley, with townsfolk, carts, windmills, a dragon and balloons |
| Manage (admin) | Crystal Hollow |
| Add game | Skyfall Isles |
| Create profile | Emberleaf Vale |

It is heavy (about 300,000 ground triangles plus thousands of objects): fine on a desktop, may stutter on phones or tablets.

- Any password signs in. Player 1 is the admin.
- Library cards are empty game slots. "Add game" runs fake checks and adds another empty slot.
- Motion is on by default; the "Motion" button in the top bar turns it off.
