const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { openPage, openGames, T, T20, MISS, MISSES } = require('./helpers');

const settle = () => new Promise(resolve => setImmediate(resolve));

describe('Setup', () => {
  test('allows at most ten players', () => {
    const page = openPage();
    for (let i = 0; i < 12; i++) page.ids.add.onclick();
    assert.equal(page.ids.players.kids.length, 10);
    assert.ok(page.ids.add.disabled);
    page.start();
    assert.equal(page.ids.scores.kids.length, 10);
  });
  test('shows only the options and rules of the chosen game', () => {
    const page = openPage();
    const visible = () => ['doubleInRow', 'doubleOutRow', 'cutThroatRow', 'halfRules', 'cricketRules', 'cutThroatRules']
      .filter(id => !page.ids[id].hidden);
    assert.deepEqual(visible(), ['doubleInRow', 'doubleOutRow']);
    page.choose('501');
    assert.deepEqual(visible(), ['doubleInRow', 'doubleOutRow']);
    page.choose('half');
    assert.deepEqual(visible(), ['halfRules']);
    page.choose('cricket');
    assert.deepEqual(visible(), ['cutThroatRow', 'cricketRules']);
    page.ids.cutThroat.checked = true;
    page.ids.cutThroat.onchange();
    assert.deepEqual(visible(), ['cutThroatRow', 'cutThroatRules']);
  });

  const withNames = (...names) => {
    const page = openPage();
    while (page.ids.players.kids.length < names.length) page.ids.add.onclick();
    page.rename = (i, name) => { const input = page.ids.players.kids[i].kids[0]; input.value = name; input.oninput(); };
    page.button = (i, name) => page.ids.players.kids[i].kids.find(kid => kid.textContent === name);
    page.names = () => page.ids.players.kids.map(row => row.kids[0].value).join('');
    names.forEach((name, i) => page.rename(i, name));
    return page;
  };
  test('arrows reorder the players and keep focus on the moved one', () => {
    const page = withNames('A', 'B', 'C');
    assert.ok(page.button(0, '↑').disabled);
    assert.ok(page.button(2, '↓').disabled);
    page.button(2, '↑').onclick();
    assert.equal(page.names(), 'ACB');
    assert.equal(page.focused, page.button(1, '↑'));
    page.button(1, '↑').onclick();
    assert.equal(page.names(), 'CAB');
    assert.equal(page.focused, page.button(0, '↓')); // ↑ is disabled at the top
    page.button(0, '↓').onclick();
    assert.equal(page.names(), 'ACB');
  });
  test('turns follow the chosen order, also after renaming a moved player', () => {
    const page = withNames('A', 'B', 'C');
    page.button(2, '↑').onclick();
    page.rename(1, 'D');
    page.start();
    for (const name of ['A', 'D', 'B', 'A']) {
      assert.equal(page.ids.nowName.textContent, name);
      page.miss(3);
    }
  });
  test('shuffle keeps every player and reaches every order', () => {
    const page = withNames('A', 'B', 'C');
    const orders = new Set();
    for (let i = 0; i < 300; i++) { page.ids.shuffle.onclick(); orders.add(page.names()); }
    assert.deepEqual([...orders].sort(), ['ABC', 'ACB', 'BAC', 'BCA', 'CAB', 'CBA']);
    page.button(0, 'Remove').onclick();
    page.button(0, 'Remove').onclick();
    assert.equal(page.names().length, 1);
    assert.ok(page.ids.shuffle.disabled);
  });
});

