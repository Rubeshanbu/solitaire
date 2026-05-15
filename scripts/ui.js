// ui.js — rendering, timer, click handlers, win modal, toasts

let timerInterval  = null;
let timerStartTime = null;
let elapsedSeconds = 0;

function startTimer() {
    timerStartTime = Date.now();
    elapsedSeconds = 0;
    timerInterval = setInterval(() => {
        elapsedSeconds = Math.floor((Date.now() - timerStartTime) / 1000);
        const el = document.getElementById('timer');
        if (el) el.textContent = formatTime(elapsedSeconds);
    }, 1000);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

function formatTime(s) {
    const m   = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
}

function updateStats() {
    document.getElementById('move-count').textContent = game.moves;
    document.getElementById('score').textContent      = game.score;
}

function updateModeDisplay() {
    const names = { balance: 'Balance Mode', harmony: 'Harmony Mode', chaos: 'Chaos Mode' };
    const badge = document.getElementById('mode-badge');
    if (badge) badge.textContent = names[game.mode] || game.mode;
    const sel = document.getElementById('mode-select');
    if (sel) sel.value = game.mode;
}

// Card offset varies by screen size so stacks don't overflow on small screens
function cardOffset(faceUp) {
    const w = window.innerWidth;
    if (w <= 500) return faceUp ? 18 : 12;
    if (w <= 700) return faceUp ? 22 : 16;
    return faceUp ? 28 : 20;
}

function cardHeight() {
    const w = window.innerWidth;
    if (w <= 500) return 62;
    if (w <= 700) return 76;
    return 106;
}

function renderBoard() {
    renderStock();
    renderWaste();
    renderFoundations();
    renderTableau();
}

function renderStock() {
    const el = document.getElementById('stock-pile');
    el.innerHTML = '';
    if (game.stock.length > 0) {
        const div = document.createElement('div');
        div.className = 'card face-down';
        div.setAttribute('aria-label', `Stock pile, ${game.stock.length} cards`);
        el.appendChild(div);
    } else {
        el.innerHTML = '<div class="pile-empty-label">↺</div>';
    }
}

function renderWaste() {
    const el = document.getElementById('waste-pile');
    el.innerHTML = '';
    if (game.waste.length === 0) return;
    const card = game.waste[game.waste.length - 1];
    el.appendChild(makeCardEl(card, 'waste', null, game.waste.length - 1));
}

function renderFoundations() {
    const suitLabels = ['♠', '♥', '♦', '♣'];
    for (let i = 0; i < 4; i++) {
        const el = document.getElementById(`foundation-${i}`);
        el.innerHTML = '';
        if (game.foundations[i].length === 0) {
            el.innerHTML = `<div class="pile-empty-label">${suitLabels[i]}</div>`;
        } else {
            const card = game.foundations[i][game.foundations[i].length - 1];
            el.appendChild(makeCardEl(card, 'foundation', i, game.foundations[i].length - 1));
        }
    }
}

function renderTableau() {
    for (let col = 0; col < 7; col++) {
        const el   = document.getElementById(`tableau-${col}`);
        el.innerHTML = '';
        const pile = game.tableau[col];

        if (pile.length === 0) {
            el.innerHTML = '<div class="pile-empty-label">—</div>';
            el.style.minHeight = '';
            continue;
        }

        let top = 0;
        pile.forEach((card, idx) => {
            const div = makeCardEl(card, 'tableau', col, idx);
            div.style.top      = `${top}px`;
            div.style.position = 'absolute';
            el.appendChild(div);
            if (idx < pile.length - 1) {
                top += cardOffset(card.faceUp);
            }
        });

        el.style.minHeight = `${top + cardHeight()}px`;
    }
}

function makeCardEl(card, source, colIdx, cardIdx) {
    const div   = document.createElement('div');
    const color = getColor(card);
    div.className = `card ${card.faceUp ? 'face-up' : 'face-down'}`;

    if (card.faceUp) {
        div.classList.add(color);
        div.draggable       = true;
        div.dataset.faceUp  = '1';
        div.dataset.source  = source;
        div.dataset.col     = colIdx !== null ? colIdx : '';
        div.dataset.cardIdx = cardIdx;
        div.setAttribute('aria-label', `${card.rank} of ${card.suit}`);

        div.innerHTML = `
            <div class="card-corner top-left">
                <span class="card-rank">${card.rank}</span>
                <span class="card-suit">${card.suit}</span>
            </div>
            <div class="card-center">${card.suit}</div>
            <div class="card-corner bottom-right">
                <span class="card-rank">${card.rank}</span>
                <span class="card-suit">${card.suit}</span>
            </div>`;

        if (game.selected && isPartOfSelection(source, colIdx, cardIdx)) {
            div.classList.add('selected');
        }

        div.addEventListener('click', e => {
            e.stopPropagation();
            handleCardClick(card, source, colIdx, cardIdx);
        });

        div.addEventListener('dblclick', e => {
            e.stopPropagation();
            let moved = false;
            if (source === 'waste') {
                moved = autoMoveToFoundation('waste', null);
            } else if (source === 'tableau' && cardIdx === game.tableau[colIdx].length - 1) {
                moved = autoMoveToFoundation('tableau', colIdx);
            }
            if (moved) {
                game.selected = null;
                renderBoard();
                updateStats();
                if (checkWin()) {
                    game.gameWon = true;
                    stopTimer();
                    setTimeout(() => showVictoryModal(), 500);
                }
            }
        });
    } else {
        div.setAttribute('aria-label', 'Face-down card');
    }

    return div;
}

// Highlights the picked card plus any cards above it in the same tableau column
function isPartOfSelection(source, colIdx, cardIdx) {
    const s = game.selected;
    if (!s) return false;
    if (s.source !== source) return false;
    if (source === 'waste') return true;
    return s.colIdx === colIdx && cardIdx >= s.cardIdx;
}

function handleCardClick(card, source, colIdx, cardIdx) {
    if (!game.selected) {
        if (!card.faceUp) return;
        game.selected = { source, colIdx, cardIdx };
        renderBoard();
        return;
    }

    const s = game.selected;

    // clicking the same card again deselects it
    if (s.source === source && s.colIdx === colIdx && s.cardIdx === cardIdx) {
        game.selected = null;
        renderBoard();
        return;
    }

    let moved = false;
    if (source === 'tableau') {
        if (s.source === 'waste') {
            moved = moveWasteToTableau(colIdx);
        } else if (s.source === 'tableau') {
            moved = moveTableauToTableau(s.colIdx, s.cardIdx, colIdx);
        }
    }

    if (moved) {
        game.selected = null;
        renderBoard();
        updateStats();
        if (checkWin()) {
            game.gameWon = true;
            stopTimer();
            setTimeout(() => showVictoryModal(), 500);
        }
    } else {
        if (card.faceUp) {
            game.selected = { source, colIdx, cardIdx };
        } else {
            game.selected = null;
        }
        game.invalidMoves++;
        if (game.invalidMoves === 3) {
            showToast("Try moving cards, not your luck.");
        }
        renderBoard();
    }
}

function handlePileClick(pileType, pileIdx) {
    if (!game.selected) return;

    const s = game.selected;
    let moved = false;

    if (pileType === 'foundation') {
        if (s.source === 'waste') {
            moved = moveWasteToFoundation(pileIdx);
        } else if (s.source === 'tableau') {
            if (s.cardIdx === game.tableau[s.colIdx].length - 1) {
                moved = moveTableauToFoundation(s.colIdx, pileIdx);
            }
        }
    } else if (pileType === 'tableau') {
        if (s.source === 'waste') {
            moved = moveWasteToTableau(pileIdx);
        } else if (s.source === 'tableau') {
            moved = moveTableauToTableau(s.colIdx, s.cardIdx, pileIdx);
        }
    }

    if (moved) {
        game.selected = null;
        renderBoard();
        updateStats();
        if (checkWin()) {
            game.gameWon = true;
            stopTimer();
            setTimeout(() => showVictoryModal(), 500);
        }
    } else {
        game.invalidMoves++;
        if (game.invalidMoves === 3) {
            showToast("Try moving cards, not your luck.");
        }
        game.selected = null;
        renderBoard();
    }
}

function highlightHint(hint) {
    document.querySelectorAll('.hint-highlight').forEach(el => el.classList.remove('hint-highlight'));

    if (hint.fromSource === 'stock') {
        const el = document.getElementById('stock-pile');
        el.classList.add('hint-highlight');
        setTimeout(() => el.classList.remove('hint-highlight'), 2000);
        return;
    }

    const allCards = document.querySelectorAll('.card[data-face-up]');
    for (const el of allCards) {
        const src = el.dataset.source;
        const col = parseInt(el.dataset.col);
        const idx = parseInt(el.dataset.cardIdx);

        let match = false;
        if (hint.fromSource === 'waste' && src === 'waste') {
            match = true;
        } else if (hint.fromSource === 'tableau' && src === 'tableau'
                   && col === hint.fromIdx && idx === hint.fromCardIdx) {
            match = true;
        }

        if (match) {
            el.classList.add('hint-highlight');
            setTimeout(() => el.classList.remove('hint-highlight'), 2000);
            break;
        }
    }
}

function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('visible');
    if (toast._timeout) clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => toast.classList.remove('visible'), 3000);
}

