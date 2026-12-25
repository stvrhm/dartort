// Runs the real script from index.html, either just its rules or the whole page on a tiny fake DOM.
// The fake DOM only covers what the app uses. It checks behaviour, not layout or styling.
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
const rulesSource = script.match(/\/\/ --- rules ---([\s\S]*)\/\/ --- end rules ---/)[1];

const rules = new Function(`${rulesSource}
  return { replay, replayHalf, replayCricket, stateOf, averageText, finishes, DARTS, allTimeStats };`)();

// Darts: T(20, 3) is a treble 20, MISS scores nothing, MISSES is a whole turn of misses.
const T = (n, m = 1) => ({ n, m });
const MISS = T(0);
const MISSES = [MISS, MISS, MISS];
const T20 = T(20, 3);

class FakeElement {
  constructor(tag, page) {
    this.tag = tag;
    this.page = page;
    this.kids = [];
    this.attributes = {};
    this.classes = {};
    this.classList = { toggle: (name, on) => { this.classes[name] = on; } };
  }
  setAttribute(name, value) { this.attributes[name] = value; }
  append(...kids) { this.kids.push(...kids); }
  appendChild(kid) { this.kids.push(kid); return kid; }
  replaceChildren(...kids) { this.kids = kids; }
  get lastChild() { return this.kids.at(-1); }
  querySelector(tag) { return this.kids.find(kid => kid.tag === tag); }
  focus() { this.page.focused = this; }
  select() {}
}

// env can hold: storage (object), confirm, navigator, AudioContext. Tests may change it at any time.
function openPage(env = {}) {
  env.storage ??= {};
  env.confirm ??= () => true;
  env.navigator ??= {};
  const ids = {};
  const page = { ids, env };
  for (const [tag, name, id] of html.matchAll(/<(\w+)[^>]*\bid="(\w+)"[^>]*>/g)) {
    ids[id] = new FakeElement(name, page);
    ids[id].hidden = /\shidden[\s>]/.test(tag);
  }
  for (const [, id, value] of html.matchAll(/<select id="(\w+)"><option value="(\w+)"/g)) ids[id].value = value;

  const document = {
    getElementById(id) {
      if (!ids[id]) throw new Error(`No element with id "${id}" in index.html`);
      return ids[id];
    },
    createElement: tag => new FakeElement(tag, page),
    createElementNS: (_, tag) => new FakeElement(tag, page),
  };
  const localStorage = {
    getItem: key => env.storage[key] ?? null,
    setItem(key, value) {
      if (env.storageFull) throw new Error('QuotaExceededError');
      env.storage[key] = value;
    },
  };
  new Function('document', 'localStorage', 'confirm', 'navigator', 'AudioContext', 'setTimeout', script)(
    document, localStorage, () => env.confirm(), env.navigator, env.AudioContext, () => 0);

  const texts = element => element.kids.map(kid => kid.textContent);
  return Object.assign(page, {
    texts,
    segments: () => ids.board.kids.filter(kid => kid.onclick),
    lit: () => page.segments().filter(segment => !segment.classes.off).length,
    hit: (...labels) => labels.forEach(label =>
      page.segments().find(segment => segment.attributes['aria-label'] === label).onclick()),
    miss: (times = 1) => { for (let i = 0; i < times; i++) ids.miss.onclick(); },
    choose: mode => { ids.mode.value = mode; ids.mode.onchange(); },
    start: (mode = '301') => { page.choose(mode); ids.setup.onsubmit({ preventDefault() {} }); },
    saved: () => JSON.parse(env.storage.darts301),
    savedTitles: () => ids.savedList.kids.map(item => item.kids[0].textContent),
    savedStatus: index => ids.savedList.kids[index].kids[1].textContent,
    savedButton: (index, name) => ids.savedList.kids[index].kids[2].kids.find(b => ['Resume', 'View'].includes(b.textContent)
      ? name === 'Open' : b.textContent === name),
    reload: () => openPage(env),
  });
}

// Opens the page with these games already saved; the first one is on screen unless current says otherwise.
const openGames = (games, current = 0, env = {}) =>
  openPage({ ...env, storage: { darts301: JSON.stringify({ names: ['A', 'B'], games, current }) } });

module.exports = { rules, openPage, openGames, T, T20, MISS, MISSES };
