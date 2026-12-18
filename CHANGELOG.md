# Changelog

## 0.2.0 · 2026-12-18

- Generate timed drafts from local audio or video with Whisper tiny.
- Translate captions between English and Arabic, French or Spanish. Keep the originals above the translation or replace them. Preview, cancel or undo a track change.
- Open the editor in a portable Windows x64 app built with C# and WebView2.
- Exercise real speech and translation models in Chromium and test desktop startup on Windows.

The hosted editor and Windows build fetch selected model weights on demand. The single-file HTML build keeps all manual tools and needs no connection.

## 0.1.0 · 2026-12-18

The first version includes an offline subtitle editor in English, Arabic, French and Spanish.

- Open, edit and export plain SRT and WebVTT. Export transcripts as TXT or timed data as JSON.
- Preview audio or video, pair translated captions, adjust timing, split and merge cues, and review readability.
- Use the Python command line or library for clipping, drift correction, concatenation and recursive folder conversion.
- Generate waveform files from PCM WAV with a C++17 utility.
- Build a portable HTML editor and run shared format, native audio and browser tests.

This version requires plain timed text. It does not preserve cue identifiers, styled WebVTT blocks or positioning settings.
