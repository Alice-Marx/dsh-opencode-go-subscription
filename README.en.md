# dsh-opencode-go-subscription

[![version](https://img.shields.io/badge/version-0.2.0-blue)](https://github.com/Alice-Marx/dsh-opencode-go-subscription/releases)
[![npm](https://img.shields.io/npm/v/dsh-opencode-go-subscription)](https://www.npmjs.com/package/dsh-opencode-go-subscription)
[![license](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![dsh](https://img.shields.io/badge/DSH-0.3.0--rc.5-4D6BFE)](https://github.com/deepseek-ai/deepseek-harness)
[![node](https://img.shields.io/badge/node-%E2%89%A522-339933)](https://nodejs.org)

**Use your OpenCode Go subscription inside DeepSeek Harness (DSH): paste an API key once, get the provider profile written for you, and keep the 5-hour, weekly and monthly quota in sight.**

[README.md](README.md) · 简体中文

![DSH Settings → OpenCode Go: connected, three quota windows, default model](assets/settings.png)

> A real screenshot from DSH 0.3.0-rc.5 in an isolated test profile. The key shown there was masked. The same page was also verified on DSH 0.4.0-rc.2.

## What it solves

DSH 0.3 ships the `opencode-go` pi-ai provider route, but using it takes three manual steps: store `OPENCODE_API_KEY` in the credential store, declare `opencode-go` under `llm-pi-ai`'s `providers`, and switch the default model. And OpenCode Go's rolling 5-hour, weekly and monthly limits do not appear anywhere in DSH — you have to open the console.

This plugin puts all of it on one page:

- **Settings → OpenCode Go**: paste a key, and it verifies, stores, writes the provider profile and sets the default model in one click. Three quota cards show a progress bar, used percent, reset countdown and absolute time.
- **A small pill under the composer**: always shows the `5h · Week · Month` used percentages; click it for the full three-window panel.
- **Disconnect**: removes the key this plugin saved and the provider profile it wrote — only its own fields.
- **Safety**: the key lives only in DSH's credential store (`OPENCODE_API_KEY`) and is sent only to `opencode.ai` from the host. The browser never sees the key or even its tail.

## Quick start

Requires **DSH 0.3.0-rc.5 or DSH 0.4.0-rc.2 and later** (`engines.dsh: ^0.3.0-rc.5 || ^0.4.0-rc.2`) and an OpenCode Go API key (create one in the [OpenCode Console](https://opencode.ai/console)).

### 1. Install

In DSH Desktop / Web: **Plugins → Add plugin**, then enter the package name or a local directory. Or from a terminal:

```bash
# from npm (recommended)
dsh plugin add dsh-opencode-go-subscription

# from GitHub (git required)
dsh plugin add github:Alice-Marx/dsh-opencode-go-subscription

# from a source checkout (links the directory; for development)
dsh plugin add /path/to/dsh-opencode-go-subscription
```

In **Plugins → Add plugin** you can also just enter the npm package name `dsh-opencode-go-subscription`.

npm page: <https://www.npmjs.com/package/dsh-opencode-go-subscription> (`npm view dsh-opencode-go-subscription` shows the version and `dist-tags`).

> The Desktop profile is managed exclusively by the app; `--profile desktop` on the command line is refused. Install from the **Plugins** page on Desktop. Web / Headless use `dsh plugin --profile web add ...`.

After installing, open **Settings → OpenCode Go** (or click the `OpenCode Go` pill under the composer).

### 2. Connect

1. Paste the API key and click **Connect and use OpenCode Go** (中文界面：**连接并启用 OpenCode Go**).
2. The plugin first verifies the key against `GET https://opencode.ai/inference/go/v1/usage`. If accepted, it stores the key as `OPENCODE_API_KEY` in DSH's credential store, writes `opencode-go` under `llm-pi-ai`'s `providers`, and sets the model chosen in the dropdown as the default for new sessions.
3. Once you see **Connected** and the three quota windows, you are done. Back in a conversation the pill shows `OpenCode Go ● 5h 0% ● Week 0% ● Month 0%`.

![The quota pill under the composer and its expanded three-window panel](assets/dock.png)

> The same real run: the pill sits under the composer and expands into three cards for the 5-hour, weekly and monthly windows.

### 3. Start chatting

New sessions use the `opencode-go` model you picked. Existing chats can switch in the composer's model selector; the model list comes from DSH's built-in pi-ai catalog (31 `opencode-go` chat models in 0.3.0-rc.5, 32 in 0.4.0-rc.2). For auxiliary calls without a `sessionId`, the plugin adds a stable `x-opencode-session` header at request-preparation time; ordinary conversation calls get theirs from DSH/pi-ai.

## Details

### Quota windows

OpenCode's usage endpoint returns `rolling` (5-hour rolling), `weekly` and `monthly` windows, where `percent` is the share **already used**:

| Window | Meaning | Reset |
| --- | --- | --- |
| 5-hour window | Current rolling 5-hour quota | `resetsAt` from the API |
| Weekly window | Weekly quota | same |
| Monthly window | Monthly quota | same |

- Percentages ≥ 60% use the warning colour and ≥ 85% the error colour; everything else uses the success colour (all through DSH theme tokens, so light and dark themes follow).
- The host caches usage for 30 s (`cacheMs`); concurrent refreshes for the same key are coalesced. The **Refresh** button sends `?refresh=1` to bypass the cache.
- When a refresh fails the last good values stay on screen marked stale, with a yellow notice.
- 401/403 says the key was rejected; timeouts, network errors and non-JSON responses each have their own message. No blank screens.
- The page re-reads state every 30 s and the pill every 60 s.

### Connection and default model

- **Store the key**: `credentials.set('OPENCODE_API_KEY', key)`. Leaving the field empty never overwrites a saved key.
- **Write the provider**: `settings.mutate('llm-pi-ai', [{op:'set', path:['providers','opencode-go','apiKeyEnv'], value:'OPENCODE_API_KEY'}, {op:'set', path:['providers','opencode-go','displayName'], value:'OpenCode Go'}], revision)`. Only those two fields are set: models, protocols (Anthropic / OpenAI Completions / OpenAI Responses / Google) come from DSH's built-in pi-ai catalog. On a revision conflict it re-reads and retries once.
- **Default model**: `agentDefaultModel.saveSelection({provider:'opencode-go', model})`, which affects new sessions only. You can also change just the default model with **Set as default** without touching the key.
- **Disconnect**: `credentials.unset('OPENCODE_API_KEY')` and removes `providers.opencode-go` — but only if it holds just the `apiKeyEnv` / `displayName` fields this plugin wrote. If you added `timeoutMs`, `models` or other fields yourself, only the key is removed, the provider is kept, and the UI tells you.
- **Legacy key names**: lookup order is `providers.opencode-go.apiKeyEnv` → `OPENCODE_API_KEY` → `OPENCODE_GO_API_KEY` → process environment variables.

### HTTP routes

Everything lives under the same-origin path `/dsh-opencode-go-subscription/*`, returns JSON and sets `cache-control: no-store`. POSTs accept only same-origin / `dsh-app://` origins (checked against `Host`); anything else gets 403.

| Method and path | Purpose |
| --- | --- |
| `GET /state` | Connection state, whether a key resolves, masked hint, provider, default model, model list, usage (`?refresh=1` skips the cache) |
| `POST /setup` | `{apiKey, model?}`: verify → store key → write provider → set default model → return the new state |
| `POST /default-model` | `{model}`: change only the default model (must be in the `opencode-go` catalog) |
| `POST /disconnect` | Remove the key and the provider profile this plugin wrote |

### Options (`config` in `cordis.patch.yml`)

| Key | Default | Meaning |
| --- | --- | --- |
| `usageUrl` | `https://opencode.ai/inference/go/v1/usage` | Official usage endpoint; rarely changed |
| `apiKeyEnv` | `OPENCODE_API_KEY` | Credential-store reference name to write |
| `cacheMs` | `30000` | Host-side usage cache in ms; `0` disables |
| `timeoutMs` | `15000` | Per-request timeout for usage (1000–60000) |

```yaml
- id: opencode-go-subscription
  config:
    cacheMs: 60000
```

## Privacy and safety

- The API key is stored only in DSH's credential store (`<DSH_HOME>/.credentials.yaml`) — never in `cordis.patch.yml`, browser `localStorage` or logs.
- The browser only receives `keyResolved`, `keySource` and a fixed `••••••••`; **no plaintext and no tail**.
- The key is sent only to `https://opencode.ai/inference/go/v1/usage` (`Authorization: Bearer`) for verification and quota. Chat requests go through DSH's `llm-pi-ai` adapter straight to the official endpoints in the pi-ai catalog.
- The plugin does not read OpenCode's local database or `auth.json`, and does not touch other providers' keys.
- Disconnect is the rollback: it removes the key this plugin saved and the provider config it wrote. To fully uninstall, remove `dsh-opencode-go-subscription` from the **Plugins** page.

## Compatibility and known limits

- Tested on **DSH 0.3.0-rc.5** and **DSH 0.4.0-rc.2** (Web, Windows, Edge/Chromium): both versions passed install → settings page → connect → quota → default model → a real chat turn → pill. `engines.dsh` declares `^0.3.0-rc.5 || ^0.4.0-rc.2`.
- The 0.4 pi-ai catalog changed: it adds `deepseek-v4.1-flash-fast`, `glm-5.3-fast`, `kimi-k3.1-pro-fast` and others, removes `muse-ember-1.1-free`, `muse-spark-1.2-contributor` and `muse-spark-1.3-contributor`, and adds five `typesafe-system-one` classifier models (the plugin does not list them). Once connected the list is the live DSH catalog; before connecting it falls back to a 35-model union of the 0.3 and 0.4 catalogs.
- Uses DSH's built-in `opencode-go` provider route. If DSH's pi-ai catalog does not yet list a model (for example one just released in the console), the picker will not show it until DSH is upgraded or you add it yourself under `llm-pi-ai`'s `providers.opencode-go.models`.
- The quota percentage is plan usage as the official API reports it; pay-as-you-go balance spending is not in that endpoint and is not shown.
- The full Web test-profile flow was exercised end to end: install → settings page → connect → default model → a real chat turn → pill.
- Also installed into this machine's DSH Desktop profile through the plugin manager (bundle + link); the host route is registered (unauthenticated requests get 401, not 404). The Desktop window UI was not visually verified; if it does not show up right away, restart DSH Desktop.
- UI copy is available in Simplified Chinese and English; other languages fall back to English.
- No balance billing, multi-account or per-session spend analytics — a different class of feature.

## Troubleshooting

- **"Not connected" while the key is in your environment**: press **Refresh** in Settings. The plugin reads `providers.opencode-go.apiKeyEnv` → `OPENCODE_API_KEY` → `OPENCODE_GO_API_KEY`; if your key uses another variable name, paste it into Settings once.
- **"no credential store" on save**: the profile has no `dsh-credentials-local`, so no credential store is writable. Export `OPENCODE_API_KEY` in that case.
- **"llm-pi-ai settings section is not present"**: `llm-pi-ai` is not enabled in this profile (DSH 0.3's default Web composition includes it). Check **Settings → Models**.
- **A chat reports `MissingSessionID`**: ordinary chats should not; a script calling the Go gateway directly must send the `x-opencode-session` header.
- **Refresh fails**: old data is kept and marked stale. Read the message — HTTP 401/403 is a rejected key; timeouts and network errors point at connectivity or a proxy.

## Development and tests

Plain ESM, no runtime dependencies, no build step.

```bash
node --check index.js client.js lib/usage.js
node --test test/*.test.mjs
```

- `test/usage.test.mjs`: usage payload normalisation, tolerance and masking.
- `test/host.test.mjs`: fake ctx / fetch covering state, setup (verify → store → provider → default model), caching and refresh, stale fallback, network errors, disconnect, HTTP dispatch and same-origin checks. 18 cases.
- Real-environment verification is recorded in [CHANGELOG.md](CHANGELOG.md): installed in an isolated Web profile, connected a real key through the UI, sent an actual `opencode-go` chat turn and got `pong`, captured the settings page and pill.
- Layout: `index.js` (host plugin and routes), `client.js` (settings page and pill via a `window.__ModuleLoader__` factory), `lib/usage.js` (pure helpers), `locale/` (plugin metadata and UI dictionaries), `cordis.patch.yml` (bundle layer).

## Acknowledgements

This is an independent implementation with original code. These projects and sources informed the product and the API facts; thank you:

- **[OpenCode](https://opencode.ai)** — the Go subscription, its official usage endpoint and docs (<https://opencode.ai/docs/console/go/>); the `opencode-go` provider catalog in pi-ai (`@earendil-works/pi-ai`, 1.9.0 bundled in DSH 0.3.0-rc.5, 1.11.0 in 0.4.0-rc.2).
- **[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)** — the `dsh-doc` plugin guides (bundle patch, `settings.section`, `conversation.composer.dock`, `llm-pi-ai/request-headers`, `dsh-settings` `describe`/`mutate`) and its 0.3.0-rc.5 source.
- **[viztor/dsh-opencode-patch](https://github.com/viztor/dsh-opencode-patch)** (MIT) — showed what the OpenCode ecosystem on DSH 0.3 looks like (session affinity, gateway headers, Go quota); no code reused.
- **[yascitom/dsh-opencode-go-box](https://github.com/yascitom/dsh-opencode-go-box)** (MIT) — the three-window (5h/weekly/monthly) quota panel and the pill-under-the-composer interaction idea; no code reused.
- **[BeiZi6/dsh-opencodego-usage](https://github.com/BeiZi6/dsh-opencodego-usage)** (MIT) — same-origin usage proxy and the settings-page quota view as a product shape; no code reused.
- **[Duskriver/dsh-opencode-go](https://github.com/Duskriver/dsh-opencode-go)** (MIT) — a fuller OpenCode Go subscription plugin; confirmed the DSH 0.3 route of "key in the credential store + `providers.opencode-go` + default model"; no code reused.
- **[WquGuru's article](https://x.com/wquguru/article/2087933028882579463)** and the **[NodeSeek thread](https://nodeseek.com/post-875838-1)** — community experience and prompt-cache notes.
- **[@opencode/console](https://www.npmjs.com/package/@opencode/console)** (official DSH plugin) — reference for the `llm-pi-ai/request-headers` listener and `x-opencode-session`; no code reused.

## License

[MIT](LICENSE) © 2026 Alice-Marx

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=Alice-Marx/dsh-opencode-go-subscription&type=Date)](https://star-history.com/#Alice-Marx/dsh-opencode-go-subscription&Date)
