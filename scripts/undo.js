// undo.js — stores state snapshots for rewinding moves
// I used JSON here because it was the easiest way to clone state without
// writing a bunch of deepcpy logic.

class UndoStack {
    constructor() {
        this.MAX = 100;
        this.history = [];
    }

    push(snapshot) {
        this.history.push(JSON.stringify(snapshot));
        if (this.history.length > this.MAX) {
            this.history.shift();
        }
    }

    pop() {
        if (this.history.length === 0) return null;
        return JSON.parse(this.history.pop());
    }

    clear() {
        this.history = [];
    }

    get size() {
        return this.history.length;
    }
}
