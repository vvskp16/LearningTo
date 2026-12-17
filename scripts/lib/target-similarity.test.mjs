// Run with: node --test scripts/lib/target-similarity.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { targetSimilarity } from "./target-similarity.mjs";

// A dark 16:9 scene with a warm "trunk" on the left and a bright "card" on the right.
function scene(width, height, { mirror = false, trunk = [120, 80, 50] } = {}) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x0 = 0; x0 < width; x0++) {
      const x = mirror ? width - 1 - x0 : x0;
      const i = (y * width + x0) * 4;
      let c = [14, 26, 36];
      if (x > width * 0.3 && x < width * 0.4 && y > height * 0.2) c = trunk;
      if (x > width * 0.7 && x < width * 0.95 && y > height * 0.1 && y < height * 0.5) c = [220, 230, 235];
      data.set([...c, 255], i);
    }
  return { width, height, data };
}

test("an image matches itself", () => {
  const a = scene(384, 216);
  assert.equal(targetSimilarity(a, a).score, 100);
});

test("the same scene at another size and aspect still matches closely", () => {
  const s = targetSimilarity(scene(384, 216), scene(640, 360)).score;
  assert.ok(s > 95, `score ${s}`);
});

test("a mirrored layout scores well below a matching one", () => {
  const a = scene(384, 216);
  const s = targetSimilarity(a, scene(384, 216, { mirror: true })).score;
  assert.ok(s < 80, `score ${s}`);
});

test("a different colour for the same shapes lowers the score", () => {
  const a = scene(384, 216);
  const s = targetSimilarity(a, scene(384, 216, { trunk: [40, 160, 200] })).score;
  assert.ok(s < 100 && s > 60, `score ${s}`);
});

test("a blank screen scores low", () => {
  const blank = { width: 384, height: 216, data: new Uint8ClampedArray(384 * 216 * 4).fill(255) };
  const s = targetSimilarity(scene(384, 216), blank).score;
  assert.ok(s < 30, `score ${s}`);
});
