/* JARVIS Local Brain worker. The model runs locally in this browser. */
"use strict";

let generator = null;
let busy = false;

const MODEL_ID = "onnx-community/SmolLM2-135M-Instruct-ONNX";

self.onmessage = async (event) => {
  const data = event.data || {};
  if (data.type === "load") {
    if (generator || busy) return;
    busy = true;
    try {
      self.postMessage({ type: "status", message: "Starting the local AI engine…" });
      const { pipeline, env } = await import(
        "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2"
      );

      // Keep execution conservative: one WASM thread, no WebGPU.
      env.allowRemoteModels = true;
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      if (env.backends && env.backends.onnx && env.backends.onnx.wasm) {
        env.backends.onnx.wasm.numThreads = 1;
        env.backends.onnx.wasm.proxy = false;
      }

      generator = await pipeline("text-generation", MODEL_ID, {
        dtype: "q4",
        device: "wasm",
        progress_callback: (p) => {
          const total = Number(p.total || 0);
          const loaded = Number(p.loaded || 0);
          const progress = Number.isFinite(p.progress)
            ? Math.max(0, Math.min(100, p.progress))
            : (total > 0 ? Math.max(0, Math.min(100, loaded / total * 100)) : 0);
          self.postMessage({
            type: "progress",
            status: String(p.status || "Downloading model files"),
            file: String(p.file || ""),
            progress
          });
        }
      });

      busy = false;
      self.postMessage({ type: "ready", message: "Local AI brain loaded. Generation runs on this device." });
    } catch (error) {
      busy = false;
      generator = null;
      self.postMessage({ type: "error", message: String(error && error.message ? error.message : error) });
    }
    return;
  }

  if (data.type === "generate") {
    if (!generator || busy) {
      self.postMessage({ type: "error", message: "The model is not ready or is already busy." });
      return;
    }
    busy = true;
    try {
      const promptText = String(data.prompt || "").slice(0, 1800);
      self.postMessage({ type: "status", message: "Thinking locally…" });
      const output = await generator(promptText, {
        max_new_tokens: 64,
        do_sample: false,
        repetition_penalty: 1.08
      });
      let answer = output && output[0] ? String(output[0].generated_text || "") : "";
      if (answer.startsWith(promptText)) answer = answer.slice(promptText.length);
      answer = answer.replace(/<\|im_end\|>|<\|endoftext\|>/g, "").trim();
      busy = false;
      self.postMessage({ type: "answer", text: answer || "I couldn't generate a response. Try a shorter prompt." });
    } catch (error) {
      busy = false;
      self.postMessage({ type: "error", message: String(error && error.message ? error.message : error) });
    }
  }
};
