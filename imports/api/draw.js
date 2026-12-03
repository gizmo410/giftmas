// Sequential Secret Santa: a person may only draw someone else, and only when
// the people still waiting can still all be matched afterwards.

function hasPerfectMatching(givers, giftees) {
  if (givers.length !== giftees.length) return false;
  if (givers.length === 0) return true;

  const gifteeIndex = new Map(giftees.map((id, index) => [id, index]));
  const adjacency = givers.map((giver) =>
    giftees.filter((giftee) => giftee !== giver),
  );
  const matchToGiver = new Array(giftees.length).fill(-1);

  function visit(giverIndex, seen) {
    for (const gifteeId of adjacency[giverIndex]) {
      const gifteeAt = gifteeIndex.get(gifteeId);
      if (seen[gifteeAt]) continue;
      seen[gifteeAt] = true;
      const matchedGiver = matchToGiver[gifteeAt];
      if (matchedGiver === -1 || visit(matchedGiver, seen)) {
        matchToGiver[gifteeAt] = giverIndex;
        return true;
      }
    }
    return false;
  }

  for (let giverIndex = 0; giverIndex < givers.length; giverIndex += 1) {
    if (!visit(giverIndex, new Array(giftees.length).fill(false))) {
      return false;
    }
  }
  return true;
}

export function pickGiftee({
  participantIds,
  assignments = [],
  drawerId,
  random = Math.random,
}) {
  const ids = [...new Set(participantIds)];
  if (!ids.includes(drawerId)) return null;

  const known = new Set(ids);
  const assignmentList = assignments.filter(
    (assignment) =>
      known.has(assignment.participantId) && known.has(assignment.gifteeId),
  );
  if (assignmentList.some((assignment) => assignment.participantId === drawerId)) {
    return null;
  }

  const takenGiftees = new Set(assignmentList.map((assignment) => assignment.gifteeId));
  const drawnGivers = new Set(
    assignmentList.map((assignment) => assignment.participantId),
  );
  const others = ids.filter((id) => id !== drawerId && !drawnGivers.has(id));
  const availableGiftees = ids.filter((id) => !takenGiftees.has(id));

  const candidates = availableGiftees
    .filter((gifteeId) => gifteeId !== drawerId)
    .filter((gifteeId) =>
      hasPerfectMatching(
        others,
        availableGiftees.filter((id) => id !== gifteeId),
      ),
    )
    .sort();

  if (candidates.length === 0) return null;

  const roll = random();
  const scaled = Number.isFinite(roll) ? roll : 0;
  const index = Math.min(
    candidates.length - 1,
    Math.max(0, Math.floor(scaled * candidates.length)),
  );
  return candidates[index];
}
