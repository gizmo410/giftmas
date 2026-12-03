const PARTY_NAME_MAX = 60;
const PERSON_NAME_MAX = 40;
const SHARE_TOKEN_MAX = 128;

export function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (!cleaned || cleaned.length > maxLength) return "";
  return cleaned;
}

export function cleanPartyName(value) {
  return cleanText(value, PARTY_NAME_MAX);
}

export function cleanPersonName(value) {
  return cleanText(value, PERSON_NAME_MAX);
}

export function nameKey(name) {
  return name.toLocaleLowerCase();
}

export function cleanEmail(value) {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase();
}

export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function isShareToken(value) {
  return typeof value === "string" && value.length > 0 && value.length <= SHARE_TOKEN_MAX;
}
