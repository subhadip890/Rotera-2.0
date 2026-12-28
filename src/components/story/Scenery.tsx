import { useId, type CSSProperties, type ReactNode } from "react";
import { dot } from "@/components/world/dolls/brush";

/*
 * Painted flats for the landing chapters. Each piece is placed on its own, so a phone
 * gets a composition of its own and not a crop of the desktop one.
 */

type Piece = { className?: string; style?: CSSProperties };
const INK = "#1c1226";
const r1 = (v: number) => Math.round(v * 10) / 10;

function radial(count: number, mark: (deg: number, i: number) => ReactNode) {
  return Array.from({ length: count }, (_, i) => mark(r1((i / count) * 360), i));
}

/** A big printed rosette, the sun of the scene. */
export function Sun({
  a,
  b,
  c,
  petals = 20,
  className = "",
}: Piece & { a: string; b: string; c: string; petals?: number }) {
  return (
    <svg viewBox="-250 -250 500 500" aria-hidden className={`scenery ${className}`}>
      <circle r="236" fill={a} />
      {radial(petals, (deg) => (
        <path
          key={deg}
          transform={`rotate(${deg})`}
          d="M0 -168C-26 -186 -20 -214 0 -230C20 -214 26 -186 0 -168Z"
          fill={b}
        />
      ))}
      <circle r="160" fill={b} />
      <circle r="150" fill={c} />
      {radial(petals, (deg) => (
        <circle
          key={deg}
          transform={`rotate(${r1(deg + 180 / petals)})`}
          cy="-172"
          r="6"
          fill={c}
        />
      ))}
    </svg>
  );
}

export function Moon({ className = "" }: Piece) {
  return (
    <svg viewBox="-120 -120 240 240" aria-hidden className={`scenery ${className}`}>
      <circle r="112" fill="#3a3994" />
      <circle r="84" fill="#ffe9a8" stroke={INK} strokeWidth="5" />
      <path d="M22 -81A84 84 0 0 1 22 81A100 100 0 0 0 22 -81Z" fill="#f9ae1f" />
      <g fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round">
        <path d="M-52 -14Q-38 -2 -22 -14M10 -14Q22 -2 34 -14M-14 -6Q-2 14 -14 18M-28 36Q-10 50 12 36" />
      </g>
      <circle cx="-48" cy="20" r="10" fill="#ff9d7a" />
      <circle cx="34" cy="20" r="10" fill="#ff9d7a" />
    </svg>
  );
}

const STARS: [number, number, number][] = [
  [6, 14, 1.1],
  [17, 34, 0.6],
  [26, 9, 0.8],
  [38, 22, 0.5],
  [47, 8, 1],
  [58, 30, 0.6],
  [66, 12, 0.7],
  [78, 42, 0.5],
  [93, 36, 0.9],
  [96, 10, 0.6],
  [44, 48, 0.6],
];

export function Stars() {
  return (
    <div aria-hidden className="absolute inset-0">
      {STARS.map(([x, y, s], i) => (
        <svg
          key={i}
          viewBox="-20 -20 40 40"
          className="star absolute"
          style={{ left: `${x}%`, top: `${y}%`, width: s * 40, animationDelay: `${i * -0.7}s` }}
        >
          <path
            d="M0 -18C2 -5 5 -2 18 0C5 2 2 5 0 18C-2 5 -5 2 -18 0C-5 -2 -2 -5 0 -18Z"
            fill="#ffd66b"
          />
        </svg>
      ))}
    </div>
  );
}

