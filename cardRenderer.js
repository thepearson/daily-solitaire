(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.CardRenderer = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Card Art & Style Registry
   * --------------------------
   * Adjust suit glyphs, court emblems, card-back SVG, or add new themes here
   * without touching game logic (game.js) or board orchestration (app.js).
   */
  const SUIT_ART = {
    S: { glyph: '♠', color: 'black', label: 'Spades' },
    H: { glyph: '♥', color: 'red', label: 'Hearts' },
    C: { glyph: '♣', color: 'black', label: 'Clubs' },
    D: { glyph: '♦', color: 'red', label: 'Diamonds' },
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

  const COURT_EMBLEMS = {
    11: '⚔', // Jack
    12: '♛', // Queen
    13: '♚', // King
  };

  const THEMES = {
    minimal: {
      id: 'minimal',
      name: 'Minimalist Tile',
    },
    classic: {
      id: 'classic',
      name: 'Classic Crisp',
    },
  };

  let activeTheme = 'minimal';

  function setTheme(themeId) {
    if (THEMES[themeId]) {
      activeTheme = themeId;
      if (typeof document !== 'undefined' && document.body) {
        document.body.dataset.cardTheme = themeId;
      }
    }
  }

  function getTheme() {
    return activeTheme;
  }

  function createCardBackElement() {
    const back = document.createElement('div');
    back.className = 'card-back-art';
    back.setAttribute('aria-hidden', 'true');
    return back;
  }

  function createCenterArt(rank, suitMeta) {
    const center = document.createElement('div');
    center.className = 'card-center';

    if (rank >= 11) {
      const emblem = document.createElement('span');
      emblem.className = 'card-court-emblem';
      emblem.textContent = COURT_EMBLEMS[rank] || suitMeta.glyph;
      const suitBadge = document.createElement('span');
      suitBadge.className = 'card-court-suit';
      suitBadge.textContent = suitMeta.glyph;
      center.appendChild(emblem);
      center.appendChild(suitBadge);
    } else if (rank === 1) {
      const ace = document.createElement('span');
      ace.className = 'card-ace-pip';
      ace.textContent = suitMeta.glyph;
      center.appendChild(ace);
    } else {
      const pip = document.createElement('span');
      pip.className = 'card-center-pip';
      pip.textContent = suitMeta.glyph;
      center.appendChild(pip);
    }

    return center;
  }

  function createCornerElement(rankLabel, suitGlyph, positionClass) {
    const corner = document.createElement('div');
    corner.className = `card-corner ${positionClass}`;

    const rankEl = document.createElement('span');
    rankEl.className = 'card-rank';
    rankEl.textContent = rankLabel;

    const suitEl = document.createElement('span');
    suitEl.className = 'card-suit';
    suitEl.textContent = suitGlyph;

    corner.appendChild(rankEl);
    corner.appendChild(suitEl);
    return corner;
  }

  /**
   * Renders a playing card DOM element.
   * @param {{ id: string, suit: 'S'|'H'|'C'|'D', rank: number, faceUp: boolean }} card
   * @param {{ selected?: boolean, draggable?: boolean }} [options]
   * @returns {HTMLElement}
   */
  function renderCard(card, options) {
    const opts = options || {};
    const suitMeta = SUIT_ART[card.suit];
    const rankLabel = RANK_LABELS[card.rank];

    const el = document.createElement('div');
    el.className = 'card';
    el.dataset.cardId = card.id;
    el.dataset.suit = card.suit;
    el.dataset.rank = String(card.rank);
    el.dataset.color = suitMeta.color;
    el.dataset.faceUp = card.faceUp ? 'true' : 'false';

    if (opts.selected) {
      el.classList.add('is-selected');
    }

    if (!card.faceUp) {
      el.classList.add('is-face-down');
      el.setAttribute('aria-label', 'Face-down card');
      el.appendChild(createCardBackElement());
      return el;
    }

    el.classList.add('is-face-up', `is-${suitMeta.color}`);
    el.setAttribute('aria-label', `${rankLabel} of ${suitMeta.label}`);
    if (opts.draggable !== false) {
      el.draggable = true;
    }

    el.appendChild(
      createCornerElement(rankLabel, suitMeta.glyph, 'card-corner--top')
    );
    el.appendChild(createCenterArt(card.rank, suitMeta));
    el.appendChild(
      createCornerElement(rankLabel, suitMeta.glyph, 'card-corner--bottom')
    );

    return el;
  }

  return {
    SUIT_ART,
    RANK_LABELS,
    COURT_EMBLEMS,
    THEMES,
    setTheme,
    getTheme,
    renderCard,
  };
});

