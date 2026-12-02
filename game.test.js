const assert = require('assert');
const Game = require('./game.js');

function test(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test('createDailyGame is deterministic for the same date', () => {
  const g1 = Game.createDailyGame('2026-12-02');
  const g2 = Game.createDailyGame('2026-12-02');
  assert.deepStrictEqual(g1.tableau, g2.tableau);
  assert.deepStrictEqual(g1.stock, g2.stock);
  assert.strictEqual(g1.puzzleNumber, 1);
});

test('createDailyGame differs across dates and deals 52 unique cards', () => {
  const g1 = Game.createDailyGame('2026-12-02');
  const g2 = Game.createDailyGame('2026-12-03');
  assert.notDeepStrictEqual(g1.stock, g2.stock);
  assert.strictEqual(g2.puzzleNumber, 2);

  const ids = new Set();
  g1.stock.forEach((c) => ids.add(c.id));
  g1.tableau.forEach((col, idx) => {
    assert.strictEqual(col.length, idx + 1);
    col.forEach((c, r) => {
      assert.strictEqual(c.faceUp, r === idx);
      ids.add(c.id);
    });
  });
  assert.strictEqual(ids.size, 52);
  assert.strictEqual(g1.stock.length, 24);
});

test('drawFromStock draws 3 cards and recycles waste in order', () => {
  const g = Game.createDailyGame('2026-12-02');
  const originalStockIds = g.stock.map((c) => c.id);

  assert.strictEqual(Game.drawFromStock(g), true);
  assert.strictEqual(g.waste.length, 3);
  assert.strictEqual(g.stock.length, 21);
  assert.strictEqual(g.moves, 1);
  assert.ok(g.waste.every((c) => c.faceUp));

  // Draw remaining 7 times (21 cards)
  for (let i = 0; i < 7; i++) {
    assert.strictEqual(Game.drawFromStock(g), true);
  }
  assert.strictEqual(g.stock.length, 0);
  assert.strictEqual(g.waste.length, 24);

  // Recycle
  assert.strictEqual(Game.drawFromStock(g), true);
  assert.strictEqual(g.waste.length, 0);
  assert.strictEqual(g.stock.length, 24);
  assert.ok(g.stock.every((c) => !c.faceUp));
  assert.deepStrictEqual(
    g.stock.map((c) => c.id),
    originalStockIds
  );
});

test('tableau and foundation move validation + flip + undo', () => {
  const g = Game.createDailyGame('2026-12-02');
  g.stock = [];
  g.waste = [{ id: 'H-1', suit: 'H', rank: 1, faceUp: true }];
  g.foundations = [[], [], [], []];
  g.tableau = [
    [
      { id: 'C-5', suit: 'C', rank: 5, faceUp: false },
      { id: 'S-7', suit: 'S', rank: 7, faceUp: true },
    ],
    [{ id: 'H-6', suit: 'H', rank: 6, faceUp: true }],
    [],
    [],
    [],
    [],
    [],
  ];

  // Waste Ace to foundation
  assert.strictEqual(
    Game.moveCards(g, { zone: 'waste' }, { zone: 'foundation', index: 0 }),
    true
  );
  assert.strictEqual(g.foundations[0].length, 1);
  assert.strictEqual(g.waste.length, 0);

  // Red 6 onto Black 7
  assert.strictEqual(
    Game.moveCards(
      g,
      { zone: 'tableau', index: 1, cardIndex: 0 },
      { zone: 'tableau', index: 0 }
    ),
    true
  );
  assert.strictEqual(g.tableau[0].length, 3);
  assert.strictEqual(g.tableau[1].length, 0);

  // Non-King onto empty column should fail
  assert.strictEqual(
    Game.moveCards(
      g,
      { zone: 'tableau', index: 0, cardIndex: 1 },
      { zone: 'tableau', index: 1 }
    ),
    false
  );

  // Undo restores previous state
  assert.strictEqual(Game.undo(g), true);
  assert.strictEqual(g.tableau[0].length, 2);
  assert.strictEqual(g.tableau[1].length, 1);
});

test('auto-complete detects and finishes won state', () => {
  const g = Game.createDailyGame('2026-12-02');
  g.stock = [];
  g.waste = [];
  g.foundations = [[], [], [], []];
  g.tableau = [[], [], [], [], [], [], []];

  // Put all 52 cards face-up in 4 descending columns by suit
  Game.SUIT_ORDER.forEach((suit, idx) => {
    for (let rank = 13; rank >= 1; rank--) {
      g.tableau[idx].push({
        id: `${suit}-${rank}`,
        suit,
        rank,
        faceUp: true,
      });
    }
  });

  assert.strictEqual(Game.canAutoComplete(g), true);
  let steps = 0;
  while (!g.won && Game.stepAutoComplete(g)) {
    steps += 1;
  }
  assert.strictEqual(steps, 52);
  assert.strictEqual(g.won, true);
  assert.strictEqual(Game.isWon(g), true);

  const share = Game.formatShareText(g, 95);
  assert.ok(share.includes('Solitaire #1'));
  assert.ok(share.includes('✅ Solved'));
  assert.ok(share.includes('01:35'));
  assert.ok(share.includes('https://solitaire.forthe.geek.nz/'));
});

