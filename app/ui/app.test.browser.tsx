import * as assert from 'remix/assert'
import { describe, test } from 'remix/test'
import type { Dart, Game } from '../rules.ts'
import { MISS, MISSES, T, T20 } from '../../test/darts.ts'
import { openGames, openPage, type Env, type Page } from '../../test/page.tsx'

describe('Setup', () => {
  test('allows at most ten players', async () => {
    let page = openPage()
    for (let i = 0; i < 12; i++) {
      await page.click('add')
    }
    assert.equal(page.get('players').children.length, 10)
    assert.ok(page.disabled('add'))
    await page.start()
    assert.equal(page.get('scores').children.length, 10)
  })
  test('shows only the options and rules of the chosen game', async () => {
    let page = openPage()
    function visible() {
      return ['doubleIn', 'out', 'cutThroat', 'legs', 'sets', 'rules'].filter(page.shows)
    }
    assert.deepEqual(visible(), ['doubleIn', 'out', 'legs', 'sets'])
    await page.click('showRules')
    assert.equal(page.get('showRules').getAttribute('aria-expanded'), 'true')
    assert.deepEqual(visible(), ['doubleIn', 'out', 'legs', 'sets', 'rules'])
    assert.ok(page.text('rules').startsWith('Everyone starts with 301'))
    assert.ok(page.text('rules').includes('Double in: Scoring starts with'))
    await page.chooseMode('501')
    assert.ok(page.text('rules').startsWith('Everyone starts with 501'))
    await page.chooseMode('half')
    assert.deepEqual(visible(), ['rules'])
    assert.ok(page.text('rules').startsWith('Everyone starts with 40.'))
    await page.chooseMode('cricket')
    assert.deepEqual(visible(), ['cutThroat', 'legs', 'sets', 'rules'])
    assert.ok(page.text('rules').includes('Extra hits score points'))
    await page.click('cutThroat')
    assert.deepEqual(visible(), ['cutThroat', 'legs', 'sets', 'rules'])
    assert.ok(page.text('rules').includes('Extra hits give points to every opponent'))
    for (let mode of ['ladder', 'bobs', 'clock'] as const) {
      await page.chooseMode(mode)
      assert.deepEqual(visible(), ['rules'])
    }
    await page.click('showRules')
    assert.deepEqual(visible(), [])
  })
  test('shows the usual games, the others on request, and always the chosen one', async () => {
    let page = openPage()
    function modes() {
      return [...page.get('mode').querySelectorAll('input')].map((input) => input.value)
    }
    let usual = ['301', 'cricket', 'half']
    assert.deepEqual(modes(), usual)
    await page.click('moreGames')
    assert.equal(modes().length, 9)
    await page.chooseMode('701')
    await page.click('moreGames')
    assert.deepEqual(modes(), [...usual, '701'])
    await page.start('701')
    await page.click('newGame')
    await page.goTo('linkNew')
    page = page.reload()
    assert.deepEqual(modes(), [...usual, '701'])
    await page.chooseMode('301')
    assert.deepEqual(modes(), usual)
  })

  async function withNames(...names: readonly string[]) {
    let page = openPage()
    while (page.players().length < names.length) {
      await page.click('add')
    }
    for (let [i, name] of names.entries()) {
      await page.rename(i, name)
    }
    return page
  }
  function pointer(page: Page, type: string, target: EventTarget, clientY: number) {
    return page.act(() =>
      target.dispatchEvent(
        new PointerEvent(type, { bubbles: true, clientY, isPrimary: true, pointerId: 1 }),
      ),
    )
  }
  /** Moves a player's handle by this many rows, and leaves the pointer down. */
  async function drag(page: Page, from: number, by: number) {
    let { handle, row } = page.players()[from]
    let y = handle.getBoundingClientRect().top
    let end = y + by * row.getBoundingClientRect().height
    await pointer(page, 'pointerdown', handle, y)
    await pointer(page, 'pointermove', window, end)
    return end
  }
  function press(page: Page, player: number, key: string) {
    let { handle } = page.players()[player]
    return page.act(() =>
      handle.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key })),
    )
  }
  test('dragging a player by the handle moves them to where they are dropped', async () => {
    let page = await withNames('A', 'B', 'C')
    let end = await drag(page, 0, 2)
    assert.equal(page.names(), 'ABC') // Not until it is dropped
    await pointer(page, 'pointerup', window, end)
    assert.equal(page.names(), 'BCA')
    await pointer(page, 'pointerup', window, await drag(page, 2, -1))
    assert.equal(page.names(), 'BAC')
    await pointer(page, 'pointerup', window, await drag(page, 1, -9)) // Past the end of the list
    assert.equal(page.names(), 'ABC')
    assert.equal(page.get('players').querySelector('[data-dragged], [style*="translate"]'), null)
  })
  test('a drag can be called off, and dropping does not also count as a tap', async () => {
    let page = await withNames('A', 'B', 'C')
    await drag(page, 0, 2)
    await page.act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))
    assert.equal(page.names(), 'ABC')
    let end = await drag(page, 0, 2)
    await pointer(page, 'pointercancel', window, end)
    assert.equal(page.names(), 'ABC')
    end = await drag(page, 0, 1)
    let { handle } = page.players()[0]
    await page.act(() => {
      let up = { bubbles: true, clientY: end, isPrimary: true, pointerId: 1 }
      handle.dispatchEvent(new PointerEvent('pointerup', up))
      handle.click()
    })
    assert.equal(page.names(), 'BAC')
  })
  test('arrow keys and taps on the handle move a player and keep focus on them', async () => {
    let page = await withNames('A', 'B', 'C')
    await press(page, 2, 'ArrowUp')
    assert.equal(page.names(), 'ACB')
    assert.equal(document.activeElement, page.players()[1].handle)
    assert.equal(page.players()[1].handle.getAttribute('aria-label'), 'Move C, now 2 of 3')
    await press(page, 0, 'ArrowUp') // Already first
    assert.equal(page.names(), 'ACB')
    await press(page, 0, 'ArrowDown')
    assert.equal(page.names(), 'CAB')
    await page.press(page.players()[1].handle)
    assert.equal(page.names(), 'CBA')
    await page.press(page.players()[2].handle) // From the end back to the start
    assert.equal(page.names(), 'ACB')
    assert.equal(document.activeElement, page.players()[0].handle)
  })
  test('turns follow the chosen order, also after renaming a moved player', async () => {
    let page = await withNames('A', 'B', 'C')
    await press(page, 2, 'ArrowUp')
    await page.rename(1, 'D')
    await page.start()
    for (let name of ['A', 'D', 'B', 'A']) {
      assert.equal(page.text('nowName'), name)
      await page.miss(3)
    }
  })
  test('shuffle keeps every player and reaches every order', async () => {
    let page = await withNames('A', 'B', 'C')
    let orders = new Set<string>()
    for (let i = 0; i < 300; i++) {
      await page.click('shuffle')
      orders.add(page.names())
    }
    assert.deepEqual(
      [...orders].toSorted((a, b) => a.localeCompare(b)),
      ['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA'],
    )
    await page.press(page.players()[0].remove)
    await page.press(page.players()[0].remove)
    assert.equal(page.names().length, 1)
    assert.ok(page.disabled('shuffle'))
  })
})

