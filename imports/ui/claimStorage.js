function claimKey(participantId) {
  return `giftmas.claim.${participantId}`;
}

function lastKey(shareToken) {
  return `giftmas.last.${shareToken}`;
}

function read(key) {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private browsing can reject storage. The recovery code is still on screen.
  }
}

export function readClaim(participantId) {
  return read(claimKey(participantId));
}

export function writeClaim(participantId, token) {
  write(claimKey(participantId), token);
}

export function readLast(shareToken) {
  return read(lastKey(shareToken));
}

export function writeLast(shareToken, participantId) {
  write(lastKey(shareToken), participantId);
}
