# JARVIS — ChromeOS Edition (Prototype 0.1)

A browser-first Progressive Web App starter for Chromebooks that cannot use Linux.

## What works now
- Responsive JARVIS dashboard.
- Chat-style command interface with simple local command handling.
- Browser speech recognition when supported by Chrome and microphone permissions.
- Text-to-speech responses.
- Multi-source research launcher: Google, Bing, arXiv, Google Scholar, YouTube, GitHub, Wikipedia and Google News.
- Local tasks and memory stored in the browser with localStorage.
- PWA manifest and service worker for installation/offline app shell.

## Important limitations
This is a working first-stage shell, **not yet a full AI assistant**. It does not currently:
- Connect to an AI model.
- Read or send Gmail.
- Send WhatsApp messages.
- Read every website or verify every search result.
- Control arbitrary Chromebook applications.

Those features need secure server-side integrations and explicit account authorization. Never paste an API key, Google password, WhatsApp session token, or other secret into `app.js` or a public website.

## Run it on a Chromebook
A PWA must be served from HTTPS (or localhost) to install and use its service worker. Since this Chromebook does not support Linux, use a browser-based static hosting service:
1. On a trusted hosting service that supports static websites, create a new site/project.
2. Upload the contents of this folder (not the ZIP itself if the host asks for files).
3. Publish it using the host's HTTPS URL.
4. Open that URL in Chrome on your Chromebook.
5. Use Chrome's Install icon in the address bar, or the browser menu > Install page as app / Create shortcut (wording varies).
6. Allow microphone access when asked. Voice input requires browser support and a secure HTTPS page.

You may also test `index.html` locally, but service-worker installation and microphone features may not work from a `file://` URL.

## Suggested next development stages
1. Add a secure backend proxy for an AI model (keep keys server-side).
2. Add Google OAuth and Gmail API with minimal scopes.
3. Add supported WhatsApp workflows; personal WhatsApp automation has platform restrictions.
4. Add web-search API integration and source extraction/summarization.
5. Add cloud-synced memory only with an explicit privacy design.

## Privacy
Tasks and memory are stored in this browser's localStorage. Anyone using the same browser profile may be able to access them. Do not store passwords, financial details, or sensitive personal information.


## Local AI update (v0.2)
- Open the Assistant page and select **LOAD LOCAL AI BRAIN**.
- The app loads Transformers.js and the SmolLM2 360M Instruct model from their public hosting services. The first model download is several hundred MB and needs a stable internet connection.
- After downloading, the browser may cache model files for later sessions. This is local inference; prompts are processed in the browser, not sent to an AI chat API.
- The model is small and experimental: it can be inaccurate, slow, or fail on devices with limited memory. Verify important answers.
- WebGPU is required for this build. Gmail and WhatsApp are still not connected.
