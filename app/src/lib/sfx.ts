/**
 * The sound engine: the one place in the app that owns Web Audio.
 *
 * Five voices, ranked by the stakes of the thing they mark — Saved, Failed,
 * Deleted, and the two quiet ones under the keys, Tick and Backspace. Nothing
 * else in the app makes a noise, and that silence is deliberate: it is what
 * keeps these five meaning something (see SOUND_PLAN.md, "What stays silent").
 *
 * Every sound is SYNTHESISED here from oscillators, one noise buffer and gain
 * envelopes. There is no `.mp3`, no `.wav` and no asset — so there is nothing
 * for the service worker to cache, nothing to download, nothing that can fail
 * to load, and the feature works offline by construction.
 *
 * Three rules shape the code more than the sound does:
 *
 * 1. **A sound must never break a save.** `playSound` swallows everything. A
 *    thrown, blocked or exhausted `AudioContext` costs a noise, never a fare.
 * 2. **A sound must never delay a press.** Nothing here awaits, allocates
 *    lazily on a hot path beyond a handful of nodes, or gates a render. It
 *    hangs off the pointer event the caller already handles.
 * 3. **The context is created on a user gesture, never at module load.**
 *    Safari and standalone PWAs refuse audio otherwise, and an eagerly created
 *    context also costs battery. Importing this module does nothing at all;
 *    the first `playSound` call builds the context and every later call reuses
 *    it for the life of the app.
 *
 * Preferences live elsewhere and reach the engine through
 * `setSoundPreferencesSource` — the seam Phase 2 fills from `localStorage`.
 * Until it does, everything defaults to on.
 */

/** The five voices. Callers ask for a sound by name and never touch Web Audio. */
export type SoundName = 'saved' | 'failed' | 'deleted' | 'tick' | 'backspace';

/**
 * What the driver has switched on. `sounds` is the master — off means off,
 * including for Failed, with no "but this one matters" exception. `keyClicks`
 * governs only the two quiet ones, because the tick is the taste call and the
 * one most likely to come back as "turn that off".
 */
export interface SoundPreferences {
  sounds: boolean;
  keyClicks: boolean;
}

/** Both on: he asked for this, so it works the first time he presses a key. */
const DEFAULT_PREFERENCES: SoundPreferences = { sounds: true, keyClicks: true };

/**
 * Where the engine reads the switches. Phase 2 replaces this with a read of
 * the stored, device-local flags; the default keeps Phase 1 audible on its own.
 */
let readPreferences: () => SoundPreferences = () => DEFAULT_PREFERENCES;

/**
 * The preference seam. Called once at boot by whoever owns the stored flags,
 * with a cheap synchronous read — it runs on every press.
 */
export function setSoundPreferencesSource(read: () => SoundPreferences): void {
  readPreferences = read;
}

/**
 * How loud, in four numbers.
 *
 * The first cut of this file was deliberately quiet, on the theory that a
 * sound which startles a driver is worse than one he turns up. He drove with
 * it and the verdict was the other way round: at 40mph with the radio on, the
 * sounds were simply not there. `docs/sound-louder-mockup.html` is the bench
 * that fixed it — it renders these voices offline and measures them — and the
 * numbers below are its top rung, the one he chose.
 *
 * Measured against the first cut: Saved and Deleted gain about 15dB RMS,
 * Failed about 12dB, and the two key sounds about 9dB. The ticks rise least on
 * purpose: four of them fire per fare, and matching them to Saved turns typing
 * an amount into a machine gun.
 */
const MASTER_LEVEL = 1.0;

/** Multiplier on every voice's own gain. See `KEY_LEVEL` for the exception. */
const VOICE_LEVEL = 2.8;

/** The tick and the backspace, which are meant to stay under everything else. */
const KEY_LEVEL = 1.6;

/**
 * Gain applied AFTER the limiter, where there is headroom to reclaim. This is
 * most of the loudness: the master gain alone tops out at 1.0, which was only
 * ~4dB above where this file started.
 */
const MAKEUP_LEVEL = 1.8;

/**
 * The dynamics stage, as a LIMITER rather than a compressor.
 *
 * It is here to stop a pile-up (a fast fare, then Add, then a delete) clipping
 * — and it still does. What it must not do is what the Web Audio defaults do:
 * threshold -24dB with a ratio of 12:1 squashes every peak of every sound all
 * the time, which is the single biggest reason the first cut was inaudible.
 */
const LIMITER = { threshold: -4, ratio: 3, knee: 3, attack: 0.002, release: 0.18 };

/** 0.4s of white noise, looped by nothing — every burst is shorter than this. */
const NOISE_SECONDS = 0.4;

/** The context plus the two things every voice needs from it. */
interface Engine {
  ctx: AudioContext;
  master: GainNode;
  noise: AudioBuffer;
}

type AudioContextFactory = () => AudioContext;

