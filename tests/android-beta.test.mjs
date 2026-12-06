import assert from "node:assert/strict";
import test from "node:test";
import { androidBetaEligible } from "../apps/web/src/lib/android-beta.ts";

test("Android beta downloads are offered only to invited production accounts", () => {
  for (const user of ["min", "peter", "peter2", "admin", ""]) {
    for (const environment of ["production", "preview", "development", undefined]) {
      assert.equal(androidBetaEligible(user, environment),
        environment === "production" && ["min", "peter"].includes(user));
    }
  }
});
