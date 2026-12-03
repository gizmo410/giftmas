import assert from "assert";
import { createHash } from "crypto";
import { Accounts } from "meteor/accounts-base";
import { DDP } from "meteor/ddp-client";
import { Meteor } from "meteor/meteor";
import { Random } from "meteor/random";
import { Parties } from "/imports/api/parties";
import { Participants } from "/imports/api/participants";
import { Assignments } from "/server/assignments";
import { participantFields } from "/server/publish";

const userIds = [];
const owners = new Map();
const sessions = new Map();
const connections = [];

function passwordDigest(password) {
  return {
    digest: createHash("sha256").update(password, "utf8").digest("hex"),
    algorithm: "sha-256",
  };
}

function openConnection() {
  const connection = DDP.connect(Meteor.absoluteUrl());
  connections.push(connection);
  return connection;
}

async function login(email, password) {
  const connection = openConnection();
  await connection.callAsync("login", {
    user: { email },
    password: passwordDigest(password),
  });
  return connection;
}

async function sessionFor(userId) {
  if (!userId) return openConnection();
  const existing = sessions.get(userId);
  if (existing) return existing;
  const owner = owners.get(userId);
  const connection = await login(owner.email, owner.password);
  sessions.set(userId, connection);
  return connection;
}

async function call(name, userId, args) {
  const connection = await sessionFor(userId);
  return connection.callAsync(name, ...args);
}

async function errorCode(fn) {
  try {
    await fn();
  } catch (error) {
    return error.error;
  }
  assert.fail("expected the call to fail");
}

async function createOwner() {
  const email = `${Random.id()}@giftmas.test`;
  const password = "password1";
  const userId = await Accounts.createUserAsync({ email, password });
  userIds.push(userId);
  owners.set(userId, { email, password });
  return userId;
}

async function removeOwned(userId) {
  const parties = await Parties.find({ ownerId: userId }).fetchAsync();
  const partyIds = parties.map((party) => party._id);
  if (partyIds.length > 0) {
    await Assignments.removeAsync({ partyId: { $in: partyIds } });
    await Participants.removeAsync({ ownerId: userId });
    await Parties.removeAsync({ ownerId: userId });
  }
  await Meteor.users.removeAsync({ _id: userId });
}

const testEmail = /@(giftmas\.test|example\.com)$/i;

async function removeTestAccounts() {
  const users = await Meteor.users
    .find({ "emails.address": testEmail }, { fields: { _id: 1 } })
    .fetchAsync();
  for (const user of users) {
    await removeOwned(user._id);
  }
}

