import { useEffect, useState } from "react";
import { CURTAIN_UP, signAt } from "@/components/stage/beats";
import { cue, useStage } from "@/components/stage/store";

/** The plaque under the table. It reads the second that is on screen, not the one scrolled to. */
export function StorySign() {
  const [sign, setSign] = useState<string | null>(null);
  const [last, setLast] = useState("");

  useEffect(() => {
    let frame = 0;
    const read = () => {
      const on = useStage.getState().status === "on";
      const text = signAt(on ? cue.now : (cue.story ?? CURTAIN_UP));
      setSign(text);
      if (text) setLast(text);
      frame = requestAnimationFrame(read);
    };
    read();
    return () => cancelAnimationFrame(frame);
  }, []);

  // The words stay up while the plaque fades.
  return (
    <p className="story-sign plaque num" data-on={sign ? "" : undefined} aria-hidden={!sign}>
      {sign ?? last}
    </p>
  );
}
