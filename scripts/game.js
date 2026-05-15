// game.js — all game state and move logic lives here

const game = {
    mode: 'balance',
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: [[], [], [], [], [], [], []],
    moves: 0,
    hintsUsed: 0,
    undosUsed: 0,
    invalidMoves: 0,
    stockRecycles: 0,
    score: 0,
    selected: null,
    undoStack: null,
    gameWon: false,
};

function canPlaceOnTableau(card, pile, mode) {
    const rule = mode || game.mode;

    if (pile.length === 0) {
        return card.rank === 'K';
    }

    const target = pile[pile.length - 1];
    if (!target.faceUp) return false;

    const rankOk = getRankIndex(card.rank) === getRankIndex(target.rank) - 1;
    if (!rankOk) return false;

    if (rule === 'balance') return getColor(card) !== getColor(target);
    if (rule === 'harmony') return getColor(card) === getColor(target);
    return true; // chaos ignores color
}

function canPlaceOnFoundation(card, pile) {
    if (pile.length === 0) return card.rank === 'A';
    const top = pile[pile.length - 1];
    return card.suit === top.suit && getRankIndex(card.rank) === getRankIndex(top.rank) + 1;
}

function snapshotState() {
    const cloneCard = c => ({ suit: c.suit, rank: c.rank, faceUp: c.faceUp });
    return {
        stock: game.stock.map(cloneCard),
        waste: game.waste.map(cloneCard),
        foundations: game.foundations.map(f => f.map(cloneCard)),
        tableau: game.tableau.map(col => col.map(cloneCard)),
        moves: game.moves,
        score: game.score,
    };
}

function restoreState(snapshot) {
    const revive = obj => Object.assign(new Card(obj.suit, obj.rank), { faceUp: obj.faceUp });
    game.stock       = snapshot.stock.map(revive);
    game.waste       = snapshot.waste.map(revive);
    game.foundations = snapshot.foundations.map(f => f.map(revive));
    game.tableau     = snapshot.tableau.map(col => col.map(revive));
    game.moves       = snapshot.moves;
    game.score       = snapshot.score;
}

// Flip over any newly exposed face-down card at the top of each column
function flipExposed() {
    for (const col of game.tableau) {
        if (col.length > 0 && !col[col.length - 1].faceUp) {
            col[col.length - 1].faceUp = true;
        }
    }
}

function checkWin() {
    return game.foundations.every(f => f.length === 13);
}

function clickStock() {
    if (game.gameWon) return;
    game.undoStack.push(snapshotState());

    if (game.stock.length === 0) {
        if (game.waste.length === 0) return;
        game.stock = game.waste.slice().reverse();
        game.waste = [];
        game.stock.forEach(c => { c.faceUp = false; });
        game.stockRecycles++;
        if (game.stockRecycles === 3) {
            showToast("The stock pile is getting dizzy.");
        }
    } else {
        const card = game.stock.pop();
        card.faceUp = true;
        game.waste.push(card);
        game.moves++;
    }

    renderBoard();
    updateStats();
}

function moveWasteToFoundation(foundIdx) {
    if (game.waste.length === 0) return false;
    const card = game.waste[game.waste.length - 1];
    if (!canPlaceOnFoundation(card, game.foundations[foundIdx])) return false;

    game.undoStack.push(snapshotState());
    game.waste.pop();
    game.foundations[foundIdx].push(card);
    game.moves++;
    game.score += 10;
    return true;
}

function moveWasteToTableau(colIdx) {
    if (game.waste.length === 0) return false;
    const card = game.waste[game.waste.length - 1];
    if (!canPlaceOnTableau(card, game.tableau[colIdx])) return false;

    game.undoStack.push(snapshotState());
    game.waste.pop();
    game.tableau[colIdx].push(card);
    game.moves++;
    game.score += 5;
    return true;
}

function moveTableauToFoundation(colIdx, foundIdx) {
    const col = game.tableau[colIdx];
    if (col.length === 0) return false;
    const card = col[col.length - 1];
    if (!card.faceUp) return false;
    if (!canPlaceOnFoundation(card, game.foundations[foundIdx])) return false;

    game.undoStack.push(snapshotState());
    col.pop();
    game.foundations[foundIdx].push(card);
    flipExposed();
    game.moves++;
    game.score += 10;
    return true;
}

function moveTableauToTableau(fromCol, cardIdx, toCol) {
    const fromPile = game.tableau[fromCol];
    const cards = fromPile.slice(cardIdx);
    if (cards.length === 0 || !cards[0].faceUp) return false;
    if (!canPlaceOnTableau(cards[0], game.tableau[toCol])) return false;

    game.undoStack.push(snapshotState());
    game.tableau[fromCol] = fromPile.slice(0, cardIdx);
    game.tableau[toCol].push(...cards);
    flipExposed();
    game.moves++;
    game.score += 5;
    return true;
}

// Move card to foundation automatically on double-click
function autoMoveToFoundation(source, colIdx) {
    let card;
    if (source === 'waste') {
        if (game.waste.length === 0) return false;
        card = game.waste[game.waste.length - 1];
    } else {
        const col = game.tableau[colIdx];
        if (col.length === 0) return false;
        card = col[col.length - 1];
        if (!card.faceUp) return false;
    }

    for (let i = 0; i < 4; i++) {
        if (canPlaceOnFoundation(card, game.foundations[i])) {
            game.undoStack.push(snapshotState());
            if (source === 'waste') {
                game.waste.pop();
            } else {
                game.tableau[colIdx].pop();
                flipExposed();
            }
            game.foundations[i].push(card);
            game.moves++;
            game.score += 10;
            return true;
        }
    }
    return false;
}

function undoMove() {
    if (game.undoStack.size === 0) return;
    const snap = game.undoStack.pop();
    if (!snap) return;

    restoreState(snap);
    game.undosUsed++;
    game.score = Math.max(0, game.score - 2);
    game.selected = null;

    if (game.undosUsed === 5) {
        showToast("Second thoughts seem to be your specialty.");
    }

    renderBoard();
    updateStats();
}

function applyHint() {
    const hint = findHint(game);
    if (!hint) {
        showToast("No obvious moves. Try the stock.");
        return;
    }

    game.hintsUsed++;
    game.score = Math.max(0, game.score - 1);
    highlightHint(hint);
    updateStats();
}

function startNewGame() {
    const savedMode = localStorage.getItem('zenMode') || 'balance';
    game.mode = savedMode;

    game.stock         = [];
    game.waste         = [];
    game.foundations   = [[], [], [], []];
    game.tableau       = [[], [], [], [], [], [], []];
    game.moves         = 0;
    game.hintsUsed     = 0;
    game.undosUsed     = 0;
    game.invalidMoves  = 0;
    game.stockRecycles = 0;
    game.score         = 0;
    game.selected      = null;
    game.gameWon       = false;
    game.undoStack     = new UndoStack();

    const deck = shuffle(createDeck());
    const { tableau, stock } = deal(deck);
    game.tableau = tableau;
    game.stock   = stock;

    stopTimer();
    startTimer();
    renderBoard();
    updateStats();
    updateModeDisplay();
}
