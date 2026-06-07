// Beautiful high-performance HTML5 Canvas Renderer with HiDPI support
import { COLORS, SHAPES } from './pieces.js';
import { effects } from './effects.js';

export class CanvasRenderer {
  constructor(boardCanvas, holdCanvas, nextCanvas) {
    this.boardCanvas = boardCanvas;
    this.ctx = boardCanvas.getContext('2d');
    this.holdCanvas = holdCanvas;
    this.holdCtx = holdCanvas.getContext('2d');
    this.nextCanvas = nextCanvas;
    this.nextCtx = nextCanvas.getContext('2d');

    this.dpr = Math.max(1, window.devicePixelRatio || 1);

    // Logical (CSS pixel) dimensions and block size. Will be set by setupDPR/resize.
    this.blockSize = 30;
    this.boardWidth = 300;   // CSS px
    this.boardHeight = 600;  // CSS px
    this.holdSize = 120;     // CSS px (square)
    this.nextWidth = 120;    // CSS px
    this.nextHeight = 400;   // CSS px

    this.setupDPR();
    this.setupResizeListener();
  }

  // Configure device pixel ratio scaling for crisp rendering on HiDPI displays
  setupDPR() {
    // Board
    this.boardCanvas.width = this.boardWidth * this.dpr;
    this.boardCanvas.height = this.boardHeight * this.dpr;
    this.boardCanvas.style.width = this.boardWidth + 'px';
    this.boardCanvas.style.height = this.boardHeight + 'px';
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Hold
    this.holdCanvas.width = this.holdSize * this.dpr;
    this.holdCanvas.height = this.holdSize * this.dpr;
    this.holdCanvas.style.width = this.holdSize + 'px';
    this.holdCanvas.style.height = this.holdSize + 'px';
    this.holdCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Next
    this.nextCanvas.width = this.nextWidth * this.dpr;
    this.nextCanvas.height = this.nextHeight * this.dpr;
    this.nextCanvas.style.width = this.nextWidth + 'px';
    this.nextCanvas.style.height = this.nextHeight + 'px';
    this.nextCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  // Reconfigure the renderer for a new board size. Called by the resize handler
  // and during responsive layout switches.
  resizeBoard({ blockSize, boardWidth, boardHeight, holdSize, nextWidth, nextHeight } = {}) {
    if (blockSize !== undefined) this.blockSize = blockSize;
    if (boardWidth !== undefined) this.boardWidth = boardWidth;
    if (boardHeight !== undefined) this.boardHeight = boardHeight;
    if (holdSize !== undefined) this.holdSize = holdSize;
    if (nextWidth !== undefined) this.nextWidth = nextWidth;
    if (nextHeight !== undefined) this.nextHeight = nextHeight;

    // Recompute DPR (in case user moved window to different display)
    this.dpr = Math.max(1, window.devicePixelRatio || 1);
    this.setupDPR();
  }

  // Listen for viewport changes (rotation, window resize, devtools toggle)
  setupResizeListener() {
    let raf = null;
    const onChange = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const event = new CustomEvent('renderer:viewportchange', {
          detail: { dpr: this.dpr }
        });
        window.dispatchEvent(event);
      });
    };
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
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
    const bs = this.blockSize;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = board.grid[r][c];
        if (cell !== 0) {
          this.drawBlock(this.ctx, c * bs, r * bs, bs, COLORS[cell]);
        } else {
          // Draw subtle background grid cells
          this.ctx.strokeStyle = 'rgba(0, 240, 240, 0.04)';
          this.ctx.lineWidth = 1;
          this.ctx.strokeRect(c * bs, r * bs, bs, bs);
        }
      }
    }
  }

  // Draw the main board
  render(state) {
    const ctx = this.ctx;
    const bs = this.blockSize;

    ctx.clearRect(0, 0, this.boardWidth, this.boardHeight);

    // Apply screen shake offset
    const [shakeX, shakeY] = effects.getShakeOffset();
    ctx.save();
    ctx.translate(shakeX, shakeY);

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
              ctx,
              (x + c) * bs,
              (ghostY + r) * bs,
              bs,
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
            if (blockY >= 0) {
              this.drawBlock(
                ctx,
                (x + c) * bs,
                blockY * bs,
                bs,
                color
              );
            }
          }
        }
      }
    }

    // 3. Draw particles and explosions
    effects.draw(ctx, bs, state.board.cols);

    ctx.restore();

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
    // Auto-scale to fit the hold canvas at its current CSS size
    const scale = Math.min(this.holdSize, this.holdSize) * 0.55;
    this.drawPieceCentered(this.holdCtx, holdPiece, this.holdSize, this.holdSize, scale);
  }

  drawNextPanel(nextQueue) {
    const ctx = this.nextCtx;
    ctx.clearRect(0, 0, this.nextWidth, this.nextHeight);

    const count = Math.min(5, nextQueue.length);
    if (count === 0) return;

    const boxHeight = this.nextHeight / 5;
    const scale = Math.min(boxHeight, this.nextWidth) * 0.5;

    for (let i = 0; i < count; i++) {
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
      const offsetX = (this.nextWidth - activeW * scale) / 2 - minX * scale;
      const offsetY = boxY + (boxHeight - activeH * scale) / 2 - minY * scale;

      const color = COLORS[type];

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
  }
}
