const $ = (id) => document.getElementById(id);
const KEYS = {tasks:"jarvis_tasks_v1", memories:"jarvis_memories_v1"};
let tasks = JSON.parse(localStorage.getItem(KEYS.tasks) || "[]");
let memories = JSON.parse(localStorage.getItem(KEYS.memories) || "[]");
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
let lastResearch = "";
let localGenerator = null;
let aiLoading = false;
const aiHistory = [];
function addMessage(who, text) {
  const row=document.createElement("div"); row.className=`message ${who}`;
  const avatar=document.createElement("div"); avatar.className="avatar"; avatar.textContent=who==="jarvis"?"J":"Y";
  const body=document.createElement("div"); const name=document.createElement("b"); name.textContent=who==="jarvis"?"JARVIS":"YOU";
  const p=document.createElement("p"); p.textContent=text; body.append(name,p); row.append(avatar,body); $("messages").append(row); $("messages").scrollTop=$("messages").scrollHeight;
}
function speak(text){ if("speechSynthesis" in window){speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(text);u.rate=1;u.pitch=0.95;speechSynthesis.speak(u);} }
function reply(text, voice=false){addMessage("jarvis",text);if(voice)speak(text);}
function saveTasks(){localStorage.setItem(KEYS.tasks,JSON.stringify(tasks));renderTasks();}
function saveMemories(){localStorage.setItem(KEYS.memories,JSON.stringify(memories));renderMemories();}
function addTask(text){tasks.unshift({id:Date.now(),text,done:false});saveTasks();}
function addMemory(text){memories.unshift({id:Date.now(),text});saveMemories();}
function renderTasks(){const root=$("taskList");root.replaceChildren();if(!tasks.length){root.textContent="No tasks yet.";return;}tasks.forEach(t=>{const row=document.createElement("div");row.className="task"+(t.done?" done":"");const check=document.createElement("input");check.type="checkbox";check.checked=t.done;check.addEventListener("change",()=>{t.done=check.checked;saveTasks();});const label=document.createElement("span");label.textContent=t.text;const del=document.createElement("button");del.textContent="Remove";del.addEventListener("click",()=>{tasks=tasks.filter(x=>x.id!==t.id);saveTasks();});row.append(check,label,del);root.append(row);});}
function renderMemories(){const root=$("memoryList");root.replaceChildren();if(!memories.length){root.textContent="No saved memories yet.";return;}memories.forEach(m=>{const row=document.createElement("div");row.className="memory";const label=document.createElement("span");label.textContent=m.text;const del=document.createElement("button");del.textContent="Delete";del.addEventListener("click",()=>{memories=memories.filter(x=>x.id!==m.id);saveMemories();});row.append(label,del);root.append(row);});}
function launchResearch(q){lastResearch=q;$("researchQuery").value=q;Object.entries(engines).forEach(([key,fn])=>{const a=document.querySelector(`[data-engine="${key}"]`);a.href=fn(q);});showView("research");Object.entries(engines).forEach(([key,fn])=>{const a=document.querySelector(`[data-engine="${key}"]`);a.href=fn(q);});}
async function loadLocalAI(){
  if(localGenerator || aiLoading) return;
  aiLoading = true;
  const button = $("loadAiBtn");
  const status = $("aiStatus");
  const state = $("localAiStatus");
  if (button) button.disabled = true;
  if (status) status.textContent = "Loading AI library…";
  if (state) state.textContent = "Loading…";
  try {
    const { pipeline, env } = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1");
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    if (status) status.textContent = "Downloading model files (first use only)…";
    localGenerator = await pipeline("text-generation", "HuggingFaceTB/SmolLM2-360M-Instruct", {
      device: "webgpu",
      dtype: "q4"
    });
    if (status) status.textContent = "Local AI ready · runs on this Chromebook";
    if (state) { state.textContent = "Ready (WebGPU)"; state.className = "ok"; }
    reply("Local AI is ready. Ask me a question. The first model download is complete and should be cached by your browser.");
  } catch (error) {
    console.error(error);
    localGenerator = null;
    if (status) status.textContent = "Could not load: " + (error?.message || "unknown error");
    if (state) { state.textContent = "Load failed"; state.className = "warn"; }
    reply("I couldn't load the local model. Check your connection and reload the page. If the error mentions WebGPU or memory, send me the exact error text and we'll adjust the setup.");
  } finally {
    aiLoading = false;
    if (button) { button.disabled = false; button.textContent = localGenerator ? "LOCAL AI LOADED" : "RETRY LOADING AI"; }
  }
}
async function askLocalAI(question, voice=false){
  if(!localGenerator){
    reply("My local AI brain isn't loaded yet. Select ‘LOAD LOCAL AI BRAIN’ first.", voice);
    return;
  }
  $("chatState").textContent = "Thinking locally…";
  try {
    const recent = aiHistory.slice(-6).map(m => `${m.role === "user" ? "User" : "JARVIS"}: ${m.content}`).join("\n");
    const prompt = `You are JARVIS, a helpful, careful assistant. Answer clearly and concisely. If unsure, say so.\n${recent}\nUser: ${question}\nJARVIS:`;
    const result = await localGenerator(prompt, { max_new_tokens: 120, temperature: 0.7, do_sample: true, return_full_text: false });
    let answer = result?.[0]?.generated_text ?? "I couldn't create a response. Please try again.";
    if (Array.isArray(answer)) answer = answer.map(x => x.content || "").join("");
    answer = String(answer).trim().replace(/^JARVIS:\s*/i, "");
    aiHistory.push({role:"user",content:question},{role:"assistant",content:answer});
    if(aiHistory.length > 12) aiHistory.splice(0, aiHistory.length - 12);
    reply(answer || "I couldn't create a response. Please try again.", voice);
  } catch(error) {
    console.error(error);
    reply("The local model ran into a problem. Try a shorter question or reload JARVIS.", voice);
  } finally {
    $("chatState").textContent = "Ready for input";
  }
}
function handleCommand(raw,voice=false){
  const text=raw.trim();if(!text)return;addMessage("user",text);$("command").value="";$("chatState").textContent="Processing";
  const lower=text.toLowerCase();let answer="";
  if(lower.startsWith("research ")||lower.startsWith("search for ")||lower.startsWith("search ")){
    const q=text.replace(/^(research|search for|search)\s+/i,"");launchResearch(q);answer=`I'll open research links for “${q}” across general search, academic papers, Scholar, YouTube, GitHub, Wikipedia and news. These are search results, not sources I've independently verified.`;
  } else if(lower.startsWith("remember ")||lower.startsWith("save memory ")){
    const note=text.replace(/^(remember|save memory)\s+/i,"");addMemory(note);answer="Saved to this Chromebook's local JARVIS memory.";
  } else if(lower.startsWith("add task:")||lower.startsWith("remind me to ")){
    const task=text.replace(/^(add task:|remind me to)\s*/i,"");addTask(task);answer=`Added to your task list: ${task}`;
  } else if(lower.includes("show my tasks")||lower==="tasks"){
    showView("tasks");answer=tasks.length?`You have ${tasks.filter(t=>!t.done).length} unfinished task(s). Your task list is open.`:"Your task list is empty. You can add a task in Mission Control.";
  } else if(lower.includes("show my memories")||lower.includes("what do you remember")){
    showView("memory");answer=memories.length?`I have ${memories.length} local memory note(s). Your memory list is open.`:"I don't have any saved notes yet.";
  } else if(lower.includes("time")&&lower.includes("what")){
    answer=`Your Chromebook reports the local time as ${new Date().toLocaleTimeString()}.`;
  } else if(lower==="help"||lower.includes("what can you do")){
    answer="I can open multi-source research searches, save local memories, manage a task list, and speak responses. Gmail, WhatsApp sending and cloud AI are not connected in this first build.";
  } else if(lower.includes("hello")||lower.includes("good morning")||lower.includes("hi jarvis")){
    answer="Hello. JARVIS browser systems are online. What would you like to work on?";
  } else {
    if(localGenerator){ askLocalAI(text, voice); return; }
    answer="My local AI brain is not loaded yet. Select ‘LOAD LOCAL AI BRAIN’ below the chat. I can also manage tasks, save notes, and open research searches.";
  }
  reply(answer,voice);$("chatState").textContent="Ready for input";
}
function showView(name){document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));$(name+"View").classList.add("active");document.querySelectorAll(".nav[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===name));const titles={assistant:"Good day. How can I help?",research:"Research workspace",tasks:"Mission control",memory:"Personal memory",settings:"System configuration"};$("pageTitle").textContent=titles[name];}
document.querySelectorAll(".nav[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
$("sendBtn").addEventListener("click",()=>handleCommand($("command").value));
window.jarvisLoadLocalAI = loadLocalAI;
const loadButton = $("loadAiBtn");
if (loadButton) loadButton.addEventListener("click", loadLocalAI);
$("command").addEventListener("keydown",e=>{if(e.key==="Enter")handleCommand($("command").value);});
document.querySelectorAll(".quick").forEach(b=>b.addEventListener("click",()=>handleCommand(b.dataset.prompt)));
$("researchForm").addEventListener("submit",e=>{e.preventDefault();launchResearch($("researchQuery").value);});
$("taskForm").addEventListener("submit",e=>{e.preventDefault();const v=$("taskInput").value.trim();if(v){addTask(v);$("taskInput").value="";}});
$("memoryForm").addEventListener("submit",e=>{e.preventDefault();const v=$("memoryInput").value.trim();if(v){addMemory(v);$("memoryInput").value="";}});
const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(SpeechRecognition){$("voiceStatus").textContent="Available in this browser";const recognition=new SpeechRecognition();recognition.lang="en-IN";recognition.interimResults=false;recognition.onstart=()=>{$("micBtn").classList.add("listening");$("chatState").textContent="Listening…";};recognition.onend=()=>{$("micBtn").classList.remove("listening");$("chatState").textContent="Ready for input";};recognition.onerror=()=>{$("chatState").textContent="Microphone unavailable";};recognition.onresult=e=>handleCommand(e.results[0][0].transcript,true);$("micBtn").addEventListener("click",()=>{try{recognition.start();}catch(e){}});}else{$("voiceStatus").textContent="Not supported in this browser";$("micBtn").disabled=true;}
renderTasks();renderMemories();
let deferredInstall=null;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("installBtn").hidden=false;});
$("installBtn").addEventListener("click",async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$("installBtn").hidden=true;});
if("serviceWorker" in navigator && location.protocol.startsWith("http"))navigator.serviceWorker.register("./sw.js").catch(()=>{});

window.addEventListener("error", (event) => { const s = document.getElementById("aiStatus"); if (s) s.textContent = "JARVIS script error: " + (event.message || "unknown error"); });
window.addEventListener("unhandledrejection", (event) => { const s = document.getElementById("aiStatus"); if (s) s.textContent = "JARVIS startup error: " + String(event.reason || "unknown error"); });