describe('Pages', () => {
  function current(page: Page) {
    return page.get('header').querySelector('[aria-current="page"]')!.textContent
  }
  test('the header leads from the new game page to the others and back', async () => {
    let page = openPage()
    assert.equal(current(page), 'New game')
    assert.ok(page.shows('setup'))
    assert.ok(!page.shows('allTime'))
    await page.rename(0, 'Ann')

    await page.goTo('linkSaved')
    assert.equal(current(page), 'Saved games')
    assert.ok(document.title.startsWith('Saved games – '))
    assert.ok(!page.shows('setup'))
    assert.ok(!page.shows('allTime'))

    await page.goTo('linkLeaderboard')
    assert.equal(current(page), 'Leaderboard')
    assert.equal(document.title, 'Leaderboard – Dartort')
    assert.ok(!page.shows('setup'))
    assert.equal(page.text('allTimeNote'), 'No finished games with two or more people yet.')

    await page.goTo('linkNew')
    assert.equal(current(page), 'New game')
    assert.ok(document.title.startsWith('Dartort – '))
    assert.equal(page.players()[0].input.value, 'Ann')
  })
  test('the menu button opens the menu, and following a link closes it', async () => {
    let page = openPage()
    function isOpen() {
      return page.get('menu').matches(':popover-open')
    }
    assert.ok(!isOpen())
    await page.click('menuButton')
    assert.ok(isOpen())
    await page.select('language', 'de')
    assert.ok(isOpen())
    await page.goTo('linkLeaderboard')
    assert.ok(!isOpen())
    assert.equal(current(page), 'Rangliste')
  })
  test('reloading stays on the leaderboard, and a game hides the header', async () => {
    let page = openPage()
    await page.goTo('linkLeaderboard')
    page = page.reload()
    assert.ok(page.shows('allTime'))
    await page.goTo('linkNew')
    await page.start()
    assert.ok(!page.shows('header'))
    assert.ok(!page.shows('allTime'))
  })
})

describe('Language', () => {
  test('follows the browser, and is English when the app lacks its languages', () => {
    for (let [languages, expected] of [
      [['de-AT', 'en'], 'de'],
      [['fr-FR', 'de'], 'de'],
      [['en-GB', 'de'], 'en'],
      [['fr'], 'en'],
      [[], 'en'],
    ] as const) {
      openPage({ languages: [...languages] })
      assert.equal(document.documentElement.lang, expected)
    }
  })
  test('a chosen language is kept, an automatic one is not', async () => {
    let page = openPage({ languages: ['de'] })
    await page.start()
    await page.hit('Triple 20')
    await page.click('newGame')
    await page.goTo('linkNew')
    page.env.languages = ['en']
    page = page.reload()
    assert.equal(document.documentElement.lang, 'en')

    await page.rename(0, 'Ann')
    await page.select('language', 'de')
    assert.equal(document.documentElement.lang, 'de')
    assert.ok(document.title.includes('Darts-Zähler'))
    assert.equal(page.players()[0].input.value, 'Ann')
    page = page.reload()
    assert.equal(document.documentElement.lang, 'de')
    assert.equal(page.get<HTMLSelectElement>('language').value, 'de')
    assert.equal(page.saved().games.length, 1)
  })
  test('the address of a language comes before the chosen one, and does not change it', async () => {
    let page = openPage({ languages: ['en'], path: '/de/' })
    assert.equal(document.documentElement.lang, 'de')
    await page.start()
    await page.hit('Triple 20')
    page.env.path = undefined
    page = page.reload()
    assert.equal(document.documentElement.lang, 'en') // Only the browser's
    await page.click('newGame')
    await page.select('language', 'en')
    page.env.path = '/de/'
    page = page.reload()
    assert.equal(document.documentElement.lang, 'de')
    await page.goTo('linkNew')
    await page.start() // Saves
    page.env.path = undefined
    page.reload()
    assert.equal(document.documentElement.lang, 'en') // Still the chosen one
  })
  test('switching the language moves to its address and keeps what was typed', async () => {
    let page = openPage({ hash: '#', path: '/de/' })
    await page.rename(0, 'Ann')
    await page.select('language', 'en')
    assert.equal(location.pathname, '/en/')
    assert.equal(document.documentElement.lang, 'en')
    assert.equal(page.players()[0].input.value, 'Ann')
    await page.goTo('linkSaved')
    await page.select('language', 'de')
    assert.equal(location.pathname + location.hash, '/de/#saved-games')

    page = openPage()
    let { pathname } = location
    await page.select('language', 'de')
    assert.equal(location.pathname, pathname) // `/` serves every language
  })
  test('an unknown saved language falls back to the browser', () => {
    openPage({
      languages: ['de'],
      storage: { darts301: JSON.stringify({ language: 'xx', names: ['A', 'B'] }) },
    })
    assert.equal(document.documentElement.lang, 'de')
  })
  test('games and shared results are in German too', async () => {
    let shared = ''
    let page = openPage({
      languages: ['de'],
      navigator: {
        share: async ({ text }) => {
          shared = text
        },
      },
    })
    await page.start()
    await page.hit('Triple 20', 'Double 5')
    await page.miss()
    assert.equal(page.text('msg'), 'Spieler 1: 70 Punkte')
    assert.deepEqual(page.texts(page.get('scores').children[0]), ['Spieler 1', '231', 'Ø 70,0'])
    assert.equal(page.text('avgNote'), 'Ø = Punkte pro drei Darts')
    await page.click('share')
    assert.deepEqual(shared.split('\n').slice(2), [
      '',
      '⏳ *Läuft noch*',
      '',
      '1. *Spieler 1*',
      '231 übrig · Ø 70,0',
      '',
      '2. *Spieler 2*',
      '301 übrig',
    ])
  })
})

