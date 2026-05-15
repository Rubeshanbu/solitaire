// hint.js — finds one valid move to show the player

function findHint(g) {
    // waste -> foundation
    if (g.waste.length > 0) {
        const card = g.waste[g.waste.length - 1];
        for (let i = 0; i < 4; i++) {
            if (canPlaceOnFoundation(card, g.foundations[i])) {
                return { card, fromSource: 'waste', fromIdx: null, fromCardIdx: null, toTarget: 'foundation', toIdx: i };
            }
        }
    }

    // tableau top -> foundation
    for (let col = 0; col < 7; col++) {
        const pile = g.tableau[col];
        if (pile.length === 0) continue;
        const card = pile[pile.length - 1];
        if (!card.faceUp) continue;
        for (let i = 0; i < 4; i++) {
            if (canPlaceOnFoundation(card, g.foundations[i])) {
                return { card, fromSource: 'tableau', fromIdx: col, fromCardIdx: pile.length - 1, toTarget: 'foundation', toIdx: i };
            }
        }
    }

    // waste -> tableau
    if (g.waste.length > 0) {
        const card = g.waste[g.waste.length - 1];
        for (let col = 0; col < 7; col++) {
            if (canPlaceOnTableau(card, g.tableau[col], g.mode)) {
                return { card, fromSource: 'waste', fromIdx: null, fromCardIdx: null, toTarget: 'tableau', toIdx: col };
            }
        }
    }

    // tableau -> tableau
    for (let fromCol = 0; fromCol < 7; fromCol++) {
        const pile = g.tableau[fromCol];
        const firstFaceUp = pile.findIndex(c => c.faceUp);
        if (firstFaceUp === -1) continue;

        for (let cardIdx = firstFaceUp; cardIdx < pile.length; cardIdx++) {
            const card = pile[cardIdx];
            for (let toCol = 0; toCol < 7; toCol++) {
                if (toCol === fromCol) continue;
                if (canPlaceOnTableau(card, g.tableau[toCol], g.mode)) {
                    // moving a king to an empty column doesn't help if nothing is behind it
                    if (card.rank === 'K' && pile.length === 1 && g.tableau[toCol].length === 0) continue;
                    return { card, fromSource: 'tableau', fromIdx: fromCol, fromCardIdx: cardIdx, toTarget: 'tableau', toIdx: toCol };
                }
            }
        }
    }

    // fall back to stock if nothing else works
    if (g.stock.length > 0 || g.waste.length > 0) {
        return { card: null, fromSource: 'stock', fromIdx: null, fromCardIdx: null, toTarget: 'stock', toIdx: null };
    }

    return null;
}
