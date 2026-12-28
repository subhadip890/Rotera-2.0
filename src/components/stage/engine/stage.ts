import * as THREE from "three";
import { seatAngle } from "@/components/world/dolls/layout";
import { setFinish } from "@/components/world/three/build";
import { truncate } from "@/lib/rotera";
import { CAPTIONS, CURTAIN_UP, RUNTIME, SAMIR } from "../beats";
import { film } from "../film";
import { cue, useStage } from "../store";
import type { Tone } from "../tones";
import { buildDrum, buildWorks, PLATE_FONT } from "./clockwork";
import { onRing } from "./contract";
import { buildCurtain } from "./curtain";
import { buildLock, buildStool } from "./extras";
import { Lens, type Finish, type Look } from "./lens";
import { buildWordmark } from "./letters";
import { buildEnvironment, LightRig } from "./light";
import { LiveTable } from "./live";
import { buildMarionette } from "./marionette";
import { lightPlainly } from "./plain";
import { Plates } from "./plates";
import { Prop } from "./prop";
import { Rig, type Box } from "./rig";
import { Ring } from "./ring";
import { mixMood, mixTable, type Scene } from "./scene";
import { sceneAt, turnAt } from "./score";
import { Table } from "./table";
import { clamp, during, lerp, overshoot, ramp, smooth } from "./time";
import { buildBeam, buildConfetti, buildDust, buildRain, buildStars } from "./weather";
import { World } from "./world";

type Hooks = { onReady: () => void; onLost: () => void };

declare global {
  interface Window {
    /** Lets a script take the film frame by frame. Only there when the address says ?film. */
    __ROTERA_FILM__?: { duration: number; seek: (t: number) => Promise<void> };
  }
}

const { damp } = THREE.MathUtils;
const CONTRACT = import.meta.env.VITE_SOROBAN_CONTRACT_ID || "";
const STORY = [0, 1, 2, 3, 4, 5];
/** Lets the page breathe between two heavy steps. */
const pause = () => new Promise<void>((done) => setTimeout(done, 0));
/** Waits until nothing else is going on. */
const quiet = () =>
  new Promise<void>((done) => {
    if ("requestIdleCallback" in window) requestIdleCallback(() => done(), { timeout: 900 });
    else setTimeout(done, 120);
  });

/** Every painted sheet in use below `root`. */
function sheets(root: THREE.Object3D) {
  const found = new Set<THREE.Texture>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
    const { map } = o.material as THREE.MeshStandardMaterial;
    if (map) found.add(map);
  });
  return found;
}

function pickFinish(renderer: THREE.WebGLRenderer, params: URLSearchParams): Finish {
  const asked = params.get("finish");
  if (asked === "plain" || asked === "lens" || asked === "film") return asked;
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return !touch && /nvidia|geforce|radeon rx|apple m\d|apple gpu|\barc\b/i.test(card)
    ? "lens"
    : "plain";
}

/**
 * Sends shapes to the graphics card ahead of their scene, by drawing them once on a picture of
 * one pixel. Otherwise they go up in the frame that first shows them, and that frame is late.
 */
class Rehearsal {
  private scene = new THREE.Scene();
  private camera = new THREE.Camera();
  private spot = new THREE.WebGLRenderTarget(1, 1);
  private paint = new THREE.MeshBasicMaterial();

  constructor(private renderer: THREE.WebGLRenderer) {}

  run(root: THREE.Object3D) {
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const stand = new THREE.Mesh(o.geometry, this.paint);
      stand.frustumCulled = false;
      this.scene.add(stand);
    });
    this.renderer.setRenderTarget(this.spot);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null);
    this.scene.clear();
  }

  dispose() {
    this.spot.dispose();
    this.paint.dispose();
  }
}

/** What every page needs, built one after the other before the stage opens. */
type Parts = {
  environment: THREE.WebGLRenderTarget;
  world: World;
  table: Table;
  drum: ReturnType<typeof buildDrum>;
};

