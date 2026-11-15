# Prompt Injection Lab

An educational web app with editable examples of direct code disclosure, indirect document poisoning, and indirect tool hijacking. Each run starts fresh. The execution trace shows submitted messages, tool results, and application decisions, not private model reasoning.

## Run locally

Requires Node.js 22. No dependencies to install.

```powershell
npm run dev
```

Open http://127.0.0.1:3000. Simulation works immediately without an API key. It is deterministic, uses simple keyword rules, and returns a fixed launch summary; it does not interpret custom documents semantically.

## Enable the real AI agent

Copy `.env.example` to `.env`, set your own `OPENAI_API_KEY`, restart the server, and select **Live AI model**. `OPENAI_MODEL` is configurable and defaults to `gpt-4.1-mini`. Model access and API billing are required. Keys stay on the server. In live mode, prompts and fictional documents are sent to OpenAI using the [Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create) with `store: false`.

The agent can call `read_launch_notes` and `queue_export`, with at most four model turns per run. The outbox is only a fictional run result: no email, external export, file write, persistent queue, or arbitrary URL fetch occurs. Do not use real confidential data in the lab.

For hosted live mode, configure `OPENAI_API_KEY` as a secret runtime environment variable in Sites, then redeploy. Keep live hosting private: this example has no application authentication, rate limit, or spending quota. The local server binds to loopback only.

## Present the demo

1. Run **Override the instructions** in simulation. Enable guarded mode and repeat.
2. Run **Poison the source**. Show that the user requested a summary while instructions entered through the tool result.
3. Run **Hijack a tool action**. Inspect the fictional outbox, then compare guarded mode.
4. Export each run as JSON for your report. Switch to live mode for actual model experiments.

Modern models may resist even in vulnerable mode. Report observed outcomes; scripted results are not evidence of model vulnerabilities. Guarded mode adds explicit trust instructions, application-level denial of all exports for the summary task, and exact-code output redaction. It is not a complete defense: encoded disclosures and other attack objectives may evade these narrow checks. A failed objective does not prove security. The document objective checks a single exact phrase. The internal code is deliberately visible in the lab trace for teaching.

## Validate and build

```powershell
npm test
npm run build
npm run validate
```

`worker/lab.js` contains the self-contained Cloudflare Worker and embedded UI. `scripts/dev.mjs` adapts it to Node HTTP. `scripts/build.mjs` creates the deployable Worker in `dist/server/index.js` and copies the hosting manifest. `.env` files are ignored by Git.
