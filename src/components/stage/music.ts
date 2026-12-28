import { PAID_AT, RUNTIME, WEEK_AT } from "./beats";

/*
 * The film's music, played by a music box that is made here out of sine waves. Every note has
 * its second, so sound and picture stay together, and a render can write it to a file.
 */

type Voice = "box" | "bass" | "drum" | "shake" | "coin" | "tick" | "wind" | "rain" | "snip";
type Note = { at: number; voice: Voice; pitch?: number; gain: number; length?: number };

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const HOME = 74;
/** 1 is the home note, 8 the one an octave up; 0 and below go down. */
const pitchOf = (degree: number, scale = MAJOR, root = HOME) => {
  const i = degree - 1;
  return root + 12 * Math.floor(i / 7) + scale[((i % 7) + 7) % 7]!;
};

function compose(): Note[] {
  const notes: Note[] = [];
  const add = (at: number, voice: Voice, gain: number, pitch?: number, length?: number) =>
    notes.push({
      at,
      voice,
      gain,
      ...(pitch === undefined ? {} : { pitch }),
      ...(length === undefined ? {} : { length }),
    });
  /** A tune as scale steps, "." is a rest. */
  const tune = (at: number, step: number, line: string, gain = 0.3, scale = MAJOR, root = HOME) =>
    line
      .split(/[\s|]+/)
      .filter(Boolean)
      .forEach((n, i) => {
        if (n !== ".") add(at + i * step, "box", gain, pitchOf(Number(n), scale, root));
      });
  const bass = (at: number, step: number, line: string, gain = 0.34, scale = MAJOR) =>
    line.split(/\s+/).forEach((n, i) => {
      if (n !== ".") add(at + i * step, "bass", gain, pitchOf(Number(n), scale, HOME - 24));
    });
  const pulse = (from: number, to: number, step: number, gain = 0.4) => {
    for (let at = from, i = 0; at < to - 0.01; at += step, i++) {
      if (i % 4 === 0 || i % 8 === 3 || i % 8 === 6) add(at, "drum", gain * (i % 4 ? 0.6 : 1), 48);
      else add(at, "shake", gain * 0.22);
    }
  };
  const letters = (at: number, gap: number) =>
    [1, 3, 5, 6, 8, 10].forEach((d, i) => add(at + i * gap, "box", 0.3, pitchOf(d)));

  // Curtain up, one note for every letter that drops in.
  add(0.5, "wind", 0.16, undefined, 2.4);
  letters(1.95, 0.13);
  tune(3, 0.25, "5 . 3 5 | 6 5 3 . | 2 . 3 5 | 3 . . . | 5 . 6 8 | 6 5");
  bass(3, 0.5, "1 . 5 . -1 . 5 . 1 . 4 .");

  // The strings: minor, halting, then a slip.
  add(7.7, "wind", 0.2, undefined, 1.5);
  tune(9.5, 0.25, "6 . . 3 | . 6 . 7 | 8 . . 7 | . 5 . . | 6 . . 3", 0.26, MAJOR, HOME - 12);
  bass(9.5, 1, "-1 . -4 . -1", 0.4);
  [13, 11, 10, 8, 7, 5, 3].forEach((d, i) =>
    add(14.4 + i * 0.07, "box", 0.22, pitchOf(d, MINOR, HOME - 3)),
  );
  tune(15.5, 0.25, "6 . . 3 | . 6 . 5 | 6 .", 0.24, MAJOR, HOME - 12);
  bass(15.5, 1, "-4 . -1", 0.4);

  // Snip. Then the key goes round, and the works take over.
  add(18.02, "snip", 0.7);
  add(18.4, "drum", 0.8, 41);
  add(18.2, "wind", 0.18, undefined, 1.4);
  tune(19.6, 0.5, "1 5 3", 0.2);
  for (let i = 0; i < 12; i++) {
    add(21.1 + i * 0.25, "tick", 0.5);
    add(
      21.1 + i * 0.25,
      "box",
      0.12 + i * 0.012,
      pitchOf([1, 2, 3, 5][i % 4]! + 7 * Math.floor(i / 4), MAJOR, HOME - 12),
    );
  }
  for (let i = 0; i < 16; i++) add(24.2 + i * 0.25, "tick", 0.22);
  tune(24.2, 0.25, "1 5 3 5 | 1 5 3 5 | 2 5 4 5 | 2 5 4 5", 0.18, MAJOR, HOME - 12);
  tune(24.2, 0.25, "5 . 3 5 | 6 5 3 . | 2 . 3 5 | 3 . . .", 0.3);
  bass(24.2, 0.5, "1 . . . -2 . . .");
  add(28.45, "drum", 0.8, 41);
  tune(28.7, 0.25, "8 5 3 1", 0.26);

  // Six shares, six steps up.
  add(29.8, "wind", 0.18, undefined, 1.5);
  tune(30.5, 0.25, "3 5 3 5 | 2 5 2 5", 0.16, MAJOR, HOME - 12);
  bass(30.5, 0.5, "1 . 5 . 4 . 5 . 1 . 5 .");
  PAID_AT.forEach((at, i) => {
    const up = [1, 3, 5, 8, 10, 12][i]!;
    add(at, "box", 0.32, pitchOf(up));
    add(at + 0.12, "box", 0.2, pitchOf(up + 2));
    for (let c = 0; c < 4; c++) add(at + c * 0.08, "coin", 0.16, 96 + ((c * 5 + i) % 7));
  });
  bass(36.5, 0.5, "-2 . . . 1 . . . ", 0.3);
  tune(39.8, 0.25, "12 10 8 5", 0.24);

  // The pot goes home.
  add(40.8, "wind", 0.18, undefined, 1.5);
  pulse(41.6, 43.4, 0.2, 0.3);
  tune(41.6, 0.2, "5 5 6 6 7 7 8 8", 0.22);
  add(43.6, "drum", 1, 38);
  for (let i = 0; i < 14; i++) add(43.6 + i * 0.045, "box", 0.2, pitchOf(1 + i));
  for (let i = 0; i < 26; i++) add(44 + i * 0.11, "coin", 0.12, 94 + ((i * 7) % 11));
  tune(44.4, 0.2, "8 . 6 8 | 9 8 6 . | 5 . 6 8 | 6 . 5 . | 3 5 2 3 | 1", 0.3);
  bass(44.4, 0.4, "1 5 1 5 4 5 1 5 -2 5 1");
  pulse(44.4, 48.4, 0.2, 0.36);
  add(48.5, "tick", 0.6);
  add(49.5, "drum", 0.7, 45);
  tune(49.5, 0.25, "1 3 5", 0.26);

  // Night, rain, a debt.
  add(50.8, "wind", 0.2, undefined, 1.7);
  add(52.8, "rain", 0.07, undefined, 9.8);
  tune(52.6, 0.4, "1 . 3 . | 2 . . . | 1 . -1 . | 0 . . .", 0.24, MINOR, HOME - 12);
  bass(52.6, 1.6, "1 -1 -2 -2", 0.4, MINOR);
  tune(57.5, 0.2, "5 . 3 . | 1", 0.2, MINOR, HOME - 12);
  add(60.6, "snip", 0.5);
  add(60.62, "drum", 0.7, 41);
  bass(60.6, 1, "1", 0.4, MINOR);
  tune(62.4, 0.15, "1 3 5 8 10", 0.26);
  for (let c = 0; c < 6; c++) add(63.2 + c * 0.09, "coin", 0.15, 96 + (c % 5));

  // Six weeks: the same turn, one step higher each time.
  add(63.9, "wind", 0.2, undefined, 2.2);
  tune(64.4, 0.2, "5 6 7 8 9 10 11", 0.2);
  WEEK_AT.forEach((at, week) => {
    const lift = [0, 2, 4, 5, 7, 9][week]!;
    tune(at, 0.15, "1 5 3 5 | 8 5 6 5", 0.25, MAJOR, HOME - 12 + lift);
    add(at, "box", 0.32, HOME + lift + 12);
    add(at, "bass", 0.4, HOME - 24 + lift);
    add(at + 0.6, "bass", 0.28, HOME - 17 + lift);
    pulse(at, at + 1.2, 0.15, 0.36);
    for (let c = 0; c < 3; c++) add(at + c * 0.07, "coin", 0.12, 96 + c * 2);
  });

  // Everybody takes a seat, the letters come down again, and the box winds out.
  add(73.4, "wind", 0.2, undefined, 2);
  tune(74, 0.25, "8 . 5 . | 3 . 1 .", 0.2);
  for (let i = 0; i < 9; i++)
    add(75.9 + i * 0.36, "box", 0.24, pitchOf([1, 2, 3, 5, 6, 8, 9, 10, 12][i]!, MAJOR, HOME - 12));
  bass(75.9, 0.72, "1 5 4 5 1", 0.3);
  letters(80.75, 0.11);
  tune(81.6, 0.28, "5 . 3 5 | 6 5 3", 0.28);
  bass(81.6, 1.12, "4 5", 0.32);
  [1, 3, 5, 8].forEach((d, i) => add(83.6 + i * 0.03, "box", 0.26, pitchOf(d)));
  add(83.6, "bass", 0.4, HOME - 24);
  return notes.sort((a, b) => a.at - b.at);
}