describe('Playing', () => {
  test('clicking the board scores, and undo goes back into the previous turn', async () => {
    let page = openPage()
    await page.start()
    assert.equal(page.segments().length, 82)
    await page.hit('Treble 20')
    assert.equal(page.text('nowScore'), '241')
    await page.hit('Double 5', 'Bullseye, 50')
    assert.equal(page.text('nowName'), 'Player 2')
    assert.equal(page.text('msg'), 'Player 1: scored 120')
    await page.click('undo')
    assert.equal(page.text('nowName'), 'Player 1')
    assert.equal(page.text('nowScore'), '231')
    await page.miss()
    page = page.reload()
    assert.equal(page.text('nowName'), 'Player 2')
  })
  test('clicking the number ring counts as a miss', async () => {
    let page = openPage()
    await page.start()
    await page.hit('Treble 20')
    await page.press(page.get('board').querySelector('.ring')!)
    assert.deepEqual(page.saved().games[0].throws, [T20, MISS])
    assert.equal(page.text('nowScore'), '241')
  })
  test('the board can be played with the keyboard', async () => {
    let page = openPage()
    await page.start()
    let segments = page.segments()
    assert.ok(segments.every((segment) => segment.getAttribute('tabindex') === '0'))
    for (let key of ['Enter', ' ', 'a']) {
      await page.act(() =>
        segments[1].dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key })),
      )
    }
    assert.equal(page.text('nowScore'), '181') // Two treble 20s; other keys do nothing
  })
  test('double in: there is no average before the first double', async () => {
    let page = openGames([
      { doubleIn: true, mode: '301', names: ['Ann', 'Bo'], throws: [T20, T20, T20, ...MISSES] },
    ])
    function average() {
      return page.texts(page.get('scores').children[0])[2]
    }
    assert.equal(average(), 'avg –')
    await page.hit('Double 20')
    assert.equal(average(), 'avg 30.0') // The darts before the double count as thrown
  })
  test('Half-it says that only points on the target count', async () => {
    let page = openPage()
    await page.start('half')
    await page.hit('Treble 20')
    assert.equal(page.texts(page.get('scores').children[0])[2], 'avg 0.0')
    assert.equal(page.text('avgNote'), 'avg = points on target per three darts')
  })
  test('501 works like 301 and shows live averages', async () => {
    let page = openPage()
    await page.start('501')
    await page.hit('Treble 20')
    assert.deepEqual(page.texts(page.get('scores').children[0]), ['Player 1', '441', 'avg 180.0'])
    await page.miss()
    assert.equal(page.texts(page.get('scores').children[0])[2], 'avg 90.0')
    page = page.reload()
    assert.equal(page.text('nowScore'), '441')
    await page.click('newGame')
    assert.ok(page.savedTitles()[0].startsWith('501: '))
  })
  test('double in lights only the doubles until the player is in', async () => {
    let page = openPage()
    await page.click('doubleIn')
    await page.select('out', 'double')
    await page.start()
    assert.equal(page.lit(), 21)
    assert.ok(page.shows('target'))
    await page.hit('Treble 20')
    assert.equal(page.text('nowScore'), '301')
    await page.hit('Double 20')
    assert.equal(page.text('nowScore'), '261')
    assert.equal(page.lit(), 82)
    assert.ok(!page.shows('target'))
    await page.click('undo')
    assert.equal(page.lit(), 21)
    await page.hit('Double 20')
    page = page.reload()
    assert.equal(page.text('nowScore'), '261')
    await page.click('newGame')
    assert.ok(page.savedTitles()[0].startsWith('301, double in, double out: '))
    await page.goTo('linkNew')
    assert.equal(page.checked('doubleIn'), true)
  })
  test('finish suggestions follow the score and darts left', async () => {
    let page = openPage()
    function routes() {
      return page.texts(page.get('finish'))
    }
    await page.select('out', 'double')
    await page.start()
    assert.deepEqual(routes(), [])
    await page.hit('Treble 20', 'Treble 20', 'Single 11')
    await page.miss(3)
    assert.equal(routes()[1], 'T20 → T20 → Bull 50')
    await page.hit('Treble 20')
    assert.equal(routes()[1], 'T20 → Bull 50')
    await page.hit('Single 20')
    assert.deepEqual(routes(), ['To leave 36:', 'T18']) // 90 with one dart
    await page.click('undo')
    await page.hit('Treble 20')
    assert.equal(routes()[1], 'Bull 50')
    await page.hit('Bullseye, 50')
    assert.deepEqual(routes(), [])
    await page.click('newGame')
    await page.goTo('linkNew')
    await page.start('cricket')
    assert.ok(!page.shows('finish'))
  })
  test('Half-it shows and lights the current target', async () => {
    let page = openPage()
    await page.start('half')
    assert.equal(page.text('nowScore'), '40')
    assert.equal(page.text('target'), 'Round 1 of 9: 15')
    assert.equal(page.lit(), 4)
    await page.miss(3)
    assert.equal(page.text('msg'), 'Player 1: no hits, score halved')
    page = page.reload()
    assert.equal(page.text('nowName'), 'Player 2')
    await page.miss(51)
    assert.equal(page.text('nowName'), 'Tie: Player 1, Player 2')
    assert.ok(page.disabled('miss'))
    await page.click('undo')
    assert.equal(page.text('target'), 'Round 9 of 9: Bull')
  })
})

