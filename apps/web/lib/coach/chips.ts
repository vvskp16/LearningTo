import type { CoachMove } from "@/lib/api/coach";

export interface ChipGroup {
  name: "Go to" | "This problem";
  moves: CoachMove[];
  /** A hairline parts this group from the one before it. */
  after: boolean;
}

/**
 * The chip row's groups, in the order drawn. The group of the coach's first move leads: places when the learner
 * asked to go somewhere, this problem's moves otherwise, as when a shaky earlier topic is offered after Skip
 * (review M1, N11, F7, N2, 2026-12-23).
 */
export function chipGroups(moves: CoachMove[]): ChipGroup[] {
  const here = moves.filter((move) => move.group !== "place");
  const places = moves.filter((move) => move.group === "place");
  const order: ChipGroup[] = [
    { name: "This problem", moves: here, after: false },
    { name: "Go to", moves: places, after: false },
  ];
  if (moves[0]?.group === "place") order.reverse();
  const drawn = order.filter((group) => group.moves.length > 0);
  return drawn.map((group, i) => ({ ...group, after: i > 0 }));
}
