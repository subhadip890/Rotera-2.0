import * as THREE from "three";
import { hasCoat } from "@/components/world/three/build";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { C, INK } from "@/components/world/dolls/brush";
import { LAMPLIGHT, lamplight } from "./light";

export { C, INK };

/** Boards are drawn in SVG paths: 100 to one world unit, y down, 0 on the hinge line. */
export const UNIT = 100;

type Outline = { outer: THREE.Vector2[]; holes: THREE.Vector2[][] };
type Drawing = { fills: Outline[]; lines: THREE.Vector2[][] };

const drawings = new Map<string, Drawing>();
let loader: SVGLoader | undefined;

/** Repeated points give edges without a direction, which breaks the contour. */
function tidy(points: THREE.Vector2[], closed: boolean) {
  const out: THREE.Vector2[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || last.distanceToSquared(p) > 1e-3) out.push(p);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (closed && first && last && out.length > 2 && first.distanceToSquared(last) < 1e-3) out.pop();
  return out;
}

/** How many straight steps keep a curve within `slack` of the true line. */
function steps(curve: THREE.Curve<THREE.Vector2>, slack: number) {
  const bend = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2) =>
    Math.hypot(a.x - 2 * b.x + c.x, a.y - 2 * b.y + c.y);
  if (curve instanceof THREE.QuadraticBezierCurve)
    return Math.sqrt(bend(curve.v0, curve.v1, curve.v2) / (4 * slack));
  if (curve instanceof THREE.CubicBezierCurve)
    return Math.sqrt(
      (0.75 * Math.max(bend(curve.v0, curve.v1, curve.v2), bend(curve.v1, curve.v2, curve.v3))) /
        slack,
    );
  if (curve instanceof THREE.EllipseCurve) {
    const swept = Math.abs(curve.aEndAngle - curve.aStartAngle) || Math.PI * 2;
    return (swept / 2) * Math.sqrt(Math.max(curve.xRadius, curve.yRadius) / (2 * slack));
  }
  return 1;
}

function sample(path: THREE.Path, slack: number) {
  const out: THREE.Vector2[] = [];
  for (const curve of path.curves as THREE.Curve<THREE.Vector2>[]) {
    const n = Math.min(64, Math.max(1, Math.ceil(steps(curve, slack))));
    for (let i = out.length ? 1 : 0; i <= n; i++) out.push(curve.getPoint(i / n));
  }
  return out;
}

function read(d: string, slack: number): Drawing {
  const key = `${slack.toFixed(2)}|${d}`;
  const known = drawings.get(key);
  if (known) return known;
  loader ??= new SVGLoader();
  const drawing: Drawing = { fills: [], lines: [] };
  for (const path of loader.parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`)
    .paths) {
    for (const shape of path.toShapes())
      drawing.fills.push({
        outer: tidy(sample(shape, slack), true),
        holes: shape.holes.map((h) => tidy(sample(h, slack), true)),
      });
    for (const sub of path.subPaths) {
      const points = tidy(sample(sub, slack), false);
      if (points.length > 1) drawing.lines.push(points);
    }
  }
  drawings.set(key, drawing);
  return drawing;
}

/** Pushes a closed line outwards. `sign` is -1 for holes, which shrink. */
export function grow(points: THREE.Vector2[], by: number, sign = 1) {
  const n = points.length;
  const turn = (THREE.ShapeUtils.area(points) > 0 ? 1 : -1) * sign;
  return points.map((p, i) => {
    const a = points[(i + n - 1) % n]!;
    const b = points[(i + 1) % n]!;
    const inX = p.x - a.x;
    const inY = p.y - a.y;
    const outX = b.x - p.x;
    const outY = b.y - p.y;
    const l1 = Math.hypot(inX, inY) || 1;
    const l2 = Math.hypot(outX, outY) || 1;
    let nx = inY / l1 + outY / l2;
    let ny = -(inX / l1 + outX / l2);
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    const miter = Math.min(1.7, 1 / Math.max(0.35, (nx * inY - ny * inX) / l1));
    return new THREE.Vector2(p.x + nx * by * miter * turn, p.y + ny * by * miter * turn);
  });
}

let paint: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | undefined;

/** One material for every board: poster paint, with the drag of the brush left in it. */
export function boardMaterial() {
  if (paint) return paint;
  // Boards fill most of the window, so weak graphics chips get the cheapest light on them.
  if (!hasCoat()) {
    paint = new THREE.MeshBasicMaterial({ vertexColors: true });
    paint.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, lamplight);
      shader.vertexShader = shader.vertexShader
        .replace("void main() {", `${LAMPLIGHT}\nvoid main() {`)
        .replace(
          "#include <color_vertex>",
          `#include <color_vertex>
mat4 stands = modelMatrix;
#ifdef USE_INSTANCING
  stands *= instanceMatrix;
#endif
vColor.rgb *= 0.26 + lamplight((stands * vec4(position, 1.0)).xyz, normalize(mat3(stands) * normal));`,
        );
    };
    paint.customProgramCacheKey = () => "board-plain";
    return paint;
  }
  paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    envMapIntensity: 0.35,
  });
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBoard;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBoard = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vBoard;
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float brushed(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + 1.0), f.x), f.y);
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
{
  vec2 p = vBoard.xy + vBoard.z * 3.0;
  p.y += 0.25 * sin(p.x * 0.7);
  float drag = brushed(p * vec2(1.6, 19.0)) * 0.6 + brushed(p * vec2(4.0, 60.0)) * 0.4;
  diffuseColor.rgb *= 0.95 + 0.12 * drag;
}`,
      )
      // Poster paint holds its colour in the shade; without this white boards turn beige.
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.17;",
      );
  };
  paint.customProgramCacheKey = () => "board";
  return paint;
}

