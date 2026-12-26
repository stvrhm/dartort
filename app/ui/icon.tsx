import type { Handle } from 'remix/component'

const PATHS = {
  down: 'M4 6l4 4 4-4',
  menu: 'M2.5 4h11M2.5 8h11M2.5 12h11',
  remove: 'M4 4l8 8M12 4l-8 8',
  up: 'M4 10l4-4 4 4',
}

/** A small line drawing in the color of the text; the button around it carries the name. */
export function Icon(handle: Handle<{ readonly name: keyof typeof PATHS }>) {
  return () => (
    <svg class="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={PATHS[handle.props.name]} />
    </svg>
  )
}
