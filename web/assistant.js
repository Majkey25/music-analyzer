import { clock, pitchName } from "./grid.js";

const $ = id => document.getElementById(id);
const limit = 4 * 1024 * 1024;

// Keep the example identical to the data accepted by the editor. The prompt never
// includes a local filename, session id or recording.
export function makePrompt({ config, duration }) {
  const { tuning, instrument, frets } = config;
  const example = tuning
    ? { start: 0, end: 0.25, string: 1, fret: 0, velocity: 90 }
    : { start: 0, end: 0.25, pitch: instrument === "drums" ? 36 : 60, velocity: 90 };
  const instructions = tuning
    ? `Tuning from low to high: ${tuning.map(pitchName).join(" ")} (MIDI ${tuning.join(", ")}). String 1 is the LOWEST, string ${tuning.length} the highest. Fret 0 is open. Use integer frets up to ${frets}. Give string and fret for each note. Use separate strings for chords. No overlaps on the same string. Respect octave, playability and visible fingering. Only if supported by the performance, add "head":"ghost" or "dead", "slideIn":"up" or "down", or "palmMute":true. Do not invent techniques.`
    : `Give integer MIDI pitch 0–127. ${instrument === "drums" ? "Use General MIDI percussion numbers." : "Middle C is 60."}`;
  return [
    `Transcribe the ${instrument} part from the attached audio, video, or note reference for Music Analyzer. If you cannot inspect the source, say so and do not invent notes.`,
    `Use start and end in seconds from the beginning of the recording, including any leading silence${duration ? " (duration " + duration.toFixed(3) + " s)" : ""}. Keep the original tempo map and meter, with phase in seconds. Use velocity 1–127. Cover the whole part in time order. Do not fill rests.`,
    instructions,
    "Return only a valid JSON object or a downloadable .json file. Keep the header unchanged. Replace the example notes array with your complete transcription. No ellipses or comments.",
    JSON.stringify({ ...config, notes: [example] }),
  ].join("\n\n");
}

function readAnswer(value) {
  const raw = value.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, "$1");
  if (new Blob([raw]).size > limit) throw Error("The response exceeds 4 MB.");
  let data;
  try { data = JSON.parse(raw); }
  catch { throw Error("Paste the complete JSON object, without commentary. Check for a cut-off ending."); }
  if (!data || !Array.isArray(data.notes)) throw Error("Expected a JSON object with a notes array.");
  return data;
}

export function setupAssistant({ context, request, apply, download }) {
  const dialog = $("assistant-dialog");
  const input = $("assistant-answer");
  let current, approved, revision = 0;
  const message = text => { $("assistant-message").textContent = text; };
  function invalidate() {
    revision++;
    approved = null;
    $("assistant-apply").disabled = true;
    $("assistant-preview").replaceChildren();
    message("");
  }

  async function review() {
    invalidate();
    const turn = revision;
    try {
      const data = readAnswer(input.value);
      const { config, duration } = current;
      if (config && (config.instrument !== data.instrument ||
        JSON.stringify(config.tuning) !== JSON.stringify(data.tuning) ||
        (config.tuning && config.frets !== data.frets))) {
        throw Error("The instrument or tuning differs from your selection. Use the header from the prompt.");
      }
      // The session owns the beat grid for an appended take.
      const result = await request("/api/assistant/preview", { ...data, ...config });
      if (turn !== revision) return;
      if (duration && result.end > duration + .05) throw Error("Notes extend past the recording. Use seconds, not milliseconds.");
      const title = document.createElement("strong");
      title.textContent = `${result.count} ${result.count === 1 ? "note" : "notes"} · ${result.instrument} · ${clock(result.start)} to ${clock(result.end)}`;
      const sample = document.createElement("div");
      sample.textContent = "First notes · " + result.sample.map((note, i) => {
        const string = result.setup?.preferred[i];
        const position = string == null ? "" : ` (S${string + 1}, fret ${note.pitch - result.setup.tuning[string]})`;
        return pitchName(note.pitch) + position;
      }).join(" · ");
      $("assistant-preview").replaceChildren(title, sample);
      approved = data;
      $("assistant-apply").disabled = false;
    } catch (error) {
      if (turn === revision) message(error.message);
    }
  }

  function open(source) {
    current = source;
    invalidate();
    input.value = "";
    $("assistant-source").hidden = !source.config;
    $("assistant-title").textContent = source.config ? "Use your AI assistant" : "Import a transcription";
    $("assistant-prompt").value = source.config ? makePrompt(source) : "";
    $("assistant-download").hidden = !source.audio;
    if (source.audio) $("assistant-download").href = source.audio;
    $("assistant-draft").hidden = !source.notes?.length;
    $("assistant-apply").textContent = source.target ? "Add as new track" : "Open in editor";
    $("assistant-hint").textContent = source.target
      ? "Your existing tracks, edits and rhythm grid will stay intact."
      : "Open a Music Analyzer JSON response as a new session with synthesized playback.";
    $("copy-prompt").textContent = "Copy prompt";
    dialog.showModal();
  }
  $("assistant-start").onclick = () => {
    try { open(context()); } catch (error) { $("error").textContent = error.message; }
  };
  $("import-answer").onclick = () => open({});
  $("copy-prompt").onclick = async () => {
    try {
      await navigator.clipboard.writeText($("assistant-prompt").value);
      $("copy-prompt").textContent = "Copied";
    } catch {
      $("prompt-details").open = true;
      $("assistant-prompt").select();
      message("Press Ctrl+C or ⌘C to copy the selected prompt.");
    }
  };
  $("assistant-draft").onclick = () => {
    const draft = { ...current.config, notes: current.notes };
    download(new Blob([JSON.stringify(draft)], { type: "application/json" }), "reference.json");
  };
  input.oninput = invalidate;
  $("assistant-review").onclick = review;
  $("assistant-file").onchange = async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    invalidate();
    const turn = revision;
    if (file.size > limit) return message("The response exceeds 4 MB.");
    try {
      const value = await file.text();
      if (turn !== revision) return;
      input.value = value;
      await review();
    } catch { if (turn === revision) message("Could not read the file."); }
  };
  $("assistant-cancel").onclick = () => dialog.close();
  dialog.onclose = invalidate;
  $("assistant-apply").onclick = async () => {
    if (!approved || dialog.dataset.saving) return;
    dialog.dataset.saving = "true";
    const fieldset = dialog.querySelector("fieldset");
    fieldset.disabled = true;
    try {
      await apply(approved, current.target);
      dialog.close();
    } catch (error) { message(error.message); }
    finally { delete dialog.dataset.saving; fieldset.disabled = false; }
  };
  dialog.oncancel = event => { if (dialog.dataset.saving) event.preventDefault(); };
}