function getRoastMessage(stats) {
    const { minutes, hintsUsed, undosUsed, mode } = stats;
    let main;

    if (hintsUsed > 10) {
        main = "The hint button deserves co-author credit.";
    } else if (undosUsed > 15) {
        main = "Undo is not a strategy, but it worked.";
    } else if (minutes < 5) {
        const picks = [
            "Finished in under 5 minutes. You may have too much free time.",
            "That was suspiciously efficient.",
            "The cards surrendered with minimal resistance.",
        ];
        main = picks[Math.floor(Math.random() * picks.length)];
    } else if (minutes < 15) {
        const picks = [
            "Eventually, even bamboo bends.",
            "Not elegant, but effective.",
            "The Zen garden remained mostly undisturbed.",
        ];
        main = picks[Math.floor(Math.random() * picks.length)];
    } else {
        const picks = [
            "You won, but the deck has filed a formal complaint.",
            "Victory achieved through persistence rather than skill.",
            "The Zen garden has been thoroughly disturbed.",
        ];
        main = picks[Math.floor(Math.random() * picks.length)];
    }

    const modeLines = {
        balance: "Balance was maintained.",
        harmony: "Harmony prevailed.",
        chaos:   "Chaos was somehow controlled.",
    };

    return `${main} ${modeLines[mode] || ''}`.trim();
}

