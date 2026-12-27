/* JARVIS ChromeOS Local Brain v1 — conservative browser inference */
"use strict";

const $ = (id) => document.getElementById(id);
const KEYS = { tasks: "jarvis_tasks_v2", memories: "jarvis_memories_v2" };
const MODEL_ID = "onnx-community/SmolLM2-135M-Instruct-ONNX";
const MIN_FREE_BYTES = 350 * 1024 * 1024;
const MAX_TASKS = 100, MAX_MEMORIES = 100, MAX_CHAT_MESSAGES = 70;
let tasks = readList(KEYS.tasks), memories = readList(KEYS.memories);
let worker = null, modelReady = false, generating = false, loading = false;
let conversation = [];

function readList(key) {
  try { const x = JSON.parse(localStorage.getItem(key) || "[]"); return Array.isArray(x) ? x.slice(0, 100) : []; }
  catch { return []; }
}
function safeText(value, max = 500) { return String(value ?? "").trim().slice(0, max); }
function persist(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { reply("Browser storage is full or unavailable. Delete some saved items first."); return false; }
}
function addMessage(who, text) {
  const root = $("messages"); if (!root) return;
  while (root.children.length >= MAX_CHAT_MESSAGES) root.removeChild(root.firstElementChild);
  const row = document.createElement("div"); row.className = `message ${who}`;
  const avatar = document.createElement("div"); avatar.className = "avatar"; avatar.textContent = who === "jarvis" ? "J" : "Y";
  const body = document.createElement("div"), name = document.createElement("b"), p = document.createElement("p");
  name.textContent = who === "jarvis" ? "JARVIS" : "YOU"; p.textContent = safeText(text, 2500);
  body.append(name, p); row.append(avatar, body); root.append(row); root.scrollTop = root.scrollHeight;
}
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(safeText(text, 700)); u.rate = 1; speechSynthesis.speak(u); } catch {}
}
function reply(text, voice = false) { addMessage("jarvis", text); if (voice) speak(text); }
function saveTasks() { if (persist(KEYS.tasks, tasks)) renderTasks(); }
function saveMemories() { if (persist(KEYS.memories, memories)) renderMemories(); }
function addTask(value) {
  const text = safeText(value); if (!text) return false;
  if (tasks.length >= MAX_TASKS) { reply("Task limit reached. Remove an old task first."); return false; }
  tasks.unshift({ id: Date.now() + Math.random(), text, done: false }); saveTasks(); return true;
}
function addMemory(value) {
  const text = safeText(value); if (!text) return false;
  if (memories.length >= MAX_MEMORIES) { reply("Memory limit reached. Delete an old note first."); return false; }
  memories.unshift({ id: Date.now() + Math.random(), text }); saveMemories(); return true;
}
function renderTasks() {
  const root = $("taskList"); if (!root) return; root.replaceChildren();
  if (!tasks.length) { root.textContent = "No tasks yet."; return; }
  tasks.forEach(t => {
    const row = document.createElement("div"); row.className = "task" + (t.done ? " done" : "");
    const check = document.createElement("input"); check.type = "checkbox"; check.checked = !!t.done;
    check.addEventListener("change", () => { t.done = check.checked; saveTasks(); });
    const label = document.createElement("span"); label.textContent = t.text;
    const del = document.createElement("button"); del.type = "button"; del.textContent = "Remove";
    del.addEventListener("click", () => { tasks = tasks.filter(x => x.id !== t.id); saveTasks(); });
    row.append(check, label, del); root.append(row);
  });
}
function renderMemories() {
  const root = $("memoryList"); if (!root) return; root.replaceChildren();
  if (!memories.length) { root.textContent = "No saved memories yet."; return; }
  memories.forEach(m => {
    const row = document.createElement("div"); row.className = "memory";
    const label = document.createElement("span"); label.textContent = m.text;
    const del = document.createElement("button"); del.type = "button"; del.textContent = "Delete";
    del.addEventListener("click", () => { memories = memories.filter(x => x.id !== m.id); saveMemories(); });
    row.append(label, del); root.append(row);
  });
}
function showView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  $(name + "View")?.classList.add("active");
  document.querySelectorAll(".nav[data-view]").forEach(b => b.classList.toggle("active", b.dataset.view === name));
  const titles = { assistant:"Good day. How can I help?", research:"Research workspace", tasks:"Mission control", memory:"Personal memory", settings:"System configuration" };
  $("pageTitle").textContent = titles[name] || "JARVIS";
}
document.querySelectorAll(".nav[data-view]").forEach(b => b.addEventListener("click", () => showView(b.dataset.view)));