const paints = new Map<string, THREE.Color>();

/** Reading a colour from its name is slow, and every vertex asks for one. */
function mixed(color: string) {
  let paint = paints.get(color);
  if (!paint) paints.set(color, (paint = new THREE.Color(color)));
  return paint;
}

/** Darker or lighter version of a paint. `k` below 0 goes towards ink, above 0 towards white. */
export function shade(color: string, k: number) {
  const to = new THREE.Color(k < 0 ? INK : C.white);
  return `#${new THREE.Color(color).lerp(to, Math.abs(k)).getHexString()}`;
}

export type Place = { x?: number; y?: number; rot?: number; s?: number; sx?: number };

type Cut = {
  /** Contour width in drawing units. 0 leaves it out. */
  ink?: number;
  /** How far this board stands in front of the hinge line, in world units. */
  up?: number;
  thick?: number;
  /** Paint for a drop shadow on whatever lies behind. */
  shadow?: string;
  glow?: number;
  /** Paint for the back; bare ink when left out. */
  back?: string;
};

/**
 * Collects cut boards and the paint on them, and hands them over as one mesh.
 * `cut` saws a board; `fill` and `line` paint on top of the last one cut.
 */
export class Board {
  private position: number[] = [];
  private normal: number[] = [];
  private color: number[] = [];
  private index: number[] = [];
  private m = new THREE.Matrix3();
  private grow = 1;
  private top = 0;

  /** `slack`: how far a painted line may stray from the true curve, in drawing units. */
  constructor(private slack = 0.45) {}

  /** Draws inside a moved, turned (degrees) and scaled frame. */
  put(place: Place, draw: () => void) {
    const { x = 0, y = 0, rot = 0, s = 1, sx = 1 } = place;
    const before = this.m.clone();
    const size = this.grow;
    const a = (rot * Math.PI) / 180;
    const cos = Math.cos(a) * s;
    const sin = Math.sin(a) * s;
    this.m.multiply(new THREE.Matrix3(cos * sx, -sin, x, sin * sx, cos, y, 0, 0, 1));
    this.grow *= s;
    draw();
    this.m.copy(before);
    this.grow = size;
    return this;
  }

  cut(d: string, fill: string, options: Cut = {}) {
    const { ink = 6, up = 0, thick = 0.14, shadow, glow, back = INK } = options;
    const front = up;
    for (const o of read(d, this.slack / this.grow).fills) {
      const outer = this.map(o.outer);
      const holes = o.holes.map((h) => this.map(h));
      const w = (ink * this.grow) / UNIT / 2;
      const edge = ink ? grow(outer, w) : outer;
      const gaps = ink ? holes.map((h) => grow(h, w, -1)) : holes;
      if (shadow) {
        const drop = (p: THREE.Vector2) => new THREE.Vector2(p.x + 0.07, p.y - 0.1);
        this.sheet(edge.map(drop), [], front - thick + 0.004, shadow);
      }
      if (ink) this.sheet(edge, gaps, front, INK);
      else this.sheet(outer, holes, front, fill, glow);
      this.sheet(edge, gaps, front - thick, back, back === INK ? 1 : glow, true);
      const side = shade(fill, -0.42);
      this.wall(edge, front - thick, front, side);
      gaps.forEach((g) => this.wall(g, front - thick, front, side, true));
      if (ink) {
        const inner = grow(outer, -w * 0.55);
        this.sheet(
          inner,
          holes.map((h) => grow(h, -w * 0.55, -1)),
          front + 0.006,
          fill,
          glow,
        );
      }
    }
    this.top = front + 0.006;
    return this;
  }