function showVictoryModal() {
    const modal     = document.getElementById('victory-modal');
    const modeNames = { balance: 'Balance Mode', harmony: 'Harmony Mode', chaos: 'Chaos Mode' };

    const stats = {
        minutes:   elapsedSeconds / 60,
        hintsUsed: game.hintsUsed,
        undosUsed: game.undosUsed,
        mode:      game.mode,
    };

    modal.querySelector('#victory-time').textContent  = formatTime(elapsedSeconds);
    modal.querySelector('#victory-moves').textContent = game.moves;
    modal.querySelector('#victory-score').textContent = game.score;
    modal.querySelector('#victory-hints').textContent = game.hintsUsed;
    modal.querySelector('#victory-mode').textContent  = modeNames[game.mode] || game.mode;
    modal.querySelector('#victory-roast').textContent = getRoastMessage(stats);

    modal.classList.add('visible');
}

function initUI() {
    document.getElementById('new-game-btn').addEventListener('click', () => {
        document.getElementById('victory-modal').classList.remove('visible');
        startNewGame();
    });

    document.getElementById('modal-new-game-btn').addEventListener('click', () => {
        document.getElementById('victory-modal').classList.remove('visible');
        startNewGame();
    });

    document.getElementById('undo-btn').addEventListener('click', undoMove);
    document.getElementById('hint-btn').addEventListener('click', applyHint);

    document.getElementById('mode-select').addEventListener('change', e => {
        game.mode = e.target.value;
        localStorage.setItem('zenMode', game.mode);
        updateModeDisplay();
    });

    const stockEl = document.getElementById('stock-pile');
    stockEl.addEventListener('click', clickStock);
    stockEl.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            clickStock();
        }
    });

    for (let i = 0; i < 4; i++) {
        document.getElementById(`foundation-${i}`).addEventListener('click', () => {
            handlePileClick('foundation', i);
        });
    }

    for (let col = 0; col < 7; col++) {
        document.getElementById(`tableau-${col}`).addEventListener('click', () => {
            handlePileClick('tableau', col);
        });
    }

    initDragDrop();
}
