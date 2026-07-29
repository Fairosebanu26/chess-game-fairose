class ChessGame {
    constructor() {
        this.board = [];
        this.turn = 'w'; // 'w' for white, 'b' for black
        this.selected = null;
        this.validMoves = [];
        this.moveHistory = [];
        this.capturedPieces = { w: [], b: [] };
        this.gameOver = false;
        this.inCheck = false;
        this.lastMove = null;
        this.promotionPending = null;

        this.init();
    }

    init() {
        this.createBoard();
        this.render();
        this.attachEventListeners();
        this.updateTurnIndicator();
    }

    createBoard() {
        this.board = this.getInitialBoard();
    }

    getInitialBoard() {
        const backRow = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
        const board = [];
        for (let r = 0; r < 8; r++) {
            const row = [];
            for (let c = 0; c < 8; c++) {
                if (r === 0) row.push({ type: backRow[c], color: 'b' });
                else if (r === 1) row.push({ type: 'p', color: 'b' });
                else if (r === 6) row.push({ type: 'p', color: 'w' });
                else if (r === 7) row.push({ type: backRow[c], color: 'w' });
                else row.push(null);
            }
            board.push(row);
        }
        return board;
    }

    render() {
        const boardEl = document.getElementById('chess-board');
        boardEl.innerHTML = '';

        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const sq = document.createElement('div');
                const isLight = (r + c) % 2 === 0;
                sq.className = `square ${isLight ? 'light' : 'dark'}`;
                sq.dataset.row = r;
                sq.dataset.col = c;

                // Last move highlight
                if (this.lastMove) {
                    if ((r === this.lastMove.from[0] && c === this.lastMove.from[1]) ||
                        (r === this.lastMove.to[0] && c === this.lastMove.to[1])) {
                        sq.classList.add('last-move');
                    }
                }

                // Check highlight
                if (this.inCheck && this.board[r][c] && this.board[r][c].type === 'k' && this.board[r][c].color === this.turn) {
                    sq.classList.add('check');
                }

                // Selected highlight
                if (this.selected && this.selected[0] === r && this.selected[1] === c) {
                    sq.classList.add('selected');
                }

                // Valid moves highlight
                const moveIdx = this.validMoves.findIndex(m => m[0] === r && m[1] === c);
                if (moveIdx !== -1) {
                    if (this.board[r][c]) {
                        sq.classList.add('valid-capture');
                    } else {
                        sq.classList.add('valid-move');
                    }
                }

                const piece = this.board[r][c];
                if (piece) {
                    const pieceSpan = document.createElement('span');
                    pieceSpan.className = 'piece';
                    pieceSpan.textContent = this.getUnicodePiece(piece);
                    sq.appendChild(pieceSpan);
                }

                sq.addEventListener('click', () => this.handleSquareClick(r, c));
                boardEl.appendChild(sq);
            }
        }
    }

    getUnicodePiece(piece) {
        const pieces = {
            'w': { 'k': '♔', 'q': '♕', 'r': '♖', 'b': '♗', 'n': '♘', 'p': '♙' },
            'b': { 'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟' }
        };
        return pieces[piece.color][piece.type];
    }

    handleSquareClick(row, col) {
        if (this.gameOver) return;
        if (this.promotionPending) return;

        const piece = this.board[row][col];

        // If we have a selected piece and clicked on a valid move square
        if (this.selected && this.validMoves.some(m => m[0] === row && m[1] === col)) {
            this.makeMove(this.selected[0], this.selected[1], row, col);
            return;
        }

        // If we clicked on our own piece, select it
        if (piece && piece.color === this.turn) {
            this.selected = [row, col];
            this.validMoves = this.getValidMoves(row, col);
            this.render();
            return;
        }

        // Deselect
        this.selected = null;
        this.validMoves = [];
        this.render();
    }

    makeMove(fromRow, fromCol, toRow, toCol) {
        const piece = this.board[fromRow][fromCol];
        const capturedPiece = this.board[toRow][toCol];
        const isEnPassant = piece.type === 'p' && this.lastMove &&
            this.lastMove.piece.type === 'p' &&
            Math.abs(this.lastMove.to[0] - this.lastMove.from[0]) === 2 &&
            fromRow === this.lastMove.to[0] && toCol === this.lastMove.to[1] &&
            Math.abs(fromCol - toCol) === 1;

        // Handle en passant capture
        if (isEnPassant) {
            const capturedRow = fromRow; // the pawn being captured is on the same row as the capturing pawn's starting row
            const captured = this.board[this.lastMove.to[0]][this.lastMove.to[1]];
            if (captured) {
                this.capturedPieces[this.turn].push(captured);
                this.board[this.lastMove.to[0]][this.lastMove.to[1]] = null;
            }
        }

        // Handle regular capture
        if (capturedPiece && !isEnPassant) {
            this.capturedPieces[this.turn].push(capturedPiece);
        }

        // Move piece
        this.board[toRow][toCol] = piece;
        this.board[fromRow][fromCol] = null;

        // Update last move
        this.lastMove = {
            from: [fromRow, fromCol],
            to: [toRow, toCol],
            piece: { ...piece },
            captured: capturedPiece || (isEnPassant ? this.board[this.lastMove.to[0]][this.lastMove.to[1]] : null),
            isEnPassant
        };

        // Handle castling
        if (piece.type === 'k' && Math.abs(toCol - fromCol) === 2) {
            if (toCol === 6) { // Kingside
                this.board[toRow][5] = this.board[toRow][7];
                this.board[toRow][7] = null;
            } else if (toCol === 2) { // Queenside
                this.board[toRow][3] = this.board[toRow][0];
                this.board[toRow][0] = null;
            }
        }

        // Handle pawn promotion
        if (piece.type === 'p' && (toRow === 0 || toRow === 7)) {
            this.promotionPending = { row: toRow, col: toCol, color: piece.color };
            this.showPromotionModal();
            return;
        }

        // Switch turn
        this.switchTurn();
    }

    switchTurn() {
        this.selected = null;
        this.validMoves = [];
        this.turn = this.turn === 'w' ? 'b' : 'w';

        // Check for check
        this.inCheck = this.isInCheck(this.turn);

        // Check for checkmate or stalemate
        if (this.inCheck) {
            if (this.isCheckmate()) {
                this.gameOver = true;
                const winner = this.turn === 'w' ? 'Black' : 'White';
                this.render();
                document.getElementById('game-status').textContent = `Checkmate! ${winner} wins!`;
                this.updateTurnIndicator();
                return;
            }
        } else {
            if (this.isStalemate()) {
                this.gameOver = true;
                this.render();
                document.getElementById('game-status').textContent = 'Stalemate! It\'s a draw!';
                this.updateTurnIndicator();
                return;
            }
        }

        if (this.inCheck) {
            document.getElementById('game-status').textContent = 'Check!';
        } else {
            document.getElementById('game-status').textContent = '';
        }

        this.render();
        this.updateTurnIndicator();
        this.updateCapturedPieces();
    }

    showPromotionModal() {
        const modal = document.getElementById('promotion-modal');
        modal.classList.add('show');

        const pieces = modal.querySelectorAll('.promotion-piece');
        pieces.forEach(el => {
            el.onclick = () => {
                const type = el.dataset.piece;
                this.promotePawn(type);
                modal.classList.remove('show');
            };
        });
    }

    promotePawn(type) {
        const { row, col, color } = this.promotionPending;
        this.board[row][col] = { type, color };
        this.promotionPending = null;
        this.switchTurn();
    }

    getValidMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece) return [];

        let moves = this.getRawMoves(row, col, piece);

        // Filter out moves that leave the king in check
        moves = moves.filter(([toR, toC]) => {
            const newBoard = this.simulateMove(row, col, toR, toC);
            return !this.isInCheckForBoard(this.turn, newBoard);
        });

        return moves;
    }

    getRawMoves(row, col, piece) {
        switch (piece.type) {
            case 'p': return this.getPawnMoves(row, col, piece.color);
            case 'r': return this.getRookMoves(row, col, piece.color);
            case 'n': return this.getKnightMoves(row, col, piece.color);
            case 'b': return this.getBishopMoves(row, col, piece.color);
            case 'q': return this.getQueenMoves(row, col, piece.color);
            case 'k': return this.getKingMoves(row, col, piece.color);
            default: return [];
        }
    }

    getPawnMoves(row, col, color) {
        const moves = [];
        const dir = color === 'w' ? -1 : 1;
        const startRow = color === 'w' ? 6 : 1;

        // One square forward
        if (this.isInBounds(row + dir, col) && !this.board[row + dir][col]) {
            moves.push([row + dir, col]);
            // Two squares forward from start
            if (row === startRow && !this.board[row + 2 * dir][col]) {
                moves.push([row + 2 * dir, col]);
            }
        }

        // Captures
        for (const dc of [-1, 1]) {
            const nc = col + dc;
            if (this.isInBounds(row + dir, nc)) {
                const target = this.board[row + dir][nc];
                if (target && target.color !== color) {
                    moves.push([row + dir, nc]);
                }
                // En passant
                if (!target && this.lastMove &&
                    this.lastMove.piece.type === 'p' &&
                    Math.abs(this.lastMove.to[0] - this.lastMove.from[0]) === 2 &&
                    this.lastMove.to[0] === row && this.lastMove.to[1] === nc) {
                    moves.push([row + dir, nc]);
                }
            }
        }

        return moves;
    }

    getRookMoves(row, col, color) {
        return this.getSlidingMoves(row, col, color, [[0, 1], [0, -1], [1, 0], [-1, 0]]);
    }

    getBishopMoves(row, col, color) {
        return this.getSlidingMoves(row, col, color, [[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    }

    getQueenMoves(row, col, color) {
        return this.getSlidingMoves(row, col, color, [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
    }

    getKnightMoves(row, col, color) {
        const moves = [];
        const offsets = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of offsets) {
            const nr = row + dr, nc = col + dc;
            if (this.isInBounds(nr, nc)) {
                const target = this.board[nr][nc];
                if (!target || target.color !== color) {
                    moves.push([nr, nc]);
                }
            }
        }
        return moves;
    }

    getKingMoves(row, col, color) {
        const moves = [];
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = row + dr, nc = col + dc;
                if (this.isInBounds(nr, nc)) {
                    const target = this.board[nr][nc];
                    // King cannot move into check - but this will be filtered later
                    if (!target || target.color !== color) {
                        moves.push([nr, nc]);
                    }
                }
            }
        }

        // Castling
        if (!this.hasKingMoved(color) && !this.isInCheck(color)) {
            const backRow = color === 'w' ? 7 : 0;
            // Kingside
            if (this.canCastleKingside(color)) {
                moves.push([backRow, 6]);
            }
            // Queenside
            if (this.canCastleQueenside(color)) {
                moves.push([backRow, 2]);
            }
        }

        return moves;
    }

    hasKingMoved(color) {
        // Check through move history if the king has moved
        for (const move of this.moveHistory) {
            if (move.piece.type === 'k' && move.piece.color === color) return true;
        }
        return false;
    }

    hasRookMoved(color, side) {
        const col = side === 'kingside' ? 7 : 0;
        const row = color === 'w' ? 7 : 0;
        for (const move of this.moveHistory) {
            if (move.piece.type === 'r' && move.piece.color === color &&
                move.from[0] === row && move.from[1] === col) return true;
        }
        return false;
    }

    canCastleKingside(color) {
        const row = color === 'w' ? 7 : 0;
        // Check squares between king and rook are empty
        return !this.board[row][5] && !this.board[row][6] &&
            !this.hasRookMoved(color, 'kingside') &&
            !this.isSquareAttacked(row, 5, color) &&
            !this.isSquareAttacked(row, 6, color);
    }

    canCastleQueenside(color) {
        const row = color === 'w' ? 7 : 0;
        return !this.board[row][3] && !this.board[row][2] && !this.board[row][1] &&
            !this.hasRookMoved(color, 'queenside') &&
            !this.isSquareAttacked(row, 3, color) &&
            !this.isSquareAttacked(row, 2, color);
    }

    getSlidingMoves(row, col, color, directions) {
        const moves = [];
        for (const [dr, dc] of directions) {
            let nr = row + dr, nc = col + dc;
            while (this.isInBounds(nr, nc)) {
                const target = this.board[nr][nc];
                if (!target) {
                    moves.push([nr, nc]);
                } else {
                    if (target.color !== color) {
                        moves.push([nr, nc]);
                    }
                    break;
                }
                nr += dr;
                nc += dc;
            }
        }
        return moves;
    }

    isInBounds(row, col) {
        return row >= 0 && row < 8 && col >= 0 && col < 8;
    }

    simulateMove(fromR, fromC, toR, toC) {
        const newBoard = this.board.map(row => row.map(cell => cell ? { ...cell } : null));
        newBoard[toR][toC] = newBoard[fromR][fromC];
        newBoard[fromR][fromC] = null;
        return newBoard;
    }

    isInCheck(color) {
        return this.isInCheckForBoard(color, this.board);
    }

    isInCheckForBoard(color, board) {
        const kingPos = this.findKing(color, board);
        if (!kingPos) return false;
        const [kingR, kingC] = kingPos;
        const enemyColor = color === 'w' ? 'b' : 'w';

        // Check if any enemy piece attacks the king
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = board[r][c];
                if (piece && piece.color === enemyColor) {
                    const attacks = this.getRawMovesForBoard(r, c, piece, board);
                    if (attacks.some(([ar, ac]) => ar === kingR && ac === kingC)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    isSquareAttacked(row, col, color) {
        const enemyColor = color === 'w' ? 'b' : 'w';
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (piece && piece.color === enemyColor) {
                    const attacks = this.getRawMovesForBoard(r, c, piece, this.board);
                    if (attacks.some(([ar, ac]) => ar === row && ac === col)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    getRawMovesForBoard(row, col, piece, board) {
        switch (piece.type) {
            case 'p': return this.getPawnMovesForBoard(row, col, piece.color, board);
            case 'r': return this.getSlidingMovesForBoard(row, col, piece.color, board, [[0, 1], [0, -1], [1, 0], [-1, 0]]);
            case 'n': return this.getKnightMovesForBoard(row, col, piece.color, board);
            case 'b': return this.getSlidingMovesForBoard(row, col, piece.color, board, [[1, 1], [1, -1], [-1, 1], [-1, -1]]);
            case 'q': return this.getSlidingMovesForBoard(row, col, piece.color, board, [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]);
            case 'k': return this.getKingMovesForBoard(row, col, piece.color, board);
            default: return [];
        }
    }

    getPawnMovesForBoard(row, col, color, board) {
        const moves = [];
        const dir = color === 'w' ? -1 : 1;
        for (const dc of [-1, 1]) {
            const nr = row + dir, nc = col + dc;
            if (this.isInBounds(nr, nc)) {
                moves.push([nr, nc]);
            }
        }
        return moves;
    }

    getKnightMovesForBoard(row, col, color, board) {
        const moves = [];
        const offsets = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of offsets) {
            const nr = row + dr, nc = col + dc;
            if (this.isInBounds(nr, nc)) {
                moves.push([nr, nc]);
            }
        }
        return moves;
    }

    getKingMovesForBoard(row, col, color, board) {
        const moves = [];
        for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
                if (dr === 0 && dc === 0) continue;
                const nr = row + dr, nc = col + dc;
                if (this.isInBounds(nr, nc)) {
                    moves.push([nr, nc]);
                }
            }
        }
        return moves;
    }

    getSlidingMovesForBoard(row, col, color, board, directions) {
        const moves = [];
        for (const [dr, dc] of directions) {
            let nr = row + dr, nc = col + dc;
            while (this.isInBounds(nr, nc)) {
                const target = board[nr][nc];
                if (!target) {
                    moves.push([nr, nc]);
                } else {
                    if (target.color !== color) {
                        moves.push([nr, nc]);
                    }
                    break;
                }
                nr += dr;
                nc += dc;
            }
        }
        return moves;
    }

    findKing(color, board) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                if (board[r][c] && board[r][c].type === 'k' && board[r][c].color === color) {
                    return [r, c];
                }
            }
        }
        return null;
    }

    isCheckmate() {
        // If current player is in check and has no legal moves
        return this.hasNoLegalMoves(this.turn);
    }

    isStalemate() {
        // If current player is NOT in check and has no legal moves
        return !this.isInCheck(this.turn) && this.hasNoLegalMoves(this.turn);
    }

    hasNoLegalMoves(color) {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (piece && piece.color === color) {
                    const moves = this.getValidMoves(r, c);
                    if (moves.length > 0) return false;
                }
            }
        }
        return true;
    }

    updateTurnIndicator() {
        const indicator = document.getElementById('turn-indicator');
        if (this.gameOver) {
            indicator.textContent = 'Game Over';
        } else {
            indicator.textContent = `${this.turn === 'w' ? 'White' : 'Black'}'s turn`;
        }
    }

    updateCapturedPieces() {
        const wList = document.getElementById('captured-by-white');
        const bList = document.getElementById('captured-by-black');

        wList.innerHTML = this.capturedPieces.w.map(p =>
            `<span>${this.getUnicodePiece(p)}</span>`
        ).join('');

        bList.innerHTML = this.capturedPieces.b.map(p =>
            `<span>${this.getUnicodePiece(p)}</span>`
        ).join('');
    }

    attachEventListeners() {
        document.getElementById('reset-btn').addEventListener('click', () => this.resetGame());
    }

    resetGame() {
        this.board = this.getInitialBoard();
        this.turn = 'w';
        this.selected = null;
        this.validMoves = [];
        this.moveHistory = [];
        this.capturedPieces = { w: [], b: [] };
        this.gameOver = false;
        this.inCheck = false;
        this.lastMove = null;
        this.promotionPending = null;

        document.getElementById('game-status').textContent = '';
        document.getElementById('promotion-modal').classList.remove('show');
        this.render();
        this.updateTurnIndicator();
        this.updateCapturedPieces();
    }
}

// Initialize the game when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new ChessGame();
});

