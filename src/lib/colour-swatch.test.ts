import assert from "node:assert/strict";
import { test } from "node:test";

import { colourSwatch } from "./colour-swatch";

test("common colour names get their own colour, in any case and spelling", () => {
  assert.equal(colourSwatch("Gray"), "#8f8f8f");
  assert.equal(colourSwatch("grey"), "#8f8f8f");
  assert.equal(colourSwatch("NAVY"), "#1f2f55");
});

test("the rug palettes keep their own colours", () => {
  assert.equal(colourSwatch("Charcoal"), "#3a342e");
  assert.equal(colourSwatch("Ivory"), "#efe6d7");
});

test("the first known word of a longer name wins", () => {
  assert.equal(colourSwatch("Navy Blue"), "#1f2f55");
  assert.equal(colourSwatch("Light Gray"), "#8f8f8f");
  assert.equal(colourSwatch("Charcoal / Ivory"), "#3a342e");
  assert.equal(colourSwatch("Off-white"), "#f5f1e8");
});

test("multicolour is a colour wheel, and unknown names get no dot", () => {
  assert.match(colourSwatch("Multicolour") ?? "", /^conic-gradient/);
  assert.equal(colourSwatch("Zebra"), null);
  assert.equal(colourSwatch(""), null);
});
