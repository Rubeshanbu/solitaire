// dragdrop.js — drag and drop, plus a touch fallback for mobile
// This part took some trial and error on mobile to get right.

let dragData = null;
let touchDragData = null;
let touchGhost = null;

function initDragDrop() {
    document.addEventListener('dragstart', onDragStart);
    document.addEventListener('dragover', onDragOver);
    document.addEventListener('dragleave', onDragLeave);
    document.addEventListener('drop', onDrop);
    document.addEventListener('dragend', onDragEnd);

    document.addEventListener('touchstart', onTouchStart, { passive: false });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd, { passive: false });
}

function onDragStart(e) {
    const cardEl = e.target.closest('.card');
    if (!cardEl || !cardEl.dataset.faceUp) {
        e.preventDefault();
        return;
    }
    dragData = {
        source: cardEl.dataset.source,
        colIdx: parseInt(cardEl.dataset.col),
        cardIdx: parseInt(cardEl.dataset.cardIdx),
    };
    cardEl.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', '1'); // Firefox needs this
}

function onDragOver(e) {
    const target = e.target.closest('[data-droptarget]');
    if (target) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        target.classList.add('drop-target');
    }
}

function onDragLeave(e) {
    const target = e.target.closest('[data-droptarget]');
    if (target && !target.contains(e.relatedTarget)) {
        target.classList.remove('drop-target');
    }
}

function onDrop(e) {
    e.preventDefault();
    const target = e.target.closest('[data-droptarget]');
    if (target && dragData) {
        handleDrop(target);
    }
    dragData = null;
    document.querySelectorAll('.drop-target').forEach(el => el.classList.remove('drop-target'));
}

function onDragEnd() {
    dragData = null;
    document.querySelectorAll('.dragging').forEach(el => el.classList.remove('dragging'));
    document.querySelectorAll('.drop-target').forEach(el => el.classList.remove('drop-target'));
}

function handleDrop(targetEl) {
    if (!dragData) return;

    const targetType = targetEl.dataset.droptarget;
    const targetIdx  = parseInt(targetEl.dataset.idx);
    let moved = false;

    if (targetType === 'foundation') {
        if (dragData.source === 'waste') {
            moved = moveWasteToFoundation(targetIdx);
        } else if (dragData.source === 'tableau') {
            const col = game.tableau[dragData.colIdx];
            // only top card goes to foundation
            if (dragData.cardIdx === col.length - 1) {
                moved = moveTableauToFoundation(dragData.colIdx, targetIdx);
            }
        }
    } else if (targetType === 'tableau') {
        if (dragData.source === 'waste') {
            moved = moveWasteToTableau(targetIdx);
        } else if (dragData.source === 'tableau') {
            moved = moveTableauToTableau(dragData.colIdx, dragData.cardIdx, targetIdx);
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
    }
}

function onTouchStart(e) {
    const cardEl = e.target.closest('.card');
    if (!cardEl || !cardEl.dataset.faceUp) return;

    touchDragData = {
        source: cardEl.dataset.source,
        colIdx: parseInt(cardEl.dataset.col),
        cardIdx: parseInt(cardEl.dataset.cardIdx),
    };

    const rect = cardEl.getBoundingClientRect();
    touchGhost = cardEl.cloneNode(true);
    touchGhost.style.cssText = `
        position: fixed;
        width: ${rect.width}px;
        height: ${rect.height}px;
        opacity: 0.8;
        pointer-events: none;
        z-index: 9999;
        border-radius: 7px;
    `;
    document.body.appendChild(touchGhost);
    positionGhost(e.touches[0]);
    e.preventDefault();
}

function onTouchMove(e) {
    if (!touchDragData) return;
    positionGhost(e.touches[0]);
    e.preventDefault();
}

function onTouchEnd(e) {
    if (!touchDragData) return;

    if (touchGhost) {
        document.body.removeChild(touchGhost);
        touchGhost = null;
    }

    const touch = e.changedTouches[0];
    const el = document.elementFromPoint(touch.clientX, touch.clientY);
    if (el) {
        const target = el.closest('[data-droptarget]');
        if (target) {
            dragData = touchDragData;
            handleDrop(target);
            dragData = null;
        }
    }

    touchDragData = null;
}

function positionGhost(touch) {
    if (!touchGhost) return;
    touchGhost.style.left = (touch.clientX - 38) + 'px';
    touchGhost.style.top  = (touch.clientY - 60) + 'px';
}
