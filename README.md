# Dartort

Darts scorer for up to 10 players. Click the board to enter each dart, or use the number pad, which phones show first.

- Games: 301, 501, 701, 1001 (optional double in, double out and master out), Cricket (optional cut-throat), Half-it
- Legs and sets, with a new player starting each leg
- Practice: a checkout ladder from 121, Bob's 27, and every double in order
- Computer opponents that play at an average of 30 to 100
- In German and English: starts in the browser's language, with a switch in the header
- Undo, finish suggestions, leaderboards, saved games, and results laid out for WhatsApp
- Statistics per player: first nine, checkout percentage, best finish, best leg, 180s and the trend
- Keeps the screen on during a game

Games are stored in the browser's localStorage, so they stay on that device and that address.

## Development

Built with [Remix 3](https://remix.run) components and its asset compiler; there is no bundler. Needs Node.js 24.3 or newer and pnpm.

```sh
pnpm install
pnpm dev      # Start the app; open pages update when you save
pnpm build    # Build the static site into dist
pnpm preview  # Serve that build
pnpm check    # Types, lint, format, unused code and tests
pnpm format   # Format the code
```

The page tests run in Chromium. Download it once, and again after a Playwright update: `pnpm exec playwright install chromium`.

Every pull request runs `pnpm check` on GitHub. `pnpm setup:worktree` installs the dependencies and a pre-commit hook that lints and format-checks the staged files.

The app uses the Fadenkreuz logo in `public/logos/`. The other variants are in `logos/` and aren't deployed.

How the code is organized is in [coding standards](CODING_STANDARDS.md).

## Hosting

Netlify runs `pnpm run build` and serves `dist` as a static site, as set in `netlify.toml`. The build takes the site's address from Netlify's `URL` variable, for the canonical link and the preview image in chats. Those images, `public/og-image-*.png`, are 1200 × 630 screenshots of `logos/og-image.html`.

The build writes three pages that load the same app: `/` follows the browser's language or the one the player chose, while `/de/` and `/en/` have a fixed language so search engines can list both. They share their saved games.
