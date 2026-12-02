import { test } from "node:test";
import assert from "node:assert/strict";
import { checkWebAddress } from "./urls.ts";

test("blank is allowed (the field decides whether it is required)", () => {
  assert.equal(checkWebAddress(""), true);
  assert.equal(checkWebAddress(null), true);
  assert.equal(checkWebAddress("   "), true);
});

test("ordinary web addresses pass", () => {
  assert.equal(checkWebAddress("https://www.amazon.fr/-/en/Pitika-Ntuli/dp/0639878504"), true);
  assert.equal(checkWebAddress("http://web.sabc.co.za/sabc/home"), true);
});

test("an address without https:// is caught, with a fix in the message", () => {
  const r = checkWebAddress("www.bookshop.co.za/x");
  assert.equal(typeof r, "string");
  assert.match(r, /https:\/\/www\.bookshop\.co\.za\/x/);
});

test("script and data addresses are refused", () => {
  assert.equal(typeof checkWebAddress("javascript:alert(1)"), "string");
  assert.equal(typeof checkWebAddress("data:text/html,<b>x</b>"), "string");
  assert.equal(typeof checkWebAddress("JaVaScRiPt:alert(1)"), "string");
});

test("mailto only where the field allows it", () => {
  assert.equal(typeof checkWebAddress("mailto:info@ntulifoundation.org"), "string");
  assert.equal(checkWebAddress("mailto:info@ntulifoundation.org?subject=Events", { mailto: true }), true);
  assert.equal(typeof checkWebAddress("mailto:", { mailto: true }), "string");
});

test("a bare email address gets a mailto hint where mailto is allowed", () => {
  assert.match(checkWebAddress("info@ntulifoundation.org", { mailto: true }), /mailto:info@ntulifoundation\.org/);
});

test("nonsense is refused", () => {
  assert.equal(typeof checkWebAddress("not a link"), "string");
  assert.equal(typeof checkWebAddress("https://"), "string");
});
