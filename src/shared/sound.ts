import type { SoundPack } from './types';

let audioCtx: AudioContext | null = null;
let masterBus: { comp: DynamicsCompressorNode; gain: GainNode } | null = null;
let unlocked = false;
let unlockListenersAttached = false;

export function canPlayAudio(): boolean {
  if (typeof window === 'undefined') return false;
  if (unlocked) return true;
  if (typeof location !== 'undefined' && location.protocol === 'chrome-extension:') {
    return true;
  }
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean; isActive?: boolean } }).userActivation;
  if (activation?.hasBeenActive || activation?.isActive) {
    return true;
  }
  return false;
}

export function unlockAudio(): void {
  unlocked = true;
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
}

export function installAudioUnlockListeners(): () => void {
  if (typeof window === 'undefined' || unlockListenersAttached) return () => {};
  unlockListenersAttached = true;
  const handler = () => {
    unlockAudio();
    cleanup();
  };
  const cleanup = () => {
    unlockListenersAttached = false;
    window.removeEventListener('pointerdown', handler, true);
    window.removeEventListener('keydown', handler, true);
    window.removeEventListener('touchstart', handler, true);
  };
  window.addEventListener('pointerdown', handler, { capture: true, passive: true });
  window.addEventListener('keydown', handler, { capture: true, passive: true });
  window.addEventListener('touchstart', handler, { capture: true, passive: true });
  return cleanup;
}

function ensureAudio(): { ctx: AudioContext; out: AudioNode } | null {
  if (!canPlayAudio()) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new Ctor();
    const comp = audioCtx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-10, audioCtx.currentTime);
    comp.knee.setValueAtTime(12, audioCtx.currentTime);
    comp.ratio.setValueAtTime(6, audioCtx.currentTime);
    comp.attack.setValueAtTime(0.003, audioCtx.currentTime);
    comp.release.setValueAtTime(0.14, audioCtx.currentTime);

    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.95, audioCtx.currentTime);

    comp.connect(gain);
    gain.connect(audioCtx.destination);
    masterBus = { comp, gain };
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  return masterBus ? { ctx: audioCtx, out: masterBus.comp } : null;
}

function playLayeredNote(
  ctx: AudioContext,
  out: AudioNode,
  opts: {
    freq: number;
    start: number;
    dur: number;
    gain: number;
    wave: OscillatorType;
    harmonicFreq?: number;
    harmonicGain?: number;
    cutoff?: number;
  },
): void {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(opts.cutoff ?? 5200, opts.start);
  filter.Q.setValueAtTime(0.8, opts.start);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, opts.start);
  env.gain.exponentialRampToValueAtTime(Math.max(0.001, opts.gain), opts.start + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, opts.start + opts.dur);

  const osc1 = ctx.createOscillator();
  osc1.type = opts.wave;
  osc1.frequency.setValueAtTime(opts.freq, opts.start);
  osc1.connect(filter);

  let osc2: OscillatorNode | null = null;
  if (opts.harmonicFreq && opts.harmonicGain) {
    osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(opts.harmonicFreq, opts.start);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(opts.harmonicGain, opts.start);
    osc2.connect(subGain);
    subGain.connect(filter);
  }

  filter.connect(env);
  env.connect(out);

  osc1.start(opts.start);
  osc1.stop(opts.start + opts.dur + 0.04);
  if (osc2) {
    osc2.start(opts.start);
    osc2.stop(opts.start + opts.dur + 0.04);
  }
}

export function playChime(
  volume = 0.9,
  variant: 'join' | 'dry' | 'start' = 'join',
  pack: SoundPack = 'mctiers-alarm',
): boolean {
  const bus = ensureAudio();
  if (!bus) return false;

  const { ctx, out } = bus;
  if (ctx.state === 'suspended') {
    // Still awaiting user gesture; let offscreen fallback handle playback if available.
    return false;
  }

  const now = ctx.currentTime;
  const v = Math.max(0.08, Math.min(1, volume));

  if (variant === 'start') {
    playLayeredNote(ctx, out, {
      freq: 523.25,
      harmonicFreq: 1046.5,
      harmonicGain: 0.35,
      start: now,
      dur: 0.14,
      gain: v * 0.24,
      wave: 'triangle',
      cutoff: 3600,
    });
    return true;
  }

  if (variant === 'dry') {
    playLayeredNote(ctx, out, {
      freq: 587.33,
      harmonicFreq: 1174.66,
      harmonicGain: 0.3,
      start: now,
      dur: 0.16,
      gain: v * 0.25,
      wave: 'triangle',
      cutoff: 4000,
    });
    playLayeredNote(ctx, out, {
      freq: 880,
      start: now + 0.075,
      dur: 0.2,
      gain: v * 0.22,
      wave: 'sine',
      cutoff: 4600,
    });
    return true;
  }

  if (pack === 'crisp-chime') {
    const notes = [
      { f: 523.25, hf: 1046.5, t: 0, d: 0.42, g: 0.36 },
      { f: 659.25, hf: 1318.5, t: 0.07, d: 0.45, g: 0.34 },
      { f: 783.99, hf: 1567.98, t: 0.14, d: 0.56, g: 0.36 },
      { f: 1046.5, hf: 2093.0, t: 0.21, d: 0.62, g: 0.28 },
    ];
    for (const n of notes) {
      playLayeredNote(ctx, out, {
        freq: n.f,
        harmonicFreq: n.hf,
        harmonicGain: 0.45,
        start: now + n.t,
        dur: n.d,
        gain: v * n.g,
        wave: 'triangle',
        cutoff: 5400,
      });
    }
    return true;
  }

  if (pack === 'radar-ping') {
    const pulses = [
      { f: 987.77, t: 0, d: 0.24, g: 0.44 },
      { f: 1479.98, t: 0.13, d: 0.28, g: 0.48 },
      { f: 987.77, t: 0.34, d: 0.22, g: 0.38 },
      { f: 1479.98, t: 0.46, d: 0.42, g: 0.5 },
    ];
    for (const p of pulses) {
      playLayeredNote(ctx, out, {
        freq: p.f,
        harmonicFreq: p.f * 2,
        harmonicGain: 0.28,
        start: now + p.t,
        dur: p.d,
        gain: v * p.g,
        wave: 'triangle',
        cutoff: 6200,
      });
    }
    return true;
  }

  const hits = [
    { f: 659.25, hf: 1318.5, t: 0.0, d: 0.19, g: 0.44, wave: 'sawtooth' as OscillatorType, cut: 3000 },
    { f: 880.0, hf: 1760.0, t: 0.085, d: 0.21, g: 0.46, wave: 'triangle' as OscillatorType, cut: 4400 },
    { f: 1108.73, hf: 2217.46, t: 0.17, d: 0.26, g: 0.44, wave: 'triangle' as OscillatorType, cut: 5000 },
    { f: 1318.5, hf: 1975.53, t: 0.26, d: 0.44, g: 0.48, wave: 'triangle' as OscillatorType, cut: 5600 },
  ];
  for (const h of hits) {
    playLayeredNote(ctx, out, {
      freq: h.f,
      harmonicFreq: h.hf,
      harmonicGain: 0.38,
      start: now + h.t,
      dur: h.d,
      gain: v * h.g,
      wave: h.wave,
      cutoff: h.cut,
    });
  }
  return true;
}
