import { test } from "node:test";
import assert from "node:assert/strict";
import { isInstagramNonPost, isInstagramProfile, parseInstagram } from "./instagram.ts";

test("a reel URL is accepted and returned unchanged", () => {
  assert.equal(
    parseInstagram("https://www.instagram.com/reel/C1a2b3c4d5e/"),
    "https://www.instagram.com/reel/C1a2b3c4d5e/",
  );
});

test("an address without a scheme is normalised to https, not left relative", () => {
  assert.equal(
    parseInstagram("instagram.com/reel/C1a2b3c4d5e/"),
    "https://instagram.com/reel/C1a2b3c4d5e/",
  );
});

test("http is upgraded to https", () => {
  assert.equal(parseInstagram("http://instagram.com/p/abc/"), "https://instagram.com/p/abc/");
});

test("a profile URL is rejected", () => {
  assert.equal(parseInstagram("https://instagram.com/ntulifoundation"), null);
  assert.equal(parseInstagram("https://www.instagram.com/ntulifoundation/"), null);
  assert.equal(parseInstagram("https://instagram.com/"), null);
});

test("reel, reels, p and tv post addresses are accepted", () => {
  assert.equal(parseInstagram("https://www.instagram.com/reels/C1a2b3c4d5e/"), "https://www.instagram.com/reels/C1a2b3c4d5e/");
  assert.equal(parseInstagram("https://www.instagram.com/p/C1a2b3c4d5e/"), "https://www.instagram.com/p/C1a2b3c4d5e/");
  assert.equal(parseInstagram("https://www.instagram.com/tv/C1a2b3c4d5e/"), "https://www.instagram.com/tv/C1a2b3c4d5e/");
});

test("a profile's own posts path is not a post", () => {
  assert.equal(parseInstagram("https://instagram.com/p/"), null);
  assert.equal(parseInstagram("https://instagram.com/reel/"), null);
});

test("surrounding whitespace is tolerated", () => {
  assert.equal(parseInstagram("  https://instagram.com/p/abc/  "), "https://instagram.com/p/abc/");
});

test("a non-Instagram address is rejected", () => {
  assert.equal(parseInstagram("https://www.youtube.com/watch?v=EQwz7M7ZlqM"), null);
  assert.equal(parseInstagram("https://vimeo.com/12345"), null);
});

test("a lookalike host is not mistaken for Instagram", () => {
  assert.equal(parseInstagram("https://instagram.com.evil.example/p/abc/"), null);
  assert.equal(parseInstagram("https://notinstagram.com/p/abc/"), null);
});

test("rubbish returns null", () => {
  assert.equal(parseInstagram("not a url"), null);
  assert.equal(parseInstagram(""), null);
});

test("a username-prefixed reel or post is accepted and embedded from the canonical path", () => {
  assert.equal(parseInstagram("https://www.instagram.com/ntulifoundation/reel/C1a2b3c4d5e/"), "https://www.instagram.com/reel/C1a2b3c4d5e/");
  assert.equal(parseInstagram("instagram.com/ntulifoundation/p/C1a2b3c4d5e/"), "https://instagram.com/p/C1a2b3c4d5e/");
});

test("only a single-segment path is called a profile", () => {
  assert.equal(isInstagramProfile("https://instagram.com/ntulifoundation/"), true);
  assert.equal(isInstagramProfile("https://instagram.com/ntulifoundation"), true);
  assert.equal(isInstagramProfile("https://instagram.com/explore/tags/x"), false);
  assert.equal(isInstagramProfile("https://instagram.com/ntulifoundation/reel/C1a2b3c4d5e/"), false);
  assert.equal(isInstagramProfile("https://youtube.com/ntulifoundation"), false);
});

test("an Instagram address that is not a post gets the generic outcome", () => {
  assert.equal(parseInstagram("https://instagram.com/explore/tags/x"), null);
  assert.equal(isInstagramNonPost("https://instagram.com/explore/tags/x"), true);
  assert.equal(isInstagramNonPost("https://instagram.com/ntulifoundation/"), true);
  assert.equal(isInstagramNonPost("https://instagram.com/reel/C1a2b3c4d5e/"), false);
  assert.equal(isInstagramNonPost("https://instagram.com/ntulifoundation/p/abc/"), false);
  assert.equal(isInstagramNonPost("https://youtube.com/watch?v=x"), false);
});
