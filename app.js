/* JARVIS Safe v0.5 — no local AI model, no model downloads */
"use strict";

const $ = (id) => document.getElementById(id);
const KEYS = { tasks: "jarvis_tasks_v2", memories: "jarvis_memories_v2" };
const MAX_TASKS = 100;
const MAX_MEMORIES = 100;
const MAX_TEXT = 500;
const MAX_CHAT_MESSAGES = 80;

function readList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.slice(0, 100) : [];
  } catch {
    return [];
  }
}
let tasks = readList(KEYS.tasks);
let memories = readList(KEYS.memories);
let chatMessageCount = 1;

const engines = {
  google: q => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  bing: q => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  arxiv: q => `https://arxiv.org/search/?query=${encodeURIComponent(q)}&searchtype=all`,
  scholar: q => `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`,
  youtube: q => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  github: q => `https://github.com/search?q=${encodeURIComponent(q)}`,
  wiki: q => `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`,
  news: q => `https://news.google.com/search?q=${encodeURIComponent(q)}`
};

function safeText(value, max = MAX_TEXT) {
  return String(value ?? "").trim().slice(0, max);
}
function persist(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    reply("Browser storage is full or unavailable. Remove some saved items and try again.");
    return false;
  }
}
function addMessage(who, text) {
  const root = $("messages");
  if (!root) return;
  // Keep the chat DOM bounded so it cannot grow indefinitely.
  while (root.children.length >= MAX_CHAT_MESSAGES) root.removeChild(root.firstElementChild);
  const row = document.createElement("div");
  row.className = `message ${who}`;
  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = who === "jarvis" ? "J" : "Y";
  const body = document.createElement("div");
  const name = document.createElement("b");
  name.textContent = who === "jarvis" ? "JARVIS" : "YOU";
  const p = document.createElement("p");
  p.textContent = safeText(text, 2000);
  body.append(name, p);
  row.append(avatar, body);
  root.append(row);
  root.scrollTop = root.scrollHeight;
  chatMessageCount++;
}
function speak(text) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(safeText(text, 800));
    utterance.rate = 1;
    utterance.pitch = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {}
}
function reply(text, voice = false) {
  addMessage("jarvis", text);
  if (voice) speak(text);
}
function saveTasks() {
  if (persist(KEYS.tasks, tasks)) renderTasks();
}
function saveMemories() {
  if (persist(KEYS.memories, memories)) renderMemories();
}
function addTask(value) {
  const text = safeText(value);
  if (!text) return false;
  if (tasks.length >= MAX_TASKS) {
    reply(`Task limit reached (${MAX_TASKS}). Remove completed or old tasks first.`);
    return false;
  }
  tasks.unshift({ id: Date.now() + Math.random(), text, done: false });
  saveTasks();
  return true;
}
function addMemory(value) {
  const text = safeText(value);
  if (!text) return false;
  if (memories.length >= MAX_MEMORIES) {
    reply(`Memory limit reached (${MAX_MEMORIES}). Delete an old note first.`);
    return false;
  }
  memories.unshift({ id: Date.now() + Math.random(), text });
  saveMemories();
  return true;
}
function renderTasks() {
  const root = $("taskList");
  if (!root) return;
  root.replaceChildren();
  if (!tasks.length) { root.textContent = "No tasks yet."; return; }
  tasks.forEach(task => {
    const row = document.createElement("div");
    row.className = "task" + (task.done ? " done" : "");
    const check = document.createElement("input");
    check.type = "checkbox";
    check.checked = !!task.done;
    check.setAttribute("aria-label", "Mark task complete");
    check.addEventListener("change", () => { task.done = check.checked; saveTasks(); });
    const label = document.createElement("span");
    label.textContent = task.text;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => { tasks = tasks.filter(x => x.id !== task.id); saveTasks(); });
    row.append(check, label, remove);
    root.append(row);
  });
}
function renderMemories() {
  const root = $("memoryList");
  if (!root) return;
  root.replaceChildren();
  if (!memories.length) { root.textContent = "No saved memories yet."; return; }
  memories.forEach(memory => {
    const row = document.createElement("div");
    row.className = "memory";
    const label = document.createElement("span");
    label.textContent = memory.text;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => { memories = memories.filter(x => x.id !== memory.id); saveMemories(); });
    row.append(label, remove);
    root.append(row);
  });
}
function launchResearch(query) {
  const q = safeText(query, 250);
  if (!q) return;
  $("researchQuery").value = q;
  Object.entries(engines).forEach(([key, buildUrl]) => {
    const link = document.querySelector(`[data-engine="${key}"]`);
    if (link) link.href = buildUrl(q);
  });
  showView("research");
}
function openChatGPT() {
  // Explicit user action only; no automatic tab opening or background requests.
  const tab = window.open("https://chatgpt.com/", "_blank", "noopener,noreferrer");
  if (!tab) reply("Your browser blocked the new tab. Allow pop-ups for this JARVIS site, or open chatgpt.com manually.");
  else reply("ChatGPT opened in a separate tab. This keeps heavy AI processing off your Chromebook's local browser model runtime.");
}
function showView(name) {
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  const target = $(name + "View");
  if (target) target.classList.add("active");
  document.querySelectorAll(".nav[data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === name);
  });
  const titles = {
    assistant: "Good day. How can I help?",
    research: "Research workspace",
    tasks: "Mission control",
    memory: "Personal memory",
    settings: "System configuration"
  };
  $("pageTitle").textContent = titles[name] || "JARVIS";
}
function handleCommand(raw, voice = false) {
  const text = safeText(raw, 500);
  if (!text) return;
  addMessage("user", text);
  $("command").value = "";
  $("chatState").textContent = "Processing";
  const lower = text.toLowerCase();
  let answer = "";

  if (/^(research|search for|search)\s+/i.test(text)) {
    const q = text.replace(/^(research|search for|search)\s+/i, "");
    launchResearch(q);
    answer = `Research links for "${q}" are ready. These open search results; I have not independently reviewed the pages.`;
  } else if (/^(remember|save memory)\s+/i.test(text)) {
    const note = text.replace(/^(remember|save memory)\s+/i, "");
    answer = addMemory(note) ? "Saved in this browser's JARVIS memory." : "I couldn't save that note.";
  } else if (/^(add task:|remind me to)\s*/i.test(text)) {
    const task = text.replace(/^(add task:|remind me to)\s*/i, "");
    answer = addTask(task) ? `Added to your task list: ${safeText(task)}` : "I couldn't add that task.";
  } else if (lower.includes("show my tasks") || lower === "tasks") {
    showView("tasks");
    answer = `You have ${tasks.filter(t => !t.done).length} unfinished task(s).`;
  } else if (lower.includes("show my memories") || lower.includes("what do you remember")) {
    showView("memory");
    answer = `You have ${memories.length} saved browser note(s).`;
  } else if (lower.includes("what time") || lower === "time") {
    answer = `Your Chromebook reports ${new Date().toLocaleTimeString()}.`;
  } else if (lower === "help" || lower.includes("what can you do")) {
    answer = "I can manage tasks, save notes, speak short responses, show your saved items, open research searches, and open ChatGPT in a separate tab for advanced AI. I do not run or download a local AI model.";
  } else if (lower.includes("open chatgpt") || lower.includes("start ai") || lower.includes("cloud ai")) {
    openChatGPT();
    $("chatState").textContent = "Ready for input";
    return;
  } else if (lower.includes("hello") || lower.includes("good morning") || lower.includes("hi jarvis")) {
    answer = "Hello. JARVIS systems are ready. What would you like to organize or research?";
  } else {
    answer = "I can handle tasks, notes, time, and research searches here. For open-ended questions, use the OPEN CHATGPT button below the conversation. No local AI model will be downloaded.";
  }
  reply(answer, voice);
  $("chatState").textContent = "Ready for input";
}

