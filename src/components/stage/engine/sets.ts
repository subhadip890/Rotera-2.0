import * as THREE from "three";
import type { Tone } from "../tones";
import type { Piece } from "./contract";
import {
  around,
  Board,
  box,
  C,
  cog,
  disc,
  dots,
  INK,
  petal,
  poly,
  scallops,
  shade,
  star,
  UNIT,
} from "./flats";
import { chance, TAU } from "./time";

/** How far the strings of a hanging piece run on above its hook, out of the picture. */
const ROPE = 900;

type Draw = (b: Board) => void;

/** A part of a piece that moves by itself. Position in drawing units from the hinge. */
type Part = {
  /** Coarser curves, for shapes that are repeated many times. */
  slack?: number;
  at?: [number, number, number?];
  draw: Draw;
  move?: (o: THREE.Mesh, t: number) => void;
};

/** A piece still to be sawn and painted. That takes a moment, so the stage does one at a time. */
export type Sketch = () => Piece;

function piece(
  kind: Piece["kind"],
  at: number,
  r: number,
  parts: (Draw | Part)[],
  y?: number,
): Piece {
  const root = new THREE.Group();
  const moves: ((t: number) => void)[] = [];
  for (const p of parts) {
    const part: Part = typeof p === "function" ? { draw: p } : p;
    const board = new Board(part.slack);
    part.draw(board);
    const mesh = board.mesh();
    if (part.at) mesh.position.set(part.at[0] / UNIT, -part.at[1] / UNIT, (part.at[2] ?? 0) / UNIT);
    if (part.move) {
      const { move } = part;
      moves.push((t) => move(mesh, t));
    }
    root.add(mesh);
  }
  return {
    root,
    kind,
    at,
    r,
    ...(y === undefined ? {} : { y }),
    ...(moves.length ? { tick: (t: number) => moves.forEach((m) => m(t)) } : {}),
  };
}

const stand =
  (at: number, r: number, ...parts: (Draw | Part)[]): Sketch =>
  () =>
    piece("stand", at, r, parts);
const hang =
  (at: number, r: number, y: number, ...parts: (Draw | Part)[]): Sketch =>
  () =>
    piece("hang", at, r, parts, y);

/** Rocks a part about its own origin. `size` in radians. */
const sway =
  (size: number, seconds: number, phase = 0) =>
  (o: THREE.Mesh, t: number) => {
    o.rotation.z = Math.sin((t / seconds) * TAU + phase) * size;
  };
const turnBy =
  (perSecond: number, phase = 0) =>
  (o: THREE.Mesh, t: number) => {
    o.rotation.z = -(t * perSecond + phase) * TAU;
  };

/* ------------------------------------------------------------------ plants */

/** A broad leaf growing up from its foot at 0,0. */
function leaf(b: Board, L: number, W: number, dark: string, light: string, up = 0) {
  b.cut(
    `M0 0C${-W * 0.7} ${-L * 0.14} ${-W * 1.15} ${-L * 0.62} 0 ${-L}C${W * 1.15} ${-L * 0.62} ${W * 0.7} ${-L * 0.14} 0 0Z`,
    dark,
    { up },
  );
  b.fill(`M0 ${-L * 0.03}C${W * 0.62} ${-L * 0.16} ${W * 1.05} ${-L * 0.6} 0 ${-L * 0.97}Z`, light);
  let ribs = `M0 ${L * 0.04}V${-L * 0.93}`;
  const n = Math.max(4, Math.round(L / 48));
  for (let i = 1; i < n; i++) {
    const k = i / n;
    const reach = W * 0.86 * Math.sin(Math.PI * k ** 0.8) * 0.92;
    const y = -L * k * 0.86;
    ribs += `M0 ${y}Q${-reach * 0.5} ${y - L * 0.02} ${-reach} ${y - L * 0.085}M0 ${y}Q${reach * 0.5} ${y - L * 0.02} ${reach} ${y - L * 0.085}`;
  }
  b.line(ribs, Math.min(5, 2.5 + L / 250));
}

function bloom(b: Board, r: number, petals: number, a: string, c: string, eye: string, up = 0.1) {
  const d = around(petals, (deg) => petal(deg, r * 0.12, r, r * (3.1 / petals)));
  b.cut(d, a, { up, ink: 5, thick: 0.1 });
  b.fill(
    around(petals, (deg) => petal(deg, r * 0.3, r * 0.82, r * (1.3 / petals))),
    c,
  );
  b.cut(disc(0, 0, r * 0.3), eye, { up: up + 0.07, ink: 5, thick: 0.08 });
  b.fill(dots(8, r * 0.18, r * 0.04), INK);
}

/** A round bush of leaves with flowers in it, foot at 0,0. */
function bush(b: Board, s: number, dark: string, light: string, flower: string, seed: number) {
  b.put({ s }, () => {
    const spread = [-74, 70, -50, 48, -26, 24, 0];
    spread.forEach((rot, i) =>
      b.put({ rot, x: rot * 0.9 }, () =>
        leaf(
          b,
          330 - Math.abs(rot) * 1.3 + chance(seed + i) * 50,
          62,
          i % 2 ? dark : shade(dark, 0.12),
          i % 2 ? light : shade(light, 0.18),
          i * 0.05,
        ),
      ),
    );
    [
      [-120, -120, 58],
      [96, -170, 66],
      [-10, -72, 50],
    ].forEach(([x, y, r], i) =>
      b.put({ x: x!, y: y!, rot: i * 20 }, () =>
        bloom(b, r!, 8, flower, C.white, C.gold, 0.42 + i * 0.03),
      ),
    );
  });
}

/** Leaves on a bough that comes in from above, hook at 0,0. */
function bough(b: Board, sx: number, dark: string, light: string, berry: string) {
  b.put({ sx }, () => {
    b.line(`M-90 -${ROPE}V-20M280 -${ROPE}V34`, 5);
    b.line("M-150 -30C40 -20 180 10 420 70", 20).line("M-150 -30C40 -20 180 10 420 70", 9, C.clay);
    const at: [number, number, number, number][] = [
      [-90, -20, 200, 330],
      [10, -14, 168, 380],
      [100, 0, 190, 330],
      [190, 14, 160, 300],
      [280, 34, 182, 260],
      [360, 54, 140, 230],
      [420, 70, 110, 190],
    ];
    at.forEach(([x, y, rot, L], i) =>
      b.put({ x, y, rot }, () =>
        leaf(b, L, 52, i % 2 ? dark : light, i % 2 ? light : shade(light, 0.25), i * 0.045),
      ),
    );
    b.cut(
      disc(60, 34, 22) +
        disc(94, 56, 22) +
        disc(244, 60, 20) +
        disc(272, 84, 20) +
        disc(-30, 24, 22),
      berry,
      { up: 0.4, ink: 5, thick: 0.1 },
    );
    b.fill(
      disc(54, 27, 6) + disc(88, 49, 6) + disc(238, 53, 5) + disc(266, 77, 5) + disc(-36, 17, 6),
      C.white,
    );
  });
}

/* ------------------------------------------------------------------ ground and sky */

function cloud(b: Board, s: number, a: string, c: string, up = 0) {
  b.put({ s }, () => {
    b.cut(
      "M-190 40C-250 40 -250 -40 -180 -44C-184 -110 -92 -128 -58 -84C-34 -160 84 -158 96 -74C140 -110 214 -84 200 -26C262 -30 262 40 200 40Z",
      a,
      { up },
    );
    b.fill("M-190 34C-236 34 -238 -8 -196 -16C-120 14 100 20 214 -8C246 4 236 34 200 34Z", c);
    b.line(
      "M-150 -8C-146 -44 -98 -48 -88 -14M-34 -20C-30 -84 44 -84 50 -22M104 -10C110 -42 154 -42 160 -10",
      6,
    );
  });
}

function hill(b: Board, w: number, h: number, color: string, furrow: string, bead: string, up = 0) {
  const d = `M${-w / 2} 0C${-w * 0.44} ${-h * 0.75} ${-w * 0.22} ${-h} ${w * 0.02} ${-h}C${w * 0.26} ${-h} ${w * 0.42} ${-h * 0.62} ${w / 2} 0Z`;
  b.cut(d, color, { up });
  let rows = "";
  for (const k of [0.8, 0.58, 0.36])
    rows += `M${-w * 0.47 * k ** 0.6} ${-6}C${-w * 0.42 * k} ${-h * 0.75 * k} ${-w * 0.22 * k} ${-h * k} ${w * 0.02} ${-h * k}C${w * 0.26 * k} ${-h * k} ${w * 0.42 * k} ${-h * 0.62 * k} ${w * 0.47 * k ** 0.6} -6`;
  b.line(rows, 9, furrow);
  let seeds = "";
  for (const k of [0.9, 0.69, 0.47])
    for (let i = 1; i < 12; i++) {
      const a = Math.PI * (i / 12);
      seeds += disc(
        Math.round(w * 0.01 - Math.cos(a) * w * 0.45 * k ** 0.8),
        Math.round(-h * k * Math.sin(a) ** 0.72),
        5.5,
      );
    }
  b.fill(seeds, bead);
}

/* ------------------------------------------------------------------ cloth and string */

