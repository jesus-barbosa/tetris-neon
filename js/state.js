// Tetris Game State Manager (runs in both Browser and Node)
import { Board } from './board.js';
import { SevenBag, SHAPES, rotateMatrixCW, rotateMatrixCCW, KICK_OFFSETS } from './pieces.js';

export const GRAVITY_SPEEDS = {
  0: 800,
  1: 720,
  2: 630,
  3: 550,
  4: 470,
  5: 380,
  6: 300,
  7: 220,
  8: 130,
  9: 100,
  10: 80, 11: 80, 12: 80,
  13: 50, 14: 50, 15: 50,
  16: 40, 17: 40, 18: 40,
  19: 30 // Plateau level 19+
};

export function getGravityDelay(level) {
  if (level >= 19) return GRAVITY_SPEEDS[19];
  return GRAVITY_SPEEDS[level] || GRAVITY_SPEEDS[0];
}

// Guideline 2009 Score Table values (score per action * level)
export const SCORE_VALUES = {
  SINGLE: 100,
  DOUBLE: 300,
  TRIPLE: 500,
  TETRIS: 800,
  TSPIN_MINI: 100, // No lines
  TSPIN_MINI_SINGLE: 200,
  TSPIN_MINI_DOUBLE: 400,
  TSPIN_NORMAL: 400, // No lines
  TSPIN_SINGLE: 800,
  TSPIN_DOUBLE: 1200,
  TSPIN_TRIPLE: 1600
};

export class GameState {
  constructor() {
    this.board = new Board();
    this.bag = new SevenBag();
    this.reset();
  }

  reset() {
    this.board.reset();
    this.bag = new SevenBag();
    this.score = 0;
    this.lines = 0;
    this.level = 0;
    this.combo = -1; // -1 means no combo, first clear makes it 0, second 1 etc.
    this.b2bActive = false;
    this.gameOver = false;
    this.paused = false;
    this.gameTime = 0; // ms

    // Timers
    this.gravityTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;

    // Piece Queue
    this.nextQueue = [];
    for (let i = 0; i < 5; i++) {
      this.nextQueue.push(this.bag.next());
    }

    // Hold Piece
    this.holdPiece = null;
    this.holdUsed = false;

    // Active Piece
    this.currentPiece = null;

    // History of last successful move for T-spin / statistics
    this.lastMoveType = null; // 'fall', 'shift', 'rotate', 'hard_drop'
    this.lastKickIndex = -1;

    this.loadHighScore();
    this.spawnPiece();
  }