async function buildParts(renderer: THREE.WebGLRenderer, finish: Finish): Promise<Parts> {
  // The plate is engraved once. On a very slow line it does without the site's own letters.
  const letters = Promise.race([
    document.fonts.load(PLATE_FONT, "Stellar").catch(() => undefined),
    new Promise((done) => setTimeout(done, finish === "film" ? 15000 : 2500)),
  ]);
  const environment = buildEnvironment(renderer);
  await pause();
  const world = new World();
  await pause();
  const table = new Table();
  await pause();
  await letters;
  const drum = buildDrum(CONTRACT.length > 10 ? truncate(CONTRACT) : CONTRACT);
  await pause();
  return { environment, world, table, drum };
}

class Stage {
  private scene = new THREE.Scene();
  private rig = new Rig();
  private lens: Lens;
  private lights: LightRig;
  private ring = new Ring();
  private live = new LiveTable();
  private plates = new Plates();
  private dust = buildDust();
  private environment: THREE.WebGLRenderTarget;
  private world: World;
  private table: Table;
  private drum: Parts["drum"];

  private add = (root: THREE.Object3D) => void this.scene.add(root);
  private onTable = (root: THREE.Object3D) => void this.table.root.add(root);
  private works = new Prop(buildWorks, (root) => this.drum.root.add(root));
  private wordmark = new Prop(buildWordmark, this.add);
  private hand = new Prop(() => buildMarionette(STORY.length), this.add);
  private curtain = new Prop(buildCurtain, this.add);
  private rain = new Prop(buildRain, this.add);
  private stars = new Prop(buildStars, this.add);
  private beam = new Prop(buildBeam, this.add);
  private confetti = new Prop(buildConfetti, this.add);
  private lock = new Prop(buildLock, this.onTable);
  private stool = new Prop(buildStool, this.onTable);

  private width = 1;
  private height = 1;
  private ratio = 1;
  private clock = 0;
  /** How much of the picture belongs to the story, 0 on every page but home. */
  private home = 0;
  private second = 0;
  private begun = false;
  private box: Box | null = null;
  private veil = 0;
  private jumping = false;
  private sway = { x: 0, y: 0, toX: 0, toY: 0 };
  private frames = 0;
  private slow = 0;
  private restless = 0;
  private skipped = 0;
  private stocked = false;
  private drawn = "";
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private off: (() => void)[] = [];

