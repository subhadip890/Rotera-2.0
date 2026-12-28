import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import { Board } from "@/components/story/Board";
import { BOARDS } from "@/components/story/chapters";
import { BEATS, beatAt, CAPTIONS, RUNTIME } from "../beats";
import { film } from "../film";
import { cue, useStage } from "../store";
import { hang } from "./hang";

/** Seconds one press of an arrow key moves the film. */
const NUDGE = 3;
const IDLE = 2500;
const LAST = CAPTIONS.length - 1;

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const close = () => useStage.setState({ film: null });
const play = (playing: boolean) => {
  if (playing && cue.film >= RUNTIME) film.at(0);
  useStage.setState((s) => ({ film: s.film && { ...s.film, playing } }));
};

/**
 * Plays the story as a film over the page. `?film` in the address opens it on the first frame
 * with nothing but the picture and the captions, ready for a script to take it frame by frame.
 */
export function FilmPlayer() {
  const open = useStage((s) => s.film !== null);
  const off = useStage((s) => s.status === "off");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("film"))
      useStage.setState({ film: { playing: false, sound: false } });
  }, []);

  // Without the real stage there is nothing to play.
  useEffect(() => {
    if (open && off) close();
  }, [open, off]);

  return open ? <Player /> : null;
}

function Player() {
  const playing = useStage((s) => s.film?.playing ?? false);
  const sound = useStage((s) => s.film?.sound ?? false);
  // Opened by a person: say what can be done. Opened by a script: only the picture.
  const [awake, setAwake] = useState(playing);
  const [ended, setEnded] = useState(false);
  // Read while the page behind can still hold the focus.
  const [opener] = useState(() => document.activeElement as HTMLElement | null);
  const box = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const bar = useRef<HTMLInputElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const rest = useRef(0);

  const wake = useCallback(() => {
    setAwake(true);
    window.clearTimeout(rest.current);
    rest.current = window.setTimeout(() => {
      if (useStage.getState().film?.playing) setAwake(false);
    }, IDLE);
  }, []);

  // Everything the film itself shows is set from the second alone, so any frame can be asked for.
  useLayoutEffect(() => {
    const boards = Array.from(box.current!.querySelectorAll<HTMLElement>(".film-board"));
    const show = (t: number) => {
      const tall = window.innerWidth / window.innerHeight <= 1.1;
      boards.forEach((board, i) => {
        const { shown, transform } = hang(t, i, tall);
        board.style.visibility = shown ? "visible" : "hidden";
        board.style.transform = transform;
      });
      if (t < RUNTIME) setEnded(false);
      const input = bar.current;
      if (!input) return;
      input.value = String(t);
      input.style.setProperty("--at", `${((t / RUNTIME) * 100).toFixed(2)}%`);
      const now = clock(t);
      if (time.current && time.current.textContent !== now) {
        time.current.textContent = now;
        input.setAttribute("aria-valuetext", `${now}, ${BEATS[beatAt(t)]!.name}`);
      }
    };
    film.at(0);
    show(0);
    const stop = film.watch(show);
    const resize = () => show(cue.film);
    window.addEventListener("resize", resize);
    return () => {
      stop();
      window.removeEventListener("resize", resize);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      // A tab that was away goes on where it stopped.
      film.run(Math.min(0.1, Math.max(0, now - last) / 1000));
      last = now;
      if (cue.film < RUNTIME) {
        frame = requestAnimationFrame(tick);
        return;
      }
      play(false);
      setEnded(true);
      setAwake(true);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  useEffect(() => {
    const { style } = document.documentElement;
    const before = style.overflow;
    style.overflow = "hidden";
    if (useStage.getState().film?.playing) {
      wake();
      start.current?.focus({ preventScroll: true });
    } else box.current?.focus({ preventScroll: true });
    return () => {
      window.clearTimeout(rest.current);
      style.overflow = before;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [opener, wake]);

  const onKeyDown = (e: KeyboardEvent) => {
    const onControl = (e.target as HTMLElement).closest("button, a");
    if (e.key === "Tab") {
      // The page behind is inert, so the focus goes round in here.
      wake();
      const stops = Array.from(box.current!.querySelectorAll<HTMLElement>("a, button, input"));
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement !== edge && document.activeElement !== box.current) return;
      stops[e.shiftKey ? stops.length - 1 : 0]?.focus();
      e.preventDefault();
      return;
    }
    if (e.key === "Escape") close();
    else if (e.key === " " && !onControl) play(!playing);
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") film.at(cue.film - NUDGE);
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") film.at(cue.film + NUDGE);
    else if (e.key === "Home") film.at(0);
    else if (e.key === "End") film.at(RUNTIME);
    else {
      wake();
      return;
    }
    wake();
    e.preventDefault();
  };

  const onPicture = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest(".film-bar, .film-close, a, button")) return;
    if (e.pointerType === "mouse") play(!playing);
    else if (awake && playing) setAwake(false);
    else wake();
  };

  return (
    <div
      ref={box}
      role="dialog"
      aria-modal="true"
      aria-label="The Rotera film"
      tabIndex={-1}
      data-tone="kajal"
      className="film"
      data-awake={awake || undefined}
      onKeyDown={onKeyDown}
      onPointerMove={(e) => e.pointerType === "mouse" && wake()}
      onPointerUp={onPicture}
      onFocus={() => playing && wake()}
    >
      {CAPTIONS.map(({ title, line }, i) => (
        <Board
          key={title}
          tone={BOARDS[BEATS[i + 1]!.id]}
          className={i === LAST ? "film-board film-last" : "film-board"}
        >
          <p className="board-title">{title}</p>
          <p className="film-line">{line}</p>
          {ended && i === LAST && (
            <div className="film-end">
              <Link to="/create" className="btn btn-pot" onClick={close}>
                Start a circle
              </Link>
              <button type="button" className="btn btn-line" onClick={() => play(true)}>
                Play again
              </button>
            </div>
          )}
        </Board>
      ))}

      <div className="film-bar">
        <button
          ref={start}
          type="button"
          className="film-button"
          aria-label={playing ? "Pause" : "Play"}
          onClick={() => play(!playing)}
        >
          {playing ? (
            <Icon path="M8.500 6V18M15.500 6V18" />
          ) : (
            <Icon solid path="M8 5L19 12L8 19Z" />
          )}
        </button>
        <div className="film-track">
          <input
            ref={bar}
            type="range"
            min={0}
            max={RUNTIME}
            step={0.1}
            defaultValue={0}
            aria-label="Place in the film"
            onInput={(e) => film.at(Number(e.currentTarget.value))}
          />
          {BEATS.slice(1).map((beat) => (
            <span
              key={beat.id}
              aria-hidden
              className="film-tick"
              style={{ left: `${(beat.from / RUNTIME) * 100}%` }}
            />
          ))}
        </div>
        <span aria-hidden className="film-time num">
          <span ref={time}>0:00</span> / {clock(RUNTIME)}
        </span>
        <button
          type="button"
          className="film-button"
          aria-label="Sound"
          aria-pressed={sound}
          onClick={() =>
            useStage.setState((s) => ({ film: s.film && { ...s.film, sound: !sound } }))
          }
        >
          <Icon
            path={
              sound
                ? "M4 9.500H7.500L12 5.500V18.500L7.500 14.500H4ZM15.500 9A4.500 4.500 0 0 1 15.500 15M18 6.500A8 8 0 0 1 18 17.500"
                : "M4 9.500H7.500L12 5.500V18.500L7.500 14.500H4ZM16 9.500L21 14.500M21 9.500L16 14.500"
            }
          />
        </button>
      </div>

      <button type="button" className="film-close" aria-label="Close the film" onClick={close}>
        <Icon path="M6 6L18 18M18 6L6 18" />
      </button>
    </div>
  );
}

function Icon({ path, solid }: { path: string; solid?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      fill={solid ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}
