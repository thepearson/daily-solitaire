(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SolitaireGame = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SUIT_ORDER = ['S', 'H', 'C', 'D'];
  const SUITS = {
    S: { key: 'S', symbol: '♠', color: 'black', name: 'Spades' },
    H: { key: 'H', symbol: '♥', color: 'red', name: 'Hearts' },
    C: { key: 'C', symbol: '♣', color: 'black', name: 'Clubs' },
    D: { key: 'D', symbol: '♦', color: 'red', name: 'Diamonds' },
  };

  const RANK_LABELS = [
    '',
    'A',
    '2',
    '3',
    '4',
    '5',
    '6',
    '7',
    '8',
    '9',
    '10',
    'J',
    'Q',
    'K',
  ];

  const EPOCH_DATE_KEY = '2026-12-02';

  function getDailyKey(date) {
    const d = date instanceof Date ? date : new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function parseDateKeyUtcMs(dateKey) {
    const [y, m, d] = dateKey.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  }

  function getPuzzleNumber(dateKey) {
    const diffDays = Math.floor(
      (parseDateKeyUtcMs(dateKey) - parseDateKeyUtcMs(EPOCH_DATE_KEY)) /
        86400000
    );
    return Math.max(1, diffDays + 1);
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createOrderedDeck() {
    const deck = [];
    for (let s = 0; s < SUIT_ORDER.length; s++) {
      const suit = SUIT_ORDER[s];
      for (let rank = 1; rank <= 13; rank++) {
        deck.push({
          id: `${suit}-${rank}`,
          suit: suit,
          rank: rank,
          faceUp: false,
        });
      }
    }
    return deck;
  }

  function shuffleDeck(deck, rng) {
    const copy = deck.map((c) => ({ ...c }));
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function createDailyGame(dateKey) {
    const key = dateKey || getDailyKey();
    const seed = hashSeed(`klondike-draw3-${key}`);
    const rng = createRng(seed);
    const deck = shuffleDeck(createOrderedDeck(), rng);

    const tableau = [[], [], [], [], [], [], []];
    let cursor = 0;
    for (let col = 0; col < 7; col++) {
      for (let row = 0; row <= col; row++) {
        const card = { ...deck[cursor++], faceUp: row === col };
        tableau[col].push(card);
      }
    }

    const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));

    return {
      dateKey: key,
      puzzleNumber: getPuzzleNumber(key),
      drawCount: 3,
      stock: stock,
      waste: [],
      foundations: [[], [], [], []],
      tableau: tableau,
      moves: 0,
      score: 0,
      won: false,
      history: [],
    };
  }

  function clonePiles(state) {
    return {
      stock: state.stock.map((c) => ({ ...c })),
      waste: state.waste.map((c) => ({ ...c })),
      foundations: state.foundations.map((pile) => pile.map((c) => ({ ...c }))),
      tableau: state.tableau.map((pile) => pile.map((c) => ({ ...c }))),
      moves: state.moves,
      score: state.score,
      won: state.won,
    };
  }

  function pushHistory(state) {
    state.history.push(clonePiles(state));
  }

  function undo(state) {
    if (!state.history || state.history.length === 0) return false;
    const prev = state.history.pop();
    state.stock = prev.stock;
    state.waste = prev.waste;
    state.foundations = prev.foundations;
    state.tableau = prev.tableau;
    state.moves = prev.moves;
    state.score = prev.score;
    state.won = prev.won;
    return true;
  }

  function canMoveToFoundation(card, foundationPile) {
    if (!card) return false;
    if (foundationPile.length === 0) {
      return card.rank === 1;
    }
    const top = foundationPile[foundationPile.length - 1];
    return card.suit === top.suit && card.rank === top.rank + 1;
  }

  function canMoveToTableau(card, tableauPile) {
    if (!card) return false;
    if (tableauPile.length === 0) {
      return card.rank === 13;
    }
    const top = tableauPile[tableauPile.length - 1];
    if (!top.faceUp) return false;
    return (
      SUITS[card.suit].color !== SUITS[top.suit].color &&
      card.rank === top.rank - 1
    );
  }

  function isWon(state) {
    return state.foundations.every((pile) => pile.length === 13);
  }

  function drawFromStock(state) {
    if (state.won) return false;

    if (state.stock.length > 0) {
      pushHistory(state);
      const count = Math.min(state.drawCount || 3, state.stock.length);
      for (let i = 0; i < count; i++) {
        const card = state.stock.pop();
        card.faceUp = true;
        state.waste.push(card);
      }
      state.moves += 1;
      return true;
    }

    if (state.waste.length > 0) {
      pushHistory(state);
      while (state.waste.length > 0) {
        const card = state.waste.pop();
        card.faceUp = false;
        state.stock.push(card);
      }
      state.moves += 1;
      state.score = Math.max(0, state.score - 20);
      return true;
    }

    return false;
  }

  function getMovingCards(state, from) {
    if (!from) return null;
    if (from.zone === 'waste') {
      if (state.waste.length === 0) return null;
      return [state.waste[state.waste.length - 1]];
    }
    if (from.zone === 'foundation') {
      const pile = state.foundations[from.index];
      if (!pile || pile.length === 0) return null;
      return [pile[pile.length - 1]];
    }
    if (from.zone === 'tableau') {
      const pile = state.tableau[from.index];
      if (!pile || from.cardIndex < 0 || from.cardIndex >= pile.length) {
        return null;
      }
      const card = pile[from.cardIndex];
      if (!card.faceUp) return null;
      return pile.slice(from.cardIndex);
    }
    return null;
  }

  function canMove(state, from, to) {
    if (state.won || !from || !to) return false;
    if (from.zone === to.zone && from.index === to.index) return false;

    const moving = getMovingCards(state, from);
    if (!moving || moving.length === 0) return false;
    const leadCard = moving[0];

    if (to.zone === 'foundation') {
      if (moving.length !== 1) return false;
      if (from.zone === 'foundation') return false;
      const targetPile = state.foundations[to.index];
      if (!targetPile) return false;
      return canMoveToFoundation(leadCard, targetPile);
    }

    if (to.zone === 'tableau') {
      const targetPile = state.tableau[to.index];
      if (!targetPile) return false;
      return canMoveToTableau(leadCard, targetPile);
    }

    return false;
  }

  function moveCards(state, from, to) {
    if (!canMove(state, from, to)) return false;

    pushHistory(state);

    let moving = [];
    if (from.zone === 'waste') {
      moving = [state.waste.pop()];
    } else if (from.zone === 'foundation') {
      moving = [state.foundations[from.index].pop()];
    } else if (from.zone === 'tableau') {
      const sourcePile = state.tableau[from.index];
      moving = sourcePile.splice(from.cardIndex);
      if (sourcePile.length > 0) {
        const newTop = sourcePile[sourcePile.length - 1];
        if (!newTop.faceUp) {
          newTop.faceUp = true;
          state.score += 5;
        }
      }
    }

    if (to.zone === 'foundation') {
      state.foundations[to.index].push(moving[0]);
      state.score += 10;
    } else if (to.zone === 'tableau') {
      if (from.zone === 'waste') state.score += 5;
      if (from.zone === 'foundation') state.score = Math.max(0, state.score - 15);
      for (let i = 0; i < moving.length; i++) {
        state.tableau[to.index].push(moving[i]);
      }
    }

    state.moves += 1;
    state.won = isWon(state);
    return true;
  }

  function autoMoveCard(state, from) {
    const moving = getMovingCards(state, from);
    if (!moving || moving.length === 0) return false;

    if (moving.length === 1 && from.zone !== 'foundation') {
      for (let f = 0; f < state.foundations.length; f++) {
        if (moveCards(state, from, { zone: 'foundation', index: f })) {
          return true;
        }
      }
    }

    // Prefer non-empty tableau columns first, then empty columns (for Kings)
    for (let pass = 0; pass < 2; pass++) {
      for (let t = 0; t < state.tableau.length; t++) {
        const isEmpty = state.tableau[t].length === 0;
        if ((pass === 0 && isEmpty) || (pass === 1 && !isEmpty)) continue;
        if (moveCards(state, from, { zone: 'tableau', index: t })) {
          return true;
        }
      }
    }

    return false;
  }

  function canAutoComplete(state) {
    if (state.won) return false;
    if (state.stock.length > 0 || state.waste.length > 0) return false;
    return state.tableau.every((pile) => pile.every((card) => card.faceUp));
  }

  function stepAutoComplete(state) {
    if (!canAutoComplete(state)) return false;
    let best = null;

    for (let t = 0; t < state.tableau.length; t++) {
      const pile = state.tableau[t];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      for (let f = 0; f < state.foundations.length; f++) {
        if (canMoveToFoundation(top, state.foundations[f])) {
          if (!best || top.rank < best.rank) {
            best = {
              rank: top.rank,
              from: { zone: 'tableau', index: t, cardIndex: pile.length - 1 },
              to: { zone: 'foundation', index: f },
            };
          }
          break;
        }
      }
    }

    if (!best) return false;
    return moveCards(state, best.from, best.to);
  }

  function formatDuration(seconds) {
    const s = Math.max(0, Math.floor(seconds || 0));
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function formatShareText(state, elapsedSeconds) {
    const status = state.won ? '✅ Solved' : '🃏 In Progress';
    const timeStr = formatDuration(elapsedSeconds);
    const totalFoundations = state.foundations.reduce(
      (sum, pile) => sum + pile.length,
      0
    );

    const rows = state.foundations.map((pile, idx) => {
      const count = pile.length;
      const suitKey = pile.length > 0 ? pile[0].suit : SUIT_ORDER[idx];
      const suitIcon = SUITS[suitKey].symbol;
      const blocks = Math.round((count / 13) * 5);
      const bar = '🟩'.repeat(blocks) + '⬜'.repeat(5 - blocks);
      return `${suitIcon} ${bar} ${count}/13`;
    });

    return [
      `Solitaire #${state.puzzleNumber} (${state.dateKey})`,
      `${status} • ${state.moves} moves • ${timeStr} • ${totalFoundations}/52`,
      '',
      ...rows,
      '',
      'https://solitaire.forthe.geek.nz/',
    ].join('\n');
  }

  return {
    SUIT_ORDER,
    SUITS,
    RANK_LABELS,
    getDailyKey,
    getPuzzleNumber,
    createDailyGame,
    canMoveToFoundation,
    canMoveToTableau,
    canMove,
    moveCards,
    autoMoveCard,
    drawFromStock,
    undo,
    isWon,
    canAutoComplete,
    stepAutoComplete,
    formatDuration,
    formatShareText,
  };
});

