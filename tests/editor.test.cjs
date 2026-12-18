"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const C = require("../web/core.js");
const {messages, languages} = require("../web/languages.js");
const contract = require("./contract.json");
const rows = C.parse(contract.source);

test("shared UTF-8 and CRLF fixture", () => {
  assert.deepEqual(rows, contract.rows);
  assert.equal(C.render(rows, "srt"), contract.srt);
  assert.deepEqual(C.review(rows), contract.findings);
});
test("reject invalid tracks rather than dropping blocks", () => {
  for (const input of contract.invalid) assert.throws(() => C.parse(input));
});
test("all timed formats round-trip", () => {
  for (const fmt of ["srt", "vtt"]) assert.deepEqual(C.parse(C.render(rows, fmt)), rows);
});
test("transcript and JSON", () => {
  assert.deepEqual(JSON.parse(C.render(rows, "json")), rows);
  assert.equal(C.render(rows, "txt"), "Hello 👋\nمرحبا\nAu revoir !\n");
});
test("timestamp boundaries", () => {
  for (const n of [0, 999, 1000, 59999, 60000, 3599999, 3600000, 35999999999])
    assert.equal(C.timestamp(C.clock(n)), n);
  assert.throws(() => C.clock(-1));
});
test("immutable timing shifts", () => {
  assert.equal(C.shift(rows, 150)[1].start, 2551);
  assert.throws(() => C.shift(rows, -1));
  assert.equal(rows[0].start, 0);
});
test("split by playhead and merge", () => {
  const parts = C.split(C.cue(0, 2000, "one two"), 3, 1500);
  assert.equal(parts[0].end, 1500);
  assert.equal(parts[1].start, 1500);
  assert.deepEqual(C.merge(...parts), C.cue(0, 2000, "one\ntwo"));
  assert.equal(C.split(C.cue(0, 2000, "one two"), 3, 0)[0].end, 1000);
  assert.throws(() => C.split(C.cue(0, 2000, "🙂"), 1, 0));
});
test("pair only aligned tracks", () => {
  assert.equal(C.pair(rows, C.shift(rows, 250))[0].end, 2501);
  assert.throws(() => C.pair(rows, C.shift(rows, 251)));
  assert.throws(() => C.pair(rows, [rows[0]]));
});
test("line breaks, words and Unicode code points", () => {
  assert.equal(C.wrap("abc def\na 😊", 3), "abc\ndef\na 😊");
  assert.equal(C.wrap("longword", 2), "longword");
  assert.deepEqual(C.review([C.cue(0, 1000, "🙂".repeat(20))]), []);
});
test("waveform validation", () => {
  const wave = {version:1, stepMs:50, peaks:[255, 25, 2]};
  assert.equal(C.waveform(wave), wave);
  for (const broken of [null, {}, {...wave, stepMs:0}, {...wave, peaks:[256]}, {...wave, peaks:[]}])
    assert.throws(() => C.waveform(broken));
});
test("all static UI keys translated in all locales", () => {
  const html = fs.readFileSync(require.resolve("../web/index.html"), "utf8");
  for (const match of html.matchAll(/data-(?:label|t)="(\w+)"/g)) assert.ok(messages[match[1]], match[1]);
  for (const values of Object.values(messages)) {
    assert.equal(values.length, languages.length);
    assert.ok(values.every(value => value.trim().length));
  }
});
test("10,000 cue round-trip", () => {
  const track = Array.from({length:10000}, (_, i) => C.cue(i*2000, i*2000+1000, "Hello " + i));
  assert.deepEqual(C.parse(C.render(track, "srt")), track);
  assert.deepEqual(C.review(track), []);
});
