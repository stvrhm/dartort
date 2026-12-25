# Design system

A quiet, neutral dark page, so the dartboard stands out. The Fadenkreuz logo (`public/logos/fadenkreuz`) lends two blues as accents. The values live in `app/styles/theme.css` and `app/styles/variables.css`; this page says how to use them.

Components use the `--color-*` roles, never the `--palette-*` steps behind them.

| Role                                | Use it for                                                     |
| ----------------------------------- | -------------------------------------------------------------- |
| `--color-ground`                    | The page                                                       |
| `--color-panel`                     | Anything that sits on the page: controls, cells, the share box |
| `--color-line`                      | Separators and the edges of cells that can't be clicked        |
| `--color-control-line`              | The edges of anything you can click or type in                 |
| `--color-text`, `--color-muted`     | Text; hints, table heads and averages                          |
| `--color-solid`, `--color-on-solid` | The main button, ticked checkboxes, the active player          |
| `--color-accent`                    | Small highlights: finish suggestions, scoring Cricket numbers  |
| `--color-focus`                     | The focus ring                                                 |
| `--color-board*`, `--color-single-*`, `--color-multiple-*` | The dartboard only                      |

## Rules

- The dartboard keeps the colors of a real board: black and cream singles, red and green doubles and trebles. Never restyle it to match the page or the logo.
- Blue is an accent. Surfaces, lines and text stay neutral, the big score included.
- At most one filled button per screen. All others are outlined.
- Don't rely on color alone: closed Cricket numbers also have a mark, and the active player has `aria-current`.
- Corners: `--radius-small` for checkboxes, `--radius` for controls, cells and rows, `--radius-large` for floating boxes.
- When changing a color, measure it on what it really sits on: 4.5:1 for text, 3:1 for the edges of controls.
