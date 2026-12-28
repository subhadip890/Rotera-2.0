import { useEffect, useRef } from "react";
import { SeatLabels } from "@/components/world/SeatLabels";
import { SUNDAY_SIX } from "./beats";
import { useStage, type StageStatus } from "./store";

const EXAMPLE = SUNDAY_SIX.map((name) => ({ id: name, name, status: "waiting" as const }));

function hasWebGL() {
  try {
    const gl = document
      .createElement("canvas")
      .getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** Pages read this off <html> to drop their painted ground once the real stage is behind them. */
const report = (status: StageStatus) => {
  document.documentElement.dataset["stage"] = status;
  useStage.setState({ status });
};

/**
 * The one stage behind every page. It is mounted once at the root and never leaves, so going
 * to another page turns the same stage instead of loading a new picture.
 */
export function StageCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const table = useStage((s) => s.table);
  const act = useStage((s) => s.act);

  useEffect(() => {
    if (!canvas.current || !labels.current || !hasWebGL()) {
      report("off");
      return;
    }
    let left = false;
    let close = () => {};
    const node = canvas.current;
    const plates = labels.current;
    import("./engine/stage")
      .then(({ openStage }) =>
        openStage(node, plates, { onReady: () => report("on"), onLost: () => report("off") }),
      )
      .then((stage) => {
        if (left) stage.dispose();
        else close = () => stage.dispose();
      })
      .catch((error: unknown) => {
        console.error(error);
        report("off");
      });
    return () => {
      left = true;
      close();
    };
  }, []);

  const story = act === "story";
  return (
    <div className="stage" aria-hidden>
      <canvas ref={canvas} />
      <SeatLabels
        ref={labels}
        seats={story ? EXAMPLE : (table?.seats ?? [])}
        currentSeat={story ? -1 : (table?.currentSeat ?? -1)}
        showLabels={story || (table?.showLabels ?? false)}
      />
    </div>
  );
}
