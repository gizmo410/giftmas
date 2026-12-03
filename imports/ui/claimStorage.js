function accessKey(participantId) {
  return `giftmas.access.${participantId}`;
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
    // Private browsing can reject storage. The code is still on screen.
  }
}

export function readAccess(participantId) {
  return read(accessKey(participantId));
}

export function writeAccess(participantId, token) {
  write(accessKey(participantId), token);
}

export function readLast(shareToken) {
  return read(lastKey(shareToken));
}

export function writeLast(shareToken, participantId) {
  write(lastKey(shareToken), participantId);
}
