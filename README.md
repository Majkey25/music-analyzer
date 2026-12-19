# Music Analyzer

[![CI](https://github.com/Majkey25/music-analyzer/actions/workflows/ci.yml/badge.svg)](https://github.com/Majkey25/music-analyzer/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Majkey25/music-analyzer/actions/workflows/codeql.yml/badge.svg)](https://github.com/Majkey25/music-analyzer/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/Majkey25/music-analyzer)](https://github.com/Majkey25/music-analyzer/releases/latest)
[![License MIT](https://img.shields.io/badge/license-MIT-00786a)](LICENSE)

Turn a recording, video or MIDI part into playable tablature and sheet music. Music Analyzer runs on your computer and opens in a browser. Practice with the original mix, solo a stem, or mute your part and play along.

* **Local transcription** works without a subscription or an API key. Pick an instrument, tune the strings, and analyze the audio or import MIDI.
* **[Use your own AI assistant](#use-your-own-ai-assistant)** to generate an alternative take. You choose what to share. Review the reply and keep it alongside your hand edits.

![Song upload dashboard and demo](docs/screenshots/dashboard.png)

![Player, bass tablature, and custom tuning controls](docs/screenshots/tablature.png)

## Getting started

1. Download the ZIP from the [latest release](https://github.com/Majkey25/music-analyzer/releases/latest) and extract it.
2. Install [uv](https://docs.astral.sh/uv/getting-started/installation/) and [FFmpeg](https://ffmpeg.org/download.html). Check that `ffmpeg -version` works in a new terminal.
3. On Windows, run `Start.cmd`. On Linux or macOS, run the following from the project root.

   ```sh
   uv run --locked --no-dev --extra separation python -X utf8 .
   ```

The app opens your browser at `127.0.0.1`. Press Ctrl+C in the terminal to stop it. Setup downloads Python 3.12 and the dependencies. The first separation downloads the model weights. Once the weights are cached, you can work offline. Allow several GB of disk space and several minutes for separating a longer song on CPU.

Use **Theme** in the header to select light or dark mode or follow your system preference.

Dependencies are locked for Windows x64, Linux x64, and Apple Silicon macOS. Windows x64 has been verified. You can omit `--extra separation` if you only need MIDI or transcription of an isolated track.

## Local transcription

* **Full song** | Open WAV, MP3, FLAC, M4A, MP4, MOV or WebM. The local analyzer uses the first audio stream of a video. Choose **Separate tracks**, select a track, and click **Transcribe track**. The model separates bass, drums, guitar, piano, vocals, and other audio. How well it can isolate an instrument depends on the mix.
* **Isolated instrument** | Choose an instrument and transcribe the track directly. Violin has a dedicated pitch range. For wind instruments and other pitched parts, choose **Other pitched instrument**. Choose **Drums** for kick, snare, hi-hat, and toms.
* **MIDI** | Open type 0 or 1 MIDI by itself or alongside audio. In an open session, **Add MIDI** imports its parts. **Use MIDI notes** copies the selected reference and any edits to the current audio stem while keeping its recording. MIDI keeps its original timing, including leading silence. Use **Note alignment** to adjust the offset or transposition.
* **Tuning** | Enter the open strings from lowest to highest, including the octave for each pitch. For example, use `F0 C1 F1 Bb1`. The pitches you enter determine the number of strings. Set your instrument's fret count, and use the note editor to choose a different playable string for any note.
* **Rhythm** | MIDI imports use the file's tempo and meter changes. For audio, the app estimates the tempo and first beat. Both the meter and the first beat can be corrected. The marker `3.1` means the first beat of bar three.
* **Score** | Tablature puts rhythm below the strings. Four straight eighth notes fill each half of a regular 4/4 bar with one beam, while shorter patterns keep their beat groups. Piano uses a grand staff, and drums use percussion notation. Piano roll shows exact note onsets and durations, with keys for piano. Click a note or bar to seek there, or use Tab and Enter to select a bar. A moving playhead marks the current position.
* **Export** | MIDI preserves transcription timing and tempo and meter changes. MusicXML places notes, rests, chords, and ties on a sixteenth-note grid. In tablature view, it also includes tuning, strings, and frets. TAB .txt lists frets, times, and beats. **PDF** opens a print preview of all score pages. Choose **Save as PDF** in the print dialog.
* **Playing techniques** | Use the note editor to mark ghost notes, dead notes, slides into a note, and palm mutes on bass or guitar. Marks are written notation. Synthesized playback uses the notes' existing pitch, timing, and velocity.

## Use your own AI assistant

1. Choose **Use your AI assistant** on the opening screen and open a recording or MIDI file. You can also switch to **AI assistant** in any open session.
2. Select your part, instrument and tuning. Check the beat grid under **Rhythm**. Choose **Prepare prompt** and **Copy prompt**.
3. Paste it into a chat that accepts your source format. Attach the original video if you want the model to see fingering. Alternatively, download the selected WAV or the note reference from the dialog and attach that. The app never sends a recording or contacts an AI provider. Anything you attach in a separate chat is subject to that provider's terms.
4. Paste the answer and click **Check response**, or load the returned JSON file. Check the preview and click **Add as new track**. Your source, other tracks and rhythm grid are preserved. Compare the new notes against the recording before relying on them.

Already have an answer? **Import AI response** opens a new session with synthesized playback. The following example is also a working two-note import.

<details>
<summary>Music Analyzer JSON format and example</summary>

```json
{
  "version": 1,
  "instrument": "bass",
  "tuning": [17, 24, 29, 34, 39],
  "frets": 24,
  "tempo": [{"time": 0, "bpm": 120}],
  "meter": [{"time": 0, "numerator": 4, "denominator": 4}],
  "phase": 0,
  "notes": [
    {"start": 0, "end": 0.5, "string": 1, "fret": 0, "velocity": 100},
    {"start": 0.5, "end": 1, "string": 2, "fret": 5, "velocity": 90, "slideIn": "up"}
  ]
}
```

Times are in seconds from the beginning of the file, including leading silence. `phase` gives the time of the first downbeat. Open-string pitches are MIDI numbers ordered low to high. String 1 is the lowest in this format. Fret 0 is open. A note with only a MIDI `pitch` can use automatic positioning. If both pitch and fingering are present, they must agree. Keep the header from the prompt when adding a track. For long songs ask for a complete JSON file to avoid a truncated chat response.

</details>

![Checking a response before adding an alternative bass track](docs/screenshots/assistant.png)

## Practice and save

1. Select the part you want to read. **Full mix** plays the original audio. **Solo track** plays the selected part. **Without this track** mixes the remaining separated tracks for practice.
2. **Play notes** plays the transcription with synthesized sound. Use **Custom backing** to choose the audio tracks you want to hear together. Press Space to play and pause. **Auto-scroll** follows the active row and **Count-in** plays one bar of clicks aligned to the song. Both are on by default. **Metronome** is off by default. Its slider controls click and count-in volume independently of the track. Under **Rhythm**, set a negative metronome offset to move the clicks earlier. **Loop** can repeat the current bar or a range.
3. **Save session** downloads a `.music-analyzer.zip` file with the audio, selected track, note edits, tuning, rhythm grid, and playback settings. Reopen the intact archive through **Open file** on this computer or another.

![Piano grand staff and playback sources](docs/screenshots/piano.png)

<details>
<summary>Mobile layout</summary>

![Piano notation and playback controls in a mobile browser](docs/screenshots/mobile.png)

</details>

## Accuracy and privacy

Audio transcription estimates what was played. Distortion, short notes, bends, and dense chords may need manual correction. **Bass** mode follows a single bass line, including low tunings. Drum transcription estimates kick, snare, hi-hat, and tom hits from their attacks and frequency content. It can combine cymbal hits and simultaneous hits. When a pitch can be played on several strings, you can edit the fingering. Violin from a full mix may appear under **Other**.

The app processes audio on your computer without an account or remote storage. It keeps source recordings intact and stores working files in a local temporary folder until the session or app closes. The folder may remain if the app is forced to quit. Media imports are limited to 512 MiB per request, 15 minutes per recording, and 20,000 notes per track. AI responses can use up to 4 MiB. Keep a saved session before closing the app.

## Development and testing

```sh
uv sync --locked --extra separation
uv run --no-sync ruff check
uv run --no-sync pyright
uv run --no-sync ty check studio tests
uv run --no-sync python -m unittest discover -s tests
uv run --no-sync python -m tests.model_checks
uv run --no-sync playwright install chromium
uv run --no-sync python -m tests.browser_checks
```

The core tests cover MIDI timing and sustain, rhythm, string assignment, drums, and score rendering. To try the UI, choose **Studio demo** for synthesized bass, piano, and drums.

Track separation uses [HTDemucs 6s](https://github.com/facebookresearch/demucs) through [demucs-infer](https://github.com/openmirlab/demucs-infer). Pitched instrument transcription uses [Spotify Basic Pitch](https://github.com/spotify/basic-pitch) with ONNX Runtime. Bass and drums use dedicated analyzers. [Verovio](https://www.verovio.org/) renders scores, and [librosa](https://librosa.org/) estimates tempo and beat positions.

## Contributing

Anyone can contribute. See [Contributing](CONTRIBUTING.md) for the fork-and-PR process and how to check your change.

## License

Music Analyzer is open source under the [MIT License](LICENSE). The license covers the application code. Libraries, tools, and model weights have [their own terms](THIRD_PARTY.md). See the [changelog](CHANGELOG.md) for release history.