/** Marigolds on a string between two nails, `w` apart, hook in the middle. */
function garland(b: Board, w: number, sag: number, drops = 5) {
  const count = Math.round(w / 34);
  const y = (k: number) => sag * (1 - (2 * k - 1) ** 2);
  b.line(`M${-w / 2} -${ROPE}V0Q0 ${sag * 2} ${w / 2} 0V-${ROPE}`, 5);
  let light = "";
  let dark = "";
  for (let i = 0; i <= count; i++) {
    const k = i / count;
    const d = disc(Math.round(-w / 2 + k * w), Math.round(y(k)), 20);
    if (i % 2) light += d;
    else dark += d;
  }
  b.cut(dark, "#ff7a2f", { ink: 5, thick: 0.16, up: 0.08 });
  b.cut(light, C.gold, { ink: 5, thick: 0.16, up: 0.1 });
  let frills = "";
  for (let i = 0; i <= count; i++) {
    const k = i / count;
    const x = Math.round(-w / 2 + k * w);
    const cy = Math.round(y(k));
    frills += `M${x - 9} ${cy}a9 9 0 0 1 18 0M${x - 4} ${cy + 7}a9 9 0 0 0 12 -5`;
  }
  b.line(frills, 3);
  for (let i = 0; i < drops; i++) {
    const k = (i + 0.5) / drops;
    b.put({ x: -w / 2 + k * w, y: y(k) + 26 }, () => {
      b.cut(disc(0, 12, 17) + disc(0, 44, 17), i % 2 ? C.rani : C.vermilion, { ink: 5, up: 0.1 });
      b.put({ rot: 180, y: 54 }, () => leaf(b, 118, 26, C.leaf, C.lime, 0.12));
    });
  }
}

function bunting(b: Board, w: number, sag: number, colors: string[]) {
  const count = Math.round(w / 92);
  b.line(`M${-w / 2} 0Q0 ${sag * 2} ${w / 2} 0`, 8);
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count;
    const slope = (4 * sag * (1 - 2 * k)) / w;
    b.put(
      {
        x: -w / 2 + k * w,
        y: sag * (1 - (2 * k - 1) ** 2),
        rot: (Math.atan(slope) * 180) / Math.PI,
      },
      () => {
        const fill = colors[i % colors.length]!;
        b.cut("M-40 0H40V74L0 118L-40 74Z", fill, { ink: 5, thick: 0.05, up: 0.06 });
        b.fill(disc(0, 42, 17) + disc(-22, 20, 6) + disc(22, 20, 6) + disc(0, 82, 8), INK);
        b.fill(disc(0, 42, 8), fill);
        b.fill(box(-38, 3, 76, 7), C.gold);
      },
    );
  }
}

/** Folded cloth tied back to one side, seen from the front. Foot of the drape at 0,0. */
function drape(b: Board, sx: number, h: number, a: string, c: string, trim: string) {
  const edge = (i: number, off = 0) => {
    const k = i / 5;
    const top = -166 + k * 336 + off;
    const tie = -164 + k * 58 + off;
    const foot = -176 + k * 150 + off;
    return {
      down: `C${top} ${-h * 0.72} ${tie} ${-h * 0.64} ${tie} ${-h * 0.42}C${tie} ${-h * 0.26} ${foot} ${-h * 0.2} ${foot} 0`,
      up: `C${foot} ${-h * 0.2} ${tie} ${-h * 0.26} ${tie} ${-h * 0.42}C${tie} ${-h * 0.64} ${top} ${-h * 0.72} ${top} ${-h}`,
      top,
      foot,
    };
  };
  b.put({ sx }, () => {
    const l = edge(0);
    const r = edge(5);
    b.cut(`M${l.top} ${-h}${l.down}L${r.foot} 0${r.up}Z`, a, { thick: 0.24 });
    let light = "";
    let folds = "";
    for (let i = 0; i < 5; i++) {
      const p = edge(i, i ? 3 : 5);
      const q = edge(i + 0.52);
      light += `M${p.top} ${-h + 4}${p.down}L${q.foot} -4${q.up}Z`;
      if (i) folds += `M${edge(i).top} ${-h + 4}${edge(i).down}`;
    }
    b.fill(light, c).line(folds, 5);
    const hem = edge(5, -9);
    b.line(`M${hem.top} ${-h + 6}${hem.down}`, 13, trim);
    b.fill(box(-170, -26, 140, 20), trim);
    b.fill([0, 1, 2, 3, 4, 5].map((i) => disc(-160 + i * 24, -16, 5)).join(""), INK);
    b.cut(
      `M-178 ${-h * 0.45}C-150 ${-h * 0.42} -120 ${-h * 0.42} -92 ${-h * 0.46}V${-h * 0.4}C-120 ${-h * 0.36} -150 ${-h * 0.36} -178 ${-h * 0.39}Z`,
      trim,
      { up: 0.12, ink: 5 },
    );
    b.cut(`M-112 ${-h * 0.42}H-88L-78 ${-h * 0.29}H-122Z`, trim, { up: 0.16, ink: 5 });
    b.line(
      `M-108 ${-h * 0.39}L-112 ${-h * 0.3}M-100 ${-h * 0.39}V${-h * 0.3}M-92 ${-h * 0.39}L-88 ${-h * 0.3}`,
      3.4,
    );
    b.cut(disc(-100, -h * 0.425, 26), C.vermilion, { up: 0.24, ink: 5 });
    b.fill(dots(6, 14, 5, 0, 360, -100, -h * 0.425), C.white);
  });
}

/* ------------------------------------------------------------------ peacock */

const TAIL = "#3f9d58";

function feather(b: Board, L: number, W: number, a: string, edge: string, up: number, eye: string) {
  b.cut(
    `M-7 0C-9 ${-L * 0.42} ${-W} ${-L * 0.62} ${-W} ${-L * 0.8}C${-W} ${-L * 0.95} ${-W * 0.5} ${-L} 0 ${-L}C${W * 0.5} ${-L} ${W} ${-L * 0.95} ${W} ${-L * 0.8}C${W} ${-L * 0.62} 9 ${-L * 0.42} 7 0Z`,
    a,
    { up, ink: 5, thick: 0.05 },
  );
  let barbs = `M0 0V${-L * 0.66}`;
  for (const k of L > 500 ? [0.44, 0.52, 0.6] : [0.5, 0.6])
    barbs += `M0 ${-L * k}Q${-W * 0.3 * k} ${-L * (k + 0.05)} ${-W * (k * 1.5 - 0.32)} ${-L * (k + 0.1)}M0 ${-L * k}Q${W * 0.3 * k} ${-L * (k + 0.05)} ${W * (k * 1.5 - 0.32)} ${-L * (k + 0.1)}`;
  b.line(barbs, 3.4, edge);
  const y = -L * 0.82;
  b.fill(disc(0, y, W * 0.72, L * 0.145), INK);
  b.fill(disc(0, y, W * 0.64, L * 0.132), eye);
  b.fill(disc(0, y + L * 0.008, W * 0.48, L * 0.1), "#128a92");
  b.fill(disc(0, y + L * 0.018, W * 0.34, L * 0.072), C.indigo);
  b.fill(
    `M0 ${y + L * 0.068}C${-W * 0.3} ${y + L * 0.03} ${-W * 0.24} ${y - L * 0.02} 0 ${y + L * 0.008}C${W * 0.24} ${y - L * 0.02} ${W * 0.3} ${y + L * 0.03} 0 ${y + L * 0.068}Z`,
    C.rani,
  );
}

const fan =
  (
    count: number,
    sweep: number,
    L: number,
    W: number,
    a: string,
    edge: string,
    up: number,
    eye: string,
  ): Draw =>
  (b) => {
    // Outer feathers first, so the middle one lies on top.
    const order = Array.from({ length: count }, (_, i) => i).sort(
      (p, q) => Math.abs(q - (count - 1) / 2) - Math.abs(p - (count - 1) / 2),
    );
    order.forEach((i, k) =>
      b.put({ rot: -sweep / 2 + (sweep * i) / (count - 1) }, () =>
        feather(b, L, W, i % 2 ? a : shade(a, -0.22), edge, up + k * 0.012, eye),
      ),
    );
  };

const peacockBody: Draw = (b) => {
  const legs = "M-52 -150V-26M52 -150V-26";
  const toes = "M-52 -28L-96 -8M-52 -28V-6M-52 -28L-12 -8M52 -28L12 -8M52 -28V-6M52 -28L96 -8";
  b.line(legs + toes, 20).line(legs + toes, 10, C.marigold);
  for (const sx of [-1, 1])
    b.put({ sx }, () => {
      b.cut("M84 -430C206 -450 258 -330 214 -200C196 -146 150 -124 116 -134Z", C.marigold, {
        up: 0.04,
      });
      b.line(
        "M150 -410C204 -346 208 -260 168 -166M124 -404C172 -340 176 -256 146 -170",
        7,
        C.vermilion,
      );
      b.fill(
        disc(200, -356, 9) + disc(218, -308, 9) + disc(218, -260, 9) + disc(204, -212, 9),
        C.rani,
      );
    });
  b.cut(
    "M-34 -640C-38 -560 -58 -520 -104 -462C-176 -376 -172 -190 -78 -132C-36 -108 36 -108 78 -132C172 -190 176 -376 104 -462C66 -516 48 -566 46 -640C44 -700 -30 -706 -34 -640Z",
    "#2540b4",
    { up: 0.16, thick: 0.2, shadow: "#0c3d2c" },
  );
  b.fill(
    "M-14 -126C-104 -160 -144 -330 -84 -454C-48 -510 -26 -560 -22 -632C-42 -560 -72 -500 -98 -452C-160 -366 -154 -200 -74 -140C-52 -126 -32 -122 -14 -126Z",
    "#4a72ee",
  );
  // Scales in rows, fewer towards the neck and the feet, so they follow the breast.
  let scales = "";
  let spots = "";
  const rows: [number, number][] = [
    [-520, 1],
    [-486, 2],
    [-452, 3],
    [-418, 4],
    [-384, 5],
    [-350, 6],
    [-316, 5],
    [-282, 6],
    [-248, 5],
    [-214, 4],
    [-180, 3],
  ];
  for (const [y, count] of rows)
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 38;
      scales += `M${x - 18} ${y}C${x - 18} ${y + 26} ${x - 8} ${y + 36} ${x} ${y + 40}C${x + 8} ${y + 36} ${x + 18} ${y + 26} ${x + 18} ${y}C${x + 8} ${y - 8} ${x - 8} ${y - 8} ${x - 18} ${y}Z`;
      spots += disc(x, y + 17, 6.5);
    }
  b.fill(scales, "#19a7a8").line(scales, 3.6).fill(spots, C.gold);
  b.line("M-30 -566C-10 -548 24 -548 48 -566", 9, C.gold);
  b.line("M-36 -546C-10 -524 28 -524 56 -546", 6, C.rani);
};

