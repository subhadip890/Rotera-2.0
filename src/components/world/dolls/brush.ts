/**
 * One set of painted shapes feeds both worlds: the canvas textures wrapped round
 * the 3D dolls and the flat SVG dolls. A surface is an unrolled sheet, 400 wide by
 * 200 tall. x = 200 is the front, y = 0 the top.
 */
export type Shape = {
  d: string;
  fill?: string | undefined;
  stroke?: string | undefined;
  w?: number | undefined;
  o?: number | undefined;
};

export const INK = "#1c1226";
export const C = {
  white: "#fffefb",
  marigold: "#f9ae1f",
  gold: "#ffc531",
  rani: "#d11f66",
  peacock: "#0f7480",
  sky: "#bfe3e0",
  indigo: "#322fa0",
  leaf: "#23894d",
  lime: "#9ccb45",
  vermilion: "#dd3b16",
  clay: "#e0632f",
  pink: "#ff9fbe",
  lilac: "#b9a4ea",
};

const n = (v: number) => Math.round(v * 10) / 10;

export class Brush {
  shapes: Shape[] = [];
  /** Only marks that touch x0..x1 are kept, so the flat doll carries no hidden paint. */
  constructor(
    private x0 = 0,
    private x1 = 400,
  ) {}

  path(d: string, fill?: string, stroke?: string, w?: number, o?: number) {
    this.shapes.push({ d, fill, stroke, w, o });
    return this;
  }

  line(d: string, w = 3, stroke = INK) {
    return this.path(d, undefined, stroke, w);
  }

  /** A band all the way round, ruled top and bottom. */
  band(y: number, h: number, fill: string, rule = 3, ruleColor = INK) {
    const { x0, x1 } = this;
    this.path(`M${x0} ${y}H${x1}V${y + h}H${x0}Z`, fill);
    if (rule) this.line(`M${x0} ${y}H${x1}M${x0} ${y + h}H${x1}`, rule, ruleColor);
    return this;
  }

  private each(count: number, pad: number, mark: (x: number) => string, shift = 0.5) {
    const step = 400 / count;
    let d = "";
    for (let i = -1; i <= count; i++) {
      const x = (i + shift) * step;
      if (x + pad >= this.x0 && x - pad <= this.x1) d += mark(n(x));
    }
    return d;
  }

  dots(y: number, count: number, r: number, fill: string, stroke = 0, shift = 0.5) {
    const d = this.each(count, r, (x) => dot(x, y, r), shift);
    return this.path(d, fill, stroke ? INK : undefined, stroke);
  }

  zigzag(y: number, h: number, count: number, fill: string, stroke = 0, shift = 0.5) {
    const s = 200 / count;
    const d = this.each(
      count,
      s,
      (x) => `M${n(x - s)} ${y + h}L${x} ${y}L${n(x + s)} ${y + h}Z`,
      shift,
    );
    return this.path(d, fill, stroke ? INK : undefined, stroke);
  }

  diamonds(y: number, h: number, count: number, fill: string, stroke = 0, k = 1, shift = 0.5) {
    const s = (200 / count) * k;
    const d = this.each(
      count,
      s,
      (x) => `M${n(x - s)} ${y}L${x} ${n(y - h / 2)}L${n(x + s)} ${y}L${x} ${n(y + h / 2)}Z`,
      shift,
    );
    return this.path(d, fill, stroke ? INK : undefined, stroke);
  }

  scallops(y: number, h: number, count: number, fill: string, stroke = 0) {
    const s = 200 / count;
    const d = this.each(
      count,
      s,
      (x) =>
        `M${n(x - s)} ${y}Q${n(x - s)} ${y + h} ${x} ${y + h}Q${n(x + s)} ${y + h} ${n(x + s)} ${y}Z`,
    );
    return this.path(d, fill, stroke ? INK : undefined, stroke);
  }

  stripes(y: number, h: number, count: number, width: number, fill: string, shift = 0.5) {
    const d = this.each(
      count,
      width,
      (x) => `M${n(x - width / 2)} ${y}H${n(x + width / 2)}V${y + h}H${n(x - width / 2)}Z`,
      shift,
    );
    return this.path(d, fill);
  }

  /** Paired leaves either side of a stem. */
  leaves(y: number, h: number, count: number, fill: string, shift = 0.5) {
    const d = this.each(
      count,
      h,
      (x) =>
        `M${x} ${n(y + h / 2)}Q${n(x - h * 0.75)} ${y} ${n(x - h * 0.2)} ${n(y - h / 2)}Q${n(x + h * 0.05)} ${n(y - h * 0.1)} ${x} ${n(y + h / 2)}` +
        `Q${n(x + h * 0.75)} ${y} ${n(x + h * 0.2)} ${n(y - h / 2)}Q${n(x - h * 0.05)} ${n(y - h * 0.1)} ${x} ${n(y + h / 2)}Z`,
      shift,
    );
    return this.path(d, fill);
  }

  /** Five round petals and an eye. */
  flower(x: number, y: number, r: number, petal: string, eye: string, stroke = 2) {
    if (x + r * 2 < this.x0 || x - r * 2 > this.x1) return this;
    let d = "";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      d += dot(n(x + Math.cos(a) * r * 0.82), n(y + Math.sin(a) * r * 0.82), n(r * 0.62));
    }
    this.path(d, petal, stroke ? INK : undefined, stroke);
    this.path(d, petal);
    return this.path(dot(x, y, n(r * 0.42)), eye, stroke ? INK : undefined, stroke * 0.8);
  }

  flowers(y: number, count: number, r: number, petal: string, eye: string, shift = 0.5) {
    for (let i = -1; i <= count; i++) this.flower(n(((i + shift) * 400) / count), y, r, petal, eye);
    return this;
  }
}

export function dot(x: number, y: number, r: number) {
  return `M${n(x - r)} ${y}a${r} ${r} 0 1 0 ${n(r * 2)} 0a${r} ${r} 0 1 0 ${n(-r * 2)} 0Z`;
}

export type Pt = [number, number];

/** Rounds a turned profile and spaces the points evenly along it, so paint does not stretch. */
export function turn(points: Pt[], count: number): Pt[] {
  const fine: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    for (let k = 0; k < 14; k++) {
      const t = k / 14;
      const mix = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (c - a) * t +
          (2 * a - 5 * b + 4 * c - d) * t * t +
          (3 * b - a - 3 * c + d) * t * t * t);
      fine.push([Math.max(0, mix(p0[0], p1[0], p2[0], p3[0])), mix(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  fine.push(points[points.length - 1]!);
  const len: number[] = [0];
  fine.forEach((p, i) => {
    const q = fine[i - 1];
    if (q) len.push(len[i - 1]! + Math.hypot(p[0] - q[0], p[1] - q[1]));
  });
  const total = len[len.length - 1]!;
  const out: Pt[] = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const want = (i / (count - 1)) * total;
    while (j < len.length - 2 && len[j + 1]! < want) j++;
    const from = fine[j]!;
    const to = fine[j + 1]!;
    const t = Math.min(1, (want - len[j]!) / (len[j + 1]! - len[j]! || 1));
    out.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]);
  }
  return out;
}