export function Cloud({ className = "", fill }: Piece & { fill: string }) {
  return (
    <svg viewBox="0 0 260 96" aria-hidden className={`scenery ${className}`}>
      <path
        d="M20 82C0 82 0 52 26 52C26 26 62 20 76 40C88 8 142 10 146 44C168 28 196 40 194 58C224 48 252 82 224 82Z"
        fill={fill}
      />
      <path
        d="M40 66C46 54 62 54 66 66M98 58C100 38 128 38 130 58M164 68C168 58 182 58 184 68"
        fill="none"
        stroke={INK}
        strokeOpacity="0.35"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Paper pennants on a string, right across the top. */
export function Bunting({ colors, className = "" }: Piece & { colors: string[] }) {
  const id = useId();
  const w = 62;
  return (
    <svg aria-hidden className={`scenery h-20 w-full ${className}`}>
      <defs>
        <pattern id={id} width={w * colors.length} height="80" patternUnits="userSpaceOnUse">
          {colors.map((fill, i) => (
            <g key={i} transform={`translate(${i * w} 0)`}>
              <path
                d={`M5 9H${w - 5}V44L${w / 2} 66L5 44Z`}
                fill={fill}
                stroke={INK}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <path
                d={dot(w / 2, 30, 8) + dot(16, 22, 3) + dot(w - 16, 22, 3) + dot(w / 2, 50, 3.5)}
                fill={INK}
                fillOpacity="0.72"
              />
              <circle cx={w / 2} cy="30" r="3.4" fill={fill} />
              <path d={`M0 8H${w}`} stroke={INK} strokeWidth="4" />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="80" fill={`url(#${id})`} />
    </svg>
  );
}

/** Strings of marigolds with mango leaves, the kind hung over a doorway. */
export function Garland({ className = "" }: Piece) {
  const id = useId();
  const bead = (x: number, y: number, fill: string) => (
    <circle key={`${x} ${y}`} cx={x} cy={y} r="9" fill={fill} stroke={INK} strokeWidth="2.5" />
  );
  return (
    <svg aria-hidden className={`scenery h-36 w-full ${className}`}>
      <defs>
        <pattern id={id} width="180" height="144" patternUnits="userSpaceOnUse">
          <path d="M0 6H180" stroke={INK} strokeWidth="5" />
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) =>
            bead(i * 20, r1(14 + Math.sin((i / 9) * Math.PI) * 44), i % 2 ? "#f9ae1f" : "#ff7a2f"),
          )}
          {[0, 180].map((x) =>
            [0, 1, 2, 3, 4, 5].map((i) => bead(x, 14 + i * 16, i % 2 ? "#ff7a2f" : "#ffc531")),
          )}
          <path
            d="M0 102C-12 114 -8 130 0 140C8 130 12 114 0 102ZM180 102C168 114 172 130 180 140C188 130 192 114 180 102ZM90 62C78 76 82 94 90 106C98 94 102 76 90 62Z"
            fill="#4fae5b"
            stroke={INK}
            strokeWidth="2.5"
          />
        </pattern>
      </defs>
      <rect width="100%" height="144" fill={`url(#${id})`} />
    </svg>
  );
}

/** Broad painted leaves that hang in from a top corner. */
export function Leaves({
  dark,
  light,
  berry,
  className = "",
}: Piece & { dark: string; light: string; berry: string }) {
  const leaf = (x: number, y: number, rot: number, s: number, fill: string) => (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
      <path
        d="M0 0C-52 26 -60 116 0 188C60 116 52 26 0 0Z"
        fill={fill}
        stroke={INK}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M0 8V172M0 44L-28 66M0 44L28 66M0 78L-34 104M0 78L34 104M0 112L-26 134M0 112L26 134"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
      />
    </g>
  );
  return (
    <svg viewBox="0 0 360 330" aria-hidden className={`scenery ${className}`}>
      <path
        d="M-10 8C90 20 190 10 330 40"
        fill="none"
        stroke={INK}
        strokeWidth="9"
        strokeLinecap="round"
      />
      {leaf(286, 34, -34, 0.72, dark)}
      {leaf(214, 24, -12, 1, light)}
      {leaf(142, 20, 12, 1.12, dark)}
      {leaf(70, 16, -10, 1.36, light)}
      {leaf(8, 10, -26, 1.5, dark)}
      <path
        d={dot(250, 58, 11) + dot(268, 78, 11) + dot(178, 48, 11) + dot(110, 44, 12)}
        fill={berry}
        stroke={INK}
        strokeWidth="3.5"
      />
    </svg>
  );
}

/** Two bands of rolling ground, stretched to any width. */
export function Hills({ back, front, className = "" }: Piece & { back: string; front: string }) {
  return (
    <svg
      viewBox="0 0 1440 300"
      preserveAspectRatio="none"
      aria-hidden
      className={`scenery w-full ${className}`}
    >
      <path
        d="M0 120C180 20 330 40 520 130C720 40 900 10 1100 110C1230 50 1350 60 1440 100V300H0Z"
        fill={back}
      />
      <path d="M0 210C240 120 480 150 720 220C960 140 1200 130 1440 200V300H0Z" fill={front} />
    </svg>
  );
}

/** A row of painted houses with lamps in the windows. */
export function Houses({ className = "" }: Piece) {
  const id = useId();
  const win = (x: number, y: number, lit = true) => (
    <path
      d={`M${x} ${y + 30}V${y + 10}A10 10 0 0 1 ${x + 20} ${y + 10}V${y + 30}Z`}
      fill={lit ? "#ffd257" : "#5d0a2c"}
      stroke={INK}
      strokeWidth="3"
    />
  );
  return (
    <svg aria-hidden className={`scenery h-64 w-full ${className}`}>
      <defs>
        <pattern id={id} width="560" height="256" patternUnits="userSpaceOnUse">
          <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round">
            <path d="M0 256V120H110V256Z" fill="#8f0f42" />
            <path d="M0 120L55 74L110 120Z" fill="#ff7a2f" />
            <path d="M110 256V80H220V256Z" fill="#e0632f" />
            <path
              d="M118 64a12 14 0 0 1 24 0a12 14 0 0 1 24 0a12 14 0 0 1 24 0a12 14 0 0 1 24 0"
              fill="#f9ae1f"
            />
            <path d="M106 80H224V64H106Z" fill="#fffefb" />
            <path d="M220 256V136H330V256Z" fill="#0f7480" />
            <path d="M216 136H334L318 104H232Z" fill="#f9ae1f" />
            <path d="M330 256V96H450V256Z" fill="#8f0f42" />
            <path d="M390 54V34" />
            <path d="M345 96C345 40 435 40 435 96Z" fill="#fffefb" />
            <path d="M450 256V130H560V256Z" fill="#c43f14" />
            <path d="M450 130L505 86L560 130Z" fill="#0f7480" />
          </g>
          {win(22, 150)}
          {win(66, 150, false)}
          {win(130, 104)}
          {win(178, 104)}
          {win(130, 160, false)}
          {win(178, 160)}
          {win(242, 160)}
          {win(286, 160)}
          {win(352, 122, false)}
          {win(406, 122)}
          {win(352, 176)}
          {win(406, 176)}
          {win(472, 156)}
          {win(518, 156, false)}
          <circle cx="390" cy="32" r="6" fill="#f9ae1f" stroke={INK} strokeWidth="3" />
        </pattern>
      </defs>
      <rect y="22" width="100%" height="234" fill={`url(#${id})`} />
    </svg>
  );
}

/** A tall painted palm for the edges of a scene. */
export function Palm({ className = "", leaf }: Piece & { leaf: string }) {
  return (
    <svg viewBox="0 0 300 520" aria-hidden className={`scenery ${className}`}>
      <path
        d="M140 520C128 400 140 260 158 150L176 154C166 270 160 400 178 520Z"
        fill="#e0632f"
        stroke={INK}
        strokeWidth="5"
      />
      <path
        d="M140 470L172 462M138 420L168 412M140 370L166 362M142 320L166 312M146 270L168 262M150 220L172 212"
        stroke={INK}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g fill={leaf} stroke={INK} strokeWidth="4.5" strokeLinejoin="round">
        <path d="M166 150C120 60 50 60 6 130C60 104 110 116 166 150Z" />
        <path d="M166 150C200 50 260 50 296 120C246 100 210 112 166 150Z" />
        <path d="M166 150C96 130 40 170 28 250C70 190 110 170 166 150Z" />
        <path d="M166 150C236 130 280 170 284 250C250 190 220 170 166 150Z" />
        <path d="M166 150C130 60 150 20 180 4C206 50 196 100 166 150Z" />
      </g>
      <path
        d={dot(152, 164, 15) + dot(180, 168, 15)}
        fill="#f9ae1f"
        stroke={INK}
        strokeWidth="4.5"
      />
    </svg>
  );
}

/** Two crossed sticks and the strings that hold everybody at the table. */
export function Strings({ className = "" }: Piece) {
  return (
    <svg viewBox="0 0 600 700" aria-hidden className={`scenery ${className}`}>
      <g fill="none" stroke={INK} strokeWidth="4">
        <path d="M70 118L96 700M182 66L206 700M296 92V700M418 66L394 700M530 118L504 700" />
      </g>
      <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
        <path d="M52 96L540 128L536 152L48 120Z" fill="#c0622c" />
        <path d="M160 40L452 64L448 88L156 64Z" fill="#d9792f" />
        <path d="M286 0H314V110H286Z" fill="#e8a05a" />
      </g>
      <g fill="#f9ae1f" stroke={INK} strokeWidth="4">
        <circle cx="70" cy="110" r="10" />
        <circle cx="182" cy="56" r="10" />
        <circle cx="418" cy="74" r="10" />
        <circle cx="530" cy="140" r="10" />
        <circle cx="300" cy="112" r="12" />
      </g>
    </svg>
  );
}