const engines = {
  google:q=>`https://www.google.com/search?q=${encodeURIComponent(q)}`,
  bing:q=>`https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  arxiv:q=>`https://arxiv.org/search/?query=${encodeURIComponent(q)}&searchtype=all`,
  scholar:q=>`https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`,
  youtube:q=>`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  github:q=>`https://github.com/search?q=${encodeURIComponent(q)}`,
  wiki:q=>`https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`,
  news:q=>`https://news.google.com/search?q=${encodeURIComponent(q)}`
};
function launchResearch(query) {
  const q = safeText(query, 250); if (!q) return;
  $("researchQuery").value = q;
  Object.entries(engines).forEach(([k, fn]) => { const a = document.querySelector(`[data-engine="${k}"]`); if (a) a.href = fn(q); });
  showView("research");
}

function setBrainStatus(message, badge) {
  $("aiStatus").textContent = message;
  $("brainBadge").textContent = badge;
  $("localAiStatus").textContent = modelReady ? "Local AI: loaded" : (loading ? "Local AI: loading" : "Local AI: offline");
  const settingsStatus = $("localAiStatusSettings"); if (settingsStatus) settingsStatus.textContent = modelReady ? "Loaded" : loading ? "Loading" : "Not loaded";
}
function setProgress(value) { $("brainProgressBar").style.width = `${Math.max(0, Math.min(100, value))}%`; }
async function preflight() {
  if (!window.isSecureContext) throw new Error("Open JARVIS from its HTTPS GitHub Pages address. Local AI needs a secure browser context.");
  if (!("Worker" in window)) throw new Error("This browser does not support Web Workers.");
  if (!("storage" in navigator) || !navigator.storage.estimate) throw new Error("This browser cannot check available storage, so the download is blocked for safety.");
  const estimate = await navigator.storage.estimate();
  const free = Math.max(0, (estimate.quota || 0) - (estimate.usage || 0));
  if (free < MIN_FREE_BYTES) throw new Error(`Not enough estimated browser storage. Need at least 350 MB free; estimate is ${Math.round(free/1024/1024)} MB.`);
  const ram = navigator.deviceMemory;
  if (typeof ram === "number" && ram < 4) throw new Error("The browser reports less than 4 GB device memory. This model is blocked on this device.");
  if (typeof ram === "number" && ram <= 4 && !$("safetyAck").checked)
    throw new Error("Your Chromebook is in the 4 GB low-memory class. Tick the warning acknowledgement before loading.");
  if (!("WebAssembly" in window)) throw new Error("WebAssembly is unavailable in this browser.");
}
async function loadBrain() {
  if (loading || modelReady) return;
  if (!$("safetyAck").checked) { setBrainStatus("Tick the memory warning acknowledgement first.", "WAITING"); return; }
  $("loadAiBtn").disabled = true; loading = true; setProgress(0);
  setBrainStatus("Checking device and storage…", "CHECKING");
  try {
    await preflight();
    worker = new Worker("./ai-worker.js", { type: "module" });
    worker.onmessage = handleWorkerMessage;
    worker.onerror = (e) => failBrain("Worker error: " + (e.message || "unknown error"));
    setBrainStatus("Starting. The first run downloads the quantized model; keep this tab open.", "LOADING");
    worker.postMessage({ type: "load", model: MODEL_ID });
    $("stopAiBtn").disabled = false;
  } catch (e) {
    loading = false; $("loadAiBtn").disabled = false;
    setBrainStatus(e.message || String(e), "BLOCKED");
  }
}
function handleWorkerMessage(event) {
  const d = event.data || {};
  if (d.type === "progress") {
    const pct = Number(d.progress || 0);
    setProgress(pct);
    setBrainStatus(`${d.status || "Downloading"}${d.file ? " · " + d.file.split("/").pop() : ""} ${pct ? Math.round(pct) + "%" : ""}`, "DOWNLOADING");
  } else if (d.type === "status") {
    setBrainStatus(d.message || "Working…", "WORKING");
  } else if (d.type === "ready") {
    loading = false; modelReady = true; $("loadAiBtn").disabled = true; $("stopAiBtn").disabled = false;
    $("safetyAck").disabled = true; setProgress(100); setBrainStatus(d.message, "READY");
    reply("Local brain is ready. I am running on this Chromebook, not through a cloud AI service.");
  } else if (d.type === "answer") {
    generating = false; $("sendBtn").disabled = false; $("chatState").textContent = "Ready for input";
    conversation.push({ role: "assistant", content: d.text });
    conversation = conversation.slice(-4);
    reply(d.text || "No response generated.");
  } else if (d.type === "error") {
    if (loading) failBrain(d.message || "The model could not be loaded.");
    else { generating = false; $("sendBtn").disabled = false; $("chatState").textContent = "Ready for input"; reply("Local AI error: " + (d.message || "unknown error")); }
  }
}
function failBrain(message) {
  loading = false; modelReady = false; generating = false;
  if (worker) { worker.terminate(); worker = null; }
  $("loadAiBtn").disabled = false; $("stopAiBtn").disabled = true; $("sendBtn").disabled = false;
  $("safetyAck").disabled = false; setProgress(0); setBrainStatus(message, "STOPPED");
}
function stopBrain() {
  if (worker) { worker.terminate(); worker = null; }
  loading = false; modelReady = false; generating = false;
  $("loadAiBtn").disabled = false; $("stopAiBtn").disabled = true; $("sendBtn").disabled = false;
  $("safetyAck").disabled = false; setProgress(0);
  setBrainStatus("Worker stopped and model unloaded from this page. Cached download files may remain in browser storage.", "UNLOADED");
  $("chatState").textContent = "Ready for input";
}
function buildPrompt(userText) {
  const system = "You are JARVIS, a concise and helpful offline assistant. Be honest when uncertain. Do not claim internet access or actions you did not perform. Keep answers short.";
  const recent = conversation.slice(-4).map(m => `${m.role === "assistant" ? "JARVIS" : "USER"}: ${m.content}`).join("\n");
  return `System: ${system}\n${recent ? recent + "\n" : ""}USER: ${safeText(userText, 500)}\nJARVIS:`;
}
function handleCommand(raw, voice = false) {
  const text = safeText(raw, 500); if (!text) return;
  addMessage("user", text); $("command").value = "";
  const lower = text.toLowerCase();
  // Local utility commands work even when the model is not loaded.
  if (/^(research|search for|search)\s+/i.test(text)) {
    const q = text.replace(/^(research|search for|search)\s+/i, ""); launchResearch(q);
    reply(`Research links for "${q}" are ready. Open the sources to review them.`); return;
  }
  if (/^(remember|save memory)\s+/i.test(text)) {
    const n = text.replace(/^(remember|save memory)\s+/i, ""); reply(addMemory(n) ? "Saved in this browser's JARVIS memory." : "I couldn't save that note."); return;
  }
  if (/^(add task:|remind me to)\s*/i.test(text)) {
    const t = text.replace(/^(add task:|remind me to)\s*/i, ""); reply(addTask(t) ? `Added task: ${t}` : "I couldn't add that task."); return;
  }
  if (lower.includes("show my tasks") || lower === "tasks") { showView("tasks"); reply(`You have ${tasks.filter(t=>!t.done).length} unfinished task(s).`); return; }
  if (lower.includes("show my memories") || lower.includes("what do you remember")) { showView("memory"); reply(`You have ${memories.length} saved note(s).`); return; }
  if (lower.includes("what time") || lower === "time") { reply(`The time reported by this device is ${new Date().toLocaleTimeString()}.`); return; }
  if (lower === "help" || lower.includes("what can you do")) { reply("I can answer using my local model when it is loaded, manage tasks and notes, speak responses, and open research links. The local model has no built-in live internet access."); return; }

  if (modelReady && worker && !generating) {
    generating = true; $("sendBtn").disabled = true; $("chatState").textContent = "Thinking locally…";
    conversation.push({ role: "user", content: text }); conversation = conversation.slice(-4);
    worker.postMessage({ type: "generate", prompt: buildPrompt(text) });
  } else if (generating) {
    reply("I am still processing the previous request. Please wait.");
  } else {
    reply("The local AI brain is not loaded yet. Use DOWNLOAD & LOAD BRAIN below, or use task, memory and research commands without it.", voice);
  }
}
$("sendBtn").addEventListener("click", () => handleCommand($("command").value));
$("command").addEventListener("keydown", e => { if (e.key === "Enter") handleCommand($("command").value); });
document.querySelectorAll(".quick").forEach(b => b.addEventListener("click", () => handleCommand(b.dataset.prompt)));
$("loadAiBtn").addEventListener("click", loadBrain);
$("stopAiBtn").addEventListener("click", stopBrain);
$("researchForm").addEventListener("submit", e => { e.preventDefault(); launchResearch($("researchQuery").value); });
$("taskForm").addEventListener("submit", e => { e.preventDefault(); if (addTask($("taskInput").value)) $("taskInput").value = ""; });
$("memoryForm").addEventListener("submit", e => { e.preventDefault(); if (addMemory($("memoryInput").value)) $("memoryInput").value = ""; });

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  $("voiceStatus").textContent = "Available in this browser";
  const recognition = new SpeechRecognition(); recognition.lang = "en-IN"; recognition.interimResults = false; recognition.maxAlternatives = 1;
  recognition.onstart = () => { $("micBtn").classList.add("listening"); $("chatState").textContent = "Listening…"; };
  recognition.onend = () => { $("micBtn").classList.remove("listening"); if (!generating) $("chatState").textContent = "Ready for input"; };
  recognition.onerror = () => { $("chatState").textContent = "Microphone unavailable"; };
  recognition.onresult = e => handleCommand(e.results[0][0].transcript, true);
  $("micBtn").addEventListener("click", () => { try { recognition.start(); } catch {} });
} else { $("voiceStatus").textContent = "Not supported in this browser"; $("micBtn").disabled = true; }

renderTasks(); renderMemories();
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferredInstall = e; $("installBtn").hidden = false; });
$("installBtn").addEventListener("click", async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; $("installBtn").hidden = true; });
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(() => {});
window.addEventListener("pagehide", () => { if (worker) worker.terminate(); });