describe('Playing', () => {
  test('clicking the board scores, and undo goes back into the previous turn', () => {
    const page = openPage();
    page.start();
    assert.equal(page.segments().length, 82);
    page.hit('Treble 20');
    assert.equal(page.ids.nowScore.textContent, 241);
    page.hit('Double 5', 'Bullseye, 50');
    assert.equal(page.ids.nowName.textContent, 'Player 2');
    assert.equal(page.ids.msg.textContent, 'Player 1: scored 120');
    page.ids.undo.onclick();
    assert.equal(page.ids.nowName.textContent, 'Player 1');
    assert.equal(page.ids.nowScore.textContent, 231);
    page.miss();
    assert.equal(page.reload().ids.nowName.textContent, 'Player 2');
  });
  test('501 works like 301 and shows live averages', () => {
    const page = openPage();
    page.start('501');
    page.hit('Treble 20');
    assert.deepEqual(page.texts(page.ids.scores.kids[0]), ['Player 1', 441, 'avg 180.0']);
    page.miss();
    assert.equal(page.texts(page.ids.scores.kids[0])[2], 'avg 90.0');
    assert.equal(page.reload().ids.nowScore.textContent, 441);
    page.ids.newGame.onclick();
    assert.ok(page.savedTitles()[0].startsWith('501: '));
  });
  test('double in lights only the doubles until the player is in', () => {
    let page = openPage();
    page.ids.doubleIn.checked = page.ids.doubleOut.checked = true;
    page.start();
    assert.equal(page.lit(), 21);
    assert.equal(page.ids.target.hidden, false);
    page.hit('Treble 20');
    assert.equal(page.ids.nowScore.textContent, 301);
    page.hit('Double 20');
    assert.equal(page.ids.nowScore.textContent, 261);
    assert.equal(page.lit(), 82);
    assert.ok(page.ids.target.hidden);
    page.ids.undo.onclick();
    assert.equal(page.lit(), 21);
    page.hit('Double 20');
    page = page.reload();
    assert.equal(page.ids.nowScore.textContent, 261);
    assert.equal(page.ids.doubleIn.checked, true);
    page.ids.newGame.onclick();
    assert.ok(page.savedTitles()[0].startsWith('301, double in, double out: '));
  });
  test('finish suggestions follow the score and darts left', () => {
    const page = openPage();
    const routes = () => page.texts(page.ids.finish);
    page.ids.doubleOut.checked = true;
    page.start();
    assert.deepEqual(routes(), []);
    page.hit('Treble 20', 'Treble 20', 'Single 11');
    page.miss(3);
    assert.equal(routes()[1], 'T20 → T20 → Bull 50');
    page.hit('Treble 20');
    assert.equal(routes()[1], 'T20 → Bull 50');
    page.hit('Single 20');
    assert.deepEqual(routes(), []); // 90 with one dart
    page.ids.undo.onclick();
    page.hit('Treble 20');
    assert.equal(routes()[1], 'Bull 50');
    page.hit('Bullseye, 50');
    assert.deepEqual(routes(), []);
    page.ids.newGame.onclick();
    page.start('cricket');
    assert.ok(page.ids.finish.hidden);
  });
  test('Half-it shows and lights the current target', () => {
    let page = openPage();
    page.start('half');
    assert.equal(page.ids.nowScore.textContent, 40);
    assert.equal(page.ids.target.textContent, 'Round 1 of 9: 15');
    assert.equal(page.lit(), 4);
    page.miss(3);
    assert.equal(page.ids.msg.textContent, 'Player 1: no hits, score halved');
    page = page.reload();
    assert.equal(page.ids.nowName.textContent, 'Player 2');
    page.miss(51);
    assert.equal(page.ids.nowName.textContent, 'Tie: Player 1, Player 2');
    assert.ok(page.ids.miss.disabled);
    page.ids.undo.onclick();
    assert.equal(page.ids.target.textContent, 'Round 9 of 9: Bull');
  });
});

