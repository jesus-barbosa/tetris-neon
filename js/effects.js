// Visual Effects: Particles, screen shake, grid flashes, and trail animations

export class EffectsManager {
  constructor() {
    this.particles = [];
    this.shakeTime = 0;
    this.shakeIntensity = 0;
    this.flashRows = []; // Array of { row, age, maxAge }
  }

  // Add line explosion particles
  addLineParticles(clearedIndices, cols, blockSize, colorMap) {
    clearedIndices.forEach(row => {
      // Create particles across the whole row
      for (let col = 0; col < cols; col++) {
        // Center of the cell
        const startX = col * blockSize + blockSize / 2;
        const startY = row * blockSize + blockSize / 2;

        // Generate 4-6 sparks per cell
        const sparksCount = 4 + Math.floor(Math.random() * 3);
        for (let s = 0; s < sparksCount; s++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 2 + Math.random() * 4;

          this.particles.push({
            x: startX,
            y: startY,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.5, // slightly upwards
            size: 2 + Math.random() * 4,
            color: '#ffffff', // bright center spark
            alpha: 1.0,
            decay: 0.03 + Math.random() * 0.04,
            gravity: 0.15
          });
        }
      }

      // Add a flash overlay
      this.flashRows.push({
        row,
        age: 0,
        maxAge: 150 // ms flash duration
      });
    });

    // Screen shake: stronger for multiple lines
    const intensity = clearedIndices.length >= 4 ? 8 : (clearedIndices.length * 2);
    this.triggerShake(200, intensity);
  }

  // Lock animation: subtle particles when piece lands/locks
  addLockParticles(matrix, px, py, blockSize, color) {
    const size = matrix.length;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (matrix[r][c] !== 0) {
          const startX = (px + c) * blockSize + blockSize / 2;
          const startY = (py + r) * blockSize + blockSize; // bottom of cell

          // 2 particles per cell landing
          for (let p = 0; p < 2; p++) {
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI / 4; // upwards cone
            const speed = 1 + Math.random() * 2;

            this.particles.push({
              x: startX,
              y: startY,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              size: 1.5 + Math.random() * 2,
              color: color,
              alpha: 0.8,
              decay: 0.04 + Math.random() * 0.04,
              gravity: 0.08
            });
          }
        }
      }
    }
  }

  triggerShake(duration, intensity) {
    this.shakeTime = duration;
    this.shakeIntensity = intensity;
  }

  update(deltaTime) {
    // 1. Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 2. Update flash rows
    for (let i = this.flashRows.length - 1; i >= 0; i--) {
      const f = this.flashRows[i];
      f.age += deltaTime;
      if (f.age >= f.maxAge) {
        this.flashRows.splice(i, 1);
      }
    }

    // 3. Update screen shake
    if (this.shakeTime > 0) {
      this.shakeTime -= deltaTime;
      if (this.shakeTime < 0) {
        this.shakeTime = 0;
        this.shakeIntensity = 0;
      }
    }
  }

  // Get current screen shake translation [dx, dy]
  getShakeOffset() {
    if (this.shakeTime === 0) return [0, 0];
    const dx = (Math.random() - 0.5) * this.shakeIntensity;
    const dy = (Math.random() - 0.5) * this.shakeIntensity;
    return [dx, dy];
  }

  // Draw particle effects and flashes onto main game canvas
  draw(ctx, blockSize, cols) {
    // 1. Draw line flashes
    this.flashRows.forEach(f => {
      const alpha = 1.0 - (f.age / f.maxAge);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.65})`;
      ctx.fillRect(0, f.row * blockSize, cols * blockSize, blockSize);
    });

    // 2. Draw particles
    this.particles.forEach(p => {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      // Add neon glow to particles
      ctx.shadowBlur = p.size * 2;
      ctx.shadowColor = p.color;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }
}
export const effects = new EffectsManager();
