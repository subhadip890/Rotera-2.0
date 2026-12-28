import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Brush, C, INK, type Pt } from "../dolls/brush";
import { TABLE_R as FULL_R } from "../dolls/layout";
import { hasCoat, inked, inkMaterial, lacquer, lathe, paintTexture, toTexture } from "./build";

/** The top is painted at this radius, then the whole table is scaled to size. */
const TABLE_R = 3.5;

type Ring = (ctx: CanvasRenderingContext2D) => void;

/** Paints a disc by repeating a motif round it. Units: 1 = one world unit. */
function paintDisc(radius: number, size: number, draw: Ring) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const k = size / 2 / radius;
  ctx.setTransform(k, 0, 0, k, size / 2, size / 2);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  draw(ctx);
  return toTexture(canvas);
}

function disc(ctx: CanvasRenderingContext2D, r: number, fill: string, line = 0.035) {
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.stroke();
  }
}

/** Runs `mark` `count` times with -y pointing outwards from radius r. */
function round(
  ctx: CanvasRenderingContext2D,
  count: number,
  r: number,
  mark: () => void,
  half = 0,
) {
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.rotate(((i + half) / count) * Math.PI * 2);
    ctx.translate(0, -r);
    ctx.beginPath();
    mark();
    ctx.restore();
  }
}

const petal = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w, -h * 0.35, -w * 0.7, -h * 0.8, 0, -h);
  ctx.bezierCurveTo(w * 0.7, -h * 0.8, w, -h * 0.35, 0, 0);
};

function fillInk(ctx: CanvasRenderingContext2D, fill: string, line = 0.03) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.stroke();
  }
}

const dotMark = (ctx: CanvasRenderingContext2D, r: number, fill: string, line = 0) => {
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  fillInk(ctx, fill, line);
};