const peacockHead: Draw = (b) => {
  // Turns on the top of the neck, which is 0,0 here.
  b.line("M-6 -60L-70 -148M4 -64L-32 -166M14 -66L14 -174M24 -64L58 -166M34 -58L94 -146", 7);
  b.cut(
    disc(-74, -156, 18) +
      disc(-34, -178, 19) +
      disc(14, -188, 20) +
      disc(62, -178, 19) +
      disc(100, -154, 18),
    C.rani,
    { ink: 5, thick: 0.08 },
  );
  b.fill(
    disc(-74, -156, 7) +
      disc(-34, -178, 7) +
      disc(14, -188, 8) +
      disc(62, -178, 7) +
      disc(100, -154, 7),
    C.gold,
  );
  b.cut("M62 -22L142 4C120 22 90 22 58 14Z", C.marigold, { up: 0.03 });
  b.line("M66 2C90 6 112 6 134 4", 4);
  b.cut("M-58 30C-76 -50 -26 -84 18 -80C72 -76 88 -30 70 10C62 30 60 44 62 60H-50Z", "#2540b4", {
    up: 0.08,
    thick: 0.18,
  });
  b.fill("M-46 30C-60 -40 -20 -70 14 -70C-16 -52 -34 -20 -34 40Z", "#3d62dc");
  b.fill("M-14 -14C2 -50 48 -50 66 -14C48 16 4 16 -14 -14Z", C.white);
  b.line("M-14 -14C2 -50 48 -50 66 -14C48 16 4 16 -14 -14Z", 6);
  b.fill(disc(30, -16, 17), INK).fill(disc(24, -23, 6), C.white);
  b.line("M-22 -18C-2 -62 52 -62 74 -20", 9);
  b.fill(disc(2, 34, 15), C.rani);
};

function peacock(): Sketch[] {
  const breathe = (size: number, phase: number) => (o: THREE.Mesh, t: number) => {
    const k = 1 + Math.sin(t * 0.9 + phase) * size;
    o.scale.set(k, k, 1);
    o.rotation.z = Math.sin(t * 0.6 + phase) * size * 0.9;
  };
  return [
    stand(
      0,
      13.4,
      {
        at: [0, -340],
        slack: 1,
        // Deep and cool: the wordmark hangs in front of this tail, and yellow belongs to it.
        draw: fan(17, 226, 535, 47, "#0a5a4c", "#1a8a70", 0, TAIL),
        move: breathe(0.008, 0),
      },
      {
        at: [0, -340, 34],
        slack: 1,
        draw: (b) => {
          fan(14, 210, 400, 41, "#11706a", "#0a4a50", 0, TAIL)(b);
          fan(11, 196, 270, 34, "#8e1244", C.rani, 0.28, TAIL)(b);
        },
        move: breathe(0.011, 1.4),
      },
      { at: [0, 0, 86], draw: peacockBody },
      {
        at: [6, -676, 104],
        draw: (b) => b.put({ s: 0.88 }, () => peacockHead(b)),
        move: sway(0.07, 6),
      },
    ),
    stand(-27, 13.9, (b) => hill(b, 900, 400, "#0f7f82", "#1aa39c", C.lime)),
    stand(27, 13.9, (b) => hill(b, 900, 400, "#0f7f82", "#1aa39c", C.lime)),
    stand(-24, 11.3, (b) => bush(b, 1.15, C.leaf, C.lime, C.rani, 3)),
    stand(25, 11.1, (b) => bush(b, 1.05, "#1f8a57", "#7cc552", C.vermilion, 9)),
    stand(-41, 10.2, (b) => tallLeaves(b, 1, 5)),
    stand(42, 10.4, (b) => tallLeaves(b, -1, 8)),
    stand(-58, 8.7, (b) => tallLeaves(b, -1, 14, 1.12)),
    stand(59, 8.6, (b) => tallLeaves(b, 1, 17, 1.12)),
    hang(-41, 9.2, 7.6, {
      draw: (b) => bough(b, 1, C.leaf, C.lime, C.vermilion),
      move: sway(0.022, 7),
    }),
    hang(41, 9.4, 7.4, {
      draw: (b) => bough(b, -1, C.leaf, C.lime, C.gold),
      move: sway(0.022, 8, 2),
    }),
  ];
}

/** Long banana leaves and two flowers on stalks. */
function tallLeaves(b: Board, sx: number, seed: number, s = 1) {
  b.put({ sx, s }, () => {
    const set: [number, number, number][] = [
      [-48, 430, 70],
      [46, 470, 72],
      [-26, 600, 84],
      [22, 660, 88],
      [-4, 760, 92],
    ];
    set.forEach(([rot, L, W], i) =>
      b.put({ rot: rot + chance(seed + i) * 6 - 3, x: rot * 0.7 }, () =>
        leaf(b, L, W, i % 2 ? "#1f8a57" : C.leaf, i % 2 ? "#5fb84e" : C.lime, i * 0.07),
      ),
    );
    b.line("M-70 0C-90 -160 -150 -260 -170 -390M96 0C110 -120 150 -190 160 -290", 13);
    b.line("M-70 0C-90 -160 -150 -260 -170 -390M96 0C110 -120 150 -190 160 -290", 6, C.lime);
    b.put({ x: -170, y: -400, rot: -14 }, () =>
      bloom(b, 92, 10, C.marigold, C.white, C.vermilion, 0.42),
    );
    b.put({ x: 160, y: -300, rot: 10 }, () => bloom(b, 78, 9, C.rani, C.pink, C.gold, 0.45));
  });
}

/* ------------------------------------------------------------------ rani: a puppet theatre */

const theatre: Draw = (b) => {
  // The striped back cloth, then the painted arch in front of it.
  b.cut(box(-440, -700, 880, 700), "#7d0b39", { ink: 0 });
  let stripes = "";
  for (let i = 0; i < 7; i++)
    stripes += poly(
      -420 + i * 126,
      0,
      -357 + i * 126,
      0,
      -14 + (i - 3) * 14,
      -690,
      -28 + (i - 3) * 14,
      -690,
    );
  b.fill(stripes, C.pink);
  b.put({ y: -300 }, () => {
    b.fill(
      around(24, (deg) => petal(deg, 40, 300, 22)),
      C.gold,
      1.15,
    );
    b.fill(disc(0, 0, 150), INK)
      .fill(disc(0, 0, 142), C.vermilion)
      .fill(dots(20, 122, 8), C.gold);
    b.fill(
      around(10, (deg) => petal(deg, 34, 112, 25)),
      C.white,
    );
    b.fill(
      around(10, (deg) => petal(deg, 50, 96, 11)),
      C.rani,
    );
    b.fill(disc(0, 0, 32), INK).fill(disc(0, 0, 27), C.gold);
  });
  b.cut(
    "M-600 0V-560C-600 -840 -330 -930 0 -930C330 -930 600 -840 600 -560V0H430V-470C430 -640 250 -700 0 -700C-250 -700 -430 -640 -430 -470V0Z",
    "#0f7480",
    { up: 0.3, thick: 0.4, ink: 8 },
  );
  b.fill(
    "M-578 -8V-560C-578 -816 -326 -908 0 -908C326 -908 578 -816 578 -560V-8H552V-556C552 -792 312 -880 0 -880C-312 -880 -552 -792 -552 -556V-8Z",
    C.gold,
  );
  b.fill(
    "M-478 -8V-486C-478 -676 -270 -742 0 -742C270 -742 478 -676 478 -486V-8H456V-480C456 -656 262 -720 0 -720C-262 -720 -456 -656 -456 -480V-8Z",
    C.gold,
  );
  // Block print round the arch.
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 5; i++) spots.push([-515, -60 - i * 100, 0], [515, -60 - i * 100, 0]);
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (0.06 + 0.88 * (i / 10));
    spots.push([-Math.cos(a) * 520, -552 - Math.sin(a) * 268, (0.5 - i / 10) * -140]);
  }
  spots.forEach(([x, y, rot], i) =>
    b.put({ x, y, rot }, () => {
      b.fill(poly(0, -40, 28, 0, 0, 40, -28, 0), i % 2 ? C.white : C.pink);
      b.fill(poly(0, -20, 14, 0, 0, 20, -14, 0), i % 2 ? C.rani : C.vermilion);
    }),
  );
  b.cut(
    "M-150 -900C-160 -985 -80 -970 -62 -1000C-40 -1046 40 -1046 62 -1000C80 -970 160 -985 150 -900Z",
    C.vermilion,
    { up: 0.46, thick: 0.2 },
  );
  b.put({ y: -905 }, () => {
    b.fill(
      around(9, (deg) => petal(deg, 22, 104, 17), -72, 144),
      C.gold,
    );
    b.cut(disc(0, 0, 30), C.white, { up: 0.52, ink: 5 }).fill(disc(0, 0, 14), C.rani);
  });
};

