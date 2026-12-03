import { check } from "meteor/check";
import { Meteor } from "meteor/meteor";
import { Parties } from "/imports/api/parties";
import { Participants } from "/imports/api/participants";
import { isShareToken } from "/imports/api/validate";

export const partyFields = { name: 1, shareToken: 1, createdAt: 1 };
export const participantFields = { partyId: 1, name: 1, hasDrawn: 1, createdAt: 1 };

// Assignments and access-code hashes stay on the server. A giftee leaves the
// server only through participants.reveal and participants.draw.
Meteor.publish("parties.mine", function () {
  if (!this.userId) return this.ready();
  return [
    Parties.find({ ownerId: this.userId }, { fields: { ...partyFields, ownerId: 1 } }),
    Participants.find({ ownerId: this.userId }, { fields: participantFields }),
  ];
});

Meteor.publish("party.byToken", function (shareToken) {
  check(shareToken, String);
  if (!isShareToken(shareToken)) return this.ready();
  return [
    Parties.find({ shareToken }, { fields: partyFields }),
    Participants.find({ shareToken }, { fields: participantFields }),
  ];
});
