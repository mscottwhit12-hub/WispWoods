# Wispwoods UI prototype

A single self-contained page (`index.html`) showing the look and the motion of the Wispwoods interface. **Not the real app**: no server, no real games, no GitHub calls. Profiles and slots are stored only in the browser that opens it.

## Open it

Download `index.html` and open it in a browser. Needs internet access the first time to load Three.js r128 (from cdnjs) and the Google fonts.

## What it shows

Every screen has its own low-poly place. The camera flies over the land between them when you change screens.

| Screen | Place |
| --- | --- |
| Who's playing (profile picker) | Firefly Glade |
| Library and play screen | Crystal Hollow |
| Manage (admin) | Highwatch Keep |
| Add game | Skyfall Isles |
| Create profile | Emberleaf Vale |

- Any password signs in. Player 1 is the admin.
- Library cards are empty game slots. "Add game" runs fake checks and adds another empty slot.
- Motion is on by default; the "Motion" button in the top bar turns it off.