let engineInstance: Engine | null = null;
/** Sticky: once audio is known to be impossible, stop retrying on every press. */
let unavailable = false;
/** Test seam — see `setAudioContextFactory`. */
let contextFactory: AudioContextFactory | null = null;

/**
 * Replaces the constructor the engine builds its context with, and resets the
 * engine so the next call rebuilds. **Test seam only** — jsdom has no Web
 * Audio, so tests stub this rather than trying to make a headless browser make
 * a noise. Passing `null` restores the platform constructor.
 */
export function setAudioContextFactory(factory: AudioContextFactory | null): void {
  contextFactory = factory;
  engineInstance = null;
  unavailable = false;
}

/** The platform's constructor, or null where there is no Web Audio at all. */
function nativeFactory(): AudioContextFactory | null {
  if (typeof window === 'undefined') return null;
  const scope = window as typeof window & { webkitAudioContext?: typeof AudioContext };
  const Ctor = window.AudioContext ?? scope.webkitAudioContext;
  if (typeof Ctor !== 'function') return null;
  // 'interactive' asks the platform for the smallest buffer it will give us:
  // this runs on the keypad's press path, where latency is the whole point.
  return () => new Ctor({ latencyHint: 'interactive' });
}

/**
 * Asks for an ambient audio session where the browser supports one.
 *
 * He drives with the radio or a nav app playing. 'ambient' is the category
 * that MIXES with other audio instead of ducking, pausing or interrupting it,
 * and getting that wrong kills the feature on day one. The cost of the choice
 * is that an ambient session also obeys the hardware silent switch, so on a
 * silenced phone nothing here is heard at all — including Saved and Failed.
 * That trade is deliberate, and Phase 5 puts it in front of the driver on his
 * own phone, because only he can say which way it should fall.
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
 * The last node before the speaker: a soft ceiling nothing can get past.
 *
 * A limiter with a real attack always lets the first millisecond of a
 * transient through, and at these levels the leading edge of Saved overshoots
 * 0dBFS — which the destination hard-clips into an audible crackle. A `tanh`
 * curve is unity-gain for everything quiet and rolls off only the last few dB,
 * so the sounds stay as loud as he asked for and still cannot clip. The 0.5
 * pre-gain halves the signal so the curve's ±1 input domain spans ±2 of
 * headroom; measured output peaks land around -1dBFS.
 *
 * Returns the node to connect onward, so the caller reads as one chain.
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

/** One buffer of white noise, the physical half of every click and sweep. */
function makeNoise(ctx: AudioContext): AudioBuffer {
  const frames = Math.floor(ctx.sampleRate * NOISE_SECONDS);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * The single context, built on first use and reused forever after. Also nudges
 * a suspended context awake: browsers start it suspended until a gesture, and
 * a backgrounded PWA can suspend it again later.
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
    // Everything routes through one limiter, so no pile-up of overlapping
    // sounds (a fast fare, then Add, then a delete) can ever clip.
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
    // No context to be had (blocked, or the tab is out of them). Give up for
    // good rather than throwing on every press for the rest of the session.
    unavailable = true;
    return null;
  }
}

/** Resume without awaiting: the sound is scheduled either way, or it is lost. */
function resume(ctx: AudioContext): void {
  try {
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch {
    // Nothing to do — the sound simply will not be heard.
  }
}

/** Options for one struck voice: fast attack, exponential decay. */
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
  /** Cents of detune, for the beating in Failed. */
  detune?: number;
  /** A partial at this multiple of the fundamental, for body. */
  partial?: number;
  partialVol?: number;
  /** Which loudness this voice scales with — `KEY_LEVEL` for the quiet two. */
  g?: number;
}

/** One struck tone: a plucked envelope on an oscillator, optionally with a partial. */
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

/** Options for a filtered noise burst — the physical half of a click or a sweep. */
interface BurstOptions {
  filter?: BiquadFilterType;
  freq?: number;
  /** Sweep the filter to this frequency across `dur`. */
  to?: number;
  q?: number;
  vol?: number;
  dur?: number;
  /** Which loudness this voice scales with — `KEY_LEVEL` for the quiet two. */
  g?: number;
}

/** A short band of noise: what makes a click sound struck rather than beeped. */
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
 * The five voices, ported from the approved mockup
 * (`docs/sound-consequence-mockup.html`) and then re-voiced upward by
 * `docs/sound-louder-mockup.html`. The numbers are a starting point and the
 * ear is the contract: what matters is that Saved is the warm one, Failed is
 * the only falling pair and cannot be mistaken for it, Deleted is dark and
 * short, and the two key sounds are barely there.
 *
 * The re-voicing is the half of "louder" that a gain knob cannot buy. A car
 * cabin is a low-frequency masker: engine and tyre noise sit right on top of
 * the 150Hz thud these sounds were built around, and barely touch 2kHz. So
 * every voice below has had energy moved UP the spectrum — the fundamentals
 * lifted, the partials brought forward — which costs nothing on a meter and
 * is most of what he actually gains. Judged on his phone, in the cradle,
 * moving; a desk is not a valid test for any of these numbers.
 */
