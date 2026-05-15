// cards.js

const SUITS = ['♠', '♥', '♦', '♣'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

class Card {
    constructor(suit, rank) {
        this.suit = suit;
        this.rank = rank;
        this.faceUp = false;
    }
}

function getColor(card) {
    return (card.suit === '♥' || card.suit === '♦') ? 'red' : 'black';
}

function getRankIndex(rank) {
    return RANKS.indexOf(rank);
}
