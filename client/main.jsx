import { createRoot } from "react-dom/client";
import { Meteor } from "meteor/meteor";
import { i18nReady } from "/imports/i18n";
import { App } from "/imports/ui/App";
import "/imports/ui/styles.css";

Meteor.startup(() => {
  const container = document.getElementById("react-target");
  const root = createRoot(container);
  i18nReady.then(() => {
    root.render(<App />);
  });
});