const valance: Draw = (b) => {
  // Scalloped awning, hook along its top edge.
  const w = 1120;
  b.cut(scallops(-w / 2, 0, w, 120, 8, 66), C.white, { thick: 0.12, ink: 7 });
  let red = "";
  for (let i = 0; i < 8; i += 2) {
    const x = -w / 2 + i * 140;
    red += `M${x + 4} 6h132v114a66 62 0 0 1 -132 0Z`;
  }
  b.fill(red, C.vermilion);
  b.line(Array.from({ length: 7 }, (_, i) => `M${-w / 2 + (i + 1) * 140} 6V120`).join(""), 5);
  b.cut(box(-w / 2 - 14, -26, w + 28, 40), C.gold, { up: 0.08, ink: 6 });
  b.fill(Array.from({ length: 19 }, (_, i) => disc(-w / 2 + 20 + i * 60, -6, 9)).join(""), C.rani);
  b.cut(
    Array.from({ length: 8 }, (_, i) => disc(-w / 2 + 70 + i * 140, 196, 15)).join(""),
    C.gold,
    { up: 0.05, ink: 5 },
  );
};

/** A kathputli: a carved head on a wide skirt, hanging by its strings. */
function puppet(b: Board, dress: string, trim: string, turban: string, king: boolean) {
  b.line(`M-80 -${ROPE}V-10M80 -${ROPE}V-10M-70 0L-96 196M70 0L96 196M0 -6V96`, 3.4, C.white);
  b.cut(box(-92, -16, 184, 22), C.clay, { ink: 5, thick: 0.18 });
  b.cut("M-44 208L-122 226L-112 190L-40 172ZM44 208L122 226L112 190L40 172Z", dress, { ink: 5 });
  b.cut(disc(-126, 206, 17) + disc(126, 206, 17), "#b97345", { ink: 5 });
  b.cut(
    "M-42 176H42C60 270 116 350 150 420C70 452 -70 452 -150 420C-116 350 -60 270 -42 176Z",
    dress,
    { up: 0.05 },
  );
  b.line("M-24 250C-34 320 -60 380 -84 428M0 250V436M24 250C34 320 60 380 84 428", 5);
  b.line("M-140 404C-66 432 66 432 140 404", 16, trim);
  b.line("M-104 344C-50 366 50 366 104 344", 9, trim);
  b.fill("M-42 184H42L48 216H-48Z", trim);
  b.cut("M-46 116C-46 74 46 74 46 116C46 158 24 178 0 178C-24 178 -46 158 -46 116Z", "#b97345", {
    up: 0.12,
    ink: 5,
  });
  b.fill("M-34 118Q-20 100 -8 118Q-20 130 -34 118ZM34 118Q20 100 8 118Q20 130 34 118Z", C.white);
  b.line(
    "M-36 116Q-20 98 -6 118M36 116Q20 98 6 118M-36 100Q-20 88 -8 100M36 100Q20 88 8 100M0 118V136",
    4,
  );
  b.fill(disc(-20, 116, 6) + disc(20, 116, 6), INK);
  if (king) b.line("M0 144C-14 138 -26 146 -36 136M0 144C14 138 26 146 36 136", 7);
  else b.fill("M-14 146Q0 140 14 146Q0 160 -14 146Z", C.rani);
  b.cut("M-54 104C-74 50 -30 24 0 24C30 24 74 50 54 104C30 84 -30 84 -54 104Z", turban, {
    up: 0.17,
    ink: 5,
  });
  b.line("M-46 84C-20 50 20 50 46 84M-34 60C-14 40 14 40 34 60", 4);
  b.cut(petal(0, 0, 58, 16, 0, 48), C.gold, { up: 0.22, ink: 4 });
  b.fill(disc(0, 62, 9), C.rani);
}

function pole(b: Board, h: number, a: string, c: string) {
  // A barber's pole: slanted stripes, clipped by keeping them inside the edges.
  b.cut(box(-34, -h, 68, h), a, { thick: 0.3 });
  let d = "";
  for (let y = 40; y < h - 30; y += 100) d += poly(-31, -y, 31, -y - 44, 31, -y - 92, -31, -y - 48);
  b.fill(d, c);
  b.fill(box(-28, -h + 4, 9, h - 8), shade(a, 0.45));
  b.cut(box(-54, -34, 108, 34) + box(-48, -h - 20, 96, 36), C.gold, { up: 0.1 });
  b.cut(disc(0, -h - 62, 46), C.vermilion, { up: 0.14, thick: 0.3 });
  b.fill(petal(0, -34, 34, 14, 0, -h - 62) + petal(90, -34, 34, 14, 0, -h - 62), C.gold);
}

function rani(): Sketch[] {
  return [
    stand(0, 13.2, theatre),
    hang(-15, 12, 4.7, {
      draw: (b) => b.put({ s: 0.92 }, () => puppet(b, C.marigold, C.vermilion, C.peacock, true)),
      move: sway(0.09, 5),
    }),
    hang(15, 12, 4.7, {
      draw: (b) => b.put({ s: 0.92 }, () => puppet(b, "#19a7a8", C.gold, C.vermilion, false)),
      move: sway(0.09, 5.6, 2),
    }),
    hang(0, 11.4, 6.5, {
      draw: (b) => b.put({ s: 0.94 }, () => valance(b)),
      move: (o, t) => (o.rotation.x = Math.sin(t * 0.8) * 0.03),
    }),
    stand(-37, 11.6, (b) => pole(b, 720, C.white, C.vermilion)),
    stand(37, 11.6, (b) => pole(b, 720, C.white, C.vermilion)),
    stand(-31, 12.8, (b) => fanScreen(b, C.gold, C.vermilion)),
    stand(31, 12.8, (b) => fanScreen(b, C.gold, C.vermilion)),
    stand(-55, 8.9, (b) => drape(b, 1, 860, C.peacock, "#1a98a0", C.gold)),
    stand(55, 8.9, (b) => drape(b, -1, 860, C.peacock, "#1a98a0", C.gold)),
    hang(-38, 9.6, 6.9, { draw: (b) => garland(b, 640, 130, 4), move: sway(0.015, 6) }),
    hang(38, 9.6, 6.9, { draw: (b) => garland(b, 640, 130, 4), move: sway(0.015, 6.6, 1) }),
  ];
}

/** A round painted screen on a foot. */
function fanScreen(b: Board, a: string, c: string) {
  b.cut("M-26 0V-240H26V0Z", C.clay);
  b.cut("M-110 0C-90 -44 90 -44 110 0Z", C.clay, { up: 0.08 });
  b.put({ y: -430 }, () => {
    b.cut(cog(18, 212, 26), a, { up: 0.1, thick: 0.12 });
    b.fill(disc(0, 0, 196), INK).fill(disc(0, 0, 188), c);
    b.fill(
      around(12, (deg) => petal(deg, 60, 180, 24)),
      C.white,
    );
    b.fill(
      around(12, (deg) => petal(deg, 80, 158, 11)),
      C.rani,
    );
    b.cut(disc(0, 0, 62), C.peacock, { up: 0.16 })
      .fill(dots(10, 42, 7), C.gold)
      .fill(disc(0, 0, 18), C.gold);
  });
}

/* ------------------------------------------------------------------ marigold: a sun made of clockwork */

function wheel(
  b: Board,
  teeth: number,
  r: number,
  a: string,
  c: string,
  hub: string,
  spokes: number,
) {
  const inner = around(spokes, (deg) => {
    // Holes between the spokes, sawn right through.
    const step = 360 / spokes;
    const p = (d: number, q: number) => {
      const t = ((deg + d) * Math.PI) / 180;
      return `${(Math.sin(t) * q).toFixed(1)} ${(-Math.cos(t) * q).toFixed(1)}`;
    };
    const o = r * 0.74;
    const i = r * 0.36;
    return `M${p(-step * 0.38, o)}L${p(-step * 0.24, i)}A${i} ${i} 0 0 1 ${p(step * 0.24, i)}L${p(step * 0.38, o)}A${o} ${o} 0 0 0 ${p(-step * 0.38, o)}Z`;
  });
  b.cut(cog(teeth, r, r * 0.13) + inner, a, { thick: 0.18, ink: 7 });
  b.fill(dots(teeth, r * 0.87, r * 0.045), c);
  b.line(disc(0, 0, r * 0.98), 4, shade(a, 0.4));
  b.cut(disc(0, 0, r * 0.3), hub, { up: 0.08, ink: 6 });
  b.fill(
    around(8, (deg) => petal(deg, 2, r * 0.25, r * 0.05)),
    C.white,
  );
  b.fill(disc(0, 0, r * 0.08), INK);
}

const sunRays: Draw = (b) => {
  b.cut(
    around(18, (deg, i) => petal(deg, 150, i % 2 ? 365 : 330, 34)),
    C.vermilion,
    { thick: 0.1 },
  );
  b.fill(
    around(18, (deg, i) => petal(deg, 200, i % 2 ? 330 : 296, 14)),
    C.gold,
  );
  b.cut(cog(30, 232, 26), C.rani, { up: 0.12, thick: 0.14 });
  b.fill(dots(30, 214, 9), C.white);
};