describe('Cricket page', () => {
  test('shows marks and dims numbers everyone has closed', () => {
    const page = openPage();
    page.start('cricket');
    assert.ok(page.ids.scores.hidden);
    assert.equal(page.ids.marks.hidden, false);
    assert.ok(page.ids.target.hidden);
    assert.equal(page.lit(), 26);
    page.hit('Treble 20', 'Single 20', 'Single 5');
    assert.equal(page.ids.msg.textContent, 'Player 1: 4 marks, 20 points');
    const [player, twenty, ...rest] = page.ids.marks.kids[1].kids[0].kids;
    assert.equal(player.kids[0].textContent, 'avg 4.0');
    assert.equal(twenty.kids[0].textContent, 'Ⓧ');
    assert.equal(rest.length, 7);
    assert.equal(rest.at(-1).textContent, 20);
    assert.equal(page.ids.avgNote.textContent, 'avg = marks per three darts');
    page.hit('Treble 20');
    assert.equal(page.lit(), 22);
    page.ids.undo.onclick();
    assert.equal(page.lit(), 26);
    assert.equal(page.reload().ids.nowName.textContent, 'Player 2');
    page.ids.newGame.onclick();
    page.start('301');
    for (const id of ['marks', 'tally', 'need']) assert.ok(page.ids[id].hidden, id);
    assert.equal(page.ids.scores.hidden, false);
  });
  test('cut-throat is remembered and named', () => {
    let page = openPage();
    page.ids.cutThroat.checked = true;
    page.start('cricket');
    page.hit('Treble 20', 'Single 20', 'Single 5');
    assert.equal(page.ids.msg.textContent, 'Player 1: 4 marks, gave away 20 points');
    assert.equal(page.ids.nowScore.textContent, 20);
    page = page.reload();
    assert.equal(page.ids.nowScore.textContent, 20);
    assert.equal(page.ids.cutThroat.checked, true);
    page.ids.newGame.onclick();
    assert.ok(page.savedTitles()[0].startsWith('Cut-throat Cricket: '));
  });

  const cricket = (names, throws, options) => openGames([{ mode: 'cricket', names, throws, ...options }]);
  const tiles = page => page.ids.tally.kids.map(tile => page.texts(tile).join());
  const need = page => page.ids.need.textContent;
  const two = ['Ann', 'Bo'];
  test('tiles show open, scoring and done numbers', () => {
    assert.deepEqual(tiles(cricket(two, [])), ['20', '19', '18', '17', '16', '15', 'Bull'].map(n => `${n},,3 to go`));
    assert.deepEqual(tiles(cricket(two, [T20, T(19, 2)])).slice(0, 3), ['20,Ⓧ,+20', '19,X,1 to go', '18,,3 to go']);
    assert.equal(tiles(cricket(two, [T20, MISS, MISS, T20]))[0], '20,Ⓧ,done');
    assert.equal(tiles(cricket(['Ann'], [T20]))[0], '20,Ⓧ,done');
  });
  test('says what is needed to win', () => {
    assert.equal(need(cricket(two, [])), 'To win: close 7 more');
    assert.equal(need(cricket(two, [T20, T(19, 2)])), 'To win: close 6 more');
    for (const cutThroat of [false, true])
      assert.equal(need(cricket(two, [T20, T20, MISS], { cutThroat })), 'To win: close 7 more and make up 60 points');
    const page = cricket(two, [T20, T(19, 3), T(18, 3), T(15, 3), T(15), MISS,
      T(17, 3), T(16, 3), T(15, 3), ...MISSES, T(25, 2), T(25)]);
    assert.equal(need(page), 'To win: make up 15 points');
    page.hit('Single 20');
    assert.equal(page.ids.nowName.textContent, 'Ann wins!');
    assert.equal(need(page), '');
    page.ids.undo.onclick();
    assert.equal(need(page), 'To win: make up 15 points');
  });
});