describe('Number pad', () => {
  function pressed(page: Page) {
    return [...page.get('pad').querySelectorAll('[aria-pressed="true"]')].map((b) => b.textContent)
  }
  function lit(page: Page) {
    return page.get('pad').querySelectorAll('.key:not(.off)').length
  }

  test('a double or treble is chosen first and holds for one dart', async () => {
    let page = openPage({ phone: true })
    await page.start()
    assert.equal(page.text('msg'), 'For a double or treble, tap that first.')
    await page.tap('Treble', 'T20')
    assert.deepEqual(pressed(page), [])
    await page.tap('20', 'Double', 'Treble', 'Treble', '5')
    assert.deepEqual(page.saved().games[0].throws, [T20, T(20), T(5)])
    await page.tap('Double', '25', 'Bull 50')
    await page.miss()
    assert.deepEqual(page.saved().games[0].throws.slice(3), [T(25), T(25, 2), MISS])
    await page.click('undo')
    assert.equal(page.text('nowScore'), '226')
  })
  test('phones start with it, other screens with the board, and the choice is kept', async () => {
    let page = openPage()
    await page.start()
    assert.ok(page.shows('board') && !page.shows('pad'))
    assert.equal(page.text('entry'), 'Number pad')
    await page.click('entry')
    assert.ok(page.shows('pad') && !page.shows('board'))
    page = page.reload()
    assert.ok(page.shows('pad'))

    page = openPage({ phone: true })
    await page.start()
    assert.ok(page.shows('pad'))
    assert.equal(page.text('entry'), 'Board')
    await page.click('entry')
    page = page.reload()
    assert.ok(page.shows('board'))
    await page.hit('Treble 20')
    assert.equal(page.text('nowScore'), '241')
  })
  test('chooses double or treble by itself when nothing else counts', async () => {
    let page = openPage({ phone: true })
    await page.start('half')
    assert.equal(lit(page), 1)
    await page.tap('Double')
    assert.equal(lit(page), 1)
    await page.miss(12)
    assert.equal(page.text('target'), 'Round 3 of 9: Any double')
    assert.deepEqual(pressed(page), ['Double'])
    assert.equal(lit(page), 21)
    await page.tap('Double', '5')
    assert.deepEqual(page.saved().games[0].throws.at(-1), T(5))
    assert.deepEqual(pressed(page), ['Double'])
    await page.miss(17)
    assert.equal(page.text('target'), 'Round 6 of 9: Any treble')
    assert.deepEqual(pressed(page), ['Treble'])
    assert.equal(lit(page), 20)
  })
  test('Cricket has a button for every dart that counts, and shows the marks', async () => {
    let page = openPage({ phone: true })
    function status(n: string) {
      let groups = [...page.get('pad').querySelectorAll('.number')]
      return groups.find((group) => group.querySelector('.num')!.textContent === n)!
    }
    await page.start('cricket')
    assert.ok(!page.shows('tally'))
    assert.equal(page.text('msg'), 'Any other number is a miss.')
    assert.equal(page.text('need'), 'To win: close 7 more')
    assert.equal(lit(page), 20)
    assert.equal(status('20').getAttribute('aria-label'), '20: 3 more to close')
    await page.tap('T20', 'D19')
    assert.equal(status('20').querySelector('.mark')!.textContent, 'Ⓧ')
    assert.equal(status('20').getAttribute('aria-label'), '20: closed, each hit scores 20')
    assert.equal(status('19').getAttribute('aria-label'), '19: 1 more to close')
    await page.tap('Bull 50')
    assert.deepEqual(page.saved().games[0].throws, [T20, T(19, 2), T(25, 2)])
    await page.tap('T20')
    assert.equal(lit(page), 17) // Everyone has closed 20
    await page.click('entry')
    assert.ok(page.shows('tally'))
    assert.equal(page.text('need'), 'To win: close 6 more')
  })
  test('numbers have full names for screen readers', async () => {
    let page = openPage({ languages: ['de'], phone: true })
    await page.start()
    await page.tap('Triple')
    let keys = [...page.get('pad').querySelectorAll('.key')]
    let names = keys.map((key) => key.getAttribute('aria-label'))
    assert.equal(names.length, 22)
    assert.deepEqual(names.slice(-3), ['Triple 20', 'Single Bull, 25', 'Bullseye, 50'])
  })
})

