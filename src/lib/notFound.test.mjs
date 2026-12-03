import { test } from "node:test";
import assert from "node:assert/strict";
import { isNotFoundError } from "./notFound.ts";

test("Payload's NotFound error is recognised", () => {
  assert.equal(isNotFoundError(Object.assign(new Error("Not Found"), { name: "NotFound", status: 404 })), true);
  assert.equal(isNotFoundError({ status: 404 }), true);
});

test("any other failure is not", () => {
  assert.equal(isNotFoundError(new Error("connection terminated")), false);
  assert.equal(isNotFoundError({ status: 500 }), false);
  assert.equal(isNotFoundError(null), false);
  assert.equal(isNotFoundError("boom"), false);
});
