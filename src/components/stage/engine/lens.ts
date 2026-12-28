import * as THREE from "three";

/** "plain" draws straight to the screen; the other two put a real lens in front of the stage. */
export type Finish = "plain" | "lens" | "film";

const VERTEX = /* glsl */ `
  varying vec2 uv2;
  void main() {
    uv2 = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Depth of field: every pixel gathers its neighbours as wide as its own circle of confusion. */
const BLUR = (taps: number) => /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D depth;
  uniform vec2 near;
  uniform float focus;
  uniform float blur;
  uniform vec2 aspect;
  varying vec2 uv2;
  float away(vec2 uv) {
    float d = texture2D(depth, uv).x * 2.0 - 1.0;
    return 2.0 * near.x * near.y / (near.y + near.x - d * (near.y - near.x));
  }
  float spread(float d) { return min(abs(1.0 - focus / d) * blur, 1.0); }
  void main() {
    float own = away(uv2);
    float size = spread(own);
    vec3 sum = texture2D(picture, uv2).rgb;
    float count = 1.0;
    // Every pixel turns its own spiral, so bright spots melt instead of showing the taps.
    float turned = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
    for (int i = 1; i <= ${taps}; i++) {
      float r = sqrt(float(i) / ${taps.toFixed(1)});
      float a = float(i) * 2.399963 + turned;
      vec2 uv = uv2 + vec2(cos(a), sin(a)) * r * aspect * 0.019;
      float d = away(uv);
      float s = spread(d);
      // What lies behind may not bleed over something sharp in front of it.
      if (d > own) s = min(s, size * 2.0);
      vec3 c = min(texture2D(picture, uv).rgb, vec3(6.0));
      sum += mix(sum / count, c, smoothstep(r - 0.08, r + 0.08, s));
      count += 1.0;
    }
    gl_FragColor = vec4(sum / count, 1.0);
  }
`;

const DOWN = /* glsl */ `
  uniform sampler2D picture;
  uniform vec2 texel;
  uniform float cut;
  varying vec2 uv2;
  vec3 take(vec2 o) {
    vec3 c = min(texture2D(picture, uv2 + o * texel).rgb, vec3(8.0));
    float top = max(c.r, max(c.g, c.b));
    return cut > 0.0 ? c * smoothstep(cut, cut + 0.9, top) : c;
  }
  void main() {
    vec3 c = take(vec2(0.0)) * 4.0;
    c += take(vec2(-1, -1)) + take(vec2(1, -1)) + take(vec2(-1, 1)) + take(vec2(1, 1));
    gl_FragColor = vec4(c / 8.0, 1.0);
  }
`;

const UP = /* glsl */ `
  uniform sampler2D picture;
  uniform vec2 texel;
  varying vec2 uv2;
  vec3 take(float x, float y) { return texture2D(picture, uv2 + vec2(x, y) * texel).rgb; }
  void main() {
    vec3 c = take(-2.0, 0.0) + take(2.0, 0.0) + take(0.0, -2.0) + take(0.0, 2.0);
    c += 2.0 * (take(-1.0, 1.0) + take(1.0, 1.0) + take(-1.0, -1.0) + take(1.0, -1.0));
    gl_FragColor = vec4(c / 12.0, 1.0);
  }
`;

