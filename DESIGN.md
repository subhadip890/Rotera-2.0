# Rotera design: the music box

Rotera is a savings circle (chit fund, susu, tanda, ajo, stokvel) enforced by a Stellar contract. The site shows it as a wind-up music box. Turned-wood lacquer dolls sit round a painted table, a clay pot travels from seat to seat, and an oil lamp burns in front of everyone who has paid.

The table never moves. The world turns round it: six painted sets stand in a ring, rise behind the table like a pop-up book as they come round, and fold flat again as they leave. Seen from above, all six lie open as one flower.

The look is painted toy theatre: hand-turned dolls, painted clay, block-printed borders, sign-painter lettering. Colour is flat, saturated and owns whole screens. It is not cream paper, not glass, not neon on black.

## The metaphor is the mechanism

| Contract               | On stage                                                      |
| ---------------------- | ------------------------------------------------------------- |
| Member / seat          | A doll. 3 to 12 of them, evenly spaced                        |
| Contribution paid      | Its oil lamp is lit; status colour leaf                       |
| Not paid yet           | Lamp unlit; neutral                                           |
| Late / missed          | Lamp smoking and unlit, doll leans; status colour vermilion   |
| Current recipient      | The pot stands in front of that doll                          |
| Cycle closes           | The table turns one notch and carries the pot on              |
| Filling, nobody's turn | The pot rests in the middle                                   |
| The contract itself    | The clockwork under the table, with its ID on the brass plate |

Nothing on screen may contradict live contract state. The story uses an example circle, the Sunday Six, and says so.

## One stage behind every page

`StageCanvas` is mounted once at the root and never leaves. Going to another page turns the ring to that page's set.

| Page                       | Set (`data-tone`)        | Signboard   |
| -------------------------- | ------------------------ | ----------- |
| Home                       | All six, one per chapter | Per chapter |
| `/circle`, 404             | `peacock`                | indigo      |
| `/create`                  | `marigold`               | indigo      |
| `/join`, `/join/$circleId` | `rani`                   | peacock     |
| `/history`                 | `indigo`                 | marigold    |
| Error pages                | `indigo`                 | vermilion   |

How a page talks to the stage (`src/components/stage/store.ts`):

- `useSet(tone)` turns the ring to a set.
- `useTable(table, slotRef)` puts that table on the stage, inside the box the ref points to. The box is the free part of the window: it must not scroll, because the canvas draws one frame behind the page.
- No table on the page: the table sinks and the floor shows its rosette.
- `cue.hidden` is true while a sheet of the page covers the whole stage. Nothing is drawn then.

Nothing on an inner page lies straight on the set. The title hangs on a signboard, everything else is on a panel. On a phone the table keeps the top of the window and one solid sheet slides over it.

### Turning the page

Going to another page turns the ring one notch. The old panels leave with the old set and the new ones come in with the new, on the same side. This is a view transition with a direction: `src/components/world/turn.ts` works the direction out and "Between pages" in `scene.css` draws it. Browsers without it, and people who asked for less motion, get a plain page change.

`turn.ts` repeats which set each route uses, because it has to know before the new page is there. Give a route another `tone` and you change it in both places.

## The story, second by second

Home and the film are the same 84 seconds. `src/components/stage/beats.ts` holds the clock, and `engine/score.ts` works the whole picture out from the second alone: the same second always gives the same frame, forwards, backwards or out of order.

| Seconds  | Chapter                                       | Set       |
| -------- | --------------------------------------------- | --------- |
| 0 to 8   | Curtain, wordmark, the visitor's own table    | peacock   |
| 8 to 18  | Somebody always holds the strings             | rani      |
| 18 to 30 | Agree once: the table lifts off its clockwork | marigold  |
| 30 to 41 | Pay your share, ending inside the pot         | vermilion |
| 41 to 51 | Take your turn                                | leaf      |
| 51 to 64 | Samir is late                                 | indigo    |
| 64 to 74 | Six weeks, six pots: the flower from above    | all six   |
| 74 to 84 | Pull up a seat                                | peacock   |

On the page, scroll moves the clock. The curtain goes up by itself, so scroll starts at second 6. In the film the clock runs, with captions and a music-box score (`music.ts`, synthesised, no audio files).

## Making a video

Open `/?film&finish=film` at the size you want, for example 1920x1080 or 1080x1920. The page waits on second 0 with its controls hidden and gives scripts one handle:

```js
await window.__ROTERA_FILM__.seek(12.5); // draws exactly that second, captions included
window.__ROTERA_FILM__.duration; // 84
```

Seek, take a screenshot, move on by 1/30 or 1/60 of a second. Slow machines make the render slower, never worse. `renderMusic()` in `music.ts` returns the score as an `AudioBuffer`.

