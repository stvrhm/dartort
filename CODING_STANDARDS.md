# Coding standards

Taken over from mundpropaganda-remixed, cut down to what this app needs.

## Where things live

- `app/rules.ts`: the rules of every game. No DOM, no storage. A game is a list of throws and every score is derived by replaying it.
- `app/finishes.ts`: which darts to throw to finish, or to leave a finish.
- `app/stats.ts`: the leaderboard and the players' statistics, worked out from saved games.
- `app/bot.ts`: the computer opponent: what it aims at and where its darts land.
- `app/store.ts`: the app's data and every action on it. Data is replaced, never changed in place. Components listen for `change`.
- `app/address.ts`: the language in the page's address, `/de/` or `/en/`.
- `app/texts.ts`: every word on screen, in German and English. New text goes there in both languages.
- `app/format.ts`: turns games and results into those words.
- `app/ui/`: one file per part of the screen. `app.tsx` puts them together. The pages (new game, saved games, leaderboard, statistics) are `#` addresses, listed in `header.tsx`. The only HTML pages are `/`, `/de/` and `/en/`, all made from `index.html` (`PAGES` in `scripts/assets.ts`).
- `app/ui/cube/compositions.ts`: the layout helpers.
- `app/styles/`: `app.css` is the entry and sets the layer order; `theme.css` has the design tokens, `compositions/` the layouts and `blocks/` one file per part of the screen.
- `public/`: files served unchanged.
- `scripts/`: the development server and the static build, both around Remix's asset compiler (`assets.ts`). Scripts can't import CSS; styles start at `app/styles/app.css`.

## Layout and styling (CUBE)

- Layout comes from the compositions, added in the component: `mix={flow('var(--spacing-s)')}`. The helpers only add the class and custom properties. Their CSS is copied from cube-style-system v0.4.0; keep it unchanged so it can be compared. A layout they can't do is a block marked "Bespoke" that says why.
- The composition around elements makes the space between them. Elements set no margins of their own, except to centre themselves, or a negative one that lines up a quiet button's text or icon with the card's content.
- `flow` on an element also sets the space above it when its parent is a `flow`. Wrap it in a `div` to keep the parent's space.
- A block holds the look of one part. It never sets `gap` or `display` on an element that has a composition; the layer order would ignore it anyway.
- Spacing and sizes come from tokens or `variables.css`, and properties are logical (`margin-inline`, not `margin-left`).
- Colors come from the `--color-*` roles in `theme.css`; [the design system](DESIGN.md) says what each is for. Never use a `--palette-*` step or a raw color in a block or component.
- A styled list has `role="list"`, which removes its bullets and keeps it a list in Safari.

## Saved games

People have games stored under the localStorage key `darts301`. Keep the key, keep reading every older format, and add a test when the format changes.

## Lint rules

`pnpm lint` enforces the style; exceptions are overrides in `.oxlintrc.json`, each with its reason. The ones that come up most:

- Locals are `let`, module-scope bindings `const`. Named functions are declarations.
- Conditions compare explicitly: `=== true`, `!== ''`, `length > 0`. Only a possibly missing object may stand alone.
- Parameters are readonly, object keys are sorted, numbers with a meaning get a name.
- No nested ternaries, `forEach` or `reduce`.

## Tests

- Tests sit beside their module (`rules.test.ts`); shared helpers are in `test/`.
- Rules are tested directly. The page is tested by using it the way a player does, through `test/page.tsx`.
- Page tests are named `*.test.browser.tsx` and run in Chromium through Playwright. They load no app styles, so check visual changes in the running app.
