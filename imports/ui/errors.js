const CODES = new Set([
  "not-authorized",
  "party-not-found",
  "name-required",
  "name-taken",
  "party-name-required",
  "participant-not-found",
  "already-drawn",
  "not-drawn",
  "draw-blocked",
  "invalid-token",
  "in-draw",
  "code-unavailable",
  "invalid-login",
  "account-exists",
  "weak-password",
  "invalid-email",
  "already-member",
  "title-required",
  "invalid-description",
  "invalid-url",
  "invalid-price",
  "item-not-found",
]);

export function messageFor(error, t) {
  if (!error) return "";
  const code = typeof error.error === "string" ? error.error : "";
  if (CODES.has(code)) return t(`errors.${code}`);

  const reason = `${error.reason || ""} ${error.message || ""}`;
  if (/email already exists/i.test(reason)) return t("errors.account-exists");
  if (/user not found|incorrect password/i.test(reason)) return t("errors.invalid-login");
  if (/need to set a username or email|invalid email/i.test(reason)) {
    return t("errors.invalid-email");
  }
  return t("errors.generic");
}
