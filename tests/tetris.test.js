import { test, describe } from 'node:test';
import assert from 'node:assert';
import { Board } from '../js/board.js';
import { SevenBag, SHAPES, rotateMatrixCW, rotateMatrixCCW, KICK_OFFSETS } from '../js/pieces.js';
import { GameState, getGravityDelay } from '../js/state.js';

describe('Tetris Core Tests', () => {
  test('Board structure and reset', () => {
    const board = new Board();
    assert.strictEqual(board.cols, 10);
    assert.strictEqual(board.rows, 20);
    assert.strictEqual(board.grid.length, 20);
    assert.strictEqual(board.grid[0].length, 10);
    assert.ok(board.grid.every(row => row.every(cell => cell === 0)));
  });

  test('SevenBag randomizer - no repeats, continuity', () => {
    const bag = new SevenBag();
    const firstBag = [];
    for (let i = 0; i < 7; i++) {
      firstBag.push(bag.next());
    }
    // Verify first bag has unique elements
    const uniqueFirst = new Set(firstBag);
    assert.strictEqual(uniqueFirst.size, 7);

    const secondBag = [];
    for (let i = 0; i < 7; i++) {
      secondBag.push(bag.next());
    }
    const uniqueSecond = new Set(secondBag);
    assert.strictEqual(uniqueSecond.size, 7);
  });

  test('Matrix rotations CW and CCW', () => {
    const original = [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0]
    ];
    const cw = rotateMatrixCW(original);
    assert.deepStrictEqual(cw, [
      [0, 1, 1],
      [0, 1, 0],
      [0, 1, 0]
    ]);

    const ccw = rotateMatrixCCW(original);
    assert.deepStrictEqual(ccw, [
      [0, 1, 0],
      [0, 1, 0],
      [1, 1, 0]
    ]);
  });

  test('Collisions (walls, floor, ceiling, blocks)', () => {
    const board = new Board();
    const oPiece = SHAPES.O;

    // Normal spawn, no collision
    assert.strictEqual(board.checkCollision(oPiece, 3, 0), false);

    // Wall collisions
    assert.strictEqual(board.checkCollision(oPiece, -1, 0), true);
    assert.strictEqual(board.checkCollision(oPiece, 9, 0), true);

    // Floor collision
    assert.strictEqual(board.checkCollision(oPiece, 3, 19), true);

    // Block collision
    board.grid[10][4] = 'I';
    assert.strictEqual(board.checkCollision(oPiece, 3, 9), true);
  });

  test('Move and Soft Drop logic', () => {
    const state = new GameState();
    state.reset();
    state.currentPiece = {
      type: 'T',
      matrix: JSON.parse(JSON.stringify(SHAPES.T)),
      x: 3,
      y: 0,
      r: 0
    };

    // Move left
    const prevX = state.currentPiece.x;
    const movedLeft = state.move(-1);
    assert.ok(movedLeft);
    assert.strictEqual(state.currentPiece.x, prevX - 1);

    // Move right
    const movedRight = state.move(1);
    assert.ok(movedRight);
    assert.strictEqual(state.currentPiece.x, prevX);

    // Soft drop
    const prevY = state.currentPiece.y;
    const dropped = state.softDrop();
    assert.ok(dropped);
    assert.strictEqual(state.currentPiece.y, prevY + 1);
    assert.strictEqual(state.score, 1);
  });

  test('Hard Drop and lock logic', () => {
    const state = new GameState();
    state.reset();
    state.currentPiece = {
      type: 'I',
      matrix: JSON.parse(JSON.stringify(SHAPES.I)),
      x: 3,
      y: 0,
      r: 0
    };

    // Before hard drop, bottom-most rows are empty
    assert.strictEqual(state.board.grid[19][3], 0);

    const cells = state.hardDrop();
    assert.ok(cells > 0);
    // Locked piece 'I' should be at the bottom row now (since state.hardDrop immediately spawns next, let's verify grid)
    assert.strictEqual(state.board.grid[19][4], 'I');
  });

  test('Line clearing logic', () => {
    const board = new Board();
    // Fill bottom row except one column
    for (let c = 0; c < 9; c++) {
      board.grid[19][c] = 'I';
    }
    let cleared = board.clearLines();
    assert.strictEqual(cleared.linesCleared, 0);

    // Fill completely
    board.grid[19][9] = 'I';
    cleared = board.clearLines();
    assert.strictEqual(cleared.linesCleared, 1);
    assert.deepStrictEqual(cleared.clearedIndices, [19]);
    assert.strictEqual(board.grid[19][0], 0); // Row is now cleared
  });

  test('SRS rotations and wall kicks', () => {
    const state = new GameState();
    state.reset();
    state.currentPiece = {
      type: 'T',
      matrix: JSON.parse(JSON.stringify(SHAPES.T)),
      x: 0, // at left boundary
      y: 10,
      r: 0
    };

    // If we rotate CCW (State 0 -> State 3), the standard rotation matrix
    // might overlap with wall (x < 0) unless wall-kicked!
    const rotated = state.rotate('CCW');
    assert.ok(rotated); // SRS should kick right to fit
    assert.ok(state.currentPiece.x >= 0);
  });

  test('T-Spin detection and scoring', () => {
    const board = new Board();
    // Set up a classic T-spin double slot
    // Slot is at column 1, 2, 3 at rows 17, 18, 19
    /*
      # . #
      # . .
      # # #
    */
    board.grid[17][0] = 'I'; board.grid[17][2] = 'I';
    board.grid[18][0] = 'I'; board.grid[18][2] = 'I'; board.grid[18][3] = 'I';
    board.grid[19][0] = 'I'; board.grid[19][1] = 'I'; board.grid[19][2] = 'I'; board.grid[19][3] = 'I';

    // A T piece rotated into it
    // Check T-spin detection (3-corners rule)
    const tSpin = board.checkTSpin('T', 0, 17, 2, 'rotate', 1);
    assert.strictEqual(tSpin, 'T-Spin');
  });

  test('Scoring and Back-to-Back and Combo', () => {
    const state = new GameState();
    state.reset();

    // Trigger Single
    state.calculateScoring(1, null);
    assert.strictEqual(state.score, 100);
    assert.strictEqual(state.combo, 0);

    // Trigger Double (non-difficult, breaks B2B if it was active)
    state.calculateScoring(2, null);
    assert.strictEqual(state.score, 100 + 300 + 50 * 1); // 100 + 300 (double) + 50 (combo 1)
    assert.strictEqual(state.combo, 1);
    assert.strictEqual(state.b2bActive, false);

    // Trigger Tetris (difficult, starts B2B)
    state.calculateScoring(4, null);
    assert.strictEqual(state.combo, 2);
    assert.strictEqual(state.b2bActive, true);

    // Trigger Tetris again (difficult, applies B2B 1.5x multiplier)
    const oldScore = state.score;
    state.calculateScoring(4, null);
    const expectedB2BScore = Math.floor(800 * 1.5) + 50 * 3; // 1200 + 150
    assert.strictEqual(state.score, oldScore + expectedB2BScore);
    assert.strictEqual(state.b2bActive, true);
  });

  test('Gravity delay scaling and plateau', () => {
    assert.strictEqual(getGravityDelay(0), 800);
    assert.strictEqual(getGravityDelay(10), 80);
    assert.strictEqual(getGravityDelay(19), 30);
    assert.strictEqual(getGravityDelay(30), 30); // plateau
  });
});