describe('Cricket page', () => {
  test('shows marks and dims numbers everyone has closed', async () => {
    let page = openPage()
    await page.start('cricket')
    assert.ok(!page.shows('scores'))
    assert.ok(page.shows('marks'))
    assert.ok(!page.shows('target'))
    assert.equal(page.lit(), 26)
    await page.hit('Treble 20', 'Single 20', 'Single 5')
    assert.equal(page.text('msg'), 'Player 1: 4 marks, 20 points')
    let [player, twenty, ...rest] = page.get('marks').querySelector('tbody tr')!.children
    assert.equal(player.children[0].textContent, 'avg 4.0 marks')
    assert.equal(twenty.children[0].textContent, 'Ⓧ')
    assert.equal(rest.length, 7)
    assert.equal(rest.at(-1)!.textContent, '20')
    assert.equal(page.text('avgNote'), 'avg = marks per three darts')
    await page.hit('Treble 20')
    assert.equal(page.lit(), 22)
    await page.click('undo')
    assert.equal(page.lit(), 26)
    page = page.reload()
    assert.equal(page.text('nowName'), 'Player 2')
    await page.click('newGame')
    await page.goTo('linkNew')
    await page.start('301')
    for (let id of ['marks', 'tally', 'need']) {
      assert.ok(!page.shows(id), id)
    }
    assert.ok(page.shows('scores'))
  })
  test('cut-throat is remembered and named', async () => {
    let page = openPage()
    await page.chooseMode('cricket')
    await page.click('cutThroat')
    await page.start('cricket')
    await page.hit('Treble 20', 'Single 20', 'Single 5')
    assert.equal(page.text('msg'), 'Player 1: 4 marks, gave away 20 points')
    assert.equal(page.text('nowScore'), '20')
    page = page.reload()
    assert.equal(page.text('nowScore'), '20')
    await page.click('newGame')
    assert.ok(page.savedTitles()[0].startsWith('Cut-throat Cricket: '))
    await page.goTo('linkNew')
    assert.equal(page.checked('cutThroat'), true)
  })

  function cricket(names: readonly string[], throws: readonly Dart[], options: Partial<Game> = {}) {
    return openGames([{ mode: 'cricket', names, throws, ...options }])
  }
  function tiles(page: Page) {
    return [...page.get('tally').children].map((tile) => page.texts(tile).join())
  }
  function need(page: Page) {
    return page.text('need')
  }
  let two = ['Ann', 'Bo']
  test('tiles show open, scoring and done numbers', async () => {
    assert.deepEqual(
      tiles(cricket(two, [])),
      ['20', '19', '18', '17', '16', '15', 'Bull'].map((n) => `${n},,3 to go`),
    )
    assert.deepEqual(tiles(cricket(two, [T20, T(19, 2)])).slice(0, 3), [
      '20,Ⓧ,+20',
      '19,X,1 to go',
      '18,,3 to go',
    ])
    assert.equal(tiles(cricket(two, [T20, MISS, MISS, T20]))[0], '20,Ⓧ,done')
    assert.equal(tiles(cricket(['Ann'], [T20]))[0], '20,Ⓧ,done')
  })
  test('says what is needed to win', async () => {
    assert.equal(need(cricket(two, [])), 'To win: close 7 more')
    assert.equal(need(cricket(two, [T20, T(19, 2)])), 'To win: close 6 more')
    for (let cutThroat of [false, true]) {
      assert.equal(
        need(cricket(two, [T20, T20, MISS], { cutThroat })),
        'To win: close 7 more and make up 60 points',
      )
    }
    let page = cricket(two, [
      T20,
      T(19, 3),
      T(18, 3),
      T(15, 3),
      T(15),
      MISS,
      T(17, 3),
      T(16, 3),
      T(15, 3),
      ...MISSES,
      T(25, 2),
      T(25),
    ])
    assert.equal(need(page), 'To win: make up 15 points')
    await page.hit('Single 20')
    assert.equal(page.text('nowName'), 'Ann wins!')
    assert.equal(need(page), '')
    await page.click('undo')
    assert.equal(need(page), 'To win: make up 15 points')
  })
})

describe('Leaderboards', () => {
  function list(page: Page) {
    return [...page.get('scores').children].map(
      (row) => `${page.texts(row).slice(0, 2).join(' ')}${row.className !== '' ? '*' : ''}`,
    )
  }
  let names = ['Ann', 'Bo', 'Cy']
  test('switches between throwing order and live standings', async () => {
    let page = openGames([
      { mode: '301', names, throws: [T(20), MISS, MISS, T20, MISS, MISS, T(20), MISS, MISS] },
    ])
    assert.equal(page.text('listTitle'), 'Throwing order')
    assert.deepEqual(list(page), ['Ann 281*', 'Bo 241', 'Cy 281'])
    await page.click('listToggle')
    assert.equal(page.text('listTitle'), 'Leaderboard')
    assert.deepEqual(list(page), ['1. Bo 241', '2. Ann 281*', '2. Cy 281'])
    await page.hit('Treble 20')
    assert.deepEqual(list(page), ['1. Ann 221*', '2. Bo 241', '3. Cy 281'])
    await page.click('listToggle')
    assert.deepEqual(list(page), ['Ann 221*', 'Bo 241', 'Cy 281'])
  })
  test('a finished game shows its leaderboard', async () => {
    let page = openGames([
      { mode: 'half', names, throws: [...Array(78).fill(MISS), T(25, 2), MISS, MISS] },
    ])
    assert.equal(page.text('listTitle'), 'Leaderboard')
    assert.ok(!page.shows('listToggle'))
    assert.deepEqual(
      list(page).map((row) => row.replace(/ \d+/u, '')),
      ['1. Cy*', '2. Ann', '2. Bo'],
    )
    await page.click('undo')
    assert.equal(page.text('listTitle'), 'Throwing order')
    assert.ok(page.shows('listToggle'))
  })
  test('sorts the Cricket table by rank', async () => {
    let page = openGames([
      { mode: 'cricket', names: ['Ann', 'Bo'], throws: [...MISSES, T20, T(20), MISS] },
    ])
    function rows() {
      return [...page.get('marks').querySelectorAll('tbody tr')].map(
        (row) => `${row.children[0].firstChild!.textContent} ${row.children[8].textContent}`,
      )
    }
    assert.deepEqual(rows(), ['Ann 0', 'Bo 20'])
    await page.click('listToggle')
    assert.deepEqual(rows(), ['1. Bo 20', '2. Ann 0'])
  })
  test('the all-time table filters, and follows deleted games', async () => {
    function win(...players: string[]): Game {
      return {
        mode: '301',
        names: players,
        throws: [T20, T20, T20, ...MISSES, T20, T20, T(1)],
      }
    }
    let cricket: Game = {
      mode: 'cricket',
      names: ['Anna', 'Bo'],
      throws: [
        T20,
        T(19, 3),
        T(18, 3),
        ...MISSES,
        T(17, 3),
        T(16, 3),
        T(15, 3),
        ...MISSES,
        T(25, 2),
        T(25),
      ],
    }
    let page = openGames([win('Anna', 'Bo'), win('Cy', 'Bo'), cricket], -1)
    function rows() {
      return [...page.get('allTimeTable').querySelectorAll('tbody tr')].map((row) =>
        page.texts(row).join('|'),
      )
    }
    function filter(mode: string) {
      return page.select('allTimeMode', mode)
    }
    assert.ok(!page.shows('allTime'))
    await page.goTo('linkLeaderboard')
    assert.ok(page.shows('allTime'))
    assert.deepEqual(rows(), ['1. Anna|2|2|100%', '2. Cy|1|1|100%', '3. Bo|0|3|0%'])
    await filter('cricket')
    assert.deepEqual(rows(), ['1. Anna|1|1|100%|7.9', '2. Bo|0|1|0%|0.0'])
    await page.goTo('linkSaved')
    await page.press(page.savedButton(0, 'Delete'))
    await page.goTo('linkLeaderboard')
    assert.equal(page.get<HTMLSelectElement>('allTimeMode').value, 'all') // Its last game is gone
    assert.equal(rows().length, 3)
    await filter('301 any-any')
    await page.goTo('linkSaved')
    await page.press(page.savedButton(0, 'Open'))
    assert.ok(!page.shows('allTime'))
    await page.click('newGame')
    await page.goTo('linkLeaderboard')
    assert.equal(page.get<HTMLSelectElement>('allTimeMode').value, '301 any-any') // Kept during the game
    assert.equal(rows()[0], '1. Anna|1|1|100%|150.5')
  })
})

