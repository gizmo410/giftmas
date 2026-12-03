import assert from "assert";
import { hashToken, tokenMatches } from "./tokens";

describe("tokenMatches", function () {
  it("accepts the token that produced the hash", function () {
    const token = "private-code";
    assert.strictEqual(tokenMatches(token, hashToken(token)), true);
  });

  it("rejects a different token", function () {
    assert.strictEqual(tokenMatches("other", hashToken("private-code")), false);
  });

  it("rejects a missing, empty, or oversized token", function () {
    const hash = hashToken("private-code");
    assert.strictEqual(tokenMatches("", hash), false);
    assert.strictEqual(tokenMatches("x".repeat(257), hash), false);
    assert.strictEqual(tokenMatches(null, hash), false);
  });

  it("rejects a stored value that is not a hash", function () {
    assert.strictEqual(tokenMatches("private-code", "not-a-hash"), false);
    assert.strictEqual(tokenMatches("private-code", undefined), false);
  });
});
