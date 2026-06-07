// Touch D-Pad Input — Virtual on-screen buttons for mobile play.
// Mirrors the API of KeyboardInput (init, update). The same DAS/ARR/soft-drop
// state machine lives here but driven by pointer events on the d-pad buttons.

export class TouchInput {
  constructor(state, audioManager, rootEl) {
    this.state = state;
    this.audio = audioManager;
    this.root = rootEl || document.getElementById('touch-pad');

    // DAS / ARR mirrors KeyboardInput
    this.DAS_DELAY = 170;
    this.ARR_RATE = 40;

    // Auto-repeat state (left/right)
    this.dasTimer = 0;
    this.arrTimer = 0;
    this.activeDirection = null;

    // Soft drop auto-repeat: only trigger once per "hold" since state.softDrop()
    // handles per-cell move. We use a flag to avoid spamming every frame.
    this.softDropActive = false;

    // Track which buttons are currently pressed (for visual + repeat logic)
    this.pressed = new Set();

    if (!this.root) {
      console.warn('TouchInput: no touch-pad element found');
      return;
    }

    this.setupListeners();
  }

  setupListeners() {
    // Use pointer events to cover both touch and mouse on touch laptops.
    // Use { passive: false } via CSS touch-action: manipulation on the buttons.
    const onDown = (e) => {
      const btn = e.currentTarget;
      const action = btn.dataset.action;
      if (!action) return;
      e.preventDefault();
      btn.setPointerCapture?.(e.pointerId);
      this.handleActionDown(action, btn);
    };

    const onUp = (e) => {
      const btn = e.currentTarget;
      const action = btn.dataset.action;
      if (!action) return;
      e.preventDefault();
      btn.releasePointerCapture?.(e.pointerId);
      this.handleActionUp(action, btn);
    };

    const onCancel = (e) => {
      const btn = e.currentTarget;
      const action = btn.dataset.action;
      if (!action) return;
      this.handleActionUp(action, btn);
    };

    const buttons = this.root.querySelectorAll('.tp-btn');
    buttons.forEach(btn => {
      btn.addEventListener('pointerdown', onDown);
      btn.addEventListener('pointerup', onUp);
      btn.addEventListener('pointercancel', onCancel);
      btn.addEventListener('pointerleave', onCancel);
    });

    // Prevent context menu on long-press of any d-pad button
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Instant actions (rotate, hold, hard drop, pause, restart, mute) and
  // start auto-repeat for movement (left, right) and soft drop.
  handleActionDown(action, btn) {
    if (this.state.gameOver) {
      if (action === 'restart') this.state.reset();
      return;
    }

    btn.classList.add('is-pressed');
    this.pressed.add(action);

    switch (action) {
      case 'left':
        this.activeDirection = 'left';
        this.dasTimer = 0;
        this.arrTimer = 0;
        if (this.state.move(-1)) this.audio?.playSFX('move');
        break;
      case 'right':
        this.activeDirection = 'right';
        this.dasTimer = 0;
        this.arrTimer = 0;
        if (this.state.move(1)) this.audio?.playSFX('move');
        break;
      case 'softDrop':
        this.softDropActive = true;
        if (this.state.softDrop()) this.audio?.playSFX('move');
        break;
      case 'hardDrop':
        this.state.hardDrop();
        this.audio?.playSFX('hardDrop');
        break;
      case 'rotateCW':
        if (this.state.rotate('CW')) this.audio?.playSFX('rotate');
        break;
      case 'rotateCCW':
        if (this.state.rotate('CCW')) this.audio?.playSFX('rotate');
        break;
      case 'hold':
        if (this.state.hold()) this.audio?.playSFX('hold');
        break;
      case 'pause':
        this.state.paused = !this.state.paused;
        this.audio?.togglePauseMusic(this.state.paused);
        break;
      case 'restart':
        this.state.reset();
        this.audio?.playSFX('levelUp');
        break;
      case 'mute':
        this.audio?.toggleMute();
        break;
    }
  }

  handleActionUp(action, btn) {
    btn.classList.remove('is-pressed');
    this.pressed.delete(action);

    if (action === 'left' && this.activeDirection === 'left') {
      this.activeDirection = null;
      this.dasTimer = 0;
      this.arrTimer = 0;
    } else if (action === 'right' && this.activeDirection === 'right') {
      this.activeDirection = null;
      this.dasTimer = 0;
      this.arrTimer = 0;
    } else if (action === 'softDrop') {
      this.softDropActive = false;
    }
  }

  // Per-frame update — drives DAS/ARR for movement and soft-drop auto-repeat.
  update(deltaTime) {
    if (this.state.gameOver || this.state.paused) return;

    // Soft drop repeat: at every frame (since softDrop is a single cell move,
    // repeat rate = every frame at 60fps is too fast; gate to ~30 fps)
    if (this.softDropActive) {
      this.dasTimer += deltaTime;
      if (this.dasTimer >= 33) { // ~30Hz soft drop repeat
        if (this.state.softDrop()) this.audio?.playSFX('move');
        this.dasTimer = 0;
      }
    }

    // Horizontal DAS/ARR (same as KeyboardInput)
    if (this.activeDirection) {
      this.arrTimer += deltaTime;
      if (this.arrTimer >= this.DAS_DELAY) {
        this.arrTimer -= this.ARR_RATE;
        const dx = this.activeDirection === 'left' ? -1 : 1;
        if (this.state.move(dx)) this.audio?.playSFX('move');
      }
    }
  }
}

// Detect if the current device is touch-primary. Used by main.js to decide
// whether to instantiate TouchInput.
export function isTouchDevice() {
  if (typeof window === 'undefined') return false;
  return (
    ('ontouchstart' in window) ||
    (navigator.maxTouchPoints > 0) ||
    (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches)
  );
}