describe('Saved games', () => {
  test('are kept, resumed, viewed and deleted', async () => {
    let page = openPage()
    await page.goTo('linkSaved')
    assert.ok(page.shows('savedNote'))
    assert.ok(!page.shows('savedList'))
    await page.goTo('linkNew')
    await page.start()
    await page.click('newGame')
    assert.equal(page.saved().games.length, 0) // Nothing thrown, nothing kept
    assert.ok(page.shows('savedNote'))
    await page.goTo('linkNew')
    await page.start()
    await page.hit('Treble 20')
    await page.click('newGame')
    assert.ok(!page.shows('setup')) // The saved games have their own page
    assert.equal(page.savedTitles().length, 1)
    await page.goTo('linkNew')
    await page.start('cricket')
    await page.hit('Treble 19')
    assert.ok(!page.shows('saved'))

    page = page.reload() // Back in the open game
    assert.ok(!page.shows('setup'))
    assert.ok(page.shows('marks'))
    await page.click('newGame')
    page = page.reload()
    assert.deepEqual(
      page.savedTitles().map((title) => title.split(':')[0]),
      ['Cricket', '301'],
    )
    assert.ok(page.savedStatus(1).startsWith('In progress · '))

    await page.press(page.savedButton(1, 'Open'))
    assert.equal(page.text('nowScore'), '241')
    await page.hit('Treble 20', 'Treble 20')
    await page.miss(3)
    await page.hit('Treble 20', 'Treble 20', 'Single 1')
    assert.equal(page.text('nowName'), 'Player 1 wins!')
    assert.equal(page.text('rematch'), 'Play again')
    await page.click('rematch')
    assert.equal(page.text('nowScore'), '301')
    assert.equal(page.saved().games.length, 3)
    await page.hit('Single 1')
    await page.click('newGame')
    assert.equal(page.savedButton(2, 'Open').textContent, 'View')
    assert.ok(page.savedStatus(2).startsWith('Player 1 wins!'))

    page.env.confirm = () => false
    await page.press(page.savedButton(0, 'Delete'))
    assert.equal(page.savedTitles().length, 3)
    page.env.confirm = () => true
    await page.press(page.savedButton(0, 'Delete'))
    assert.equal(page.savedTitles().length, 2)
    assert.equal(page.saved().games.length, 2)
  })
  test('load from the older format with a single game', async () => {
    function load(data: object) {
      return openPage({
        storage: { darts301: JSON.stringify({ doubleOut: false, names: ['A', 'B'], ...data }) },
      })
    }
    let game = { doubleOut: false, names: ['A', 'B'] }
    assert.equal(load({ game: { ...game, throws: [T20] } }).text('nowScore'), '241') // Before Half-it
    let page = load({ game: { ...game, mode: 'half', throws: [T(15)] }, mode: 'half' })
    assert.equal(page.text('nowScore'), '55')
    await page.click('newGame')
    assert.equal(page.savedStatus(0), 'In progress')
    let empty = load({ game: null })
    assert.ok(empty.shows('setup'))
    await empty.goTo('linkSaved')
    assert.ok(empty.shows('savedNote'))
  })
  test('warn when the browser cannot save', async () => {
    let page = openPage({ storageFull: true })
    await page.start()
    assert.ok(page.shows('saveError'))
  })
})