const sunFace: Draw = (b) => {
  b.cut(disc(0, 0, 188), "#ffd65c", { thick: 0.2, ink: 8, shadow: "#8c0f41" });
  b.line(disc(0, 0, 170), 7, C.vermilion);
  b.fill(disc(-96, 42, 30) + disc(96, 42, 30), "#ff8a5c");
  for (const s of [-1, 1])
    b.put({ x: s * 62, y: -26, sx: s }, () => {
      b.fill("M-42 6Q-4 -44 44 -4Q6 36 -42 6Z", C.white);
      b.line("M-42 6Q-4 -44 44 -4Q6 36 -42 6Z", 6);
      b.fill(disc(2, -4, 19), INK).fill(disc(-5, -12, 7), C.white);
      b.line("M-46 6Q-4 -52 52 -10", 11);
      b.line("M-40 -48Q0 -84 52 -48", 11);
    });
  b.line("M2 -20C22 24 26 44 -6 46", 8);
  b.fill("M-56 84Q-26 74 0 82Q26 74 56 84Q0 134 -56 84Z", C.rani);
  b.line("M-68 78Q0 118 68 78M-56 84Q-26 74 0 82Q26 74 56 84Q0 134 -56 84Z", 6);
  b.put({ y: -112 }, () =>
    b.fill(
      around(7, (deg) => petal(deg, 0, 44, 9), -78, 156),
      C.vermilion,
    ),
  );
};

function sunflower(b: Board, h: number, sx: number) {
  b.put({ sx }, () => {
    b.line(`M0 0C-30 ${-h * 0.4} 26 ${-h * 0.7} 0 ${-h}`, 26);
    b.line(`M0 0C-30 ${-h * 0.4} 26 ${-h * 0.7} 0 ${-h}`, 14, C.lime);
    for (const [y, rot, L] of [
      [0.16, -62, 250],
      [0.24, 58, 270],
      [0.46, -56, 220],
      [0.55, 60, 210],
    ] as const)
      b.put({ y: -h * y, rot, x: rot > 0 ? 4 : -10 }, () => leaf(b, L, 52, C.leaf, C.lime, 0.08));
  });
}

function marigold(): Sketch[] {
  const main = 1 / 40;
  // 8.17 units of pitch radius to a tooth on all three wheels, so the teeth really meet.
  const left: [number, number, number] = [-398, -500, 14];
  const right: [number, number, number] = [435, -520, 14];
  const mesh = (teeth: number, at: number[]) => {
    // The angle on the sun where they touch, and the turn that puts a gap there.
    const a = Math.atan2(at[0]!, -(at[1]! + 590)) / TAU;
    return a + 0.5 + (a * 30 - 0.5) / teeth;
  };
  return [
    stand(
      0,
      13,
      (b) => {
        b.put({ x: left[0] }, () => pylon(b, 490));
        b.put({ x: right[0] }, () => pylon(b, 510));
        b.cut("M-60 0L-26 -470H26L60 0Z", C.peacock, { thick: 0.3 });
        b.line(
          "M-46 -60L36 -160M46 -60L-36 -160M-40 -180L32 -280M40 -180L-32 -280M-34 -300L28 -400M34 -300L-28 -400",
          9,
          C.gold,
        );
      },
      { at: [0, -590, 0], draw: sunRays, move: turnBy(main) },
      { at: [0, -590, 34], draw: sunFace, move: sway(0.03, 9) },
      {
        at: left,
        draw: (b) => wheel(b, 20, 153, C.peacock, C.gold, C.vermilion, 5),
        move: turnBy(-main * 1.5, mesh(20, left)),
      },
      {
        at: right,
        draw: (b) => wheel(b, 24, 184, C.peacock, C.gold, C.vermilion, 6),
        move: turnBy(-main * 1.25, mesh(24, right)),
      },
    ),
    stand(-30, 13.9, (b) => hill(b, 1000, 470, "#e8620f", C.gold, C.white)),
    stand(32, 13.9, (b) => hill(b, 1000, 420, "#e8620f", C.gold, C.white)),
    stand(-38, 11.2, (b) => {
      hill(b, 640, 300, C.leaf, C.lime, C.gold);
      b.put({ x: -60, s: 0.8 }, () => bush(b, 1, C.peacock, "#19a7a8", C.vermilion, 21));
    }),
    stand(38, 11.2, (b) => {
      hill(b, 640, 270, C.leaf, C.lime, C.gold);
      b.put({ x: 70, s: 0.8 }, () => bush(b, 1, C.peacock, "#19a7a8", C.rani, 27));
    }),
    stand(-54, 8.9, (b) => sunflower(b, 560, 1), {
      at: [0, -570, 26],
      draw: (b) => blossomCog(b, C.vermilion, C.rani),
      move: turnBy(main * 1.4),
    }),
    stand(54, 8.8, (b) => sunflower(b, 640, -1), {
      at: [0, -650, 26],
      draw: (b) => blossomCog(b, C.rani, C.peacock),
      move: turnBy(-main * 1.4),
    }),
  ];
}

function pylon(b: Board, h: number) {
  b.cut(`M-70 0L-18 ${-h}H18L70 0Z`, C.vermilion, { thick: 0.2 });
  b.line(`M-48 -40L40 -130M48 -40L-40 -130M-42 -150L32 -250M42 -150L-32 -250`, 8, C.white);
}

function blossomCog(b: Board, a: string, eye: string) {
  b.cut(
    around(14, (deg) => petal(deg, 60, 176, 28)),
    C.white,
    { thick: 0.08 },
  );
  b.cut(cog(14, 112, 26), a, { up: 0.08, thick: 0.1 });
  b.fill(dots(14, 94, 9), C.gold);
  b.cut(disc(0, 0, 66), eye, { up: 0.15, thick: 0.1 });
  b.fill(dots(6, 40, 9) + dots(12, 20, 3.4) + disc(0, 0, 10), C.gold);
}

/* ------------------------------------------------------------------ vermilion: a street at dusk */

type House = {
  w: number;
  h: number;
  wall: string;
  roof: string;
  trim: string;
  top: "gable" | "dome" | "flat" | "steps";
  rows: number;
  cols: number;
  seed: number;
  up?: number;
};

const LAMP = "#ffc94a";

function windowAt(
  b: Board,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
  trim: string,
) {
  const d = `M${x - w / 2} ${y}V${y - h * 0.62}C${x - w / 2} ${y - h * 0.9} ${x - w * 0.2} ${y - h * 0.94} ${x} ${y - h * 1.08}C${x + w * 0.2} ${y - h * 0.94} ${x + w / 2} ${y - h * 0.9} ${x + w / 2} ${y - h * 0.62}V${y}Z`;
  b.line(d, 17).line(d, 9, trim);
  b.fill(d, lit ? LAMP : "#33204a", lit ? 1.7 : 1);
  if (lit) b.fill(disc(x, y - h * 0.3, w * 0.24, h * 0.24), "#fff1b8", 1.9);
  b.line(`M${x} ${y}V${y - h}M${x - w / 2} ${y - h * 0.5}H${x + w / 2}`, 4.5);
  b.fill(box(x - w / 2 - 14, y, w + 28, 11), INK).fill(box(x - w / 2 - 10, y + 2, w + 20, 6), trim);
}

function house(b: Board, o: House) {
  const { w, h, wall, roof, trim, top, rows, cols, seed, up = 0 } = o;
  const l = -w / 2;
  if (top === "dome") {
    b.cut(`M0 ${-h - w * 0.62}V${-h - w * 0.36}`, roof);
    b.line(`M0 ${-h - w * 0.4}V${-h - w * 0.66}`, 9);
    b.cut(
      `M${-w * 0.38} ${-h}C${-w * 0.58} ${-h - w * 0.26} ${-w * 0.16} ${-h - w * 0.36} 0 ${-h - w * 0.52}C${w * 0.16} ${-h - w * 0.36} ${w * 0.58} ${-h - w * 0.26} ${w * 0.38} ${-h}Z`,
      roof,
      { up: up + 0.02 },
    );
    b.line(
      `M${-w * 0.2} ${-h - 4}C${-w * 0.32} ${-h - w * 0.24} ${-w * 0.1} ${-h - w * 0.34} 0 ${-h - w * 0.48}C${w * 0.1} ${-h - w * 0.34} ${w * 0.32} ${-h - w * 0.24} ${w * 0.2} ${-h - 4}M0 ${-h - 4}V${-h - w * 0.46}`,
      5,
    );
    b.cut(disc(0, -h - w * 0.68, w * 0.05), C.gold, { up: up + 0.04, ink: 5 });
  }
  if (top === "steps")
    b.cut(
      `M${-w * 0.4} ${-h}V${-h - 50}H${-w * 0.26}V${-h - 96}H${-w * 0.12}V${-h - 140}H${w * 0.12}V${-h - 96}H${w * 0.26}V${-h - 50}H${w * 0.4}V${-h}Z`,
      roof,
      { up },
    );
  b.cut(box(l, -h, w, h), wall, { up: up + 0.03, thick: 0.34 });
  b.fill(box(l + 6, -h + 6, w * 0.09, h - 12), shade(wall, 0.2));
  b.fill(box(w / 2 - w * 0.09 - 6, -h + 6, w * 0.09, h - 12), shade(wall, -0.16));
  // Courses of paint between the floors.
  const door = Math.min(170, h * 0.3);
  const floor = (h - door - 40) / rows;
  for (let r = 0; r < rows; r++) {
    const y = -door - 24 - r * floor;
    b.fill(box(l + 4, y - 3, w - 8, 12), INK).fill(box(l + 4, y, w - 8, 6), trim);
    const ww = Math.min(54, (w / cols) * 0.5);
    for (let c = 0; c < cols; c++)
      windowAt(
        b,
        l + ((c + 0.5) * w) / cols,
        y - floor * 0.2,
        ww,
        Math.min(92, floor * 0.56),
        chance(seed + r * 7 + c * 3) > 0.3,
        trim,
      );
  }
  const dw = Math.min(84, w * 0.36);
  b.cut(
    `M${-dw / 2} 0V${-door * 0.6}A${dw / 2} ${dw / 2} 0 0 1 ${dw / 2} ${-door * 0.6}V0Z`,
    roof,
    { up: up + 0.08, ink: 7 },
  );
  b.line(`M0 0V${-door * 0.6 - dw * 0.44}`, 4).fill(disc(9, -door * 0.32, 5), C.gold);
  if (top === "gable") {
    const e = 26;
    b.cut(poly(l - e, -h + 14, 0, -h - w * 0.52, w / 2 + e, -h + 14), roof, {
      up: up + 0.14,
      thick: 0.3,
    });
    let tiles = "";
    for (let r = 1; r < 5; r++) {
      const y = -h + 14 - (r * w * 0.5) / 5.4;
      const half = (w / 2 + e) * (1 - r / 5.4) - 12;
      const n = Math.max(1, Math.round(half / 20));
      for (let i = 0; i < n; i++)
        tiles += `M${-half + (i * 2 * half) / n} ${y}a${half / n} ${half / n} 0 0 0 ${(2 * half) / n} 0`;
    }
    b.line(tiles, 4.4);
    b.fill(disc(0, -h - w * 0.14, w * 0.075), INK).fill(
      disc(0, -h - w * 0.14, w * 0.055),
      LAMP,
      1.6,
    );
  } else {
    b.cut(scallops(l - 16, -h - 20, w + 32, 30, Math.max(4, Math.round(w / 46)), 17), trim, {
      up: up + 0.12,
      ink: 6,
    });
    b.fill(
      Array.from({ length: Math.round(w / 30) }, (_, i) => disc(l + 14 + i * 30, -h - 2, 5)).join(
        "",
      ),
      roof,
    );
  }
}

