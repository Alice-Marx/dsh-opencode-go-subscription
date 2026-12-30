import test from 'node:test'
import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createService, isTrustedOrigin, validateKey, FALLBACK_MODELS } from '../index.js'

const KEY = 'oc_sk_test_abcdefghijklmnopqrstuvwxyz012345'
const USAGE = {
  usage: {
    rolling: { status: 'ok', percent: 12.5, resetsAt: '2026-12-30T11:40:08.082Z' },
    weekly: { status: 'ok', percent: 0, resetsAt: '2027-01-04T00:00:00.000Z' },
    monthly: { status: 'ok', percent: 55, resetsAt: '2027-01-29T10:49:23.000Z' },
  },
}

function fakeCtx(initial = {}) {
  const state = {
    credentials: new Map(Object.entries(initial.credentials ?? {})),
    providers: initial.providers ?? {},
    revision: 1,
    selection: initial.selection ?? { provider: 'other', model: 'm1' },
    mutations: [],
    saves: [],
  }
  const ctx = {
    get(name) {
      if (name === 'settings') return settings
      if (name === 'credentials') return credentials
      if (name === 'llm') return llm
      if (name === 'agentDefaultModel') return adm
      return undefined
    },
  }
  const settings = {
    async describe() {
      return [{ ns: 'llm-pi-ai', revision: state.revision, value: { providers: structuredClone(state.providers) } }]
    },
    async mutate(ns, ops, revision) {
      if (revision !== state.revision) {
        const error = new Error('conflict')
        error.code = 'SETTINGS_CONFLICT'
        throw error
      }
      state.mutations.push(ops)
      for (const op of ops) {
        const [, provider, field] = op.path
        if (op.op === 'set') {
          state.providers[provider] = { ...(state.providers[provider] ?? {}), [field]: op.value }
        } else if (op.path.length === 2) {
          delete state.providers[provider]
        } else if (state.providers[provider]) {
          delete state.providers[provider][field]
        }
      }
      state.revision += 1
    },
  }
  const credentials = {
    async resolve(ref) {
      return state.credentials.has(ref) ? { value: state.credentials.get(ref), source: 'file' } : undefined
    },
    async describe(ref) {
      return { configured: state.credentials.has(ref), writable: true, source: 'file' }
    },
    async set(ref, value) { state.credentials.set(ref, value) },
    async unset(ref) { state.credentials.delete(ref) },
  }
  const llm = {
    async listModels() {
      return [{ id: 'deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash' }, { id: 'kimi-k3.1-pro', name: 'Kimi K3.1 Pro' }]
    },
  }
  const adm = {
    currentSelection() { return state.selection },
    async saveSelection(next) { state.selection = next; state.saves.push(next) },
  }
  return { ctx, state }
}

function fakeFetch(responder) {
  const calls = []
  const fn = async (url, init) => {
    calls.push({ url, init })
    const out = typeof responder === 'function' ? responder(url, init) : responder
    if (out instanceof Error) throw out
    const status = out.status ?? 200
    return {
      ok: status >= 200 && status < 300,
      status,
      async json() { return out.json ?? out },
    }
  }
  fn.calls = calls
  return fn
}

test('isTrustedOrigin accepts same-origin, desktop and loopback variants', () => {
  assert.equal(isTrustedOrigin({}), true)
  assert.equal(isTrustedOrigin({ host: 'localhost:3080', origin: 'http://localhost:3080' }), true)
  assert.equal(isTrustedOrigin({ host: '127.0.0.1:3080', origin: 'http://localhost:3080' }), true)
  assert.equal(isTrustedOrigin({ host: 'localhost:3080', origin: 'dsh-app://app' }), true)
  assert.equal(isTrustedOrigin({ host: 'localhost:3080', origin: 'http://evil.example' }), false)
  assert.equal(isTrustedOrigin({ host: 'localhost:3080', origin: 'http://localhost:9999' }), false)
  assert.equal(isTrustedOrigin({ host: 'localhost:3080', origin: 'null' }), false)
})

test('validateKey rejects blanks, whitespace and absurd values', () => {
  assert.deepEqual(validateKey('  oc_sk_abc123  '), { ok: true, key: 'oc_sk_abc123' })
  assert.equal(validateKey('').ok, false)
  assert.equal(validateKey(' short ').ok, false)
  assert.equal(validateKey('oc_sk_has space').ok, false)
  assert.equal(validateKey(null).ok, false)
})

