/**
 * dsh-opencode-go-subscription — host half.
 *
 * Connects an OpenCode Go subscription to DeepSeek Harness:
 *   - stores the API key in DSH's credential store (never in settings or files);
 *   - writes the `opencode-go` provider profile into `llm-pi-ai` settings;
 *   - optionally switches the default model to an OpenCode Go model;
 *   - proxies the official Go usage endpoint (rolling / weekly / monthly).
 *
 * Everything is plain ESM on Node built-ins + global fetch: no build step and
 * no runtime dependency to resolve from the profile.
 */
import { createHash, randomUUID } from 'node:crypto'
import { normalizeUsage, maskKey } from './lib/usage.js'

export const name = 'opencode-go-subscription'

const ROUTE = '/dsh-opencode-go-subscription'
const NS = 'llm-pi-ai'
const PROVIDER = 'opencode-go'
const DEFAULT_REF = 'OPENCODE_API_KEY'
const ALT_REFS = ['OPENCODE_API_KEY', 'OPENCODE_GO_API_KEY']
const DEFAULT_USAGE_URL = 'https://opencode.ai/inference/go/v1/usage'
const DEFAULT_TIMEOUT_MS = 15000
const DEFAULT_CACHE_MS = 30000
const BODY_LIMIT = 16 * 1024

/** Offline fallback: union of the opencode-go chat catalogs shipped by pi-ai 1.9.0 (DSH 0.3.0-rc.5) and 1.11.0 (DSH 0.4.0-rc.2). Live catalog from ctx.llm.listModels wins whenever a key is configured. */
export const FALLBACK_MODELS = [
  { id: "beam-contributor", name: "Beam Contributor" },
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5" },
  { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro" },
  { id: "deepseek-v4.1-flash", name: "DeepSeek V4.1 Flash 1214" },
  { id: "deepseek-v4.1-flash-fast", name: "DeepSeek V4.1 Flash 1214 Fast" },
  { id: "gemini-4-argon", name: "Gemini 4 Argon" },
  { id: "glm-5.3", name: "GLM-5.3" },
  { id: "glm-5.3-fast", name: "GLM-5.3 Fast" },
  { id: "glm-5.3-flash", name: "GLM-5.3-Flash" },
  { id: "glm-5.4", name: "GLM-5.4" },
  { id: "gpt-5.6-luna", name: "GPT-5.6 Luna" },
  { id: "gpt-6-luna", name: "GPT-6 Luna" },
  { id: "grok-4.7", name: "Grok 4.7" },
  { id: "hy4", name: "Hy4" },
  { id: "hy4-flash", name: "Hy4 flash" },
  { id: "iceman-contributor-free", name: "Iceman Contributor Free" },
  { id: "kimi-k3", name: "Kimi K3" },
  { id: "kimi-k3.1-pro", name: "Kimi K3.1 Pro" },
  { id: "kimi-k3.1-pro-fast", name: "Kimi K3.1 Pro Fast" },
  { id: "longcat-2.5", name: "LongCat-2.5" },
  { id: "mimo-v2.6-flash", name: "MiMo-V2.6-Flash" },
  { id: "mimo-v2.6-pro", name: "MiMo-V2.6-Pro" },
  { id: "minimax-m3", name: "MiniMax-M3" },
  { id: "minimax-m3.1-flash", name: "MiniMax M3.1 Flash" },
  { id: "minimax-m4", name: "MiniMax M4" },
  { id: "muse-ember-1.1", name: "Muse Ember 1.1" },
  { id: "muse-ember-1.1-free", name: "Muse Ember 1.1 Free" },
  { id: "muse-spark-1.2-contributor", name: "Muse Spark 1.2 Contributor" },
  { id: "muse-spark-1.3-contributor", name: "Muse Spark 1.3 Contributor" },
  { id: "qwen3.7-plus", name: "Qwen3.7 Plus" },
  { id: "qwen3.8-flash", name: "Qwen3.8 Flash" },
  { id: "qwen3.8-max", name: "Qwen3.8 Max" },
  { id: "qwen4-max", name: "Qwen4 Max" },
  { id: "step-5", name: "Step 5" },
  { id: "subq-savant-1.4-free", name: "SubQ Savant 1.4 Free" },
]

function sendJson(res, status, value) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(value))
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Same-origin / desktop-scheme CSRF guard for state-changing routes. */
export function isTrustedOrigin(headers) {
  const origin = headers?.origin
  if (origin === undefined || origin === '') return true
  try {
    const url = new URL(origin)
    if (url.protocol === 'dsh-app:') return true
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    const host = String(headers.host ?? '').toLowerCase()
    const originHost = url.host.toLowerCase()
    if (originHost === host) return true
    const loop = new Set(['localhost', '127.0.0.1', '[::1]'])
    const a = new URL(`http://${host}`)
    const b = new URL(`http://${originHost}`)
    return loop.has(a.hostname) && loop.has(b.hostname) && a.port === b.port
  } catch {
    return false
  }
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buf.length
    if (size > BODY_LIMIT) throw new Error('request body too large')
    chunks.push(buf)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (text === '') return {}
  try {
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    throw new Error('invalid JSON body')
  }
}

