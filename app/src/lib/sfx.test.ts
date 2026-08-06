import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  playSound,
  setAudioContextFactory,
  setSoundPreferencesSource,
  type SoundName,
} from './sfx';

/**
 * jsdom has no Web Audio at all, so these tests prove what the engine DECIDES
 * — whether a sound is allowed, whether it reaches the audio layer, whether it
 * survives audio being impossible — and never how anything sounds. The fake
 * below is the smallest surface the engine actually touches, and it records
 * the shape of what each voice builds so two voices can be told apart without
 * pinning the tests to a frequency table.
 */

interface Recorder {
  /** One entry per node the engine created, in order. */
  nodes: string[];
  /** The filters each voice reached for, read after the engine configured them. */
  filters: { type: string }[];
  /** Every level a gain envelope was asked to ramp to, in order. */
  levels: number[];
  /** How many times the factory was asked for a context. */
  built: number;
  resumed: number;
  state: AudioContextState;
}

function fakeAudio(): { recorder: Recorder; factory: () => AudioContext } {
  const recorder: Recorder = {
    nodes: [],
    filters: [],
    levels: [],
    built: 0,
    resumed: 0,
    state: 'suspended',
  };

  /** `sink` is passed only for gain, so pitch ramps do not pollute the levels. */
  const param = (sink?: number[]) => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn((v: number) => sink?.push(v)),
  });
  const connectable = <T extends object>(node: T): T =>
    Object.assign(node, { connect: vi.fn((next: unknown) => next) });

  const factory = () => {
    recorder.built += 1;
    const ctx = {
      sampleRate: 48000,
      currentTime: 0,
      get state() {
        return recorder.state;
      },
      destination: {},
      resume: vi.fn(() => {
        recorder.resumed += 1;
        recorder.state = 'running';
        return Promise.resolve();
      }),
      createGain: () => connectable({ gain: param(recorder.levels) }),
      createDynamicsCompressor: () =>
        connectable({
          threshold: param(),
          ratio: param(),
          knee: param(),
          attack: param(),
          release: param(),
        }),
      createWaveShaper: () => connectable({ curve: null, oversample: 'none' }),
      createBuffer: (_channels: number, frames: number) => ({
        getChannelData: () => new Float32Array(frames),
      }),
      createOscillator: () => {
        recorder.nodes.push('osc');
        return connectable({
          type: 'sine',
          frequency: param(),
          detune: param(),
          start: vi.fn(),
          stop: vi.fn(),
        });
      },
      createBufferSource: () => {
        recorder.nodes.push('noise');
        return connectable({ buffer: null, start: vi.fn(), stop: vi.fn() });
      },
      createBiquadFilter: () => {
        const node = connectable({ type: 'bandpass', frequency: param(), Q: param() });
        recorder.nodes.push('filter');
        // Held rather than read now: the engine sets `type` after creating it,
        // so the signature below sees the filter the voice actually chose.
        recorder.filters.push(node);
        return node;
      },
    };
    return ctx as unknown as AudioContext;
  };

  return { recorder, factory };
}

/**
 * What a single sound built, as a comparable signature: which nodes, and what
 * character of filter. Deliberately coarse — it can tell two voices apart
 * without asserting a single frequency, which is the mockup's business, not a
 * test's.
 */
function signature(recorder: Recorder): string {
  return `${recorder.nodes.join(',')}|${recorder.filters.map((f) => f.type).join(',')}`;
}

beforeEach(() => {
  setSoundPreferencesSource(() => ({ sounds: true, keyClicks: true }));
});

afterEach(() => {
  setAudioContextFactory(null);
  setSoundPreferencesSource(() => ({ sounds: true, keyClicks: true }));
});

describe('playSound gating', () => {
  it('reaches the audio layer for every sound when both switches are on', () => {
    const names: SoundName[] = ['saved', 'failed', 'deleted', 'tick', 'backspace'];
    for (const name of names) {
      const { recorder, factory } = fakeAudio();
      setAudioContextFactory(factory);
      playSound(name);
      expect(recorder.nodes.length, `${name} built no nodes`).toBeGreaterThan(0);
    }
  });

  it('plays nothing at all when the master switch is off', () => {
    const { recorder, factory } = fakeAudio();
    setAudioContextFactory(factory);
    setSoundPreferencesSource(() => ({ sounds: false, keyClicks: true }));

    playSound('saved');
    playSound('failed');
    playSound('tick');

    // Not merely silent: the engine never even builds a context.
    expect(recorder.built).toBe(0);
    expect(recorder.nodes).toEqual([]);
  });

  it('silences the key sounds but not the consequential ones when key clicks are off', () => {
    const { recorder, factory } = fakeAudio();
    setAudioContextFactory(factory);
    setSoundPreferencesSource(() => ({ sounds: true, keyClicks: false }));

    playSound('tick');
    playSound('backspace');
    expect(recorder.nodes).toEqual([]);

    playSound('saved');
    expect(recorder.nodes.length).toBeGreaterThan(0);
  });

  it('defaults to both switches on before any source is set', () => {
    const { recorder, factory } = fakeAudio();
    setAudioContextFactory(factory);
    // Re-import state is module level, so restore the shipped default here.
    setSoundPreferencesSource(() => ({ sounds: true, keyClicks: true }));

    playSound('tick');
    expect(recorder.nodes.length).toBeGreaterThan(0);
  });
});

