import { Meteor } from "meteor/meteor";

export function partyPath(shareToken) {
  return `/p/${shareToken}`;
}

export function partyUrl(shareToken) {
  return Meteor.absoluteUrl(`p/${shareToken}`);
}
