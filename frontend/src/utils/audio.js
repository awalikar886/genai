// Custom soundtrack player (frontend/public/audio/theme.mp3) with automatic
// Web Audio API boutique soundscape fallback if no audio file is present yet.

const BASE = typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL ? import.meta.env.BASE_URL : '/';
const TRACK_SOURCES = [`${BASE}audio/theme.mp3`, `${BASE}audio/theme.wav`];

class ArchiveAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.nodes = [];
    this.audioEl = null;
    this.trackAvailable = null; // null = unchecked, true = file loaded, false = fallback synth
    this.enabled = false;
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0001;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  async _tryPlayCustomTrack() {
    if (typeof window === 'undefined') return false;
    if (this.trackAvailable === false) return false;

    if (!this.audioEl) {
      for (const src of TRACK_SOURCES) {
        try {
          const head = await fetch(src, { method: 'HEAD' });
          const ct = (head.headers.get('content-type') || '').toLowerCase();
          if (head.ok && (ct.startsWith('audio/') || ct === 'application/octet-stream')) {
            const el = new Audio(src);
            el.loop = true;
            el.volume = 0.45;
            this.audioEl = el;
            this.trackAvailable = true;
            break;
          }
        } catch {}
      }
      if (!this.audioEl) {
        this.trackAvailable = false;
        return false;
      }
    }

    try {
      await this.audioEl.play();
      return true;
    } catch {
      return false;
    }
  }

  _startFallbackSynth() {
    const ctx = this._ensureContext();
    if (!ctx) return false;

    if (!this.nodes.length) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      filter.Q.value = 0.7;
      filter.connect(this.masterGain);

      const freqs = [110, 164.81, 220, 277.18];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        g.gain.value = idx === 0 ? 0.045 : 0.018;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        this.nodes.push(osc, g);
      });

      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.08;
      lfoGain.gain.value = 90;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      this.nodes.push(lfo, lfoGain, filter);
    }

    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.45, now, 0.35);
    return true;
  }

  async startAmbient() {
    this.enabled = true;
    const playedTrack = await this._tryPlayCustomTrack();
    if (playedTrack) {
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.1);
      }
      return true;
    }
    return this._startFallbackSynth();
  }

  stopAmbient() {
    this.enabled = false;
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
    }
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.0001, now, 0.25);
  }

  playTone(freq = 520, duration = 0.09, vol = 0.03) {
    if (!this.enabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }
}

export const archiveAudio = new ArchiveAudioEngine();