const gatehouse: Draw = (b) => {
  house(b, {
    w: 300,
    h: 600,
    wall: C.marigold,
    roof: C.peacock,
    trim: C.white,
    top: "dome",
    rows: 2,
    cols: 2,
    seed: 4,
    up: 0.1,
  });
  // The clock over the gate, lit from behind.
  b.put({ y: -520 }, () => {
    b.cut(cog(20, 84, 12), C.rani, { up: 0.32, thick: 0.18, shadow: "#a4640c" });
    b.fill(disc(0, 0, 68), INK).fill(disc(0, 0, 63), "#ffe9a0", 1.5);
    b.fill(dots(12, 50, 5), INK);
  });
  for (const s of [-1, 1])
    b.put({ x: s * 262, sx: s }, () =>
      house(b, {
        w: 200,
        h: 430,
        wall: "#e0457d",
        roof: C.leaf,
        trim: C.gold,
        top: "dome",
        rows: 2,
        cols: 2,
        seed: 11 + s,
        up: 0,
      }),
    );
};

const hands: Draw = (b) => {
  b.line("M0 10L0 -46", 9);
  b.fill(disc(0, 0, 9), C.vermilion);
};

function kite(b: Board, a: string, c: string) {
  b.cut("M0 -150L108 -20L0 150L-108 -20Z", a, { thick: 0.05, ink: 6 });
  b.fill("M0 -142L100 -20H0ZM0 142L-100 -20H0Z", c);
  b.line("M0 -146V146M-104 -20H104", 5);
  b.fill(disc(0, -20, 34), INK)
    .fill(disc(0, -20, 28), C.white)
    .fill(disc(0, -20, 12), a);
  b.line("M0 150C40 210 -44 260 0 320C40 380 -30 410 6 470", 5);
  for (const [x, y, rot] of [
    [10, 214, 30],
    [-8, 296, -24],
    [16, 380, 20],
  ] as const)
    b.put({ x, y, rot }, () =>
      b.cut("M0 0L-34 -20V20ZM0 0L34 -20V20Z", rot > 0 ? C.gold : c, { ink: 4, thick: 0.05 }),
    );
}

const drift = (phase: number) => (o: THREE.Mesh, t: number) => {
  o.rotation.z = 0.22 * Math.sin(t * 0.5 + phase);
  o.position.x = 0.28 * Math.sin(t * 0.37 + phase * 2);
  o.position.y = 0.2 * Math.sin(t * 0.61 + phase);
};

function vermilion(): Sketch[] {
  return [
    stand(
      0,
      13.2,
      gatehouse,
      { at: [0, -520, 36], draw: hands, move: turnBy(1 / 60) },
      {
        at: [0, -520, 38],
        draw: (b) => b.line("M0 8L0 -30", 11),
        move: turnBy(1 / 720, 0.31),
      },
    ),
    stand(-22, 12.6, (b) => {
      b.put({ x: -130 }, () =>
        house(b, {
          w: 230,
          h: 380,
          wall: "#19a7a8",
          roof: C.gold,
          trim: C.white,
          top: "gable",
          rows: 1,
          cols: 2,
          seed: 20,
        }),
      );
      b.put({ x: 110 }, () =>
        house(b, {
          w: 220,
          h: 500,
          wall: C.white,
          roof: C.rani,
          trim: C.peacock,
          top: "steps",
          rows: 2,
          cols: 2,
          seed: 31,
          up: 0.1,
        }),
      );
    }),
    stand(22.5, 12.6, (b) => {
      b.put({ x: -110 }, () =>
        house(b, {
          w: 220,
          h: 460,
          wall: C.lilac,
          roof: C.gold,
          trim: C.white,
          top: "gable",
          rows: 2,
          cols: 2,
          seed: 41,
        }),
      );
      b.put({ x: 124 }, () =>
        house(b, {
          w: 230,
          h: 400,
          wall: "#19a7a8",
          roof: C.white,
          trim: C.gold,
          top: "dome",
          rows: 1,
          cols: 2,
          seed: 57,
          up: 0.1,
        }),
      );
    }),
    stand(-39, 10.8, (b) => {
      b.put({ x: -90 }, () =>
        house(b, {
          w: 230,
          h: 470,
          wall: C.pink,
          roof: C.peacock,
          trim: C.white,
          top: "gable",
          rows: 2,
          cols: 2,
          seed: 63,
        }),
      );
      b.put({ x: 120 }, () =>
        house(b, {
          w: 190,
          h: 300,
          wall: C.marigold,
          roof: C.leaf,
          trim: C.white,
          top: "steps",
          rows: 1,
          cols: 2,
          seed: 70,
          up: 0.12,
        }),
      );
    }),
    stand(39, 10.8, (b) => {
      b.put({ x: 90 }, () =>
        house(b, {
          w: 230,
          h: 500,
          wall: C.marigold,
          roof: C.rani,
          trim: C.white,
          top: "steps",
          rows: 2,
          cols: 2,
          seed: 77,
        }),
      );
      b.put({ x: -120 }, () =>
        house(b, {
          w: 190,
          h: 290,
          wall: C.white,
          roof: C.peacock,
          trim: C.gold,
          top: "gable",
          rows: 1,
          cols: 2,
          seed: 85,
          up: 0.12,
        }),
      );
    }),
    stand(-57, 8.7, (b) =>
      house(b, {
        w: 290,
        h: 620,
        wall: "#0f7480",
        roof: C.gold,
        trim: C.white,
        top: "gable",
        rows: 3,
        cols: 2,
        seed: 92,
      }),
    ),
    stand(57, 8.7, (b) =>
      house(b, {
        w: 290,
        h: 600,
        wall: "#e0457d",
        roof: C.peacock,
        trim: C.gold,
        top: "dome",
        rows: 3,
        cols: 2,
        seed: 99,
      }),
    ),
    hang(0, 11.2, 6.2, {
      draw: (b) => garland(b, 1120, 150, 8),
      move: (o, t) => (o.rotation.x = Math.sin(t * 0.9) * 0.05),
    }),
    hang(-18, 12, 6, {
      draw: (b) => b.put({ s: 0.8 }, () => kite(b, C.gold, C.rani)),
      move: drift(0),
    }),
    hang(20, 11.8, 6.4, {
      draw: (b) => b.put({ s: 0.72 }, () => kite(b, "#19a7a8", C.white)),
      move: drift(2.4),
    }),
    hang(41, 9.8, 6, {
      draw: (b) => b.put({ s: 0.7 }, () => kite(b, C.lime, C.indigo)),
      move: drift(4),
    }),
  ];
}

/* ------------------------------------------------------------------ leaf */

const trunk = (b: Board, h: number, sx: number) =>
  b.put({ sx }, () => {
    b.cut(
      `M-46 0C-40 ${-h * 0.3} -16 ${-h * 0.7} 30 ${-h}L64 ${-h + 8}C28 ${-h * 0.68} 26 ${-h * 0.3} 46 0Z`,
      C.clay,
      { thick: 0.24 },
    );
    let rings = "";
    const n = Math.round(h / 52);
    for (let i = 1; i < n; i++) {
      const k = i / n;
      const mid = 44 * k ** 1.9;
      rings += `M${mid - 40 + 20 * k} ${-h * k}q${36 - 12 * k} 16 ${74 - 24 * k} -4`;
    }
    b.line(rings, 8);
    b.fill(
      `M-34 -8C-28 ${-h * 0.3} -8 ${-h * 0.68} 36 ${-h + 6}L44 ${-h + 8}C4 ${-h * 0.68} -14 ${-h * 0.3} -20 -8Z`,
      "#ff9155",
    );
  });

