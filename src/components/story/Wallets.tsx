import { DollSvg } from "@/components/world/dolls/DollSvg";
import { PotSvg } from "@/components/world/TableSvg";

function Coin() {
  return (
    <svg viewBox="-32 -32 64 64" aria-hidden className="size-20 sm:size-24">
      <circle cy="3" r="27" fill="#1c1226" />
      <circle r="27" fill="#ffc531" stroke="#1c1226" strokeWidth="2.5" />
      <circle
        r="20"
        fill="none"
        stroke="#b9720a"
        strokeWidth="2.5"
        strokeDasharray="0.1 5"
        strokeLinecap="round"
      />
      <path
        d="M0 -13C3 -4 4 -3 13 0C4 3 3 4 0 13C-3 4 -4 3 -13 0C-4 -3 -3 -4 0 -13Z"
        fill="#d11f66"
        stroke="#1c1226"
        strokeWidth="2"
      />
    </svg>
  );
}

function Operator({ children }: { children: string }) {
  return (
    <span aria-hidden className="text-5xl font-bold leading-none max-md:hidden">
      {children}
    </span>
  );
}

const FACTS = [
  [
    "Bring the wallet you like",
    "Varial (it used to be called Freighter), MetaMask, xBull, Albedo, Hana and Rabet all work.",
  ],
  [
    "Save in dollars",
    "Circles run in USDC or XLM. If you only hold XLM, Rotera swaps it for you in the same place you pay.",
  ],
  [
    "Try it for free",
    "Rotera runs on Stellar's testnet. A new wallet gets test money by itself, so nothing here costs anything.",
  ],
];

/** Contribution times seats makes the pot: the example figures, drawn as the sum they are. */
export function Wallets({ from }: { from: number }) {
  return (
    <section
      id="wallets"
      data-from={from}
      data-tone="peacock"
      aria-labelledby="wallets-title"
      className="wallets"
    >
      <div className="px-(--gutter) pb-16 pt-14 sm:pb-20 sm:pt-20">
        <div className="grid items-end gap-x-14 gap-y-6 lg:grid-cols-[1.15fr_1fr]">
          <h2
            id="wallets-title"
            className="text-[clamp(2.25rem,4.6vw,4rem)] font-bold leading-[1.05] tracking-tight"
          >
            Never used a wallet? That's fine.
          </h2>
          <p className="max-w-[58ch] text-lg text-on-ground-soft">
            A wallet is an account you hold yourself. There is no branch visit and no minimum
            balance. Rotera never takes custody of your money and never asks you for a password. You
            approve each payment, and the contract does the rest.
          </p>
        </div>

        <div className="panel mt-12 overflow-hidden">
          <h3 className="px-5 pt-6 text-xl font-bold sm:px-8">
            What the Sunday Six agreed, as a sum
          </h3>
          <dl className="grid gap-y-8 px-5 pb-8 pt-6 sm:px-8 md:grid-cols-[auto_auto_1fr_auto_auto] md:items-end md:gap-x-6">
            <div className="flex items-center gap-4 md:flex-col md:items-start">
              <Coin />
              <div>
                <dt className="text-muted-foreground">Contribution</dt>
                <dd className="num text-3xl font-bold">200 USDC</dd>
              </div>
            </div>
            <Operator>×</Operator>
            <div>
              <svg viewBox="-70 -262 960 268" aria-hidden className="w-full max-md:max-w-sm">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <g key={i} transform={`translate(${i * 164} 0)`}>
                    <DollSvg who={i} />
                  </g>
                ))}
              </svg>
              <div className="mt-3">
                <dt className="text-muted-foreground">Seats</dt>
                <dd className="num text-3xl font-bold">6</dd>
              </div>
            </div>
            <Operator>=</Operator>
            <div className="flex items-center gap-4 md:flex-col md:items-start">
              <svg viewBox="-36 -68 72 72" aria-hidden className="size-24 sm:size-28">
                <PotSvg />
              </svg>
              <div>
                <dt className="text-muted-foreground">Pot per cycle</dt>
                <dd className="num text-3xl font-bold">1,200 USDC</dd>
              </div>
            </div>
            <div className="rule flex flex-wrap items-baseline gap-x-2 pt-5 md:col-span-5">
              <dt className="text-muted-foreground">Cycle</dt>
              <dd className="text-xl font-bold">Weekly</dd>
            </div>
          </dl>
        </div>

        <div className="mt-10 grid gap-x-14 gap-y-8 md:grid-cols-3">
          {FACTS.map(([title, text]) => (
            <div key={title}>
              <h3 className="text-xl font-bold leading-tight">{title}</h3>
              <p className="mt-2 text-on-ground-soft">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
