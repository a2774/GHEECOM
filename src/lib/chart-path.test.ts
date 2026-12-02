import assert from "node:assert/strict";
import { test } from "node:test";

import { smoothPath } from "./chart-path";

/** Every y value used in the path, points and control points alike. */
function yValues(path: string) {
  return [...path.matchAll(/(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map((match) => Number(match[2]));
}

test("a flat run at zero stays at zero, with no dip below it", () => {
  // SVG y grows downwards: 200 is the zero line, 50 a peak.
  const xs = [0, 10, 20, 30, 40, 50];
  const ys = [200, 200, 200, 50, 200, 200];
  const path = smoothPath(xs, ys);
  assert.ok(path.startsWith("M0.0,200.0 C"));
  for (const y of yValues(path)) assert.ok(y <= 200 && y >= 50, `control point at ${y} leaves the data range`);
});

test("short series are straight lines, and an empty one is nothing", () => {
  assert.equal(smoothPath([0, 10], [5, 7]), "M0.0,5.0 L10.0,7.0");
  assert.equal(smoothPath([], []), "");
});
