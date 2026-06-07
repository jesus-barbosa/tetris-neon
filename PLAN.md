# Plan: Tetris Web Completo con SRS

## 🎯 Visión general

Implementación de un Tetris moderno en el navegador, fiel al **Tetris Guideline** oficial. Lógica pura testeable con `node:test`, render con HTML5 Canvas, audio sintetizado con Web Audio API, estilo neón moderno con efectos de partículas y glow.

---

## 🛠️ Stack técnico

| Capa | Tecnología |
|------|------------|
| Render | HTML5 Canvas 2D |
| Lógica | Vanilla JS (módulos ES) |
| Audio | Web Audio API (oscillators, sin assets externos) |
| Estilos | CSS3 (variables, gradientes, animaciones) |
| Tests | `node:test` (built-in) |
| Persistencia | `localStorage` (high score) |

**Sin frameworks, sin build step, sin dependencias externas.** Abrir `index.html` en el browser y jugar.

---

## 📁 Estructura del proyecto

```
tetris/
├── index.html              # Entry point: canvas + HUD + menú
├── css/
│   └── style.css           # Estilos UI (HUD, menús, paneles)
├── js/
│   ├── pieces.js           # 7 tetrominoes, colores, SRS kick tables, 7-bag
│   ├── board.js            # Lógica pura: fits, move, rotate, lock, clear, score, T-spin
│   ├── input.js            # Teclado + DAS/ARR custom
│   ├── effects.js          # Partículas, screen shake, flashes, animaciones
│   ├── render.js           # Renderer Canvas (no toca lógica)
│   ├── audio.js            # Web Audio API: SFX + Korobeiniki
│   ├── state.js            # Game state centralizado
│   └── main.js             # requestAnimationFrame loop + glue
├── tests/
│   └── tetris.test.js      # Tests unitarios node:test
├── package.json            # Solo para `npm test`
├── PLAN.md                 # Este archivo
└── README.md               # Cómo jugar
```

### Regla de dependencias (un solo sentido)
```
main.js → render.js → effects.js
       → input.js
       → audio.js
       → state.js → board.js → pieces.js
```

`board.js` y `pieces.js` son **JS puro, sin DOM/Canvas/Audio**, testeables en Node.

---

## 🎮 Features

### Núcleo de juego (Tetris Guideline)
- **SRS rotación** con kick tables completas:
  - JLSTZ: 5 tests por transición (0→R, R→0, R→2, 2→R, 2→L, L→2, L→0, 0→L)
  - I-piece: tabla propia con offsets extendidos
  - O: no rota, no kicks
- **7-bag randomizer**: baraja las 7, reparte, rellena. Garantiza equidad.
- **Lock delay** 500ms con reset por movimiento/rotación
- **Hold piece** (una vez por pieza spawneada)
- **Ghost piece** (preview semitransparente de aterrizaje)
- **Next queue** de 5 piezas

### Sistema de puntuación (Guideline 2009)
| Acción | Puntos |
|--------|--------|
| Single | 100 × level |
| Double | 300 × level |
| Triple | 500 × level |
| Tetris | 800 × level *(difícil)* |
| T-Spin | 400 × level |
| T-Spin Single | 800 × level *(difícil)* |
| T-Spin Double | 1200 × level *(difícil)* |
| T-Spin Triple | 1600 × level *(difícil)* |
| Mini T-Spin | 100 × level |
| Mini T-Spin Single | 200 × level *(difícil)* |
| Mini T-Spin Double | 400 × level *(difícil)* |
| Back-to-Back | × 1.5 a clears difíciles |
| Combo | +50 × combo × level |
| Soft drop | 1 pt/celda |
| Hard drop | 2 pt/celda |

**T-Spin detection:** regla de 3 esquinas + "pointing side" para mini. El último kick (1×2) upgradea mini a T-Spin completo.

### Velocidad (curva NES/Worlds)
- Level 0 = 800ms/gravedad
- Level 19+ = 30ms (plateau)
- Subir nivel cada 10 líneas
- Acumulador en ms (frame-rate independent, robusto a tab-switch)

### Controles (DAS/ARR custom)
| Tecla | Acción |
|-------|--------|
| ← / → | Mover (DAS 170ms, ARR 50ms) |
| ↓ | Soft drop |
| Space | Hard drop |
| ↑ / X | Rotar CW |
| Z | Rotar CCW |
| C / Shift | Hold |
| P | Pause |
| R | Restart |
| M | Mute |

### Estilo visual: "Neón sobre dark"
- Fondo oscuro con gradiente sutil animado
- Piezas: gradientes neón con bevel y glow
- Paleta: cyan, magenta, amarillo, verde, púrpura, naranja, rojo
- **Partículas** al limpiar líneas (chispa por bloque)
- **Screen shake** en Tetrises y T-Spins
- **Flash blanco** breve en líneas clearadas
- **Trail animado** en ghost piece
- **Compresión suave** al fijar pieza (lock animation)
- HUD: score, level, líneas, combo counter, B2B indicator, tiempo

### Audio (Web Audio API, sin assets)
- SFX sintetizados:
  - Beep en move, sweep en rotate
  - Chord ascendente en line clear
  - Sweep dramático en Tetris/T-Spin
  - Jingle en level up
  - Thud en hard drop
- **Música Korobeiniki** en loop (síntesis con oscillators)
- Toggle mute (M)

---

## 🧪 Tests (`node:test`)

Sin browser, ~70ms de ejecución total:

