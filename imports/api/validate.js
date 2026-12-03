const PARTY_NAME_MAX = 60;
const PERSON_NAME_MAX = 40;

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
