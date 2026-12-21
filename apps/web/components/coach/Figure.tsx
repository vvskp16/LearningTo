import { Staff } from "@/components/music/Staff";
import { staffFigure, textFigure } from "@/lib/api/workbench";

/** A finished or worked problem's picture, smaller than the live one. */
export function Figure({ kind, figure }: { kind: "staff" | "text"; figure: Record<string, unknown> }) {
  if (kind === "text") {
    const text = textFigure.safeParse(figure.text);
    return text.success ? <p className="py-1 font-display text-2xl font-semibold tabular-nums">{text.data}</p> : null;
  }
  const staff = staffFigure.safeParse(figure);
  if (!staff.success) return null;
  const { time } = staff.data;
  return <Staff cropped figure={{ ...staff.data, time: time && [time[0], time[1]] }} label="Music notation for this example" className="h-24 w-auto max-w-full" />;
}