describe('Leaderboards', () => {
  const list = page => page.ids.scores.kids.map(row => `${page.texts(row).slice(0, 2).join(' ')}${row.className ? '*' : ''}`);
  const names = ['Ann', 'Bo', 'Cy'];
  test('switches between throwing order and live standings', () => {
    const page = openGames([{ mode: '301', names, throws: [T(20), MISS, MISS, T20, MISS, MISS, T(20), MISS, MISS] }]);
    assert.equal(page.ids.listTitle.textContent, 'Throwing order');
    assert.deepEqual(list(page), ['Ann 281*', 'Bo 241', 'Cy 281']);
    page.ids.listToggle.onclick();
    assert.equal(page.ids.listTitle.textContent, 'Leaderboard');
    assert.deepEqual(list(page), ['1. Bo 241', '2. Ann 281*', '2. Cy 281']);
    page.hit('Treble 20');
    assert.deepEqual(list(page), ['1. Ann 221*', '2. Bo 241', '3. Cy 281']);
    page.ids.listToggle.onclick();
    assert.deepEqual(list(page), ['Ann 221*', 'Bo 241', 'Cy 281']);
  });
  test('a finished game shows its leaderboard', () => {
    const page = openGames([{ mode: 'half', names, throws: [...Array(78).fill(MISS), T(25, 2), MISS, MISS] }]);
    assert.equal(page.ids.listTitle.textContent, 'Leaderboard');
    assert.ok(page.ids.listToggle.hidden);
    assert.deepEqual(list(page).map(row => row.replace(/ \d+/, '')), ['1. Cy*', '2. Ann', '2. Bo']);
    page.ids.undo.onclick();
    assert.equal(page.ids.listTitle.textContent, 'Throwing order');
    assert.equal(page.ids.listToggle.hidden, false);
  });
  test('sorts the Cricket table by rank', () => {
    const page = openGames([{ mode: 'cricket', names: ['Ann', 'Bo'], throws: [...MISSES, T20, T(20), MISS] }]);
    const rows = () => page.ids.marks.kids[1].kids.map(row => `${row.kids[0].textContent} ${row.kids[8].textContent}`);
    assert.deepEqual(rows(), ['Ann 0', 'Bo 20']);
    page.ids.listToggle.onclick();
    assert.deepEqual(rows(), ['1. Bo 20', '2. Ann 0']);
  });
  test('the all-time table filters, and follows deleted games', () => {
    const win = (...players) => ({ mode: '301', names: players, throws: [T20, T20, T20, ...MISSES, T20, T20, T(1)] });
    const cricket = { mode: 'cricket', names: ['Anna', 'Bo'],
      throws: [T20, T(19, 3), T(18, 3), ...MISSES, T(17, 3), T(16, 3), T(15, 3), ...MISSES, T(25, 2), T(25)] };
    const page = openGames([win('Anna', 'Bo'), win('Cy', 'Bo'), cricket], -1);
    const rows = () => page.ids.allTimeTable.kids[1].kids.map(row => page.texts(row).join('|'));
    const filter = mode => { page.ids.allTimeMode.value = mode; page.ids.allTimeMode.onchange(); };
    assert.equal(page.ids.allTime.hidden, false);
    assert.deepEqual(rows(), ['1. Anna|2|2|100%', '2. Cy|1|1|100%', '3. Bo|0|3|0%']);
    filter('cricket');
    assert.deepEqual(rows(), ['1. Anna|1|1|100%|7.9', '2. Bo|0|1|0%|0.0']);
    page.savedButton(0, 'Delete').onclick();
    assert.ok(page.ids.allTimeTable.hidden);
    assert.equal(page.ids.allTimeNote.textContent, 'No finished games of this type yet.');
    filter('all');
    assert.equal(rows().length, 3);
    page.savedButton(0, 'Open').onclick();
    assert.ok(page.ids.allTime.hidden);
    page.ids.newGame.onclick();
    assert.equal(page.ids.allTime.hidden, false);
    assert.ok(openPage().ids.allTime.hidden);
  });
});

