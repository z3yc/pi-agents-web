import { describe, expect, it } from "vitest";

import { hashPassword, hashToken, verifyPassword } from "./crypto";

describe("password hashing", () => {
  it("verifies the correct password and rejects a wrong one", () => {
    const hash = hashPassword("demo1234");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("demo1234", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("uses a unique salt per hash", () => {
    expect(hashPassword("demo1234")).not.toBe(hashPassword("demo1234"));
  });

  it("hashes session tokens deterministically", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).not.toBe("abc");
  });
});