test('state without a key is unconfigured and does not call the usage endpoint', async () => {
  const { ctx } = fakeCtx()
  const fetchImpl = fakeFetch(USAGE)
  const service = createService({ ctx, fetchImpl })
  const state = await service.statePayload()
  assert.equal(state.ok, true)
  assert.equal(state.keyResolved, false)
  assert.equal(state.usage, null)
  assert.equal(state.provider.configured, false)
  assert.equal(fetchImpl.calls.length, 0)
  assert.ok(Array.isArray(state.models) && state.models.length > 0)
})

test('setup rejects an unauthorized key without storing anything', async () => {
  const { ctx, state } = fakeCtx()
  const fetchImpl = fakeFetch({ status: 401, json: { error: 'bad key' } })
  const service = createService({ ctx, fetchImpl })
  const result = await service.handleSetup({ apiKey: KEY })
  assert.equal(result.status, 400)
  assert.equal(result.body.code, 'unauthorized')
  assert.equal(state.credentials.size, 0)
  assert.equal(Object.keys(state.providers).length, 0)
  assert.equal(state.mutations.length, 0)
})

test('setup stores the key, writes the provider profile, saves the default model and returns usage', async () => {
  const { ctx, state } = fakeCtx()
  const fetchImpl = fakeFetch(USAGE)
  const service = createService({ ctx, fetchImpl })
  const result = await service.handleSetup({ apiKey: KEY, model: 'deepseek-v4.1-flash' })
  assert.equal(result.status, 200)
  assert.equal(result.body.ok, true)
  assert.equal(state.credentials.get('OPENCODE_API_KEY'), KEY)
  assert.deepEqual(state.providers['opencode-go'], { apiKeyEnv: 'OPENCODE_API_KEY', displayName: 'OpenCode Go' })
  assert.deepEqual(state.saves, [{ provider: 'opencode-go', model: 'deepseek-v4.1-flash' }])
  assert.equal(result.body.savedModel, 'deepseek-v4.1-flash')
  assert.equal(result.body.keyResolved, true)
  assert.equal(result.body.usage.ok, true)
  assert.equal(result.body.usage.windows.rolling.percent, 12.5)
  assert.equal(fetchImpl.calls[0].init.headers.authorization, 'Bearer ' + KEY)
  // the key must never appear in anything sent to the browser
  const wire = JSON.stringify(result.body)
  assert.ok(!wire.includes(KEY))
  assert.ok(wire.includes('••••'))
})

test('setup keeps the default model when the requested model is unknown', async () => {
  const { ctx, state } = fakeCtx()
  const service = createService({ ctx, fetchImpl: fakeFetch(USAGE) })
  const result = await service.handleSetup({ apiKey: KEY, model: 'not-a-model' })
  assert.equal(result.status, 200)
  assert.equal(result.body.savedModel, null)
  assert.match(result.body.warning, /not in the installed catalog/)
  assert.equal(state.saves.length, 0)
})

test('usage is cached per key and refresh bypasses the cache', async () => {
  const { ctx } = fakeCtx({ credentials: { OPENCODE_API_KEY: KEY } })
  let now = 1000
  const fetchImpl = fakeFetch(USAGE)
  const service = createService({ ctx, fetchImpl, now: () => now, config: { cacheMs: 1000 } })
  const first = await service.statePayload()
  assert.equal(first.usage.ok, true)
  assert.equal(fetchImpl.calls.length, 1)
  now += 500
  await service.statePayload()
  assert.equal(fetchImpl.calls.length, 1)
  now += 800
  await service.statePayload()
  assert.equal(fetchImpl.calls.length, 2)
  await service.statePayload({ refresh: true })
  assert.equal(fetchImpl.calls.length, 3)
})

test('a failed refresh keeps the previous successful usage as stale', async () => {
  const { ctx } = fakeCtx({ credentials: { OPENCODE_API_KEY: KEY } })
  let now = 1000
  let fail = false
  const fetchImpl = fakeFetch(() => fail ? { status: 500, json: {} } : USAGE)
  const service = createService({ ctx, fetchImpl, now: () => now, config: { cacheMs: 1000 } })
  const first = await service.statePayload()
  assert.equal(first.usage.ok, true)
  fail = true
  now += 5000
  const second = await service.statePayload()
  assert.equal(second.usage.ok, true)
  assert.equal(second.usage.stale, true)
  assert.equal(second.usage.windows.weekly.percent, 0)
  assert.match(second.usage.error, /HTTP 500/)
})

