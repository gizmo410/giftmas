import assert from "assert";
import { authModeFromSearch } from "./authMode";

describe("authModeFromSearch", function () {
  it("opens login when the login query is present", function () {
    assert.strictEqual(authModeFromSearch("?login"), "login");
    assert.strictEqual(authModeFromSearch("login"), "login");
  });

  it("stays on register without the login query", function () {
    assert.strictEqual(authModeFromSearch(""), "register");
    assert.strictEqual(authModeFromSearch("?register"), "register");
    assert.strictEqual(authModeFromSearch(null), "register");
  });
});
