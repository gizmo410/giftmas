export function mainNavLinks({ loggedIn, pathname }) {
  if (!loggedIn) return [];
  return [
    { to: "/", labelKey: "nav.parties", current: pathname === "/" },
    { to: "/wishlist", labelKey: "nav.wishlist", current: pathname === "/wishlist" },
  ];
}
