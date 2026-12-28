import { useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import type { Seat } from "@/components/roundtable/Roundtable";
import { BEATS, type BeatId } from "@/components/stage/beats";
import { useSet, useTable } from "@/components/stage/store";
import { describeTable } from "@/components/world/describe";
import { DollSvg } from "@/components/world/dolls/DollSvg";
import { TableSvg } from "@/components/world/TableSvg";
import { Actions } from "./Actions";
import { Board } from "./Board";
import { BOARDS, tableAt } from "./chapters";
import { useClock, usePainted, useSwing } from "./clock";
import { PlayFilm } from "./PlayFilm";
import {
  Bunting,
  Cloud,
  Garland,
  Hills,
  Houses,
  Leaves,
  Moon,
  Palm,
  Stars,
  Strings,
  Sun,
} from "./Scenery";
import { StorySign } from "./StorySign";
import { Wallets } from "./Wallets";

type Props = {
  /** The visitor's own circle, or the illustrative one. Shown in the opening. */
  seats: Seat[];
  currentSeat: number;
  showLabels: boolean;
  caption: string;
};

const LAST = BEATS.length - 1;
const FINALE = BEATS[LAST]!;

/** One stretch of the story: its painted set, and the board that hangs in front of it. */
function Beat({
  id,
  scenery,
  children,
}: {
  id: BeatId;
  /** Left out once the real set stands there. */
  scenery: ReactNode;
  children: ReactNode;
}) {
  const i = BEATS.findIndex((beat) => beat.id === id);
  const { name, tone, from, to } = BEATS[i]!;
  const before = BEATS[i - 1]!;
  return (
    <section
      id={id}
      data-from={from}
      data-tone={tone}
      aria-labelledby={`${id}-title`}
      className="beat"
      style={
        { "--long": to - from, "--before": before.to - before.from, "--i": i } as CSSProperties
      }
    >
      {scenery && (
        <div aria-hidden className="beat-scene painted">
          {scenery}
        </div>
      )}
      <div className="beat-hold">
        <Board tone={BOARDS[id]} className="beat-board">
          <h2 id={`${id}-title`} className="board-title">
            {name}
          </h2>
          {children}
        </Board>
      </div>
    </section>
  );
}

export function Story({ seats, currentSeat, showLabels, caption }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const painted = usePainted();
  const { beat, second, covered } = useClock(root, painted);
  const live = useMemo(
    () => ({ seats, currentSeat, showLabels }),
    [seats, currentSeat, showLabels],
  );
  const table = beat === 0 ? live : tableAt(second);
  useSet("peacock");
  useTable(live, slot);
  useSwing(root);

  return (
    <div
      ref={root}
      className="story"
      data-part={beat === 0 ? "opening" : beat === LAST ? "close" : "beat"}
      data-covered={covered || undefined}
    >
      <div className="story-rail">
        <div className="story-pin">
          <div
            ref={slot}
            role="img"
            aria-label={describeTable(table.seats, table.currentSeat)}
            className="story-slot"
          >
            {painted && beat < LAST && <TableSvg {...table} className="painted" />}
          </div>
          <StorySign />
          <nav aria-label="Story chapters" className="story-nav">
            <ol>
              {BEATS.map(({ id, name }, i) => (
                <li key={id}>
                  <a href={`#${id}`} aria-current={i === beat ? "step" : undefined}>
                    <span className="story-nav-name">{name}</span>
                    <span className="story-nav-dot" />
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      </div>

      <section id="opening" data-tone="peacock" aria-labelledby="opening-title" className="opening">
        {painted && (
          <div aria-hidden className="opening-scene painted">
            <Sun a="#0e6a74" b="#0a4f58" c="#d11f66" petals={24} className="opening-sun" />
            <Hills back="#084951" front="var(--ground-deep)" className="far -bottom-8 h-[42%]" />
            <Cloud fill="#3f9096" className="far left-[4%] top-[52%] w-[13%] max-lg:hidden" />
            <Cloud fill="#3f9096" className="far right-[5%] top-[50%] w-[11%] max-lg:hidden" />
            <p className="wordmark">Rotera</p>
            <Leaves
              dark="#23894d"
              light="#6fbf5a"
              berry="#dd3b16"
              className="near -left-6 -top-3 w-[clamp(7rem,19vw,17rem)]"
            />
            <Leaves
              dark="#23894d"
              light="#6fbf5a"
              berry="#f9ae1f"
              className="near -right-6 -top-3 w-[clamp(6rem,16vw,15rem)] -scale-x-100"
            />
          </div>
        )}
        <div aria-hidden className="curtain">
          <div className="curtain-half" />
          <div className="curtain-half" />
        </div>
        <div data-tone="kajal" className="apron">
          <div aria-hidden className="apron-lights" />
          <p className="apron-plate plaque num">{caption}</p>
          <div className="apron-words">
            <h1 id="opening-title" className="apron-title">
              Everybody pays in. One person takes the pot home.
            </h1>
            <div>
              <p className="text-on-ground-soft lg:text-lg">
                You may call it a chit fund, susu, tanda, ajo or stokvel. Rotera keeps track of
                who's next, who has paid and who is late.
              </p>
              <Actions className="mt-4 lg:mt-5" />
              <div className="mt-1.5 lg:mt-2">
                <PlayFilm />
              </div>
            </div>
          </div>
        </div>
      </section>

      <Beat
        id="strings"
        scenery={
          painted && (
            <>
              <Sun a="#d62a6c" b="#a8124d" c="#0f7480" petals={28} className="scene-sun" />
              <Hills back="#a8124d" front="var(--ground-deep)" className="far -bottom-8 h-[30%]" />
              <Garland className="top-2" />
              <Strings className="mid scene-strings" />
            </>
          )
        }
      >
        <p>
          In most savings circles one organizer holds the money, keeps the list and chases whoever
          is late. The whole circle hangs on that one person.
        </p>
      </Beat>

      <Beat
        id="how-it-works"
        scenery={
          painted && (
            <>
              <Sun a="#ffc85a" b="#e8930a" c="#dd3b16" className="scene-sun" />
              <Hills back="#f09a12" front="#e08708" className="far -bottom-8 h-[34%]" />
              <Bunting colors={["#d11f66", "#fffefb", "#0f7480", "#dd3b16"]} className="top-3" />
              <Palm leaf="#23894d" className="near -bottom-24 -right-10 h-[66%] max-lg:hidden" />
            </>
          )
        }
      >
        <p>
          Six people. 200 XLM a week. One order everyone can see. These are the Sunday Six, an
          example circle we made up to show you how it goes.
        </p>
        <p>
          The order is fixed the moment the circle goes live. The organizer can't move themselves
          up.
        </p>
      </Beat>

      <Beat
        id="pay-your-share"
        scenery={
          painted && (
            <>
              <Sun a="#c83f18" b="#9b2a0a" c="#f9ae1f" petals={28} className="scene-sun" />
              <Houses className="far -bottom-8 max-lg:h-40" />
              <Garland className="top-2" />
            </>
          )
        }
      >
        <p>One tap each week, before the cutoff. When your share is in, your lamp is lit.</p>
        <p>
          Six shares make a pot of 1,200 XLM. Everyone can see who has paid and who hasn't, so
          nobody has to chase anyone in a group chat.
        </p>
      </Beat>

      <Beat
        id="take-your-turn"
        scenery={
          painted && (
            <>
              <Sun a="#2a8a4f" b="#145f32" c="#ffc531" petals={18} className="scene-sun" />
              <Hills back="#15632f" front="#0f4d26" className="far -bottom-8 h-[34%]" />
              <Palm leaf="#6fbf5a" className="near -bottom-24 -right-12 h-[74%]" />
              <Palm leaf="#9ccb45" className="mid -bottom-14 left-[36%] h-[42%] max-lg:hidden" />
              <Leaves
                dark="#0f5a2c"
                light="#4fae5b"
                berry="#d11f66"
                className="near -left-6 -top-3 w-[clamp(7rem,17vw,16rem)]"
              />
            </>
          )
        }
      >
        <p>
          When the week closes, the whole pot goes to whoever's seat is up. This week that is Priya.
          She takes home all 1,200 XLM.
        </p>
        <p>Then the table turns one notch. Next week it is Tunde's turn.</p>
      </Beat>

      <Beat
        id="samir-is-late"
        scenery={
          painted && (
            <>
              <Stars />
              <Moon className="mid right-[4%] top-[7%] w-[clamp(6rem,13vw,12rem)]" />
              <Cloud fill="#4a49a8" className="far left-[40%] top-[14%] w-[16%] max-lg:hidden" />
              <Cloud
                fill="#4a49a8"
                className="near right-[10%] top-[24%] w-[clamp(6rem,14vw,12rem)]"
              />
              <Hills back="#1f1e60" front="var(--ground-deep)" className="far -bottom-8 h-[36%]" />
            </>
          )
        }
      >
        <p>
          In the second week, one lamp stays dark. The pot still goes out, at 1,000 XLM instead of
          1,200.
        </p>
        <p>
          The contract records the 200 XLM he missed as a debt. His 20 XLM deposit stays locked
          until he repays.
        </p>
      </Beat>

      <Beat
        id="six-weeks"
        scenery={
          painted && (
            <>
              <Sun a="#ffc85a" b="#d11f66" c="#0f7480" petals={24} className="scene-sun" />
              <Hills back="#f09a12" front="#e08708" className="far -bottom-8 h-[34%]" />
              <Garland className="top-2" />
            </>
          )
        }
      >
        <p>
          Six turns of the table. Everyone has paid in, and everyone has had a turn to take the pot
          home.
        </p>
        <p>
          Samir has repaid what he missed. The circle is complete, and everyone can withdraw their
          deposit.
        </p>
      </Beat>

      <Wallets from={FINALE.from} />

      <section
        data-from={FINALE.from}
        data-tone={FINALE.tone}
        aria-labelledby="close-title"
        className="finale"
      >
        {painted && (
          <div aria-hidden className="finale-scene painted">
            <Sun a="#0e6a74" b="#0a4f58" c="#084951" petals={28} className="finale-sun" />
            <svg viewBox="-85 -262 1960 268" className="finale-row">
              {Array.from({ length: 12 }, (_, i) => (
                <g key={i} transform={`translate(${i * 163} 0)`}>
                  <DollSvg who={(i + 6) % 12} />
                </g>
              ))}
            </svg>
          </div>
        )}
        <div id={FINALE.id} className="finale-screen">
          <div data-tone={BOARDS[FINALE.id]} className="apron">
            <div aria-hidden className="apron-lights" />
            <div className="apron-words">
              <h2 id="close-title" className="apron-title">
                Pull up a seat.
              </h2>
              <p className="max-w-[70ch] text-balance text-lg text-on-ground-soft lg:text-xl">
                Start with the people you already trust. A circle has 3 to 12 seats.
              </p>
              <Actions className="mt-3 justify-center" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