const PRINT = /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D glow;
  uniform float bloom;
  uniform float vignette;
  uniform float grain;
  uniform float shut;
  uniform float seed;
  uniform vec2 size;
  varying vec2 uv2;
  // Khronos PBR Neutral: keeps paint the colour it was mixed.
  vec3 neutral(vec3 c) {
    float x = min(c.r, min(c.g, c.b));
    float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
    c -= off;
    float peak = max(c.r, max(c.g, c.b));
    if (peak < 0.76) return c;
    float to = 1.0 - 0.0576 / (peak + 0.24 - 0.76);
    c *= to / peak;
    float g = 1.0 - 1.0 / (0.15 * (peak - to) + 1.0);
    return mix(c, vec3(to), g);
  }
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  void main() {
    vec3 c = texture2D(picture, uv2).rgb + texture2D(glow, uv2).rgb * bloom;
    vec2 p = (uv2 - 0.5) * vec2(min(size.x / size.y, 1.9), 1.0);
    c *= 1.0 - vignette * smoothstep(0.34, 1.05, length(p));
    c = neutral(c);
    c = mix(c, vec3(0.0116, 0.0060, 0.0194), shut);
    c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    c += (hash(gl_FragCoord.xy + seed * 61.7) - 0.5) * grain;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const LEVELS = 6;

export type Look = {
  /** Distance to the sharp plane, and how fast things blur away from it. */
  focus: number;
  blur: number;
  shut: number;
  vignette: number;
  /** Changes the grain from frame to frame. */
  seed: number;
};

/** Everything between the scene and the screen. */
export class Lens {
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private scene = new THREE.Scene();
  private shot: THREE.WebGLRenderTarget | null = null;
  private soft: THREE.WebGLRenderTarget | null = null;
  private steps: THREE.WebGLRenderTarget[] = [];
  /** Its own four shaders are on their way. */
  private warm = false;
  private passes: Record<"blur" | "down" | "up" | "print", THREE.ShaderMaterial>;

  constructor(
    private renderer: THREE.WebGLRenderer,
    public finish: Finish,
  ) {
    const pass = (
      fragmentShader: string,
      uniforms: Record<string, unknown>,
      blending: THREE.Blending = THREE.NoBlending,
    ) =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader,
        uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])),
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        blending,
      });
    const v2 = () => new THREE.Vector2();
    this.passes = {
      blur: pass(BLUR(finish === "film" ? 150 : 56), {
        picture: null,
        depth: null,
        near: v2(),
        focus: 1,
        blur: 0,
        aspect: v2(),
      }),
      down: pass(DOWN, { picture: null, texel: v2(), cut: 0 }),
      up: pass(UP, { picture: null, texel: v2() }, THREE.AdditiveBlending),
      print: pass(PRINT, {
        picture: null,
        glow: null,
        bloom: 0.16,
        vignette: 0.3,
        grain: 0.02,
        shut: 0,
        seed: 0,
        size: v2(),
      }),
    };
    const triangle = new THREE.BufferGeometry();
    triangle.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.quad = new THREE.Mesh(triangle, this.passes.print);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Sizes in real pixels. */
  resize(width: number, height: number) {
    this.release();
    if (this.finish === "plain") return;
    const type = THREE.HalfFloatType;
    this.shot = new THREE.WebGLRenderTarget(width, height, {
      type,
      samples: this.finish === "film" ? 8 : 4,
      depthTexture: new THREE.DepthTexture(width, height, THREE.UnsignedIntType),
    });
    this.soft = new THREE.WebGLRenderTarget(width, height, { type, depthBuffer: false });
    for (let i = 1; i <= LEVELS; i++)
      this.steps.push(
        new THREE.WebGLRenderTarget(
          Math.max(2, Math.round(width / 2 ** i)),
          Math.max(2, Math.round(height / 2 ** i)),
          { type, depthBuffer: false },
        ),
      );
  }

  /**
   * Has the shaders of `what` made in the background. A shader fits one kind of picture only,
   * so this has to know what it will be drawn into, and in which scene, for the lamps.
   */
  async prepare(what: THREE.Object3D, camera: THREE.Camera, scene?: THREE.Scene) {
    const { renderer, shot, soft } = this;
    const jobs: Promise<unknown>[] = [];
    renderer.setRenderTarget(shot);
    jobs.push(renderer.compileAsync(what, camera, scene));
    if (shot && !this.warm)
      for (const [name, pass] of Object.entries(this.passes)) {
        this.quad.material = pass;
        renderer.setRenderTarget(name === "print" ? null : soft);
        jobs.push(renderer.compileAsync(this.scene, this.camera));
      }
    this.warm = true;
    renderer.setRenderTarget(null);
    await Promise.all(jobs);
  }

  private run(
    name: keyof Lens["passes"],
    target: THREE.WebGLRenderTarget | null,
    values: Record<string, unknown>,
  ) {
    const material = this.passes[name];
    for (const [k, v] of Object.entries(values)) {
      const u = material.uniforms[k]!;
      if (Array.isArray(v)) (u.value as THREE.Vector2).set(v[0] as number, v[1] as number);
      else u.value = v;
    }
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, look: Look) {
    const { renderer, shot, soft, steps } = this;
    if (!shot || !soft) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(shot);
    renderer.render(scene, camera);
    const { width, height } = shot;
    let picture = shot.texture;
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    if (look.blur > 0.01) {
      this.run("blur", soft, {
        picture,
        depth: shot.depthTexture,
        near: [camera.near, camera.far],
        focus: look.focus,
        blur: look.blur,
        aspect: [height / width, 1],
      });
      picture = soft.texture;
    }
    let from = picture;
    let w = width;
    let h = height;
    steps.forEach((step, i) => {
      this.run("down", step, { picture: from, texel: [1 / w, 1 / h], cut: i ? 0 : 0.95 });
      from = step.texture;
      w = step.width;
      h = step.height;
    });
    renderer.autoClear = false;
    for (let i = steps.length - 1; i > 0; i--) {
      const small = steps[i]!;
      this.run("up", steps[i - 1]!, {
        picture: small.texture,
        texel: [1 / small.width, 1 / small.height],
      });
    }
    renderer.autoClear = true;
    this.run("print", null, {
      picture,
      glow: steps[0]!.texture,
      vignette: look.vignette,
      shut: look.shut,
      seed: look.seed,
      size: [width, height],
    });
    renderer.shadowMap.autoUpdate = shadows;
  }

  private release() {
    this.shot?.depthTexture?.dispose();
    this.shot?.dispose();
    this.soft?.dispose();
    this.steps.forEach((s) => s.dispose());
    this.shot = this.soft = null;
    this.steps = [];
  }

  dispose() {
    this.release();
    Object.values(this.passes).forEach((m) => m.dispose());
    this.quad.geometry.dispose();
  }
}