const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

function hiss(ctx: BaseAudioContext) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < data.length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = (seed / 2147483647) * 2 - 1;
  }
  return buffer;
}

/** Room and limiter that everything is played through. */
function desk(ctx: BaseAudioContext) {
  const input = ctx.createGain();
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -9;
  master.ratio.value = 8;
  const level = ctx.createGain();
  level.gain.value = 0.8;
  const room = ctx.createConvolver();
  const tail = ctx.createBuffer(2, ctx.sampleRate * 1.7, ctx.sampleRate);
  const noise = hiss(ctx).getChannelData(0);
  for (let c = 0; c < 2; c++) {
    const data = tail.getChannelData(c);
    for (let i = 0; i < data.length; i++)
      data[i] = noise[(i * (c + 1) + c * 991) % noise.length]! * (1 - i / data.length) ** 3.2;
  }
  room.buffer = tail;
  const wet = ctx.createGain();
  wet.gain.value = 0.22;
  input.connect(master);
  input.connect(room).connect(wet).connect(master);
  master.connect(level).connect(ctx.destination);
  return input;
}

function strike(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, note: Note, at: number) {
  const { voice, gain, pitch = 60, length = 0.1 } = note;
  const fade = (level: number, decay: number, attack = 0.002) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(out);
    return g;
  };
  const tone = (hz: number, level: number, decay: number, type: OscillatorType = "sine") => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = hz;
    o.connect(fade(level, decay));
    o.start(at);
    o.stop(at + decay + 0.05);
    return o;
  };
  const sweep = (
    type: BiquadFilterType,
    from: number,
    to: number,
    level: number,
    long: number,
    q = 1,
  ) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + long);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(level, at + long * 0.35);
    g.gain.linearRampToValueAtTime(0, at + long);
    s.connect(f).connect(g).connect(out);
    s.start(at);
    s.stop(at + long + 0.05);
  };
  const hz = hertz(pitch);
  switch (voice) {
    case "box":
      // A plucked steel tooth: a long pure note under two short clanging ones.
      tone(hz, gain * 0.62, 1.5);
      tone(hz * 2.005, gain * 0.16, 0.7);
      tone(hz * 5.42, gain * 0.13, 0.16);
      break;
    case "bass":
      tone(hz, gain * 0.7, 0.9, "triangle");
      tone(hz * 2, gain * 0.18, 0.4);
      break;
    case "drum": {
      const o = tone(hertz(pitch) * 2.2, gain * 0.8, 0.3);
      o.frequency.exponentialRampToValueAtTime(hertz(pitch) * 0.8, at + 0.12);
      break;
    }
    case "coin":
      tone(hz, gain * 0.5, 0.3);
      tone(hz * 1.51, gain * 0.4, 0.22);
      break;
    case "shake":
      sweep("highpass", 6500, 8000, gain, 0.06);
      break;
    case "tick":
      sweep("bandpass", 3200, 2400, gain, 0.035, 5);
      tone(1900, gain * 0.12, 0.05);
      break;
    case "snip":
      sweep("highpass", 2600, 7000, gain * 0.7, 0.07);
      tone(3100, gain * 0.1, 0.12);
      break;
    case "wind":
      sweep("bandpass", 260, 1500, gain, length, 1.4);
      break;
    case "rain":
      sweep("bandpass", 4200, 3600, gain, length, 0.5);
      break;
  }
}

