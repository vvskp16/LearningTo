import { describe, expect, it } from "vitest";
import { layoutLabels, overlap, type Rect } from "./treeLayout";

const safe: Rect = { x0: 0, y0: 0, x1: 800, y1: 600 };

describe("layoutLabels", () => {
  it("keeps neighbouring labels apart by choosing sides", () => {
    const plants = [
      { id: "a", x: 300, y: 300, r: 28, textW: 160, textH: 40, prefer: 1 as const },
      { id: "b", x: 520, y: 310, r: 28, textW: 160, textH: 40, prefer: 1 as const },
    ];
    const out = layoutLabels({ plants, areas: [], obstacles: [], safe });
    const rect = (p: (typeof plants)[number]) => {
      const { place, dy } = out.plants.get(p.id)!;
      const x0 = place === "right" ? p.x + p.r + 8 : p.x - p.r - 8 - p.textW;
      return { x0, y0: p.y + dy - 20, x1: x0 + p.textW, y1: p.y + dy + 20 };
    };
    expect(overlap(rect(plants[0]), rect(plants[1]))).toBe(0);
  });

  it("keeps a label inside the safe area, flipping away from the edge", () => {
    const p = { id: "a", x: 760, y: 300, r: 28, textW: 160, textH: 40, prefer: 1 as const };
    expect(layoutLabels({ plants: [p], areas: [], obstacles: [], safe }).plants.get("a")!.place).toBe("left");
  });

  it("moves a group name off a plant and out from under the top bar", () => {
    const plants = [{ id: "p", x: 400, y: 200, r: 30, textW: 0, textH: 0, prefer: 1 as const }];
    const areas = [{ id: "g", x: 400, y: 10, w: 200, h: 50 }];
    const out = layoutLabels({ plants, areas, obstacles: [], safe });
    expect(out.areas.get("g")!.y).toBeGreaterThanOrEqual(25);
  });
});
