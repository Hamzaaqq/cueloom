# Draft and translate captions on your device

Use the **[web editor](https://hamzaaqq.github.io/cueloom/)** or the [Windows app](https://github.com/Hamzaaqq/cueloom/releases/latest). To try translation without a recording, open the sample and choose **AI → Translate subtitles**. Pick **English → Français**. Leave **Keep the original** checked and select **Generate draft**.

## From audio to subtitles

1. Choose **Open media** and select a recording with a clear voice. Start with a short clip. The built-in sample is silent.
2. Choose **AI → Transcribe media · Whisper**. Select a spoken language or use automatic detection. The interface language is independent of the spoken language.
3. Select **Generate draft**. The first run downloads the model. Use **Cancel** to stop a run. Closing the panel also discards the preview.
4. Review the draft. The preview shows the first 100 cues. **Apply draft** replaces the whole track and makes it editable. **Undo** restores the previous track.
5. Listen again. Correct names, numbers and timing, then split long sentences. Export an SRT or WebVTT copy before closing the editor.

## From one language to two

Open an existing subtitle file or use a transcript you have corrected. Choose **AI → Translate subtitles · OPUS-MT**. Select a direction explicitly. You can translate both ways between English and Arabic, French or Spanish. The selector describes the text in the track, regardless of the language of the interface.

Keep the checkbox selected to put the source above the translation. Clear it for a translated track only. Each cue retains its start and end times. Translation works one cue at a time and can miss context across sentences. Review the result with a fluent speaker. Use **Tools → Pair subtitles** if you already have a separate, timed translation.

## Practical limits

| Task | Limit or workaround |
| --- | --- |
| Speech | Up to 20 minutes and 250 MB per file. The browser decodes the whole audio stream. For long or unsupported videos, extract a short WAV or MP3 first. |
| Translation | Up to 400 characters per source cue. Split a long cue before starting. |
| Hardware | Use a recent desktop browser with WebAssembly, module workers and enough free memory. Slow jobs stop after 45 minutes. Close other tabs or try a smaller clip. |
| Quality | Silence, background noise, accents and overlapping voices can cause invented or missing words. Check the audio against the text before sharing it. |

## What goes over the network

The web editor loads its assets from GitHub Pages. The Windows package includes those assets. Only selecting **Generate draft** starts the model worker. It requests model files from Hugging Face and its download hosts. They can see usual request information such as IP address and the requested model, which can reveal language choices. A model can take hundreds of megabytes. The browser may cache it for reuse and can evict it later. Clearing site data removes the browser cache.

The worker runs inference locally. CueLoom does not upload your media, text or generated captions. The [single-file download](https://hamzaaqq.github.io/cueloom/CueLoom.zip) excludes the model runtime and works offline for manual editing and pairing. AI controls are hidden when opening a file directly from disk.

## Models and runtime

CueLoom uses the quantized [Whisper tiny](https://huggingface.co/Xenova/whisper-tiny) conversion for speech and these OPUS-MT conversions for translation. The model cards describe the source models, intended uses and licensing.

| Language | From English | To English |
| --- | --- | --- |
| Arabic | [en-ar](https://huggingface.co/Xenova/opus-mt-en-ar) | [ar-en](https://huggingface.co/Xenova/opus-mt-ar-en) |
| French | [en-fr](https://huggingface.co/Xenova/opus-mt-en-fr) | [fr-en](https://huggingface.co/Xenova/opus-mt-fr-en) |
| Spanish | [en-es](https://huggingface.co/Xenova/opus-mt-en-es) | [es-en](https://huggingface.co/Xenova/opus-mt-es-en) |

The MIT license covers CueLoom's code. The builds include [Transformers.js](https://github.com/huggingface/transformers.js) and [ONNX Runtime](https://github.com/microsoft/onnxruntime) with their own notices in the vendor directory. The Windows app also uses the [Microsoft WebView2 SDK](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.3537.50). Model weights are fetched separately.
