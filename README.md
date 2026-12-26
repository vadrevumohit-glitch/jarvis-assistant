# JARVIS — ChromeOS Safe Edition v0.5

A lightweight, browser-based PWA for ChromeOS. This version is designed to avoid the local-model download and inference that previously caused device instability.

## What works
- Responsive JARVIS dashboard.
- Chat-style command interface.
- Tasks and notes saved in this browser.
- Task and memory limits to prevent unbounded local storage growth.
- Bounded chat history in the page.
- Browser speech input where supported and text-to-speech output.
- Research links for Google, Bing, arXiv, Scholar, YouTube, GitHub, Wikipedia and Google News.
- Installable PWA with offline app shell.
- An explicit button that opens ChatGPT in a separate tab for advanced AI conversations.

## Device-safety choices
- **No local AI model is included.**
- **No Transformers.js or WebGPU inference is loaded.**
- **No model weights are downloaded.**
- No background model activity or automatic retries.
- No API keys are requested or stored in this public browser app.
- Tasks, memories and chat display have practical limits.

This reduces the main known source of heavy memory use, but no website can guarantee that ChromeOS will never freeze for unrelated reasons.

## Important AI limitation
The ChatGPT button opens ChatGPT separately. It does not embed this ChatGPT conversation inside JARVIS, share your JARVIS notes automatically, or make JARVIS an autonomous computer-control agent. An actual in-app cloud AI connection needs a secure server-side proxy. Never put provider API keys in `app.js`, GitHub Pages, or other public client-side files.

## Commands
- `help`
- `add task: revise physics`
- `remind me to finish homework`
- `remember: project idea`
- `show my tasks`
- `show my memories`
- `research black holes`
- `what time is it`
- `open ChatGPT`

## Deploy on ChromeOS
1. Download and extract the ZIP.
2. Open your GitHub repository.
3. Upload the contents of the `JARVIS_ChromeOS` folder into the repository root, replacing the old files.
4. Commit the changes.
5. Open your GitHub Pages URL and refresh.
6. If using the installed PWA, close it fully and reopen it after the site has updated. If it still shows the old version, open the website in Chrome first and refresh.

## Privacy
Tasks and notes stay in this browser's local storage. They are not cloud-synced. Anyone using the same browser profile may be able to access them. Do not save passwords or sensitive information.