test('network failures and timeouts are reported, not thrown', async () => {
  const { ctx } = fakeCtx({ credentials: { OPENCODE_API_KEY: KEY } })
  const timeout = new Error('timed out')
  timeout.name = 'TimeoutError'
  const service = createService({ ctx, fetchImpl: fakeFetch(timeout) })
  const state = await service.statePayload()
  assert.equal(state.usage.ok, false)
  assert.equal(state.usage.code, 'timeout')
  assert.match(state.usage.error, /timed out/)
  const net = createService({ ctx, fetchImpl: fakeFetch(new Error('boom')) })
  const s2 = await net.statePayload()
  assert.equal(s2.usage.code, 'network')
})

test('disconnect removes the stored key and the provider profile we wrote', async () => {
  const { ctx, state } = fakeCtx({
    credentials: { OPENCODE_API_KEY: KEY },
    providers: { 'opencode-go': { apiKeyEnv: 'OPENCODE_API_KEY', displayName: 'OpenCode Go' }, other: { apiKeyEnv: 'X' } },
  })
  const service = createService({ ctx, fetchImpl: fakeFetch(USAGE) })
  const result = await service.handleDisconnect()
  assert.equal(result.status, 200)
  assert.equal(state.credentials.has('OPENCODE_API_KEY'), false)
  assert.equal(state.providers['opencode-go'], undefined)
  assert.deepEqual(state.providers.other, { apiKeyEnv: 'X' })
  assert.equal(result.body.removedProvider, true)
})

test('disconnect leaves a provider profile that has extra custom fields', async () => {
  const { ctx, state } = fakeCtx({
    credentials: { OPENCODE_API_KEY: KEY },
    providers: { 'opencode-go': { apiKeyEnv: 'OPENCODE_API_KEY', displayName: 'OpenCode Go', timeoutMs: 1234 } },
  })
  const service = createService({ ctx, fetchImpl: fakeFetch(USAGE) })
  const result = await service.handleDisconnect()
  assert.equal(result.body.leftProvider, true)
  assert.ok(state.providers['opencode-go'])
  assert.equal(state.credentials.has('OPENCODE_API_KEY'), false)
})

test('HTTP handler dispatches state, rejects unknown routes and untrusted origins', async () => {
  const { ctx } = fakeCtx({ credentials: { OPENCODE_API_KEY: KEY } })
  const service = createService({ ctx, fetchImpl: fakeFetch(USAGE) })

  function call(method, url, body, headers = {}) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(body)])
    req.method = method
    req.url = url
    req.headers = { host: 'localhost:3080', ...headers }
    let status = 0
    let payload = ''
    const res = {
      writeHead(code) { status = code },
      end(chunk) { payload += chunk ?? '' },
    }
    return service.handle(req, res, new URL(url, 'http://localhost').pathname).then(() => ({ status, body: JSON.parse(payload) }))
  }

  const got = await call('GET', '/dsh-opencode-go-subscription/state')
  assert.equal(got.status, 200)
  assert.equal(got.body.keyResolved, true)

  const bad = await call('POST', '/dsh-opencode-go-subscription/setup', JSON.stringify({ apiKey: KEY }), { origin: 'http://evil.example' })
  assert.equal(bad.status, 403)

  const nope = await call('GET', '/dsh-opencode-go-subscription/nope')
  assert.equal(nope.status, 405)

  const missing = await call('POST', '/dsh-opencode-go-subscription/setup', JSON.stringify({ apiKey: '' }), { origin: 'http://localhost:3080' })
  assert.equal(missing.status, 400)

  const broken = await call('POST', '/dsh-opencode-go-subscription/setup', '{oops', { origin: 'http://localhost:3080' })
  assert.equal(broken.status, 500)
})

test('fallback model catalog is unique and non-empty', () => {
  const ids = FALLBACK_MODELS.map(m => m.id)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(ids.includes('deepseek-v4.1-flash'))
  assert.ok(ids.length >= 20)
})