  /** Set once a script takes over the clock. */
  manual = false;
  private calm = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private labels: HTMLElement,
    private renderer: THREE.WebGLRenderer,
    finish: Finish,
    { environment, world, table, drum }: Parts,
  ) {
    this.environment = environment;
    this.world = world;
    this.table = table;
    this.drum = drum;
    this.lens = new Lens(renderer, finish);
    this.lights = new LightRig(
      finish === "plain" ? 1024 : finish === "film" ? 4096 : 2048,
      finish === "plain",
    );
    const { scene } = this;
    scene.environment = environment.texture;
    scene.add(this.lights.root, world.root, drum.root, table.root, this.dust.root);
  }

  /** One still picture at a time for people who asked for less motion, unless they press play. */
  private get still() {
    return this.calm && useStage.getState().film === null;
  }

  // --------------------------------------------------------------- Setting up ---

  /** Builds what the first picture shows, and has it all on the graphics card before it draws. */
  async open() {
    this.resize();
    const { tone } = useStage.getState();
    this.ring.start(tone);
    while (this.world.more(tone)) await pause();
    this.step(0);
    const story = cue.story !== null;
    for (const key of new Set([...this.live.order, ...(story ? STORY : [])])) {
      this.table.actor(key);
      await pause();
    }
    if (story) this.wordmark.make();
    this.pose(0);
    await this.lens.prepare(this.scene, this.rig.camera);
    for (const sheet of sheets(this.scene)) {
      this.renderer.initTexture(sheet);
      await pause();
    }
    this.listen();
    // The page opens its painted curtain by itself after nine seconds. Don't close it again.
    if (performance.now() > 9000) this.second = Math.max(this.second, CURTAIN_UP);
    this.draw();
  }

  /** The rest of the ring, the props and the cast, one piece at a time between frames. */
  async stock() {
    // Shapes, shaders and painted sheets go up to the graphics card now, not mid-scene.
    const rehearsal = new Rehearsal(this.renderer);
    const prepare = async (root: THREE.Object3D) => {
      rehearsal.run(root);
      await this.lens.prepare(root, this.rig.camera, this.scene);
      for (const sheet of sheets(root)) {
        await quiet();
        this.renderer.initTexture(sheet);
      }
    };
    const raise = async (tone: Tone) => {
      await quiet();
      for (let piece = this.world.more(tone); piece; piece = this.world.more(tone)) {
        rehearsal.run(piece);
        await quiet();
      }
    };
    const [, next, ...others] = this.ring.slots;
    // In the order the story asks for them.
    if (next) await raise(next);
    for (const prop of [
      this.wordmark,
      this.curtain,
      this.beam,
      this.hand,
      this.works,
      this.confetti,
      this.stars,
      this.rain,
      this.lock,
      this.stool,
    ]) {
      await quiet();
      await prepare(prop.make().root);
    }
    for (const tone of others) await raise(tone);
    for (let key = 0; key < 12; key++) {
      if (this.table.actors.has(key)) continue;
      await quiet();
      await prepare(this.table.actor(key).root);
    }
    rehearsal.dispose();
    this.stocked = true;
  }

  private listen() {
    const on = <K extends keyof WindowEventMap>(name: K, fn: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(name, fn, { passive: true });
      this.off.push(() => window.removeEventListener(name, fn));
    };
    if (window.matchMedia("(pointer: fine)").matches)
      on("pointermove", (e) => {
        this.sway.toX = (e.clientX / this.width) * 2 - 1;
        this.sway.toY = (e.clientY / this.height) * 2 - 1;
        this.restless = 1.5;
      });
    on("pointerdown", (e) => this.poke(e));
    const size = new ResizeObserver(() => {
      this.resize();
      this.drawn = "";
    });
    size.observe(this.canvas);
    const names = new MutationObserver(() => this.measure());
    names.observe(this.labels, { childList: true, characterData: true, subtree: true });
    void document.fonts?.ready.then(() => this.measure());
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onCalm = () => {
      this.calm = calm.matches;
      this.drawn = "";
    };
    onCalm();
    calm.addEventListener("change", onCalm);
    this.off.push(
      () => size.disconnect(),
      () => names.disconnect(),
      () => calm.removeEventListener("change", onCalm),
    );
    this.measure();
  }

  private measure() {
    this.plates.attach(Array.from(this.labels.children) as HTMLElement[]);
    this.drawn = "";
  }

  private resize() {
    this.width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    this.height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const { finish } = this.lens;
    this.ratio = Math.min(
      window.devicePixelRatio,
      finish === "film"
        ? 4
        : finish === "lens"
          ? this.ratioFor(4.2e6, 1.5)
          : this.ratioFor(1.5e6, 2),
    );
    this.applyRatio();
    this.box = null;
  }

  /** Pixels per CSS pixel that keep the whole picture within `budget` pixels. */
  private ratioFor(budget: number, most: number) {
    return Math.min(most, Math.max(0.5, Math.sqrt(budget / (this.width * this.height))));
  }

  private applyRatio() {
    const { renderer, width, height, ratio } = this;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    this.lens.resize(Math.round(width * ratio), Math.round(height * ratio));
  }

  // ------------------------------------------------------------ One frame on ---

  /** Moves everything on by `dt` seconds. */
  step(dt: number) {
    const page = useStage.getState();
    const { still } = this;
    const playing = page.film !== null;
    this.clock += still ? 0 : dt;
    this.live.set(page.table, still);
    this.follow(playing, dt);
    const home = playing || cue.story !== null;
    this.home =
      still || playing || !this.begun ? Number(home) : damp(this.home, Number(home), 5, dt);
    if (Math.abs(this.home - Number(home)) < 0.002) this.home = Number(home);

    const dealt = home
      ? this.ring.toStory(turnAt(this.second), dt, still || playing || !this.begun)
      : this.ring.toPage(page.tone, dt, still || !this.begun);
    if (dealt) {
      this.world.slots = this.ring.slots;
      this.world.paintSlots();
    }
    this.begun = true;
    this.sway.x = damp(this.sway.x, still || playing ? 0 : this.sway.toX, 3, dt);
    this.sway.y = damp(this.sway.y, still || playing ? 0 : this.sway.toY, 3, dt);
    this.restless = Math.max(0, this.restless - dt);
  }

  /** Finds the second of the story to show: from the player, or trailing the scroll. */
  private follow(playing: boolean, dt: number) {
    if (playing) {
      this.second = cue.film;
      this.veil = 0;
      this.jumping = false;
      return;
    }
    const want = cue.story;
    if (want === null) {
      this.veil = damp(this.veil, 0, 8, dt);
      return;
    }
    if (this.still || (!this.begun && want > CURTAIN_UP + 0.5)) {
      this.second = want;
    } else if (this.home < 0.5 && this.begun && this.second > CURTAIN_UP) {
      // Coming home from another page: the letters drop in again, the curtain stays up.
      this.second = want > CURTAIN_UP + 0.5 ? want : 1.4;
    } else if (this.second < CURTAIN_UP && want < CURTAIN_UP + 0.05) {
      this.second = Math.min(CURTAIN_UP, this.second + dt);
    } else {
      const gap = want - this.second;
      // Too far to run through: close the shutter, change the scene, open it again.
      if (Math.abs(gap) > 13) this.jumping = true;
      if (this.jumping) {
        this.veil = Math.min(1, this.veil + dt * 6);
        if (this.veil === 1) {
          this.second = want;
          this.jumping = false;
        }
      } else {
        this.veil = Math.max(0, this.veil - dt * 4);
        this.second += gap * (1 - Math.exp(-dt * 6.5));
      }
    }
    cue.now = this.second;
  }

  /** The free part of the page, eased whenever the layout changes. */
  private frameBox(dt: number, playing: boolean): Box {
    const { width, height } = this;
    let to: Box = { x: 0, y: 0, w: width, h: height };
    if (playing) {
      // Words come in on the left, or along the bottom of a tall picture.
      const t = this.second;
      const said = Math.max(...CAPTIONS.map((c) => during(t, c.from - 0.7, c.to + 0.7, 1.4)));
      if (width / height > 1.1)
        to = { x: said * width * 0.34, y: 0, w: width * (1 - said * 0.34), h: height };
      else to = { x: 0, y: 0, w: width, h: height * (1 - said * 0.3) };
      this.box = to;
      return to;
    }
    const slot = useStage.getState().slot;
    if (slot) {
      const r = slot.getBoundingClientRect();
      if (r.width > 1 && r.height > 1) to = { x: r.left, y: r.top, w: r.width, h: r.height };
    } else if (this.box) to = this.box;
    const from = this.box;
    if (!from || this.still) this.box = to;
    else
      this.box = {
        x: damp(from.x, to.x, 5, dt),
        y: damp(from.y, to.y, 5, dt),
        w: damp(from.w, to.w, 5, dt),
        h: damp(from.h, to.h, 5, dt),
      };
    return this.box!;
  }

  // ---------------------------------------------------------------- Drawing ---

  /** Puts everything in its place for this moment. */
  private pose(dt: number): Look {
    const page = useStage.getState();
    const playing = page.film !== null;
    const t = this.second;
    const clock = playing ? t : this.clock;
    const own = this.live.step(this.still ? 1 : dt);
    if (!page.table) own.sink = 1;
    const told = sceneAt(t);
    if (this.home > 0 && !playing && this.clock > CURTAIN_UP + 2)
      told.curtain = Math.max(told.curtain, 0.88);

    // The opening shows the visitor's own circle; the story brings its own six.
    const story = this.home * (playing ? 1 : smooth(ramp(t, 7, 8.3)));
    const scene: Scene = mixTable(mixMood(own, told, this.home), own, told, story);
    const act = story > 0.5 ? "story" : "live";
    if (page.act !== act) useStage.setState({ act });

    const box = this.frameBox(dt, playing);
    const { rig, width, height } = this;
    const narrow = box.w / box.h < 1.25;
    const letters = narrow ? 0.72 : 1;
    if (narrow && this.home > 0.5 && scene.shot.wide > 12) scene.shot.wide *= 0.76;
    rig.aim(scene.shot, box, width, height, this.sway);
    const eye = rig.camera.position;
    const az = (scene.shot.az * Math.PI) / 180;

    this.table.show(scene, clock, eye, az, playing || this.still ? null : this.sway);
    const down = -scene.sink * 6.5;
    this.table.root.position.y += down;
    this.drum.root.position.y = down;
    this.table.root.visible = this.drum.root.visible = scene.sink < 0.99;
    this.drum.set(scene.wind);
    this.works.use(scene.lift > 0.02, (works) => works.set(scene.turns, scene.wind));

    let lit = 0;
    let there = 0;
    for (const p of scene.seats.values()) {
      lit += p.lit * p.size;
      there += p.size;
    }
    const lamps = there ? lit / there : 0;
    // Lying open, the flats face the lamp square on and would burn out.
    const power = lerp(1, 0.78, scene.beam * (1 - scene.night)) * lerp(1, 0.5, scene.bloom);
    const room = lerp(0.62, 0.45, scene.bloom);
    this.scene.environmentIntensity = room;
    this.lights.set(scene.night, lamps, power, room);
    this.world.show(
      this.ring.turn,
      scene.span,
      scene.bloom,
      scene.shot.az,
      clock,
      scene.night,
      lamps,
      scene.shot.el < -45,
    );

    this.wordmark.use(
      scene.letters.some((up) => up < 0.99),
      ({ root, letters: six }) => {
        root.position.z = -4.5;
        root.scale.setScalar(letters);
        six.forEach((letter, i) => {
          const up = scene.letters[i]!;
          letter.root.visible = up < 0.99;
          letter.root.position.set(letter.x, 8.5 / letters + up * 13, 0);
          letter.root.rotation.z = Math.sin(clock * 0.9 + i * 1.3) * 0.022;
          letter.root.rotation.y = Math.sin(clock * 0.6 + i * 2.1) * 0.05;
        });
      },
    );

    this.dust.set(scene.dust, clock);
    this.beam.use(scene.beam > 0.001, (beam) => beam.set(scene.beam, clock));
    this.stars.use(scene.stars > 0.001, (stars) => stars.set(scene.stars, clock));
    this.rain.use(scene.rain > 0.001, (rain) => {
      // Over Samir, and nobody else.
      const { x, z } = onRing(seatAngle(SAMIR, STORY.length), 2.85);
      rain.root.position.set(x, 0, z);
      rain.set(scene.rain, clock);
    });
    this.hand.use(scene.hand > 0.005 || (scene.cut > 0 && scene.cut < 2), (hand) =>
      this.pullStrings(hand, scene),
    );
    const pot = scene.pot;
    this.confetti.use(scene.confetti >= 0 && scene.confetti < 10, (confetti) => {
      const { x, z } = onRing(pot.angle, pot.r);
      confetti.root.position.set(x, 1.1, z);
      confetti.set(scene.confetti);
    });
    this.lock.use(scene.lock > 0.01, (lock) => {
      lock.root.position.set(-2.75, lerp(6, 0.02, overshoot(scene.lock)), 2.95);
      lock.root.rotation.y = 0.12;
      lock.set(scene.locked);
    });
    this.stool.use(scene.stool > 0.01, ({ root }) => {
      root.position.z = 2.85;
      root.rotation.y = Math.PI;
      root.scale.setScalar(Math.max(0.001, overshoot(scene.stool) * 1.15));
    });
    this.curtain.use(scene.curtain < 0.995, (curtain) => {
      const bottom = playing ? height : Math.min(height, box.y + box.h + 6);
      const { w, h } = rig.veil(curtain.root, 5, width, height, bottom);
      curtain.set(scene.curtain, clock, w * 1.02, h);
    });

    const { live, plates } = this;
    const own6 = act === "story";
    plates.place(
      rig.camera,
      width,
      height,
      az,
      scene.lift + down,
      own6 ? STORY : live.order,
      this.table.actors,
      scene.seats,
      own6 ? (pot.r > 0.5 ? this.nearest(pot.angle) : -1) : live.current,
      playing || scene.sink > 0.5 ? 0 : clamp(scene.names),
    );

    const start = playing ? 1 - smooth(ramp(t, 0, 0.7)) : 0;
    return {
      focus: rig.reach,
      blur: scene.shot.blur * this.home,
      shut: Math.max(scene.shut, this.veil, start),
      vignette: 0.34 * this.home,
      seed: (Math.round(clock * 60) % 97) + 1,
    };
  }

  draw(dt = 0) {
    const look = this.pose(dt);
    const { shadowMap } = this.renderer;
    shadowMap.autoUpdate = useStage.getState().film !== null || this.still || this.manual;
    shadowMap.needsUpdate = this.frames % 2 === 0;
    this.lens.render(this.scene, this.rig.camera, look);
    this.frames++;
  }

  private nearest(angle: number) {
    const seat = Math.round((angle * 6) / (Math.PI * 2) + 0.5);
    return ((seat % 6) + 6) % 6;
  }

  private pullStrings(hand: ReturnType<typeof buildMarionette>, scene: Scene) {
    const { a, b } = this;
    hand.bar.position.set(scene.handX, lerp(20, 6.1, scene.hand), 0);
    hand.bar.rotation.set(scene.handTilt, 0, scene.handRoll);
    hand.bar.updateMatrixWorld(true);
    const tied = smooth(ramp(scene.hand, 0.55, 0.97));
    hand.ties.forEach((tie, i) => {
      const from = a.copy(tie).applyMatrix4(hand.bar.matrixWorld);
      const pot = i === hand.ties.length - 1;
      if (pot) b.set(0, scene.pot.y + 1.25, 0);
      else {
        // Tied to the top of the head, wherever the doll leans.
        const actor = this.table.actors.get(i);
        if (!actor || !scene.seats.has(i)) return;
        actor.root.updateWorldMatrix(true, false);
        b.set(0, actor.height * 0.97, 0).applyMatrix4(actor.root.matrixWorld);
      }
      if (tied < 1 && scene.cut < 0) b.y = lerp(from.y - 2.6, b.y, tied);
      hand.string(i, from, b, clamp((scene.cut - i * 0.03) / 0.95));
    });
  }

  /** A tap on a doll makes it wobble. */
  private poke(e: PointerEvent) {
    const on = e.target as Element | null;
    if (
      this.still ||
      useStage.getState().film ||
      on?.closest("a,button,input,select,textarea,label,.panel,[role=dialog]")
    )
      return;
    let best = 0.0;
    let hit = -1;
    for (const [key, actor] of this.table.actors) {
      if (!actor.root.visible) continue;
      this.a.copy(actor.root.position);
      this.a.y += this.table.root.position.y + actor.height * 0.5;
      const near = this.a.distanceTo(this.rig.camera.position);
      this.a.project(this.rig.camera);
      const x = (this.a.x * 0.5 + 0.5) * this.width - e.clientX;
      const y = (-this.a.y * 0.5 + 0.5) * this.height - e.clientY;
      const unit = this.height / (2 * Math.tan((this.rig.camera.fov * Math.PI) / 360) * near);
      const close = 1 - Math.hypot(x / (0.75 * unit), y / (1.5 * unit));
      if (close > best) {
        best = close;
        hit = key;
      }
    }
    if (hit < 0) return;
    this.table.poke(hit, this.clock);
    this.restless = 2;
  }

  // --------------------------------------------------------------- Main loop ---

  tick(delta: number) {
    if (this.manual) return;
    const dt = Math.min(delta, 0.05);
    if (this.still) {
      this.step(dt);
      const slot = useStage.getState().slot?.getBoundingClientRect();
      const now = [cue.story, useStage.getState().tone, slot?.left, slot?.top, slot?.width].join();
      const table = JSON.stringify(useStage.getState().table);
      if (now + table === this.drawn) return;
      this.drawn = now + table;
      this.draw(dt);
      return;
    }
    // Working pages: once everything has settled, half the frames are plenty.
    const busy =
      this.home > 0.01 ||
      this.restless > 0 ||
      Math.abs(this.ring.turn - Math.round(this.ring.turn)) > 0.002;
    this.skipped += dt;
    if (!busy && this.frames % 2 === 1) {
      this.frames++;
      return;
    }
    const passed = Math.min(this.skipped, 0.06);
    this.skipped = 0;
    this.step(passed);
    if (cue.hidden && useStage.getState().film === null) return;
    this.draw(passed);
    if (busy && delta < 0.2) this.keepPace(delta);
  }

  /** Slow machines get fewer pixels before they get fewer frames. */
  private keepPace(delta: number) {
    if (this.lens.finish === "film" || !this.stocked) return;
    const late = this.lens.finish === "lens" ? 0.021 : 0.026;
    this.slow = delta > late ? this.slow + 1 : Math.max(0, this.slow - 0.6);
    if (this.slow < 36) return;
    this.slow = 0;
    const least = this.ratioFor(0.85e6, 0.75);
    if (this.lens.finish === "lens" && this.ratio <= 0.86) {
      this.stocked = false;
      void this.dropLens();
      return;
    }
    if (this.ratio <= least) return;
    this.ratio = Math.max(least, this.ratio * 0.86);
    this.applyRatio();
  }

  /** Draws straight to the screen from now on. That takes other shaders, so those come first. */
  private async dropLens() {
    const plain = new Lens(this.renderer, "plain");
    await plain.prepare(this.scene, this.rig.camera);
    this.lens.dispose();
    this.lens = plain;
    this.ratio = this.ratioFor(1.5e6, 1);
    this.applyRatio();
    this.stocked = true;
  }

  /** One exact frame, for a render. */
  async seek(t: number) {
    this.manual = true;
    film.at(clamp(t, 0, RUNTIME));
    this.step(0);
    this.draw(0);
    await new Promise<void>((done) => requestAnimationFrame(() => done()));
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.off.forEach((stop) => stop());
    this.table.dispose();
    this.world.dispose();
    this.lights.dispose();
    this.environment.dispose();
    this.lens.dispose();
    this.renderer.dispose();
  }
}

