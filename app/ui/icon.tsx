import type { Handle } from 'remix/component'

const PATHS = {
  /** Six dots, each a line too short to see but for its round ends. */
  grip: 'M6 4h.01M6 8h.01M6 12h.01M10 4h.01M10 8h.01M10 12h.01',
  info: 'M8 1.75a6.25 6.25 0 1 0 0 12.5a6.25 6.25 0 1 0 0-12.5M8 7.5v3.5M8 5h.01',
  menu: 'M2.5 4h11M2.5 8h11M2.5 12h11',
  remove: 'M4 4l8 8M12 4l-8 8',
}

/** A small line drawing in the color of the text; the button around it carries the name. */
export function Icon(handle: Handle<{ readonly name: keyof typeof PATHS }>) {
  return () => (
    <svg class="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={PATHS[handle.props.name]} />
    </svg>
  )
}
