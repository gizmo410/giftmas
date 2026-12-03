import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import { Random } from "meteor/random";
import { pickGiftee } from "/imports/api/draw";
import { Parties } from "/imports/api/parties";
import { Participants } from "/imports/api/participants";
import { accessTokenMatches, createAccessCode, hashToken } from "/imports/api/tokens";
import { cleanPartyName, cleanPersonName, isShareToken, nameKey } from "/imports/api/validate";
import { Assignments } from "./assignments";

function isDuplicateKey(error) {
  if (!error) return false;
  if (error.code === 11000 || error.cause?.code === 11000) return true;
  const message = `${error.errmsg || ""} ${error.message || ""} ${error.cause?.message || ""}`;
  return message.includes("E11000");
}

async function requireOwnedParty(userId, partyId) {
  if (!userId) throw new Meteor.Error("not-authorized");
  const party = await Parties.findOneAsync({ _id: partyId });
  if (!party) throw new Meteor.Error("party-not-found");
  if (party.ownerId !== userId) throw new Meteor.Error("not-authorized");
  return party;
}

async function partyByToken(shareToken) {
  if (!isShareToken(shareToken)) throw new Meteor.Error("party-not-found");
  const party = await Parties.findOneAsync({ shareToken });
  if (!party) throw new Meteor.Error("party-not-found");
  return party;
}

async function requireAccess(party, participantId, accessToken) {
  const participant = await Participants.findOneAsync({
    _id: participantId,
    partyId: party._id,
  });
  if (!participant) throw new Meteor.Error("participant-not-found");
  if (!accessTokenMatches(accessToken, participant.accessTokenHash)) {
    throw new Meteor.Error("invalid-token");
  }
  return participant;
}

async function issueAccessCode(partyId) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const accessToken = createAccessCode();
    const accessTokenHash = hashToken(accessToken);
    const clash = await Participants.findOneAsync({ partyId, accessTokenHash });
    if (!clash) return { accessToken, accessTokenHash };
  }
  throw new Meteor.Error("code-unavailable");
}

async function insertParticipant(party, name) {
  const cleaned = cleanPersonName(name);
  if (!cleaned) throw new Meteor.Error("name-required");
  const { accessToken, accessTokenHash } = await issueAccessCode(party._id);
  try {
    const participantId = await Participants.insertAsync({
      partyId: party._id,
      ownerId: party.ownerId,
      shareToken: party.shareToken,
      name: cleaned,
      nameKey: nameKey(cleaned),
      accessTokenHash,
      hasDrawn: false,
      createdAt: new Date(),
    });
    return { participantId, accessToken };
  } catch (error) {
    if (isDuplicateKey(error)) throw new Meteor.Error("name-taken");
    throw error;
  }
}

async function drawOnce(party, participantId) {
  const existing = await Assignments.findOneAsync({
    partyId: party._id,
    participantId,
  });
  if (existing) throw new Meteor.Error("already-drawn");

  const participants = await Participants.find({ partyId: party._id }).fetchAsync();
  const participant = participants.find((person) => person._id === participantId);
  if (!participant) throw new Meteor.Error("participant-not-found");

  const assignments = await Assignments.find({ partyId: party._id }).fetchAsync();
  const gifteeId = pickGiftee({
    participantIds: participants.map((person) => person._id),
    assignments: assignments.map((assignment) => ({
      participantId: assignment.participantId,
      gifteeId: assignment.gifteeId,
    })),
    drawerId: participantId,
  });
  if (!gifteeId) throw new Meteor.Error("draw-blocked");

  const claimed = await Participants.updateAsync(
    { _id: participantId, hasDrawn: false },
    { $set: { hasDrawn: true } },
  );
  if (!claimed) throw new Meteor.Error("already-drawn");

  try {
    await Assignments.insertAsync({
      partyId: party._id,
      participantId,
      gifteeId,
      drawnAt: new Date(),
    });
  } catch (error) {
    await Participants.updateAsync({ _id: participantId }, { $set: { hasDrawn: false } });
    throw error;
  }

  const giftee = participants.find((person) => person._id === gifteeId);
  return { gifteeName: giftee.name };
}

