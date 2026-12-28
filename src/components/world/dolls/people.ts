import { Brush, C, INK, dot, type Pt } from "./brush";

type V3 = [number, number, number];

/** Extra turned or carved pieces: hats, buns, braids, beads. Positions are in head space. */
export type Part = { at: V3; rot?: V3; color: string; matte?: boolean } & (
  | { kind: "lathe"; p: Pt[]; art?: (b: Brush) => void }
  | { kind: "ball"; r: number; s?: V3 }
  | { kind: "ring"; R: number; r: number }
);

export type Person = {
  body: Pt[];
  headScale: [number, number];
  garment: string;
  skin: string;
  paintBody: (b: Brush) => void;
  paintHead: (b: Brush) => void;
  parts: Part[];
};

export const HEAD: Pt[] = [
  [0.17, 0],
  [0.36, 0.05],
  [0.485, 0.24],
  [0.5, 0.45],
  [0.445, 0.68],
  [0.27, 0.86],
  [0.0, 0.93],
];

const BODY: Record<"bell" | "broad" | "skirt" | "slim" | "barrel", Pt[]> = {
  bell: [
    [0.6, 0],
    [0.65, 0.07],
    [0.6, 0.35],
    [0.46, 0.75],
    [0.37, 0.98],
    [0.18, 1.12],
  ],
  broad: [
    [0.56, 0],
    [0.62, 0.08],
    [0.64, 0.5],
    [0.6, 0.86],
    [0.42, 1.08],
    [0.18, 1.15],
  ],
  skirt: [
    [0.62, 0],
    [0.68, 0.08],
    [0.6, 0.36],
    [0.41, 0.64],
    [0.45, 0.88],
    [0.34, 1.05],
    [0.17, 1.12],
  ],
  slim: [
    [0.45, 0],
    [0.49, 0.07],
    [0.45, 0.45],
    [0.48, 0.95],
    [0.42, 1.24],
    [0.18, 1.35],
  ],
  barrel: [
    [0.48, 0],
    [0.54, 0.07],
    [0.6, 0.45],
    [0.54, 0.82],
    [0.4, 1.0],
    [0.18, 1.08],
  ],
};

type Face = {
  blush: string;
  lip: string;
  brow?: string;
  browW?: number;
  lashes?: boolean;
  old?: boolean;
};

function face(b: Brush, f: Face) {
  const Y = 100;
  b.path(dot(164, Y + 23, 10) + dot(236, Y + 23, 10), f.blush, undefined, 0, 0.85);
  for (const s of [-1, 1]) {
    const at = (x: number, y: number) => `${200 + s * (21 + x)} ${Y + y}`;
    b.path(
      `M${at(-13, 3)}Q${at(0, -20)} ${at(15, 0)}Q${at(2, 17)} ${at(-13, 3)}Z`,
      C.white,
      INK,
      2.4,
    );
    b.path(dot(200 + s * 21, Y - 0.6, 7.4), INK);
    b.path(dot(200 + s * 21 - 2.6, Y - 3.6, 2.5) + dot(200 + s * 21 + 2.4, Y + 2.2, 1.2), C.white);
    b.line(`M${at(-14, 3)}Q${at(0, -22)} ${at(18, -1)}`, 4.2);
    if (f.lashes) b.line(`M${at(14, -4)}L${at(21, -9)}M${at(9, -8)}L${at(14, -15)}`, 2.8);
    if (f.old) b.line(`M${at(-8, 15)}Q${at(2, 19)} ${at(11, 13)}`, 1.8, f.blush);
    b.line(`M${at(-11, -21)}Q${at(3, -33)} ${at(19, -19)}`, f.browW ?? 4.4, f.brow ?? INK);
  }
  b.line(`M201 ${Y + 7}Q208 ${Y + 20} 199 ${Y + 21}`, 2.8);
  b.path(
    `M185 ${Y + 31}Q194 ${Y + 28} 200 ${Y + 31}Q206 ${Y + 28} 215 ${Y + 31}Q200 ${Y + 50} 185 ${Y + 31}Z`,
    f.lip,
    INK,
    1.8,
  );
  b.line(`M181 ${Y + 29}Q200 ${Y + 41} 219 ${Y + 29}`, 2.6);
}

