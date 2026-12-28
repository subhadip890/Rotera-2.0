import * as THREE from "three";
import { PAINT, TONES, type Tone } from "../tones";
import { FLOOR, onRing, type Piece } from "./contract";
import { sketchSet, type Sketch } from "./sets";
import { clamp, lerp, ramp, smooth, wrap } from "./time";

const DEG = Math.PI / 180;
const WALL_R = 24;
const FLOOR_R = 90;
/** The turning plate round the table, and the hem where the lying flats end. */
const PLATE_R = 7.28;
const HEM = [18.6, 20.4] as const;
const COUNT = TONES.length;
/** Paint goes on after everything that stands in front of it, so hidden paint costs nothing. */
const LAST = 2;

/** Soft random blots, 64 of them each way. Baked once: working them out per pixel is dear. */
function buildBlots() {
  const cells = 64;
  const step = 4;
  const size = cells * step;
  const value = (x: number, y: number) => {
    const n = Math.sin((x % cells) * 127.1 + (y % cells) * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const data = new Uint8Array(size * size);
  for (let i = 0; i < data.length; i++) {
    const x = (i % size) / step;
    const y = Math.floor(i / size) / step;
    const [cx, cy] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [smooth(x - cx), smooth(y - cy)];
    const top = lerp(value(cx, cy), value(cx + 1, cy), fx);
    data[i] = 255 * lerp(top, lerp(value(cx, cy + 1), value(cx + 1, cy + 1), fx), fy);
  }
  const blots = new THREE.DataTexture(data, size, size, THREE.RedFormat);
  blots.wrapS = blots.wrapT = THREE.RepeatWrapping;
  blots.magFilter = THREE.LinearFilter;
  blots.minFilter = THREE.LinearMipmapLinearFilter;
  blots.generateMipmaps = true;
  blots.needsUpdate = true;
  return blots;
}

/** Sectors, seams and paint shared by the wall and the floor. */
const COMMON = /* glsl */ `
  uniform vec3 wallPaint[6];
  uniform vec3 floorPaint[6];
  uniform float turn;
  uniform float span;
  uniform float reach;
  uniform float clock;
  uniform float night;
  uniform float lamps;
  uniform float bloom;
  uniform sampler2D blots;
  varying vec3 at;

  const vec3 INK = vec3(0.0116, 0.0060, 0.0194);
  const vec3 GOLD = vec3(1.0, 0.552, 0.031);
  const vec3 LIME = vec3(1.0, 0.991, 0.965);

  float noise(vec2 p) { return texture2D(blots, p / 64.0).r; }
  // Long dry-brush marks, so flat paint still reads as painted at any size.
  float brush(vec2 p) { return noise(p * vec2(0.5, 6.0)) * 0.6 + noise(p * vec2(1.4, 17.0)) * 0.4 - 0.5; }
  float edge(float d) { float w = max(fwidth(d), 1e-5); return smoothstep(-w, w, d); }
  // Where on the ring an angle lies, in sets. Straight in front the angle jumps from one end
  // of the ring to the other, and must not run over into the set after it.
  float place(float degrees_) {
    float end = 180.0 / reach - 0.0005;
    return turn + clamp(degrees_ / reach, -end, end);
  }
  int slot(float u) { return int(mod(floor(u + 0.5), 6.0)); }
`;

const VERTEX = /* glsl */ `
  varying vec3 at;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    at = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const OUT = /* glsl */ `
    gl_FragColor = vec4(paint, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
`;

const WALL = /* glsl */ `
  ${COMMON}
  void main() {
    float angle = degrees(atan(at.x, -at.z));
    float u = place(angle);
    int k = slot(u);
    vec3 paint = wallPaint[k];
    // Rays spread from behind the table and travel with their own set.
    float own = angle - (floor(u + 0.5) - turn) * span;
    vec2 p = vec2(radians(own) * ${WALL_R.toFixed(1)}, at.y - 1.5);
    float ray = sin(atan(p.x, p.y) * 13.0 + clock * 0.05);
    float far = smoothstep(4.0, 15.0, length(p));
    paint = mix(paint, floorPaint[k], edge(ray) * 0.34 * far);
    paint *= 1.0 + brush(vec2(p.y, p.x) * 0.35) * 0.055;
    paint *= mix(1.0, 0.8, night);
    ${OUT}
  }
`;

/** The canopy: seen only from inside the pot. */
const CANOPY = /* glsl */ `
  ${COMMON}
  void main() {
    float r = length(at.xz);
    float angle = atan(at.x, -at.z);
    int k = slot(turn);
    float rays = edge(sin(angle * 12.0 + clock * 0.12));
    vec3 paint = mix(wallPaint[k], vec3(1.0, 0.98, 0.92), rays * 0.92);
    float scale = r / 3.0;
    paint = mix(paint, vec3(0.0116, 0.0060, 0.0194), edge(1.36 - scale));
    paint = mix(paint, vec3(1.0, 0.42, 0.014), edge(1.26 - scale));
    paint = mix(paint, vec3(0.64, 0.013, 0.13), edge(0.8 + 0.12 * cos(angle * 16.0) - scale));
    paint = mix(paint, vec3(1.0, 0.55, 0.03), edge(0.34 - scale));
    ${OUT}
  }
`;

/** Patterns that run round in rings. */
const RINGS = /* glsl */ `
  // A ring of petals: 1 inside a petal. n petals from radius a to b, half as wide as w.
  float petals(float angle, float r, float n, float a, float b, float w) {
    float s = (fract(angle * n / 6.2831853) - 0.5) * 6.2831853 / n * r;
    float y = clamp((r - a) / (b - a), 0.0, 1.0);
    return edge(w * pow(sin(y * 3.14159), 0.75) - abs(s)) * step(a, r) * step(r, b);
  }
  float beads(float angle, float r, float n, float at, float size) {
    float s = (fract(angle * n / 6.2831853) - 0.5) * 6.2831853 / n * r;
    return edge(size - length(vec2(s, r - at)));
  }
  float band(float r, float a, float b) { return edge(r - a) * edge(b - r); }
`;

const NIGHTFALL = /* glsl */ `
    // Lamplight pools under the table at night.
    float pool = exp(-r * r / 60.0);
    paint *= mix(1.0, 0.62 + pool * lamps * 0.9, night);
    paint += vec3(1.0, 0.42, 0.08) * pool * lamps * night * 0.16;
`;

/** Everything on the floor outside the plate. */
const GROUND = /* glsl */ `
  ${COMMON}
  void main() {
    float r = length(at.xz);
    float angle = atan(at.x, -at.z);
    float u = place(degrees(angle));
    int k = slot(u);
    vec3 paint = floorPaint[k];
    float own = angle + radians(turn * span);

    float ray = sin(own * 48.0);
    paint = mix(paint, wallPaint[k], edge(ray) * mix(0.10, 0.42, bloom) * smoothstep(7.3, 11.0, r));
    paint *= 1.0 + brush(vec2(angle * 3.0, r)) * 0.07;

    float live = max(bloom, smoothstep(0.0, 0.08, abs(turn - floor(turn + 0.5))));
    float across = (0.5 - abs(fract(u) - 0.5) );
    float gap = abs(across - 0.5) * radians(reach) * r;
    paint = mix(paint, INK, live * edge(0.24 - gap));
    paint = mix(paint, GOLD, live * edge(0.12 - gap));
    ${NIGHTFALL}
    paint *= mix(1.0, 0.8, smoothstep(7.0, 24.0, r) * (1.0 - bloom));
    ${OUT}
  }
`;

/** The turning plate round the drum: a chalk pattern in rings, and a rosette under the table. */
const PLATE = /* glsl */ `
  ${COMMON}
  ${RINGS}
  void main() {
    float r = length(at.xz);
    float angle = atan(at.x, -at.z);
    int k = slot(place(degrees(angle)));
    vec3 deep = floorPaint[k];
    vec3 plate = mix(deep, wallPaint[k], 0.45);
    float still = angle + radians(turn * span) * 0.25;
    vec3 paint = plate;
    paint = mix(paint, LIME, petals(still, r, 36.0, 5.0, 6.15, 0.36) * 0.94);
    paint = mix(paint, deep, petals(still, r, 36.0, 5.1, 5.98, 0.27));
    paint = mix(paint, GOLD, petals(still, r, 36.0, 5.2, 5.75, 0.13));
    paint = mix(paint, LIME, beads(still + 0.0873, r, 36.0, 6.2, 0.1));
    paint = mix(paint, LIME, beads(still, r, 72.0, 6.55, 0.055));
    paint = mix(paint, INK, band(r, 4.05, 4.86));
    paint = mix(paint, GOLD, beads(still, r, 64.0, 4.62, 0.085));
    paint = mix(paint, INK, edge(r - 6.8));
    paint = mix(paint, GOLD, band(r, 6.92, 7.16));
    ${NIGHTFALL}
    ${OUT}
  }
`;

/** What the table stands on. Pages without a table show it. */
const ROSETTE = /* glsl */ `
  ${COMMON}
  ${RINGS}
  const vec3 RANI = vec3(0.539, 0.0091, 0.105);
  void main() {
    float r = length(at.xz);
    float angle = atan(at.x, -at.z);
    int k = slot(place(degrees(angle)));
    vec3 deep = floorPaint[k];
    vec3 paint = mix(deep, wallPaint[k], 0.45);
    float still = angle + radians(turn * span) * 0.25 + clock * 0.02;
    float half16 = 3.14159265 / 16.0;
    paint = mix(paint, GOLD, band(r, 3.86, 3.96));
    paint = mix(paint, LIME, petals(still, r, 16.0, 2.4, 3.78, 0.5));
    paint = mix(paint, deep, petals(still, r, 16.0, 2.5, 3.62, 0.38));
    paint = mix(paint, GOLD, petals(still, r, 16.0, 2.62, 3.4, 0.2));
    paint = mix(paint, LIME, beads(still + half16, r, 16.0, 3.52, 0.11));
    paint = mix(paint, GOLD, beads(still + half16, r, 16.0, 3.18, 0.07));
    paint = mix(paint, INK, edge(2.36 - r));
    paint = mix(paint, GOLD, beads(still, r, 32.0, 2.18, 0.075));
    paint = mix(paint, RANI, edge(2.0 - r));
    paint = mix(paint, LIME, petals(still, r, 8.0, 0.5, 1.94, 0.5));
    paint = mix(paint, deep, petals(still, r, 8.0, 0.6, 1.78, 0.37));
    paint = mix(paint, GOLD, petals(still, r, 8.0, 0.7, 1.5, 0.19));
    paint = mix(paint, LIME, beads(still + 0.3927, r, 8.0, 1.62, 0.12));
    paint = mix(paint, INK, edge(0.62 - r));
    paint = mix(paint, GOLD, edge(0.52 - r));
    paint = mix(paint, INK, beads(still, r, 8.0, 0.36, 0.05));
    paint = mix(paint, RANI, edge(0.2 - r));
    ${NIGHTFALL}
    ${OUT}
  }
`;

/** A printed hem where the lying flats end, seen from above. */
const TRIM = /* glsl */ `
  ${COMMON}
  ${RINGS}
  void main() {
    float r = length(at.xz);
    float own = atan(at.x, -at.z) + radians(turn * span);
    float zig = abs(fract(own * 60.0 / 6.2831853) - 0.5) * 2.0;
    vec3 paint = mix(INK, GOLD, edge(zig * 1.3 - (r - 18.8)) * edge(r - 18.75));
    paint = mix(paint, LIME, beads(own + 0.0524, r, 60.0, 19.95, 0.17));
    ${OUT}
    gl_FragColor.a = bloom;
  }
`;

type Standing = { piece: Piece; holder: THREE.Group; hinge: THREE.Group };
type Set_ = { left: Sketch[]; up: Standing[] };

/** The ring of painted sets, and the painted room they stand in. */
export class World {
  root = new THREE.Group();
  /** Which set stands at each of the six places. */
  slots: Tone[] = [...TONES];
  private sets = new Map<Tone, Set_>();
  private uniforms = {
    wallPaint: { value: TONES.map(() => new THREE.Color()) },
    floorPaint: { value: TONES.map(() => new THREE.Color()) },
    turn: { value: 0 },
    span: { value: 150 },
    reach: { value: 360 },
    clock: { value: 0 },
    night: { value: 0 },
    lamps: { value: 0 },
    bloom: { value: 0 },
    blots: { value: buildBlots() },
  };
  private wall: THREE.Mesh;
  private hem: THREE.Mesh;
  private canopy: THREE.Mesh;

  constructor() {
    const painted = (geometry: THREE.BufferGeometry, fragmentShader: string, side?: THREE.Side) => {
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.ShaderMaterial({
          uniforms: this.uniforms,
          vertexShader: VERTEX,
          fragmentShader,
          side: side ?? THREE.FrontSide,
          toneMapped: false,
        }),
      );
      mesh.renderOrder = LAST;
      this.root.add(mesh);
      return mesh;
    };
    const lying = (geometry: THREE.BufferGeometry, fragmentShader: string, up = 0) => {
      const mesh = painted(geometry, fragmentShader);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = FLOOR + up;
      return mesh;
    };
    this.wall = painted(
      new THREE.CylinderGeometry(WALL_R, WALL_R, 1, 128, 1, true).translate(0, 0.5, 0),
      WALL,
      THREE.BackSide,
    );
    this.wall.position.y = FLOOR;
    lying(new THREE.RingGeometry(PLATE_R, FLOOR_R, 128, 1), GROUND);
    lying(new THREE.RingGeometry(4, PLATE_R, 128, 1), PLATE);
    lying(new THREE.CircleGeometry(4, 128), ROSETTE);
    this.hem = lying(new THREE.RingGeometry(HEM[0], HEM[1], 128, 1), TRIM, 0.01);
    (this.hem.material as THREE.Material).transparent = true;
    this.canopy = painted(new THREE.CircleGeometry(WALL_R, 96), CANOPY);
    this.canopy.rotation.x = Math.PI / 2;
    this.canopy.position.y = 16;
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(6.4, 48),
      new THREE.ShadowMaterial({ color: "#1c1226", opacity: 0.42 }),
    );
    shadow.rotation.x = -Math.PI / 2;
    // The key light stands on the left in front, so every shadow falls to the right and back.
    shadow.position.set(1.6, FLOOR + 0.012, -2.05);
    shadow.receiveShadow = true;
    this.root.add(shadow);
    this.paintSlots();
  }

  /**
   * Builds the next piece of a set, and hands it over; null once the set is complete. The stage
   * does this ahead of time, because a whole set at once would hold up the page.
   */
  more(tone: Tone) {
    let set = this.sets.get(tone);
    if (!set) this.sets.set(tone, (set = { left: sketchSet(tone), up: [] }));
    const piece = set.left.shift()?.();
    if (!piece) return null;
    const holder = new THREE.Group();
    const hinge = new THREE.Group();
    hinge.add(piece.root);
    piece.root.traverse((o) => {
      o.renderOrder = LAST - 1;
    });
    holder.add(hinge);
    holder.visible = false;
    this.root.add(holder);
    set.up.push({ piece, holder, hinge });
    return holder;
  }

  /** The whole set, whatever is still missing. */
  private build(tone: Tone) {
    while (this.more(tone));
    return this.sets.get(tone)!.up;
  }

  paintSlots() {
    this.slots.forEach((tone, i) => {
      this.uniforms.wallPaint.value[i]!.set(PAINT[tone].wall);
      this.uniforms.floorPaint.value[i]!.set(PAINT[tone].floor);
    });
  }

  /**
   * `turn` counts sets that have gone by. `az` is where the camera stands, in degrees: flats
   * between it and the table lie down. `up` when it looks up from inside the pot.
   */
  show(
    turn: number,
    span: number,
    bloom: number,
    az: number,
    clock: number,
    night: number,
    lamps: number,
    up: boolean,
  ) {
    const u = this.uniforms;
    this.canopy.visible = up;
    u.turn.value = turn;
    u.span.value = span;
    u.reach.value = lerp(360, 60, bloom);
    u.clock.value = clock;
    u.night.value = night;
    u.lamps.value = lamps;
    u.bloom.value = bloom;
    this.wall.scale.y = Math.max(0.001, 40 * (1 - bloom));
    this.wall.visible = bloom < 0.99;
    this.hem.visible = bloom > 0.01;

    const shown = new Set<Tone>();
    const base = Math.round(turn);
    for (let k = base - 3; k <= base + 3; k++) {
      const middle = (k - turn) * span;
      if (Math.abs(middle) > 180.5) continue;
      const tone = this.slots[((k % COUNT) + COUNT) % COUNT]!;
      if (shown.has(tone)) continue;
      const near = Math.abs(middle) < 140 || bloom > 0.01;
      if (!near) continue;
      shown.add(tone);
      this.build(tone).forEach((one, i) => this.place(one, i, middle, bloom, az, clock));
    }
    for (const [tone, set] of this.sets)
      if (!shown.has(tone)) for (const { holder } of set.up) holder.visible = false;
  }

  private place(
    one: Standing,
    i: number,
    middle: number,
    bloom: number,
    az: number,
    clock: number,
  ) {
    const { piece, holder, hinge } = one;
    const angle = middle + piece.at * lerp(1, 0.44, bloom);
    const away = Math.abs(wrap((angle + az) * DEG)) / DEG;
    const { x, z } = onRing(angle * DEG, piece.r);
    holder.rotation.y = -angle * DEG;
    if (piece.kind === "hang") {
      const gone = Math.max(smooth(ramp(away, 62, 100)), smooth(clamp(bloom * 2.5)));
      holder.visible = gone < 0.995;
      holder.position.set(x, (piece.y ?? 9) + gone * 16, z);
    } else {
      const down = smooth(ramp(away, 80, 112));
      holder.visible = bloom > 0.01 || down < 0.995;
      // Farther flats lie lower, so the petals overlap the way they were laid.
      holder.position.set(x, FLOOR + 0.02 + ((14 - piece.r) * 0.035 + i * 0.004) * bloom, z);
      hinge.rotation.x = -lerp(down * 90, 86, bloom) * DEG;
    }
    if (holder.visible) piece.tick?.(clock);
  }

  dispose() {
    this.uniforms.blots.value.dispose();
    this.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material as THREE.Material].flat()) m.dispose();
    });
  }
}