Meteor.methods({
  async "parties.create"(name) {
    check(name, String);
    if (!this.userId) throw new Meteor.Error("not-authorized");
    const cleaned = cleanPartyName(name);
    if (!cleaned) throw new Meteor.Error("party-name-required");
    return Parties.insertAsync({
      name: cleaned,
      ownerId: this.userId,
      shareToken: Random.secret(24),
      createdAt: new Date(),
    });
  },

  async "parties.addParticipant"(partyId, name) {
    check(partyId, String);
    check(name, String);
    const party = await requireOwnedParty(this.userId, partyId);
    return insertParticipant(party, name);
  },

  async "parties.removeParticipant"(partyId, participantId) {
    check(partyId, String);
    check(participantId, String);
    await requireOwnedParty(this.userId, partyId);
    const participant = await Participants.findOneAsync({ _id: participantId, partyId });
    if (!participant) throw new Meteor.Error("participant-not-found");
    const involved = await Assignments.findOneAsync({
      partyId,
      $or: [{ participantId }, { gifteeId: participantId }],
    });
    if (participant.hasDrawn || involved) throw new Meteor.Error("in-draw");
    await Participants.removeAsync({ _id: participantId, partyId });
  },

  async "parties.resetDraw"(partyId, participantId) {
    check(partyId, String);
    check(participantId, String);
    await requireOwnedParty(this.userId, partyId);
    const participant = await Participants.findOneAsync({ _id: participantId, partyId });
    if (!participant) throw new Meteor.Error("participant-not-found");
    const assignment = await Assignments.findOneAsync({ partyId, participantId });
    if (!assignment && !participant.hasDrawn) throw new Meteor.Error("not-drawn");
    if (assignment) await Assignments.removeAsync({ _id: assignment._id });
    await Participants.updateAsync({ _id: participantId }, { $set: { hasDrawn: false } });
  },

  async "parties.resetAllDraws"(partyId) {
    check(partyId, String);
    await requireOwnedParty(this.userId, partyId);
    const drawn = await Participants.find({ partyId, hasDrawn: true }).countAsync();
    const assignments = await Assignments.find({ partyId }).countAsync();
    if (!drawn && !assignments) throw new Meteor.Error("not-drawn");
    await Assignments.removeAsync({ partyId });
    await Participants.updateAsync(
      { partyId, hasDrawn: true },
      { $set: { hasDrawn: false } },
      { multi: true },
    );
  },

  async "parties.rotateAccessCode"(partyId, participantId) {
    check(partyId, String);
    check(participantId, String);
    await requireOwnedParty(this.userId, partyId);
    const participant = await Participants.findOneAsync({ _id: participantId, partyId });
    if (!participant) throw new Meteor.Error("participant-not-found");
    const { accessToken, accessTokenHash } = await issueAccessCode(partyId);
    await Participants.updateAsync({ _id: participantId, partyId }, { $set: { accessTokenHash } });
    return { accessToken };
  },

  async "parties.delete"(partyId) {
    check(partyId, String);
    await requireOwnedParty(this.userId, partyId);
    await Assignments.removeAsync({ partyId });
    await Participants.removeAsync({ partyId });
    await Parties.removeAsync({ _id: partyId });
  },

  async "participants.join"(shareToken, name) {
    check(shareToken, String);
    check(name, String);
    const party = await partyByToken(shareToken);
    return insertParticipant(party, name);
  },

  async "participants.unlock"(shareToken, participantId, accessToken) {
    check(shareToken, String);
    check(participantId, String);
    check(accessToken, String);
    const party = await partyByToken(shareToken);
    const participant = await requireAccess(party, participantId, accessToken);
    return { hasDrawn: Boolean(participant.hasDrawn) };
  },

  async "participants.draw"(shareToken, participantId, accessToken) {
    check(shareToken, String);
    check(participantId, String);
    check(accessToken, String);
    const party = await partyByToken(shareToken);
    await requireAccess(party, participantId, accessToken);
    let lastError = null;
    for (let attempt = 0; attempt < 4; attempt += 1) {
      try {
        return await drawOnce(party, participantId);
      } catch (error) {
        if (!isDuplicateKey(error)) throw error;
        lastError = error;
      }
    }
    if (isDuplicateKey(lastError)) throw new Meteor.Error("draw-blocked");
    throw lastError;
  },

  async "participants.reveal"(shareToken, participantId, accessToken) {
    check(shareToken, String);
    check(participantId, String);
    check(accessToken, String);
    const party = await partyByToken(shareToken);
    await requireAccess(party, participantId, accessToken);
    const assignment = await Assignments.findOneAsync({
      partyId: party._id,
      participantId,
    });
    if (!assignment) throw new Meteor.Error("not-drawn");
    const giftee = await Participants.findOneAsync({
      _id: assignment.gifteeId,
      partyId: party._id,
    });
    if (!giftee) throw new Meteor.Error("participant-not-found");
    return { gifteeName: giftee.name };
  },
});
