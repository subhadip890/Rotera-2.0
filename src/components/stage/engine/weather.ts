import * as THREE from "three";
import { around, Board, boardMaterial, C, petal, star } from "./flats";
import { chance, clamp, easeOut, smooth, TAU } from "./time";

export type Weather = { root: THREE.Group; set(amount: number, clock: number): void };

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

function crowd(geometry: THREE.BufferGeometry, material: THREE.Material, count: number) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  // Instances move every frame, so the box of the first one says nothing.
  mesh.frustumCulled = false;
  for (let i = 0; i < count; i++) mesh.setMatrixAt(i, HIDE);
  return mesh;
}

const cutout = (draw: (b: Board) => void, slack?: number) => {
  const b = new Board(slack);
  draw(b);
  return b.geometry();
};

const loop = (v: number) => v - Math.floor(v);

/** Cut-paper drops on a patch about five across, with a ring where each one lands. */
export function buildRain(): Weather {
  const root = new THREE.Group();
  const count = 110;
  const drops = crowd(
    cutout((b) => {
      b.cut("M0 -20C5 -8 9 -1 9 5A9 9 0 0 1 -9 5C-9 -1 -5 -8 0 -20Z", "#6cc4ff", {
        ink: 3,
        thick: 0.03,
      });
      b.fill("M-1 -10C-5 -3 -6 2 -5 6C-3 2 -1 -3 -1 -10Z", C.white);
    }, 0.2),
    boardMaterial(),
    count,
  );
  const rings = crowd(
    new THREE.TorusGeometry(1, 0.09, 4, 24).rotateX(Math.PI / 2).scale(1, 0.25, 1),
    new THREE.MeshBasicMaterial({ color: "#bfe6ff" }),
    count,
  );
  root.add(drops, rings);
  const o = new THREE.Object3D();
  return {
    root,
    set(amount, clock) {
      root.visible = amount > 0.001;
      if (!root.visible) return;
      const active = Math.ceil(count * clamp(amount));
      for (let i = 0; i < count; i++) {
        if (i >= active) {
          drops.setMatrixAt(i, HIDE);
          rings.setMatrixAt(i, HIDE);
          continue;
        }
        const beat = 0.85 + chance(i) * 0.4;
        const run = clock / beat + chance(i + 0.31) * 9;
        const k = loop(run);
        // Each fall lands somewhere new, but always the same place for the same fall.
        const fall = Math.floor(run);
        const a = chance(i * 3.1 + fall * 1.7) * TAU;
        const r = Math.sqrt(chance(i * 1.9 + fall * 2.3)) * 2.5;
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r;
        const land = 0.78;
        const y = 6.6 * (1 - (k / land) ** 1.25);
        o.rotation.set(0, 0, 0.07);
        o.position.set(x + y * 0.07, y + 0.1, z);
        o.scale.setScalar(k < land ? 0.75 + chance(i + 7) * 0.4 : 0);
        o.updateMatrix();
        drops.setMatrixAt(i, o.matrix);
        const s = clamp((k - land) / (1 - land));
        o.position.set(x, 0.03, z);
        o.rotation.set(0, 0, 0);
        const wide = s > 0 ? 0.05 + easeOut(s) * 0.24 : 0;
        // The ring thins out as it opens.
        o.scale.set(wide, wide * (1 - s), wide);
        o.updateMatrix();
        rings.setMatrixAt(i, o.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;
      rings.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Stars let down on strings over the back of the table as `amount` grows. */
export function buildStars(): Weather {
  const root = new THREE.Group();
  const count = 26;
  const glow = boardMaterial();
  const stars = crowd(
    cutout((b) => {
      b.cut(star(0, 0, 34, 5, 0.47), C.gold, { ink: 4, thick: 0.1, glow: 2 });
      b.fill(star(0, 0, 18, 5, 0.47), "#fff1b8", 2.2);
    }),
    glow,
    count,
  );
  const small = crowd(
    cutout((b) => b.cut(star(0, 0, 17, 4, 0.3), C.white, { ink: 3, thick: 0.07, glow: 1.8 })),
    glow,
    count,
  );
  const threads = crowd(
    new THREE.CylinderGeometry(0.011, 0.011, 1, 5).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ color: "#c9c4ff" }),
    count,
  );
  root.add(stars, small, threads);
  const swing = new THREE.Object3D();
  const o = new THREE.Object3D();
  const m = new THREE.Matrix4();
  return {
    root,
    set(amount, clock) {
      root.visible = amount > 0.001;
      if (!root.visible) return;
      for (let i = 0; i < count; i++) {
        const k = smooth(clamp(amount * 1.6 - chance(i + 0.7) * 0.6));
        const a = -1.35 + (2.7 * (i + 0.5)) / count + (chance(i) - 0.5) * 0.12;
        const r = 4.6 + chance(i + 0.2) * 3.4;
        const high = 11;
        const low = 3.3 + chance(i + 0.5) * 3.2;
        const long = high - (low + (1 - k) * 8);
        swing.position.set(Math.sin(a) * r, high, -Math.cos(a) * r);
        swing.rotation.z = Math.sin(clock * (0.5 + chance(i) * 0.3) + i) * 0.03;
        swing.updateMatrix();
        o.position.set(0, -long, 0);
        o.rotation.set(0, Math.sin(clock * 0.6 + i * 2) * 0.5, 0);
        o.scale.setScalar(0.62 + chance(i + 0.9) * 0.5);
        o.updateMatrix();
        stars.setMatrixAt(i, m.multiplyMatrices(swing.matrix, o.matrix));
        o.position.set(0, -long * (0.55 + chance(i + 0.4) * 0.25), 0);
        o.updateMatrix();
        small.setMatrixAt(i, m.multiplyMatrices(swing.matrix, o.matrix));
        o.position.set(0, -long, 0);
        o.rotation.set(0, 0, 0);
        o.scale.set(1, Math.max(0, long), 1);
        o.updateMatrix();
        threads.setMatrixAt(i, m.multiplyMatrices(swing.matrix, o.matrix));
      }
      for (const mesh of [stars, small, threads]) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Motes drifting in the light, in a room about 14 wide, 8 high and 10 deep. */
export function buildDust(): Weather {
  const root = new THREE.Group();
  const count = 240;
  const g = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const seed = new THREE.BufferAttribute(new Float32Array(count), 1);
  for (let i = 0; i < count; i++) {
    position.setXYZ(i, chance(i), chance(i + 0.33), chance(i + 0.66));
    seed.setX(i, chance(i + 0.5));
  }
  g.setAttribute("position", position);
  g.setAttribute("seed", seed);
  const uniforms = { uClock: { value: 0 }, uAmount: { value: 0 }, uTall: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
uniform float uClock, uTall;
attribute float seed;
varying float vShine;
void main() {
  vec3 p = position;
  p.y = fract(p.y + uClock * (0.008 + seed * 0.012));
  p.x = fract(p.x + uClock * 0.004 * (seed - 0.4));
  vec3 w = (p - vec3(0.5, 0.0, 0.5)) * vec3(14.0, 8.0, 10.0);
  w.x += sin(uClock * 0.4 + seed * 40.0) * 0.25;
  w.z += cos(uClock * 0.33 + seed * 70.0) * 0.25;
  vec4 at = modelViewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * at;
  gl_PointSize = (0.022 + 0.05 * seed * seed) * projectionMatrix[1][1] * uTall * 0.5 / max(0.6, -at.z);
  float edge = smoothstep(0.0, 0.12, p.y) * smoothstep(1.0, 0.85, p.y);
  vShine = edge * (0.35 + 0.65 * pow(0.5 + 0.5 * sin(uClock * (0.7 + seed) + seed * 90.0), 2.0));
}`,
    fragmentShader: /* glsl */ `
uniform float uAmount;
varying float vShine;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vec3(1.0, 0.82, 0.5) * (1.0 - smoothstep(0.25, 1.0, d)) * vShine * uAmount * 0.75, 1.0);
}`,
  });
  const points = new THREE.Points(g, material);
  points.frustumCulled = false;
  const size = new THREE.Vector2();
  // Point sizes are in pixels, so they have to follow the height of the picture.
  points.onBeforeRender = (renderer) => {
    uniforms.uTall.value =
      renderer.getRenderTarget()?.height ?? renderer.getDrawingBufferSize(size).y;
  };
  root.add(points);
  return {
    root,
    set(amount, clock) {
      root.visible = amount > 0.001;
      uniforms.uAmount.value = amount;
      uniforms.uClock.value = clock;
    },
  };
}

/**
 * A soft lamp from above. The shaft is only its far wall and dies out over the heads of the
 * dolls, so it never lies like fog on a face; the pool on the table does the rest.
 */
export function buildBeam(): Weather {
  const root = new THREE.Group();
  const uniforms = { uAmount: { value: 0 }, uClock: { value: 0 } };
  const tall = 11;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 1.8, tall, 72, 1, true).translate(0, tall / 2, 0),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
varying vec3 vN, vV;
varying vec2 vAt;
void main() {
  vAt = uv;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vN = normalMatrix * normal;
  vV = -at.xyz;
  gl_Position = projectionMatrix * at;
}`,
      fragmentShader: /* glsl */ `
uniform float uAmount, uClock;
varying vec3 vN, vV;
varying vec2 vAt;
void main() {
  // Thick in the middle, nothing at the rim: that is what makes a tube read as light.
  float body = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
  float along = smoothstep(0.26, 0.6, vAt.y) * smoothstep(1.0, 0.8, vAt.y);
  float smoke = 0.88 + 0.12 * sin(vAt.y * 14.0 - uClock * 0.5 + sin(vAt.x * 12.566) * 1.5);
  gl_FragColor = vec4(vec3(1.0, 0.6, 0.2) * body * along * smoke * uAmount * 0.2, 1.0);
}`,
    }),
  );
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 64).rotateX(-Math.PI / 2).translate(0, 0.03, 0),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "varying vec2 vAt; void main() { vAt = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
uniform float uAmount;
varying vec2 vAt;
void main() {
  float d = length(vAt) * 2.0;
  gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * (1.0 - smoothstep(0.5, 1.0, d)) * uAmount * 0.16, 1.0);
}`,
    }),
  );
  shaft.renderOrder = 5;
  root.add(shaft, pool);
  return {
    root,
    set(amount, clock) {
      root.visible = amount > 0.001;
      uniforms.uAmount.value = amount;
      uniforms.uClock.value = clock;
    },
  };
}

/** Marigold petals and paper thrown up from the origin. The last of it is down after nine seconds. */
export function buildConfetti(): { root: THREE.Group; set(since: number): void } {
  const root = new THREE.Group();
  const paints = [C.marigold, C.rani, "#ff7a2f", "#19a7a8", C.gold, C.white, C.lime, C.pink];
  const flutter = (draw: (b: Board, color: string) => void, color: string) =>
    cutout((b) => draw(b, color), 0.5);
  const each = 40;
  // One mesh per colour: board paint lives in the vertices, so instances cannot be tinted.
  const kinds = paints.map((color, i) => {
    const mesh = crowd(
      flutter((b, paint) => {
        // Paper is the same colour on both sides, and it is seen from both.
        const paper = { ink: 2, thick: 0.012, back: paint };
        if (i % 4 === 3) b.cut("M-10 -14H10V14H-10Z", paint, paper);
        else if (i % 4 === 2)
          b.cut(
            around(5, (d) => petal(d, 1, 16, 7)),
            paint,
            paper,
          );
        else
          b.cut("M0 15C-15 6 -13 -12 0 -16C13 -12 15 6 0 15Z", paint, paper).line("M0 10V-8", 1.8);
      }, color),
      boardMaterial(),
      each,
    );
    root.add(mesh);
    return mesh;
  });
  const o = new THREE.Object3D();
  return {
    root,
    set(since) {
      root.visible = since >= 0 && since < 10;
      if (!root.visible) return;
      kinds.forEach((mesh, kind) => {
        for (let i = 0; i < each; i++) {
          const n = kind * 100 + i;
          const t = since - chance(n + 0.1) * 0.28;
          if (t <= 0) {
            mesh.setMatrixAt(i, HIDE);
            continue;
          }
          const a = chance(n) * TAU;
          const out = 1.2 + chance(n + 0.2) * 6.2;
          const up = 9 + chance(n + 0.3) * 11;
          // Paper loses its speed at once and then only sinks.
          const drag = 1.7;
          const spent = (1 - Math.exp(-drag * t)) / drag;
          const sink = 1.05 + chance(n + 0.4) * 0.75;
          const y = up * spent - sink * (t - spent);
          const flap = t * (2.2 + chance(n + 0.6) * 2.4) + n;
          o.position.set(
            Math.sin(a) * out * spent * 1.25 + Math.sin(flap) * 0.24,
            y,
            Math.cos(a) * out * spent * 0.95 + Math.cos(flap * 0.8) * 0.2,
          );
          o.rotation.set(flap * 1.3, flap * 0.7, Math.sin(flap) * 1.2);
          const born = Math.min(1, t * 6);
          o.scale.setScalar(y < -2.35 ? 0 : born * (0.8 + chance(n + 0.8) * 0.7));
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      });
    },
  };
}
