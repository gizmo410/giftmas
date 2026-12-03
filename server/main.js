import { Meteor } from "meteor/meteor";
import { Accounts } from "meteor/accounts-base";
import { Parties } from "/imports/api/parties";
import { Participants } from "/imports/api/participants";
import { Assignments } from "./assignments";
import "./methods";
import "./publish";

Accounts.config({
  sendVerificationEmail: false,
});

Meteor.startup(async () => {
  await Parties.createIndexAsync({ shareToken: 1 }, { unique: true });
  await Parties.createIndexAsync({ ownerId: 1 });
  await Participants.createIndexAsync(
    { partyId: 1, nameKey: 1 },
    { unique: true },
  );
  await Participants.createIndexAsync({ ownerId: 1 });
  await Participants.createIndexAsync({ shareToken: 1 });
  await Assignments.createIndexAsync(
    { partyId: 1, participantId: 1 },
    { unique: true },
  );
  await Assignments.createIndexAsync(
    { partyId: 1, gifteeId: 1 },
    { unique: true },
  );
});