document.querySelectorAll(".nav[data-view]").forEach(button =>
  button.addEventListener("click", () => showView(button.dataset.view))
);
$("sendBtn").addEventListener("click", () => handleCommand($("command").value));
$("command").addEventListener("keydown", event => {
  if (event.key === "Enter") handleCommand($("command").value);
});
document.querySelectorAll(".quick").forEach(button =>
  button.addEventListener("click", () => handleCommand(button.dataset.prompt))
);
$("openCloudAiBtn")?.addEventListener("click", openChatGPT);
$("researchForm").addEventListener("submit", event => {
  event.preventDefault();
  launchResearch($("researchQuery").value);
});
$("taskForm").addEventListener("submit", event => {
  event.preventDefault();
  if (addTask($("taskInput").value)) $("taskInput").value = "";
});
$("memoryForm").addEventListener("submit", event => {
  event.preventDefault();
  if (addMemory($("memoryInput").value)) $("memoryInput").value = "";
});

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
if (SpeechRecognition) {
  $("voiceStatus").textContent = "Available in this browser";
  const recognition = new SpeechRecognition();
  recognition.lang = "en-IN";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => {
    $("micBtn").classList.add("listening");
    $("chatState").textContent = "Listening…";
  };
  recognition.onend = () => {
    $("micBtn").classList.remove("listening");
    $("chatState").textContent = "Ready for input";
  };
  recognition.onerror = () => {
    $("chatState").textContent = "Microphone unavailable";
  };
  recognition.onresult = event => handleCommand(event.results[0][0].transcript, true);
  $("micBtn").addEventListener("click", () => {
    try { recognition.start(); } catch {}
  });
} else {
  $("voiceStatus").textContent = "Not supported in this browser";
  $("micBtn").disabled = true;
}

renderTasks();
renderMemories();

let deferredInstall = null;
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstall = event;
  $("installBtn").hidden = false;
});
$("installBtn").addEventListener("click", async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice;
  deferredInstall = null;
  $("installBtn").hidden = true;
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
