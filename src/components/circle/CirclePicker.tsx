import { useUserCircles } from "@/hooks/useSorobanQueries";
import { useRotera } from "@/store/useRotera";

/** Switches between the circles of the connected wallet. Not there when there is no choice. */
export function CirclePicker({
  value,
  onPick,
}: {
  value: string;
  onPick: (circleId: string) => void;
}) {
  const { data: mine = [] } = useUserCircles(useRotera((s) => s.address));
  const ids = mine.map(String);
  if (ids.filter((id) => id !== value).length === 0) return null;
  if (!ids.includes(value)) ids.push(value);
  return (
    <label className="flex items-center gap-2.5 font-semibold">
      Circle
      <select
        value={value}
        onChange={(e) => onPick(e.target.value)}
        className="input num w-auto min-w-24 font-semibold"
      >
        {ids.map((id) => (
          <option key={id} value={id}>
            #{id}
          </option>
        ))}
      </select>
    </label>
  );
}
