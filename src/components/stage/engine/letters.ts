import * as THREE from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import { C, INK } from "@/components/world/dolls/brush";
import { grow, joined, lacquered, tinted } from "./flats";

/** Shrikhand outlines (SIL Open Font License), 1000 units to the em, y up. */
const GLYPHS: { x: number; box: [number, number, number, number]; d: string }[] = [
  {
    x: 0,
    box: [-25, -9, 770, 666],
    d: "M764 463Q748 405 704 373Q660 340 593 332Q641 328 665 304Q689 280 689 241Q689 226 684 204L673 155Q671 145 671 141Q671 128 677 122Q683 115 694 115Q715 115 725 109Q734 103 731 87Q727 64 707 42Q687 20 651 6Q614 -9 562 -9Q496 -9 457 21Q418 50 418 105Q418 126 424 150L440 214Q444 227 444 241Q444 264 429 274Q413 284 379 284L341 284L295 118Q293 112 293 103Q293 89 300 79Q307 69 319 58Q328 51 333 45Q338 38 338 31Q338 14 322 7Q306 0 275 0L24 0Q-2 0 -15 10Q-28 19 -24 36Q-22 45 -17 51Q-11 56 0 63Q17 73 27 84Q37 95 43 118L165 549Q169 562 169 574Q169 585 166 593Q162 600 156 610Q147 623 147 631Q147 634 149 642Q153 655 167 661Q180 666 208 666L543 666Q612 666 664 645Q715 624 743 588Q770 551 770 505Q770 484 764 463M508 473Q513 496 513 508Q513 561 455 561L413 561L369 384L411 384Q450 384 473 403Q495 422 508 473",
  },
  {
    x: 759,
    box: [10, -9, 652, 529],
    d: "M387 529Q523 529 588 474Q652 419 652 330Q652 300 644 263Q625 181 573 120Q521 58 446 25Q370 -9 282 -9Q143 -9 77 47Q10 102 10 194Q10 225 18 263Q37 341 91 402Q144 462 222 496Q299 529 387 529M384 440Q363 440 340 403Q316 365 284 261Q252 157 252 115Q252 93 259 86Q266 78 278 78Q299 76 322 114Q344 152 378 262Q409 359 409 403Q409 424 403 432Q396 440 384 440",
  },
  {
    x: 1415,
    box: [23, -9, 487, 638],
    d: "M447 516Q466 516 477 508Q487 500 487 486Q487 482 485 472Q472 428 425 428L367 428L292 181Q287 166 287 150Q287 132 297 125Q307 118 325 118Q341 118 365 122Q377 125 386 125Q393 125 397 121Q400 116 400 109Q401 89 371 61Q340 32 288 12Q236 -9 173 -9Q105 -9 64 22Q23 53 23 107Q23 132 31 155L95 353Q100 370 100 380Q100 400 91 414Q81 428 64 443Q49 457 43 467Q37 476 40 489Q44 502 57 509Q70 516 98 516L154 516L217 579Q250 612 278 625Q305 638 349 638Q412 638 412 590Q412 575 408 562L394 516L447 516",
  },
  {
    x: 1845,
    box: [16, -3, 580, 534],
    d: "M339 534Q466 534 523 494Q580 453 580 390Q580 371 576 355Q561 289 493 261Q424 232 331 232Q284 232 243 238Q242 186 271 165Q300 144 352 144Q376 144 398 150Q420 155 454 166Q482 176 492 176Q503 176 503 163Q504 128 477 90Q450 51 397 24Q344 -3 269 -3Q158 -3 87 53Q16 109 16 216Q16 246 24 286Q49 409 134 472Q218 534 339 534M250 298Q254 297 261 297Q303 297 325 336Q347 375 346 423Q345 451 330 451Q319 451 304 434Q289 416 275 381Q260 346 250 298",
  },
  {
    x: 2405,
    box: [-41, 0, 614, 529],
    d: "M491 529Q547 529 581 495Q614 461 614 411Q614 392 610 376Q600 335 572 313Q544 291 505 291Q467 291 448 309Q428 327 413 357Q405 374 398 382Q391 390 382 390Q372 390 365 382Q357 374 351 354L274 104Q272 99 272 89Q272 76 280 68Q287 59 300 51Q312 43 316 38Q320 33 319 25Q317 12 305 6Q292 0 262 0L6 0Q-20 0 -32 9Q-43 17 -40 31Q-36 43 -19 52Q-4 60 6 71Q16 82 23 106L112 395Q114 400 114 409Q114 420 110 426Q105 432 95 441Q85 449 81 455Q77 461 80 471Q86 494 143 511Q200 529 262 529Q303 529 330 510Q357 492 365 458Q413 529 491 529",
  },
  {
    x: 2964,
    box: [-3, -3, 613, 529],
    d: "M357 529Q472 529 541 487Q610 444 610 357Q610 324 598 282L557 144Q556 140 556 134Q556 118 569 118Q581 118 590 129Q598 139 601 139Q606 139 610 132Q613 125 613 116Q614 89 593 61Q571 33 535 15Q499 -3 456 -3Q404 -3 367 16Q330 35 316 72Q286 36 245 17Q204 -3 157 -3Q104 -3 68 18Q32 38 15 71Q-3 103 -3 139Q-3 155 0 170Q16 239 70 274Q123 309 197 309Q280 309 360 283L385 349Q398 391 398 414Q397 438 382 450Q367 462 336 462Q342 446 342 429Q342 392 314 365Q286 338 234 338Q185 338 158 360Q130 381 130 413Q130 463 186 496Q242 529 357 529M301 226Q273 226 256 205Q238 183 238 158Q238 142 246 132Q253 122 267 122Q280 122 296 133Q311 143 318 164L339 223Q322 226 301 226",
  },
];

