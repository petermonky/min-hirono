import test from "node:test";
import assert from "node:assert/strict";
import { currentAlert, dismissAlert, showAlert } from "../apps/mobile/app-alert.ts";

test("queued alerts survive navigation and a rapid double tap runs an action once", () => {
  let downloads = 0;
  showAlert("Update", "Ready", [{ text: "Download", onPress: () => { downloads++; } }], true);
  const update = currentAlert();
  showAlert("Password updated", "Sign in again.");
  dismissAlert(update, update.actions[0]);
  dismissAlert(update, update.actions[0]);
  assert.equal(downloads, 1);
  assert.equal(currentAlert().title, "Password updated");
  assert.equal(currentAlert().actions[0].text, "OK");
  dismissAlert(currentAlert());
  assert.equal(currentAlert(), undefined);
});
