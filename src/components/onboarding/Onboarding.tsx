import { useState } from "react";
import { motion } from "motion/react";
import { useRotera } from "@/store/useRotera";
import { DollSvg } from "@/components/world/dolls/DollSvg";
import { PotSvg } from "@/components/world/TableSvg";

const STEPS = [
  {
    title: "A circle is a group of people who already trust each other",
    body: "Six friends, one shared agreement: everyone pays the same amount each week, and each week the whole pot goes to one person. After six weeks, everyone has had their turn.",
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
    body: "Everything here uses test XLM, so nothing costs real money. Try paying a share and closing a cycle before you invite anyone.",
  },
];

export function Onboarding() {
  const finish = useRotera((s) => s.finishOnboarding);
  const [step, setStep] = useState(0);
  const current = STEPS[step]!;
  const last = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-kajal/75 p-4 sm:items-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        role="dialog"
        aria-modal="true"
        aria-label="Getting started with Rotera"
        data-tone={TONES[step]}
        className="max-h-full w-full max-w-lg overflow-y-auto rounded-[1.75rem] border-2 border-kajal bg-ground text-on-ground transition-colors duration-300"
      >
        <DollStage step={step} />
        <div className="p-6 sm:p-8 sm:pt-6">
          <div className="flex items-center gap-1.5">
            {STEPS.map((s, i) => (
              <span
                key={s.title}
                className={`h-2 flex-1 rounded-full ${i <= step ? "bg-marigold" : "bg-ground-deep"}`}
              />
            ))}
          </div>
          <p className="num mt-3 text-on-ground-soft">
            Step {step + 1} of {STEPS.length}
          </p>
          {/* Tall enough for the longest step, so the buttons stay put. */}
          <div className="sm:min-h-[16.5rem]">
            <h2 className="mt-3 font-display text-[1.75rem] leading-[1.15] sm:text-3xl sm:leading-[1.15]">
              {current.title}
            </h2>
            <p className="mt-3 text-lg leading-normal text-on-ground-soft">{current.body}</p>
          </div>
          <div className="mt-6 flex items-center gap-5">
            <button
              onClick={() => (last ? finish() : setStep(step + 1))}
              className="btn btn-pot min-w-32"
            >
              {last ? "Take me to my circle" : "Next"}
            </button>
            <button onClick={finish} className="link min-h-11 cursor-pointer">
              Skip
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/** One ground per step, in the order the story uses them. */
const TONES = ["peacock", "indigo", "rani", "leaf"] as const;

/**
 * Six dolls on a shelf acting out each step: the group, the fixed order (the pot
 * in front of one, a lamp lit for each who paid), your seat, a practice table.
 */
function DollStage({ step }: { step: number }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 420 164"
      className="block w-full border-b-2 border-kajal bg-ground-deep"
    >
      <rect y="136" width="420" height="28" fill="var(--marigold)" />
      <path
        d={Array.from({ length: 21 }, (_, i) => `M${i * 20} 164 l10 -14 l10 14 Z`).join(" ")}
        fill="var(--rani)"
      />
      <path d="M0 136 H420" stroke="var(--kajal)" strokeWidth="3" />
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
