/**
 * The app's only Web Audio code. Every sound is synthesised, so there are no
 * assets to cache or fail to load.
 *
 * `playSound` never throws and never awaits, so a sound cannot break a save
 * or delay a press. The context is created on the first `playSound` call,
 * because Safari and standalone PWAs refuse audio not started by a gesture.
 */

export type SoundName = 'saved' | 'failed' | 'deleted' | 'tick' | 'backspace';

/** `keyClicks` governs only `tick` and `backspace`. */
export interface SoundPreferences {
  sounds: boolean;
  keyClicks: boolean;
}

const DEFAULT_PREFERENCES: SoundPreferences = { sounds: true, keyClicks: true };

let readPreferences: () => SoundPreferences = () => DEFAULT_PREFERENCES;

/** `read` runs on every press, so it must be cheap and synchronous. */
export function setSoundPreferencesSource(read: () => SoundPreferences): void {
  readPreferences = read;
}

// Levels are tuned to be heard in a moving car with the radio on. The key
// sounds stay lower because several fire per fare.
const MASTER_LEVEL = 1.0;

const VOICE_LEVEL = 2.8;

const KEY_LEVEL = 1.6;

/** Applied after the limiter, and the source of most of the loudness. */
const MAKEUP_LEVEL = 1.8;

/**
 * A gentle limiter to stop overlapping sounds clipping. The Web Audio
 * defaults (-24dB, 12:1) squash every peak and make the sounds inaudible.
 */
const LIMITER = { threshold: -4, ratio: 3, knee: 3, attack: 0.002, release: 0.18 };

/** Not looped, so every burst must be shorter than this. */
const NOISE_SECONDS = 0.4;

interface Engine {
  ctx: AudioContext;
  master: GainNode;
  noise: AudioBuffer;
}

type AudioContextFactory = () => AudioContext;

let engineInstance: Engine | null = null;
/** Once audio is known to be impossible, stop retrying on every press. */
let unavailable = false;
let contextFactory: AudioContextFactory | null = null;

/**
 * For tests only, as jsdom has no Web Audio. Resets the engine; `null`
 * restores the platform constructor.
 */
export function setAudioContextFactory(factory: AudioContextFactory | null): void {
  contextFactory = factory;
  engineInstance = null;
  unavailable = false;
}

function nativeFactory(): AudioContextFactory | null {
  if (typeof window === 'undefined') return null;
  const scope = window as typeof window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? scope.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;
  // The smallest buffer, as this runs on the keypad's press path.
  return () => new Ctor({ latencyHint: 'interactive' });
}

/**
 * 'ambient' mixes with the radio or a nav app instead of ducking or pausing
 * it. The trade-off is that it obeys the hardware silent switch, so a
 * silenced phone plays nothing, Failed included.
 */
function requestAmbientSession(): void {
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession) nav.audioSession.type = 'ambient';
  } catch {
    // Not supported here; the default session applies.
  }
}

/**
 * A `tanh` soft clipper after the limiter, whose attack lets the leading edge
 * of Saved overshoot 0dBFS and crackle. The 0.5 pre-gain maps the curve's
 * input domain to two units of headroom. Peaks land near -1dBFS.
 */
function ceiling(ctx: AudioContext, from: AudioNode): AudioNode {
  const points = 1024;
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i += 1) curve[i] = Math.tanh((i / (points - 1)) * 4 - 2);
  const pre = ctx.createGain();
  pre.gain.value = 0.5;
  const shaper = ctx.createWaveShaper();
  shaper.curve = curve;
  shaper.oversample = '2x';
  from.connect(pre);
  pre.connect(shaper);
  return shaper;
}