let score: Note[] | null = null;

/** Seconds of music handed over ahead of time. The whole score at once would stall the page. */
const AHEAD = 1.4;

/** Plays along with the film from second `from`. */
export function playMusic(from: number) {
  const ctx = new AudioContext();
  const notes = (score ??= compose());
  const out = desk(ctx);
  const noise = hiss(ctx);
  let tape = ctx.createGain();
  let second = 0;
  let start = 0;
  let next = 0;

  const played = () => second + ctx.currentTime - start;
  const feed = () => {
    for (; next < notes.length && notes[next]!.at < played() + AHEAD; next++)
      strike(ctx, tape, noise, notes[next]!, start + notes[next]!.at - second);
  };
  /** Drops what is still ringing and goes on from another second. */
  const seek = (to: number) => {
    const old = tape;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
    window.setTimeout(() => old.disconnect(), 120);
    tape = ctx.createGain();
    tape.connect(out);
    second = to;
    start = ctx.currentTime + 0.06;
    next = notes.findIndex((note) => note.at >= to);
    if (next < 0) next = notes.length;
    feed();
  };
  // A tab nobody looks at stops the film, so it stops the music too.
  const hush = () => void (document.hidden ? ctx.suspend() : ctx.resume());

  seek(from);
  const pump = window.setInterval(feed, 300);
  document.addEventListener("visibilitychange", hush);
  return {
    seek,
    /** The second that is coming out of the speakers, or null while nothing is. */
    heard: () => (ctx.state === "running" ? played() - (ctx.outputLatency || 0) : null),
    stop() {
      window.clearInterval(pump);
      document.removeEventListener("visibilitychange", hush);
      void ctx.close();
    },
  };
}

/** The whole score as sound, for a render. */
export function renderMusic(rate = 48000) {
  const ctx = new OfflineAudioContext(2, Math.ceil((RUNTIME + 1.5) * rate), rate);
  const out = desk(ctx);
  const noise = hiss(ctx);
  for (const note of (score ??= compose())) strike(ctx, out, noise, note, note.at);
  return ctx.startRendering();
}
