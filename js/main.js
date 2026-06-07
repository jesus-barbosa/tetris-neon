// Main Game Loop and Glue - Bootstraps all modules
import { GameState } from './state.js';
import { CanvasRenderer } from './render.js';
import { KeyboardInput } from './input.js';
import { AudioManager } from './audio.js';
import { effects } from './effects.js';
import { COLORS } from './pieces.js';

class TetrisGame {
  constructor() {
    // Canvas references
    this.boardCanvas = document.getElementById('tetris-canvas');
    this.holdCanvas = document.getElementById('hold-canvas');
    this.nextCanvas = document.getElementById('next-canvas');

    // HUD elements
    this.scoreEl = document.getElementById('score-val');
    this.linesEl = document.getElementById('lines-val');
    this.levelEl = document.getElementById('level-val');
    this.timeEl = document.getElementById('time-val');
    this.highScoreEl = document.getElementById('highscore-val');
    this.finalScoreEl = document.getElementById('final-score-val');

    // Overlay elements
    this.menuOverlay = document.getElementById('menu-overlay');
    this.pauseOverlay = document.getElementById('pause-overlay');
    this.gameoverOverlay = document.getElementById('gameover-overlay');
    this.alertOverlay = document.getElementById('alert-overlay');

    // Buttons
    this.startBtn = document.getElementById('start-btn');
    this.resumeBtn = document.getElementById('resume-btn');
    this.restartBtn = document.getElementById('restart-btn');
    this.restartGOBtn = document.getElementById('restart-go-btn');

    // Core systems
    this.state = new GameState();
    this.audio = new AudioManager();
    this.renderer = new CanvasRenderer(this.boardCanvas, this.holdCanvas, this.nextCanvas);
    this.input = new KeyboardInput(this.state, this.audio);

    // Loop control
    this.lastFrame = 0;
    this.rafId = null;
    this.running = false;

    // Patch state to trigger visual events on lock
    this.patchStateEvents();

    // Bind UI
    this.bindUI();

    // Initial render of menu state
    this.updateHUD();
  }

  patchStateEvents() {
    const originalLock = this.state.lockPiece.bind(this.state);
    this.state.lockPiece = () => {
      // Before locking, trigger lock particles for the current piece
      if (this.state.currentPiece) {
        const { matrix, x, y, type } = this.state.currentPiece;
        effects.addLockParticles(matrix, x, y, this.renderer.blockSize, COLORS[type]);
      }
      originalLock();

      // After lock, if there are clear events, show particles and alerts
      if (this.state.lastAction) {
        const action = this.state.lastAction;
        if (action.lines > 0) {
          const clearedRows = action.clearedIndices || [];
          if (clearedRows.length > 0) {
            effects.addLineParticles(clearedRows, this.state.board.cols, this.renderer.blockSize, COLORS);
          }
        }

        // Show visual alert messages
        this.showActionAlerts(action);

        // Play audio cue
        this.playActionSFX(action);
      }

      if (this.state.levelUpTriggered) {
        this.state.levelUpTriggered = false;
        this.showAlert('LEVEL UP!', 'levelup');
        this.audio.playSFX('levelUp');
      }

      if (this.state.gameOver) {
        this.triggerGameOver();
      }
    };
  }

  playActionSFX(action) {
    if (action.type && action.type.includes('T-Spin')) {
      this.audio.playSFX('tspin');
    } else if (action.lines === 4) {
      this.audio.playSFX('tetris');
    } else if (action.lines === 1) {
      this.audio.playSFX('single');
    } else if (action.lines === 2) {
      this.audio.playSFX('double');
    } else if (action.lines === 3) {
      this.audio.playSFX('triple');
    }
  }

  showActionAlerts(action) {
    if (action.type && action.type.includes('T-Spin')) {
      this.showAlert(action.type, 'tspin');
    } else if (action.lines === 4) {
      this.showAlert('TETRIS', 'tetris');
    } else if (action.lines > 0) {
      this.showAlert(this.linesLabel(action.lines), '');
    }

    if (action.b2b) {
      this.showAlert('BACK-TO-BACK', 'b2b');
    }

    if (action.combo > 0 && action.combo >= 1) {
      this.showAlert(`${action.combo} COMBO`, 'combo');
    }
  }

  linesLabel(n) {
    return ['', '', 'DOUBLE', 'TRIPLE', 'TETRIS'][n] || '';
  }

  showAlert(text, cssClass = '') {
    const div = document.createElement('div');
    div.className = `alert-msg ${cssClass}`;
    div.textContent = text;
    this.alertOverlay.appendChild(div);

    // Remove after animation completes
    setTimeout(() => {
      div.remove();
    }, 1200);
  }

  bindUI() {
    this.startBtn.addEventListener('click', () => this.startGame());
    this.resumeBtn.addEventListener('click', () => this.togglePause());
    this.restartBtn.addEventListener('click', () => this.restart());
    this.restartGOBtn.addEventListener('click', () => this.restart());

    // Allow restart from game over by clicking the overlay
    this.gameoverOverlay.addEventListener('click', () => this.restart());
  }

  startGame() {
    this.state.reset();
    this.menuOverlay.classList.remove('active');
    this.pauseOverlay.classList.remove('active');
    this.gameoverOverlay.classList.remove('active');
    this.audio.startMusic();
    this.running = true;
    this.lastFrame = performance.now();
    this.loop();
  }

  togglePause() {
    this.state.paused = !this.state.paused;
    this.audio.togglePauseMusic(this.state.paused);
    if (this.state.paused) {
      this.pauseOverlay.classList.add('active');
    } else {
      this.pauseOverlay.classList.remove('active');
      this.lastFrame = performance.now(); // Avoid huge dt jump
    }
  }

  restart() {
    this.audio.stopMusic();
    this.state.reset();
    this.menuOverlay.classList.remove('active');
    this.pauseOverlay.classList.remove('active');
    this.gameoverOverlay.classList.remove('active');
    this.alertOverlay.innerHTML = '';
    effects.particles = [];
    effects.flashRows = [];
    this.audio.startMusic();
    this.running = true;
    this.lastFrame = performance.now();
    if (!this.rafId) this.loop();
  }

  triggerGameOver() {
    this.audio.stopMusic();
    this.audio.playSFX('gameOver');
    this.finalScoreEl.textContent = this.state.score;
    this.gameoverOverlay.classList.add('active');
    this.running = false;
  }

  formatTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60).toString().padStart(2, '0');
    const s = (totalSec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  updateHUD() {
    this.scoreEl.textContent = this.state.score;
    this.linesEl.textContent = this.state.lines;
    this.levelEl.textContent = this.state.level;
    this.timeEl.textContent = this.formatTime(this.state.gameTime);
    this.highScoreEl.textContent = this.state.highScore;
  }

  loop() {
    if (!this.running) {
      this.rafId = null;
      return;
    }

    const now = performance.now();
    let dt = now - this.lastFrame;
    this.lastFrame = now;
    // Clamp dt to 100ms to prevent massive jumps on tab switch / breakpoint
    if (dt > 100) dt = 100;

    // Update systems
    this.state.update(dt);
    this.input.update(dt);
    effects.update(dt);

    // Sync pause overlay
    if (this.state.paused && !this.state.gameOver) {
      this.pauseOverlay.classList.add('active');
    } else if (!this.state.paused) {
      this.pauseOverlay.classList.remove('active');
    }

    // Render
    this.renderer.render(this.state);
    this.updateHUD();

    this.rafId = requestAnimationFrame(() => this.loop());
  }
}

// Wait for DOM ready, then start
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new TetrisGame());
} else {
  new TetrisGame();
}
