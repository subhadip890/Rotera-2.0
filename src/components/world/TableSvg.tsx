import type { SVGProps } from "react";
import { castSeats } from "./dolls/people";
import { DollSvg } from "./dolls/DollSvg";
import { clip, dollScale, lampSpot, POT_R, SEAT_R, seatAngle, TABLE_R } from "./dolls/layout";
import type { TableProps } from "./types";

const K = 45;
/** Ring radii below are drawn for a table of 3.5. */
const G = TABLE_R / 3.5;
const TILT = 0.56;
const CX = 200;
const CY = 232;
const r1 = (v: number) => Math.round(v * 10) / 10;

const spot = (angle: number, r: number) => ({
  x: r1(CX + Math.sin(angle) * r * K),
  y: r1(CY - Math.cos(angle) * r * K * TILT),
});

const lamp = (angle: number) => {
  const { x, z } = lampSpot(angle);
  return { x: r1(CX + x * K), y: r1(CY + z * K * TILT) };
};

function Ring({ r, fill, line = 1.6 }: { r: number; fill: string; line?: number }) {
  return (
    <ellipse
      cx={CX}
      cy={CY}
      rx={r1(r * K * G)}
      ry={r1(r * K * TILT * G)}
      fill={fill}
      stroke="#1c1226"
      strokeWidth={line}
    />
  );
}

function Petals({ r, n, size, fill }: { r: number; n: number; size: number; fill: string }) {
  let d = "";
  for (let i = 0; i < n; i++) {
    const { x, y } = spot((i / n) * Math.PI * 2, r * G);
    d += `M${r1(x - size)} ${y}a${size} ${r1(size * TILT)} 0 1 0 ${size * 2} 0a${size} ${r1(size * TILT)} 0 1 0 ${-size * 2} 0Z`;
  }
  return <path d={d} fill={fill} />;
}

export function PotSvg({ full = 1 }: { full?: number }) {
  const id =
    "M-16 0C-32 -8 -32 -34 -20 -40C-15 -44 -18 -48 -24 -52H24C18 -48 15 -44 20 -40C32 -34 32 -8 16 0Z";
  return (
    <g stroke="#1c1226" strokeWidth="1.8" strokeLinejoin="round">
      {full > 0 && (
        <g fill="#ffc531">
          <ellipse cx="-10" cy="-55" rx="7" ry="4.5" />
          <ellipse cx="9" cy="-56" rx="7" ry="4.5" />
          <ellipse cx="0" cy="-60" rx="7.5" ry="4.8" />
        </g>
      )}
      <path d={id} fill="#e0632f" />
      <path
        d="M-27.6 -14C-29 -20 -28 -28 -25 -34Q0 -29 25 -34C28 -28 29 -20 27.6 -14Q0 -8 -27.6 -14Z"
        fill="#fffefb"
      />
      <path
        d="M-26 -16L-20 -29L-13 -13.5L-6.500 -28L0 -12.500L6.500 -28L13 -13.500L20 -29L26 -16"
        fill="none"
        stroke="#0f7480"
        strokeWidth="3"
      />
      <rect x="-26" y="-55.500" width="52" height="7" rx="3.500" fill="#f9ae1f" />
      <path
        d="M-10 -3H10"
        stroke="#fffefb"
        strokeWidth="2.400"
        strokeDasharray="0.1 5"
        strokeLinecap="round"
      />
    </g>
  );
}

function LampSvg({ status }: { status: "paid" | "waiting" | "late" }) {
  return (
    <g stroke="#1c1226" strokeWidth="1.400" strokeLinejoin="round">
      {status === "paid" && (
        <>
          <ellipse cx="0" cy="-3" rx="22" ry="12" fill="#ffc531" opacity="0.450" stroke="none" />
          <path d="M0 -25C8 -14 6 -8 0 -7C-6 -8 -8 -14 0 -25Z" fill="#ff9d0a" />
          <path d="M0 -17C3 -12 3 -9 0 -8.500C-3 -9 -3 -12 0 -17Z" fill="#fff3b0" stroke="none" />
        </>
      )}
      {status === "late" && (
        <path
          d="M0 -8C-7 -14 6 -18 0 -25C-5 -31 5 -34 1 -40"
          fill="none"
          stroke="#8d8399"
          strokeWidth="2.600"
          strokeLinecap="round"
        />
      )}
      <path d="M-10 -8H10C10 -1 6 2 0 2C-6 2 -10 -1 -10 -8Z" fill="#d9592b" />
      <ellipse cx="0" cy="-8" rx="10" ry="2.800" fill="#7a2c12" />
    </g>
  );
}

const MARK = { paid: "#1c7440", waiting: "#574c66", late: "#bc2f12" };

