// Dragging a row to another place in its list: it follows the pointer while the others make room.
const TAP_SLOP = 4 // Pixels the pointer may move before a tap turns into a drag
const SCROLL_EDGE = 96 // Pixels from the top or bottom of the screen where the page scrolls along
const SCROLL_STEP = 8
const SETTLE_MS = 150

type Pointer = Readonly<Pick<PointerEvent, 'button' | 'clientY' | 'isPrimary' | 'pointerId'>>

/** Rows are measured without their transforms, so moving them doesn't change the numbers. */
function middle(row: HTMLElement) {
  return row.offsetTop + row.offsetHeight / 2
}

/**
 * Call on `pointerdown`. Nothing moves in the page itself until the row is let go; `drop` then has to
 * put it in its new place. Escape, or the browser taking over the pointer, puts it back.
 */
export function dragRow(
  { button, clientY, isPrimary, pointerId }: Pointer,
  row: HTMLElement,
  drop: (to: number) => Promise<void>,
  signal: AbortSignal,
) {
  let list = row.parentElement
  if (!list || button !== 0 || !isPrimary) {
    return
  }
  let rows = [...list.children].filter((child) => child instanceof HTMLElement)
  let from = rows.indexOf(row)
  let last = rows[rows.length - 1]
  let highest = rows[0].offsetTop - row.offsetTop
  let lowest = last.offsetTop + last.offsetHeight - row.offsetTop - row.offsetHeight
  let startY = clientY + scrollY
  let pointerY = clientY
  let offset = 0
  let to = from
  let dragging = false
  let frame = 0
  let ended = new AbortController()

  function place() {
    offset = Math.min(Math.max(pointerY + scrollY - startY, highest), lowest)
    row.style.transform = `translateY(${offset}px)`
    to = from
    for (let [i, other] of rows.entries()) {
      let up = i > from && row.offsetTop + row.offsetHeight + offset > middle(other)
      let down = i < from && row.offsetTop + offset < middle(other)
      if (up || down) {
        to += up ? 1 : -1
        other.style.transform = `translateY(${up ? -row.offsetHeight : row.offsetHeight}px)`
      } else if (i !== from) {
        other.style.transform = ''
      }
    }
  }
  /** Every frame, because the page keeps scrolling while the pointer rests at an edge. */
  function follow() {
    if (offset < 0 && offset > highest && pointerY < SCROLL_EDGE) {
      scrollBy(0, -SCROLL_STEP)
    } else if (offset > 0 && offset < lowest && pointerY > innerHeight - SCROLL_EDGE) {
      scrollBy(0, SCROLL_STEP)
    }
    place()
    frame = requestAnimationFrame(follow)
  }
  function start() {
    dragging = true
    row.dataset.dragged = ''
    list!.dataset.dragging = ''
    follow()
  }
  function release() {
    ended.abort()
    cancelAnimationFrame(frame)
    delete row.dataset.dragged
    delete list!.dataset.dragging
    for (let each of rows) {
      each.style.transform = ''
    }
  }
  async function finish(target: number) {
    let top = row.offsetTop + offset
    if (!dragging) {
      ended.abort()
      return
    }
    ignoreNextClick()
    release()
    if (target !== from) {
      await drop(target)
    }
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let transform = [`translateY(${top - row.offsetTop}px)`, 'none']
      row.animate({ transform }, { duration: SETTLE_MS, easing: 'ease-out' })
    }
  }
  function isOurs(event: Pointer) {
    return event.pointerId === pointerId
  }

  // On the window, so the row also follows a mouse that has left its handle.
  let options = { signal: ended.signal }
  addEventListener(
    'pointermove',
    (event) => {
      if (isOurs(event)) {
        pointerY = event.clientY
        if (!dragging && Math.abs(pointerY - clientY) > TAP_SLOP) {
          start()
        }
      }
    },
    options,
  )
  addEventListener(
    'pointerup',
    (event) => {
      if (isOurs(event)) {
        if (dragging) {
          pointerY = event.clientY
          place()
        }
        finish(to).catch(reportError)
      }
    },
    options,
  )
  addEventListener(
    'pointercancel',
    (event) => {
      if (isOurs(event)) {
        finish(from).catch(reportError)
      }
    },
    options,
  )
  addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') {
        finish(from).catch(reportError)
      }
    },
    options,
  )
  signal.addEventListener('abort', release, options)
}

/** Letting go of a mouse over the handle also clicks it, at once. */
function ignoreNextClick() {
  let done = new AbortController()
  addEventListener('click', (event) => event.stopPropagation(), {
    capture: true,
    signal: done.signal,
  })
  setTimeout(() => done.abort())
}
