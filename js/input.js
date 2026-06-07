// Advanced Keyboard Input Handler implementing fluid DAS and ARR (Guideline standards)

export class KeyboardInput {
  constructor(state, audioManager) {
    this.state = state;
    this.audio = audioManager;

    // DAS / ARR configuration (in milliseconds)
    this.DAS_DELAY = 170; // Delayed Auto Shift
    this.ARR_RATE = 40;   // Auto Repeat Rate

    // Key mapping
    this.KEYS = {
      LEFT: ['ArrowLeft', 'a', 'A'],
      RIGHT: ['ArrowRight', 'd', 'D'],
      SOFT_DROP: ['ArrowDown', 's', 'S'],
      HARD_DROP: [' ', 'Spacebar'],
      ROTATE_CW: ['ArrowUp', 'x', 'X'],
      ROTATE_CCW: ['z', 'Z'],
      HOLD: ['c', 'C', 'Shift'],
      PAUSE: ['p', 'P'],
      RESTART: ['r', 'R'],
      MUTE: ['m', 'M']
    };

    // Keyboard state tracking
    this.keysPressed = {};
    
    // Auto-repeat state
    this.dasTimer = 0;
    this.arrTimer = 0;
    this.activeDirection = null; // null, 'left', or 'right'

    // Bind event listeners
    this.setupListeners();
  }

  setupListeners() {
    window.addEventListener('keydown', (e) => {
      // Prevent browser default scrolling for game keys
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }

      const keyName = e.key;
      
      if (this.keysPressed[keyName]) return; // Handle auto-repeat natively ignored
      this.keysPressed[keyName] = true;

      if (this.state.gameOver) {
        if (this.isKey(keyName, 'RESTART')) {
          this.state.reset();
        }
        return;
      }

      // Handle Instant Tap Keys (only trigger ONCE on keydown)
      if (this.isKey(keyName, 'ROTATE_CW')) {
        if (this.state.rotate('CW')) {
          this.audio?.playSFX('rotate');
        }
      } else if (this.isKey(keyName, 'ROTATE_CCW')) {
        if (this.state.rotate('CCW')) {
          this.audio?.playSFX('rotate');
        }
      } else if (this.isKey(keyName, 'HOLD')) {
        if (this.state.hold()) {
          this.audio?.playSFX('hold');
        }
      } else if (this.isKey(keyName, 'HARD_DROP')) {
        const cells = this.state.hardDrop();
        if (cells > 0) {
          this.audio?.playSFX('hardDrop');
        }
      } else if (this.isKey(keyName, 'PAUSE')) {
        this.state.paused = !this.state.paused;
        this.audio?.togglePauseMusic(this.state.paused);
      } else if (this.isKey(keyName, 'RESTART')) {
        this.state.reset();
        this.audio?.playSFX('levelUp');
      } else if (this.isKey(keyName, 'MUTE')) {
        this.audio?.toggleMute();
      }

      // Handle Directional Movements Initial Taps (DAS initialization)
      if (this.isKey(keyName, 'LEFT')) {
        this.startDAS('left');
      } else if (this.isKey(keyName, 'RIGHT')) {
        this.startDAS('right');
      }
    });

    window.addEventListener('keyup', (e) => {
      const keyName = e.key;
      this.keysPressed[keyName] = false;

      // Handle direction keys release
      if (this.isKey(keyName, 'LEFT') && this.activeDirection === 'left') {
        this.stopDAS();
      } else if (this.isKey(keyName, 'RIGHT') && this.activeDirection === 'right') {
        this.stopDAS();
      }
    });

    // Handle focus loss
    window.addEventListener('blur', () => {
      this.keysPressed = {};
      this.stopDAS();
      if (!this.state.gameOver && !this.state.paused) {
        this.state.paused = true;
        this.audio?.togglePauseMusic(true);
      }
    });
  }

  isKey(key, action) {
    return this.KEYS[action].includes(key);
  }

  startDAS(direction) {
    this.activeDirection = direction;
    this.dasTimer = 0;
    this.arrTimer = 0;

    // Instantly move 1 step
    const dx = direction === 'left' ? -1 : 1;
    if (this.state.move(dx)) {
      this.audio?.playSFX('move');
    }
  }

  stopDAS() {
    this.activeDirection = null;
    this.dasTimer = 0;
    this.arrTimer = 0;
  }

  // Check if any key for action is held down
  isHeld(action) {
    return this.KEYS[action].some(key => this.keysPressed[key]);
  }

  // Frame update - processes continuous keys (DAS, ARR, Soft Drop)
  update(deltaTime) {
    if (this.state.gameOver || this.state.paused) return;

    // 1. Process Soft Drop
    if (this.isHeld('SOFT_DROP')) {
      if (this.state.softDrop()) {
        this.audio?.playSFX('move');
      }
    }

    // 2. Process Horizontal DAS/ARR
    if (this.activeDirection) {
      this.dasTimer += deltaTime;
      const dx = this.activeDirection === 'left' ? -1 : 1;

      if (this.dasTimer >= this.DAS_DELAY) {
        this.arrTimer += deltaTime;
        if (this.arrTimer >= this.ARR_RATE) {
          if (this.state.move(dx)) {
            this.audio?.playSFX('move');
          }
          this.arrTimer = 0; // reset for next repeat
        }
      }
    }
  }
}