/** Sleeves folded across the front, meeting at two hands. */
function arms(b: Brush, sleeve: string, cuff: string, skin: string, y = 88) {
  for (const s of [-1, 1]) {
    const X = (v: number) => 200 + s * v;
    b.path(
      `M${X(72)} 34C${X(90)} 62 ${X(74)} ${y + 24} ${X(22)} ${y + 20}L${X(17)} ${y - 2}C${X(38)} ${y - 2} ${X(48)} 66 ${X(44)} 46Z`,
      sleeve,
      INK,
      3,
    );
    b.path(
      `M${X(30)} ${y + 21}L${X(16)} ${y + 20}L${X(13)} ${y - 3}L${X(26)} ${y - 4}Z`,
      cuff,
      INK,
      2.4,
    );
  }
  hands(b, skin, y);
}

function hands(b: Brush, skin: string, y: number) {
  b.path(
    `M214 ${y}C202 ${y - 6} 190 ${y - 2} 187 ${y + 7}C186 ${y + 17} 200 ${y + 22} 214 ${y + 17}Z`,
    skin,
    INK,
    2.6,
  );
  b.line(`M190 ${y + 5}L203 ${y + 7}M190 ${y + 11}L203 ${y + 12}`, 1.8);
}

/** Everything outside the face opening. `front` runs from the right jaw to the left one. */
const hair = (b: Brush, color: string, front: string) =>
  b.path(`M0 0H400V168H274${front}H0Z`, color);

const hoops = (color: string, R = 0.11): Part[] =>
  [-1, 1].map((s) => ({ kind: "ring", R, r: 0.028, at: [s * 0.52, 0.2, 0.05], color }));

const ears = (skin: string): Part[] =>
  [-1, 1].map((s) => ({
    kind: "ball",
    r: 0.1,
    s: [0.6, 1.15, 0.8],
    at: [s * 0.49, 0.42, 0.02],
    color: skin,
  }));

const ring = (
  count: number,
  R: number,
  y: number,
  make: (i: number) => { r: number; color: string },
  z = 0,
): Part[] =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return { kind: "ball", at: [Math.sin(a) * R, y, Math.cos(a) * R + z], ...make(i) };
  });

const braid = (side: number, color: string, bow: string): Part[] => [
  ...[0, 1, 2, 3].map((i): Part => ({
    kind: "ball",
    r: 0.125 - i * 0.012,
    s: [1, 1.1, 1],
    at: [side * (0.5 + i * 0.015), 0.16 - i * 0.18, 0.2 + i * 0.05],
    color,
  })),
  { kind: "ball", r: 0.1, s: [1.3, 0.7, 0.9], at: [side * 0.55, -0.55, 0.4], color: bow },
];

const SKIN = {
  priya: "#c67d48",
  tunde: "#74412a",
  mariela: "#d99560",
  you: "#e3a974",
  samir: "#cf935f",
  nomsa: "#5f3322",
  harpreet: "#b97345",
  amina: "#dfa676",
  jiwoo: "#f6cda6",
  winston: "#855034",
  linh: "#efbf8f",
  adaeze: "#6b3a27",
};

