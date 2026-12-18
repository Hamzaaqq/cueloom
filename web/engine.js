// This worker receives either raw 16 kHz mono samples or caption text.
// The only remote requests allowed are retrievals of model assets.
import { env, pipeline } from "./vendor/transformers.min.js";

const pairs = ["en-fr", "fr-en", "en-ar", "ar-en", "en-es", "es-en"];
const languages = {en:"english", ar:"arabic", es:"spanish", fr:"french"};
const get = self.fetch.bind(self);
self.fetch = async (input, init) => {
  const req = new Request(input, init);
  const url = new URL(req.url);
  const remote = url.origin === "https://huggingface.co" && url.pathname.startsWith("/Xenova/");
  if ((!remote && url.origin !== self.location.origin) || !["GET","HEAD"].includes(req.method))
    throw new Error("Unexpected resource request");
  return get(req, {credentials:"omit", referrerPolicy:"no-referrer"});
};
env.allowLocalModels = false;
env.useBrowserCache = typeof caches !== "undefined";
env.backends.onnx.wasm.wasmPaths = new URL("./vendor/", self.location.href).href;
env.backends.onnx.wasm.numThreads = 1;
env.backends.onnx.wasm.proxy = false;

const post = (event, details = {}) => self.postMessage({event, ...details});
const files = new Map();
let lastProgress = 0;
function progress(status) {
  if (status.status !== "progress") return;
  files.set(status.file, status.loaded || 0);
  if (performance.now() - lastProgress < 180) return;
  const bytes = [...files.values()].reduce((a,b) => a+b, 0);
  post("model", {mb:Math.floor(bytes / 1048576)});
  lastProgress = performance.now();
}
async function load(task, model) {
  post("model", {mb:0});
  return pipeline(task, "Xenova/" + model, {
    device:"wasm", dtype:"q8", progress_callback:progress,
  });
}
async function transcribe({audio, language}) {
  const pipe = await load("automatic-speech-recognition", "whisper-tiny");
  post("working");
  const options = {return_timestamps:true, chunk_length_s:30, stride_length_s:5, task:"transcribe"};
  if (Object.hasOwn(languages, language)) options.language = languages[language];
  const data = await pipe(audio, options);
  return {chunks:data.chunks || [], text:data.text || ""};
}
async function translate({texts, pair}) {
  if (!pairs.includes(pair)) throw new Error("Unknown language pair");
  const pipe = await load("translation", "opus-mt-" + pair);
  const translated = [];
  for (const text of texts) {
    post("working", {current:translated.length + 1, total:texts.length});
    const [item] = await pipe(text, {max_new_tokens:256});
    if (!item.translation_text?.trim()) throw new Error("Empty translation");
    translated.push(item.translation_text.trim());
  }
  return {translated};
}

self.onmessage = async ({data}) => {
  try {
    post("result", data.mode === "speech" ? await transcribe(data) : await translate(data));
  } catch (error) {
    // Never put media, text, stack traces or signed URLs in error responses.
    console.error("Inference", error.name, String(error.message).replace(/https?:\/\/\S+/g, "[URL]").slice(0, 170));
    post("failure", {reason:error.name});
  }
};
