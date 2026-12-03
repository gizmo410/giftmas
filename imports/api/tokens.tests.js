import assert from "assert";
import { accessTokenMatches, createAccessCode, hashToken, tokenMatches } from "./tokens";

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

describe("createAccessCode", function () {
  it("returns a 6-character code from the typeable alphabet", function () {
    for (let index = 0; index < 20; index += 1) {
      assert.match(createAccessCode(), /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    }
  });
});

describe("accessTokenMatches", function () {
  it("accepts a short code typed in another case or with spaces and hyphens", function () {
    const hash = hashToken("K7NP4Q");
    assert.strictEqual(accessTokenMatches("k7np4q", hash), true);
    assert.strictEqual(accessTokenMatches("k7np-4q", hash), true);
    assert.strictEqual(accessTokenMatches(" k7 np4q ", hash), true);
  });

  it("rejects a different short code", function () {
    assert.strictEqual(accessTokenMatches("K7NP4R", hashToken("K7NP4Q")), false);
    assert.strictEqual(accessTokenMatches("", hashToken("K7NP4Q")), false);
    assert.strictEqual(accessTokenMatches("   ", hashToken("K7NP4Q")), false);
  });

  it("keeps a long code case-sensitive", function () {
    const token = "abC+def/12secret";
    const hash = hashToken(token);
    assert.strictEqual(accessTokenMatches(token, hash), true);
    assert.strictEqual(accessTokenMatches(token.toUpperCase(), hash), false);
  });
});
