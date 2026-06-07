# Tetris Neon SRS

> A modern, neon-styled Tetris implementation following the official Tetris Guideline (SRS), built from scratch in vanilla JavaScript with HTML5 Canvas and Web Audio API.

[**▶ Play now (GitHub Pages)**](https://jesus-barbosa.github.io/tetris-neon/)

![Tests](https://img.shields.io/badge/tests-11%2F11%20passing-brightgreen)
![Stack](https://img.shields.io/badge/stack-vanilla%20JS-yellow)
![License](https://img.shields.io/badge/license-ISC-blue)
![Version](https://img.shields.io/badge/version-v1.0-ff00ff)

---

## ✨ Features

- **Full SRS rotation system** with complete kick tables for J, L, S, T, Z and I pieces
- **T-Spin detection** using the 3-corner rule + pointing side + 5th-kick upgrade
- **Guideline 2009 scoring**: Single, Double, Triple, Tetris, T-Spin variants, Mini T-Spin, Back-to-Back ×1.5, Combo
- **7-bag randomizer** guaranteeing fair piece distribution
- **Hold piece**, **Ghost piece** with neon outline, **Next queue** of 5 pieces
- **DAS 170ms / ARR 40ms** for fluid horizontal movement
- **500ms lock delay** with reset on rotation/shift
- **Gravity curve** from 800ms (level 0) to 30ms (level 19+)
- **Synthesized Korobeiniki** (Tetris theme A) — no external audio files
- **Synthesized SFX** for move, rotate, hold, hard drop, single, double, triple, tetris, T-spin, level up, game over
- **Visual feedback**: particles on line clears and lock, screen shake on Tetrises and T-Spins, white row flash, lock particles
- **Neon aesthetic**: dark background with animated grid, gradient-glow pieces with bevel, floating alert messages (T-Spin, Tetris, B2B, Combo)
- **Persistent high score** via `localStorage`
- **Pause / Restart / Mute** hotkeys

## 🎮 Controls

| Key | Action |
|---|---|
| `←` / `→` | Move left / right |
| `↓` | Soft drop (1 pt/cell) |
| `Space` | Hard drop (2 pt/cell) |
| `↑` / `X` | Rotate clockwise |
| `Z` | Rotate counter-clockwise |
| `C` / `Shift` | Hold piece |
| `P` | Pause / resume |
| `R` | Restart |
| `M` | Mute / unmute |

## 🛠️ Stack

| Layer | Technology |
|---|---|
| Render | HTML5 Canvas 2D |
| Logic | Vanilla JS (ES modules) |
| Audio | Web Audio API (oscillators, no assets) |
| Styles | CSS3 (variables, gradients, animations) |
| Tests | `node:test` (built-in) |
| Persistence | `localStorage` |

**Zero frameworks. Zero build step. Zero external dependencies.** Open `index.html` and play.

## 🚀 Quick start

### Play in browser
```bash
git clone https://github.com/jesus-barbosa/tetris-neon.git
cd tetris-neon
python3 -m http.server 8000
# Open http://localhost:8000
```

Or simply double-click `index.html` in a modern browser (Chrome, Firefox, Safari, Edge).

### Run tests
```bash
npm test
```

Output: `11 passing (~100ms)` covering board shape, collisions, move, rotate (SRS), hard drop, line clears, scoring, T-Spin, B2B, combo, 7-bag, and gravity delays.

## 📁 Project structure

```
tetris-neon/
├── index.html              # Entry point
├── package.json
├── css/
│   └── style.css           # Neon UI styles
├── js/
│   ├── pieces.js           # Tetrominoes, colors, SRS kick tables, 7-bag
│   ├── board.js            # Pure logic: collisions, lock, line clear, T-spin
│   ├── state.js            # Game state, scoring, gravity, hold, ghost
│   ├── input.js            # Keyboard + DAS/ARR
│   ├── effects.js          # Particles, screen shake, flashes
│   ├── render.js           # Canvas renderer (no logic)
│   ├── audio.js            # Web Audio API: SFX + Korobeiniki
│   └── main.js             # Game loop + UI glue
├── tests/
│   └── tetris.test.js      # node:test unit tests
├── PLAN.md                 # Implementation plan
└── README.md
```

### Dependency direction

```
main.js → render.js → effects.js
       → input.js
       → audio.js
       → state.js → board.js → pieces.js
```

`board.js` and `pieces.js` are **pure JavaScript** with no DOM, Canvas or Audio dependencies — fully testable in Node.

## 🎨 Design decisions

- **Neon palette**: cyan, yellow, purple, green, red, blue, orange on `#05050d`
- **Grid**: 30×30 px blocks, 10×20 board (300×600 px)
- **Single canvas** for the board + mini-canvases for Hold and Next
- **`requestAnimationFrame`** with delta-time accumulator, clamp 100ms on tab switch
- **State machine**: `MENU → PLAYING → PAUSED → GAME_OVER`
- **No emojis** in UI; uses Unicode geometric glyphs and text

## 🧪 Testing

The pure-logic layer (`board.js`, `pieces.js`, `state.js`) is fully testable with `node:test`:

| Category | Coverage |
|---|---|
| Board structure | empty board, dimensions |
| 7-bag randomizer | uniqueness per bag, continuity between bags |
| Collisions | walls, floor, ceiling, occupied cells |
| Movement | normal, blocking, soft drop scoring |
| Hard drop | floor landing, lock persistence |
| Line clearing | 1/2/3/4 lines, partial rows ignored |
| SRS rotations | CW/CCW, wall kicks, I-piece kicks |
| T-Spin | 3-corner rule, mini detection, 5th-kick upgrade |
| Scoring | All Guideline 2009 actions, level scaling |
| Back-to-Back | chain, break on non-difficult |
| Combo | increment, reset |
| Gravity | curve, plateau at level 19 |

## 📜 Credits

- **Tetris Guideline / SRS**: [Tetris Wiki](https://tetris.wiki/Super_Rotation_System)
- **Korobeiniki**: Traditional Russian folk song, public domain
- **Font**: System default (no web font dependency)

## 📄 License

ISC — see [LICENSE](LICENSE) for details.

## 🔗 Links

- [Live demo](https://jesus-barbosa.github.io/tetris-neon/)
- [Release v1.0](https://github.com/jesus-barbosa/tetris-neon/releases/tag/v1.0)
- [Implementation plan](PLAN.md)
- [Repository](https://github.com/jesus-barbosa/tetris-neon)

---

Made with ◆ ◇ ▣ ▢