function Plate({
  x,
  y,
  name,
  short,
  status,
  turn,
}: {
  x: number;
  y: number;
  name: string;
  short: string;
  status: "paid" | "waiting" | "late";
  turn: boolean;
}) {
  const text = short || name;
  const w = r1(text.length * 6.9 + 27);
  const left = Math.min(Math.max(x - w / 2, 2), 398 - w);
  return (
    <g transform={`translate(${r1(left)} ${r1(y)})`}>
      <rect
        width={w}
        height="19"
        rx="9.500"
        fill={turn ? "#f9ae1f" : "#fffefb"}
        stroke="#1c1226"
        strokeWidth="1.500"
      />
      <circle cx="10.500" cy="9.500" r="5.800" fill={MARK[status]} />
      <path
        d={
          status === "paid"
            ? "M7.700 9.700l2 2 3.700-4"
            : status === "late"
              ? "M10.500 6.200v4M10.500 12.600v.1"
              : "M8 9.500h5"
        }
        fill="none"
        stroke="#fff"
        strokeWidth="1.600"
        strokeLinecap="round"
      />
      <text
        x="19.500"
        y="13.700"
        fontSize="12"
        fontWeight="650"
        fill="#1c1226"
        fontFamily="inherit"
      >
        {text}
      </text>
    </g>
  );
}

/** The same table as the 3D one, painted flat. Works on the server and without WebGL. */
export function TableSvg({
  seats,
  currentSeat,
  showLabels = true,
  fill,
  view: _view,
  night: _night,
  idle: _idle,
  ...svg
}: TableProps & Omit<SVGProps<SVGSVGElement>, "fill">) {
  const count = seats.length;
  const cast = castSeats(seats.map((s) => s.name));
  const size = dollScale(count) * 0.42;
  const paid = seats.filter((s) => s.status === "paid").length;
  const pot = currentSeat >= 0 ? spot(seatAngle(currentSeat, count), POT_R) : { x: CX, y: CY };
  const things = [
    ...seats.map((seat, i) => ({ seat, i, ...spot(seatAngle(i, count), SEAT_R) })),
    { seat: null, i: -1, x: pot.x, y: pot.y },
  ].sort((a, b) => a.y - b.y);

  return (
    <svg viewBox="0 0 400 400" width="100%" height="100%" aria-hidden {...svg}>
      <ellipse cx={CX} cy={CY + 34} rx="186" ry="104" fill="#1c1226" opacity="0.280" />
      <path
        d={`M${CX - TABLE_R * K} ${CY}v24a${TABLE_R * K} ${TABLE_R * K * TILT} 0 0 0 ${TABLE_R * 2 * K} 0v-24Z`}
        fill="#0f7480"
        stroke="#1c1226"
        strokeWidth="2.500"
      />
      <Ring r={3.5} fill="#1c1226" line={2.5} />
      <Petals r={3.38} n={48} size={2.6} fill="#ffc531" />
      <Ring r={3.26} fill="#dd3b16" />
      <Petals r={3.13} n={40} size={3.6} fill="#ffc531" />
      <Ring r={3} fill="#fff4dc" />
      <Petals r={2.62} n={36} size={5} fill="#23894d" />
      <Ring r={2.24} fill="#0f7480" />
      <Petals r={2.12} n={36} size={3} fill="#bfe3e0" />
      <Ring r={2.02} fill="#f9ae1f" />
      <Ring r={1.5} fill="#d11f66" />
      <Petals r={1.39} n={24} size={3.2} fill="#fffefb" />
      <Ring r={1.27} fill="#ffc531" />
      <Petals r={0.98} n={12} size={8} fill="#dd3b16" />
      <Ring r={0.7} fill="#322fa0" />
      {seats.map((seat, i) => {
        const at = lamp(seatAngle(i, count));
        return Math.cos(seatAngle(i, count)) >= -0.2 ? (
          <g key={seat.id} transform={`translate(${at.x} ${at.y})`}>
            <g transform="scale(1.4)">
              <LampSvg status={seat.status} />
            </g>
          </g>
        ) : null;
      })}
      {things.map(({ seat, i, x, y }) =>
        seat ? (
          <g key={seat.id}>
            <g
              transform={`translate(${x} ${y}) rotate(${seat.status === "late" ? (x < CX ? -8 : 8) : 0}) scale(${r1(size * 100) / 100})`}
            >
              <DollSvg who={cast[i]!} />
            </g>
            {Math.cos(seatAngle(i, count)) < -0.2 && (
              <g
                transform={`translate(${lamp(seatAngle(i, count)).x} ${lamp(seatAngle(i, count)).y})`}
              >
                <g transform="scale(1.4)">
                  <LampSvg status={seat.status} />
                </g>
              </g>
            )}
          </g>
        ) : (
          <g key="pot" transform={`translate(${x} ${y + 8})`}>
            <PotSvg full={fill ?? (count ? paid / count : 0)} />
          </g>
        ),
      )}
      {showLabels &&
        seats.map((seat, i) => {
          const a = seatAngle(i, count);
          const at = spot(a, SEAT_R);
          const back = Math.cos(a) > 0.3;
          const main = i === currentSeat || seat.name === "You";
          return (
            <Plate
              key={seat.id}
              x={at.x}
              y={back ? at.y - 232 * size - 24 : at.y + (Math.cos(a) < -0.2 ? 38 : 14)}
              name={clip(seat.name, 13)}
              short={count > 8 && !main ? String(i + 1) : ""}
              status={seat.status}
              turn={i === currentSeat}
            />
          );
        })}
    </svg>
  );
}
