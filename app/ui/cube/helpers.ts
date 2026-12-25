import {
  type ElementProps,
  type MixInput,
  attrs,
  createElement,
  createMixin,
  css,
} from 'remix/component'

export type CubeMix = MixInput<Element>
type CubeValue = string | number

type CubeVars = Readonly<Record<`--${string}`, CubeValue | null | undefined>>
type DataAttrs = Readonly<Record<`data-${string}`, string | null | undefined | false>>

/** Sets custom properties on the element; missing ones are left out. */
export function cubeVars(vars: CubeVars): CubeMix {
  let styles: Record<string, CubeValue> = {}
  for (let [name, value] of Object.entries(vars)) {
    if (value !== null && value !== undefined) {
      styles[name] = value
    }
  }
  return Object.keys(styles).length === 0 ? [] : css(styles)
}

export function dataAttrs(attributes: DataAttrs): CubeMix {
  let next: Record<string, string> = {}
  for (let [name, value] of Object.entries(attributes)) {
    if (value !== false && value !== null && value !== undefined) {
      next[name] = value
    }
  }
  return Object.keys(next).length === 0 ? [] : attrs(next)
}

// `attrs` only fills in props the element lacks, so two compositions on one element would drop
// the second class. This mixin appends to whatever `className` the element and earlier mixins set.
const addClass = createMixin<Element, [name: string], ElementProps>((handle) => (name, props) => {
  // Remix types `className` as `any`; the app only ever sets a string.
  let current: unknown = props.className
  return createElement(handle.element, {
    ...props,
    className: typeof current === 'string' && current !== '' ? `${current} ${name}` : name,
  })
})

/** The class of a composition, defined in app/styles/compositions/. */
export function compositionClass(name: string): CubeMix {
  return addClass(name)
}
