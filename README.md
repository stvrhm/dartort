# Dartort

Darts scorer for up to 10 players. Click the board to enter each dart.

- Games: 301, 501 (optional double in and double out), Half-it, Cricket (optional cut-throat)
- Undo, finish suggestions, averages, saved games and sharing results

Everything is in `index.html`: no build step and no dependencies. Open the file in a browser to run it.
Games are stored in the browser's localStorage, so they stay on that device and that address.

## Hosting

Netlify serves the repository root, as set in `netlify.toml`. No build command is needed.
