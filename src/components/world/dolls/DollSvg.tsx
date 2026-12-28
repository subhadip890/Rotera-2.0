import { useId } from "react";
import { Brush, INK, turn, type Pt, type Shape } from "./brush";
import { footOf, HEAD, person as personOf, topOf, type Part } from "./people";

/** 100 drawing units to one world unit. Origin at the doll's feet, y down. */
const U = 100;
const r1 = (v: number) => Math.round(v * 10) / 10;

function outline(points: Pt[], sx = 1, sy = 1) {
  const p = turn(points, 16);
  const right = p.map(([x, y]) => `${r1(x * U * sx)} ${r1(-y * U * sy)}`);
  const left = p.map(([x, y]) => `${r1(-x * U * sx)} ${r1(-y * U * sy)}`).reverse();
  return `M${right.join("L")}L${left.join("L")}Z`;
}

function sheet(paint: (b: Brush) => void) {
  const b = new Brush(134, 266);
  paint(b);
  return b.shapes;
}

function Paint({ shapes }: { shapes: Shape[] }) {
  return shapes.map((s, i) => (
    <path
      key={i}
      d={s.d}
      fill={s.fill ?? "none"}
      stroke={s.stroke}
      strokeWidth={s.stroke ? s.w : undefined}
      opacity={s.o}
    />
  ));
}

/** A turned form with its painted sheet laid across the front. */
function Turned({
  id,
  points,
  shapes,
  color,
  sx = 1,
  sy = 1,
  round = false,
}: {
  id: string;
  points: Pt[];
  shapes: Shape[];
  color: string;
  sx?: number;
  sy?: number;
  /** Heads: keep the middle true to size and let the paint run off top and bottom. */
  round?: boolean;
}) {
  const d = outline(points, sx, sy);
  const R = Math.max(...points.map((p) => p[0])) * U * sx;
  const top = topOf(points) * U * sy;
  const bottom = footOf(points)[1] * U * sy;
  let fit = `translate(0 ${r1(-top)}) scale(${(R / 63.66).toFixed(3)} ${((top - bottom) / 200).toFixed(3)}) translate(-200 0)`;
  if (round) {
    const p = turn(points, 33);
    const arc = p.reduce((sum, q, i) => {
      const from = p[i - 1];
      return from ? sum + Math.hypot(q[0] - from[0], q[1] - from[1]) : 0;
    }, 0);
    fit = `translate(0 ${r1(-p[16]![1] * U * sy)}) scale(${(R / 63.66).toFixed(3)} ${((arc * U * sy) / 200).toFixed(3)}) translate(-200 -100)`;
  }
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill={color} />
      <g clipPath={`url(#${id})`}>
        <g transform={fit}>
          <Paint shapes={shapes} />
        </g>
        <path
          d={`M${r1(-R * 0.62)} ${r1(-bottom - (top - bottom) * 0.12)}Q${r1(-R * 0.86)} ${r1(-(top + bottom) / 2)} ${r1(-R * 0.5)} ${r1(-bottom - (top - bottom) * 0.86)}`}
          fill="none"
          stroke="#fff"
          strokeOpacity="0.4"
          strokeWidth="5"
          strokeLinecap="round"
        />
      </g>
      <path d={d} fill="none" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
    </>
  );
}

function PartSvg({ part, id }: { part: Part; id: string }) {
  const deg = part.rot ? r1((-part.rot[2] * 180) / Math.PI) : 0;
  const t = `translate(${r1(part.at[0] * U)} ${r1(-part.at[1] * U)})${deg ? ` rotate(${deg})` : ""}`;
  const line = { stroke: INK, strokeWidth: 3 };
  if (part.kind === "ball") {
    const [sx, sy] = part.s ?? [1, 1];
    return (
      <ellipse
        transform={t}
        rx={r1(part.r * U * sx)}
        ry={r1(part.r * U * sy)}
        fill={part.color}
        {...line}
      />
    );
  }
  if (part.kind === "ring") {
    const flat = part.rot && Math.abs(part.rot[0]) > 1;
    return flat ? (
      <rect
        transform={t}
        x={r1(-(part.R + part.r) * U)}
        y={r1(-part.r * U)}
        width={r1((part.R + part.r) * 2 * U)}
        height={r1(part.r * 2 * U)}
        rx={r1(part.r * U)}
        fill={part.color}
        {...line}
      />
    ) : (
      <g transform={t} fill="none">
        <circle r={r1(part.R * U)} stroke={INK} strokeWidth="9" />
        <circle r={r1(part.R * U)} stroke={part.color} strokeWidth="5" />
      </g>
    );
  }
  return (
    <g transform={t}>
      <Turned id={id} points={part.p} shapes={part.art ? sheet(part.art) : []} color={part.color} />
    </g>
  );
}

/** One painted doll, as SVG children. Place and scale it with a parent <g>. */
export function DollSvg({ who }: { who: number }) {
  const id = useId();
  const person = personOf(who);
  const top = topOf(person.body);
  const foot = footOf(person.body)[0] * U;
  const indexed = person.parts.map((part, i) => ({ part, i }));
  const behind = indexed.filter(({ part }) => part.at[2] < -0.1);
  const front = indexed
    .filter(({ part }) => part.at[2] >= -0.1)
    .sort((a, b) => a.part.at[2] - b.part.at[2]);
  return (
    <g>
      <g transform={`translate(0 ${r1(-(top - 0.05) * U)})`}>
        {behind.map(({ part, i }) => (
          <PartSvg key={i} part={part} id={`${id}p${i}`} />
        ))}
      </g>
      <Turned
        id={`${id}b`}
        points={person.body}
        shapes={sheet(person.paintBody)}
        color={person.garment}
      />
      <rect
        x={-foot - 7}
        y={-9}
        width={foot * 2 + 14}
        height={11}
        rx={5}
        fill="#f9ae1f"
        stroke={INK}
        strokeWidth="4"
      />
      <g transform={`translate(0 ${r1(-(top - 0.05) * U)})`}>
        <Turned
          id={`${id}h`}
          points={HEAD}
          shapes={sheet(person.paintHead)}
          color={person.skin}
          sx={person.headScale[0]}
          sy={person.headScale[1]}
          round
        />
        {front.map(({ part, i }) => (
          <PartSvg key={i} part={part} id={`${id}p${i}`} />
        ))}
      </g>
    </g>
  );
}
