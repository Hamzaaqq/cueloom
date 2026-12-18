# See the audio under the timeline

The optional C++17 program reduces a recording to peak amplitudes. It does not identify speakers, recognize words or automatically align subtitles.

## Build

From the project root on Linux or macOS, run `make build/cueloom-peaks`. Alternatively compile the one source file.

```sh
c++ -std=c++17 -O2 native/peaks.cpp -o cueloom-peaks
./cueloom-peaks lesson.wav 50 > lesson.peaks.json
```

On Windows, run these commands in a Visual Studio Developer Command Prompt. Use Command Prompt for redirection so that the JSON stays UTF-8 compatible.

```bat
cl /std:c++17 /EHsc /O2 native\peaks.cpp /Fe:cueloom-peaks.exe
cueloom-peaks.exe lesson.wav 50 > lesson.peaks.json
```

Use a fresh output path. The shell creates or truncates a redirected file before checking whether the command succeeds.

## Prepare the recording

Use an uncompressed little-endian 16-bit PCM RIFF/WAVE file with one or two channels. If you already have FFmpeg, extract audio from your own video with this optional command.

```sh
ffmpeg -i lesson.mp4 -vn -ac 1 -ar 16000 -c:a pcm_s16le lesson.wav
```

Open the matching media in the editor first. Select **Tools → Load waveform** and choose the JSON file. The waveform should match the audio duration and start at the same time as the video. Opening new media clears the old waveform.

## File format

```json
{"version":1,"stepMs":50,"peaks":[0,16,122,255,68,5]}
```

Each integer is the maximum absolute sample across both channels in a window, scaled to 0–255. The default step is 50 ms and accepted steps range from 10 to 1000 ms. The reader processes fixed-size blocks and stores at most one million peaks. Increase the step for long recordings. Unsupported compression, multiple data chunks and truncated input produce an error on stderr and exit code 2.
