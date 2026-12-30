# Changelog

## 0.2.0 — 2026-12-30

DSH 0.4.0-rc.2 compatibility.

- **Fixed: DSH 0.4.0-rc.2 rejected 0.1.x as incompatible** (`incompatible-version`: engines.dsh `^0.3.0-rc.5`). DSH 0.4's `evaluatePluginCompatibility` matches `engines.dsh` with SemVer (prereleases included) and an own `engines.dsh` decides alone; `^0.3.0-rc.5` does not include 0.4. Widened to `^0.3.0-rc.5 || ^0.4.0-rc.2`.
- **No runtime API breakage found on 0.4.0-rc.2**: checked the installed 0.4 packages and upgrade guides (v0.4.0-alpha.1/2/3, rc.2). `webServer.register({kind:'prefix'})`, `settings.describe/mutate`, `credentials`, `agentDefaultModel`, `llm.listModels`, the `llm-pi-ai/request-headers` waterfall event (same signature), the `settings.section` and `conversation.composer.dock` slots, and the client `__ModuleLoader__` / locale / slots APIs are unchanged. The pi-ai catalog moved 1.9.0 → 1.11.0; `opencode-go` still exists.
- **Refreshed the offline model fallback**: now a 35-model union of the 0.3.0-rc.5 catalog (31 chat models) and the 0.4.0-rc.2 catalog (32 chat models). Adds `deepseek-v4.1-flash-fast`, `glm-5.3-fast`, `kimi-k3.1-pro-fast`, `muse-ember-1.1`; keeps 0.3-only ids so the pre-connect picker still lists them on 0.3. The live `ctx.llm.listModels('opencode-go')` result still wins after a key is stored; the five `typesafe-system-one` classifier models are not shown.
- Version strings: `version` in `/state` and the usage User-Agent are 0.2.0.

### Verified on DSH 0.4.0-rc.2 (Windows, isolated Web profile, Edge headless via Playwright)

- Fresh `DSH_HOME` + web template profile; `dsh plugin --profile ocg040 add <local dir>` installed the link and the bundle; `dsh --profile ocg040 --no-open --port 38473` booted with no skip/incompatibility warning.
- Settings → OpenCode Go rendered in Chinese; pre-connect it showed the fallback list; connected a real Go key through the form → 已连接, three quota windows (0% used, reset countdowns), default model `opencode-go / deepseek-v4.1-flash`, 32 model options from the 0.4 live catalog; no key text in the page; no console/page errors.
- Sent a real chat message → reply `pong` in 2 s; the composer dock pill showed `OpenCode Go ● 5 小时 0% ● 每周 0% ● 每月 0%` and expanded to the three-window panel.
- 18 unit tests still pass. Not verified: DSH Desktop window after the upgrade (needs reload), 0.4.0 final (rc.2 only), 0.5.x.

## 0.1.1 — 2026-12-30

Docs-only republish so the npm page carries the npm install instructions and npm badge: README (both languages) now lists dsh plugin add dsh-opencode-go-subscription first, links the npm page, and the version badge is 0.1.1. No code changes from 0.1.0.

## 0.1.0 — 2026-12-30

First release. Published to npm as `dsh-opencode-go-subscription@0.1.0`
(<https://www.npmjs.com/package/dsh-opencode-go-subscription>) and on GitHub as
<https://github.com/Alice-Marx/dsh-opencode-go-subscription>.

- npm: installed with `dsh plugin --profile ocgnpm add dsh-opencode-go-subscription@0.1.0` into a
  fresh isolated profile; bundle registered, Web UI opened, **Settings → OpenCode Go** rendered
  and read the profile's key/usage normally (no console errors). The tarball ships 14 files:
  source, locale, icon, cordis patch, READMEs, CHANGELOG, LICENSE and both screenshots
  (tests are not shipped). npm's staged-publishing placeholder `0.0.0-stage` was deprecated;
  `latest` points at `0.1.0`.

### Added

- Host plugin (`index.js`) with same-origin routes under `/dsh-opencode-go-subscription`:
  `GET /state`, `POST /setup`, `POST /default-model`, `POST /disconnect`.
- One-click connection: verifies the key against the official OpenCode Go usage endpoint,
  stores it as `OPENCODE_API_KEY` in DSH's credential store, writes the `opencode-go`
  provider profile into `llm-pi-ai`, and sets the chosen model as the new-session default.
- 5-hour rolling / weekly / monthly quota with used percentage, progress bar, reset countdown
  and reset time; 30 s host cache, stale fallback on refresh failure, explicit 401/403,
  timeout and network errors.
- Settings page **Settings → OpenCode Go** and a collapsible quota pill in
  `conversation.composer.dock`.
- Disconnect removes the stored key and only the provider fields this plugin wrote.
- Adds a stable `x-opencode-session` fallback for auxiliary calls without a `sessionId`.
- English and Simplified Chinese UI; plugin metadata in `locale/en.json`, `locale/zh.json`;
  original icon `icon.svg`.
- Unit tests (`node --test test/*.test.mjs`, 18 cases) for usage normalisation and the host
  service / HTTP handler with fake ctx and fetch.

### Verified (DSH 0.3.0-rc.5, Windows, isolated Web profile)

- Installed with `dsh plugin --profile ocgtest add <local dir>` into a fresh profile
  (`@deepseek-ai/dsh-base` + `@deepseek-ai/dsh-web-app`); bundle row appeared in the profile.
- Opened the real Web UI in headless Edge (Playwright) with the tokenised URL:
  - **Settings → OpenCode Go** renders in Chinese; all 31 `opencode-go` models listed.
  - Connected the real key via the page form → status **已连接**, three windows returned
    (0% used; resets in ~4h / ~4d16h / ~30d), default model set to
    `opencode-go / deepseek-v4.1-flash`, provider written to `cordis.patch.yml` and key
    stored in the test home's `.credentials.yaml`. No key text appeared in the page.
  - Sent a real chat message through the connected model; the reply was `pong`
    (2 s, 21.1K tokens, cache hit 39%), proving the provider config and session header work.
  - Quota pill visible under the composer; expanded panel shows all three windows.
  - No console or page errors in any of the runs.
- Captured real screenshots used in the READMEs: `assets/settings.png`, `assets/dock.png`.
- Not verified: DSH Desktop installation (the desktop profile is managed by the app), DSH
  0.4.x, non-Chinese/English UI locales, a real quota-hit (non-zero) account state.
