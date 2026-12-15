import { describe, expect, it } from "vitest";

import { initials, summarizePatch, truncate } from "./ui";

describe("ui helpers", () => {
  it("builds initials for Chinese and Latin names", () => {
    expect(initials("林知远")).toBe("林知");
    expect(initials("Ada Lovelace")).toBe("AL");
  });

  it("summarizes a unified diff", () => {
    const patch = [
      "--- a/src/calculator.js",
      "+++ b/src/calculator.js",
      "@@ -1,3 +1,3 @@",
      " export function add(a, b) {",
      "-  return a - b;",
      "+  return a + b;",
      " }",
    ].join("\n");
    const summary = summarizePatch(patch);
    expect(summary.files).toEqual(["src/calculator.js"]);
    expect(summary.additions).toBe(1);
    expect(summary.deletions).toBe(1);
  });

  it("truncates long text", () => {
    expect(truncate("a".repeat(30), 10)).toHaveLength(10);
  });
});