describe('Sharing', () => {
  async function share(game: Game) {
    let text = ''
    let page = openGames([game], 0, {
      navigator: {
        share: async (data) => {
          text = data.text
        },
      },
    })
    await page.click('share')
    return text.split('\n')
  }
  let cricketWin: Game = {
    mode: 'cricket',
    names: ['Ann', 'Bo'],
    throws: [
      T20,
      T(19, 3),
      T(18, 3),
      ...MISSES,
      T(17, 3),
      T(16, 3),
      T(15, 3),
      ...MISSES,
      T(25, 2),
      T(25),
    ],
  }

  test('lists the standings with shared ranks', async () => {
    let lines = await share({
      mode: '301',
      names: ['Ann', 'Bo', 'Cy'],
      started: 1766690000000,
      throws: [T(20), MISS, MISS, T20, MISS, MISS, T(20), MISS, MISS],
    })
    assert.equal(lines[0], '🎯 *301*')
    assert.notEqual(lines[1], '') // The date
    assert.deepEqual(lines.slice(2), [
      '',
      '⏳ *In progress*',
      '',
      '1. *Bo*',
      '241 left · avg 60.0',
      '',
      '2. *Ann*',
      '281 left · avg 20.0',
      '',
      '2. *Cy*',
      '281 left · avg 20.0',
    ])
  })
  test('names the rules and ranks by them', async () => {
    assert.deepEqual(
      await share({ doubleOut: true, mode: '501', names: ['Ann', 'Bo'], throws: [T20, T20, T20] }),
      [
        '🎯 *501, double out*',
        '',
        '⏳ *In progress*',
        '',
        '1. *Ann*',
        '321 left · avg 180.0 · 1× 180',
        '',
        '2. *Bo*',
        '501 left',
      ],
    )
    let cutThroat = await share({
      cutThroat: true,
      mode: 'cricket',
      names: ['Ann', 'Bo'],
      throws: [T20, T(20), MISS],
    })
    assert.equal(cutThroat[0], '🎯 *Cut-throat Cricket*')
    assert.equal(cutThroat[5], '0 points, 1 of 7 closed · avg 4.0 marks')
    let half = await share({
      mode: 'half',
      names: ['Ann', 'Bo'],
      throws: [...Array(53).fill(MISS), T(25)],
    })
    assert.equal(half[2], '🏆 *Bo wins!*')
    assert.equal(half[4], '🥇 *Bo*')
    assert.match(half[5], /^\d+ points · avg/u)
  })
  test('puts the winner first when points are level', async () => {
    let lines = await share(cricketWin)
    assert.equal(lines[2], '🏆 *Ann wins!*')
    assert.equal(lines[4], '🥇 *Ann*')
    assert.match(lines[5], /^0 points, 7 of 7 closed/u)
    assert.equal(lines[7], '🥈 *Bo*')
  })
  test('a match tells the legs and the highlights', async () => {
    let win = [T20, T20, T20, ...MISSES, T20, T20, T(1)]
    let lines = await share({
      legs: 2,
      mode: '301',
      names: ['A*nn', 'Bo'],
      throws: [...win, ...MISSES, ...win.slice(0, 3), ...MISSES, ...win.slice(6)],
    })
    assert.deepEqual(lines, [
      '🎯 *301*',
      'First to 2 legs',
      '',
      '🏆 *Ann wins!*', // Stars would end the bold text
      '',
      '🥇 *Ann*',
      '2 legs · avg 150.5 · 2× 180 · best finish 121 · best leg 6 darts',
      '',
      '🥈 *Bo*',
      '0 legs · avg 0.0',
    ])
  })
  test('falls back to copying, then to showing the text', async () => {
    let navigator: Env['navigator'] = {}
    let page = openGames([cricketWin], -1, { hash: '#saved-games', navigator })
    function press() {
      return page.press(page.savedButton(0, 'Share'))
    }
    let copied: string | undefined
    navigator.clipboard = {
      writeText: async (text) => {
        copied = text
      },
    }
    navigator.share = async () => {
      throw Object.assign(new Error(), { name: 'AbortError' })
    }
    await press() // Closing the share menu does nothing else
    assert.equal(copied, undefined)
    assert.ok(!page.shows('shareBox'))
    delete navigator.share
    await press()
    assert.match(String(copied), /Ann wins!/u)
    assert.ok(page.shows('shareBox'))
    assert.ok(!page.shows('shareText'))
    delete navigator.clipboard
    await press()
    assert.ok(page.shows('shareText'))
    assert.equal(page.get<HTMLTextAreaElement>('shareText').value, copied)
    await page.click('shareClose')
    assert.ok(!page.shows('shareBox'))
  })
})

describe('Winner sound', () => {
  let notes = 0 // Shared, because the app keeps the first audio player it makes.
  function withSound() {
    notes = 0
    function node() {
      return {
        connect: (next: unknown) => next,
        frequency: {},
        gain: {
          exponentialRampToValueAtTime() {},
          linearRampToValueAtTime() {},
          setValueAtTime() {},
        },
        start() {
          notes++
        },
        stop() {},
      }
    }
    let page = openPage({
      AudioContext: class {
        currentTime = 0
        destination = {}
        async resume() {}
        createOscillator() {
          return node()
        }
        createGain() {
          return node()
        }
      },
    })
    function played() {
      let was = notes
      notes = 0
      return was > 0
    }
    return { page, played }
  }
  async function closeCricket(page: Page) {
    await page.hit('Treble 20', 'Treble 19', 'Treble 18')
    await page.miss(3)
    await page.hit('Treble 17', 'Treble 16', 'Treble 15')
    await page.miss(3)
    await page.hit('Bullseye, 50')
  }
  test('plays once, on the winning dart', async () => {
    let { page, played } = withSound()
    await page.start()
    await page.hit('Treble 20', 'Treble 20', 'Treble 20')
    await page.miss(3)
    await page.hit('Treble 20', 'Treble 20')
    assert.equal(played(), false)
    await page.hit('Single 1')
    assert.equal(played(), true)
    await page.miss()
    page = page.reload()
    await page.click('newGame')
    await page.press(page.savedButton(0, 'Open'))
    assert.equal(played(), false) // Not after the win, on reload or when viewing
    await page.click('newGame')
    await page.goTo('linkNew')
    await page.start('half')
    await page.miss(53)
    assert.equal(played(), false)
    await page.miss()
    assert.equal(played(), true)
    await page.click('newGame')
    await page.goTo('linkNew')
    await page.start('cricket')
    await closeCricket(page)
    assert.equal(played(), false)
    await page.hit('Outer bull, 25')
    assert.equal(played(), true)
  })
  test('can be turned off, and turning it on plays a sample', async () => {
    let { page, played } = withSound()
    await page.start('cricket')
    await page.click('sound')
    assert.equal(played(), false)
    assert.equal(page.text('sound'), 'Sound: off')
    page = page.reload()
    assert.equal(page.text('sound'), 'Sound: off')
    await closeCricket(page)
    await page.hit('Outer bull, 25')
    assert.equal(page.text('nowName'), 'Player 1 wins!')
    assert.equal(played(), false)
    await page.click('sound')
    assert.equal(played(), true)
  })
  test('a browser without audio still finishes the game', async () => {
    let page = openPage()
    await page.start('cricket')
    await closeCricket(page)
    await page.hit('Outer bull, 25')
    assert.equal(page.text('nowName'), 'Player 1 wins!')
  })
})

