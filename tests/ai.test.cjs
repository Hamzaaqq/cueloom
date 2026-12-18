"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const AI = require("../web/ai.js");
const C = require("../web/core.js");
const original = [C.cue(50, 2350, "Hi"), C.cue(2500, 4000, "Let's go")];

test("Whisper boundaries are rounded, clamped and made non-overlapping", () => {
  const result = AI.fromSpeech({chunks:[
    {timestamp:[0.1006, 2.25], text:" Hello   there "},
    {timestamp:[2.2, 5], text:"Welcome."}
  ]}, 4000, C);
  assert.deepEqual(result, [C.cue(101, 2250, "Hello there"), C.cue(2250, 4000, "Welcome.")]);
});
test("Missing final boundary uses recording length", () => {
  const result = AI.fromSpeech({chunks:[{timestamp:[0.5, null], text:"Hello"}]}, 1382, C);
  assert.equal(result[0].end, 1382);
});
test("Empty speech never replaces a track", () => {
  assert.throws(() => AI.fromSpeech({chunks:[]}, 2000, C), {code:"noSpeech"});
  assert.throws(() => AI.fromSpeech({text:"Test"}, 90000, C), {code:"noSpeech"});
});
test("A single short sentence can cover the clip", () => {
  assert.deepEqual(AI.fromSpeech({text:" Welcome "}, 3300, C), [C.cue(0,3300,"Welcome")]);
});
test("Translate-only mode keeps timestamps and the source remains immutable", () => {
  const translated = AI.fromTranslation(original, ["Bonjour","On y va"], false, C);
  assert.deepEqual(translated, [C.cue(50,2350,"Bonjour"), C.cue(2500,4000,"On y va")]);
  assert.equal(original[0].text, "Hi");
});
test("Bilingual text includes original lines above translated captions", () => {
  const result = AI.fromTranslation(original, ["أهلا","هيا"], true, C);
  assert.equal(result[0].text,"Hi\nأهلا");
  assert.deepEqual(C.parse(C.render(result, "srt")), result);
});
test("Reject partial or empty translations atomically", () => {
  assert.throws(() => AI.fromTranslation(original, ["a"], true, C), {code:"mismatch"});
  assert.throws(() => AI.fromTranslation(original, ["a", " "], true, C), {code:"badText"});
});
