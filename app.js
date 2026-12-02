(function () {
  'use strict';

  const Game = window.SolitaireGame;
  const CardRenderer = window.CardRenderer;

  const STORAGE_KEYS = {
    DAILY: 'solitaire.dailyState.v1',
    STATS: 'solitaire.stats.v1',
    PREFS: 'solitaire.prefs.v1',
  };

  let state = null;
  let elapsedSeconds = 0;
  let timerId = null;
  let timerStarted = false;
  let selectedSource = null;
  let dragSource = null;
  let suppressNextClick = false;
  let autoCompleteTimer = null;

  const els = {
    subtitle: document.getElementById('puzzle-subtitle'),
    moves: document.getElementById('stat-moves'),
    score: document.getElementById('stat-score'),
    time: document.getElementById('stat-time'),
    btnUndo: document.getElementById('btn-undo'),
    btnReset: document.getElementById('btn-reset'),
    btnAutoComplete: document.getElementById('btn-autocomplete'),
    btnHelp: document.getElementById('btn-help'),
    btnStats: document.getElementById('btn-stats'),
    btnTheme: document.getElementById('btn-theme'),
    btnCardTheme: document.getElementById('btn-card-theme'),
    btnShare: document.getElementById('btn-share'),
    stockSlot: document.getElementById('stock-slot'),
    wasteSlot: document.getElementById('waste-slot'),
    foundationSlots: Array.from(document.querySelectorAll('.foundation-slot')),
    tableauCols: Array.from(document.querySelectorAll('.tableau-col')),
    toastContainer: document.getElementById('toast-container'),
    modalHelp: document.getElementById('modal-help'),
    modalStats: document.getElementById('modal-stats'),
    statsPlayed: document.getElementById('stats-played'),
    statsWinPct: document.getElementById('stats-winpct'),
    statsStreak: document.getElementById('stats-streak'),
    statsMaxStreak: document.getElementById('stats-maxstreak'),
    sharePreview: document.getElementById('share-preview'),
  };

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2200);
  }

  function loadPrefs() {
    const prefs = readJson(STORAGE_KEYS.PREFS, {
      theme: 'light',
      cardTheme: 'minimal',
    });
    document.body.dataset.theme = prefs.theme === 'dark' ? 'dark' : 'light';
    CardRenderer.setTheme(prefs.cardTheme || 'minimal');
  }

  function savePrefs() {
    writeJson(STORAGE_KEYS.PREFS, {
      theme: document.body.dataset.theme || 'light',
      cardTheme: CardRenderer.getTheme(),
    });
  }

  function loadStats() {
    return readJson(STORAGE_KEYS.STATS, {
      played: 0,
      wins: 0,
      currentStreak: 0,
      maxStreak: 0,
      lastPlayedDate: null,
      lastWonDate: null,
    });
  }

  function markDayPlayed(dateKey) {
    const stats = loadStats();
    if (stats.lastPlayedDate !== dateKey) {
      stats.played += 1;
      stats.lastPlayedDate = dateKey;
      writeJson(STORAGE_KEYS.STATS, stats);
    }
  }

  function recordWin(dateKey) {
    const stats = loadStats();
    if (stats.lastWonDate === dateKey) return;

    if (stats.lastPlayedDate !== dateKey) {
      stats.played += 1;
      stats.lastPlayedDate = dateKey;
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = Game.getDailyKey(yesterday);

    stats.wins += 1;
    stats.currentStreak =
      stats.lastWonDate === yesterdayKey ? stats.currentStreak + 1 : 1;
    stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
    stats.lastWonDate = dateKey;
    writeJson(STORAGE_KEYS.STATS, stats);
  }

  function saveDailyState() {
    writeJson(STORAGE_KEYS.DAILY, {
      dateKey: state.dateKey,
      puzzleNumber: state.puzzleNumber,
      drawCount: state.drawCount,
      stock: state.stock,
      waste: state.waste,
      foundations: state.foundations,
      tableau: state.tableau,
      moves: state.moves,
      score: state.score,
      won: state.won,
      elapsedSeconds: elapsedSeconds,
    });
  }

  function initDailyState() {
    const todayKey = Game.getDailyKey();
    const saved = readJson(STORAGE_KEYS.DAILY, null);

    if (saved && saved.dateKey === todayKey) {
      state = {
        dateKey: saved.dateKey,
        puzzleNumber: saved.puzzleNumber || Game.getPuzzleNumber(todayKey),
        drawCount: 3,
        stock: saved.stock || [],
        waste: saved.waste || [],
        foundations: saved.foundations || [[], [], [], []],
        tableau: saved.tableau || [[], [], [], [], [], [], []],
        moves: saved.moves || 0,
        score: saved.score || 0,
        won: Boolean(saved.won),
        history: [],
      };
      elapsedSeconds = saved.elapsedSeconds || 0;
      if (state.moves > 0 && !state.won) {
        startTimer();
      }
    } else {
      state = Game.createDailyGame(todayKey);
      elapsedSeconds = 0;
      saveDailyState();
    }
  }

  function startTimer() {
    if (timerStarted || state.won) return;
    timerStarted = true;
    timerId = setInterval(() => {
      if (state.won) {
        stopTimer();
        return;
      }
      elapsedSeconds += 1;
      els.time.textContent = Game.formatDuration(elapsedSeconds);
      if (elapsedSeconds % 5 === 0) {
        saveDailyState();
      }
    }, 1000);
  }

  function stopTimer() {
    timerStarted = false;
    if (timerId) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function isSelected(zone, index, cardIndex) {
    if (!selectedSource || selectedSource.zone !== zone) return false;
    if (zone === 'waste') return true;
    if (zone === 'foundation') return selectedSource.index === index;
    if (zone === 'tableau') {
      return (
        selectedSource.index === index && cardIndex >= selectedSource.cardIndex
      );
    }
    return false;
  }

  function afterMove(didMove) {
    if (!didMove) return;
    selectedSource = null;
    markDayPlayed(state.dateKey);
    startTimer();
    saveDailyState();
    render();

    if (state.won) {
      stopTimer();
      recordWin(state.dateKey);
      showToast('Solved today’s Solitaire!');
      setTimeout(() => openStatsModal(), 450);
    }
  }

  function handleCardSelectionOrMove(source, targetZone, targetIndex) {
    if (state.won) return;

    if (!selectedSource) {
      selectedSource = source;
      render();
      return;
    }

    // Clicking the same card deselects
    if (
      selectedSource.zone === source.zone &&
      selectedSource.index === source.index &&
      selectedSource.cardIndex === source.cardIndex
    ) {
      selectedSource = null;
      render();
      return;
    }

    // Try moving selectedSource -> clicked target
    const target = { zone: targetZone, index: targetIndex };
    if (Game.canMove(state, selectedSource, target)) {
      afterMove(Game.moveCards(state, selectedSource, target));
      return;
    }

    // Otherwise switch selection to the newly clicked playable card
    selectedSource = source;
    render();
  }

  function getDraggedElements(cardEl, source) {
    if (source.zone === 'tableau') {
      const colEl = els.tableauCols[source.index];
      if (!colEl) return [cardEl];
      return Array.from(colEl.querySelectorAll('.card')).slice(source.cardIndex);
    }
    return [cardEl];
  }

  function clearDraggingState() {
    document
      .querySelectorAll('.card.is-dragging')
      .forEach((el) => el.classList.remove('is-dragging'));
  }

  function findDropTarget(clientX, clientY) {
    const elsAtPoint = document.elementsFromPoint(clientX, clientY);
    for (let i = 0; i < elsAtPoint.length; i++) {
      const el = elsAtPoint[i];
      if (el.classList && el.classList.contains('foundation-slot')) {
        return {
          zone: 'foundation',
          index: Number(el.dataset.foundation),
          el: el,
        };
      }
      if (el.classList && el.classList.contains('tableau-col')) {
        return {
          zone: 'tableau',
          index: Number(el.dataset.tableau),
          el: el,
        };
      }
    }
    return null;
  }

  function createDragGhost(elements, baseRect) {
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.style.width = `${baseRect.width}px`;

    elements.forEach((el) => {
      const r = el.getBoundingClientRect();
      const clone = el.cloneNode(true);
      clone.classList.remove('is-selected', 'is-dragging');
      clone.style.top = `${r.top - baseRect.top}px`;
      clone.style.zIndex = el.style.zIndex || '1';
      ghost.appendChild(clone);
    });

    document.body.appendChild(ghost);
    return ghost;
  }

  function attachDragHandlers(cardEl, source) {
    cardEl.addEventListener('pointerdown', (e) => {
      if (state.won) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const baseRect = cardEl.getBoundingClientRect();
      const offsetX = startX - baseRect.left;
      const offsetY = startY - baseRect.top;
      let isDragging = false;
      let ghostEl = null;

      try {
        cardEl.setPointerCapture(e.pointerId);
      } catch (_) {
        // Ignore if capture is unsupported
      }

      function onPointerMove(moveEvent) {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        if (!isDragging) {
          if (Math.hypot(dx, dy) < 6) return;
          isDragging = true;
          dragSource = source;
          suppressNextClick = true;
          const draggedEls = getDraggedElements(cardEl, source);
          ghostEl = createDragGhost(draggedEls, baseRect);
          draggedEls.forEach((el) => el.classList.add('is-dragging'));
        }

        ghostEl.style.transform = `translate3d(${moveEvent.clientX - offsetX}px, ${moveEvent.clientY - offsetY}px, 0)`;

        clearDropHighlights();
        const target = findDropTarget(moveEvent.clientX, moveEvent.clientY);
        if (target && Game.canMove(state, source, target)) {
          target.el.classList.add('is-drop-target');
        }
      }

      function cleanup(endEvent, isCancel) {
        cardEl.removeEventListener('pointermove', onPointerMove);
        cardEl.removeEventListener('pointerup', onPointerUp);
        cardEl.removeEventListener('pointercancel', onPointerCancel);

        if (ghostEl) {
          ghostEl.remove();
          ghostEl = null;
        }
        clearDraggingState();
        clearDropHighlights();

        if (isDragging && !isCancel && endEvent) {
          const target = findDropTarget(endEvent.clientX, endEvent.clientY);
          if (target && Game.canMove(state, source, target)) {
            afterMove(Game.moveCards(state, source, target));
          }
        }

        if (isDragging) {
          dragSource = null;
          setTimeout(() => {
            suppressNextClick = false;
          }, 0);
        }
      }

      function onPointerUp(upEvent) {
        cleanup(upEvent, false);
      }

      function onPointerCancel(cancelEvent) {
        cleanup(cancelEvent, true);
      }

      cardEl.addEventListener('pointermove', onPointerMove);
      cardEl.addEventListener('pointerup', onPointerUp);
      cardEl.addEventListener('pointercancel', onPointerCancel);
    });
  }

  function clearDropHighlights() {
    els.foundationSlots.forEach((el) => el.classList.remove('is-drop-target'));
    els.tableauCols.forEach((el) => el.classList.remove('is-drop-target'));
  }

  function renderStock() {
    els.stockSlot.innerHTML = '';
    if (state.stock.length > 0) {
      const topCard = state.stock[state.stock.length - 1];
      const cardEl = CardRenderer.renderCard(topCard, { draggable: false });
      els.stockSlot.appendChild(cardEl);

      const badge = document.createElement('span');
      badge.className = 'stock-count';
      badge.textContent = String(state.stock.length);
      els.stockSlot.appendChild(badge);
    } else {
      els.stockSlot.textContent = state.waste.length > 0 ? '↻' : '∅';
    }
  }

  function renderWaste() {
    els.wasteSlot.innerHTML = '';
    const visible = state.waste.slice(-3);
    visible.forEach((card, idx) => {
      const isTop = idx === visible.length - 1;
      const cardEl = CardRenderer.renderCard(card, {
        selected: isTop && isSelected('waste'),
        draggable: false,
      });
      cardEl.dataset.fan = String(idx);

      if (isTop) {
        const source = { zone: 'waste' };
        attachDragHandlers(cardEl, source);
        cardEl.addEventListener('click', (e) => {
          e.stopPropagation();
          if (suppressNextClick) return;
          handleCardSelectionOrMove(source, 'waste', 0);
        });
        cardEl.addEventListener('dblclick', (e) => {
          e.stopPropagation();
          afterMove(Game.autoMoveCard(state, source));
        });
      }

      els.wasteSlot.appendChild(cardEl);
    });
  }

  function renderFoundations() {
    els.foundationSlots.forEach((slotEl, fIdx) => {
      slotEl.innerHTML = '';
      const pile = state.foundations[fIdx];
      slotEl.classList.toggle('has-cards', pile.length > 0);

      if (pile.length > 0) {
        const topCard = pile[pile.length - 1];
        const source = { zone: 'foundation', index: fIdx };
        const cardEl = CardRenderer.renderCard(topCard, {
          selected: isSelected('foundation', fIdx),
          draggable: false,
        });
        attachDragHandlers(cardEl, source);
        cardEl.addEventListener('click', (e) => {
          e.stopPropagation();
          if (suppressNextClick) return;
          if (
            selectedSource &&
            Game.canMove(state, selectedSource, {
              zone: 'foundation',
              index: fIdx,
            })
          ) {
            afterMove(
              Game.moveCards(state, selectedSource, {
                zone: 'foundation',
                index: fIdx,
              })
            );
          } else {
            handleCardSelectionOrMove(source, 'foundation', fIdx);
          }
        });
        slotEl.appendChild(cardEl);
      }
    });
  }

  function renderTableau() {
    const isCompactLandscape = window.matchMedia(
      '(orientation: landscape) and (max-height: 560px)'
    ).matches;
    const baseDownStep = isCompactLandscape
      ? 10
      : window.innerWidth < 540
      ? 14
      : 18;
    const baseUpStep = isCompactLandscape
      ? 18
      : window.innerWidth < 540
      ? 22
      : 28;
    const tableauEl = document.getElementById('tableau');
    const availableHeight =
      isCompactLandscape && tableauEl ? tableauEl.clientHeight : 0;

    els.tableauCols.forEach((colEl, tIdx) => {
      colEl.innerHTML = '';
      const pile = state.tableau[tIdx];

      if (pile.length === 0) {
        const emptyEl = document.createElement('div');
        emptyEl.className = 'tableau-empty';
        emptyEl.textContent = 'K';
        colEl.appendChild(emptyEl);
        colEl.style.height = '';
        return;
      }

      const cardHeightEstimate = colEl.clientWidth * 1.4 || 110;
      let faceDownStep = baseDownStep;
      let faceUpStep = baseUpStep;

      if (isCompactLandscape && availableHeight > cardHeightEstimate && pile.length > 1) {
        let naturalStepSum = 0;
        for (let i = 0; i < pile.length - 1; i++) {
          naturalStepSum += pile[i].faceUp ? baseUpStep : baseDownStep;
        }
        const maxStepSum = availableHeight - cardHeightEstimate;
        if (naturalStepSum > maxStepSum && naturalStepSum > 0) {
          const scale = maxStepSum / naturalStepSum;
          faceDownStep = baseDownStep * scale;
          faceUpStep = baseUpStep * scale;
        }
      }

      let topOffset = 0;
      pile.forEach((card, cIdx) => {
        const source = { zone: 'tableau', index: tIdx, cardIndex: cIdx };
        const cardEl = CardRenderer.renderCard(card, {
          selected: card.faceUp && isSelected('tableau', tIdx, cIdx),
          draggable: false,
        });
        cardEl.style.top = `${topOffset}px`;
        cardEl.style.zIndex = String(cIdx + 1);

        if (card.faceUp) {
          attachDragHandlers(cardEl, source);
          cardEl.addEventListener('click', (e) => {
            e.stopPropagation();
            if (suppressNextClick) return;
            handleCardSelectionOrMove(source, 'tableau', tIdx);
          });
          cardEl.addEventListener('dblclick', (e) => {
            e.stopPropagation();
            afterMove(Game.autoMoveCard(state, source));
          });
        }

        colEl.appendChild(cardEl);
        topOffset += card.faceUp ? faceUpStep : faceDownStep;
      });

      if (isCompactLandscape) {
        colEl.style.height = '';
      } else {
        // Reserve height so absolute cards don't overlap below-board space
        colEl.style.height = `${
          topOffset -
          (pile[pile.length - 1].faceUp ? faceUpStep : faceDownStep) +
          cardHeightEstimate
        }px`;
      }
    });
  }

  function renderHud() {
    els.subtitle.textContent = `Daily #${state.puzzleNumber} • Draw 3`;
    els.moves.textContent = String(state.moves);
    els.score.textContent = String(state.score);
    els.time.textContent = Game.formatDuration(elapsedSeconds);
    els.btnUndo.disabled = !state.history || state.history.length === 0 || state.won;
    els.btnAutoComplete.classList.toggle('hidden', !Game.canAutoComplete(state));
  }

  function render() {
    renderHud();
    renderStock();
    renderWaste();
    renderFoundations();
    renderTableau();
  }

  function openModal(modalEl) {
    modalEl.classList.remove('hidden');
  }

  function closeModal(modalEl) {
    modalEl.classList.add('hidden');
  }

  function openStatsModal() {
    const stats = loadStats();
    const winPct =
      stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;

    els.statsPlayed.textContent = String(stats.played);
    els.statsWinPct.textContent = `${winPct}%`;
    els.statsStreak.textContent = String(stats.currentStreak);
    els.statsMaxStreak.textContent = String(stats.maxStreak);
    els.sharePreview.textContent = Game.formatShareText(state, elapsedSeconds);
    openModal(els.modalStats);
  }

  function runAutoComplete() {
    if (autoCompleteTimer || !Game.canAutoComplete(state)) return;
    autoCompleteTimer = setInterval(() => {
      if (state.won || !Game.stepAutoComplete(state)) {
        clearInterval(autoCompleteTimer);
        autoCompleteTimer = null;
        if (state.won) {
          stopTimer();
          recordWin(state.dateKey);
          saveDailyState();
          render();
          showToast('Solved today’s Solitaire!');
          setTimeout(() => openStatsModal(), 400);
        }
        return;
      }
      saveDailyState();
      render();
    }, 65);
  }

  function bindEvents() {
    // Stock draw
    els.stockSlot.addEventListener('click', () => {
      afterMove(Game.drawFromStock(state));
    });
    els.stockSlot.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        afterMove(Game.drawFromStock(state));
      }
    });

    // Empty foundation / tableau click targets
    els.foundationSlots.forEach((slotEl, fIdx) => {
      slotEl.addEventListener('click', () => {
        if (selectedSource) {
          afterMove(
            Game.moveCards(state, selectedSource, {
              zone: 'foundation',
              index: fIdx,
            })
          );
        }
      });
    });

    els.tableauCols.forEach((colEl, tIdx) => {
      colEl.addEventListener('click', () => {
        if (selectedSource) {
          afterMove(
            Game.moveCards(state, selectedSource, {
              zone: 'tableau',
              index: tIdx,
            })
          );
        }
      });
    });

    // Clicking background clears selection
    document.addEventListener('click', (e) => {
      if (selectedSource && !e.target.closest('.card, .slot, .tableau-col')) {
        selectedSource = null;
        render();
      }
    });

    // HUD buttons
    els.btnUndo.addEventListener('click', () => {
      if (Game.undo(state)) {
        selectedSource = null;
        saveDailyState();
        render();
      }
    });

    els.btnReset.addEventListener('click', () => {
      stopTimer();
      state = Game.createDailyGame(state.dateKey);
      elapsedSeconds = 0;
      selectedSource = null;
      saveDailyState();
      render();
      showToast('Daily deal restarted');
    });

    els.btnAutoComplete.addEventListener('click', runAutoComplete);

    // Header buttons & modals
    els.btnHelp.addEventListener('click', () => openModal(els.modalHelp));
    els.btnStats.addEventListener('click', openStatsModal);

    els.btnTheme.addEventListener('click', () => {
      const next = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
      document.body.dataset.theme = next;
      savePrefs();
    });

    els.btnCardTheme.addEventListener('click', () => {
      const next =
        CardRenderer.getTheme() === 'minimal' ? 'classic' : 'minimal';
      CardRenderer.setTheme(next);
      savePrefs();
      showToast(`Card style: ${CardRenderer.THEMES[next].name}`);
    });

    els.btnShare.addEventListener('click', async () => {
      const text = Game.formatShareText(state, elapsedSeconds);
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
        } else {
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        showToast('Copied results to clipboard');
      } catch (_) {
        showToast('Copy failed — select text above');
      }
    });

    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById(btn.dataset.close);
        if (modal) closeModal(modal);
      });
    });

    [els.modalHelp, els.modalStats].forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(backdrop);
      });
    });

    window.addEventListener('resize', renderTableau);
  }

  loadPrefs();
  initDailyState();
  bindEvents();
  render();

  if (
    'serviceWorker' in navigator &&
    (window.location.protocol === 'https:' ||
      window.location.protocol === 'http:')
  ) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore registration errors in restricted environments
      });
    });
  }
})();