function tableTop() {
  return paintDisc(TABLE_R, 2048, (ctx) => {
    disc(ctx, TABLE_R, INK, 0);
    round(ctx, 60, 3.4, () => dotMark(ctx, 0.055, C.gold));
    disc(ctx, 3.29, C.vermilion);
    round(ctx, 48, 3.02, () => {
      petal(ctx, 0.15, 0.24);
      fillInk(ctx, C.gold, 0.025);
    });
    disc(ctx, 3.0, "#fff4dc");
    // Vine: a leaf pair and a berry, forty times round.
    round(ctx, 40, 2.62, () => {
      petal(ctx, 0.12, 0.3);
      fillInk(ctx, C.leaf, 0);
    });
    round(
      ctx,
      40,
      2.62,
      () => {
        ctx.rotate(Math.PI);
        petal(ctx, 0.12, 0.3);
        fillInk(ctx, C.peacock, 0);
      },
      0.5,
    );
    ctx.beginPath();
    ctx.arc(0, 0, 2.62, 0, Math.PI * 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.03;
    ctx.stroke();
    round(ctx, 40, 2.62, () => dotMark(ctx, 0.045, C.rani), 0.25);
    round(ctx, 40, 2.62, () => dotMark(ctx, 0.045, C.rani), 0.75);
    disc(ctx, 2.24, C.peacock);
    round(ctx, 36, 2.02, () => {
      ctx.moveTo(-0.17, 0);
      ctx.lineTo(0, -0.21);
      ctx.lineTo(0.17, 0);
      ctx.closePath();
      fillInk(ctx, C.sky, 0);
    });
    disc(ctx, 2.02, C.marigold);
    disc(ctx, 1.62, INK, 0);
  });
}

function susanTop() {
  return paintDisc(1.5, 1024, (ctx) => {
    disc(ctx, 1.5, C.rani, 0);
    round(ctx, 24, 1.3, () => {
      petal(ctx, 0.12, 0.19);
      fillInk(ctx, C.white, 0);
    });
    disc(ctx, 1.27, C.gold);
    round(ctx, 12, 0.72, () => {
      petal(ctx, 0.24, 0.52);
      fillInk(ctx, C.vermilion);
    });
    round(ctx, 12, 0.78, () => {
      petal(ctx, 0.12, 0.34);
      fillInk(ctx, C.white, 0);
    });
    round(ctx, 12, 1.1, () => dotMark(ctx, 0.05, C.peacock), 0.5);
    disc(ctx, 0.72, C.indigo);
    round(ctx, 16, 0.6, () => dotMark(ctx, 0.045, C.white));
    disc(ctx, 0.48, C.gold);
    round(ctx, 8, 0.06, () => {
      petal(ctx, 0.13, 0.36);
      fillInk(ctx, C.rani, 0.025);
    });
    // One bold mark on the rim, so the turn can be followed by eye.
    round(ctx, 1, 1.38, () => dotMark(ctx, 0.1, C.gold, 0.03));
  });
}

const shine = (map: THREE.Texture) => {
  const m = lacquer("", map);
  m.roughness = 0.5;
  m.clearcoat *= 0.7;
  m.clearcoatRoughness = 0.28;
  m.envMapIntensity = 0.55;
  return m;
};

export function buildTable() {
  const root = new THREE.Group();
  const ink = inkMaterial(0.026);
  const rim = new Brush()
    .zigzag(96, 104, 40, C.gold, 5)
    .band(60, 34, C.rani, 5)
    .dots(77, 60, 9, C.white);
  const edge = inked(
    lathe(
      [
        [TABLE_R - 0.5, -0.62],
        [TABLE_R - 0.12, -0.58],
        [TABLE_R + 0.03, -0.46],
        [TABLE_R + 0.05, -0.1],
        [TABLE_R + 0.02, -0.02],
        [TABLE_R - 0.03, 0],
      ],
      24,
      120,
    ),
    shine(paintTexture(rim.shapes, C.peacock, 2048)),
    ink,
  );
  root.add(edge);
  const top = new THREE.Mesh(new THREE.CircleGeometry(TABLE_R - 0.02, 120), shine(tableTop()));
  top.rotation.x = -Math.PI / 2;
  top.receiveShadow = true;
  root.add(top);

  const susan = new THREE.Group();
  const plate = inked(
    lathe(
      [
        [1.3, 0],
        [1.5, 0.02],
        [1.53, 0.07],
        [1.49, 0.11],
      ],
      10,
      90,
    ),
    lacquer(C.vermilion),
    inkMaterial(0.018),
  );
  const face = new THREE.Mesh(new THREE.CircleGeometry(1.5, 90), shine(susanTop()));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.112;
  face.receiveShadow = true;
  susan.add(plate, face);
  root.add(susan);
  root.scale.set(FULL_R / TABLE_R, 1, FULL_R / TABLE_R);
  return { root, susan };
}

export function buildPot() {
  const root = new THREE.Group();
  const ink = inkMaterial(0.02);
  const art = new Brush()
    .band(86, 40, C.white, 5)
    .zigzag(90, 32, 16, C.peacock, 3)
    .dots(114, 16, 4, C.marigold, 0, 0)
    .band(66, 14, C.gold, 4)
    .dots(73, 36, 3.4, C.vermilion)
    .scallops(134, 22, 24, C.gold, 3)
    .dots(168, 24, 4.4, C.white)
    .band(8, 18, C.white, 4)
    .stripes(8, 18, 30, 7, C.vermilion);
  const shell: Pt[] = [
    [0.3, 0],
    [0.38, 0.03],
    [0.6, 0.26],
    [0.62, 0.48],
    [0.48, 0.7],
    [0.35, 0.8],
    [0.37, 0.88],
    [0.49, 0.95],
    [0.5, 1.0],
  ];
  root.add(inked(lathe(shell, 44, 64), lacquer("", paintTexture(art.shapes, C.clay)), ink));
  const mouth = new THREE.Mesh(
    lathe(
      [
        [0.5, 1.0],
        [0.42, 0.98],
        [0.33, 0.86],
        [0.34, 0.6],
        [0, 0.6],
      ],
      18,
      48,
    ),
    new THREE.MeshStandardMaterial({ color: "#7a2c12", roughness: 0.9, side: THREE.DoubleSide }),
  );
  mouth.receiveShadow = true;
  root.add(mouth);

  // A heap of coins that rises as shares come in.
  const heap = new THREE.Group();
  const coin = coinGeometry();
  const pile: THREE.BufferGeometry[] = [];
  const gold = coinMaterial();
  const fine = inkMaterial(0.012);
  for (let i = 0; i < 19; i++) {
    const a = i * 2.4;
    const r = 0.27 * Math.sqrt(i / 18);
    const c = new THREE.Object3D();
    c.position.set(Math.cos(a) * r, 0.2 - r * 0.42 + (i % 3) * 0.02, Math.sin(a) * r);
    c.rotation.set(Math.sin(a) * 0.55, a, Math.cos(a) * 0.55);
    c.updateMatrix();
    pile.push(coin.clone().applyMatrix4(c.matrix));
  }
  heap.add(inked(mergeGeometries(pile), gold, fine));
  coin.dispose();
  pile.forEach((g) => g.dispose());
  root.add(heap);
  return { root, heap };
}

export function coinGeometry() {
  return new THREE.CylinderGeometry(0.13, 0.13, 0.035, 26);
}

export function coinMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: "#ffbe26",
    metalness: 0.35,
    roughness: 0.28,
    clearcoat: Number(hasCoat()),
  });
}

