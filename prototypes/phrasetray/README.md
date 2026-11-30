# PhraseTray

PhraseTray is an interactive research prototype by Jiaxuan Gong for personal storytelling with photos, words and optional AI assistance. Its design explores how adults with aphasia could retain control over wording, story order and what a listener sees.

[Project page](https://gongjiaxuan.github.io/projects/phrasetray.html) · [Interactive demo](https://gongjiaxuan.github.io/prototypes/phrasetray/?example=booth)

## Try the prototype

The prototype is a static application written in HTML, CSS and JavaScript. It needs no build step.

```sh
python -m http.server 8000
```

Open `http://localhost:8000/?example=booth` in a current Chrome, Edge or Firefox browser. Serve it through HTTP rather than opening `index.html` directly. Microphone access requires localhost or HTTPS and the browser's permission.

Choose **Try the example without an API key** to explore the supplied story. This mode uses preset suggestions and makes no requests to OpenAI. The demo status remains visible in the workspace.

For live AI assistance, enter your own OpenAI API key and choose **Open workspace**. Requests go directly from your browser to OpenAI and use your account's credits. The key is held in the active tab and excluded from saved stories. AI requests may send the selected words or images you choose to use. The current web implementation uses the OpenAI Responses API.

## Interaction

- **Remember** lets the storyteller select a photo detail and add photos or words as story material.
- **Compose** supports ordering and editing moments, optionally pairing two moments and undoing changes.
- **Tell** presents the selected moments and lets the storyteller decide when to reveal the next part.

Stories can be saved on the current device. Clear the saved stories through the interface or browser storage when using a shared computer.

## Current release

This source package publishes the existing V3.1 interaction candidate. The sample story and images are constructed demonstration materials. The prototype remains in development. Evaluation with people with aphasia and communication partners is planned.

Live AI requires a valid user-provided key and an available model service.

## Assets

The Fluent Emoji assets are covered by the accompanying [MIT license](Fluent-Emoji-LICENSE.txt). Supplied story images are example materials. Please preserve the attribution when redistributing the relevant assets.