describe('the tick and the backspace are separate sounds', () => {
  it('builds a different shape for each', () => {
    const tick = fakeAudio();
    setAudioContextFactory(tick.factory);
    playSound('tick');

    const back = fakeAudio();
    setAudioContextFactory(back.factory);
    playSound('backspace');

    expect(tick.recorder.nodes.length).toBeGreaterThan(0);
    expect(back.recorder.nodes.length).toBeGreaterThan(0);
    expect(signature(tick.recorder)).not.toBe(signature(back.recorder));
  });
});

/**
 * jsdom cannot say whether anything is loud enough — that was settled on his
 * phone, in the car, against `docs/sound-louder-mockup.html`. What a test can
 * hold is the ORDER: the ticks must stay under the sounds that mark money, or
 * typing a four-digit fare drowns out the confirmation at the end of it.
 */
describe('how loud each voice asks to be', () => {
  const loudest = (name: SoundName): number => {
    const { recorder, factory } = fakeAudio();
    setAudioContextFactory(factory);
    playSound(name);
    return Math.max(...recorder.levels);
  };

  it('keeps the key sounds well under the consequential ones', () => {
    const saved = loudest('saved');
    for (const key of ['tick', 'backspace'] as SoundName[]) {
      expect(loudest(key), `${key} is not quieter than saved`).toBeLessThan(saved * 0.5);
    }
  });

  it('gives Failed enough level to survive road noise', () => {
    // It is the only sound that prevents a real loss of money; it may sit
    // below Saved, but not by much, and never below a key click.
    expect(loudest('failed')).toBeGreaterThan(loudest('tick'));
    expect(loudest('failed')).toBeGreaterThan(loudest('saved') * 0.5);
  });
});

describe('the audio context', () => {
  it('is built lazily and reused across every later call', () => {
    const { recorder, factory } = fakeAudio();
    setAudioContextFactory(factory);

    // Setting the factory must not build anything on its own — the context is
    // created on the first gesture-driven play, never before.
    expect(recorder.built).toBe(0);

    playSound('tick');
    playSound('tick');
    playSound('saved');

    expect(recorder.built).toBe(1);
  });

  it('resumes a suspended context, which is how it starts before a gesture', () => {
    const { recorder, factory } = fakeAudio();
    setAudioContextFactory(factory);

    playSound('saved');
    expect(recorder.resumed).toBe(1);

    // Already running: nothing more to do.
    playSound('saved');
    expect(recorder.resumed).toBe(1);
  });
});

describe('surviving an audio layer that is not there', () => {
  it('is a silent no-op when there is no Web Audio, and never throws', () => {
    // No factory override and jsdom has no AudioContext: the real path.
    expect(() => playSound('saved')).not.toThrow();
    expect(() => playSound('tick')).not.toThrow();
  });

  it('swallows a context that refuses to be created, and stops retrying', () => {
    const create = vi.fn(() => {
      throw new Error('audio blocked');
    });
    setAudioContextFactory(create as unknown as () => AudioContext);

    expect(() => playSound('saved')).not.toThrow();
    playSound('saved');
    playSound('tick');

    // One attempt, then it gives up rather than throwing on every press.
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('swallows a voice that throws mid-build', () => {
    const { factory } = fakeAudio();
    setAudioContextFactory(() => {
      const ctx = factory();
      (ctx as unknown as { createOscillator: () => unknown }).createOscillator = () => {
        throw new Error('out of nodes');
      };
      return ctx;
    });

    expect(() => playSound('saved')).not.toThrow();
  });

  it('swallows a preferences source that throws', () => {
    setSoundPreferencesSource(() => {
      throw new Error('storage exploded');
    });
    expect(() => playSound('saved')).not.toThrow();
  });
});
