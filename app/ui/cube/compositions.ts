// The compositions' styles are in app/styles/compositions/. These
// helpers only add the class and its custom properties.
import { compositionClass, cubeVars, dataAttrs } from './helpers.ts'
import type { CubeMix } from './helpers.ts'

/** Stacks its children with the same space between them, `1em` by default. */
export function flow(flowSpace?: string): CubeMix {
  return [compositionClass('flow'), cubeVars({ '--flow-space': flowSpace })]
}

/** Puts its children in a row that wraps. */
export function cluster(gutter: string): CubeMix {
  return [compositionClass('cluster'), cubeVars({ '--gutter': gutter })]
}

interface GridOptions {
  readonly gutter: string
  readonly minItemSize: string
}
/** Equal columns that fill the row; as many as fit at the minimum size. */
export function grid({ gutter, minItemSize }: GridOptions): CubeMix {
  return [
    compositionClass('grid'),
    cubeVars({
      '--grid-min-item-size': minItemSize,
      '--grid-placement': 'auto-fit',
      '--gutter': gutter,
    }),
  ]
}

interface RepelOptions {
  readonly wrap?: boolean
}
/** Pushes two children to the ends of one row; with `wrap`, stacks them when they don't fit. */
export function repel(gutter: string, { wrap = false }: RepelOptions = {}): CubeMix {
  return [
    compositionClass('repel'),
    cubeVars({ '--gutter': gutter }),
    dataAttrs({ 'data-nowrap': !wrap && 'true' }),
  ]
}

interface SwitcherOptions {
  readonly gutter: string
  readonly targetContainerWidth: string
}
/** Two children side by side, or stacked when their container is narrower than the target. */
export function switcher({ gutter, targetContainerWidth }: SwitcherOptions): CubeMix {
  return [
    compositionClass('switcher'),
    cubeVars({ '--gutter': gutter, '--switcher-target-container-width': targetContainerWidth }),
  ]
}