function makeNoise(ctx: AudioContext): AudioBuffer {
  const frames = Math.floor(ctx.sampleRate * NOISE_SECONDS);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * Built on first use and then reused. Resumes on every call, since a
 * backgrounded PWA can suspend the context again.
 */
function engine(): Engine | null {
  if (engineInstance) {
    resume(engineInstance.ctx);
    return engineInstance;
  }
  if (unavailable) return null;

  const create = contextFactory ?? nativeFactory();
  if (!create) {
    unavailable = true;
    return null;
  }

  try {
    const ctx = create();
    const master = ctx.createGain();
    master.gain.value = MASTER_LEVEL;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = LIMITER.threshold;
    compressor.ratio.value = LIMITER.ratio;
    compressor.knee.value = LIMITER.knee;
    compressor.attack.value = LIMITER.attack;
    compressor.release.value = LIMITER.release;
    const makeup = ctx.createGain();
    makeup.gain.value = MAKEUP_LEVEL;
    master.connect(compressor);
    compressor.connect(makeup);
    ceiling(ctx, makeup).connect(ctx.destination);
    engineInstance = { ctx, master, noise: makeNoise(ctx) };
    requestAmbientSession();
    resume(ctx);
    return engineInstance;
  } catch {
    // Blocked, or the tab is out of contexts.
    unavailable = true;
    return null;
  }
}

/** Not awaited: the sound is already scheduled either way. */
function resume(ctx: AudioContext): void {
  try {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch {
    // The sound is lost.
  }
}

interface ToneOptions {
  type?: OscillatorType;
  /** Peak gain before the master. */
  vol?: number;
  /** Seconds from attack to silence. */
  dur?: number;
  /** Attack, in seconds. */
  atk?: number;
  /** Glide the pitch to this frequency across `dur`. */
  to?: number;
  /** In cents. */
  detune?: number;
  /** A partial at this multiple of the fundamental. */
  partial?: number;
  partialVol?: number;
  /** Level multiplier: `VOICE_LEVEL` or `KEY_LEVEL`. */
  g?: number;
}

function tone(a: Engine, at: number, freq: number, o: ToneOptions = {}): void {
  const { type = 'sine', vol = 0.18, dur = 0.3, atk = 0.005, g = VOICE_LEVEL } = o;
  const osc = a.ctx.createOscillator();
  const gain = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, at + dur);
  if (o.detune) osc.detune.setValueAtTime(o.detune, at);
  // Exponential ramps cannot touch zero, hence the near-silent floor.
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol * g, at + atk);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(gain).connect(a.master);
  osc.start(at);
  // Nodes are one-shot: stopping releases them, so nothing accumulates.
  osc.stop(at + dur + 0.03);

  if (o.partial) {
    const upper = a.ctx.createOscillator();
    const upperGain = a.ctx.createGain();
    upper.type = 'triangle';
    upper.frequency.setValueAtTime(freq * o.partial, at);
    upperGain.gain.setValueAtTime(0.0001, at);
    upperGain.gain.exponentialRampToValueAtTime(vol * g * (o.partialVol ?? 0.35), at + atk);
    upperGain.gain.exponentialRampToValueAtTime(0.0001, at + dur * 0.65);
    upper.connect(upperGain).connect(a.master);
    upper.start(at);
    upper.stop(at + dur + 0.03);
  }
}

interface BurstOptions {
  filter?: BiquadFilterType;
  freq?: number;
  /** Sweep the filter to this frequency across `dur`. */
  to?: number;
  q?: number;
  vol?: number;
  dur?: number;
  /** Level multiplier: `VOICE_LEVEL` or `KEY_LEVEL`. */
  g?: number;
}

