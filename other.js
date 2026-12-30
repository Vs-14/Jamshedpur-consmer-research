// "Other" follow-up: optional typed answer and/or a voice note of up to 30 seconds.
const AUDIO_LIMIT = 30;
const isOther = value => [].concat(value || []).some(v => v === "Other" || v === "Others");

// Drop typed text and recordings once "Other" is no longer the selected answer.
function pruneOther(answers) {
  for (const key of Object.keys(answers)) {
    const match = key.match(/^(.+)_(other|audio)$/);
    if (match && !isOther(answers[match[1]])) delete answers[key];
  }
}

/* Recordings wait in IndexedDB until the script confirms them, so they survive reloads. */
const audioQueue = new Map(); // id -> clip
let audioDb = null;
const audioReady = new Promise(done => {
  try {
    const open = indexedDB.open("ef_audio", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("clips", { keyPath: "id" });
    open.onerror = () => done();
    open.onsuccess = () => {
      audioDb = open.result;
      const all = audioDb.transaction("clips").objectStore("clips").getAll();
      all.onsuccess = () => { all.result.forEach(c => audioQueue.set(c.id, c)); done(); };
      all.onerror = () => done();
    };
  } catch (e) { done(); }
});
function audioStore(action, arg) {
  try { audioDb?.transaction("clips", "readwrite").objectStore("clips")[action](arg); } catch (e) {}
}
const audioWaiting = participantId => [...audioQueue.values()].some(c => c.participantId === participantId);

let audioSending = Promise.resolve();
function flushAudio() {
  return (audioSending = audioSending.then(async () => {
    await audioReady;
    if (!CONFIG.SHEETS_ENDPOINT) return;
    for (const clip of [...audioQueue.values()]) {
      try {
        const { id, ...rest } = clip;
        // No keepalive here: browsers cap keepalive bodies at 64 KB.
        const res = await fetch(CONFIG.SHEETS_ENDPOINT, { method: "POST", signal: AbortSignal.timeout?.(60000),
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ type: "audio", audioId: id, ...rest }) });
        if (!res.ok || (await res.json()).ok !== true) continue;
        audioQueue.delete(id);
        audioStore("delete", id);
      } catch (e) { /* retried on the next online event or timer */ }
    }
    if ($("status")) updateStatus();
  }));
}

const toBase64 = blob => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(",")[1]);
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});

// Called when the person confirms an "Other" answer. app.js sends the row right after.
function commitOther(question, { text, clip, keep }) {
  const textKey = question + "_other", audioKey = question + "_audio";
  if (text) s.answers[textKey] = text; else delete s.answers[textKey];
  if (clip) {
    const id = [s.id, question, Date.now().toString(36)].join("-");
    s.answers[audioKey] = id;
    if (!rehearsal) {
      const item = { id, participantId: s.id, role, question, mime: clip.mime, seconds: clip.seconds, data: clip.data };
      audioQueue.set(id, item);
      audioStore("put", item);
      flushAudio();
    }
  } else if (!keep) delete s.answers[audioKey];
  if (s.otherDrafts) delete s.otherDrafts[question];
}

let cancelRecording = () => {};
function otherPanel(question, onBusy) {
  cancelRecording();
  const box = document.createElement("div");
  box.className = "other-panel";
  box.innerHTML = `<label for="other-text">Tell us more (optional). Type, record, or both.</label>
    <textarea id="other-text" maxlength="500" placeholder="Type your answer"></textarea>
    <div class="other-record">
      <button type="button" class="btn" id="record">🎤 Record (max ${AUDIO_LIMIT} s)</button>
      <button type="button" class="previous" id="remove-audio" hidden>Delete recording</button>
    </div>
    <audio id="playback" controls hidden></audio>
    <p id="record-status" role="status"></p>
    <small class="other-note">Recordings are saved for this research. Please don’t say names or phone numbers.</small>`;
  const find = id => box.querySelector("#" + id);
  const text = find("other-text"), record = find("record"), remove = find("remove-audio");
  const playback = find("playback"), status = find("record-status");
  let clip = null, keep = !!s.answers[question + "_audio"], recorder = null, token = 0;

  text.value = s.otherDrafts?.[question] ?? s.answers[question + "_other"] ?? "";
  text.oninput = () => { (s.otherDrafts ||= {})[question] = text.value; save(); };
  if (keep) { status.textContent = "A recording is already saved. Record again to replace it."; remove.hidden = false; }

  const idle = label => { record.textContent = label; record.disabled = false; onBusy(false); };
  cancelRecording = () => {
    token++;
    if (recorder) {
      recorder.onstop = null;
      clearInterval(recorder.timer);
      if (recorder.state !== "inactive") recorder.stop();
      recorder.stream.getTracks().forEach(t => t.stop());
      recorder = null;
    }
    idle(`🎤 Record (max ${AUDIO_LIMIT} s)`);
  };

  record.onclick = async () => {
    if (recorder) { if (recorder.state === "recording") recorder.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      status.textContent = "Recording isn’t supported in this browser. Please type, or open the link in Chrome or Safari.";
      return;
    }
    const mine = ++token;
    record.disabled = true;
    onBusy(true);
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (mine !== token || !box.isConnected) return stream.getTracks().forEach(t => t.stop());
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(t => MediaRecorder.isTypeSupported(t));
      recorder = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32000 });
      const chunks = [], began = Date.now();
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => {
        clearInterval(recorder.timer);
        stream.getTracks().forEach(t => t.stop());
        const mime = (recorder.mimeType || type || chunks[0]?.type || "audio/webm").split(";")[0];
        recorder = null;
        const blob = new Blob(chunks, { type: mime });
        if (!blob.size) { status.textContent = "Nothing was recorded. Please try again."; return idle("🎤 Record again"); }
        const data = await toBase64(blob);
        if (mine !== token) return;
        clip = { mime, data, seconds: Math.min(AUDIO_LIMIT, Math.round((Date.now() - began) / 1000)) };
        keep = false;
        playback.src = URL.createObjectURL(blob);
        playback.hidden = remove.hidden = false;
        status.textContent = "Recorded. Tap Continue to save it.";
        idle("🎤 Record again");
      };
      recorder.start();
      record.disabled = false;
      playback.hidden = remove.hidden = true;
      const tick = () => {
        if (!box.isConnected) return cancelRecording();
        const left = AUDIO_LIMIT - Math.floor((Date.now() - began) / 1000);
        status.textContent = `Recording… ${Math.max(0, left)} s left`;
        if (left <= 0 && recorder?.state === "recording") recorder.stop();
      };
      record.textContent = "■ Stop recording";
      recorder.timer = setInterval(tick, 250);
      tick();
    } catch (e) {
      stream?.getTracks().forEach(t => t.stop());
      recorder = null;
      if (mine !== token) return;
      status.textContent = "Couldn’t use the microphone. Allow access, or type your answer.";
      idle(`🎤 Record (max ${AUDIO_LIMIT} s)`);
    }
  };
  remove.onclick = () => {
    clip = null; keep = false;
    playback.hidden = remove.hidden = true;
    playback.removeAttribute("src");
    status.textContent = "Recording deleted.";
    record.textContent = `🎤 Record (max ${AUDIO_LIMIT} s)`;
  };
  return { box, read: () => ({ text: text.value.trim(), clip, keep }) };
}

window.addEventListener("online", () => flushAudio());
setInterval(() => { if (audioQueue.size) flushAudio(); }, 15000);