function softDot(inner: string, outer: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(canvas);
}

/** Smoke is painted like everything else: a grey cloud with a brushed outline and one curl. */
function paintedPuff() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const lumps = [
    [90, 158, 48],
    [164, 162, 46],
    [130, 96, 56],
    [192, 116, 36],
    [66, 108, 38],
  ] as const;
  const cloud = (color: string, grow: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [x, y, r] of lumps) {
      ctx.moveTo(x + r + grow, y);
      ctx.arc(x, y, r + grow, 0, Math.PI * 2);
    }
    ctx.fill();
  };
  cloud(INK, 14);
  cloud("#cfc6dc", 0);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let a = 0; a < 9.2; a += 0.15) {
    const r = 3 + a * 5.4;
    ctx.lineTo(130 + Math.cos(a) * r, 122 + Math.sin(a) * r);
  }
  ctx.stroke();
  return toTexture(canvas);
}

export type Lamp = {
  root: THREE.Group;
  flame: THREE.Group;
  glow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  smoke: THREE.Sprite[];
};

export function buildLamp(): Lamp {
  const root = new THREE.Group();
  const art = new Brush()
    .band(20, 40, C.gold, 7)
    .dots(40, 18, 8, C.rani)
    .zigzag(110, 60, 18, C.white);
  const bowl = lathe(
    [
      [0.1, 0],
      [0.16, 0.02],
      [0.27, 0.13],
      [0.29, 0.2],
      [0.24, 0.2],
      [0.17, 0.14],
      [0, 0.13],
    ],
    26,
    40,
  );
  // Pinch a lip for the wick, facing the doll's side of the table.
  const pos = bowl.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (z > 0) {
      const pull = (z / 0.29) ** 3 * 0.14;
      pos.setZ(i, z + pull);
      pos.setX(i, pos.getX(i) * (1 - pull * 1.6));
    }
  }
  bowl.computeVertexNormals();
  root.add(inked(bowl, lacquer("", paintTexture(art.shapes, "#d9592b", 512)), inkMaterial(0.013)));

  const flame = new THREE.Group();
  const drop: Pt[] = [
    [0.02, 0],
    [0.085, 0.09],
    [0.075, 0.18],
    [0.03, 0.31],
    [0, 0.4],
  ];
  const outer = new THREE.Mesh(
    lathe(drop, 16, 20),
    new THREE.MeshBasicMaterial({ color: "#ff9d0a", toneMapped: false }),
  );
  const inner = new THREE.Mesh(
    lathe(drop, 16, 20),
    new THREE.MeshBasicMaterial({ color: "#fff3b0", toneMapped: false }),
  );
  inner.scale.set(0.55, 0.6, 0.55);
  inner.position.set(0, 0.03, 0.05);
  const contour = new THREE.Mesh(outer.geometry, inkMaterial(0.012));
  flame.add(outer, inner, contour);
  flame.position.set(0, 0.17, 0.3);
  root.add(flame);

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5),
    new THREE.MeshBasicMaterial({
      map: softDot("rgba(255,190,70,1)", "rgba(255,150,20,0)"),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      opacity: 0,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, 0.012, 0.2);
  root.add(glow);

  const puff = paintedPuff();
  const smoke = [0, 1, 2, 3].map(() => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0 }),
    );
    root.add(s);
    return s;
  });
  return { root, flame, glow, smoke };
}