/** One arching frond: a smooth back, and leaflets hanging from the other side. */
function frond(
  b: Board,
  sx: number,
  reach: number,
  lift: number,
  a: string,
  c: string,
  up: number,
) {
  const spine = (t: number): [number, number] => [
    reach * t,
    -lift * 3.2 * t * (1 - t) + t * t * lift * 0.7,
  ];
  const p = (t: number, off: number): string => {
    const [x, y] = spine(t);
    const [x2, y2] = spine(t + 0.01);
    const l = Math.hypot(x2 - x, y2 - y);
    return `${(x - ((y2 - y) / l) * off).toFixed(1)} ${(y + ((x2 - x) / l) * off).toFixed(1)}`;
  };
  b.put({ sx }, () => {
    const count = 9;
    let d = "M0 6";
    for (let i = 1; i <= 8; i++) d += `L${p(i / 8, -16 * Math.sin(Math.PI * (0.1 + i / 8.9)))}`;
    let ribs = "";
    for (let i = count; i > 0; i--) {
      const t = i / count;
      const long = 34 + 92 * Math.sin(Math.PI * (0.12 + t * 0.7));
      d += `Q${p(t - 0.01, long * 0.5)} ${p(Math.min(1.04, t + 0.05), long)}Q${p(t - 0.07, long * 0.62)} ${p(t - 0.085, 13)}`;
      ribs += `M${p(t - 0.05, 0)}Q${p(t - 0.02, long * 0.4)} ${p(t + 0.02, long * 0.74)}`;
    }
    b.cut(`${d}Z`, a, { up, ink: 5, thick: 0.07 });
    let back = "M4 0";
    for (let i = 1; i <= 8; i++) back += `L${p((i / 8) * 0.97, 0)}`;
    b.line(back, 9, c).line(ribs, 4);
  });
}

/** The crown of a palm. Origin where the fronds meet. */
const crown =
  (a: string, c: string): Draw =>
  (b) => {
    for (const sx of [-1, 1]) {
      b.put({ rot: sx * 26 }, () => frond(b, sx, 270, 90, shade(a, -0.12), c, 0.04 + sx * 0.02));
      b.put({ rot: sx * -76 }, () => frond(b, sx, 250, 70, a, c, 0.12 + sx * 0.02));
      b.put({ rot: sx * -8 }, () => frond(b, sx, 350, 120, a, c, 0.2 + sx * 0.02));
      b.put({ rot: sx * -44 }, () => frond(b, sx, 330, 110, c, a, 0.28 + sx * 0.02));
    }
    b.cut(disc(-30, 26, 32) + disc(34, 30, 32) + disc(2, 48, 32), C.marigold, { up: 0.4, ink: 6 });
    b.fill(disc(-38, 16, 8) + disc(26, 20, 8) + disc(-6, 38, 8), C.white);
  };

const palm = (at: number, r: number, h: number, sx: number, a: string, c: string, phase: number) =>
  stand(at, r, (b) => trunk(b, h, sx), {
    at: [46 * sx, -h + 6, 16],
    draw: crown(a, c),
    move: sway(0.035, 6.5, phase),
  });

const petalSun: Draw = (b) => {
  b.cut(
    around(24, (deg) => petal(deg, 150, 352, 40)),
    C.vermilion,
    { thick: 0.08 },
  );
  b.fill(
    around(24, (deg) => petal(deg, 210, 322, 16)),
    C.pink,
  );
  b.cut(
    around(24, (deg) => petal(deg + 7.5, 110, 278, 34)),
    C.marigold,
    { up: 0.1, thick: 0.08 },
  );
  b.fill(
    around(24, (deg) => petal(deg + 7.5, 180, 250, 11)),
    C.white,
  );
};
const sunHeart: Draw = (b) => {
  b.cut(disc(0, 0, 170), C.gold, { ink: 8, shadow: "#a4640c" });
  b.fill(disc(0, 0, 150), INK).fill(disc(0, 0, 144), C.rani);
  b.fill(
    around(12, (deg) => petal(deg, 50, 138, 24)),
    C.white,
  );
  b.fill(
    around(12, (deg) => petal(deg, 70, 120, 12)),
    "#0f7480",
  );
  b.fill(dots(12, 128, 8, 15), C.gold);
  b.cut(disc(0, 0, 56), C.vermilion, { up: 0.08 }).fill(dots(8, 36, 7) + disc(0, 0, 16), C.gold);
};

function parrot(b: Board, a: string, wing: string, tail: string) {
  // Faces right, feet on 0,0.
  b.cut(
    "M-34 -10C-90 60 -120 150 -124 236C-84 214 -30 120 6 14ZM-10 0C-40 90 -50 170 -40 230C-10 180 20 90 26 10Z",
    tail,
    { ink: 5 },
  );
  b.cut(
    "M36 -226C96 -226 112 -170 92 -120C76 -60 60 -10 0 16C-50 20 -78 -20 -62 -70C-44 -130 -34 -226 36 -226Z",
    a,
    { up: 0.06 },
  );
  b.fill(
    "M36 -218C78 -218 96 -190 92 -156C60 -140 20 -150 -4 -176C6 -204 18 -218 36 -218Z",
    C.vermilion,
  );
  b.cut("M-10 -130C-60 -110 -96 -30 -88 50C-40 40 24 -20 22 -84C20 -114 8 -130 -10 -130Z", wing, {
    up: 0.12,
    ink: 6,
  });
  b.line("M-16 -98C-46 -72 -64 -20 -68 22M4 -90C-18 -56 -34 -20 -44 4", 6, C.gold);
  b.cut("M88 -196C132 -196 136 -150 104 -132C110 -152 100 -164 84 -166Z", C.gold, {
    up: 0.1,
    ink: 5,
  });
  b.fill(disc(52, -186, 17), C.white)
    .line(disc(52, -186, 17), 4.5)
    .fill(disc(56, -186, 8), INK);
  b.line("M-6 14V34M20 8V30", 9, C.gold);
}

const perch: Draw = (b) => {
  // Hook at 0,0: a branch swung on two ropes with a pair of parrots on it.
  b.line(`M-190 -${ROPE}V0L-170 300M190 -${ROPE}V0L170 300`, 6, "#ffe3a8");
  b.line("M-240 304C-100 316 100 296 250 310", 26).line(
    "M-240 304C-100 316 100 296 250 310",
    14,
    C.clay,
  );
  b.put({ x: -240, y: 304, rot: -64 }, () => leaf(b, 120, 30, C.leaf, C.lime, 0.1));
  b.put({ x: 250, y: 310, rot: 66 }, () => leaf(b, 130, 32, C.leaf, C.lime, 0.1));
  b.put({ x: -84, y: 274, s: 0.9 }, () => parrot(b, "#19a7a8", C.indigo, C.rani));
  b.put({ x: 92, y: 272, s: 0.9, sx: -1 }, () => parrot(b, C.marigold, "#ff7a2f", C.peacock));
};

/** Mango leaves in a fan, with fruit. */
function mango(b: Board, sx: number, s: number) {
  b.put({ sx, s }, () => {
    b.line("M0 0C-10 -200 20 -380 90 -560", 30).line("M0 0C-10 -200 20 -380 90 -560", 16, C.clay);
    const at: [number, number, number, number][] = [
      [0, -120, -76, 300],
      [2, -160, 66, 320],
      [6, -260, -62, 330],
      [14, -300, 74, 330],
      [36, -400, -46, 330],
      [48, -430, 70, 290],
      [86, -540, -20, 310],
      [90, -540, 38, 300],
    ];
    at.forEach(([x, y, rot, L], i) =>
      b.put({ x, y, rot }, () =>
        leaf(b, L, 50, i % 2 ? "#4fae3f" : C.lime, i % 2 ? "#b7dd5a" : "#d8ec7a", i * 0.05),
      ),
    );
    for (const [x, y] of [
      [-110, -190],
      [150, -230],
      [-70, -400],
    ] as const)
      b.put({ x, y, rot: x > 0 ? -16 : 16 }, () => {
        b.cut("M0 -50C44 -50 62 0 40 44C24 74 -30 74 -46 30C-58 -8 -40 -50 0 -50Z", C.marigold, {
          up: 0.48,
          ink: 6,
        });
        b.fill("M10 -42C44 -34 54 4 36 40C26 58 6 62 -8 58C30 40 40 -4 10 -42Z", C.vermilion);
        b.fill(disc(-20, -18, 8, 13), C.white);
      });
  });
}

function leafSet(): Sketch[] {
  const sun = turnBy(1 / 90);
  return [
    stand(
      0,
      13.3,
      (b) => b.cut("M-40 0L-20 -470H20L40 0Z", C.clay, { thick: 0.2 }),
      { at: [0, -590, 20], draw: petalSun, move: sun },
      { at: [0, -590, 42], draw: sunHeart, move: turnBy(-1 / 120) },
    ),
    stand(-31, 13.9, (b) => hill(b, 1000, 430, "#7dbb3c", "#d8ec7a", C.white)),
    stand(31, 13.9, (b) => hill(b, 1000, 470, "#7dbb3c", "#d8ec7a", C.white)),
    palm(-24, 12.2, 560, -1, "#4fae3f", C.lime, 0),
    palm(26, 12, 610, 1, "#4fae3f", C.lime, 2),
    stand(42, 10.6, (b) => {
      trunk(b, 420, 1);
      b.put({ x: 46, y: -414, s: 0.9 }, () => crown(C.lime, "#d8ec7a")(b));
    }),
    stand(-57, 8.8, (b) => mango(b, 1, 1.12)),
    stand(58, 8.7, (b) => mango(b, -1, 1.16)),
    stand(-40, 10.4, (b) => bush(b, 1.05, "#19a7a8", "#7fd6cf", C.rani, 41)),
    hang(-14, 11.2, 6.4, {
      draw: (b) => b.put({ s: 0.82 }, () => perch(b)),
      move: sway(0.05, 5.5),
    }),
  ];
}