  fill(d: string, color: string, glow = 1) {
    this.top += 0.006;
    for (const o of read(d, this.slack / this.grow).fills)
      this.sheet(
        this.map(o.outer),
        o.holes.map((h) => this.map(h)),
        this.top,
        color,
        glow,
      );
    return this;
  }

  line(d: string, w = 5, color = INK) {
    this.top += 0.006;
    const style = SVGLoader.getStrokeStyle((w * this.grow) / UNIT, INK, "round", "round");
    for (const l of read(d, this.slack / this.grow).lines) {
      const g = SVGLoader.pointsToStroke(this.map(l), style, w < 7 ? 2 : 4, 0.001);
      if (!g) continue;
      const p = g.getAttribute("position");
      const base = this.position.length / 3;
      for (let i = 0; i < p.count; i++) this.vertex(p.getX(i), p.getY(i), this.top, 0, 0, 1, color);
      for (let i = 0; i + 2 < p.count; i += 3) this.face(base + i, base + i + 1, base + i + 2);
      g.dispose();
    }
    return this;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.color, 3));
    g.setIndex(this.index);
    return g;
  }

  mesh() {
    const mesh = new THREE.Mesh(this.geometry(), boardMaterial());
    mesh.receiveShadow = true;
    return mesh;
  }

  private map(points: THREE.Vector2[]) {
    return points.map((p) => {
      const q = p.clone().applyMatrix3(this.m);
      return q.set(q.x / UNIT, -q.y / UNIT);
    });
  }

  private vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    color: string,
    glow = 1,
  ) {
    const { r, g, b } = mixed(color);
    this.position.push(x, y, z);
    this.normal.push(nx, ny, nz);
    this.color.push(r * glow, g * glow, b * glow);
  }

  /** Mirrored frames turn triangles over, so every face is put the right way up here. */
  private face(a: number, b: number, c: number, back = false) {
    const p = this.position;
    const area =
      (p[b * 3]! - p[a * 3]!) * (p[c * 3 + 1]! - p[a * 3 + 1]!) -
      (p[c * 3]! - p[a * 3]!) * (p[b * 3 + 1]! - p[a * 3 + 1]!);
    if (Math.abs(area) < 1e-10) return;
    if (area > 0 !== back) this.index.push(a, b, c);
    else this.index.push(a, c, b);
  }

  private sheet(
    outer: THREE.Vector2[],
    holes: THREE.Vector2[][],
    z: number,
    color: string,
    glow = 1,
    back = false,
  ) {
    const base = this.position.length / 3;
    const nz = back ? -1 : 1;
    for (const p of [outer, ...holes].flat()) this.vertex(p.x, p.y, z, 0, 0, nz, color, glow);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outer, holes) as [
      number,
      number,
      number,
    ][])
      this.face(base + a, base + b, base + c, back);
  }

  private wall(points: THREE.Vector2[], z0: number, z1: number, color: string, hole = false) {
    const n = points.length;
    const turn = (THREE.ShapeUtils.area(points) > 0 ? 1 : -1) * (hole ? -1 : 1);
    for (let i = 0; i < n; i++) {
      const p = points[i]!;
      const q = points[(i + 1) % n]!;
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = ((q.y - p.y) / l) * turn;
      const ny = (-(q.x - p.x) / l) * turn;
      const base = this.position.length / 3;
      this.vertex(p.x, p.y, z0, nx, ny, 0, color);
      this.vertex(q.x, q.y, z0, nx, ny, 0, color);
      this.vertex(q.x, q.y, z1, nx, ny, 0, color);
      this.vertex(p.x, p.y, z1, nx, ny, 0, color);
      if (turn > 0) this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
      else this.index.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }
}

/* Turned and cast pieces: many parts, one mesh, colour carried by the vertices. */

/** A copy with one paint, or a paint picked by how far a corner looks towards the audience. */
export function tinted(source: THREE.BufferGeometry, color: string | ((nz: number) => string)) {
  const g = source.clone();
  if (!g.index) g.setIndex(Array.from({ length: g.getAttribute("position").count }, (_, i) => i));
  for (const name of Object.keys(g.attributes))
    if (name !== "position" && name !== "normal") g.deleteAttribute(name);
  g.clearGroups();
  const normal = g.getAttribute("normal");
  const colors = new THREE.BufferAttribute(new Float32Array(normal.count * 3), 3);
  for (let i = 0; i < normal.count; i++) {
    const { r, g: green, b } = mixed(typeof color === "string" ? color : color(normal.getZ(i)));
    colors.setXYZ(i, r, green, b);
  }
  g.setAttribute("color", colors);
  return g;
}