/** World units to one em. */
const EM = 3.36;
const THICK = 0.42;
/** String between the hook and the top of the tallest letter, long enough to leave the frame. */
const DROP = 3.4;
const TALL = 0.666;

const shapesOf = (d: string) =>
  new SVGLoader()
    .parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`)
    .paths.flatMap((p) => p.toShapes());

/** Points along a path, without the doubled ones where two curves join. */
const outline = (path: THREE.Path, steps: number) =>
  path
    .getPoints(steps)
    .filter((q, i, all) => q.distanceTo(all[(i + 1) % all.length]!) > (steps > 9 ? 0.5 : 2.5));

/** The highest wood at a given x, so the string meets the letter and not the air. */
function topAt(shapes: THREE.Shape[], x: number) {
  let top = -Infinity;
  for (const shape of shapes) {
    const p = shape.getPoints(8);
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length]!;
      if (a.x === b.x || (a.x - x) * (b.x - x) > 0) return;
      top = Math.max(top, a.y + ((x - a.x) / (b.x - a.x)) * (b.y - a.y));
    });
  }
  return top;
}

/**
 * A dark board behind the letter, a little wider all round. It is cut flat and not swollen out
 * of the letter, because a swollen contour turns inside out in counters as narrow as these.
 */
function backing(shapes: THREE.Shape[], wide: number, deep: number) {
  const wider = shapes.map((shape) => {
    const board = new THREE.Shape(grow(outline(shape, 9), wide));
    board.holes.push(...shape.holes.map((h) => new THREE.Path(grow(outline(h, 9), wide, -1))));
    return board;
  });
  return new THREE.ExtrudeGeometry(wider, { depth: deep, bevelEnabled: false });
}

/**
 * "Rotera" sawn out of thick board. The word is centred on the root, with every hook on
 * y = 0; each letter hangs below its own hook and can swing round it.
 */
export function buildWordmark(): {
  root: THREE.Group;
  letters: { root: THREE.Group; x: number; width: number }[];
  width: number;
  height: number;
} {
  const root = new THREE.Group();
  const k = EM / 1000;
  const first = GLYPHS[0]!;
  const last = GLYPHS[GLYPHS.length - 1]!;
  const from = first.x + first.box[0];
  const to = last.x + last.box[2];
  const middle = (from + to) / 2;
  const wood = lacquered();
  // Heavy, so the word still reads in front of a busy set.
  const ink = new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide });

  const letters = GLYPHS.map(({ x, box, d }) => {
    const group = new THREE.Group();
    const centre = (box[0] + box[2]) / 2;
    const shapes = shapesOf(d);
    const bevel = 26;
    const sawn = new THREE.ExtrudeGeometry(shapes, {
      depth: THICK / k - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: 16,
      bevelOffset: -8,
      bevelSegments: 2,
      curveSegments: 7,
    });
    const hang = (y: number) => (y / 1000 - TALL) * EM - DROP;
    sawn.translate(-centre, 0, -THICK / k / 2 + bevel);
    sawn.scale(k, k, k);
    sawn.translate(0, hang(0), 0);
    // Faces are gold and sawn edges red, told apart by where the wood looks.
    const parts = [tinted(sawn, (nz) => (nz > 0.5 ? "#ffcb38" : "#cf3a12"))];

    // A painted line inside the edge, the way a sign painter finishes a letter.
    const style = SVGLoader.getStrokeStyle(11, INK, "round", "round");
    for (const shape of shapes) {
      const edges = [shape, ...shape.holes].map((path) => outline(path, 12));
      edges.forEach((edge, i) => {
        // Where the wood is too narrow the inner line would cross itself, so it breaks off there.
        const inner = grow(edge, i ? 40 : -40).map((q) =>
          edges.every((other, j) => {
            const clear = i && !j ? 72 : 37;
            return other.every((e) => e.distanceToSquared(q) > clear * clear);
          })
            ? q
            : null,
        );
        const gap = inner.indexOf(null);
        const runs: THREE.Vector2[][] = [[]];
        for (let n = 0; n <= inner.length; n++) {
          const q = inner[(gap + 1 + n) % inner.length];
          if (q && !(gap >= 0 && n === inner.length)) runs[runs.length - 1]!.push(q);
          else runs.push([]);
        }
        for (const run of runs) {
          if (run.length < 4 || new THREE.Path(run).getLength() < 60) continue;
          const trim = SVGLoader.pointsToStroke(run, style, 3, 0.001);
          trim
            .translate(-centre, 0, 0)
            .scale(k, k, 1)
            .translate(0, hang(0), THICK / 2 + 0.004);
          parts.push(tinted(trim, C.rani));
        }
      });
    }

    for (const s of [-1, 1]) {
      const px = centre + s * (box[2] - box[0]) * 0.27;
      const y = hang(topAt(shapes, px));
      const at = (px - centre) * k;
      const path = new THREE.LineCurve3(
        new THREE.Vector3(at * 0.28, 0, 0),
        new THREE.Vector3(at, y + 0.1, 0),
      );
      parts.push(tinted(new THREE.TubeGeometry(path, 1, 0.02, 7), () => "#ffe9c4"));
      parts.push(
        tinted(
          new THREE.TorusGeometry(0.075, 0.026, 8, 20).translate(at, y + 0.07, 0),
          () => "#e0a02c",
        ),
      );
    }
    parts.push(
      tinted(new THREE.TorusGeometry(0.085, 0.03, 8, 20).translate(0, 0.03, 0), () => "#e0a02c"),
    );
    // One string on from the hook, for tall windows that see that high.
    const on = new THREE.LineCurve3(new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0, 26, 0));
    parts.push(tinted(new THREE.TubeGeometry(on, 1, 0.02, 7), () => "#ffe9c4"));

    const mesh = new THREE.Mesh(joined(parts), wood);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const dark = backing(shapes, 0.07 / k, 0.3 / k)
      .translate(-centre, 0, 0)
      .scale(k, k, k)
      .translate(0, hang(0), -THICK / 2 - 0.03);
    mesh.add(new THREE.Mesh(dark, ink));
    group.add(mesh);

    group.position.x = (x + centre - middle) * k;
    root.add(group);
    return { root: group, x: group.position.x, width: (box[2] - box[0]) * k };
  });
  return { root, letters, width: (to - from) * k, height: DROP + (TALL + 0.009) * EM };
}
