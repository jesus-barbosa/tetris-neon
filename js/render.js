// Beautiful high-performance HTML5 Canvas Renderer
import { COLORS, SHAPES } from './pieces.js';
import { effects } from './effects.js';

export class CanvasRenderer {
  constructor(canvas, holdCanvas, nextCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.holdCanvas = holdCanvas;
    this.holdCtx = holdCanvas.getContext('2d');
    this.nextCanvas = nextCanvas;
    this.nextCtx = nextCanvas.getContext('2d');

    this.blockSize = 30; // 30x30 pixels per block
  }

  // Draw a block with bevel and neon styling
  drawBlock(ctx, x, y, size, color, isGhost = false) {
    ctx.save();

    if (isGhost) {
      // Semi-transparent ghost piece outline with inner pulse
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.45;
      ctx.strokeRect(x + 2, y + 2, size - 4, size - 4);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.12;
      ctx.fillRect(x + 3, y + 3, size - 6, size - 6);
    } else {
      // Solid neon-style block with bevel
      ctx.fillStyle = color;

      // Outer glow shadow
      ctx.shadowBlur = 8;
      ctx.shadowColor = color;

      // Base rectangle
      ctx.fillRect(x + 1, y + 1, size - 2, size - 2);

      // Light/bevel highlight (top-left)
      ctx.shadowBlur = 0; // Turn off glow for bevel
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(x + 1, y + 1, size - 2, 3); // top
      ctx.fillRect(x + 1, y + 1, 3, size - 2); // left

      // Dark/shadow bevel (bottom-right)
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(x + 1, y + size - 4, size - 2, 3); // bottom
      ctx.fillRect(x + size - 4, y + 1, 3, size - 2); // right
    }

    ctx.restore();
  }

  // Draw the entire playing grid
  drawGrid(board) {
    const rows = board.rows;
    const cols = board.cols;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = board.grid[r][c];
        if (cell !== 0) {
          this.drawBlock(this.ctx, c * this.blockSize, r * this.blockSize, this.blockSize, COLORS[cell]);
        } else {
          // Draw subtle background grid cells
          this.ctx.strokeStyle = 'rgba(0, 240, 240, 0.04)';
          this.ctx.lineWidth = 1;
          this.ctx.strokeRect(c * this.blockSize, r * this.blockSize, this.blockSize, this.blockSize);
        }
      }
    }
  }

  // Draw the main board
  render(state) {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Apply screen shake offset
    const [shakeX, shakeY] = effects.getShakeOffset();
    this.ctx.save();
    this.ctx.translate(shakeX, shakeY);

    // 1. Draw static grid
    this.drawGrid(state.board);

    // 2. Draw active piece & its ghost projection
    if (state.currentPiece && !state.gameOver) {
      const { type, matrix, x, y } = state.currentPiece;
      const ghostY = state.getGhostY();
      const color = COLORS[type];

      // Draw Ghost Piece first (behind active piece)
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (matrix[r][c] !== 0) {
            this.drawBlock(
              this.ctx,
              (x + c) * this.blockSize,
              (ghostY + r) * this.blockSize,
              this.blockSize,
              color,
              true // isGhost
            );
          }
        }
      }

      // Draw Active Piece
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (matrix[r][c] !== 0) {
            const blockY = y + r;
            // Draw only if it is visible on-screen (y >= 0)
            if (blockY >= 0) {
              this.drawBlock(
                this.ctx,
                (x + c) * this.blockSize,
                blockY * this.blockSize,
                this.blockSize,
                color
              );
            }
          }
        }
      }
    }

    // 3. Draw particles and explosions
    effects.draw(this.ctx, this.blockSize, state.board.cols);

    this.ctx.restore();

    // 4. Draw Hold panel & Next Queue panel
    this.drawHoldPanel(state.holdPiece);
    this.drawNextPanel(state.nextQueue);
  }

  // Draw centered piece on a mini canvas
  drawPieceCentered(ctx, pieceType, width, height, scale = 25) {
    ctx.clearRect(0, 0, width, height);
    if (!pieceType) return;

    const matrix = SHAPES[pieceType];
    const size = matrix.length;

    // Calculate bounding box of active cells to center it precisely
    let minX = size, maxX = -1, minY = size, maxY = -1;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] !== 0) {
          if (c < minX) minX = c;
          if (c > maxX) maxX = c;
          if (r < minY) minY = r;
          if (r > maxY) maxY = r;
        }
      }
    }

    const activeW = maxX - minX + 1;
    const activeH = maxY - minY + 1;

    // Shift to center
    const offsetX = (width - activeW * scale) / 2 - minX * scale;
    const offsetY = (height - activeH * scale) / 2 - minY * scale;

    const color = COLORS[pieceType];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] !== 0) {
          const drawX = offsetX + c * scale;
          const drawY = offsetY + r * scale;
          this.drawBlock(ctx, drawX, drawY, scale, color);
        }
      }
    }
  }

  drawHoldPanel(holdPiece) {
    this.drawPieceCentered(this.holdCtx, holdPiece, this.holdCanvas.width, this.holdCanvas.height, 25);
  }

  drawNextPanel(nextQueue) {
    this.nextCtx.clearRect(0, 0, this.nextCanvas.width, this.nextCanvas.height);

    const scale = 22;
    const boxHeight = this.nextCanvas.height / 5;

    // Draw up to 5 next pieces
    for (let i = 0; i < Math.min(5, nextQueue.length); i++) {
      const type = nextQueue[i];
      const matrix = SHAPES[type];
      const size = matrix.length;

      // Find bounds for vertical block centering
      let minX = size, maxX = -1, minY = size, maxY = -1;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (matrix[r][c] !== 0) {
            if (c < minX) minX = c;
            if (c > maxX) maxX = c;
            if (r < minY) minY = r;
            if (r > maxY) maxY = r;
          }
        }
      }

      const activeW = maxX - minX + 1;
      const activeH = maxY - minY + 1;

      const boxY = i * boxHeight;
      const offsetX = (this.nextCanvas.width - activeW * scale) / 2 - minX * scale;
      const offsetY = boxY + (boxHeight - activeH * scale) / 2 - minY * scale;

      const color = COLORS[type];

      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (matrix[r][c] !== 0) {
            const drawX = offsetX + c * scale;
            const drawY = offsetY + r * scale;
            this.drawBlock(this.nextCtx, drawX, drawY, scale, color);
          }
        }
      }
    }
  }
}