/* ------------------------------------------------------------------ indigo: night */

const halo: Draw = (b) => {
  b.cut(
    around(20, (deg, i) => petal(deg, 190, i % 2 ? 372 : 330, 30)),
    "#6b62d6",
    { thick: 0.08 },
  );
  b.fill(
    around(20, (deg, i) => petal(deg, 240, i % 2 ? 340 : 300, 11)),
    "#b9a4ea",
  );
  b.cut(disc(0, 0, 262), "#4a43b8", { up: 0.08, thick: 0.1 });
  b.fill(dots(30, 240, 8), "#ffe9a8", 1.3);
};
const moon: Draw = (b) => {
  b.cut(disc(0, 0, 216), "#ffe9a8", { ink: 9, thick: 0.24, glow: 1.9 });
  b.fill("M70 -198A210 210 0 0 1 70 198A250 250 0 0 0 70 -198Z", C.marigold, 1.7);
  b.fill(
    disc(-40, -140, 16) + disc(24, -164, 10) + disc(-128, -84, 11) + disc(-20, 150, 14),
    "#f3cf7a",
    1.7,
  );
  b.fill(disc(-104, 44, 32) + disc(58, 44, 32), "#ff9d7a", 1.6);
  b.line("M-134 -22Q-94 14 -52 -20M8 -20Q48 14 88 -22", 11);
  b.line("M-120 0L-130 14M-96 6L-98 22M-70 0L-62 14M22 0L14 14M46 6L48 22M72 0L80 14", 6);
  b.line("M-134 -66Q-94 -96 -56 -68M8 -68Q48 -96 90 -66", 9);
  b.line("M-22 -8C-54 40 -48 56 -10 54", 8);
  b.fill("M-62 92Q-36 82 -20 90Q-4 82 24 92Q-18 128 -62 92Z", C.rani);
  b.line("M-72 88Q-18 116 34 88M-62 92Q-36 82 -20 90Q-4 82 24 92Q-18 128 -62 92Z", 6);
};

/** Stars and small moons threaded on strings, hook at 0,0. */
function starString(b: Board, seed: number, count: number) {
  for (let s = 0; s < count; s++) {
    const x = (s - (count - 1) / 2) * 105;
    const long = 180 + chance(seed + s * 3) * 290;
    b.line(`M${x} -${ROPE}V${long}`, 3.4, "#c9c4ff");
    const big = 46 + chance(seed + s) * 28;
    b.put({ x, y: long + big * 0.7, rot: chance(seed + s * 5) * 16 - 8 }, () => {
      b.cut(star(0, 0, big, 5, 0.46), C.gold, { ink: 5, thick: 0.1, glow: 2.1 });
      b.fill(star(0, 0, big * 0.5, 5, 0.46), "#fff1b8", 2.2);
    });
    b.cut(star(x, long * 0.5, 26, 4, 0.3) + disc(x, long * 0.76, 9), C.white, {
      ink: 4,
      thick: 0.08,
      glow: 1.8,
    });
  }
}

const sleepers =
  (seed: number, sx: number): Draw =>
  (b) => {
    hill(b, 1080, 330, "#3a35a8", "#5a54cc", "#b9a4ea");
    b.put({ sx }, () => {
      const cottage = (x: number, y: number, s: number, wall: string, roof: string, k: number) =>
        b.put({ x, y, s }, () =>
          house(b, {
            w: 170,
            h: 170,
            wall,
            roof,
            trim: "#b9a4ea",
            top: k % 2 ? "gable" : "dome",
            rows: 1,
            cols: 2,
            seed: seed + k * 5,
            up: 0.16 + k * 0.05,
          }),
        );
      cottage(-190, -196, 0.86, "#4f49c0", C.peacock, 1);
      cottage(-30, -262, 0.9, "#6b62d6", C.rani, 2);
      cottage(150, -216, 0.82, "#4f49c0", "#19a7a8", 3);
    });
  };

function nightTree(b: Board, h: number, a: string, c: string) {
  b.cut(`M-22 0V-150H22V0Z`, "#7a3b52", { thick: 0.2 });
  b.cut(
    `M0 ${-h}C100 ${-h * 0.74} 170 ${-h * 0.42} 122 ${-h * 0.2}C90 -90 -90 -90 -122 ${-h * 0.2}C-170 ${-h * 0.42} -100 ${-h * 0.74} 0 ${-h}Z`,
    a,
    { up: 0.08 },
  );
  b.fill(
    `M0 ${-h * 0.97}C94 ${-h * 0.74} 156 ${-h * 0.42} 114 ${-h * 0.21}C86 -100 30 -98 4 -100C80 ${-h * 0.4} 60 ${-h * 0.7} 0 ${-h * 0.97}Z`,
    c,
  );
  let ribs = `M0 -60V${-h * 0.86}`;
  for (let i = 1; i < 7; i++) {
    const y = -h * (0.12 + i * 0.105);
    const w = 96 * Math.sin(Math.PI * (0.3 + i * 0.085));
    ribs += `M0 ${y}Q${w * 0.5} ${y - 8} ${w} ${y - 50}M0 ${y}Q${-w * 0.5} ${y - 8} ${-w} ${y - 50}`;
  }
  b.line(ribs, 5.5);
}

const owl: Draw = (b) => {
  b.cut(
    "M-70 -20C-92 -110 -70 -176 -62 -204L-26 -184H26L62 -204C70 -176 92 -110 70 -20C40 6 -40 6 -70 -20Z",
    "#e0632f",
    { up: 0.2 },
  );
  b.fill("M-36 -14C-48 -60 -30 -100 0 -100C30 -100 48 -60 36 -14C20 -4 -20 -4 -36 -14Z", "#ffd9a0");
  b.line(
    "M-20 -78q10 14 20 0q10 14 20 0M-28 -54q14 14 28 0q14 14 28 0M-20 -30q10 14 20 0q10 14 20 0",
    4.5,
  );
  b.fill(disc(-30, -138, 31) + disc(30, -138, 31), INK).fill(
    disc(-30, -138, 26) + disc(30, -138, 26),
    C.white,
    1.1,
  );
  b.fill(disc(-26, -136, 14) + disc(26, -136, 14), INK).fill(
    disc(-31, -142, 5) + disc(21, -142, 5),
    C.white,
  );
  b.fill("M-9 -122L9 -122L0 -100Z", C.gold).line("M-9 -122L9 -122L0 -100Z", 4);
  b.line("M-26 2V14M-12 4V16M26 2V14M12 4V16", 7, C.gold);
};

function indigo(): Sketch[] {
  const slide = (size: number, phase: number) => (o: THREE.Mesh, t: number) => {
    o.position.x = Math.sin(t * 0.16 + phase) * size;
  };
  return [
    stand(
      0,
      13.3,
      (b) => b.cut("M-34 0L-18 -420H18L34 0Z", "#4a43b8", { thick: 0.2 }),
      { at: [0, -590, 20], draw: halo, move: turnBy(1 / 110) },
      { at: [0, -590, 46], draw: moon, move: sway(0.035, 10) },
    ),
    stand(-28, 13.8, sleepers(5, 1)),
    stand(28, 13.8, sleepers(12, -1)),
    hang(-23, 12.4, 7.2, { draw: (b) => starString(b, 4, 4), move: sway(0.018, 8) }),
    hang(24, 12.2, 7.2, { draw: (b) => starString(b, 31, 4), move: sway(0.018, 9, 2) }),
    hang(-44, 9.6, 6.8, { draw: (b) => starString(b, 52, 3), move: sway(0.022, 7, 1) }),
    hang(45, 9.6, 6.8, { draw: (b) => starString(b, 71, 3), move: sway(0.022, 7.7, 3) }),
    stand(-39, 11, (b) => {
      b.put({ x: -90 }, () => nightTree(b, 520, "#0f7480", "#19a7a8"));
      b.put({ x: 110 }, () => nightTree(b, 380, "#6b62d6", "#8f86ee"));
    }),
    stand(40, 11, (b) => {
      b.put({ x: 90 }, () => nightTree(b, 540, "#6b62d6", "#8f86ee"));
      b.put({ x: -110 }, () => nightTree(b, 390, "#0f7480", "#19a7a8"));
    }),
    stand(-58, 8.7, (b) => {
      nightTree(b, 720, "#19808c", "#27b1b2");
      b.line("M60 -300C120 -300 160 -310 210 -330", 22).line(
        "M60 -300C120 -300 160 -310 210 -330",
        11,
        "#7a3b52",
      );
      b.put({ x: 150, y: -330 }, () => owl(b));
    }),
    stand(59, 8.6, (b) => nightTree(b, 700, "#5a54cc", "#8f86ee")),
    hang(-9, 11.6, 1.7, {
      draw: (b) => {
        cloud(b, 1.05, C.lilac, "#8f86ee");
        b.put({ x: 560, y: -40 }, () => cloud(b, 0.8, "#8f86ee", "#6b62d6"));
      },
      move: slide(0.35, 0),
    }),
  ];
}

const SETS: Record<Tone, () => Sketch[]> = {
  peacock,
  rani,
  marigold,
  vermilion,
  leaf: leafSet,
  indigo,
};

/**
 * The pieces of one painted set, back to front in depth. Nothing is shared between calls but
 * the paint, so a set can be thrown away on its own.
 */
export const sketchSet = (tone: Tone): Sketch[] => SETS[tone]();