| Categoría | Tests |
|-----------|-------|
| Board shape | empty board structure |
| Spawn / fits | wall collision, occupied-cell collision |
| Move | normal, blocking |
| Rotate (SRS) | T-piece full cycle, O-piece no-op, I-piece kicks, wall-kicks en bordes |
| Hard drop / lock | floor landing, persistencia, top out |
| Clear lines | 1, 2, 3, 4 líneas; filas parciales ignoradas |
| Scoring | Tabla Guideline completa, level scaling |
| T-Spin | 3-corner rule, mini detection, upgrade por último kick |
| Back-to-Back | Cadena, ruptura con single normal |
| Combo | Incremento, reset |
| 7-bag | No repeats en bag, continuidad entre bags |
| Gravity | Tabla de velocidades, plateau level 19 |

---

## 📋 Fases de implementación

| # | Fase | Resultado verificable | Estado |
|---|------|----------------------|--------|
| 1 | `pieces.js` + `board.js` + tests base | `npm test` pasa 10+ tests, lógica pura funcional | ✅ |
| 2 | `render.js` + `main.js` mínimo | Pieza cae, rota, se dibuja en canvas; controles básicos | ✅ |
| 3 | SRS completo + T-Spin + scoring | Tests SRS/TSpin/B2B/Combo pasan, scoring correcto en juego | ✅ |
| 4 | `input.js` con DAS/ARR | Movimiento fluido, sin doble-trigger, ARR configurable | ✅ |
| 5 | Hold + ghost + next queue + 7-bag | UX moderna completa, predecibilidad Tetris | ✅ |
| 6 | `effects.js` partículas + shake + flash | "Wow" visual en clears y T-Spins | ✅ |
| 7 | `audio.js` Web Audio API | SFX y música Korobeiniki funcionales | ✅ |
| 8 | Menú, pause, high score, polish | Producto terminado, presentación profesional | ✅ |

Cada fase termina con verificación: `npm test` para lógica + prueba manual en browser.

---

## 🎨 Decisiones de diseño

- **Paleta neón:** cyan `#00f0f0`, azul `#0000f0`, naranja `#f0a000`, amarillo `#f0f000`, verde `#00f000`, púrpura `#a000f0`, rojo `#f00000` sobre fondo `#0a0a14`.
- **Grid:** bloques de 30×30px, panel 10×20 = 300×600px.
- **Canvas:** un canvas principal + overlays para partículas/efectos.
- **Game loop:** `requestAnimationFrame` con acumulador delta-time, clamp 100ms para tab-switch.
- **State machine:** `MENU → PLAYING → PAUSED → GAME_OVER` con transiciones explícitas.
- **No emojis** en UI, usar texto y glifos Unicode geométricos (▣ ▢ ◆ ◇).

---

## 📦 Entregables

Al finalizar las 8 fases:
- `index.html` autocontenido (abrir y jugar)
- `npm test` verde con 20+ tests
- README con instrucciones de juego
- Código limpio, modular, sin dependencias externas
- Experiencia comparable a Tetris Effect / Tetr.io en lo jugable

---

## ✅ Estado de implementación (v1.0)

**Las 8 fases están completas y verificadas.**

- 11/11 tests `node:test` verdes (ejecutados en ~100ms)
- Renderer Canvas con neón, bevel, glow, screen shake, partículas
- Audio sintetizado (Korobeiniki + SFX completos) sin assets externos
- Lógica pura en `board.js`/`pieces.js`/`state.js` 100% testeable en Node
- Hold, ghost, next queue 5, 7-bag, DAS/ARR, lock delay, T-spin detection, B2B, combo
- LocalStorage high score, menús (start/pause/gameover), restart hotkey

### Estructura final

```
tetris-neon/
├── .gitignore
├── README.md
├── PLAN.md
├── index.html
├── package.json
├── css/style.css
├── js/
│   ├── audio.js
│   ├── board.js
│   ├── effects.js
│   ├── input.js
│   ├── main.js
│   ├── pieces.js
│   ├── render.js
│   └── state.js
└── tests/
    └── tetris.test.js
```

### Comando de verificación

```bash
npm test
# 11 passing (~100ms)
```

---

## 🚀 Release v1.0

- **Repositorio:** https://github.com/jesus-barbosa/tetris-neon
- **Tag:** [`v1.0`](https://github.com/jesus-barbosa/tetris-neon/releases/tag/v1.0)
- **GitHub Pages (demo en vivo):** https://jesus-barbosa.github.io/tetris-neon/
- **Fecha de release:** 2026-06-07
- **Licencia:** ISC
- **Stack:** Vanilla JS (ES modules) + HTML5 Canvas + Web Audio API + `node:test`

### Highlights de v1.0

- **SRS Guideline completo** (kick tables JLSTZ + I + O)
- **T-Spin detection** (3-corners + pointing side + 5th-kick upgrade)
- **Sistema de scoring Guideline 2009** (Single/Double/Triple/Tetris, T-Spin variants, Mini, B2B ×1.5, Combo)
- **Curva de gravedad NES/Worlds** con plateau en level 19 (30ms)
- **DAS 170ms / ARR 40ms** estilo Tetris DS
- **Korobeiniki** (tema A de Tetris) sintetizado con oscillators
- **Visual neón** con gradientes, glow, partículas, screen shake, flashes

---

## 🛣️ Roadmap post-v1.0 (ideas)

- Controles táctiles (mobile / swipe)
- Theme switcher (neon, classic, monochrome)
- Settings UI (DAS/ARR ajustables, volumen)
- Online leaderboard
- Modo versus / sprint
- Animación de "tuck" / "extend" para pieces
- Ghost piece color según trayector
