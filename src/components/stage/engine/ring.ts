import { TONES, turnWay, type Tone } from "../tones";

const COUNT = TONES.length;
const place = (k: number) => ((k % COUNT) + COUNT) % COUNT;
/** Sets this many places away have folded down and can be swapped unseen. */
const CLEAR = 0.95;

/**
 * Decides how far the ring has turned. The story runs it straight from the score. Between
 * pages it goes exactly one notch: the set that is wanted next is slipped into the place
 * beside this one while both lie flat.
 */
export class Ring {
  turn = 0;
  slots: Tone[] = [...TONES];
  private goal = 0;
  private speed = 0;
  private inStory = false;

  /** Jumps to a set without turning. */
  start(tone: Tone) {
    this.slots = [...TONES];
    this.turn = this.goal = TONES.indexOf(tone);
  }

  /** Returns true when the places were dealt again and need painting. */
  toPage(tone: Tone, dt: number, still: boolean) {
    if (this.inStory) {
      this.inStory = false;
      this.goal = Math.round(this.turn);
    }
    const dealt = this.aim(tone);
    this.spin(dt, still);
    return dealt;
  }

  toStory(turn: number, dt: number, still: boolean) {
    if (this.inStory) {
      this.turn = turn;
      return false;
    }
    const tone = TONES[place(Math.round(turn))]!;
    const dealt = this.aim(tone);
    this.spin(dt, still);
    if (Math.abs(this.turn - this.goal) > 0.004 || Math.abs(this.speed) > 0.02) return dealt;
    // The right set stands at the back now, so the others can go back to their own places.
    this.slots = [...TONES];
    this.turn = turn;
    this.inStory = true;
    return true;
  }

  private aim(tone: Tone) {
    if (this.slots[place(this.goal)] === tone) return false;
    for (const k of [Math.floor(this.turn), Math.ceil(this.turn)])
      if (this.slots[place(k)] === tone) {
        this.goal = k;
        return false;
      }
    const way = turnWay(this.slots[place(Math.round(this.turn))]!, tone);
    this.goal = way > 0 ? Math.ceil(this.turn + CLEAR) : Math.floor(this.turn - CLEAR);
    const from = this.slots.indexOf(tone);
    const to = place(this.goal);
    this.slots[from] = this.slots[to]!;
    this.slots[to] = tone;
    return true;
  }

  private spin(dt: number, still: boolean) {
    if (still) {
      this.turn = this.goal;
      this.speed = 0;
      return;
    }
    this.speed += ((this.goal - this.turn) * 26 - this.speed * 8.4) * dt;
    this.turn += this.speed * dt;
  }
}
