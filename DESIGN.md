# Design system

A quiet, neutral dark page, so the dartboard stands out. The Fadenkreuz logo (`public/logos/fadenkreuz`) lends two blues as accents. The values live in `app/styles/theme.css` and `app/styles/variables.css`; this page says how to use them.

Components use the `--color-*` roles, never the `--palette-*` steps behind them.

| Role                                                       | Use it for                                                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `--color-ground`                                           | The page                                                                                    |
| `--color-panel`                                            | Anything that sits on the page: cards, cells, the share box                                 |
| `--color-raised`, `--color-raised-hover`                   | Buttons, the chosen game                                                                    |
| `--color-line`                                             | Separators and the edges of cells that can't be clicked                                     |
| `--color-control-line`                                     | The edges of fields and checkboxes                                                          |
| `--color-text`, `--color-muted`                            | Text; hints, table heads and averages                                                       |
| `--color-solid`, `--color-on-solid`                        | The main button, ticked checkboxes, the active player, the number pad's chosen Double or Treble                                       |
| `--color-accent`                                           | Small highlights: finish suggestions, the trend line, scoring Cricket numbers, the chosen game and page |
| `--color-focus`                                            | The focus ring                                                                              |
| `--color-board*`, `--color-single-*`, `--color-multiple-*` | The dartboard only                                                                          |

## Rules

- The dartboard keeps the colors of a real board: black and cream singles, red and green doubles and trebles. Never restyle it to match the page or the logo.
- Blue is an accent. Surfaces, lines and text stay neutral, the big score included.
- At most one blue button (`.primary`) per screen. Others are grey, or `.quiet` when they shouldn't draw the eye.
- Things that belong together sit on a `.card`. Fields inside it use `--color-ground`, so they look sunken.
- Don't rely on color alone: closed Cricket numbers also have a mark, and the active player has `aria-current`.
- Corners: `--radius-small` for checkboxes, `--radius` for controls, cells and rows, `--radius-large` for cards and floating boxes.
- When changing a color, measure it on what it really sits on: 4.5:1 for text, 3:1 for the edges of controls.