/** Validate a pasted API key without ever echoing it. */
export function validateKey(value) {
  if (typeof value !== 'string') return { ok: false, error: 'missing key' }
  const key = value.trim()
  if (key.length === 0) return { ok: false, error: 'missing key' }
  if (key.length < 8 || key.length > 512) return { ok: false, error: 'key length looks wrong' }
  if (!/^[\x21-\x7e]+$/.test(key)) return { ok: false, error: 'key contains whitespace or non-printable characters' }
  return { ok: true, key }
}

/** Fallback routing id for calls whose request carries no sessionId (subagents, aux calls). */
const FALLBACK_SESSION_ID = 'dsh-opencode-go-' + randomUUID()

/**
 * Build the service object used by the HTTP routes. Exported for unit tests.
 * @param {{ ctx: any, config?: any, fetchImpl?: typeof fetch, now?: () => number }} options
 */
export function createService({ ctx, config = {}, fetchImpl = globalThis.fetch, now = () => Date.now() }) {
  const usageUrl = typeof config.usageUrl === 'string' ? config.usageUrl : DEFAULT_USAGE_URL
  const timeoutMs = Number.isFinite(config.timeoutMs) ? Math.max(1000, Math.min(60000, config.timeoutMs)) : DEFAULT_TIMEOUT_MS
  const cacheMs = Number.isFinite(config.cacheMs) ? Math.max(0, config.cacheMs) : DEFAULT_CACHE_MS
  const envRef = typeof config.apiKeyEnv === 'string' && config.apiKeyEnv ? config.apiKeyEnv : DEFAULT_REF

  /** @type {{ keyHash: string, at: number, value: any } | null} */
  let cache = null
  /** @type {{ keyHash: string, promise: Promise<any> } | null} */
  let inflight = null

  const settings = () => (typeof ctx.get === 'function' ? ctx.get('settings') : ctx.settings)
  const credentials = () => (typeof ctx.get === 'function' ? ctx.get('credentials') : ctx.credentials)
  const llm = () => (typeof ctx.get === 'function' ? ctx.get('llm') : ctx.llm)
  const agentDefaultModel = () => (typeof ctx.get === 'function' ? ctx.get('agentDefaultModel') : ctx.agentDefaultModel)

  async function settingsRow() {
    const service = settings()
    if (!service || typeof service.describe !== 'function') return null
    const rows = await service.describe()
    return Array.isArray(rows) ? rows.find(row => row && row.ns === NS) ?? null : null
  }

  function providerProfile(row) {
    const providers = row?.value?.providers
    const profile = providers && typeof providers === 'object' ? providers[PROVIDER] : undefined
    return profile && typeof profile === 'object' ? profile : null
  }

  /** Refs to try, in order: configured provider ref, our default, the legacy alias. */
  function candidateRefs(profile) {
    const refs = []
    if (profile && typeof profile.apiKeyEnv === 'string' && profile.apiKeyEnv) refs.push(profile.apiKeyEnv)
    refs.push(envRef, ...ALT_REFS)
    return [...new Set(refs)]
  }

  async function resolveKey(profile) {
    const store = credentials()
    if (store && typeof store.resolve === 'function') {
      for (const ref of candidateRefs(profile)) {
        try {
          const hit = await store.resolve(ref)
          if (hit && typeof hit.value === 'string' && hit.value.length > 0) {
            return { key: hit.value, ref, source: hit.source ?? 'credentials' }
          }
        } catch { /* keep looking */ }
      }
    }
    for (const ref of candidateRefs(profile)) {
      const value = process.env[ref]
      if (typeof value === 'string' && value.length > 0) return { key: value, ref, source: 'env' }
    }
    return null
  }

  async function credentialStatus(profile) {
    const store = credentials()
    const ref = profile?.apiKeyEnv || envRef
    if (store && typeof store.describe === 'function') {
      try {
        const info = await store.describe(ref)
        return {
          ref,
          configured: Boolean(info?.configured),
          source: info?.source ?? null,
          writable: info?.writable ?? null,
          masked: typeof info?.masked === 'string' ? info.masked : null,
        }
      } catch { /* fall through */ }
    }
    const hit = await resolveKey(profile)
    return {
      ref,
      configured: Boolean(hit),
      source: hit?.source ?? null,
      writable: null,
      masked: hit ? maskKey(hit.key) : null,
    }
  }

  async function defaultModel() {
    try {
      const service = agentDefaultModel()
      if (service && typeof service.currentSelection === 'function') {
        const sel = service.currentSelection()
        if (sel && typeof sel.provider === 'string') return sel
      }
    } catch { /* ignore */ }
    return null
  }

  async function listModels() {
    try {
      const service = llm()
      if (service && typeof service.listModels === 'function') {
        const list = await service.listModels(PROVIDER)
        if (Array.isArray(list) && list.length > 0) {
          return {
            models: list.map(m => ({ id: m.id, name: m.name || m.id })),
            source: 'llm',
          }
        }
      }
    } catch { /* fall back */ }
    return { models: FALLBACK_MODELS, source: 'fallback' }
  }

  async function callUsage(key) {
    let response
    try {
      response = await fetchImpl(usageUrl, {
        method: 'GET',
        headers: {
          authorization: `Bearer ${key}`,
          accept: 'application/json',
          'user-agent': 'dsh-opencode-go-subscription/0.2.0',
        },
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      const timedOut = error && (error.name === 'TimeoutError' || error.name === 'AbortError')
      return { ok: false, code: timedOut ? 'timeout' : 'network', error: timedOut ? 'OpenCode usage request timed out' : 'could not reach opencode.ai' }
    }
    const httpStatus = response.status
    if (httpStatus === 401 || httpStatus === 403) {
      return { ok: false, code: 'unauthorized', httpStatus, error: 'OpenCode rejected this API key (HTTP ' + httpStatus + ')' }
    }
    if (!response.ok) {
      return { ok: false, code: 'http', httpStatus, error: 'OpenCode usage endpoint answered HTTP ' + httpStatus }
    }
    let payload
    try {
      payload = await response.json()
    } catch {
      return { ok: false, code: 'invalid', httpStatus, error: 'OpenCode usage response was not JSON' }
    }
    const normalized = normalizeUsage(payload)
    if (!normalized) return { ok: false, code: 'invalid', httpStatus, error: 'OpenCode usage response had no usable window' }
    return { ok: true, httpStatus, windows: normalized.windows, known: normalized.known }
  }

  /** Cached usage fetch; never returns the key. */
  async function usageFor(key) {
    const keyHash = createHash('sha256').update(key).digest('hex').slice(0, 16)
    if (cache && cache.keyHash === keyHash && now() - cache.at < cacheMs) {
      return { ...cache.value, cached: true }
    }
    if (inflight && inflight.keyHash === keyHash) return inflight.promise
    const promise = (async () => {
      const result = await callUsage(key)
      const value = { ...result, fetchedAt: new Date(now()).toISOString() }
      if (result.ok) cache = { keyHash, at: now(), value }
      else if (cache && cache.keyHash === keyHash) {
        return { ...cache.value, cached: true, stale: true, error: result.error, code: result.code }
      }
      return value
    })()
    inflight = { keyHash, promise }
    try {
      return await promise
    } finally {
      if (inflight && inflight.promise === promise) inflight = null
    }
  }

  async function statePayload({ refresh = false } = {}) {
    let row = null
    let rowError = null
    try { row = await settingsRow() } catch (error) { rowError = errorMessage(error) }
    const profile = providerProfile(row)
    const credential = await credentialStatus(profile)
    const sel = await defaultModel()
    const { models, source } = await listModels()
    const resolved = await resolveKey(profile)
    let usage = null
    if (resolved) {
      if (refresh && cache) cache = null
      usage = await usageFor(resolved.key)
    }
    return {
      ok: true,
      version: '0.2.0',
      credential,
      keyResolved: Boolean(resolved),
      keySource: resolved?.source ?? null,
      keyRef: resolved?.ref ?? null,
      keyHint: resolved ? maskKey(resolved.key) : credential.masked ?? null,
      provider: {
        configured: Boolean(profile),
        displayName: profile?.displayName ?? null,
        apiKeyEnv: profile?.apiKeyEnv ?? null,
      },
      defaultModel: sel,
      defaultIsGo: sel?.provider === PROVIDER,
      models,
      modelsSource: source,
      usage,
      settingsAvailable: Boolean(settings()),
      settingsError: rowError,
      route: ROUTE,
    }
  }

  async function writeProviderProfile(ref) {
    const service = settings()
    if (!service || typeof service.mutate !== 'function') {
      throw new Error('the DSH settings service is unavailable; open Settings → Models and add the opencode-go provider manually')
    }
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const row = await settingsRow()
      if (!row) throw new Error('the llm-pi-ai settings section is not present in this profile')
      const ops = [
        { op: 'set', path: ['providers', PROVIDER, 'apiKeyEnv'], value: ref },
        { op: 'set', path: ['providers', PROVIDER, 'displayName'], value: 'OpenCode Go' },
      ]
      try {
        await service.mutate(NS, ops, row.revision)
        return
      } catch (error) {
        const code = error && (error.code || error.name)
        if (attempt === 0 && (code === 'SETTINGS_CONFLICT' || code === 'SettingsConflictError')) continue
        throw error
      }
    }
  }

  async function handleSetup(body) {
    const checked = validateKey(body.apiKey)
    if (!checked.ok) return { status: 400, body: { ok: false, error: checked.error } }
    const key = checked.key
    const store = credentials()
    if (!store || typeof store.set !== 'function') {
      return { status: 503, body: { ok: false, error: 'DSH has no writable credential store; set OPENCODE_API_KEY in the environment instead' } }
    }

    // Verify the key with the official usage endpoint before storing anything.
    const probe = await callUsage(key)
    if (!probe.ok) {
      const status = probe.code === 'unauthorized' ? 400 : 502
      return { status, body: { ok: false, error: probe.error, code: probe.code } }
    }

    const ref = envRef
    try {
      await store.set(ref, key)
    } catch (error) {
      return { status: 500, body: { ok: false, error: 'could not store the API key: ' + errorMessage(error) } }
    }
    try {
      await writeProviderProfile(ref)
    } catch (error) {
      return { status: 500, body: { ok: false, error: errorMessage(error), stored: true } }
    }

    let savedModel = null
    let warning = null
    if (typeof body.model === 'string' && body.model.trim() !== '') {
      const model = body.model.trim()
      try {
        const { models } = await listModels()
        const known = models.some(m => m.id === model)
        if (!known) {
          warning = 'The provider is connected, but model "' + model + '" is not in the installed catalog; the default model was not changed.'
        } else if (body.setDefault !== false) {
          const service2 = agentDefaultModel()
          if (service2 && typeof service2.saveSelection === 'function') {
            await service2.saveSelection({ provider: PROVIDER, model })
            savedModel = model
          } else {
            warning = 'The provider is connected, but the default-model service is unavailable; pick the model in the composer instead.'
          }
        }
      } catch (error) {
        warning = 'The provider is connected, but the default model could not be saved: ' + errorMessage(error)
      }
    }
    if (cache) cache = null
    const payload = await statePayload({ refresh: true })
    return { status: 200, body: { ...payload, savedModel, warning } }
  }

  async function handleDisconnect() {
    const store = credentials()
    const row = await settingsRow().catch(() => null)
    const profile = providerProfile(row)
    let removedProvider = false
    let leftProvider = false
    if (store && typeof store.unset === 'function') {
      try { await store.unset(envRef) } catch { /* env may still hold a key */ }
    }
    if (profile) {
      const service = settings()
      if (service && typeof service.mutate === 'function') {
        const keys = Object.keys(profile).filter(k => k !== 'apiKeyEnv' && k !== 'displayName')
        if (keys.length === 0) {
          await service.mutate(NS, [{ op: 'unset', path: ['providers', PROVIDER] }], row.revision)
          removedProvider = true
        } else {
          leftProvider = true
        }
      }
    }
    cache = null
    const payload = await statePayload({ refresh: true })
    return {
      status: 200,
      body: {
        ...payload,
        removedProvider,
        leftProvider,
        note: leftProvider
          ? 'The stored key was removed; the opencode-go provider profile was left because it has other custom fields.'
          : 'The stored key and the opencode-go provider profile were removed.',
      },
    }
  }

  async function handleDefaultModel(body) {
    const model = typeof body.model === 'string' ? body.model.trim() : ''
    if (!model) return { status: 400, body: { ok: false, error: 'missing model' } }
    const { models } = await listModels()
    if (!models.some(m => m.id === model)) {
      return { status: 400, body: { ok: false, error: 'model "' + model + '" is not in the opencode-go catalog' } }
    }
    const service = agentDefaultModel()
    if (!service || typeof service.saveSelection !== 'function') {
      return { status: 503, body: { ok: false, error: 'the default-model service is unavailable' } }
    }
    await service.saveSelection({ provider: PROVIDER, model })
    const payload = await statePayload()
    return { status: 200, body: { ...payload, savedModel: model } }
  }

  /** Main route handler: dispatch by method and sub-path. */
  async function handle(req, res, pathname) {
    const sub = pathname.slice(ROUTE.length) || '/state'
    const method = req.method || 'GET'
    try {
      if (sub === '/state' && method === 'GET') {
        const url = new URL(req.url ?? '/', 'http://localhost')
        sendJson(res, 200, await statePayload({ refresh: url.searchParams.get('refresh') === '1' }))
        return
      }
      if (method !== 'POST') {
        sendJson(res, 405, { ok: false, error: 'method not allowed' })
        return
      }
      if (!isTrustedOrigin(req.headers)) {
        sendJson(res, 403, { ok: false, error: 'untrusted origin' })
        return
      }
      const body = await readJsonBody(req)
      if (sub === '/setup') {
        const result = await handleSetup(body)
        sendJson(res, result.status, result.body)
        return
      }
      if (sub === '/disconnect') {
        const result = await handleDisconnect()
        sendJson(res, result.status, result.body)
        return
      }
      if (sub === '/default-model') {
        const result = await handleDefaultModel(body)
        sendJson(res, result.status, result.body)
        return
      }
      sendJson(res, 404, { ok: false, error: 'not found' })
    } catch (error) {
      sendJson(res, 500, { ok: false, error: errorMessage(error) })
    }
  }

  return { handle, statePayload, handleSetup, handleDisconnect, callUsage }
}

/** Cordis plugin entry: mount the same-origin HTTP routes on the web server. */
export function apply(ctx, config = {}) {
  const service = createService({ ctx, config })
  // DSH normally passes a sessionId and pi-ai then adds the required
  // `x-opencode-session` header itself. Auxiliary calls that carry no session
  // would be refused with MissingSessionID, so give them a stable fallback.
  ctx.on('llm-pi-ai/request-headers', (request, headers, next) => {
    try {
      if (request?.provider === PROVIDER && !request.sessionId && !headers.has('x-opencode-session')) {
        headers.set('x-opencode-session', FALLBACK_SESSION_ID)
      }
    } catch { /* never break request preparation */ }
    return next()
  })
  ctx.inject(['webServer'], (host) => {
    host.effect(() => {
      const disposers = [
        host.webServer.register({
          kind: 'prefix',
          path: ROUTE,
          handler: (req, res) => service.handle(req, res, new URL(req.url ?? '/', 'http://localhost').pathname),
        }),
      ]
      return () => { for (const dispose of disposers) dispose() }
    }, 'opencode-go-subscription: http routes')
  })
}