describe('Saved games', () => {
  test('are kept, resumed, viewed and deleted', () => {
    let page = openPage();
    assert.ok(page.ids.saved.hidden);
    page.start();
    page.ids.newGame.onclick();
    assert.equal(page.saved().games.length, 0); // nothing thrown, nothing kept
    page.start();
    page.hit('Treble 20');
    page.ids.newGame.onclick();
    assert.equal(page.ids.saved.hidden, false);
    page.start('cricket');
    page.hit('Treble 19');
    assert.ok(page.ids.saved.hidden);

    page = page.reload(); // back in the open game
    assert.ok(page.ids.setup.hidden);
    assert.equal(page.ids.marks.hidden, false);
    page.ids.newGame.onclick();
    page = page.reload();
    assert.deepEqual(page.savedTitles().map(title => title.split(':')[0]), ['Cricket', '301']);
    assert.ok(page.savedStatus(1).startsWith('In progress · '));

    page.savedButton(1, 'Open').onclick();
    assert.equal(page.ids.nowScore.textContent, 241);
    page.hit('Treble 20', 'Treble 20');
    page.miss(3);
    page.hit('Treble 20', 'Treble 20', 'Single 1');
    assert.equal(page.ids.nowName.textContent, 'Player 1 wins!');
    assert.equal(page.ids.rematch.textContent, 'Play again');
    page.ids.rematch.onclick();
    assert.equal(page.ids.nowScore.textContent, 301);
    assert.equal(page.saved().games.length, 3);
    page.hit('Single 1');
    page.ids.newGame.onclick();
    assert.equal(page.savedButton(2, 'Open').textContent, 'View');
    assert.ok(page.savedStatus(2).startsWith('Player 1 wins!'));

    page.env.confirm = () => false;
    page.savedButton(0, 'Delete').onclick();
    assert.equal(page.savedTitles().length, 3);
    page.env.confirm = () => true;
    page.savedButton(0, 'Delete').onclick();
    assert.equal(page.savedTitles().length, 2);
    assert.equal(page.saved().games.length, 2);
  });
  test('load from the older format with a single game', () => {
    const load = data => openPage({ storage: { darts301: JSON.stringify({ names: ['A', 'B'], doubleOut: false, ...data }) } });
    const game = { names: ['A', 'B'], doubleOut: false };
    assert.equal(load({ game: { ...game, throws: [T20] } }).ids.nowScore.textContent, 241); // before Half-it
    const page = load({ mode: 'half', game: { ...game, mode: 'half', throws: [T(15)] } });
    assert.equal(page.ids.nowScore.textContent, 55);
    page.ids.newGame.onclick();
    assert.equal(page.savedStatus(0), 'In progress');
    const empty = load({ game: null });
    assert.equal(empty.ids.setup.hidden, false);
    assert.ok(empty.ids.saved.hidden);
  });
  test('warn when the browser cannot save', () => {
    const page = openPage({ storageFull: true });
    page.start();
    assert.equal(page.ids.saveError.hidden, false);
  });
});

describe('Sharing', () => {
  const share = async game => {
    let text;
    const page = openGames([game], 0, { navigator: { share: async data => { text = data.text; } } });
    page.ids.share.onclick();
    await settle();
    return text.split('\n');
  };
  const cricketWin = { mode: 'cricket', names: ['Ann', 'Bo'],
    throws: [T20, T(19, 3), T(18, 3), ...MISSES, T(17, 3), T(16, 3), T(15, 3), ...MISSES, T(25, 2), T(25)] };

  test('lists the standings with shared ranks', async () => {
    const lines = await share({ mode: '301', names: ['Ann', 'Bo', 'Cy'], started: 1766690000000,
      throws: [T(20), MISS, MISS, T20, MISS, MISS, T(20), MISS, MISS] });
    assert.ok(lines[0].startsWith('Darts 301, '));
    assert.deepEqual(lines.slice(1), ['In progress', '', '1. Bo: 241 left, average 60.0',
      '2. Ann: 281 left, average 20.0', '2. Cy: 281 left, average 20.0']);
  });
  test('names the rules and ranks by them', async () => {
    assert.deepEqual(await share({ mode: '501', doubleOut: true, names: ['Ann', 'Bo'], throws: [T20, T20, T20] }),
      ['Darts 501, double out', 'In progress', '', '1. Ann: 321 left, average 180.0', '2. Bo: 501 left, average –']);
    assert.deepEqual(await share({ mode: 'cricket', cutThroat: true, names: ['Ann', 'Bo'], throws: [T20, T(20), MISS] }),
      ['Darts Cut-throat Cricket', 'In progress', '', '1. Ann: 0 points, 1 of 7 closed, average 4.0',
        '2. Bo: 20 points, 0 of 7 closed, average –']);
    const half = await share({ mode: 'half', names: ['Ann', 'Bo'], throws: [...Array(53).fill(MISS), T(25)] });
    assert.equal(half[0], 'Darts Half-it');
    assert.equal(half[1], 'Bo wins!');
    assert.match(half[3], /^1\. Bo: \d+ points, average/);
  });
  test('puts the winner first when points are level', async () => {
    const lines = await share(cricketWin);
    assert.equal(lines[1], 'Ann wins!');
    assert.match(lines[3], /^1\. Ann: 0 points, 7 of 7 closed/);
    assert.match(lines[4], /^2\. Bo: 0 points, 0 of 7 closed/);
  });
  test('falls back to copying, then to showing the text', async () => {
    const navigator = {};
    const page = openGames([cricketWin], -1, { navigator });
    const press = async () => { page.savedButton(0, 'Share').onclick(); await settle(); };
    let copied;
    navigator.clipboard = { writeText: async text => { copied = text; } };
    navigator.share = async () => { throw Object.assign(new Error(), { name: 'AbortError' }); };
    await press(); // closing the share menu does nothing else
    assert.equal(copied, undefined);
    assert.ok(page.ids.shareBox.hidden);
    delete navigator.share;
    await press();
    assert.ok(copied.includes('Ann wins!'));
    assert.equal(page.ids.shareBox.hidden, false);
    assert.ok(page.ids.shareText.hidden);
    delete navigator.clipboard;
    await press();
    assert.equal(page.ids.shareText.hidden, false);
    assert.equal(page.ids.shareText.value, copied);
    page.ids.shareClose.onclick();
    assert.ok(page.ids.shareBox.hidden);
  });
});

