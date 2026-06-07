// Web Audio API: Synthesized Sound Effects and Korobeiniki Music
// No external assets, all generated at runtime.

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicPlaying = false;
    this.musicNodes = [];
    this.musicTimers = [];
    this.currentNote = 0;

    // Korobeiniki (Russian folk / Tetris Theme A) - traditional arrangement
    // 65 BPM, E minor, simplified 16-step pattern
    this.korobeiniki = this.buildKorobeiniki();

    this.initOnUserGesture();
  }

  // Initialize AudioContext only on first user interaction (browser autoplay policy)
  initOnUserGesture() {
    const init = () => {
      if (this.ctx) return;
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.6;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.18; // Music slightly lower
        this.musicGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.5;
        this.sfxGain.connect(this.masterGain);
      } catch (err) {
        console.warn('Web Audio not available:', err);
      }
      window.removeEventListener('click', init);
      window.removeEventListener('keydown', init);
    };
    window.addEventListener('click', init, { once: true });
    window.addEventListener('keydown', init, { once: true });
  }

  ensureContext() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.6;
        this.masterGain.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.18;
        this.musicGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.5;
        this.sfxGain.connect(this.masterGain);
      } catch (err) {
        return false;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return true;
  }

  // Play a single tone with envelope
  playTone(freq, duration, type = 'square', gainValue = 0.3, destination = null) {
    if (!this.ensureContext() || this.muted) return;
    const dest = destination || this.sfxGain;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.value = freq;

    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(gainValue, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + duration);
  }

  // Sweep effect for line clears / Tetrises
  playSweep(freqStart, freqEnd, duration, type = 'sawtooth', gainValue = 0.4) {
    if (!this.ensureContext() || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    const t = this.ctx.currentTime;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, t + duration);

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(gainValue, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration);
  }

  // White noise burst for hard drop / line clear 'thwack'
  playNoise(duration, gainValue = 0.3, lowpass = 800) {
    if (!this.ensureContext() || this.muted) return;
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;

    const gain = this.ctx.createGain();
    gain.gain.value = gainValue;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start();
  }

  // ---- SFX Methods ----
  playSFX(type) {
    if (!this.ensureContext() || this.muted) return;
    const t = this.ctx.currentTime;

    switch (type) {
      case 'move':
        this.playTone(440, 0.04, 'square', 0.08);
        break;
      case 'rotate':
        this.playSweep(600, 900, 0.08, 'sine', 0.2);
        break;
      case 'hold':
        this.playTone(660, 0.08, 'triangle', 0.25);
        setTimeout(() => this.playTone(880, 0.08, 'triangle', 0.25), 50);
        break;
      case 'hardDrop':
        this.playNoise(0.12, 0.35, 400);
        this.playTone(120, 0.1, 'sine', 0.4);
        break;
      case 'single':
        this.playChord([523.25, 659.25, 783.99], 0.15); // C, E, G
        break;
      case 'double':
        this.playChord([523.25, 659.25, 783.99, 1046.50], 0.18);
        break;
      case 'triple':
        this.playChord([523.25, 659.25, 783.99, 1046.50, 1318.51], 0.2);
        break;
      case 'tetris':
        this.playSweep(220, 880, 0.4, 'sawtooth', 0.35);
        setTimeout(() => this.playSweep(440, 1320, 0.3, 'sawtooth', 0.3), 200);
        setTimeout(() => this.playChord([523.25, 659.25, 783.99, 1046.50, 1318.51, 1567.98], 0.4), 400);
        break;
      case 'tspin':
        this.playSweep(800, 1600, 0.2, 'square', 0.3);
        setTimeout(() => this.playChord([659.25, 830.61, 987.77, 1318.51], 0.3), 150);
        break;
      case 'levelUp':
        // Ascending jingle: C E G C (octave)
        [523.25, 659.25, 783.99, 1046.50].forEach((f, i) => {
          setTimeout(() => this.playTone(f, 0.15, 'triangle', 0.3), i * 100);
        });
        break;
      case 'gameOver':
        // Descending sad jingle
        [659.25, 523.25, 440, 349.23, 261.63].forEach((f, i) => {
          setTimeout(() => this.playTone(f, 0.25, 'sawtooth', 0.25), i * 200);
        });
        break;
    }
  }

  playChord(freqs, duration) {
    if (!this.ensureContext() || this.muted) return;
    freqs.forEach(f => this.playTone(f, duration, 'square', 0.18));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.value = this.muted ? 0 : 0.6;
    }
    return this.muted;
  }

  // ---- Korobeiniki Music Engine ----
  // Builds a simplified two-voice (melody + bass) Korobeiniki arrangement
  buildKorobeiniki() {
    // Notes in E minor (E, F#, G, A, B, C, D)
    // Traditional Tetris theme A: 4 main phrases
    // Each note: [frequency, durationInBeats]
    // We use just intonation-ish frequencies for cleanliness
    const E5 = 659.25;
    const B4 = 493.88;
    const C5 = 523.25;
    const D5 = 587.33;
    const A4 = 440.00;
    const G4 = 392.00;
    const F4 = 349.23;
    const E4 = 329.63;
    const B3 = 246.94;
    const D4 = 293.66;
    const C4 = 261.63;
    const G3 = 196.00;

    // 16th note = 1 beat (for simplicity, treat each note as a beat unit)
    // We sequence melody and bass. Bass is implicit: 2-step root.
    // The actual Tetris theme A (Korobeiniki):
    // E E B B C C B A   A A C E D D B
    // C C B A G G E D   (not used here, simpler arrangement)
    // We'll play the famous main phrase and repeat with variation.
    return [
      // Phrase 1: E E B B C C B A
      { freq: E5, dur: 1 }, { freq: E5, dur: 1 },
      { freq: B4, dur: 1 }, { freq: B4, dur: 1 },
      { freq: C5, dur: 1 }, { freq: C5, dur: 1 },
      { freq: B4, dur: 1 }, { freq: A4, dur: 1 },

      // Phrase 2: D D C B A A C E
      { freq: D5, dur: 1 }, { freq: D5, dur: 1 },
      { freq: C5, dur: 1 }, { freq: B4, dur: 1 },
      { freq: A4, dur: 1 }, { freq: A4, dur: 1 },
      { freq: C5, dur: 1 }, { freq: E5, dur: 1 },

      // Phrase 3: D D C B C A B (variation)
      { freq: D5, dur: 1 }, { freq: D5, dur: 1 },
      { freq: C5, dur: 1 }, { freq: B4, dur: 1 },
      { freq: C5, dur: 1 }, { freq: A4, dur: 1 },
      { freq: B4, dur: 2 },

      // Phrase 4: E E B B C C B A (repeat)
      { freq: E5, dur: 1 }, { freq: E5, dur: 1 },
      { freq: B4, dur: 1 }, { freq: B4, dur: 1 },
      { freq: C5, dur: 1 }, { freq: C5, dur: 1 },
      { freq: B4, dur: 1 }, { freq: A4, dur: 1 },

      // Phrase 5: D D C B A A C E
      { freq: D5, dur: 1 }, { freq: D5, dur: 1 },
      { freq: C5, dur: 1 }, { freq: B4, dur: 1 },
      { freq: A4, dur: 1 }, { freq: A4, dur: 1 },
      { freq: C5, dur: 1 }, { freq: E5, dur: 1 },

      // Phrase 6: C C B A G G E D
      { freq: C5, dur: 1 }, { freq: C5, dur: 1 },
      { freq: B4, dur: 1 }, { freq: A4, dur: 1 },
      { freq: G4, dur: 1 }, { freq: G4, dur: 1 },
      { freq: E4, dur: 1 }, { freq: D4, dur: 1 },
    ];
  }

  startMusic() {
    if (!this.ensureContext() || this.musicPlaying) return;
    this.musicPlaying = true;
    this.currentNote = 0;
    this.scheduleNextNote();
  }

  scheduleNextNote() {
    if (!this.musicPlaying || this.muted) return;

    const note = this.korobeiniki[this.currentNote];
    const beatDuration = 60 / 130 * 0.5; // 130 BPM, half beat per note unit (we use 1 = eighth)

    // Melody
    this.playMusicNote(note.freq, beatDuration * note.dur, 'square', 0.18, this.musicGain);

    // Bass line (every other note, octave down with slight delay for depth)
    if (this.currentNote % 2 === 0) {
      const bassFreq = note.freq / 4; // Two octaves down
      this.playMusicNote(bassFreq, beatDuration * 1.8, 'triangle', 0.12, this.musicGain);
    }

    // Schedule next
    this.musicTimers.push(setTimeout(() => {
      this.currentNote = (this.currentNote + 1) % this.korobeiniki.length;
      this.scheduleNextNote();
    }, beatDuration * note.dur * 1000));
  }

  playMusicNote(freq, duration, type, gainValue, dest) {
    if (!this.ctx || this.muted) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.value = freq;

    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(gainValue, t + 0.02);
    gain.gain.linearRampToValueAtTime(gainValue * 0.7, t + duration * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(t);
    osc.stop(t + duration);
  }

  stopMusic() {
    this.musicPlaying = false;
    this.musicTimers.forEach(t => clearTimeout(t));
    this.musicTimers = [];
  }

  togglePauseMusic(paused) {
    if (paused) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
  }
}
