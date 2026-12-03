import { Meteor } from "meteor/meteor";

if (Meteor.isServer) {
  // The full-app test runner does not execute the Rspack server bundle's
  // Meteor.methods calls. Load the server entry in this process when needed.
  if (!Meteor.server.method_handlers["parties.create"]) {
    require("/server/main");
  }
  require("./methods.tests.js");
}
