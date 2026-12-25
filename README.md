# Dartort

Darts scorer for up to 10 players. Click the board to enter each dart.

- Games: 301, 501 (optional double in and double out), Half-it, Cricket (optional cut-throat)
- Undo, finish suggestions, averages, leaderboards, saved games and sharing results

Open `index.html` in a browser to run the app. No build step or dependencies are needed.
Keep `logos/fadenkreuz/` and `favicon.ico` alongside it for the logo and browser icons.
Games are stored in the browser's localStorage, so they stay on that device and that address.

## Hosting

Netlify serves the repository root, as set in `netlify.toml`. No build command is needed.

## Tests

Run `node --test` in the repository root. It needs a current version of Node.js and nothing else.

The tests run the script from `index.html` on a small fake page. They cover the rules and what the buttons do,
but not layout or styling, so check visual changes in a browser.
