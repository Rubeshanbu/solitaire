// deck.js

function createDeck() {
    const deck = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push(new Card(suit, rank));
        }
    }
    return deck;
}

// Fisher-Yates shuffle
function shuffle(deck) {
    for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
}

// Column i gets i+1 cards; the last one is face-up
function deal(deck) {
    const tableau = [[], [], [], [], [], [], []];
    let idx = 0;

    for (let col = 0; col < 7; col++) {
        for (let row = 0; row <= col; row++) {
            tableau[col].push(deck[idx++]);
        }
        tableau[col][tableau[col].length - 1].faceUp = true;
    }

    const stock = deck.slice(idx);
    return { tableau, stock };
}
