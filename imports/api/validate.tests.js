import assert from "assert";
import { cleanPartyName, cleanPersonName, isEmail, isShareToken, nameKey } from "./validate";

describe("validate", function () {
  it("trims and collapses a party name", function () {
    assert.strictEqual(cleanPartyName("  Family   Christmas  "), "Family Christmas");
  });

  it("rejects a party name that is empty or too long", function () {
    assert.strictEqual(cleanPartyName("   "), "");
    assert.strictEqual(cleanPartyName("x".repeat(61)), "");
    assert.strictEqual(cleanPartyName(null), "");
  });

  it("accepts a person name at the limit", function () {
    const name = "n".repeat(40);
    assert.strictEqual(cleanPersonName(`  ${name}  `), name);
  });

  it("builds a case-insensitive name key", function () {
    assert.strictEqual(nameKey("Ada"), "ada");
  });

  it("checks an email shape", function () {
    assert.strictEqual(isEmail("ada@example.com"), true);
    assert.strictEqual(isEmail("ada.example.com"), false);
    assert.strictEqual(isEmail("ada@example"), false);
  });

  it("accepts a share token only inside the length cap", function () {
    assert.strictEqual(isShareToken("abc"), true);
    assert.strictEqual(isShareToken(""), false);
    assert.strictEqual(isShareToken("x".repeat(129)), false);
    assert.strictEqual(isShareToken(12), false);
  });
});
