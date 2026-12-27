# JARVIS ChromeOS — Local Brain v1

This build adds an independent, browser-local language model to the JARVIS interface.

## Model
- SmolLM2 135M Instruct, ONNX community export.
- 4-bit quantized (`q4`) model files.
- Transformers.js 3.7.2.
- CPU/WASM inference, one thread; WebGPU is not used.
- Model ID: `onnx-community/SmolLM2-135M-Instruct-ONNX`
- Model information: https://huggingface.co/onnx-community/SmolLM2-135M-Instruct-ONNX

## Important device warning
The user's Chromebook has approximately 4 GB RAM and previously froze while loading a larger model. This 135M quantized model is much smaller, but browser model inference still uses memory and can slow or freeze a low-memory Chromebook. No browser app can guarantee that ChromeOS will never hang.

For that reason:
- The model never downloads or loads automatically.
- The user must tick a warning acknowledgement and press DOWNLOAD & LOAD BRAIN.
- Before loading, the app checks HTTPS, Web Worker support, WebAssembly, and estimated browser storage (at least 350 MB free).
- Devices reporting less than 4 GB device memory are blocked.
- Inference runs in a separate worker, using CPU/WASM with one thread.
- Generation is limited to 64 new tokens and one request at a time.
- STOP / UNLOAD terminates the worker. A page reload also terminates it.
- The first model download needs internet. Once cached, model weights may be reused by the browser, but browser cache eviction is possible.
- A 135M model is limited: responses can be shallow or incorrect. It does not have live web access.

## Use
1. Upload all files inside `JARVIS_ChromeOS` to the root of your GitHub Pages repository, replacing old files.
2. Commit the changes and open the HTTPS site.
3. Close other tabs/apps before testing.
4. Open JARVIS and manually tick the memory warning acknowledgement.
5. Press DOWNLOAD & LOAD BRAIN. The first download can take time.
6. Use STOP / UNLOAD if the browser becomes slow. If the Chromebook starts freezing, do not keep retrying; close JARVIS and restart the device if necessary.

## Commands
- `help`
- `add task: revise physics`
- `remember: project idea`
- `show my tasks`
- `show my memories`
- `research black holes`

## Privacy
The model prompt is processed in the browser after model download. The model weights are fetched from Hugging Face on first use. Tasks and notes are stored in browser local storage. Do not save passwords or sensitive information.