describe("party methods", function () {
  afterEach(async function () {
    sessions.clear();
    owners.clear();
    while (connections.length > 0) connections.pop().disconnect();
    const ids = userIds.splice(0);
    for (const userId of ids) {
      await removeOwned(userId);
    }
  });

  after(async function () {
    await removeTestAccounts();
  });

  it("keeps access hashes and assignments out of publications", function () {
    assert.deepStrictEqual(Object.keys(participantFields).sort(), [
      "createdAt",
      "hasDrawn",
      "name",
      "partyId",
    ]);
  });

  it("lets the owner create a party and refuses everyone else", async function () {
    const ownerId = await createOwner();
    const strangerId = await createOwner();
    assert.strictEqual(
      await errorCode(() => call("parties.create", null, ["Tree"])),
      "not-authorized",
    );
    assert.strictEqual(
      await errorCode(() => call("parties.create", ownerId, ["   "])),
      "party-name-required",
    );

    const partyId = await call("parties.create", ownerId, ["  Family   tree "]);
    const party = await Parties.findOneAsync(partyId);
    assert.strictEqual(party.name, "Family tree");
    assert.strictEqual(party.ownerId, ownerId);

    assert.strictEqual(
      await errorCode(() => call("parties.addParticipant", strangerId, [partyId, "Ada"])),
      "not-authorized",
    );
    assert.strictEqual(
      await errorCode(() => call("parties.delete", strangerId, [partyId])),
      "not-authorized",
    );
  });

  it("returns one private code and rejects a duplicate name", async function () {
    const ownerId = await createOwner();
    const partyId = await call("parties.create", ownerId, ["Tree"]);
    const added = await call("parties.addParticipant", ownerId, [partyId, " Ada "]);
    assert.ok(added.participantId);
    assert.ok(added.accessToken);
    const stored = await Participants.findOneAsync(added.participantId);
    assert.strictEqual(stored.name, "Ada");
    assert.strictEqual(stored.accessToken, undefined);
    assert.notStrictEqual(stored.accessTokenHash, added.accessToken);

    assert.strictEqual(
      await errorCode(() => call("parties.addParticipant", ownerId, [partyId, "ada"])),
      "name-taken",
    );

    const party = await Parties.findOneAsync(partyId);
    const joined = await call("participants.join", null, [party.shareToken, "Bea"]);
    const unlocked = await call("participants.unlock", null, [
      party.shareToken,
      joined.participantId,
      joined.accessToken,
    ]);
    assert.deepStrictEqual(unlocked, { hasDrawn: false });
    assert.strictEqual(
      await errorCode(() =>
        call("participants.unlock", null, [
          party.shareToken,
          joined.participantId,
          added.accessToken,
        ]),
      ),
      "invalid-token",
    );
    assert.strictEqual(
      await errorCode(() =>
        call("participants.unlock", null, [
          "x".repeat(200),
          joined.participantId,
          joined.accessToken,
        ]),
      ),
      "party-not-found",
    );
  });

  it("draws and reveals only with that person's code", async function () {
    const ownerId = await createOwner();
    const partyId = await call("parties.create", ownerId, ["Tree"]);
    const ada = await call("parties.addParticipant", ownerId, [partyId, "Ada"]);
    const bea = await call("parties.addParticipant", ownerId, [partyId, "Bea"]);
    const party = await Parties.findOneAsync(partyId);

    assert.strictEqual(
      await errorCode(() =>
        call("participants.draw", null, [party.shareToken, ada.participantId, ""]),
      ),
      "invalid-token",
    );
    assert.strictEqual(
      await errorCode(() =>
        call("participants.draw", null, [party.shareToken, ada.participantId, bea.accessToken]),
      ),
      "invalid-token",
    );

    const drawn = await call("participants.draw", null, [
      party.shareToken,
      ada.participantId,
      ada.accessToken,
    ]);
    assert.strictEqual(drawn.gifteeName, "Bea");
    assert.strictEqual(drawn.claimToken, undefined);
    assert.strictEqual(
      await errorCode(() =>
        call("participants.draw", null, [party.shareToken, ada.participantId, ada.accessToken]),
      ),
      "already-drawn",
    );

    const revealed = await call("participants.reveal", null, [
      party.shareToken,
      ada.participantId,
      ada.accessToken,
    ]);
    assert.deepStrictEqual(revealed, { gifteeName: "Bea" });
    assert.strictEqual(
      await errorCode(() =>
        call("participants.reveal", null, [party.shareToken, ada.participantId, "nope"]),
      ),
      "invalid-token",
    );
    assert.strictEqual(
      await errorCode(() =>
        call("parties.removeParticipant", ownerId, [partyId, ada.participantId]),
      ),
      "in-draw",
    );

    await call("parties.resetDraw", ownerId, [partyId, ada.participantId]);
    const redraw = await call("participants.draw", null, [
      party.shareToken,
      ada.participantId,
      ada.accessToken,
    ]);
    assert.strictEqual(redraw.gifteeName, "Bea");
  });

  it("blocks a draw that would leave someone with only themselves", async function () {
    const ownerId = await createOwner();
    const partyId = await call("parties.create", ownerId, ["Tree"]);
    const ada = await call("parties.addParticipant", ownerId, [partyId, "Ada"]);
    const bea = await call("parties.addParticipant", ownerId, [partyId, "Bea"]);
    const cam = await call("parties.addParticipant", ownerId, [partyId, "Cam"]);
    await Assignments.insertAsync({
      partyId,
      participantId: ada.participantId,
      gifteeId: bea.participantId,
      drawnAt: new Date(),
    });
    await Assignments.insertAsync({
      partyId,
      participantId: bea.participantId,
      gifteeId: ada.participantId,
      drawnAt: new Date(),
    });
    await Participants.updateAsync({ _id: ada.participantId }, { $set: { hasDrawn: true } });
    await Participants.updateAsync({ _id: bea.participantId }, { $set: { hasDrawn: true } });

    const party = await Parties.findOneAsync(partyId);
    assert.strictEqual(
      await errorCode(() =>
        call("participants.draw", null, [party.shareToken, cam.participantId, cam.accessToken]),
      ),
      "draw-blocked",
    );
  });

  it("replaces a code without changing an existing draw", async function () {
    const ownerId = await createOwner();
    const strangerId = await createOwner();
    const partyId = await call("parties.create", ownerId, ["Tree"]);
    const ada = await call("parties.addParticipant", ownerId, [partyId, "Ada"]);
    const bea = await call("parties.addParticipant", ownerId, [partyId, "Bea"]);
    const party = await Parties.findOneAsync(partyId);
    await call("participants.draw", null, [party.shareToken, ada.participantId, ada.accessToken]);

    assert.strictEqual(
      await errorCode(() =>
        call("parties.rotateAccessCode", strangerId, [partyId, ada.participantId]),
      ),
      "not-authorized",
    );

    const rotated = await call("parties.rotateAccessCode", ownerId, [partyId, ada.participantId]);
    assert.notStrictEqual(rotated.accessToken, ada.accessToken);
    assert.strictEqual(
      await errorCode(() =>
        call("participants.reveal", null, [party.shareToken, ada.participantId, ada.accessToken]),
      ),
      "invalid-token",
    );
    const revealed = await call("participants.reveal", null, [
      party.shareToken,
      ada.participantId,
      rotated.accessToken,
    ]);
    assert.strictEqual(revealed.gifteeName, "Bea");

    const assignment = await Assignments.findOneAsync({
      partyId,
      participantId: ada.participantId,
    });
    assert.strictEqual(assignment.gifteeId, bea.participantId);
    await call("parties.delete", ownerId, [partyId]);
    assert.strictEqual(await Parties.findOneAsync(partyId), undefined);
  });

  it("resets every draw and keeps the private codes", async function () {
    const ownerId = await createOwner();
    const strangerId = await createOwner();
    const partyId = await call("parties.create", ownerId, ["Tree"]);
    const ada = await call("parties.addParticipant", ownerId, [partyId, "Ada"]);
    const bea = await call("parties.addParticipant", ownerId, [partyId, "Bea"]);
    const party = await Parties.findOneAsync(partyId);
    await call("participants.draw", null, [party.shareToken, ada.participantId, ada.accessToken]);
    await call("participants.draw", null, [party.shareToken, bea.participantId, bea.accessToken]);

    assert.strictEqual(
      await errorCode(() => call("parties.resetAllDraws", null, [partyId])),
      "not-authorized",
    );
    assert.strictEqual(
      await errorCode(() => call("parties.resetAllDraws", strangerId, [partyId])),
      "not-authorized",
    );

    await call("parties.resetAllDraws", ownerId, [partyId]);
    assert.strictEqual((await Assignments.find({ partyId }).fetchAsync()).length, 0);
    assert.strictEqual((await Participants.findOneAsync(ada.participantId)).hasDrawn, false);
    assert.strictEqual((await Participants.findOneAsync(bea.participantId)).hasDrawn, false);
    assert.strictEqual(
      await errorCode(() =>
        call("participants.reveal", null, [party.shareToken, ada.participantId, ada.accessToken]),
      ),
      "not-drawn",
    );
    assert.deepStrictEqual(
      await call("participants.unlock", null, [
        party.shareToken,
        ada.participantId,
        ada.accessToken,
      ]),
      { hasDrawn: false },
    );
    assert.deepStrictEqual(
      await call("participants.unlock", null, [
        party.shareToken,
        bea.participantId,
        bea.accessToken,
      ]),
      { hasDrawn: false },
    );

    const redraw = await call("participants.draw", null, [
      party.shareToken,
      ada.participantId,
      ada.accessToken,
    ]);
    assert.strictEqual(redraw.gifteeName, "Bea");
  });

  it("refuses to reset a party where nobody has drawn", async function () {
    const ownerId = await createOwner();
    const partyId = await call("parties.create", ownerId, ["Tree"]);
    await call("parties.addParticipant", ownerId, [partyId, "Ada"]);
    assert.strictEqual(
      await errorCode(() => call("parties.resetAllDraws", ownerId, [partyId])),
      "not-drawn",
    );
  });

  it("accepts a short code in another case and rejects a different one", async function () {
    const ownerId = await createOwner();
    const partyId = await call("parties.create", ownerId, ["Tree"]);
    const added = await call("parties.addParticipant", ownerId, [partyId, "Ada"]);
    assert.match(added.accessToken, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    const party = await Parties.findOneAsync(partyId);
    const loose = `${added.accessToken.slice(0, 3).toLowerCase()}-${added.accessToken.slice(3).toLowerCase()}`;
    assert.deepStrictEqual(
      await call("participants.unlock", null, [party.shareToken, added.participantId, loose]),
      { hasDrawn: false },
    );
    const wrong = `${added.accessToken[0] === "K" ? "M" : "K"}${added.accessToken.slice(1)}`;
    assert.strictEqual(
      await errorCode(() =>
        call("participants.unlock", null, [party.shareToken, added.participantId, wrong]),
      ),
      "invalid-token",
    );

    const rotated = await call("parties.rotateAccessCode", ownerId, [partyId, added.participantId]);
    assert.match(rotated.accessToken, /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}$/);
    assert.notStrictEqual(rotated.accessToken, added.accessToken);
    assert.deepStrictEqual(
      await call("participants.unlock", null, [
        party.shareToken,
        added.participantId,
        rotated.accessToken.toLowerCase(),
      ]),
      { hasDrawn: false },
    );
    assert.strictEqual(
      await errorCode(() =>
        call("participants.unlock", null, [
          party.shareToken,
          added.participantId,
          added.accessToken,
        ]),
      ),
      "invalid-token",
    );
  });
});