  loadHighScore() {
    this.highScore = 0;
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        this.highScore = parseInt(window.localStorage.getItem('tetris_highscore')) || 0;
      } catch (e) {
        this.highScore = 0;
      }
    }
  }

  saveHighScore() {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      if (typeof window !== 'undefined' && window.localStorage) {
        try {
          window.localStorage.setItem('tetris_highscore', this.highScore.toString());
        } catch (e) {
          // Ignore storage quota errors
        }
      }
    }
  }

  spawnPiece(overrideType = null) {
    const type = overrideType || this.nextQueue.shift();
    if (!overrideType) {
      this.nextQueue.push(this.bag.next());
    }

    const matrix = JSON.parse(JSON.stringify(SHAPES[type]));

    // Guideline spawning coordinates
    // Center of 10 columns: J, L, S, T, Z, O size 3x3 or 2x2.
    // Box starts at x=3, so center is nicely set.
    // I piece is 4x4, starts at x=3, so active blocks are in middle (columns 3, 4, 5, 6).
    const x = 3;
    const y = (type === 'I') ? -2 : -1;

    this.currentPiece = {
      type,
      matrix,
      x,
      y,
      r: 0 // Rotation state (0, 1, 2, 3)
    };

    this.holdUsed = false;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.lastMoveType = 'spawn';
    this.lastKickIndex = -1;

    // Check immediate collision on spawn -> Game Over
    if (this.board.checkCollision(this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y)) {
      this.gameOver = true;
      this.saveHighScore();
    }
  }

  hold() {
    if (this.holdUsed || this.gameOver || this.paused) {
      return false;
    }

    const typeToHold = this.currentPiece.type;

    if (this.holdPiece === null) {
      this.holdPiece = typeToHold;
      this.spawnPiece();
    } else {
      const temp = this.holdPiece;
      this.holdPiece = typeToHold;
      this.spawnPiece(temp);
    }

    this.holdUsed = true;
    return true;
  }

  // Get current ghost piece y position
  getGhostY() {
    if (!this.currentPiece) return 0;
    let ghostY = this.currentPiece.y;
    while (!this.board.checkCollision(this.currentPiece.matrix, this.currentPiece.x, ghostY + 1)) {
      ghostY++;
    }
    return ghostY;
  }

  // Shift piece left or right
  move(dx) {
    if (this.gameOver || this.paused || !this.currentPiece) return false;

    if (!this.board.checkCollision(this.currentPiece.matrix, this.currentPiece.x + dx, this.currentPiece.y)) {
      this.currentPiece.x += dx;
      this.lastMoveType = 'shift';
      this.lastKickIndex = -1;
      this.resetLockDelay();
      return true;
    }
    return false;
  }

  // Soft drop - move piece down 1 cell, add 1 point
  softDrop() {
    if (this.gameOver || this.paused || !this.currentPiece) return false;

    if (!this.board.checkCollision(this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)) {
      this.currentPiece.y++;
      this.score += 1;
      this.lastMoveType = 'fall';
      this.lastKickIndex = -1;
      this.gravityTimer = 0; // Reset gravity delay since player manually dropped
      return true;
    }
    return false;
  }

  // Hard drop - instantly lock piece at bottom, add 2 points per cell dropped
  hardDrop() {
    if (this.gameOver || this.paused || !this.currentPiece) return 0;

    let cellsDropped = 0;
    while (!this.board.checkCollision(this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)) {
      this.currentPiece.y++;
      cellsDropped++;
    }

    this.score += cellsDropped * 2;
    this.lastMoveType = 'hard_drop';
    this.lockPiece();
    return cellsDropped;
  }

  // Rotate piece (CW or CCW) using Super Rotation System (SRS)
  rotate(direction) { // direction: 'CW' or 'CCW'
    if (this.gameOver || this.paused || !this.currentPiece || this.currentPiece.type === 'O') {
      return false;
    }

    const oldMatrix = this.currentPiece.matrix;
    const oldR = this.currentPiece.r;
    const oldX = this.currentPiece.x;
    const oldY = this.currentPiece.y;

    const newMatrix = direction === 'CW' ? rotateMatrixCW(oldMatrix) : rotateMatrixCCW(oldMatrix);
    const newR = direction === 'CW' ? (oldR + 1) % 4 : (oldR + 3) % 4;

    // Determine kick offsets to use
    const tableType = this.currentPiece.type === 'I' ? 'I' : 'JLSTZ';
    const table = KICK_OFFSETS[tableType];

    // Try 5 tests of SRS
    for (let test = 0; test < 5; test++) {
      const dx = table[oldR][test][0] - table[newR][test][0];
      const dy = table[oldR][test][1] - table[newR][test][1];

      if (!this.board.checkCollision(newMatrix, oldX + dx, oldY + dy)) {
        this.currentPiece.matrix = newMatrix;
        this.currentPiece.r = newR;
        this.currentPiece.x = oldX + dx;
        this.currentPiece.y = oldY + dy;
        this.lastMoveType = 'rotate';
        this.lastKickIndex = test;
        this.resetLockDelay();
        return true;
      }
    }

    return false;
  }

  // Reset lock delay when piece moves or rotates
  resetLockDelay() {
    // Lock delay resets up to 15 times per piece (standard guideline)
    if (this.board.checkCollision(this.currentPiece.matrix, this.currentPiece.x, this.currentPiece.y + 1)) {
      if (this.lockResets < 15) {
        this.lockTimer = 0;
        this.lockResets++;
      }
    }
  }

  // Lock current piece and handle scoring, combo, levels and spawn new piece
  lockPiece() {
    const piece = this.currentPiece;
    const placed = this.board.placePiece(piece.matrix, piece.x, piece.y, piece.type);

    if (!placed) {
      this.gameOver = true;
      this.saveHighScore();
      return;
    }

    // Check for T-Spin BEFORE clearing lines
    const tSpinType = this.board.checkTSpin(
      piece.type,
      piece.x,
      piece.y,
      piece.r,
      this.lastMoveType,
      this.lastKickIndex
    );

    // Clear lines
    const { linesCleared, clearedIndices } = this.board.clearLines();

    // Score calculation
    this.calculateScoring(linesCleared, tSpinType, clearedIndices);

    // Level up system: 10 lines per level
    if (linesCleared > 0) {
      this.lines += linesCleared;
      const nextLevel = Math.floor(this.lines / 10);
      if (nextLevel > this.level) {
        this.level = nextLevel;
        // Trigger event in main if needed (audio/jingle etc.)
        this.levelUpTriggered = true;
      }
    }

    // Spawn new piece
    this.spawnPiece();
  }

  calculateScoring(linesCleared, tSpinType, clearedIndices = []) {
    let baseScore = 0;
    let isDifficult = false;
    let actionLabel = '';

    if (tSpinType === 'T-Spin') {
      if (linesCleared === 0) {
        baseScore = SCORE_VALUES.TSPIN_NORMAL;
        actionLabel = 'T-SPIN';
      } else if (linesCleared === 1) {
        baseScore = SCORE_VALUES.TSPIN_SINGLE;
        actionLabel = 'T-SPIN SINGLE';
        isDifficult = true;
      } else if (linesCleared === 2) {
        baseScore = SCORE_VALUES.TSPIN_DOUBLE;
        actionLabel = 'T-SPIN DOUBLE';
        isDifficult = true;
      } else if (linesCleared === 3) {
        baseScore = SCORE_VALUES.TSPIN_TRIPLE;
        actionLabel = 'T-SPIN TRIPLE';
        isDifficult = true;
      }
    } else if (tSpinType === 'Mini T-Spin') {
      if (linesCleared === 0) {
        baseScore = SCORE_VALUES.TSPIN_MINI;
        actionLabel = 'MINI T-SPIN';
      } else if (linesCleared === 1) {
        baseScore = SCORE_VALUES.TSPIN_MINI_SINGLE;
        actionLabel = 'MINI T-SPIN SINGLE';
        isDifficult = true;
      } else if (linesCleared === 2) {
        baseScore = SCORE_VALUES.TSPIN_MINI_DOUBLE;
        actionLabel = 'MINI T-SPIN DOUBLE';
        isDifficult = true;
      }
    } else {
      // Normal clears
      if (linesCleared === 1) {
        baseScore = SCORE_VALUES.SINGLE;
        actionLabel = 'SINGLE';
      } else if (linesCleared === 2) {
        baseScore = SCORE_VALUES.DOUBLE;
        actionLabel = 'DOUBLE';
      } else if (linesCleared === 3) {
        baseScore = SCORE_VALUES.TRIPLE;
        actionLabel = 'TRIPLE';
      } else if (linesCleared === 4) {
        baseScore = SCORE_VALUES.TETRIS;
        actionLabel = 'TETRIS';
        isDifficult = true;
      }
    }

    if (linesCleared > 0) {
      this.combo++;
      // Combo points: 50 × combo × (level+1) so level 0 has non-zero combos
      const comboScore = this.combo > 0 ? 50 * this.combo * (this.level + 1) : 0;

      // Back-to-back calculation
      let multiplier = 1.0;
      if (isDifficult) {
        if (this.b2bActive) {
          multiplier = 1.5;
        }
        this.b2bActive = true;
      } else {
        this.b2bActive = false;
      }

      // Add scores
      const actionScore = Math.floor(baseScore * multiplier * (this.level + 1));
      this.score += actionScore + comboScore;

      // Store recent action for visual display (effects)
      this.lastAction = {
        type: actionLabel,
        lines: linesCleared,
        combo: this.combo,
        b2b: this.b2bActive && isDifficult && multiplier === 1.5,
        clearedIndices: clearedIndices.slice()
      };
    } else {
      this.combo = -1; // Reset combo if no line cleared
      if (baseScore > 0) {
        // T-spin with no lines still scores!
        this.score += Math.floor(baseScore * (this.level + 1));
        this.lastAction = {
          type: actionLabel,
          lines: 0,
          combo: -1,
          b2b: false,
          clearedIndices: []
        };
      } else {
        this.lastAction = null;
      }
    }

    this.saveHighScore();
  }

  // Primary Update loop - frame-independent gravity accumulator
  update(deltaTime) {
    if (this.gameOver || this.paused) return;

    this.gameTime += deltaTime;

    // Check if current piece is touching ground
    const touchingGround = this.board.checkCollision(
      this.currentPiece.matrix,
      this.currentPiece.x,
      this.currentPiece.y + 1
    );

    if (touchingGround) {
      this.lockTimer += deltaTime;
      if (this.lockTimer >= 500) { // 500ms lock delay
        this.lockPiece();
        return;
      }
    } else {
      this.lockTimer = 0;
      this.gravityTimer += deltaTime;
      const delay = getGravityDelay(this.level);

      if (this.gravityTimer >= delay) {
        this.currentPiece.y++;
        this.lastMoveType = 'fall';
        this.lastKickIndex = -1;
        this.gravityTimer = 0;
      }
    }
  }
}
