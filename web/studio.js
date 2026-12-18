"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const C = CueLoom;
  const paths = {
    folder:"M3 6h7l2 2h9v12H3z M3 10h18",
    down:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
    undo:"M9 5 3 11l6 6 M4 11h10a7 7 0 0 1 7 7",
    redo:"M15 5l6 6-6 6m5-6H10a7 7 0 0 0-7 7",
    tune:"M3 7h4m4 0h10M3 17h10m4 0h4M7 4v6h4V4zM13 14v6h4v-6z",
    film:"M3 5h13v14H3z M16 10l5-3v10l-5-3z",
    prev:"M5 5v14m14-14L9 12l10 7z", next:"M19 5v14M5 5l10 7-10 7z",
    play:"M6 4v16l13-8z", pause:"M8 5v14m8-14v14",
    plus:"M12 4v16M4 12h16", close:"M5 5l14 14M5 19 19 5",
    merge:"M3 5l8 7-8 7m8-7h10m-4-4 4 4-4 4",
    split:"M3 12h7l8-8m-5 0h5v5m-8 3 8 8m-5 0h5v-5",
    trash:"M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
    info:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.5",
    wave:"M3 10v4m4-9v14m5-17v20m5-14v8m4-6v4",
  };
  function icon(el, name) {
    const ns = "http://www.w3.org/2000/svg";
    el.querySelector("svg")?.remove();
    const svg = document.createElementNS(ns, "svg");
    const path = document.createElementNS(ns, "path");
    path.setAttribute("d", paths[name]);
    for (const [key, value] of Object.entries({
      viewBox:"0 0 24 24", fill:"none", stroke:"currentColor", "stroke-width":"2",
      "stroke-linecap":"round", "stroke-linejoin":"round", "aria-hidden":"true",
    })) svg.setAttribute(key, value);
    svg.append(path);
    el.prepend(svg);
  }

  const sample = [
    C.cue(0, 3150, "The first train leaves at sunrise."),
    C.cue(3300, 6800, "We cross the valley in silence."),
    C.cue(7000, 10500, "Below us, the river turns to gold."),
    C.cue(10750, 14100, "A whistle echoes through the hills."),
    C.cue(14200, 17700, "My sister points to a blue door."),
    C.cue(18000, 21400, "That's where our journey began."),
  ];
  const pageSize = 80;
  let lang = "en", rows = sample, saved = sample, index = 0, page = 0;
  let filename = "Atlas Express.srt", flagged = new Map(), filtered = [];
  let past = [], future = [], invalid = false, toastTimer;
  let playing = false, now = 0, duration = 0, previousFrame = 0, frameID = 0;
  let media = null, sourceMedia = null, peaks = null, loading = 0;
  const video = $("video");
  const fields = [$("start"), $("end"), $("text")];
  const t = key => messages[key][languages.indexOf(lang)];
  const dirty = () => invalid || saved !== rows || draftChanged();
  if (location.hostname === "cueloom.example") window.cueLoomDirty = dirty;

  function localize() {
    lang = $("lang").value;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
    document.querySelectorAll("[data-label]").forEach(el => {
      el.title = t(el.dataset.label);
      el.setAttribute("aria-label", el.title);
      if (el.matches('input:not([type="range"])')) el.placeholder = el.title;
    });
    document.querySelectorAll("[data-icon]").forEach(el => icon(el, el.dataset.icon));
    $("media").dir = document.documentElement.dir;
    updatePlay();
    renderList();
    previewDraft();
  }

  function notify(message) {
    const toast = $("toast");
    (document.querySelector("dialog[open]") || document.body).append(toast);
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 4200);
  }
  function describe(error) {
    return t(messages[error.code] ? error.code : "badFormat") + (error.index ? " (#" + error.index + ")" : "");
  }
  function attempt(action) {
    try { action(); } catch (error) { notify(describe(error)); }
  }

  function refreshReview() {
    flagged = new Map();
    for (const item of C.review(rows)) {
      const i = item.cue - 1;
      if (!flagged.has(i)) flagged.set(i, []);
      flagged.get(i).push(item);
    }
    $("issues").textContent = flagged.size;
    $("count").textContent = rows.length;
  }

  function renderList(reveal = false) {
    const q = $("search").value.toLowerCase();
    const issuesOnly = $("filter").getAttribute("aria-pressed") === "true";
    filtered = [];
    rows.forEach((c, i) => {
      if ((!issuesOnly || flagged.has(i)) && c.text.toLowerCase().includes(q)) filtered.push(i);
    });
    if (reveal && filtered.includes(index)) page = Math.floor(filtered.indexOf(index) / pageSize);
    const total = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.min(Math.max(0, page), total - 1);
    const list = $("rows");
    const fragment = document.createDocumentFragment();
    for (const i of filtered.slice(page * pageSize, (page + 1) * pageSize)) {
      const c = rows[i];
      const btn = document.createElement("button");
      btn.className = "cue";
      btn.dataset.index = i;
      btn.setAttribute("aria-current", String(index === i));
      const num = document.createElement("span");
      num.className = "index";
      num.textContent = String(i + 1).padStart(2, "0");
      const body = document.createElement("span");
      body.className = "body";
      const time = document.createElement("time");
      time.dir = "ltr";
      time.textContent = C.clock(c.start) + " → " + C.clock(c.end);
      const copy = document.createElement("span");
      copy.className = "copy";
      copy.dir = "auto";
      copy.textContent = c.text;
      body.append(time, copy);
      btn.append(num, body);
      if (flagged.has(i)) {
        const badge = document.createElement("span");
        badge.className = "flag";
        badge.textContent = "!";
        badge.title = flagged.get(i).map(f => t(f.code) + " " + f.value).join(" · ");
        btn.append(badge);
      }
      fragment.append(btn);
    }
    if (!filtered.length) {
      const msg = document.createElement("p");
      msg.textContent = t("empty");
      fragment.append(msg);
    }
    const scroll = list.scrollTop;
    list.replaceChildren(fragment);
    list.scrollTop = scroll;
    if (reveal) {
      const current = list.querySelector('[aria-current="true"]');
      if (current) {
        const rect = current.getBoundingClientRect(), area = list.getBoundingClientRect();
        if (rect.top < area.top || rect.bottom > area.bottom) list.scrollTop += rect.top - area.top;
      }
    }
    $("pages").hidden = total === 1;
    $("page").textContent = (page + 1) + " / " + total;
    $("back").disabled = !page;
    $("forward").disabled = page === total - 1;
  }

  function fillFields() {
    const c = rows[index];
    $("start").value = C.clock(c.start);
    $("end").value = C.clock(c.end);
    $("text").value = c.text;
    $("number").textContent = "#" + (index + 1);
    $("merge").disabled = index === rows.length - 1;
    $("remove").disabled = rows.length === 1;
    $("prev").disabled = !index;
    $("next").disabled = index === rows.length - 1;
    previewDraft();
  }

  function draftChanged() {
    const c = rows[index];
    return $("text").value !== c.text || $("start").value !== C.clock(c.start) ||
      $("end").value !== C.clock(c.end);
  }
  function draft() {
    return C.cue(C.timestamp($("start").value), C.timestamp($("end").value), $("text").value);
  }
  function previewDraft() {
    try {
      const c = draft();
      const length = c.end - c.start;
      $("length").textContent = (length / 1000).toFixed(2) + " s";
      const count = Array.from(c.text.replace(/\n/g, "")).length;
      $("stats").textContent = (count * 1000 / length).toFixed(1) + " " + t("cps");
      const issues = draftChanged() ? C.review([c]) : (flagged.get(index) || []);
      $("warnings").textContent = issues.map(f => t(f.code) + " " + f.value).join(" · ");
      invalid = false;
    } catch (error) {
      $("warnings").textContent = describe(error) + " · Esc";
      $("stats").textContent = $("length").textContent = "";
      invalid = true;
    }
    $("undo").disabled = !past.length && !draftChanged();
    $("undo").title = invalid ? t("reset") : t("undo");
    $("redo").disabled = !future.length || draftChanged();
    paintCaption();
  }

  function commit() {
    if (invalid) { notify($("warnings").textContent); return false; }
    if (!draftChanged()) return true;
    const next = rows.slice();
    next[index] = draft();
    change(next, index, false);
    return true;
  }
  function refresh(jump = true) {
    $("art").hidden = !!media || filename !== "Atlas Express.srt";
    $("filename").textContent = filename;
    $("demoBadge").hidden = rows !== sample;
    refreshReview();
    renderList(jump);
    fillFields();
    updateDuration();
    seek(jump ? rows[index].start : now);
  }
  function change(next, position = index, jump = true, name = filename) {
    if (next.length > 10000) throw Object.assign(new Error(), {code:"big"});
    past.push({rows, index, filename});
    filename = name;
    if (past.length > 40) past.shift();
    future = [];
    rows = next;
    index = position;
    refresh(jump);
  }
  function historyMove(from, to) {
    pause();
    if (draftChanged()) { fillFields(); return; }
    if (!from.length) return;
    to.push({rows, index, filename});
    ({rows, index, filename} = from.pop());
    refresh();
  }
  function select(i) {
    if (i < 0 || i >= rows.length || !commit()) return;
    pause();
    index = i;
    fillFields();
    renderList(true);
    seek(rows[i].start);
  }
  function resetFilter() {
    $("search").value = "";
    $("filter").setAttribute("aria-pressed", "false");
    page = 0;
  }
  function load(next, name) {
    if (dirty() && !confirm(t("discard"))) return;
    pause();
    loading++;
    rows = saved = next;
    index = 0;
    past = [];
    future = [];
    filename = name;
    resetFilter();
    if (next === sample) clearMedia();
    refresh();
  }

  // The playhead is independent of the edit selection. Seeking never steals focus.
  function updateDuration() {
    duration = rows.reduce((end, c) => Math.max(end, c.end), 0);
    if (media && Number.isFinite(video.duration)) duration = Math.max(1, Math.round(video.duration * 1000));
    $("seek").max = duration;
    $("duration").textContent = "/ " + C.clock(duration);
  }
  function paintCaption() {
    const text = [];
    rows.forEach((c, i) => {
      if (c.start <= now && now < c.end) text.push(i === index ? $("text").value : c.text);
    });
    const value = text.join("\n");
    if ($("caption").textContent !== value) $("caption").textContent = value;
  }
  function paint() {
    $("elapsed").textContent = C.clock(now);
    $("seek").value = now;
    $("seek").setAttribute("aria-valuetext", C.clock(now));
    paintCaption();
    const canvas = $("timeline"), dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !duration) return;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#63847a";
    for (let x = 0; x < w; x += 10) g.fillRect(x, 0, 1, x % 50 ? 3 : 7);
    sampleWaveform(w);
    if (peaks) {
      g.fillStyle = "#8fb6aa";
      for (let x = 0; x < w; x += 2) {
        const height = peaks[x] * (h - 20) / 255;
        g.fillRect(x, 8 + (h - 20 - height) / 2, 1.5, height);
      }
    }
    rows.forEach((c, i) => {
      g.fillStyle = i === index ? "#dcf77b" : flagged.has(i) ? "#f5bc7f" : "#548779";
      const top = peaks ? h - 9 : 12;
      g.fillRect(w * c.start / duration, top, Math.max(1, w * (c.end - c.start) / duration - 2), h - top - 2);
    });
    g.fillStyle = "#fff";
    g.fillRect(Math.min(w - 2, w * now / duration), 0, 2, h);
  }

  // Reduce the waveform once per size or duration change, never per frame.
  let envelope = null, peakKey = "";
  function sampleWaveform(width) {
    if (!envelope) return;
    const key = width + "/" + duration;
    if (key === peakKey) return;
    peakKey = key;
    peaks = new Uint8Array(width);
    for (let i = 0; i < envelope.peaks.length; i++) {
      const x = Math.floor(i * envelope.stepMs * width / duration / 2) * 2;
      if (x >= width) break;
      peaks[x] = Math.max(peaks[x], envelope.peaks[i]);
    }
  }
  function seek(ms) {
    now = Math.max(0, Math.min(duration, Math.round(ms)));
    if (media && video.readyState) video.currentTime = now / 1000;
    previousFrame = performance.now();
    paint();
  }
  function updatePlay() {
    const key = playing ? "pause" : "play";
    icon($("play"), key);
    $("play").title = t(key);
    $("play").setAttribute("aria-label", t(key));
  }
  function pause() {
    cancelAnimationFrame(frameID);
    video.pause();
    playing = false;
    updatePlay();
  }
  function tick(time) {
    if (!playing) return;
    if (media) now = Math.round(video.currentTime * 1000);
    else now += Math.max(0, Math.round((time - previousFrame) * +$("rate").value));
    previousFrame = time;
    now = Math.min(now, duration);
    paint();
    if (now >= duration || video.ended && media) pause();
    else frameID = requestAnimationFrame(tick);
  }
  function toggle() {
    if (playing) return pause();
    if (!commit()) return;
    if (now >= duration) seek(0);
    playing = true;
    previousFrame = performance.now();
    updatePlay();
    if (media) video.play().catch(error => {
      if (error.name !== "AbortError") { pause(); notify(t("badMedia")); }
    });
    frameID = requestAnimationFrame(tick);
  }
  function clearMedia() {
    pause();
    if (media) {
      URL.revokeObjectURL(media);
      media = sourceMedia = null;
      video.removeAttribute("src");
      video.load();
    }
    envelope = peaks = null;
    peakKey = "";
    $("art").hidden = rows !== sample;
    video.hidden = true;
    updateDuration();
    seek(now);
  }
  video.onloadedmetadata = () => {
    if (!media) return;
    if (!Number.isFinite(video.duration) || video.duration * 1000 > 35999999999) {
      clearMedia();
      return notify(t("badMedia"));
    }
    video.playbackRate = +$("rate").value;
    updateDuration();
    seek(now);
  };
  video.onerror = () => {
    if (media) { clearMedia(); notify(t("badMedia")); }
  };
  video.onended = () => { pause(); now = duration; paint(); };
  $("movie").onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = "";
    clearMedia();
    sourceMedia = file;
    media = URL.createObjectURL(file);
    $("art").hidden = true;
    video.hidden = false;
    video.src = media;
  };
  $("play").onclick = toggle;
  $("prev").onclick = () => select(index - 1);
  $("next").onclick = () => select(index + 1);
  $("seek").oninput = () => seek(+$("seek").value);
  $("rate").onchange = () => { video.playbackRate = +$("rate").value; };
  new ResizeObserver(paint).observe($("timeline"));

  function run(action) {
    pause();
    if (commit()) attempt(action);
  }
  $("rows").onclick = event => {
    const btn = event.target.closest("[data-index]");
    if (btn) {
      select(+btn.dataset.index);
      $("rows").querySelector('[aria-current="true"]')?.focus({preventScroll:true});
    }
  };
  $("search").oninput = () => { page = 0; renderList(); $("rows").scrollTop = 0; };
  $("filter").onclick = () => {
    const btn = $("filter");
    btn.setAttribute("aria-pressed", String(btn.getAttribute("aria-pressed") !== "true"));
    $("search").oninput();
  };
  $("back").onclick = () => { page--; renderList(); $("rows").scrollTop = 0; };
  $("forward").onclick = () => { page++; renderList(); $("rows").scrollTop = 0; };
  for (const field of fields) {
    field.oninput = previewDraft;
    field.onfocus = pause;
    field.onkeydown = event => {
      if (event.key === "Escape") fillFields();
      if (event.key === "Enter" && field !== $("text")) commit();
    };
    field.onblur = event => {
      if (fields.includes(event.relatedTarget) || event.relatedTarget?.closest("#rows,#split,#undo")) return;
      if (!invalid) commit();
    };
  }
  $("undo").onclick = () => historyMove(past, future);
  $("redo").onclick = () => historyMove(future, past);
  $("split").onclick = () => {
    const cursor = $("text").selectionStart;
    run(() => {
      const parts = C.split(rows[index], cursor, now);
      const next = rows.slice();
      next.splice(index, 1, ...parts);
      change(next, index + 1);
    });
  };
  $("merge").onclick = () => run(() => {
    const next = rows.slice();
    next.splice(index, 2, C.merge(rows[index], rows[index + 1]));
    change(next);
  });
  $("remove").onclick = () => run(() => {
    if (rows.length <= 1) return;
    const next = rows.slice();
    next.splice(index, 1);
    change(next, Math.min(index, next.length - 1));
  });
  $("add").onclick = () => run(() => {
    let start = now, end = start + 2000;
    for (const c of [...rows].sort((a, b) => a.start - b.start)) {
      if (c.end <= start) continue;
      if (c.start - start >= 500) { end = Math.min(end, c.start); break; }
      start = c.end;
      end = start + 2000;
    }
    if (media && start >= duration) return notify(t("noRoom"));
    if (media) end = Math.min(end, duration);
    const next = rows.slice();
    const i = rows.findIndex(c => c.start > start);
    const position = i < 0 ? rows.length : i;
    next.splice(position, 0, C.cue(start, end, t("newCue")));
    resetFilter();
    change(next, position);
    $("text").select();
  });

  for (const btn of document.querySelectorAll(".close")) btn.onclick = () => btn.closest("dialog").close();
  $("lang").onchange = localize;
  $("tools").onclick = () => run(() => $("options").showModal());
  $("help").onclick = () => { pause(); $("guide").showModal(); };
  $("export").onclick = () => run(() => {
    $("format").value = filename.toLowerCase().endsWith(".vtt") ? "vtt" : "srt";
    $("download").showModal();
  });
  $("save").onclick = () => {
    const fmt = $("format").value;
    const blob = new Blob([C.render(rows, fmt)], {type:"text/plain;charset=utf-8"});
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = filename.replace(/\.(srt|vtt)$/i, "") + ".edited." + fmt;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    if (fmt === "srt" || fmt === "vtt") saved = rows;
    $("download").close();
  };
  function tool(action) {
    attempt(() => {
      action();
      $("options").close();
      notify(t("done"));
    });
  }
  $("shift").onclick = () => tool(() => change(C.shift(rows, $("offset").valueAsNumber)));
  $("reflow").onclick = () => tool(() => {
    const width = $("width").valueAsNumber;
    if (width > 999) throw Object.assign(new Error(), {code:"badWidth"});
    change(rows.map(c => C.cue(c.start, c.end, C.wrap(c.text, width))));
  });
  $("replace").onclick = () => tool(() => {
    const q = $("find").value;
    if (!q || !rows.some(c => c.text.includes(q))) throw Object.assign(new Error(), {code:"empty"});
    const replacement = $("replacement").value;
    let remaining = 5000000;
    change(rows.map(c => {
      const pieces = c.text.split(q);
      remaining -= c.text.length + (replacement.length - q.length) * (pieces.length - 1);
      if (remaining < 0) throw Object.assign(new Error(), {code:"big"});
      return C.cue(c.start, c.end, pieces.join(replacement));
    }));
  });
  $("blank").onclick = () => {
    $("options").close();
    load([C.cue(0, 2000, t("newCue"))], "Untitled.srt");
  };
  $("demo").onclick = () => { $("options").close(); load(sample, "Atlas Express.srt"); };
  $("detach").onclick = () => tool(clearMedia);

  $("open").onclick = () => { pause(); $("source").click(); };
  $("media").onclick = () => run(() => $("movie").click());
  $("pair").onclick = () => $("translation").click();
  $("wave").onclick = () => $("audio").click();
  for (const kind of ["source", "translation", "audio"]) {
    $(kind).onchange = async e => {
      const file = e.target.files[0];
      if (!file) return;
      e.target.value = "";
      if (file.size > 5000000) return notify(t("big"));
      const ticket = ++loading;
      try {
        const raw = new TextDecoder("utf-8", {fatal:true}).decode(await file.arrayBuffer());
        if (ticket !== loading) return;
        if (kind === "audio") {
          envelope = C.waveform(JSON.parse(raw));
          peakKey = "";
          paint();
        } else {
          const next = C.parse(raw);
          if (next.length > 10000) return notify(t("big"));
          if (kind === "source") load(next, file.name);
          else change(C.pair(rows, next));
        }
        if (kind !== "source") { $("options").close(); notify(t("done")); }
      } catch (error) { notify(kind === "audio" ? t("badPeaks") : describe(error)); }
    };
  }
  window.addEventListener("beforeunload", e => {
    if (dirty()) { e.preventDefault(); e.returnValue = true; }
  });
  document.addEventListener("keydown", e => {
    if (document.querySelector("dialog[open]") || e.isComposing) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "s") { e.preventDefault(); $("export").click(); return; }
    if (e.target.closest("input,textarea,select")) return;
    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault();
      $(e.shiftKey ? "redo" : "undo").click();
    }
    if (!mod && e.code === "Space" && !e.target.closest("button")) {
      e.preventDefault();
      if (!e.repeat) toggle();
    }
  });
  CueAI.mount({
    codec:C, t, getMedia:() => sourceMedia, getRows:() => rows, launch:run,
    apply(next, sourceName) {
      resetFilter();
      const name = sourceName ? sourceName.replace(/\.[^.]+$/, "") + ".srt" : filename;
      change(next, 0, true, name);
      notify(t("done"));
    }
  });
  $("lang").value = languages.includes(navigator.language.slice(0, 2)) ? navigator.language.slice(0, 2) : "en";
  video.hidden = true;
  refresh();
  localize();
})();