- Everything in the film is measured in the window, so the same frame comes out the same at every size. For 4K, keep a window of 1920x1080 and render at a device scale of 2.
- A window wider than 11:10 has the words on the left. A narrower one has them along the bottom.
- Add nothing to the film that runs on its own clock, such as a CSS animation. It would be on another frame in every render.

## Levels of finish

| `?finish=` | Who gets it                                          | What it adds                                                                                                           |
| ---------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `plain`    | Integrated and unknown graphics chips, touch screens | Straight to the screen, one coat of lacquer, soft light worked out per corner instead of per pixel (`engine/plain.ts`) |
| `lens`     | Dedicated cards, Apple silicon                       | Depth of field, bloom, vignette, grain, second coat                                                                    |
| `film`     | Renders                                              | The same lens at full sampling and 4K paint                                                                            |

The level is picked from the graphics card. `plain` starts with at most 1.5 million pixels, `lens` with 4.2 million. A slow machine then loses pixels before it loses frames. Text is always ordinary page text, so it stays sharp.

### Opening quickly

The stage opens as soon as it has what the first picture shows. The rest of the ring, the props and the cast are built one piece at a time while the browser is idle, in the order the story asks for them (`stock()` in `engine/stage.ts`).

- A new prop goes in as a `Prop` (`engine/prop.ts`) and gets a place in that list. Without it the prop is built in the middle of its scene, and that frame is late.
- Keep the number of different materials low: share one, or change it with a uniform. Every new kind of material costs a shader.
- Never write `const { X } = THREE`. It puts the whole library in the download.

No WebGL, or a lost context: `<html data-stage="off">`, and everything with the class `painted` takes over. Every page must work in that state.

## Colour

| Token       | Hex     | Job                                                    |
| ----------- | ------- | ------------------------------------------------------ |
| `kajal`     | #1C1226 | Lamp black: text, outlines, header, dark controls      |
| `whitewash` | #FFFEFB | Panels where people read and work                      |
| `peacock`   | #0B5A63 | Set and board                                          |
| `marigold`  | #F9AE1F | The pot, the main action, set and board                |
| `rani`      | #C2185B | Set and board                                          |
| `indigo`    | #25246E | Set and board                                          |
| `leaf`      | #1C7440 | Paid; set and board                                    |
| `vermilion` | #BC2F12 | Late, debt, errors. The set is a shade deeper, #B8330F |
| `clay`      | #D9592B | Pot body, terracotta. Artwork only, never text         |
| `sky`       | #BFE3E0 | Soft tint on whitewash                                 |

`data-tone` defines `--ground`, `--ground-deep`, `--on-ground` and `--on-ground-soft`. Text on a ground always uses `text-on-ground` or `text-on-ground-soft`, never a grey. `src/components/stage/tones.ts` repeats the wall and floor colours for the 3D sets: change both together.

Status is never colour alone: always pair it with a word or an icon.

## Type

- **Shrikhand** (`font-display`): wordmark, page titles, chapter titles. One weight, already italic: never set it bold or italic. Sentence case. Not below 1.5rem.
- **Anek Latin** variable (`font-sans`): everything else. Subheads 650 to 750. Use `.num` for amounts, addresses and countdowns (tabular figures).
- No eyebrow or kicker labels above headings. No uppercase tracked labels. No 01/02/03 unless the order carries meaning.

## Components

- `.btn` with `.btn-pot` (main action, one per view), `.btn-kajal`, `.btn-line`, `.btn-danger`; `.btn-sm` for compact.
- `.panel`: whitewash, 2px kajal outline, 20px radius. Never nest a panel in a panel; divide with `.rule`.
- `.input`: form fields. `.tag` with `.tag-paid`, `.tag-wait`, `.tag-late`, `.tag-turn`. `.link`: inline links.
- `Board` (`src/components/story/Board.tsx`): the painted signboard on two ropes. Titles and chapters only.
- `.plaque`: the small dark label under the table. One short line.
- The feedback button floats in the lower right corner, or the left when the words are on the right. On home it is there at the opening and in the finale, never over the story.
- `PageScene` (`src/components/world/PageScene.tsx`): set, signboard, table side and footer border for every inner page.
- `Roundtable`: the live table. Same props everywhere.
- `--gutter`: the shared left and right edge of header, boards, sheets and footer.

## Motion

- One idea: things turn. Seat changes, lamps and coins are the only things that move on work screens.
- Home is scroll-driven. Native scroll, never hijacked. The picture trails scroll a little; the plaque reads the second on screen (`cue.now`), not the one scrolled to.
- Camera moves are rows of numbers in `engine/score.ts`. The subject is fitted to the free box of the page, so a new shot works at any window shape.
- `prefers-reduced-motion`: one still picture per chapter, no scrubbing, every word still readable.
- Page elements animate transform and opacity only. Controls answer within 150 to 200ms.

## Floor

WCAG AA contrast, visible focus, 44px touch targets, no horizontal page scroll at 360px, content readable before JavaScript and without WebGL.
