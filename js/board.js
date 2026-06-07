// Pure Tetris Board logic (no DOM/Canvas dependencies, 100% testable)

export class Board {
  constructor(cols = 10, rows = 20) {
    this.cols = cols;
    this.rows = rows;
    this.grid = Array.from({ length: rows }, () => Array(cols).fill(0));
  }

  reset() {
    this.grid = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
  }

  // Check collision for a piece matrix at position (px, py)
  checkCollision(matrix, px, py) {
    const size = matrix.length;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] !== 0) {
          const cx = px + c;
          const cy = py + r;

          // Check walls
          if (cx < 0 || cx >= this.cols) {
            return true;
          }
          // Check floor
          if (cy >= this.rows) {
            return true;
          }
          // Check other blocks on board (only if within grid bounds)
          if (cy >= 0 && this.grid[cy][cx] !== 0) {
            return true;
          }
        }
      }
    }
    return false;
  }

  // Place/lock a piece into the board grid
  placePiece(matrix, px, py, pieceType) {
    const size = matrix.length;
    let placedSome = false;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] !== 0) {
          const cx = px + c;
          const cy = py + r;
          if (cy >= 0 && cy < this.rows && cx >= 0 && cx < this.cols) {
            this.grid[cy][cx] = pieceType;
            placedSome = true;
          }
        }
      }
    }
    return placedSome;
  }

  // Clear completed lines, return number of cleared lines and their indices
  clearLines() {
    const clearedIndices = [];
    for (let r = this.rows - 1; r >= 0; r--) {
      if (this.grid[r].every(cell => cell !== 0)) {
        clearedIndices.push(r);
      }
    }

    if (clearedIndices.length > 0) {
      // Filter out completed lines
      const remainingRows = this.grid.filter((_, idx) => !clearedIndices.includes(idx));
      // Create new empty lines at the top
      const newRowsCount = this.rows - remainingRows.length;
      const newRows = Array.from({ length: newRowsCount }, () => Array(this.cols).fill(0));
      this.grid = [...newRows, ...remainingRows];
    }

    return {
      linesCleared: clearedIndices.length,
      clearedIndices
    };
  }

  // Check if a cell/coordinate is occupied (walls/floor are occupied)
  isOccupied(cx, cy) {
    if (cx < 0 || cx >= this.cols || cy >= this.rows) {
      return true;
    }
    if (cy < 0) {
      return false; // Above ceiling is not occupied
    }
    return this.grid[cy][cx] !== 0;
  }

  // T-Spin detection (3-corner rule + pointing side for mini)
  // Returns: null, 'T-Spin', 'Mini T-Spin'
  checkTSpin(pieceType, px, py, rotationState, lastMoveType, lastKickIndex) {
    if (pieceType !== 'T' || lastMoveType !== 'rotate') {
      return null;
    }

    // Coordinates of the 4 corners of the 3x3 bounding box
    const corners = {
      TL: [px, py],
      TR: [px + 2, py],
      BL: [px, py + 2],
      BR: [px + 2, py + 2]
    };

    const TL_occ = this.isOccupied(corners.TL[0], corners.TL[1]);
    const TR_occ = this.isOccupied(corners.TR[0], corners.TR[1]);
    const BL_occ = this.isOccupied(corners.BL[0], corners.BL[1]);
    const BR_occ = this.isOccupied(corners.BR[0], corners.BR[1]);

    const occupiedCount = (TL_occ ? 1 : 0) + (TR_occ ? 1 : 0) + (BL_occ ? 1 : 0) + (BR_occ ? 1 : 0);

    if (occupiedCount < 3) {
      return null;
    }

    // Determine front/back corners based on rotationState (0=UP, 1=RIGHT, 2=DOWN, 3=LEFT)
    let frontCount = 0;
    if (rotationState === 0) {
      // Pointing UP: front corners are TL, TR
      frontCount = (TL_occ ? 1 : 0) + (TR_occ ? 1 : 0);
    } else if (rotationState === 1) {
      // Pointing RIGHT: front corners are TR, BR
      frontCount = (TR_occ ? 1 : 0) + (BR_occ ? 1 : 0);
    } else if (rotationState === 2) {
      // Pointing DOWN: front corners are BL, BR
      frontCount = (BL_occ ? 1 : 0) + (BR_occ ? 1 : 0);
    } else if (rotationState === 3) {
      // Pointing LEFT: front corners are TL, BL
      frontCount = (TL_occ ? 1 : 0) + (BL_occ ? 1 : 0);
    }

    if (frontCount === 2) {
      return 'T-Spin';
    } else {
      // Only 1 front corner is occupied -> Mini T-Spin unless upgraded by 5th kick (index 4)
      if (lastKickIndex === 4) {
        return 'T-Spin';
      }
      return 'Mini T-Spin';
    }
  }
}
