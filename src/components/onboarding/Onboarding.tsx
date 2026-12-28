import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { useRotera } from "@/store/useRotera";
import { DollSvg } from "@/components/world/dolls/DollSvg";
import { PotSvg } from "@/components/world/TableSvg";

const STEPS = [
  {
    title: "A circle is a group of people who already trust each other",
    body: "Six friends, one shared agreement: everyone pays the same amount each week, and the whole pot goes to one person. After six weeks, everyone has had their turn.",
  },
  {
    title: "Rotera only enforces the rules you agreed on",
    body: "Who's next, who has paid, what counts as late. Once the circle is live, nobody can change the order — not even the person who set it up.",
  },
  {
    title: "Your wallet is your seat",
    body: "A wallet is just an account you control. Rotera never holds your money and never asks for a password. You approve each payment yourself, and you can walk away from the app at any time.",
  },
  {
    title: "You're on testnet",
    body: "Everything here uses test USDC and test XLM, so nothing costs real money. Try paying a share and closing a cycle before you invite anyone.",
  },
];

export function Onboarding() {
  const finish = useRotera((s) => s.finishOnboarding);
  const [step, setStep] = useState(0);
  const current = STEPS[step]!;
  const last = step === STEPS.length - 1;

  return (
    <Dialog label="Getting started with Rotera" onClose={finish} className="max-w-lg">
      <DollStage step={step} />
      <div className="p-6 sm:p-8 sm:pt-6">
        <p className="num text-muted-foreground">
          {step + 1} of {STEPS.length}
        </p>
        {/* Tall enough for the longest step, so the buttons stay put. */}
        <div className="sm:min-h-48">
          <h2 className="mt-1 text-2xl font-bold leading-tight">{current.title}</h2>
          <p className="mt-3 text-lg leading-normal text-muted-foreground">{current.body}</p>
        </div>
        <div className="mt-6 flex items-center gap-5">
          <button
            type="button"
            onClick={() => (last ? finish() : setStep(step + 1))}
            className="btn btn-pot min-w-32"
          >
            {last ? "Go to my circle" : "Next"}
          </button>
          {!last && (
            <button type="button" onClick={finish} className="link min-h-11 cursor-pointer">
              Skip
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
}

/**
 * Six dolls on a shelf acting out each step: the group, the fixed order (the pot
 * in front of one, a lamp lit for each who paid), your seat, a practice table.
 */
function DollStage({ step }: { step: number }) {
  return (
    <svg aria-hidden viewBox="0 0 420 164" className="block w-full bg-indigo">
      <rect y="136" width="420" height="28" fill="var(--kajal)" />
      {[0, 1, 2, 3, 4, 5].map((who) => (
        <g
          key={who}
          transform={`translate(${who * 66 + 45} ${step === 2 && who === 2 ? 130 : 136}) scale(${step === 2 && who === 2 ? 0.52 : 0.46})`}
          opacity={step === 2 && who !== 2 ? 0.35 : 1}
        >
          <DollSvg who={who} />
        </g>
      ))}
      {step === 1 && (
        <g stroke="var(--kajal)" strokeWidth="2" strokeLinejoin="round">
          {[0, 1, 3].map((i) => (
            <g key={i} transform={`translate(${i * 66 + 45} 146)`}>
              <path d="M0 -24 C8 -13 6 -6 0 -6 C-6 -6 -8 -13 0 -24 Z" fill="var(--marigold)" />
              <path d="M-13 -6 H13 C11 5 -11 5 -13 -6 Z" fill="var(--clay)" />
            </g>
          ))}
        </g>
      )}
      {(step === 1 || step === 3) && (
        <g transform={`translate(${step === 1 ? 177 : 210} 154)`}>
          <PotSvg />
        </g>
      )}
    </svg>
  );
}
