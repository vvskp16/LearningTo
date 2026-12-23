import { describe, expect, it } from "vitest";
import type { CoachMove } from "@/lib/api/coach";
import { chipGroups } from "./chips";

const chip = (label: string, group: "here" | "place"): CoachMove =>
  ({ label, group, primary: false, command: { move: group === "place" ? "go" : "next" } }) as unknown as CoachMove;

describe("chipGroups (review F7, N2)", () => {
  it("puts places first when the coach's first move is a place", () => {
    const groups = chipGroups([chip("Read sheet music", "place"), chip("Skip this one", "here")]);
    expect(groups.map((g) => g.name)).toEqual(["Go to", "This problem"]);
    expect(groups.map((g) => g.after)).toEqual([false, true]);
  });

  it("keeps this problem's moves first when a place is offered after them", () => {
    const groups = chipGroups([chip("Walk me through it", "here"), chip("Skip this one", "here"), chip("Go back to Lines and spaces", "place")]);
    expect(groups.map((g) => g.name)).toEqual(["This problem", "Go to"]);
    expect(groups[0].moves.map((m) => m.label)).toEqual(["Walk me through it", "Skip this one"]);
  });

  it("draws one group with no hairline when there are no places", () => {
    expect(chipGroups([chip("Skip this one", "here")])).toEqual([
      { name: "This problem", moves: [chip("Skip this one", "here")], after: false },
    ]);
  });
});