const VOICES: Record<SoundName, (a: Engine, at: number) => void> = {
  /**
   * SAVED — the signature. A wooden thud (the card machine's chunk) under a
   * rising D5→A5 pair that resolves. The only sound in the app with warmth.
   * The thud used to sit at 150Hz, exactly where the cabin eats it; at 210Hz
   * it survives the drive, and the upper partials carry the rest.
   */
  saved(a, at) {
    tone(a, at, 210, { dur: 0.19, vol: 0.11, atk: 0.002, to: 150 });
    burst(a, at, { freq: 2400, q: 0.8, dur: 0.03, vol: 0.06 });
    tone(a, at + 0.02, 587, { dur: 0.3, vol: 0.17, partial: 2, partialVol: 0.5 });
    tone(a, at + 0.1, 880, { dur: 0.42, vol: 0.17, partial: 2, partialVol: 0.5 });
    tone(a, at + 0.19, 1319, { dur: 0.34, vol: 0.081, partial: 2, partialVol: 0.4 });
  },

  /**
   * FAILED — the warning, and the only sound here that prevents a real loss of
   * money. The only DESCENDING pair, and the only one with a beat in it (two
   * voices a few cents apart). Low and slow, never a shrill alarm: he is at
   * the wheel, possibly with a passenger in the back.
   *
   * Cutting through without shouting is done with harmonics, not volume: the
   * lead voice is a sawtooth rather than a triangle and an octave sits above
   * each note, so it is quieter than before on paper and far harder to miss.
   */
  failed(a, at) {
    tone(a, at, 330, { type: 'sawtooth', dur: 0.3, vol: 0.11, partial: 2, partialVol: 0.22 });
    tone(a, at, 330, { type: 'triangle', dur: 0.3, vol: 0.1, detune: -14 });
    tone(a, at, 660, { type: 'triangle', dur: 0.26, vol: 0.05 });
    tone(a, at + 0.17, 247, { type: 'sawtooth', dur: 0.55, vol: 0.11, partial: 2, partialVol: 0.22 });
    tone(a, at + 0.17, 247, { type: 'triangle', dur: 0.55, vol: 0.1, detune: -16 });
    tone(a, at + 0.17, 494, { type: 'triangle', dur: 0.42, vol: 0.05 });
  },

  /**
   * DELETED — something sliding away. A downward noise sweep with a falling
   * body under it, darker than everything else and over quickly. A mis-tap
   * announces itself rather than vanishing. The sweep now starts higher and
   * lands higher, so the whole gesture happens above the road.
   */
  deleted(a, at) {
    burst(a, at, { filter: 'lowpass', freq: 2600, to: 400, q: 2, dur: 0.17, vol: 0.098 });
    tone(a, at, 420, { dur: 0.2, vol: 0.1, atk: 0.002, to: 180 });
  },

  /**
   * TICK — the texture, and still the quietest thing in the app. A few
   * milliseconds of bandpassed noise with a whisper of tone, pitched ±8% at
   * random per press so a four-digit fare does not machine-gun. It rises with
   * `KEY_LEVEL`, well under everything above it.
   */
  tick(a, at) {
    const jitter = 1 + (Math.random() * 0.16 - 0.08);
    burst(a, at, { freq: 2600 * jitter, q: 1.4, dur: 0.022, vol: 0.045, g: KEY_LEVEL });
    tone(a, at, 2000 * jitter, { dur: 0.02, vol: 0.02, atk: 0.001, g: KEY_LEVEL });
  },

  /**
   * BACKSPACE — the tick's family, falling instead of flat. It exists because
   * mistaking a delete for a digit is an error he cannot see while driving.
   */
  backspace(a, at) {
    burst(a, at, { filter: 'lowpass', freq: 1600, to: 560, q: 1.2, dur: 0.06, vol: 0.05, g: KEY_LEVEL });
    tone(a, at, 640, { dur: 0.07, vol: 0.05, atk: 0.001, to: 400, g: KEY_LEVEL });
  },
};

/** True when this sound is one of the two the Key clicks switch governs. */
function isKeySound(name: SoundName): boolean {
  return name === 'tick' || name === 'backspace';
}

/**
 * Play one sound, if the driver's switches allow it and audio is available.
 *
 * Synchronous, and a no-op in every failure case: switched off, no Web Audio,
 * a context that will not start, a voice that throws. It never returns a
 * promise and never throws, so a caller can put it beside a write without
 * thinking about it.
 */
export function playSound(name: SoundName): void {
  try {
    const preferences = readPreferences();
    if (!preferences.sounds) return;
    if (isKeySound(name) && !preferences.keyClicks) return;

    const a = engine();
    if (!a) return;

    VOICES[name](a, a.ctx.currentTime);
  } catch {
    // Losing a fare because a noise failed would be the worst outcome in this
    // feature by a wide margin. Nothing in here reaches the caller.
  }
}
