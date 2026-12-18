// Shared by the offline editor and the Node test suite. No DOM or file access.
"use strict";
const CueLoom = (() => {
  const maxTime = 35999999999;
  const fail = (code, index = "") => {
    throw Object.assign(new Error(code), { code, index });
  };
  const pad = (n, width = 2) => String(n).padStart(width, "0");
  const size = s => Array.from(s).length;

  function clock(ms, sep = ".") {
    if (!Number.isInteger(ms) || ms < 0 || ms > maxTime) fail("badTime");
    return pad(Math.floor(ms / 3600000)) + ":" + pad(Math.floor(ms / 60000) % 60)
      + ":" + pad(Math.floor(ms / 1000) % 60) + sep + pad(ms % 1000, 3);
  }

  function timestamp(value) {
    const match = /^(?:(\d{2,4}):)?([0-5]\d):([0-5]\d)[.,](\d{3})$/.exec(value.trim());
    if (!match) fail("badTime");
    const [, h = "0", m, s, ms] = match;
    return (+h * 3600 + +m * 60 + +s) * 1000 + +ms;
  }

  function cue(start, end, text) {
    if (!Number.isInteger(start) || !Number.isInteger(end) ||
        start < 0 || start >= end || end > maxTime) fail("badTime");
    if (typeof text !== "string" || text.split("\n").some(line => !line.trim()) ||
        /\0|\r|-->/.test(text)) fail("badText");
    return Object.freeze({start, end, text});
  }

  function parse(source) {
    const blocks = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n")
      .replace(/^\n+|\n+$/g, "").split(/\n(?:[ \t]*\n)+/);
    const vtt = /^WEBVTT[ \t]*$/.test(blocks[0]);
    if (vtt) blocks.shift();
    if (!blocks.length) fail("badFormat");
    return blocks.map((block, index) => {
      const lines = block.split("\n");
      if (!lines[0].includes("-->") && (vtt || /^\d+$/.test(lines[0].trim()))) {
        if (vtt && /^(NOTE|STYLE|REGION)(?:[ \t]|$)/.test(lines[0])) fail("badFormat", index + 1);
        lines.shift();
      }
      const span = /^([^ \t]+)[ \t]+-->[ \t]+([^ \t]+)$/.exec(lines.shift()?.trim() || "");
      if (!span) fail("badFormat", index + 1);
      try {
        return cue(timestamp(span[1]), timestamp(span[2]), lines.join("\n"));
      } catch (error) {
        error.index = index + 1;
        throw error;
      }
    });
  }

  function render(rows, fmt) {
    if (!rows.length) fail("badFormat");
    if (fmt === "json") return JSON.stringify(rows, null, 2) + "\n";
    if (fmt === "txt") return rows.map(c => c.text).join("\n") + "\n";
    if (fmt !== "srt" && fmt !== "vtt") fail("badFormat");
    const srt = fmt === "srt";
    const stamp = ms => clock(ms, srt ? "," : ".");
    const blocks = rows.map((c, i) =>
      (srt ? (i + 1) + "\n" : "") + stamp(c.start) + " --> " + stamp(c.end) + "\n" + c.text
    );
    return (srt ? "" : "WEBVTT\n\n") + blocks.join("\n\n") + "\n";
  }

  function review(rows, width = 42, cps = 20) {
    let frontier = 0;
    const issues = [];
    rows.forEach(({start, end, text}, i) => {
      const lengths = text.split("\n").map(size);
      const longest = lengths.reduce((a, b) => Math.max(a, b), 0);
      const speed = lengths.reduce((a, b) => a + b, 0) * 1000 / (end - start);
      const add = (code, value) => issues.push({cue: i + 1, code, value});
      if (i && start < rows[i - 1].start) add("order", start);
      else if (start < frontier) add("overlap", Math.min(frontier, end) - start);
      if (longest > width) add("width", longest);
      if (lengths.length > 2) add("lines", lengths.length);
      if (speed > cps) add("speed", Math.ceil(speed));
      frontier = Math.max(frontier, end);
    });
    return issues;
  }

  function wrap(text, width) {
    if (!Number.isInteger(width) || width < 1) fail("badWidth");
    const lines = [];
    for (const source of text.split("\n")) {
      let line = "";
      for (const word of source.trim().split(/\s+/)) {
        if (line && size(line) + size(word) + 1 > width) {
          lines.push(line);
          line = "";
        }
        line = line ? line + " " + word : word;
      }
      lines.push(line);
    }
    return lines.join("\n");
  }

  function shift(rows, delta) {
    if (!Number.isInteger(delta)) fail("badTime");
    return rows.map(c => cue(c.start + delta, c.end + delta, c.text));
  }

  function pair(rows, translation, tolerance = 250) {
    if (rows.length !== translation.length) fail("mismatch");
    return rows.map((a, i) => {
      const b = translation[i];
      if (Math.max(Math.abs(a.start - b.start), Math.abs(a.end - b.end)) > tolerance)
        fail("mismatch", i + 1);
      return cue(a.start, a.end, a.text + "\n" + b.text);
    });
  }

  function split(c, offset, playhead) {
    const before = c.text.slice(0, offset).trimEnd();
    const after = c.text.slice(offset).trimStart();
    if (!before || !after || /[\uD800-\uDBFF]$/.test(before)) fail("splitHint");
    const proportional = c.start + Math.round((c.end - c.start) * size(before) / (size(before) + size(after)));
    const cut = playhead > c.start && playhead < c.end ? playhead : proportional;
    return [cue(c.start, cut, before), cue(cut, c.end, after)];
  }

  function merge(a, b) {
    return cue(Math.min(a.start, b.start), Math.max(a.end, b.end), a.text + "\n" + b.text);
  }

  function waveform(data) {
    if (data?.version !== 1 || !Number.isInteger(data.stepMs) ||
        data.stepMs < 10 || data.stepMs > 1000 || !Array.isArray(data.peaks) ||
        !data.peaks.length || data.peaks.length > 1000000 ||
        data.peaks.some(p => !Number.isInteger(p) || p < 0 || p > 255)) fail("badPeaks");
    return data;
  }

  return {clock, timestamp, cue, parse, render, review, wrap, shift, pair, split, merge, waveform};
})();
if (typeof module !== "undefined") module.exports = CueLoom;
