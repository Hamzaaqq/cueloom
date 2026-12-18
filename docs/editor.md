# Using the editor

[Launch CueLoom](https://hamzaaqq.github.io/cueloom/) · [العربية](ar.md) · [Français](fr.md) · [Español](es.md)

A **cue** is the text shown between two times. Open a UTF-8 SRT or WebVTT file, or choose **Tools → New track** to start with one editable cue. Use **Open media** to preview a recording. The silent demonstration uses an illustration and a timer.

## Start from speech or translate a track

Use **Open media → AI → Transcribe media** to draft a track from audio. To translate a track, choose **AI → Translate subtitles** and select a language pair. Choose **Generate draft** to download the model and run it locally. Review the preview before applying it. Use **Undo** to restore the previous track. See [AI limits and downloads](ai.md) and [Windows setup](windows.md).

## Edit a section

Choose a cue to move the playhead to its start. Type the start and end as `00:00:12.500`. The end must follow the start. Click outside the fields to commit your edit. If a field is invalid, correct the value or use Escape while the field has focus.

| Action | Result |
| --- | --- |
| Add cue | Inserts a cue at the playhead or the next gap of at least 500 ms, typically lasting up to two seconds |
| Split | Divides text at the typing cursor. Seek inside the cue to choose a time, or leave the playhead at the start for proportional timing |
| Merge next | Combines both texts with a line break and keeps their full time span |
| Trash | Removes the selected cue. A track always keeps at least one cue |
| Issues | Shows only flagged cues. Search narrows the filtered list |
| Tools → Shift | Applies a signed millisecond offset. Negative times cancel the whole operation |
| Tools → Pair subtitles | Stacks a second file by index. Both boundaries must match within 250 ms |
| Tools → Clear media | Detaches the local recording and waveform while keeping the text |

The timeline highlights the selected cue in lime. The white line shows playback time. Playback leaves your editing selection in place. If two cues overlap, the preview shows both. Media duration sets the end of playback, but export keeps all cues. Check any text timed beyond your video.

## Save a copy

Export SRT for numbered captions or WebVTT for web players. TXT drops timing. JSON keeps milliseconds for other software. Reopen an SRT or VTT export to keep editing. The original file stays unchanged.

The browser stores no project history after the tab closes. Undo holds up to 40 changes during the session. The app may warn before leaving, but mobile browsers can discard a tab without prompting. Confirm your download is saved.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Space outside fields and buttons | Play or pause |
| Ctrl or ⌘ + S | Open export |
| Ctrl or ⌘ + Z outside fields | Undo |
| Ctrl or ⌘ + Shift + Z outside fields | Redo |
| Escape | Close a dialog or restore the active edit field group |
| Arrow keys with the timeline focused | Seek in millisecond steps |

## Privacy

The hosted editor downloads its code and illustration from GitHub Pages. Your local media, waveform and subtitles are processed by the browser. There is no upload endpoint or analytics. Optional AI tools load the bundled runtime and download models from Hugging Face. The single-file ZIP contains only manual tools. For disconnected work, extract the [offline ZIP](https://hamzaaqq.github.io/cueloom/CueLoom.zip). Browser extensions, the download folder and your device's sync settings are outside CueLoom's control.