describe('Matches', () => {
  let win = [T20, T20, T20, ...MISSES, T20, T20]
  test('are set up, show the legs and hand over the throw', async () => {
    let page = openPage()
    await page.select('legs', '2')
    await page.start()
    assert.equal(page.text('match'), 'First to 2 legs · leg 1')
    page = openGames([{ ...page.saved().games[0], throws: win }])
    await page.hit('Single 1')
    assert.equal(page.text('msg'), 'Player 1 wins the leg!')
    assert.equal(page.text('match'), 'First to 2 legs · leg 2')
    assert.equal(page.text('nowName'), 'Player 2')
    assert.equal(page.text('nowScore'), '301')
    assert.equal(page.get('scores').querySelector('.won')!.textContent, '1 leg')
    await page.click('undo')
    assert.equal(page.text('nowName'), 'Player 1')
    assert.equal(page.text('nowScore'), '1')
  })
  test('a finished game shows its figures, and the next one starts with the next player', async () => {
    let page = openGames([{ mode: '301', names: ['Ann', 'Bo'], throws: win }])
    assert.ok(!page.shows('matchStats'))
    await page.hit('Single 1')
    let row = page.get('matchStats').querySelector('tbody tr')!
    assert.deepEqual(page.texts(row), ['Ann', '150.5', '100%', '121', '1'])
    await page.click('rematch')
    assert.equal(page.text('nowName'), 'Bo')
  })
})

describe('Practice pages', () => {
  test('light up the double to hit', async () => {
    let page = openPage()
    await page.start('bobs')
    assert.equal(page.text('target'), 'Round 1 of 21: D1')
    assert.equal(page.lit(), 1)
    assert.ok(!page.shows('finish'))
    await page.miss(3)
    assert.equal(page.text('msg'), 'Player 1: no doubles, lost 2')
    assert.equal(page.texts(page.get('scores').children[0])[2], 'avg 0.0 doubles')
    assert.equal(page.texts(page.get('scores').children[1])[2], 'avg –')
    assert.equal(page.text('avgNote'), 'avg = doubles per three darts')
  })
  test('the checkout ladder counts down and suggests finishes', async () => {
    let page = openPage()
    await page.start('ladder')
    assert.equal(page.text('nowScore'), '121')
    assert.equal(page.text('target'), 'Attempt 1 of 10: finish 121, 9 darts left')
    await page.hit('Treble 20')
    assert.equal(page.text('nowScore'), '61')
    assert.equal(page.texts(page.get('finish'))[1], 'T15 → D8')
    await page.hit('Treble 15', 'Double 8')
    assert.equal(page.text('msg'), 'Player 1: finished! 122 is next')
  })
  test('alone, the result is a score rather than a win', () => {
    let page = openGames([{ mode: 'bobs', names: ['Ann'], throws: Array(15).fill(MISS) }])
    assert.equal(page.text('nowName'), 'Ann: -3 points')
  })
})

describe('Computer opponent', () => {
  test('throws by itself, and undo goes back to the last dart of a person', async () => {
    let page = openPage()
    await page.press(page.players()[1].remove)
    await page.click('addBot')
    let row = page.get('players').children[1]
    assert.equal(row.querySelector('select')!.value, '50')
    let removePerson = page.get('players').children[0].querySelector<HTMLButtonElement>('.remove')!
    assert.ok(removePerson.disabled) // A game needs a person
    await page.start()
    await page.miss(3)
    assert.equal(page.text('nowName'), 'Computer 50')
    await page.hit('Treble 20') // Not the person's turn
    assert.equal(page.saved().games[0].throws.length, 3)
    for (let i = 0; i < 100 && page.text('nowName') !== 'Player 1'; i++) {
      await page.act(
        () =>
          new Promise((resolve) => {
            setTimeout(resolve, 100)
          }),
      )
    }
    assert.equal(page.saved().games[0].throws.length, 6)
    await page.click('undo')
    assert.equal(page.saved().games[0].throws.length, 2)
    assert.equal(page.text('nowName'), 'Player 1')
    await page.click('newGame')
    await page.goTo('linkNew')
    page = page.reload()
    assert.equal(page.get('players').children[1].querySelector('select')!.value, '50')
  })
})

describe('Statistics page', () => {
  test('shows figures and a trend, also for games played alone', async () => {
    let solo: Game = { mode: '301', names: ['Ann'], throws: [T20, T20, T20, T20, T20, T(1)] }
    let slower: Game = { ...solo, throws: [...MISSES, ...solo.throws] }
    let page = openGames([solo, slower], -1, { hash: '#stats' })
    assert.equal(document.title, 'Statistics – Dartort')
    let figures = page.texts(page.get('statsFigures'))
    assert.equal(figures[0], 'Average120.4')
    assert.ok(figures.includes('Best leg6 darts'))
    assert.ok(figures.includes('Best finish121'))
    assert.equal(page.get('trend').querySelectorAll('circle').length, 2)
    assert.equal(
      page.get('trend').getAttribute('aria-label'),
      'The last 2 games, from 150.5 to 100.3',
    )
  })
  test('says so when there is nothing yet', () => {
    let page = openPage({ hash: '#stats' })
    assert.ok(page.text('statsCard').includes('No finished games yet.'))
  })
})

describe('Keeping the screen on', () => {
  test('only during a game, and only while wanted', async () => {
    let held = 0
    let wakeLock = {
      async request() {
        held++
        return {
          async release() {
            held--
          },
          released: false,
        }
      },
    }
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: wakeLock })
    try {
      let page = openPage()
      assert.equal(held, 0)
      await page.start()
      assert.equal(held, 1)
      await page.click('keepAwake')
      assert.equal(page.text('keepAwake'), 'Keep screen on: off')
      assert.equal(held, 0)
      page = page.reload()
      assert.equal(page.text('keepAwake'), 'Keep screen on: off')
      await page.click('keepAwake')
      assert.equal(held, 1)
      await page.click('newGame')
      assert.equal(held, 0)
    } finally {
      Reflect.deleteProperty(navigator, 'wakeLock')
    }
  })
})
