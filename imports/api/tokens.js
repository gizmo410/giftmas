import { createHash, randomInt, timingSafeEqual } from "crypto";

const ACCESS_TOKEN_MAX = 256;
const ACCESS_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const ACCESS_CODE_LENGTH = 6;
const ACCESS_CODE_PATTERN = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/;
const DUMMY_HASH = "0".repeat(64);

export function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function createAccessCode() {
  let code = "";
  for (let index = 0; index < ACCESS_CODE_LENGTH; index += 1) {
    code += ACCESS_CODE_ALPHABET[randomInt(ACCESS_CODE_ALPHABET.length)];
  }
  return code;
}

export function accessTokenCandidates(raw) {
  if (typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > ACCESS_TOKEN_MAX) return [];

  const candidates = [trimmed];
  const compact = trimmed.replace(/[\s-]/g, "").toUpperCase();
  if (compact !== trimmed && ACCESS_CODE_PATTERN.test(compact)) candidates.push(compact);
  return candidates;
}

export function accessTokenMatches(raw, storedHash) {
  return accessTokenCandidates(raw).some((token) => tokenMatches(token, storedHash));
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
