import test from "node:test";
import assert from "node:assert/strict";
import { checkProject } from "../scripts/check.mjs";

test("HTML assets, canvas controls, and app selectors stay in sync", async () => {
  await assert.doesNotReject(checkProject());
});