/** Filtered noise, which makes a click sound struck rather than beeped. */
function burst(a: Engine, at: number, o: BurstOptions = {}): void {
  const { filter = 'bandpass', freq = 1600, q = 1, vol = 0.05, dur = 0.05, g = VOICE_LEVEL } = o;
  const src = a.ctx.createBufferSource();
  const biquad = a.ctx.createBiquadFilter();
  const gain = a.ctx.createGain();
  src.buffer = a.noise;
  biquad.type = filter;
  biquad.frequency.setValueAtTime(freq, at);
  biquad.Q.value = q;
  if (o.to) biquad.frequency.exponentialRampToValueAtTime(o.to, at + dur);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(vol * g, at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  src.connect(biquad).connect(gain).connect(a.master);
  src.start(at);
  src.stop(at + dur + 0.03);
}

/**
 * Saved is warm, Failed is the only falling pair, Deleted is dark and short,
 * and the key sounds are barely there. Energy sits high in the spectrum
 * because car cabin noise masks the low end. Tune these in a moving car, not
 * at a desk.
 */
const VOICES: Record<SoundName, (a: Engine, at: number) => void> = {
  /** A wooden thud under a rising D5 to A5 pair. */
  saved(a, at) {
    tone(a, at, 210, { dur: 0.19, vol: 0.11, atk: 0.002, to: 150 });
    burst(a, at, { freq: 2400, q: 0.8, dur: 0.03, vol: 0.06 });
    tone(a, at + 0.02, 587, { dur: 0.3, vol: 0.17, partial: 2, partialVol: 0.5 });
    tone(a, at + 0.1, 880, { dur: 0.42, vol: 0.17, partial: 2, partialVol: 0.5 });
    tone(a, at + 0.19, 1319, { dur: 0.34, vol: 0.081, partial: 2, partialVol: 0.4 });
  },

  /**
   * A descending pair with a detuned beat. Sawtooth harmonics, not volume,
   * make it cut through without sounding like an alarm.
   */
  failed(a, at) {
    tone(a, at, 330, { type: 'sawtooth', dur: 0.3, vol: 0.11, partial: 2, partialVol: 0.22 });
    tone(a, at, 330, { type: 'triangle', dur: 0.3, vol: 0.1, detune: -14 });
    tone(a, at, 660, { type: 'triangle', dur: 0.26, vol: 0.05 });
    tone(a, at + 0.17, 247, {
      type: 'sawtooth',
      dur: 0.55,
      vol: 0.11,
      partial: 2,
      partialVol: 0.22,
    });
    tone(a, at + 0.17, 247, { type: 'triangle', dur: 0.55, vol: 0.1, detune: -16 });
    tone(a, at + 0.17, 494, { type: 'triangle', dur: 0.42, vol: 0.05 });
  },

  /** A falling noise sweep over a falling tone. */
  deleted(a, at) {
    burst(a, at, { filter: 'lowpass', freq: 2600, to: 400, q: 2, dur: 0.17, vol: 0.098 });
    tone(a, at, 420, { dur: 0.2, vol: 0.1, atk: 0.002, to: 180 });
  },

  /** Pitch is jittered by up to 8% per press so fast entry does not drone. */
  tick(a, at) {
    const jitter = 1 + (Math.random() * 0.16 - 0.08);
    burst(a, at, { freq: 2600 * jitter, q: 1.4, dur: 0.022, vol: 0.045, g: KEY_LEVEL });
    tone(a, at, 2000 * jitter, { dur: 0.02, vol: 0.02, atk: 0.001, g: KEY_LEVEL });
  },

  /** A falling tick, so a delete is audibly distinct from a digit. */
  backspace(a, at) {
    burst(a, at, {
      filter: 'lowpass',
      freq: 1600,
      to: 560,
      q: 1.2,
      dur: 0.06,
      vol: 0.05,
      g: KEY_LEVEL,
    });
    tone(a, at, 640, { dur: 0.07, vol: 0.05, atk: 0.001, to: 400, g: KEY_LEVEL });
  },
};

function isKeySound(name: SoundName): boolean {
  return name === 'tick' || name === 'backspace';
}

/** Synchronous, never throws, and silently does nothing on any failure. */
export function playSound(name: SoundName): void {
  try {
    const preferences = readPreferences();
    if (!preferences.sounds) return;
    if (isKeySound(name) && !preferences.keyClicks) return;

    const a = engine();
    if (!a) return;

    VOICES[name](a, a.ctx.currentTime);
  } catch {
    // A failed sound must never reach the caller and break a save.
  }
}
