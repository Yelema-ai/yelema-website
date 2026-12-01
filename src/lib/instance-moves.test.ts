import assert from "node:assert/strict";
import { test } from "node:test";

import { mayReload, movedExpertPath } from "./instance-moves.ts";

test("a moved instance reloads the page at most every 30 s", () => {
  assert.equal(mayReload(null, 1_000), true);
  assert.equal(mayReload(1_000, 20_000), false);
  assert.equal(mayReload(1_000, 31_000), true);
  assert.equal(mayReload(Number.NaN, 5), true);
});

test("the old expert address leads to the same tab and thread on the new instance", () => {
  assert.equal(movedExpertPath("new01234", ["acme__awa", "chat"], { session: "s1" }), "/experts/new01234/acme__awa/chat?session=s1");
  assert.equal(movedExpertPath("new01234", undefined, {}), "/experts/new01234");
  assert.equal(movedExpertPath("new01234", ["../x"], { c: ["a", "b"], z: undefined }), "/experts/new01234/..%2Fx?c=a&c=b");
});
