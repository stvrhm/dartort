# Dartort

Darts scorer for up to 10 players. Click the board to enter each dart.

- Games: 301, 501 (optional double in and double out), Half-it, Cricket (optional cut-throat)
- In German and English: starts in the browser's language, with a switch on the start page
- Undo, finish suggestions, averages, leaderboards, saved games and sharing results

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

The app uses the Fadenkreuz logo in `public/logos/`. The other variants are in `logos/` and aren't deployed.

How the code is organized is in [coding standards](CODING_STANDARDS.md).

## Hosting

Netlify runs `pnpm run build` and serves `dist` as a static site, as set in `netlify.toml`. The page asks search engines not to list it.
