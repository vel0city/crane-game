import { TUNES, compileTune } from './tunes.js';

const STORAGE_KEY = 'crane-game:muted';
const LOOKAHEAD = 0.35;
const midiToHz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/**
 * Music and sound effects, all synthesised in the browser: no audio files.
 * Every method is safe to call at any time. Until unlock() has run inside a
 * click or key press, browsers keep audio off and effects do nothing.
 */
export function createFestiveAudio({ musicVolume = 0.32, effectsVolume = 0.7 } = {}) {
  let context = null;
  let out;
  let motor = null;
  let muted = readMuted();
  let wantsMusic = false;
  let timer = 0;
  let trackIndex = 0;
  let song = null;
  const listeners = new Set();
  const notify = () => listeners.forEach((listener) => listener());

  function build() {
    context = new (window.AudioContext ?? window.webkitAudioContext)();
    const gain = (value, to) => {
      const node = context.createGain();
      node.gain.value = value;
      node.connect(to);
      return node;
    };
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 8;
    limiter.connect(context.destination);
    const master = gain(muted ? 0 : 1, limiter);
    const effects = gain(effectsVolume, master);
    const reverb = context.createConvolver();
    reverb.buffer = impulse(1.8);
    reverb.connect(gain(0.35, master));
    out = { master, effects, reverb, duck: null, music: null, noise: noiseBuffer(1) };
    out.duck = gain(1, master);
    out.duck.connect(reverb);
    newMusicBus();
    document.addEventListener('visibilitychange', onVisibility);
  }

  /** Each start of the music gets its own bus, so stopping can fade it out. */
  function newMusicBus() {
    out.music = context.createGain();
    out.music.gain.value = musicVolume;
    out.music.connect(out.duck);
  }

  function onVisibility() {
    if (document.hidden) context.suspend();
    else context.resume();
  }

  function noiseBuffer(seconds) {
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function impulse(seconds) {
    const buffer = context.createBuffer(2, context.sampleRate * seconds, context.sampleRate);
    for (const channel of [0, 1]) {
      const data = buffer.getChannelData(channel);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3.5;
    }
    return buffer;
  }

  /** An oscillator with a quick attack and an exponential decay. */
  function tone(to, { at = context.currentTime, type = 'sine', from, slideTo, duration, volume = 0.3, attack = 0.004 }) {
    const osc = context.createOscillator();
    const env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + duration);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(volume, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(env).connect(to);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  function noise(to, { at = context.currentTime, filter = 'bandpass', frequency, slideTo, q = 1, duration, volume = 0.3, attack = 0.002 }) {
    const source = context.createBufferSource();
    const shape = context.createBiquadFilter();
    const env = context.createGain();
    source.buffer = out.noise;
    source.loop = true;
    shape.type = filter;
    shape.Q.value = q;
    shape.frequency.setValueAtTime(frequency, at);
    if (slideTo) shape.frequency.exponentialRampToValueAtTime(slideTo, at + duration);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(volume, at + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(shape).connect(env).connect(to);
    source.start(at, Math.random() * 0.5);
    source.stop(at + duration + 0.02);
  }

  /** A small bell: a pure tone with quieter, faster-fading overtones. */
  function bell(to, midi, at, duration, volume) {
    const hz = midiToHz(midi);
    tone(to, { at, from: hz, duration, volume });
    tone(to, { at, from: hz * 2.0, duration: duration * 0.6, volume: volume * 0.35 });
    tone(to, { at, from: hz * 4.07, duration: duration * 0.25, volume: volume * 0.2 });
  }

  function sleighBells(to, at, volume) {
    for (const frequency of [6200, 8300]) noise(to, { at, frequency, q: 9, duration: 0.09, volume });
  }

  function playEvent(event, at, beat) {
    const to = out.music;
    if (event.type === 'melody') bell(to, event.midi, at, Math.max(0.5, event.beats * beat * 1.5), 0.42);
    else if (event.type === 'bass') tone(to, { at, type: 'triangle', from: midiToHz(event.midi), duration: event.beats * beat, volume: 0.42, attack: 0.012 });
    else if (event.type === 'chord') for (const midi of event.midi) tone(to, { at, type: 'triangle', from: midiToHz(midi), duration: event.beats * beat, volume: 0.09, attack: 0.01 });
    else sleighBells(to, at, event.strong ? 0.3 : 0.13);
  }

  function schedule() {
    if (!song) {
      const tune = TUNES[trackIndex];
      song = { ...compileTune(tune), beat: 60 / tune.bpm, start: context.currentTime + 0.1, next: 0 };
      notify();
    }
    const horizon = context.currentTime + LOOKAHEAD;
    while (song.next < song.events.length) {
      const event = song.events[song.next];
      const at = song.start + event.beat * song.beat;
      if (at > horizon) return;
      // After a stall, skip what was missed instead of playing it all at once.
      if (at > context.currentTime - 0.05) playEvent(event, Math.max(at, context.currentTime), song.beat);
      song.next++;
    }
    if (context.currentTime > song.start + (song.length + 2) * song.beat) {
      trackIndex = (trackIndex + 1) % TUNES.length;
      song = null;
    }
  }

  function startMusic() {
    if (timer || !context) return;
    timer = window.setInterval(schedule, 90);
    schedule();
  }

  function haltMusic() {
    window.clearInterval(timer);
    timer = 0;
    song = null;
    if (!context) return;
    const old = out.music;
    old.gain.setTargetAtTime(0, context.currentTime, 0.08);
    window.setTimeout(() => old.disconnect(), 600);
    newMusicBus();
  }

  /** Dip the music so that a jingle stands out. */
  function duckMusic(seconds) {
    const { gain } = out.duck;
    const now = context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0.22, now, 0.04);
    gain.setTargetAtTime(1, now + seconds, 0.35);
  }

  function stopMotor() {
    if (!motor) return;
    const { gain, sources } = motor;
    motor = null;
    const now = context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.04);
    for (const source of sources) source.stop(now + 0.3);
  }

  /** Wraps an effect so that it does nothing before unlock() or while muted. */
  const effect = (play) => () => {
    if (context?.state === 'running' && !muted) play(context.currentTime, out.effects);
  };

  const api = {
    /** Call from the first click or key press. Calling it again does no harm. */
    async unlock() {
      if (!context) build();
      if (context.state !== 'running') await context.resume();
      if (wantsMusic) startMusic();
    },

    playMusic() {
      wantsMusic = true;
      startMusic();
      notify();
    },
    stopMusic() {
      wantsMusic = false;
      haltMusic();
      notify();
    },
    nextTrack() {
      trackIndex = (trackIndex + 1) % TUNES.length;
      if (timer) {
        haltMusic();
        startMusic();
      }
      notify();
    },
    get track() {
      return TUNES[trackIndex];
    },

    get muted() {
      return muted;
    },
    /** The choice is remembered for the next visit. */
    setMuted(value) {
      muted = Boolean(value);
      try {
        localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
      } catch {
        // Private windows can refuse storage. Muting still works for this visit.
      }
      if (context) {
        if (muted) stopMotor();
        out.master.gain.cancelScheduledValues(context.currentTime);
        out.master.gain.setTargetAtTime(muted ? 0 : 1, context.currentTime, 0.02);
      }
      notify();
    },
    toggleMuted() {
      api.setMuted(!muted);
    },
    /** Calls listener after a mute, music or track change. Returns an unsubscribe function. */
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** Gantry hum. Safe to call every frame while the claw moves. */
    motorStart: effect((now, to) => {
      if (motor) return;
      const gain = context.createGain();
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      gain.gain.setValueAtTime(0, now);
      gain.gain.setTargetAtTime(0.13, now, 0.05);
      const sources = [['sawtooth', 82], ['square', 123.5], ['sine', 11]].map(([type, hz]) => {
        const osc = context.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(hz * 0.7, now);
        osc.frequency.exponentialRampToValueAtTime(hz, now + 0.18);
        osc.start(now);
        return osc;
      });
      // The slow third oscillator wobbles the pitch, like a worn gear.
      const wobble = context.createGain();
      wobble.gain.value = 4;
      sources[2].connect(wobble).connect(sources[0].frequency);
      sources[0].connect(filter);
      sources[1].connect(filter);
      filter.connect(gain).connect(to);
      motor = { gain, sources };
    }),
    motorStop: stopMotor,

    /** The claw starts down: a falling slide whistle. */
    drop: effect((now, to) => {
      tone(to, { from: 980, slideTo: 210, duration: 0.95, volume: 0.24, attack: 0.03 });
      noise(to, { frequency: 1400, slideTo: 300, duration: 0.95, volume: 0.09, attack: 0.05 });
    }),
    /** The fingers close: two metal clacks. */
    grab: effect((now, to) => {
      for (const delay of [0, 0.075]) {
        noise(to, { at: now + delay, frequency: 2600, q: 5, duration: 0.07, volume: 0.9 });
        tone(to, { at: now + delay, type: 'square', from: 1480, slideTo: 720, duration: 0.05, volume: 0.13 });
      }
      tone(to, { at: now + 0.075, from: 170, slideTo: 70, duration: 0.14, volume: 0.5 });
    }),
    /** The claw rises: a winch clicking faster and higher. */
    lift: effect((now, to) => {
      for (let i = 0; i < 11; i++) {
        tone(to, { at: now + i * 0.085, type: 'triangle', from: 240 + i * 38, duration: 0.07, volume: 0.24 });
      }
    }),
    /** The prize slips out of the claw. */
    slip: effect((now, to) => {
      tone(to, { from: 720, slideTo: 170, duration: 0.42, volume: 0.34 });
      tone(to, { at: now + 0.44, from: 130, slideTo: 60, duration: 0.2, volume: 0.55 });
    }),
    /** The claw opens over the chute. */
    release: effect((now, to) => {
      noise(to, { frequency: 3000, q: 4, duration: 0.06, volume: 0.6 });
      tone(to, { from: 520, slideTo: 880, duration: 0.09, volume: 0.2 });
    }),
    /** A credit or a new turn. */
    coin: effect((now, to) => {
      bell(to, 83, now, 0.18, 0.26);
      bell(to, 88, now + 0.08, 0.6, 0.3);
    }),
    /** A prize is won: a bell fanfare with sleigh bells. */
    win: effect((now, to) => {
      duckMusic(1.9);
      [67, 72, 76, 79, 76, 79, 84].forEach((midi, i) => bell(to, midi + 12, now + i * 0.12, i === 6 ? 1.5 : 0.4, 0.34));
      for (const midi of [60, 64, 67, 72]) tone(to, { at: now + 0.72, type: 'triangle', from: midiToHz(midi), duration: 1.3, volume: 0.15 });
      for (let i = 0; i < 14; i++) sleighBells(to, now + i * 0.12, 0.3);
    }),
    /** Nothing won: a short, kind womp. */
    lose: effect((now, to) => {
      duckMusic(1.2);
      [58, 57, 56, 51].forEach((midi, i) => {
        tone(to, { at: now + i * 0.2, type: 'triangle', from: midiToHz(midi), slideTo: midiToHz(midi - 0.7), duration: i === 3 ? 0.7 : 0.22, volume: 0.42, attack: 0.02 });
      });
    }),

    dispose() {
      haltMusic();
      listeners.clear();
      document.removeEventListener('visibilitychange', onVisibility);
      context?.close();
      context = null;
      motor = null;
    },
  };
  return api;
}

function readMuted() {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}