export function joined(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  return g;
}

/** Smooth normals all over, for contours: an edge with two normals would split its contour. */
export function welded(source: THREE.BufferGeometry) {
  const g = source.clone();
  for (const name of Object.keys(g.attributes)) if (name !== "position") g.deleteAttribute(name);
  g.clearGroups();
  const out = mergeVertices(g, 1e-4);
  out.computeVertexNormals();
  g.dispose();
  return out;
}

/** Painted lacquer, or polished metal as `metal` goes to 1. Colour comes from the vertices. */
export function lacquered(metal = 0) {
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: metal * 0.55,
    roughness: (0.4 - metal * 0.12) * (hasCoat() ? 1 : 0.65),
    clearcoat: Number(hasCoat()),
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.95 + metal * 0.75,
    side: THREE.DoubleSide,
  });
  // The room is dark, so a face with nothing bright to mirror would go to mud. Painted
  // brass never does.
  const own = { value: 0.1 + metal * 0.2 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms["own"] = own;
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform float own;\nvoid main() {")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * own;",
      );
  };
  material.customProgramCacheKey = () => "lacquered";
  return material;
}

/* Shapes that turn up again and again. All return path data. */

const n = (v: number) => Math.round(v * 100) / 100;
const spin = (deg: number, r: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a) * r, -Math.cos(a) * r];
};

export const disc = (x: number, y: number, r: number, ry = r) =>
  `M${n(x - r)} ${n(y)}a${r} ${ry} 0 1 0 ${n(r * 2)} 0a${r} ${ry} 0 1 0 ${n(-r * 2)} 0Z`;

export const box = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;

export const poly = (...p: number[]) => {
  let d = "";
  for (let i = 0; i < p.length; i += 2) d += `${i ? "L" : "M"}${n(p[i]!)} ${n(p[i + 1]!)}`;
  return `${d}Z`;
};

/** Runs `mark` round a circle and joins the paths. 0 degrees is straight up, clockwise. */
export const around = (
  count: number,
  mark: (deg: number, i: number) => string,
  from = 0,
  sweep = 360,
) => {
  const step = sweep / (sweep % 360 === 0 ? count : Math.max(1, count - 1));
  return Array.from({ length: count }, (_, i) => mark(from + i * step, i)).join("");
};

/** A pointed petal from radius r0 to r1. */
export const petal = (deg: number, r0: number, r1: number, w: number, x = 0, y = 0) => {
  const at = (r: number, off: number) => {
    const [px, py] = spin(deg, r);
    const [ox, oy] = spin(deg + 90, off);
    return `${n(x + px + ox)} ${n(y + py + oy)}`;
  };
  const r = (k: number) => r0 + (r1 - r0) * k;
  return `M${at(r0, 0)}C${at(r(0.2), -w)} ${at(r(0.75), -w)} ${at(r1, 0)}C${at(r(0.75), w)} ${at(r(0.2), w)} ${at(r0, 0)}Z`;
};

export const dots = (count: number, r: number, size: number, from = 0, sweep = 360, x = 0, y = 0) =>
  around(
    count,
    (deg) => {
      const [px, py] = spin(deg, r);
      return disc(n(x + px), n(y + py), size);
    },
    from,
    sweep,
  );

/** A wheel with rounded teeth. */
export const cog = (teeth: number, r: number, depth: number, x = 0, y = 0) => {
  const step = 360 / teeth;
  const at = (deg: number, q: number) => {
    const [px, py] = spin(deg, q);
    return `${n(x + px)} ${n(y + py)}`;
  };
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    d += `${i ? "L" : "M"}${at(a - step * 0.3, r)}L${at(a - step * 0.17, r + depth)}Q${at(a, r + depth * 1.12)} ${at(a + step * 0.17, r + depth)}L${at(a + step * 0.3, r)}`;
  }
  return `${d}Z`;
};

export const star = (x: number, y: number, r: number, points = 4, waist = 0.26) => {
  const p: number[] = [];
  for (let i = 0; i < points * 2; i++) {
    const [px, py] = spin((i * 180) / points, i % 2 ? r * waist : r);
    p.push(x + px, y + py);
  }
  return poly(...p);
};

/** A straight strip whose lower edge is cut in scallops. */
export const scallops = (
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  drop: number,
) => {
  const s = w / count;
  let d = `M${x} ${y}h${w}v${h}`;
  for (let i = 0; i < count; i++) d += `a${n(s / 2)} ${drop} 0 0 1 ${n(-s)} 0`;
  return `${d}Z`;
};
