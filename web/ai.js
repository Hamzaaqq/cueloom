"use strict";
// Keep inference results separate until the user reviews and applies them.
const CueAI = (() => {
  const issue = code => { throw Object.assign(new Error(code), {code}); };
  const normalize = value => String(value || "").trim().replace(/\s+/g, " ");
  const maxSeconds = 20 * 60;

  function fromSpeech(data, duration, codec) {
    const chunks = (data.chunks || []).filter(c => normalize(c.text));
    if (!chunks.length && normalize(data.text) && duration <= 30000)
      chunks.push({text:data.text, timestamp:[0, duration / 1000]});
    if (!chunks.length) issue("noSpeech");
    const result = [];
    for (const [i, part] of chunks.entries()) {
      const [a, b] = part.timestamp || [];
      const next = chunks[i + 1]?.timestamp?.[0];
      const prev = result.at(-1)?.end || 0;
      const start = Math.max(prev, Number.isFinite(a) ? Math.round(a * 1000) : prev);
      const last = Number.isFinite(b) ? b : next;
      const end = Number.isFinite(last) ? Math.min(duration, Math.round(last * 1000)) : duration;
      if (start >= end) issue("badTime");
      result.push(codec.cue(start, end, codec.wrap(normalize(part.text), 42)));
    }
    return result;
  }

  function fromTranslation(rows, texts, keep, codec) {
    if (texts.length !== rows.length) issue("mismatch");
    return rows.map((c, i) => {
      const value = normalize(texts[i]);
      if (!value) issue("badText");
      const text = (keep ? c.text + "\n" : "") + codec.wrap(value, 42);
      return codec.cue(c.start, c.end, text);
    });
  }

  async function decode(file, duration) {
    if (!file) issue("addMedia");
    if (file.size > 250000000 || duration > maxSeconds) issue("audioLimit");
    const decoder = new OfflineAudioContext(1, 1, 16000);
    const buffer = await decoder.decodeAudioData(await file.arrayBuffer());
    if (buffer.duration > maxSeconds) issue("audioLimit");
    if (buffer.sampleRate !== 16000) issue("badMedia");
    const signal = new Float32Array(buffer.length);
    for (let i = 0; i < buffer.numberOfChannels; i++) {
      const channel = buffer.getChannelData(i);
      for (let j = 0; j < signal.length; j++) signal[j] += channel[j] / buffer.numberOfChannels;
    }
    if (!signal.some(s => Math.abs(s) > 0.0001)) issue("noSpeech");
    return signal;
  }

  function mount({codec, t, getRows, getMedia, apply, launch}) {
    const $ = id => document.getElementById(id);
    const dialog = $("aiDialog");
    const status = $("aiStatus");
    let job = 0, worker, candidate, original, file, timeout;
    const speech = () => $("aiMode").value === "speech";
    // A standalone file cannot start a cross-file module worker.
    if (location.protocol === "file:") return;
    $("ai").hidden = false;

    function stop() {
      job++;
      clearTimeout(timeout);
      worker?.terminate();
      worker = null;
      $("aiInputs").disabled = false;
      $("aiRun").hidden = false;
      $("aiCancel").hidden = true;
      $("aiProgress").hidden = true;
    }
    function reset() {
      stop();
      candidate = null;
      $("aiPreview").replaceChildren();
      $("aiApply").hidden = true;
      $("aiSpeech").hidden = !speech();
      $("aiTranslation").hidden = speech();
      status.textContent = speech() && !getMedia() ? t("addMedia") : "";
      $("aiRun").disabled = speech() && !getMedia();
    }
    function fail(key) {
      reset();
      status.textContent = t(messages[key] ? key : "aiFailed");
    }
    function ready(data, duration) {
      if (getRows() !== original || getMedia() !== file) return fail("changedTrack");
      const isSpeech = speech();
      candidate = isSpeech ? fromSpeech(data, duration, codec) :
        fromTranslation(original, data.translated, $("aiKeep").checked, codec);
      if (candidate.length > 10000) return fail("big");
      stop();
      const preview = $("aiPreview");
      for (const c of candidate.slice(0, 100)) {
        const block = document.createElement("div");
        const clock = document.createElement("time");
        clock.dir = "ltr";
        clock.textContent = codec.clock(c.start);
        const copy = document.createElement("span");
        copy.dir = "auto";
        copy.textContent = c.text;
        block.append(clock, copy);
        preview.append(block);
      }
      status.textContent = t("reviewAI") + " · " + candidate.length;
      $("aiApply").hidden = false;
      $("aiApply").focus();
    }
    $("ai").onclick = () => launch(() => {
      $("aiMode").value = getMedia() ? "speech" : "translate";
      reset();
      dialog.showModal();
    });
    $("aiInputs").onchange = reset;
    dialog.onclose = reset;
    $("aiCancel").onclick = reset;
    $("aiApply").onclick = () => {
      if (!candidate || original !== getRows() || file !== getMedia()) return fail("changedTrack");
      apply(candidate, speech() ? file.name : null);
      dialog.close();
    };
    $("aiRun").onclick = async () => {
      reset();
      const id = job;
      original = getRows();
      file = getMedia();
      $("aiInputs").disabled = true;
      $("aiRun").hidden = true;
      $("aiCancel").hidden = false;
      $("aiProgress").hidden = false;
      const request = {mode:$("aiMode").value};
      let length;
      try {
        if (speech()) {
          status.textContent = t("decoding");
          request.language = $("aiLang").value;
          request.audio = await decode(file, $("video").duration);
          length = Math.round(request.audio.length / 16);
        } else {
          request.pair = $("aiPair").value;
          request.texts = original.map(c => normalize(c.text));
          if (request.texts.some(s => Array.from(s).length > 400)) return fail("longAI");
        }
      } catch (e) {
        if (id === job) fail(e.code && messages[e.code] ? e.code : "badMedia");
        return;
      }
      if (id !== job) return;
      status.textContent = t("model");
      try {
        worker = new Worker("engine.js", {type:"module"});
        worker.onerror = () => { if (id === job) fail("aiFailed"); };
        worker.onmessage = ({data}) => {
          if (id !== job) return;
          if (data.event === "failure") return fail("aiFailed");
          if (data.event === "model") status.textContent = t("model") + (data.mb ? " · " + data.mb + " MB" : "");
          if (data.event === "working") status.textContent = t("computing") +
            (data.total ? " · " + data.current + " / " + data.total : "");
          if (data.event === "result") {
            try { ready(data, length); } catch (e) { fail(e.code || "aiFailed"); }
          }
        };
        worker.postMessage(request, request.audio ? [request.audio.buffer] : []);
        timeout = setTimeout(() => { if (id === job) fail("aiFailed"); }, 45 * 60 * 1000);
      } catch { fail("aiFailed"); }
    };
  }
  return {mount, fromSpeech, fromTranslation};
})();
if (typeof module !== "undefined") module.exports = CueAI;