describe('Winner sound', () => {
  function withSound() {
    let notes = 0;
    const node = () => ({ frequency: {}, connect: next => next, start() { notes++; }, stop() {},
      gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} } });
    const page = openPage({ AudioContext: class {
      currentTime = 0; destination = {};
      resume() {} createOscillator() { return node(); } createGain() { return node(); }
    } });
    page.played = () => { const was = notes; notes = 0; return was > 0; };
    return page;
  }
  const closeCricket = page => {
    page.hit('Treble 20', 'Treble 19', 'Treble 18');
    page.miss(3);
    page.hit('Treble 17', 'Treble 16', 'Treble 15');
    page.miss(3);
    page.hit('Bullseye, 50');
  };
  test('plays once, on the winning dart', () => {
    const page = withSound();
    page.start();
    page.hit('Treble 20', 'Treble 20', 'Treble 20');
    page.miss(3);
    page.hit('Treble 20', 'Treble 20');
    assert.equal(page.played(), false);
    page.hit('Single 1');
    assert.equal(page.played(), true);
    page.miss();
    page.reload();
    page.ids.newGame.onclick();
    page.savedButton(0, 'Open').onclick();
    assert.equal(page.played(), false); // not after the win, on reload or when viewing
    page.ids.newGame.onclick();
    page.start('half');
    page.miss(53);
    assert.equal(page.played(), false);
    page.miss();
    assert.equal(page.played(), true);
    page.ids.newGame.onclick();
    page.start('cricket');
    closeCricket(page);
    assert.equal(page.played(), false);
    page.hit('Outer bull, 25');
    assert.equal(page.played(), true);
  });
  test('can be turned off, and turning it on plays a sample', () => {
    const page = withSound();
    page.ids.sound.onclick();
    assert.equal(page.played(), false);
    page.start('cricket');
    assert.equal(page.ids.sound.textContent, 'Sound: off');
    assert.equal(page.reload().ids.sound.textContent, 'Sound: off');
    closeCricket(page);
    page.hit('Outer bull, 25');
    assert.equal(page.ids.nowName.textContent, 'Player 1 wins!');
    assert.equal(page.played(), false);
    page.ids.sound.onclick();
    assert.equal(page.played(), true);
  });
  test('a browser without audio still finishes the game', () => {
    const page = openPage();
    page.start('cricket');
    closeCricket(page);
    page.hit('Outer bull, 25');
    assert.equal(page.ids.nowName.textContent, 'Player 1 wins!');
  });
});
