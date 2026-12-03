import { createHash, timingSafeEqual } from "crypto";

const ACCESS_TOKEN_MAX = 256;
const DUMMY_HASH = "0".repeat(64);

export function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function tokenMatches(token, storedHash) {
  const hash =
    typeof storedHash === "string" && /^[0-9a-f]{64}$/.test(storedHash) ? storedHash : DUMMY_HASH;
  if (typeof token !== "string" || token.length === 0 || token.length > ACCESS_TOKEN_MAX) {
    return false;
  }

  const actual = createHash("sha256").update(token, "utf8").digest();
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(actual, expected) && hash === storedHash;
}
