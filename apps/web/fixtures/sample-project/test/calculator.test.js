import test from "node:test";
import assert from "node:assert/strict";

import { add, subtract, multiply } from "../src/calculator.js";

test("add returns the sum", () => {
  assert.equal(add(2, 3), 5);
  assert.equal(add(-1, 1), 0);
});

test("subtract returns the difference", () => {
  assert.equal(subtract(5, 2), 3);
  assert.equal(subtract(2, 5), -3);
});

test("multiply returns the product", () => {
  assert.equal(multiply(3, 4), 12);
  assert.equal(multiply(-2, 5), -10);
});
