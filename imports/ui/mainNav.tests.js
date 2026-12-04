import assert from "assert";
import { mainNavLinks } from "./mainNav";

describe("mainNavLinks", function () {
  it("marks Parties current on the home screen", function () {
    assert.deepStrictEqual(mainNavLinks({ loggedIn: true, pathname: "/" }), [
      { to: "/", labelKey: "nav.parties", current: true },
      { to: "/wishlist", labelKey: "nav.wishlist", current: false },
    ]);
  });

  it("marks Wishlist current on the wishlist screen", function () {
    assert.deepStrictEqual(mainNavLinks({ loggedIn: true, pathname: "/wishlist" }), [
      { to: "/", labelKey: "nav.parties", current: false },
      { to: "/wishlist", labelKey: "nav.wishlist", current: true },
    ]);
  });

  it("returns no links when logged out", function () {
    assert.deepStrictEqual(mainNavLinks({ loggedIn: false, pathname: "/" }), []);
    assert.deepStrictEqual(mainNavLinks({ loggedIn: false, pathname: "/wishlist" }), []);
  });

  it("leaves both links inactive on a party or join path", function () {
    for (const pathname of ["/party/abc", "/p/token"]) {
      const links = mainNavLinks({ loggedIn: true, pathname });
      assert.strictEqual(links.length, 2);
      assert.deepStrictEqual(
        links.map((link) => link.current),
        [false, false],
      );
    }
  });
});
