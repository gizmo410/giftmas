import { createHash, timingSafeEqual } from "crypto";
import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import { Random } from "meteor/random";
import { pickGiftee } from "/imports/api/draw";
import { Parties } from "/imports/api/parties";
import { Participants } from "/imports/api/participants";
import { cleanPartyName, cleanPersonName, nameKey } from "/imports/api/validate";
import { Assignments } from "./assignments";

function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function tokenMatches(token, storedHash) {
  if (typeof token !== "string" || typeof storedHash !== "string" || storedHash.length !== 64) {
    return false;
  }
  const actual = createHash("sha256").update(token, "utf8").digest();
  const expected = Buffer.from(storedHash, "hex");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(actual, expected);
}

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
  const party = await Parties.findOneAsync({ shareToken });
  if (!party) throw new Meteor.Error("party-not-found");
  return party;
}

async function insertParticipant(party, name) {
  const cleaned = cleanPersonName(name);
  if (!cleaned) throw new Meteor.Error("name-required");
  try {
    return await Participants.insertAsync({
      partyId: party._id,
      ownerId: party.ownerId,
      shareToken: party.shareToken,
      name: cleaned,
      nameKey: nameKey(cleaned),
      hasDrawn: false,
      createdAt: new Date(),
    });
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

  const claimToken = Random.secret();
  try {
    await Assignments.insertAsync({
      partyId: party._id,
      participantId,
      gifteeId,
      claimTokenHash: hashToken(claimToken),
      drawnAt: new Date(),
    });
  } catch (error) {
    await Participants.updateAsync(
      { _id: participantId },
      { $set: { hasDrawn: false } },
    );
    throw error;
  }

  const giftee = participants.find((person) => person._id === gifteeId);
  return { gifteeName: giftee.name, claimToken };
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
    await Participants.updateAsync(
      { _id: participantId },
      { $set: { hasDrawn: false } },
    );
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

  async "participants.draw"(shareToken, participantId) {
    check(shareToken, String);
    check(participantId, String);
    const party = await partyByToken(shareToken);
    const participant = await Participants.findOneAsync({
      _id: participantId,
      partyId: party._id,
    });
    if (!participant) throw new Meteor.Error("participant-not-found");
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

  async "participants.reveal"(shareToken, participantId, claimToken) {
    check(shareToken, String);
    check(participantId, String);
    check(claimToken, String);
    const party = await partyByToken(shareToken);
    const assignment = await Assignments.findOneAsync({
      partyId: party._id,
      participantId,
    });
    if (!assignment) throw new Meteor.Error("not-drawn");
    if (!tokenMatches(claimToken.trim(), assignment.claimTokenHash)) {
      throw new Meteor.Error("invalid-token");
    }
    const giftee = await Participants.findOneAsync({ _id: assignment.gifteeId });
    if (!giftee) throw new Meteor.Error("participant-not-found");
    return { gifteeName: giftee.name };
  },
});
