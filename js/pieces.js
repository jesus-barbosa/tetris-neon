// Tetromino definitions, colors, SRS kick tables and 7-bag randomizer.

export const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  O: [
    [1, 1],
    [1, 1]
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0]
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0]
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0]
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0]
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0]
  ]
};

export const COLORS = {
  I: '#00f0f0', // Cyan
  O: '#f0f000', // Yellow
  T: '#a000f0', // Purple
  S: '#00f000', // Green
  Z: '#f00000', // Red
  J: '#0000f0', // Blue
  L: '#f0a000'  // Orange
};

// SRS kick offsets for rotation states 0, 1, 2, 3 (y-down coordinate system)
export const KICK_OFFSETS = {
  JLSTZ: {
    0: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
    1: [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    2: [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]],
    3: [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]]
  },
  I: {
    0: [[0, 0], [-1, 0], [2, 0], [-1, 0], [2, 0]],
    1: [[-1, 0], [0, 0], [0, 0], [0, -1], [0, 2]],
    2: [[-1, 1], [1, 1], [-2, 1], [1, 0], [-2, 0]],
    3: [[0, 1], [0, 1], [0, 1], [0, 2], [0, -1]]
  }
};

// Helper matrix rotation functions
export function rotateMatrixCW(matrix) {
  const N = matrix.length;
  const result = Array.from({ length: N }, () => Array(N).fill(0));
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      result[c][N - 1 - r] = matrix[r][c];
    }
  }
  return result;
}

export function rotateMatrixCCW(matrix) {
  const N = matrix.length;
  const result = Array.from({ length: N }, () => Array(N).fill(0));
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      result[N - 1 - c][r] = matrix[r][c];
    }
  }
  return result;
}

// 7-bag randomizer to ensure fair piece distribution
export class SevenBag {
  constructor() {
    this.bag = [];
  }

  next() {
    if (this.bag.length === 0) {
      this.bag = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
      // Fisher-Yates shuffle
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop();
  }
}