/** The first six are the story six, in payout order. */
export const PEOPLE: Person[] = [
  // Priya: sari, jasmine in her hair
  {
    body: BODY.bell,
    headScale: [1, 1],
    garment: C.rani,
    skin: SKIN.priya,
    paintBody(b) {
      b.dots(118, 16, 3.6, C.gold).dots(136, 16, 3.6, C.gold, 0, 0).dots(56, 16, 3.6, C.gold);
      b.band(0, 26, C.leaf, 0);
      b.path("M168 0Q200 34 232 0Z", SKIN.priya, INK, 2.6);
      b.path("M174 6Q200 38 226 6", undefined, C.gold, 4.5);
      b.path(dot(200, 26, 5), C.gold, INK, 2);
      arms(b, C.rani, C.gold, SKIN.priya, 84);
      b.path("M272 6C262 40 240 66 214 82L142 150H92C140 112 214 60 232 4Z", C.marigold, INK, 3.2);
      b.line("M262 18C246 54 206 82 122 148", 2.6, C.vermilion);
      b.path(
        dot(246, 38, 3.4) +
          dot(226, 62, 3.4) +
          dot(200, 82, 3.4) +
          dot(174, 102, 3.4) +
          dot(150, 121, 3.4) +
          dot(126, 139, 3.4),
        C.rani,
      );
      b.band(152, 48, C.marigold, 3.4).zigzag(158, 22, 20, C.rani, 2).dots(188, 26, 4, C.peacock);
      b.band(178, 2, INK, 0);
    },
    paintHead(b) {
      hair(b, INK, "C278 116 262 72 200 44C138 72 122 116 126 168");
      b.line("M200 44V8", 2.4, "#6b5a78");
      face(b, { blush: "#e2664e", lip: "#b8143f", lashes: true });
      b.path(dot(200, 76, 4.6), C.rani, INK, 1.6);
      b.line("M200 44V58", 2.6, C.gold).path(dot(200, 61, 4), C.gold, INK, 1.6);
      b.path(dot(191, 121, 3), C.gold, INK, 1.4);
    },
    parts: [
      ...ears(SKIN.priya),
      { kind: "ball", r: 0.27, s: [1.1, 0.95, 1], at: [0, 0.9, -0.26], color: INK },
      ...ring(9, 0.29, 0.84, () => ({ r: 0.075, color: C.white }), -0.24),
      ...[-1, 1].flatMap((s): Part[] => [
        { kind: "ball", r: 0.07, at: [s * 0.53, 0.26, 0.08], color: C.gold },
        { kind: "ball", r: 0.095, s: [1, 0.8, 1], at: [s * 0.53, 0.14, 0.08], color: C.gold },
      ]),
      { kind: "ball", r: 0.12, s: [1, 1, 0.6], at: [0.4, 0.68, 0.22], color: C.vermilion },
    ],
  },
  // Tunde: agbada and a tilted fila
  {
    body: BODY.broad,
    headScale: [0.98, 1.02],
    garment: C.sky,
    skin: SKIN.tunde,
    paintBody(b) {
      b.stripes(0, 200, 22, 4, "#8fc9c8");
      arms(b, C.sky, C.peacock, SKIN.tunde, 104);
      b.path("M164 0H236L228 74Q200 98 172 74Z", C.white, INK, 3);
      b.path("M176 0Q200 30 224 0Z", SKIN.tunde, INK, 2.6);
      b.line("M200 24V84", 2.6, C.peacock);
      b.line(
        "M200 38C188 28 180 42 190 48C198 52 200 44 200 38C212 28 220 42 210 48C202 52 200 44 200 38",
        3,
        C.peacock,
      );
      b.line("M200 62C190 54 184 66 192 70M200 62C210 54 216 66 208 70", 3, C.peacock);
      b.band(154, 46, C.peacock, 3.4)
        .diamonds(177, 34, 16, C.white, 2.4)
        .diamonds(177, 16, 16, C.marigold, 0, 0.5);
    },
    paintHead(b) {
      const beard = "#22131a";
      hair(b, beard, "C274 116 276 92 262 66C220 52 180 52 138 66C124 92 126 116 126 168");
      b.path(
        "M136 106C140 160 168 178 200 178C232 178 260 160 264 106C252 134 240 128 222 126C206 122 194 122 178 126C160 128 148 134 136 106Z",
        beard,
      );
      b.path("M182 132Q200 124 218 132Q216 150 200 150Q184 150 182 132Z", SKIN.tunde);
      face(b, { blush: "#96482f", lip: "#c25a4c", brow: beard, browW: 6 });
    },
    parts: [
      ...ears(SKIN.tunde),
      {
        kind: "lathe",
        p: [
          [0.5, 0],
          [0.52, 0.08],
          [0.5, 0.36],
          [0.42, 0.5],
          [0, 0.54],
        ],
        at: [0.05, 0.64, -0.02],
        rot: [-0.08, 0, -0.2],
        color: C.indigo,
        art: (b) =>
          b
            .band(148, 52, C.marigold, 4)
            .zigzag(156, 36, 14, C.vermilion, 2.6)
            .diamonds(104, 44, 12, C.sky, 2.6, 0.7)
            .dots(104, 12, 6, C.vermilion),
      },
    ],
  },
  // Mariela: braids, a flower crown, embroidered blouse
  {
    body: BODY.skirt,
    headScale: [1.02, 0.98],
    garment: C.vermilion,
    skin: SKIN.mariela,
    paintBody(b) {
      b.band(0, 88, C.white, 0);
      arms(b, C.white, C.rani, SKIN.mariela, 70);
      b.path("M166 0H234Q232 40 200 42Q168 40 166 0Z", C.leaf, INK, 3);
      b.path("M176 0Q200 26 224 0Z", SKIN.mariela, INK, 2.6);
      b.flower(200, 33, 7, C.marigold, C.vermilion)
        .flower(180, 26, 6, C.pink, C.rani)
        .flower(220, 26, 6, C.pink, C.rani);
      b.band(92, 12, C.peacock, 3).dots(98, 24, 3, C.gold);
      b.band(118, 7, C.marigold, 2.4);
      b.flowers(147, 12, 12, C.white, C.marigold).leaves(147, 18, 12, C.lime, 0);
      b.band(170, 30, C.peacock, 3)
        .scallops(170, 14, 20, C.marigold, 2.4)
        .dots(191, 20, 3.6, C.white);
    },
    paintHead(b) {
      hair(b, "#2a1720", "C278 118 266 76 200 54C134 76 122 118 126 168");
      b.line("M200 54V6", 2.4, "#6b4a55");
      face(b, { blush: "#ec6f58", lip: "#cc2140", lashes: true, browW: 5.4 });
    },
    parts: [
      ...ears(SKIN.mariela),
      ...braid(-1, "#2a1720", C.rani),
      ...braid(1, "#2a1720", C.rani),
      ...ring(13, 0.43, 0.7, (i) => ({
        r: i % 2 ? 0.105 : 0.14,
        color: [C.rani, C.leaf, C.marigold, C.leaf, C.white, C.leaf, C.vermilion][i % 7]!,
      })),
      { kind: "ball", r: 0.06, at: [0, 0.71, 0.56], color: C.gold },
      { kind: "ball", r: 0.075, at: [-0.53, 0.25, 0.08], color: C.gold },
      { kind: "ball", r: 0.075, at: [0.53, 0.25, 0.08], color: C.gold },
    ],
  },
  // You: beanie, stripes and dungarees
  {
    body: BODY.barrel,
    headScale: [1.02, 1],
    garment: C.white,
    skin: SKIN.you,
    paintBody(b) {
      for (const y of [14, 34, 54, 74, 94]) b.band(y, 9, C.rani, 0);
      arms(b, C.white, C.rani, SKIN.you, 82);
      b.path("M118 58L134 76M282 58L266 76", undefined, C.rani, 8);
      b.band(116, 84, C.peacock, 3.2);
      b.path("M164 118V46H236V118", C.peacock, INK, 3);
      b.path("M174 74H226V92Q200 104 174 92Z", "#0b5a63", INK, 2.6);
      b.path("M166 50L154 0H142L164 62ZM234 50L246 0H258L236 62Z", C.peacock, INK, 2.8);
      b.path(dot(172, 55, 5) + dot(228, 55, 5), C.gold, INK, 2);
      hands(b, SKIN.you, 90);
      b.line("M200 128V200", 2.6).line(
        "M140 134Q150 150 168 134M260 134Q250 150 232 134",
        2.6,
        C.sky,
      );
      b.band(184, 16, C.sky, 2.8);
    },
    paintHead(b) {
      const brown = "#5a2c1a";
      hair(
        b,
        brown,
        "V150C270 128 262 96 258 74C242 84 226 82 216 66C204 82 178 86 160 70C146 84 134 116 134 150L126 168",
      );
      face(b, { blush: "#ef8060", lip: "#cf4a44", brow: brown, browW: 5 });
      b.path(
        dot(180, 119, 1.8) + dot(187, 123, 1.8) + dot(213, 123, 1.8) + dot(220, 119, 1.8),
        "#a8603c",
      );
    },
    parts: [
      ...ears(SKIN.you),
      {
        kind: "lathe",
        p: [
          [0.51, 0],
          [0.55, 0.05],
          [0.54, 0.17],
          [0.5, 0.2],
          [0.44, 0.4],
          [0.24, 0.55],
          [0, 0.6],
        ],
        at: [0, 0.6, -0.03],
        rot: [-0.1, 0, 0.05],
        color: C.marigold,
        matte: true,
        art: (b) =>
          b
            .stripes(0, 200, 26, 3.4, "#e08c08")
            .band(142, 58, C.vermilion, 3.4)
            .stripes(142, 58, 40, 3, "#a82508"),
      },
      { kind: "ball", r: 0.15, at: [0.03, 1.24, -0.1], color: C.white, matte: true },
    ],
  },
  // Samir: fez, moustache, buttoned waistcoat
  {
    body: BODY.slim,
    headScale: [0.95, 1.04],
    garment: C.white,
    skin: SKIN.samir,
    paintBody(b) {
      b.stripes(0, 120, 34, 1.8, C.sky);
      b.band(122, 78, "#3a2a4c", 0);
      b.line("M200 128V200", 2.6, INK);
      arms(b, C.white, C.white, SKIN.samir, 92);
      b.path(
        "M0 0H146C158 40 168 70 190 118H0ZM400 0H254C242 40 232 70 210 118H400Z",
        C.leaf,
        INK,
        3.2,
      );
      b.line("M152 14C162 48 172 78 188 110M248 14C238 48 228 78 212 110", 3.4, C.gold);
      b.path(dot(160, 78, 6) + dot(240, 78, 6), C.gold, INK, 2);
      b.path("M150 92Q132 104 128 124M250 92Q268 104 272 124", undefined, C.gold, 2.6);
      b.path("M176 0Q200 34 224 0Z", SKIN.samir, INK, 2.6);
      b.path(dot(200, 44, 2.6) + dot(200, 58, 2.6), INK);
      hands(b, SKIN.samir, 90);
      b.band(117, 17, C.vermilion, 3).zigzag(120, 11, 28, C.gold);
      b.band(182, 18, C.gold, 3).dots(191, 22, 3.6, C.vermilion);
    },
    paintHead(b) {
      const dark = "#2a1a1a";
      hair(b, dark, "C274 116 278 96 260 66C222 54 178 54 140 66C122 96 126 116 126 168");
      b.path(
        "M138 112C146 152 170 168 200 168C230 168 254 152 262 112C258 150 236 140 200 140C164 140 142 150 138 112Z",
        "#8d6550",
        undefined,
        0,
        0.55,
      );
      face(b, { blush: "#de7450", lip: "#b8483c", brow: dark, browW: 6.4 });
      b.path(
        "M200 125C190 119 174 124 164 138C178 138 192 138 200 131C208 138 222 138 236 138C226 124 210 119 200 125Z",
        dark,
        INK,
        1.5,
      );
    },
    parts: [
      ...ears(SKIN.samir),
      {
        kind: "lathe",
        p: [
          [0.42, 0],
          [0.43, 0.04],
          [0.36, 0.38],
          [0.34, 0.43],
          [0, 0.45],
        ],
        at: [0, 0.71, -0.03],
        rot: [-0.07, 0, 0.07],
        color: C.vermilion,
        art: (b) => b.band(180, 20, "#8f1c04", 3),
      },
      { kind: "ball", r: 0.055, at: [-0.03, 1.18, -0.06], color: INK },
      { kind: "ball", r: 0.045, s: [3.4, 0.5, 0.7], at: [0.16, 1.17, 0], color: INK },
      { kind: "ball", r: 0.06, s: [0.75, 2.6, 0.75], at: [0.36, 1.03, 0.05], color: INK },
    ],
  },
  // Nomsa: isicholo hat, neck rings, geometric blanket
  {
    body: BODY.bell,
    headScale: [0.98, 1],
    garment: C.white,
    skin: SKIN.nomsa,
    paintBody(b) {
      b.band(0, 20, SKIN.nomsa, 0);
      b.band(28, 14, C.rani, 3.4).stripes(28, 14, 24, 7, C.white);
      b.band(50, 78, C.white, 3.4);
      b.zigzag(56, 66, 8, C.peacock, 4)
        .zigzag(76, 46, 8, C.marigold, 3.4)
        .zigzag(98, 24, 8, C.vermilion, 3);
      b.diamonds(56, 34, 8, C.leaf, 3.4, 0.6, 0);
      b.band(128, 12, INK, 0).dots(134, 24, 3.4, C.white);
      b.band(140, 38, C.marigold, 3.4)
        .diamonds(159, 38, 10, C.rani, 3.4, 0.9)
        .diamonds(159, 18, 10, C.white, 2.4, 0.42);
      b.band(178, 22, INK, 0).stripes(178, 22, 20, 10, C.sky);
      arms(b, C.vermilion, C.gold, SKIN.nomsa, 80);
    },
    paintHead(b) {
      hair(b, "#1d1016", "C274 116 268 84 254 64C220 48 180 48 146 64C132 84 126 116 126 168");
      face(b, { blush: "#8f3a2a", lip: "#d3434c", brow: "#1d1016", lashes: true });
      b.path(dot(188, 68, 2.6) + dot(200, 66, 2.6) + dot(212, 68, 2.6), C.white);
    },
    parts: [
      ...ears(SKIN.nomsa),
      ...hoops(C.gold, 0.13),
      {
        kind: "lathe",
        p: [
          [0.44, 0],
          [0.45, 0.1],
          [0.6, 0.32],
          [0.72, 0.44],
          [0.66, 0.51],
          [0, 0.55],
        ],
        at: [0, 0.68, -0.05],
        rot: [-0.2, 0, 0],
        color: C.vermilion,
        art: (b) =>
          b
            .band(158, 42, C.white, 4)
            .zigzag(164, 30, 16, C.peacock, 2.6)
            .stripes(108, 48, 30, 3, "#a82508")
            .band(98, 9, C.gold, 3)
            .dots(60, 20, 5, C.gold),
      },
      { kind: "ring", R: 0.25, r: 0.06, at: [0, 0, 0], rot: [Math.PI / 2, 0, 0], color: C.gold },
      {
        kind: "ring",
        R: 0.3,
        r: 0.06,
        at: [0, -0.09, 0],
        rot: [Math.PI / 2, 0, 0],
        color: C.vermilion,
      },
      {
        kind: "ring",
        R: 0.35,
        r: 0.06,
        at: [0, -0.18, 0],
        rot: [Math.PI / 2, 0, 0],
        color: C.gold,
      },
    ],
  },
  // Harpreet: a great turban and a white beard
  {
    body: BODY.broad,
    headScale: [1, 0.98],
    garment: C.marigold,
    skin: SKIN.harpreet,
    paintBody(b) {
      b.leaves(120, 20, 14, C.clay).leaves(146, 20, 14, C.clay, 0);
      arms(b, C.marigold, C.white, SKIN.harpreet, 104);
      b.path("M176 0V96H224V0Z", C.white, INK, 3);
      b.path(dot(200, 64, 4) + dot(200, 82, 4), C.vermilion, INK, 1.8);
      b.path(
        "M150 0C156 40 150 120 158 200H128C124 120 124 50 120 6ZM250 0C244 40 250 120 242 200H272C276 120 276 50 280 6Z",
        C.vermilion,
        INK,
        3,
      );
      hands(b, SKIN.harpreet, 104);
      b.band(174, 26, C.vermilion, 3.4).dots(187, 20, 5, C.gold, 2);
    },
    paintHead(b) {
      hair(b, "#e9e4ee", "C274 116 274 96 262 70H138C126 96 126 116 126 168");
      face(b, { blush: "#d9643f", lip: "#b4483c", brow: "#f4f0f8", browW: 7, old: true });
      b.path(
        "M200 125C186 116 166 124 156 138C172 142 190 140 200 132C210 140 228 142 244 138C234 124 214 116 200 125Z",
        C.white,
        INK,
        2.2,
      );
    },
    parts: [
      ...ears(SKIN.harpreet),
      {
        kind: "lathe",
        p: [
          [0.47, 0],
          [0.6, 0.08],
          [0.66, 0.24],
          [0.56, 0.45],
          [0.3, 0.6],
          [0, 0.64],
        ],
        at: [0, 0.6, -0.05],
        rot: [-0.12, 0, 0],
        color: C.peacock,
        art: (b) =>
          b
            .line("M0 180C130 170 190 70 200 40C210 70 270 170 400 180", 5)
            .line("M0 140C130 140 180 50 200 26C220 50 270 140 400 140", 5)
            .line("M0 100C130 100 180 34 200 14C220 34 270 100 400 100", 5)
            .path("M176 200C182 160 194 130 200 118C206 130 218 160 224 200Z", C.gold, INK, 4),
      },
      { kind: "ball", r: 0.32, s: [1.1, 1.2, 0.62], at: [0, 0, 0.36], color: C.white },
      { kind: "ball", r: 0.08, at: [0, 0.98, 0.6], color: C.rani },
    ],
  },
  // Amina: hijab and a starry coat
  {
    body: BODY.bell,
    headScale: [1.02, 1.02],
    garment: C.indigo,
    skin: SKIN.amina,
    paintBody(b) {
      b.dots(112, 18, 3.4, C.gold).dots(130, 18, 3.4, C.white, 0, 0);
      arms(b, C.indigo, C.gold, SKIN.amina, 88);
      b.band(150, 50, C.lilac, 3.4)
        .diamonds(175, 40, 14, C.indigo, 2.6, 0.9)
        .diamonds(175, 18, 14, C.gold, 2, 0.4);
    },
    paintHead(b) {
      b.path("M0 0H400V200H0Z", C.lilac);
      b.path(
        "M200 48C246 48 256 90 252 118C246 154 220 164 200 164C180 164 154 154 148 118C144 90 154 48 200 48Z",
        SKIN.amina,
        INK,
        3.4,
      );
      b.path(
        "M200 48C246 48 254 82 254 100C240 74 224 62 200 62C176 62 160 74 146 100C146 82 154 48 200 48Z",
        C.rani,
        INK,
        2.6,
      );
      face(b, { blush: "#ec7a62", lip: "#c42a4a", lashes: true });
      b.line("M262 40C284 80 284 130 262 176M138 40C116 80 116 130 138 176", 3, "#7c62bd");
    },
    parts: [
      {
        kind: "lathe",
        p: [
          [0.62, 0],
          [0.6, 0.08],
          [0.5, 0.26],
          [0.4, 0.46],
        ],
        at: [0, -0.36, 0],
        color: C.lilac,
        art: (b) =>
          b
            .line("M120 0C140 80 180 130 290 170", 4, "#7c62bd")
            .line("M160 0C190 60 220 90 300 110", 4, "#7c62bd")
            .band(174, 26, C.gold, 4)
            .dots(187, 26, 4, C.rani),
      },
      { kind: "ball", r: 0.07, at: [0.33, 0.02, 0.36], color: C.gold },
    ],
  },
  // Ji-woo: hanbok with a long ribbon
  {
    body: BODY.skirt,
    headScale: [1, 0.98],
    garment: C.pink,
    skin: SKIN.jiwoo,
    paintBody(b) {
      b.stripes(76, 100, 26, 2.2, "#e8769b");
      b.band(0, 74, C.lime, 3);
      arms(b, C.lime, C.white, SKIN.jiwoo, 62);
      b.path("M170 0L200 40L230 0L222 0L200 28L178 0Z", C.white, INK, 2.4);
      b.path(
        "M200 42C222 34 230 46 218 54L206 50L222 140H208L198 54C186 62 172 56 178 46Z",
        C.vermilion,
        INK,
        2.8,
      );
      b.band(172, 28, C.vermilion, 3).flowers(186, 14, 7, C.white, C.gold);
    },
    paintHead(b) {
      hair(b, "#17101c", "C276 116 262 68 200 46C138 68 124 116 126 168");
      b.line("M200 46V8", 2.4, "#6b5a78");
      face(b, { blush: "#ff9180", lip: "#d62f45", browW: 4 });
    },
    parts: [
      ...ears(SKIN.jiwoo),
      { kind: "ball", r: 0.25, s: [1, 0.85, 1], at: [0, 1.02, -0.08], color: "#17101c" },
      {
        kind: "ball",
        r: 0.05,
        s: [7.4, 1, 1],
        at: [0, 0.96, -0.02],
        rot: [0, 0, 0.18],
        color: C.gold,
      },
      { kind: "ball", r: 0.09, at: [0.37, 1.03, -0.02], color: C.vermilion },
      { kind: "ball", r: 0.09, at: [-0.37, 0.89, -0.02], color: C.vermilion },
    ],
  },
  // Winston: pork-pie hat, round glasses, cardigan
  {
    body: BODY.barrel,
    headScale: [1, 1],
    garment: C.clay,
    skin: SKIN.winston,
    paintBody(b) {
      b.stripes(0, 150, 40, 2.2, "#b8481c");
      b.path("M158 0L200 108L242 0Z", C.white, INK, 3);
      b.path("M194 22H206L212 74L200 92L188 74Z", C.indigo, INK, 2.6);
      b.path("M192 38L208 48M190 54L210 64", undefined, C.gold, 3.4);
      arms(b, C.clay, C.marigold, SKIN.winston, 96);
      b.line("M200 116V152", 3).path(dot(208, 126, 4) + dot(208, 142, 4), C.gold, INK, 1.8);
      b.band(150, 50, "#3a2a4c", 3.2).line("M200 156V200", 2.8);
      b.band(188, 12, INK, 0);
    },
    paintHead(b) {
      const grey = "#efe9f4";
      hair(b, "#d8d2de", "C274 116 276 96 262 72H138C124 96 126 116 126 168");
      face(b, { blush: "#a84f36", lip: "#b8564a", brow: grey, browW: 6, old: true });
      b.path(
        "M200 126C190 120 176 124 170 134C182 137 192 137 200 132C208 137 218 137 230 134C224 124 210 120 200 126Z",
        grey,
        INK,
        1.8,
      );
      b.path(dot(178, 100, 20) + dot(222, 100, 20), undefined, C.gold, 5);
      b.line("M198 98Q200 95 202 98M158 96L132 90M242 96L268 90", 4.4, C.gold);
    },
    parts: [
      ...ears(SKIN.winston),
      {
        kind: "lathe",
        p: [
          [0.68, 0.03],
          [0.7, 0.07],
          [0.5, 0.08],
          [0.46, 0.14],
          [0.42, 0.42],
          [0.34, 0.47],
          [0, 0.43],
        ],
        at: [0, 0.65, -0.03],
        rot: [-0.12, 0, -0.1],
        color: "#8a4a22",
        art: (b) => b.band(112, 28, C.rani, 3.4),
      },
      {
        kind: "ball",
        r: 0.09,
        s: [0.5, 1.7, 0.4],
        at: [0.46, 0.92, 0.1],
        rot: [0, 0, -0.4],
        color: C.peacock,
      },
    ],
  },
  // Linh: leaf hat and a long tunic
  {
    body: BODY.slim,
    headScale: [0.98, 0.98],
    garment: "#f4c9dc",
    skin: SKIN.linh,
    paintBody(b) {
      arms(b, "#f4c9dc", C.white, SKIN.linh, 96);
      b.band(0, 14, C.rani, 3);
      b.line("M200 14C226 24 250 34 262 60", 3.2, C.rani).path(
        dot(218, 21, 4) + dot(240, 34, 4),
        C.gold,
        INK,
        1.8,
      );
      b.line(
        "M172 200C182 170 176 150 190 128M176 172C160 168 156 156 158 148M182 156C194 150 202 158 208 166",
        3,
        C.leaf,
      );
      b.flower(192, 126, 10, C.rani, C.gold)
        .flower(156, 146, 8, C.white, C.rani)
        .flower(212, 168, 9, C.vermilion, C.gold);
      b.band(184, 16, C.rani, 3).scallops(184, 9, 26, C.white, 2);
    },
    paintHead(b) {
      hair(b, "#17101c", "C282 130 266 84 252 66C226 74 180 74 148 66C134 84 118 130 126 168");
      face(b, { blush: "#ff8d74", lip: "#cf2f4c", lashes: true, browW: 4 });
    },
    parts: [
      {
        kind: "lathe",
        p: [
          [0.86, 0],
          [0.6, 0.22],
          [0.32, 0.46],
          [0.04, 0.68],
          [0, 0.7],
        ],
        at: [0, 0.6, -0.04],
        rot: [-0.14, 0, 0],
        color: "#f2d38a",
        matte: true,
        art: (b) => {
          b.stripes(0, 180, 30, 1.6, "#d8ab56");
          for (const y of [40, 76, 112, 148]) b.line(`M0 ${y}H400`, 2.6, "#b9812e");
          b.band(182, 18, C.vermilion, 3.4);
        },
      },
      { kind: "ball", r: 0.16, s: [0.8, 2.6, 0.7], at: [-0.42, -0.1, 0.12], color: "#17101c" },
      { kind: "ball", r: 0.16, s: [0.8, 2.6, 0.7], at: [0.42, -0.1, 0.12], color: "#17101c" },
    ],
  },
  // Adaeze: a halo of hair and big printed circles
  {
    body: BODY.skirt,
    headScale: [0.96, 0.98],
    garment: C.marigold,
    skin: SKIN.adaeze,
    paintBody(b) {
      b.band(0, 18, SKIN.adaeze, 0).band(18, 9, C.rani, 3);
      b.dots(56, 11, 15, C.indigo, 3).dots(56, 11, 8, C.white, 2).dots(56, 11, 3.6, C.vermilion);
      arms(b, C.rani, C.gold, SKIN.adaeze, 66);
      b.band(94, 12, C.indigo, 3);
      b.dots(140, 9, 24, C.rani, 3.4).dots(140, 9, 15, C.gold, 2.6).dots(140, 9, 7, C.indigo, 2);
      b.dots(118, 9, 5, C.indigo, 0, 0).dots(162, 9, 5, C.indigo, 0, 0);
      b.band(180, 20, C.indigo, 3).zigzag(183, 13, 24, C.gold);
    },
    paintHead(b) {
      hair(b, "#21131a", "C276 118 270 86 254 66C222 50 178 50 146 66C130 86 124 118 126 168");
      face(b, { blush: "#9c4230", lip: "#e0465a", brow: "#21131a", lashes: true, browW: 5 });
    },
    parts: [
      ...hoops(C.gold, 0.16),
      {
        kind: "ball",
        r: 0.72,
        s: [1.1, 0.95, 0.9],
        at: [0, 0.82, -0.3],
        color: "#2b1822",
        matte: true,
      },
      {
        kind: "lathe",
        p: [
          [0.51, 0],
          [0.54, 0.05],
          [0.49, 0.17],
        ],
        at: [0, 0.58, 0.02],
        rot: [-0.16, 0, 0],
        color: C.vermilion,
        art: (b) => b.dots(100, 18, 9, C.gold, 3),
      },
    ],
  },
];

export const person = (who: number) => PEOPLE[who % PEOPLE.length]!;

/** The top edge or foot of a turned profile. */
export const topOf = (p: Pt[]) => p[p.length - 1]![1];
export const footOf = (p: Pt[]) => p[0]!;

/** Seat i gets doll i, but whoever is called "You" always gets the You doll. */
export function castSeats(names: string[]): number[] {
  const cast = names.map((_, i) => i % PEOPLE.length);
  const me = names.indexOf("You");
  if (me >= 0) {
    const holder = cast.indexOf(3);
    if (holder >= 0) cast[holder] = cast[me]!;
    cast[me] = 3;
  }
  return cast;
}