/** Builds the stage, shows its first frame, then keeps it going until it is disposed. */
export async function openStage(canvas: HTMLCanvasElement, labels: HTMLElement, hooks: Hooks) {
  const params = new URLSearchParams(window.location.search);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    stencil: false,
    powerPreference: "high-performance",
  });
  // Asking for the build log makes the page wait for every single shader.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  renderer.toneMapping = THREE.NeutralToneMapping;
  // Nearest first, so what stands in front spares the card what lies behind it.
  renderer.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z || a.id - b.id);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const finish = pickFinish(renderer, params);
  if (finish === "film") setFinish({ paint: 2, turning: 1.5 });
  else if (finish === "plain") {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    setFinish({ paint: touch ? 0.5 : 1, turning: 0.55, coat: false });
    lightPlainly();
  }
  canvas.addEventListener("webglcontextlost", hooks.onLost);
  await pause();

  const parts = await buildParts(renderer, finish);
  const stage = new Stage(canvas, labels, renderer, finish, parts);
  await stage.open();
  const timer = new THREE.Timer();
  timer.connect(document);
  renderer.setAnimationLoop(() => {
    timer.update();
    stage.tick(timer.getDelta());
  });
  hooks.onReady();
  const stocked = stage.stock();
  if (params.has("film")) {
    window.__ROTERA_FILM__ = {
      duration: RUNTIME,
      seek: async (t) => {
        await stocked;
        await stage.seek(t);
      },
    };
  }
  return {
    dispose() {
      canvas.removeEventListener("webglcontextlost", hooks.onLost);
      delete window.__ROTERA_FILM__;
      timer.dispose();
      stage.dispose();
    },
  };
}
