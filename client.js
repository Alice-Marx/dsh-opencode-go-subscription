window.__ModuleLoader__.load({
  id: 'dsh-opencode-go-subscription',
  factory(require) {
    'use strict'

    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback } = React

    const NS = 'opencode-go-subscription'
    const ROUTE = '/dsh-opencode-go-subscription'
    const WINDOWS = ['rolling', 'weekly', 'monthly']

    // ------------------------------------------------------------------
    // Dictionaries (client locale namespace; metadata lives in locale/*.json)
    // ------------------------------------------------------------------
    const DICT = {
      zh: {
        nav: 'OpenCode Go',
        title: 'OpenCode Go',
        subtitle: '把 OpenCode Go 订阅接入 DeepSeek Harness，并在这里查看 5 小时、每周和每月的额度。',
        'status.connected': '已连接',
        'status.notConnected': '未连接',
        'usage.title': '订阅额度',
        'usage.empty': '连接 API Key 后即可看到 5 小时、每周和每月的额度。',
        'usage.loading': '正在读取额度…',
        'usage.error': '读取额度失败：{error}',
        'usage.stale': '显示的是上次成功读取的数据，本次刷新失败：{error}',
        updated: '更新于 {time}',
        refresh: '刷新',
        refreshing: '刷新中…',
        'window.rolling': '5 小时窗口',
        'window.weekly': '每周窗口',
        'window.monthly': '每月窗口',
        'window.used': '{percent}% 已用',
        'window.resetsIn': '{time} 后重置',
        'window.noReset': '未提供重置时间',
        'setup.title': '连接',
        'setup.description': '密钥保存在 DSH 的凭据库（{ref}），只会发送给 opencode.ai；同时在「设置 → 模型」中写入 opencode-go 提供商。',
        'setup.keyLabel': 'OpenCode Go API Key',
        'setup.keyPlaceholder': '粘贴 API Key 以连接或替换已保存的密钥',
        'setup.keyStored': '已保存密钥 {hint}。留空则保持不变。',
        'setup.getKey': '获取 API Key',
        'setup.connect': '连接并启用 OpenCode Go',
        'setup.save': '保存密钥并重新连接',
        'setup.saving': '正在连接…',
        'setup.done': '已连接。现在可以在对话的模型选择器里选择 opencode-go 的模型。',
        'setup.needKey': '请先粘贴 OpenCode Go API Key。',
        'setup.failed': '连接失败：{error}',
        'setup.modelHint': '连接成功后会把上面选择的模型设为新会话的默认模型。',
        'default.title': '默认模型',
        'default.current': '当前默认：{provider} / {model}',
        'default.none': '尚未设置默认模型。',
        'default.apply': '设为默认',
        'default.applying': '保存中…',
        'default.applied': '已将 {model} 设为新会话的默认模型。',
        'default.hint': '只影响新会话；已有对话可以在输入区的模型选择器里切换。',
        'default.failed': '设置默认模型失败：{error}',
        'disconnect.action': '断开连接',
        'disconnect.confirm': '移除已保存的密钥和 opencode-go 提供商配置？',
        'disconnect.confirmAction': '移除',
        'disconnect.cancel': '取消',
        'disconnect.done': '已断开连接。',
        'disconnect.failed': '断开失败：{error}',
        'error.state': '读取状态失败：{error}',
        'error.network': '无法连接 DSH 宿主，请确认插件已启用。',
        'dock.loading': 'OpenCode Go',
        'dock.notConnected': '未连接 · 在设置中连接',
        'dock.expand': '展开 OpenCode Go 额度详情',
        'dock.collapse': '收起 OpenCode Go 额度详情',
        'dock.manage': '在「设置 → OpenCode Go」中管理',
        'short.rolling': '5 小时',
        'short.weekly': '每周',
        'short.monthly': '每月',
        'time.d': '{n} 天',
        'time.h': '{n} 小时',
        'time.m': '{n} 分钟',
        'time.s': '{n} 秒',
        'time.soon': '即将重置',
        'aria.window': '{label}：已用 {percent}%',
      },
      en: {
        nav: 'OpenCode Go',
        title: 'OpenCode Go',
        subtitle: 'Use your OpenCode Go subscription in DeepSeek Harness and watch the 5-hour, weekly and monthly quota.',
        'status.connected': 'Connected',
        'status.notConnected': 'Not connected',
        'usage.title': 'Subscription quota',
        'usage.empty': 'Connect an API key to see the 5-hour, weekly and monthly quota windows.',
        'usage.loading': 'Reading quota…',
        'usage.error': 'Could not read quota: {error}',
        'usage.stale': 'Showing the last known values — the latest refresh failed: {error}',
        updated: 'Updated {time}',
        refresh: 'Refresh',
        refreshing: 'Refreshing…',
        'window.rolling': '5-hour window',
        'window.weekly': 'Weekly window',
        'window.monthly': 'Monthly window',
        'window.used': '{percent}% used',
        'window.resetsIn': 'Resets in {time}',
        'window.noReset': 'No reset time reported',
        'setup.title': 'Connection',
        'setup.description': 'The key is stored in DSH’s credential store as {ref} and sent only to opencode.ai. The provider profile is written to Settings → Models as opencode-go.',
        'setup.keyLabel': 'OpenCode Go API key',
        'setup.keyPlaceholder': 'Paste a new API key to connect or replace the saved one',
        'setup.keyStored': 'A key is saved ({hint}). Leave the field empty to keep it.',
        'setup.getKey': 'Get an API key',
        'setup.connect': 'Connect and use OpenCode Go',
        'setup.save': 'Save key and reconnect',
        'setup.saving': 'Connecting…',
        'setup.done': 'Connected. You can now pick opencode-go models in the composer’s model selector.',
        'setup.needKey': 'Paste your OpenCode Go API key first.',
        'setup.failed': 'Connection failed: {error}',
        'setup.modelHint': 'After connecting, the model chosen above becomes the default for new sessions.',
        'default.title': 'Default model',
        'default.current': 'Current default: {provider} / {model}',
        'default.none': 'No default model is set.',
        'default.apply': 'Set as default',
        'default.applying': 'Saving…',
        'default.applied': '{model} is now the default for new sessions.',
        'default.hint': 'Applies to new sessions; existing chats keep their model and can switch in the composer.',
        'default.failed': 'Could not set the default model: {error}',
        'disconnect.action': 'Disconnect',
        'disconnect.confirm': 'Remove the stored key and the opencode-go provider profile?',
        'disconnect.confirmAction': 'Remove',
        'disconnect.cancel': 'Cancel',
        'disconnect.done': 'Disconnected.',
        'disconnect.failed': 'Disconnect failed: {error}',
        'error.state': 'Could not read the connection state: {error}',
        'error.network': 'Could not reach the DSH host. Is the plugin enabled?',
        'dock.loading': 'OpenCode Go',
        'dock.notConnected': 'Not connected · connect in Settings',
        'dock.expand': 'Show OpenCode Go quota details',
        'dock.collapse': 'Hide OpenCode Go quota details',
        'dock.manage': 'Manage in Settings → OpenCode Go',
        'short.rolling': '5h',
        'short.weekly': 'Week',
        'short.monthly': 'Month',
        'time.d': '{n}d',
        'time.h': '{n}h',
        'time.m': '{n}m',
        'time.s': '{n}s',
        'time.soon': 'soon',
        'aria.window': '{label}: {percent}% used',
      },
    }

    // ------------------------------------------------------------------
    // Small shared store so the dock and the settings page stay in sync
    // ------------------------------------------------------------------
    const store = {
      state: null,
      error: null,
      loading: false,
      seq: 0,
      subscribers: new Set(),
    }

    function emit() {
      for (const fn of store.subscribers) {
        try { fn() } catch { /* a broken listener must not break others */ }
      }
    }

    function messageOf(error) {
      if (error && error.code === 'network') return null
      return error instanceof Error ? error.message : String(error)
    }

    async function request(path, init) {
      let res
      try {
        res = await fetch(ROUTE + path, init)
      } catch {
        const error = new Error('network')
        error.code = 'network'
        throw error
      }
      let data = null
      try { data = await res.json() } catch { /* non-JSON */ }
      if (!res.ok || !data || data.ok === false) {
        throw new Error((data && (data.error || data.code)) || ('HTTP ' + res.status))
      }
      return data
    }

    async function loadState(force) {
      const seq = ++store.seq
      store.loading = true
      emit()
      try {
        const data = await request('/state' + (force ? '?refresh=1' : ''))
        if (seq !== store.seq) return
        store.state = data
        store.error = null
      } catch (error) {
        if (seq !== store.seq) return
        store.error = messageOf(error) || 'network'
      } finally {
        if (seq === store.seq) {
          store.loading = false
          emit()
        }
      }
    }

    function useStore() {
      const [, bump] = useState(0)
      useEffect(() => {
        const fn = () => bump(x => x + 1)
        store.subscribers.add(fn)
        return () => { store.subscribers.delete(fn) }
      }, [])
      return store
    }

    function useTick(ms) {
      const [now, setNow] = useState(() => Date.now())
      useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), ms)
        return () => clearInterval(timer)
      }, [ms])
      return now
    }

    function useLocaleTick(locale) {
      const [, bump] = useState(0)
      useEffect(() => {
        if (!locale || typeof locale.subscribe !== 'function') return undefined
        return locale.subscribe(() => bump(x => x + 1))
      }, [locale])
    }

    // ------------------------------------------------------------------
    // Formatting helpers
    // ------------------------------------------------------------------
    function toneVar(percent) {
      if (typeof percent !== 'number') return 'var(--dsw-alias-state-idle-primary, #8a8f98)'
      if (percent >= 85) return 'var(--dsw-alias-state-error-primary, #d93025)'
      if (percent >= 60) return 'var(--dsw-alias-state-warn-primary, #b26a00)'
      return 'var(--dsw-alias-state-success-primary, #188038)'
    }

    function formatCountdown(iso, now, t) {
      if (!iso) return null
      const diff = new Date(iso).getTime() - now
      if (!Number.isFinite(diff)) return null
      if (diff <= 0) return t('time.soon')
      const d = Math.floor(diff / 86400000)
      const hours = Math.floor((diff % 86400000) / 3600000)
      const minutes = Math.floor((diff % 3600000) / 60000)
      const seconds = Math.ceil(diff / 1000)
      if (d > 0) return t('time.d', { n: d }) + ' ' + t('time.h', { n: hours })
      if (hours > 0) return t('time.h', { n: hours }) + ' ' + t('time.m', { n: minutes })
      if (minutes > 0) return t('time.m', { n: minutes })
      return t('time.s', { n: seconds })
    }

    function formatWhen(iso, localeId) {
      if (!iso) return ''
      try {
        return new Intl.DateTimeFormat(localeId || undefined, {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        }).format(new Date(iso))
      } catch {
        return String(iso)
      }
    }

    function modelLabel(model) {
      if (!model) return ''
      return model.name && model.name !== model.id ? model.name + ' · ' + model.id : model.id
    }

    // ------------------------------------------------------------------
    // Styles (theme tokens only; scoped class names)
    // ------------------------------------------------------------------
    const CSS = `
.ocg-root { display:flex; flex-direction:column; gap:18px; max-width:760px; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.5; }
.ocg-header { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; }
.ocg-title { margin:0; font-size:20px; font-weight:600; letter-spacing:-0.01em; }
.ocg-sub { margin:4px 0 0; color:var(--dsw-alias-label-secondary); font-size:13px; }
.ocg-pill { flex:none; font-size:12px; padding:2px 10px; border-radius:999px; border:1px solid var(--dsw-alias-border-l1); color:var(--dsw-alias-label-secondary); white-space:nowrap; }
.ocg-pill.ok { color:var(--dsw-alias-state-success-primary); border-color:var(--dsw-alias-state-success-primary); }
.ocg-h3 { margin:0; font-size:14px; font-weight:600; }
.ocg-section { display:flex; flex-direction:column; gap:10px; }
.ocg-section-head { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.ocg-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px,1fr)); gap:10px; }
.ocg-window { border:1px solid var(--dsw-alias-border-l1); border-radius:12px; padding:12px 14px; background:var(--dsw-alias-bg-layer-1); display:flex; flex-direction:column; gap:8px; min-width:0; }
.ocg-window-top { display:flex; justify-content:space-between; align-items:baseline; gap:8px; }
.ocg-window-label { color:var(--dsw-alias-label-secondary); font-size:12px; }
.ocg-window-pct { font-size:18px; font-weight:600; font-variant-numeric:tabular-nums; white-space:nowrap; }
.ocg-bar { height:6px; border-radius:999px; background:var(--dsw-alias-bg-layer-2); overflow:hidden; }
.ocg-bar-fill { height:100%; border-radius:999px; transition:width .3s ease; }
.ocg-window-foot { color:var(--dsw-alias-label-secondary); font-size:12px; display:flex; flex-direction:column; gap:2px; }
.ocg-muted { color:var(--dsw-alias-label-secondary); font-size:12px; }
.ocg-card { border:1px solid var(--dsw-alias-border-l1); border-radius:12px; padding:14px 16px; background:var(--dsw-alias-bg-layer-1); display:flex; flex-direction:column; gap:10px; }
.ocg-note { margin:0; color:var(--dsw-alias-label-secondary); font-size:12px; }
.ocg-form { display:flex; flex-direction:column; gap:10px; }
.ocg-field { display:flex; flex-direction:column; gap:4px; }
.ocg-label { font-size:12px; font-weight:500; }
.ocg-input, .ocg-select { font:inherit; font-size:13px; color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-base); border:1px solid var(--dsw-alias-border-l2); border-radius:8px; padding:7px 9px; min-height:34px; box-sizing:border-box; }
.ocg-select { max-width:100%; }
.ocg-row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
.ocg-btn { font:inherit; font-size:13px; padding:6px 12px; border-radius:8px; border:1px solid var(--dsw-alias-border-l2); background:transparent; color:var(--dsw-alias-label-primary); cursor:pointer; }
.ocg-btn:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); }
.ocg-btn:disabled { opacity:.55; cursor:default; }
.ocg-btn.primary { background:var(--dsw-alias-brand-primary); border-color:transparent; color:#fff; }
.ocg-btn.primary:hover:not(:disabled) { background:var(--dsw-alias-brand-primary); opacity:.92; }
.ocg-btn.danger { color:var(--dsw-alias-state-error-primary); border-color:var(--dsw-alias-state-error-primary); }
.ocg-link { color:var(--dsw-alias-brand-primary); text-decoration:none; }
.ocg-link:hover { text-decoration:underline; }
.ocg-banner { border-radius:8px; padding:8px 10px; font-size:12px; border:1px solid var(--dsw-alias-border-l1); }
.ocg-banner.ok { color:var(--dsw-alias-state-success-primary); border-color:var(--dsw-alias-state-success-primary); }
.ocg-banner.error { color:var(--dsw-alias-state-error-primary); border-color:var(--dsw-alias-state-error-primary); }
.ocg-banner.warn { color:var(--dsw-alias-state-warn-primary); border-color:var(--dsw-alias-state-warn-primary); }
.ocg-empty { margin:0; color:var(--dsw-alias-label-secondary); font-size:13px; padding:14px; border:1px dashed var(--dsw-alias-border-l2); border-radius:12px; }
.ocg-divider { height:1px; background:var(--dsw-alias-border-l1); border:0; margin:0; }
.ocg-dock { display:flex; flex-direction:column; gap:6px; width:100%; font-size:12px; color:var(--dsw-alias-label-secondary); }
.ocg-dock-pill { display:inline-flex; align-items:center; gap:8px; align-self:flex-start; background:transparent; border:1px solid var(--dsw-alias-border-l1); border-radius:999px; padding:2px 10px; font:inherit; color:var(--dsw-alias-label-secondary); cursor:pointer; }
.ocg-dock-pill:hover { background:var(--dsw-alias-bg-layer-2); }
.ocg-dock-name { font-weight:600; color:var(--dsw-alias-label-primary); }
.ocg-dock-metric { display:inline-flex; align-items:center; gap:4px; font-variant-numeric:tabular-nums; white-space:nowrap; }
.ocg-dot { width:6px; height:6px; border-radius:50%; display:inline-block; }
.ocg-dock-panel { border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-1); padding:12px; display:flex; flex-direction:column; gap:10px; max-width:420px; }
.ocg-dock-grid { grid-template-columns:repeat(3, minmax(0,1fr)); gap:8px; }
.ocg-dock-grid .ocg-window { padding:10px 11px; gap:6px; }
.ocg-dock-grid .ocg-window-pct { font-size:16px; }
`

    // ------------------------------------------------------------------
    // Shared pieces
    // ------------------------------------------------------------------
    function WindowCard({ id, win, t, now, localeId }) {
      const percent = win && typeof win.percent === 'number' ? win.percent : null
      const tone = toneVar(percent)
      const rounded = percent === null ? null : Math.round(percent)
      const label = t('window.' + id)
      return h('div', { className: 'ocg-window' },
        h('div', { className: 'ocg-window-top' },
          h('span', { className: 'ocg-window-label' }, label),
          h('span', { className: 'ocg-window-pct', style: { color: tone } }, rounded === null ? '—' : rounded + '%'),
        ),
        h('div', {
          className: 'ocg-bar', role: 'progressbar',
          'aria-label': t('aria.window', { label, percent: rounded === null ? '—' : rounded }),
          'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': rounded === null ? 0 : rounded,
        }, h('div', { className: 'ocg-bar-fill', style: { width: (rounded === null ? 0 : rounded) + '%', background: tone } })),
        h('div', { className: 'ocg-window-foot' },
          h('span', {}, rounded === null ? '—' : t('window.used', { percent: rounded })),
          win && win.resetsAt
            ? h('span', { title: formatWhen(win.resetsAt, localeId) }, t('window.resetsIn', { time: formatCountdown(win.resetsAt, now, t) || '—' }))
            : h('span', {}, t('window.noReset')),
        ),
      )
    }

    function errorText(t, error) {
      return messageOf(error) || t('error.network')
    }

    // ------------------------------------------------------------------
    // Settings section
    // ------------------------------------------------------------------
    function SettingsSection({ t, locale }) {
      useLocaleTick(locale)
      const s = useStore()
      const [key, setKey] = useState('')
      const [model, setModel] = useState('')
      const [busy, setBusy] = useState(null)
      const [message, setMessage] = useState(null)
      const [confirming, setConfirming] = useState(false)
      const now = useTick(30000)

      useEffect(() => { loadState(false) }, [])

      const state = s.state
      const localeId = locale && typeof locale.getSnapshot === 'function' ? locale.getSnapshot().active : undefined
      const connected = Boolean(state && state.keyResolved)
      const models = state && Array.isArray(state.models) ? state.models : []
      const fallbackModel = state && state.defaultIsGo && state.defaultModel ? state.defaultModel.model : 'deepseek-v4.1-flash'
      const selected = model || (models.some(m => m.id === fallbackModel) ? fallbackModel : (models[0] ? models[0].id : fallbackModel))
      const current = state && state.defaultModel

      const say = useCallback((kind, text) => setMessage({ kind, text }), [])

      const onRefresh = useCallback(async () => {
        setBusy('refresh')
        try {
          await loadState(true)
          setMessage(null)
        } finally {
          setBusy(null)
        }
      }, [])

      const onConnect = useCallback(async (event) => {
        if (event && typeof event.preventDefault === 'function') event.preventDefault()
        if (!key.trim()) {
          say('error', t('setup.needKey'))
          return
        }
        setBusy('connect')
        setMessage(null)
        try {
          const data = await request('/setup', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ apiKey: key, model: selected }),
          })
          store.state = data
          store.error = null
          emit()
          setKey('')
          say(data.warning ? 'warn' : 'ok', data.warning || t('setup.done'))
        } catch (error) {
          say('error', t('setup.failed', { error: errorText(t, error) }))
        } finally {
          setBusy(null)
        }
      }, [key, selected, t, say])

      const onSetDefault = useCallback(async () => {
        setBusy('default')
        setMessage(null)
        try {
          const data = await request('/default-model', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ model: selected }),
          })
          store.state = data
          store.error = null
          emit()
          say('ok', t('default.applied', { model: selected }))
        } catch (error) {
          say('error', t('default.failed', { error: errorText(t, error) }))
        } finally {
          setBusy(null)
        }
      }, [selected, t, say])

      const onDisconnect = useCallback(async () => {
        setBusy('disconnect')
        setMessage(null)
        try {
          const data = await request('/disconnect', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
          store.state = data
          store.error = null
          emit()
          setConfirming(false)
          say('ok', t('disconnect.done'))
        } catch (error) {
          say('error', t('disconnect.failed', { error: errorText(t, error) }))
        } finally {
          setBusy(null)
        }
      }, [t, say])

      const usage = state ? state.usage : null
      const hasWindows = Boolean(usage && usage.windows && WINDOWS.some(id => usage.windows[id] && typeof usage.windows[id].percent === 'number'))

      let usageBody
      if (!state) {
        usageBody = h('p', { className: 'ocg-empty' }, t('usage.loading'))
      } else if (!connected) {
        usageBody = h('p', { className: 'ocg-empty' }, t('usage.empty'))
      } else if (hasWindows) {
        usageBody = h(React.Fragment, null,
          h('div', { className: 'ocg-grid' },
            WINDOWS.map(id => h(WindowCard, { key: id, id, win: usage.windows[id], t, now, localeId })),
          ),
          usage.stale
            ? h('div', { className: 'ocg-banner warn', role: 'status' }, t('usage.stale', { error: usage.error || '' }))
            : null,
        )
      } else if (usage && usage.error) {
        usageBody = h('div', { className: 'ocg-banner error', role: 'alert' }, t('usage.error', { error: usage.error }))
      } else {
        usageBody = h('p', { className: 'ocg-empty' }, t('usage.loading'))
      }

      return h('div', { className: 'ocg-root' },
        h('style', null, CSS),
        h('header', { className: 'ocg-header' },
          h('div', null,
            h('h2', { className: 'ocg-title' }, t('title')),
            h('p', { className: 'ocg-sub' }, t('subtitle')),
          ),
          h('span', { className: 'ocg-pill' + (connected ? ' ok' : '') }, connected ? t('status.connected') : t('status.notConnected')),
        ),
        message ? h('div', { className: 'ocg-banner ' + message.kind, role: 'status' }, message.text) : null,
        s.error ? h('div', { className: 'ocg-banner error', role: 'alert' }, t('error.state', { error: s.error })) : null,

        h('section', { className: 'ocg-section' },
          h('div', { className: 'ocg-section-head' },
            h('h3', { className: 'ocg-h3' }, t('usage.title')),
            h('div', { className: 'ocg-row' },
              usage && usage.fetchedAt ? h('span', { className: 'ocg-muted' }, t('updated', { time: formatWhen(usage.fetchedAt, localeId) })) : null,
              h('button', { type: 'button', className: 'ocg-btn', onClick: onRefresh, disabled: busy !== null || s.loading }, busy === 'refresh' || s.loading ? t('refreshing') : t('refresh')),
            ),
          ),
          usageBody,
        ),

        h('section', { className: 'ocg-card' },
          h('h3', { className: 'ocg-h3' }, t('setup.title')),
          h('p', { className: 'ocg-note' }, t('setup.description', { ref: (state && state.credential && state.credential.ref) || 'OPENCODE_API_KEY' })),
          state && state.keyHint ? h('p', { className: 'ocg-note' }, t('setup.keyStored', { hint: state.keyHint })) : null,
          h('form', { className: 'ocg-form', onSubmit: onConnect },
            h('label', { className: 'ocg-field' },
              h('span', { className: 'ocg-label' }, t('setup.keyLabel')),
              h('input', {
                className: 'ocg-input', type: 'password', name: 'opencode-go-api-key', value: key,
                onChange: event => setKey(event.target.value),
                placeholder: t('setup.keyPlaceholder'),
                autoComplete: 'new-password', spellCheck: false, disabled: busy === 'connect',
              }),
            ),
            h('div', { className: 'ocg-row' },
              h('button', { type: 'submit', className: 'ocg-btn primary', disabled: busy === 'connect' },
                busy === 'connect' ? t('setup.saving') : (connected ? t('setup.save') : t('setup.connect'))),
              h('a', { className: 'ocg-link', href: 'https://opencode.ai/console', target: '_blank', rel: 'noreferrer noopener' }, t('setup.getKey')),
            ),
            h('p', { className: 'ocg-note' }, t('setup.modelHint')),
          ),
        ),

        h('section', { className: 'ocg-card' },
          h('h3', { className: 'ocg-h3' }, t('default.title')),
          h('p', { className: 'ocg-note' }, current ? t('default.current', { provider: current.provider, model: current.model }) : t('default.none')),
          h('div', { className: 'ocg-row' },
            h('select', {
              className: 'ocg-select', value: selected, 'aria-label': t('default.title'),
              onChange: event => setModel(event.target.value), disabled: models.length === 0 || busy !== null,
            }, models.map(m => h('option', { key: m.id, value: m.id }, modelLabel(m)))),
            h('button', {
              type: 'button', className: 'ocg-btn', onClick: onSetDefault,
              disabled: busy !== null || models.length === 0 || Boolean(current && current.provider === 'opencode-go' && current.model === selected),
            }, busy === 'default' ? t('default.applying') : t('default.apply')),
          ),
          h('p', { className: 'ocg-note' }, t('default.hint')),
        ),

        (connected || (state && state.provider && state.provider.configured))
          ? h('section', { className: 'ocg-section' },
              h('hr', { className: 'ocg-divider' }),
              confirming
                ? h('div', { className: 'ocg-row' },
                    h('span', { className: 'ocg-note' }, t('disconnect.confirm')),
                    h('button', { type: 'button', className: 'ocg-btn danger', onClick: onDisconnect, disabled: busy === 'disconnect' }, t('disconnect.confirmAction')),
                    h('button', { type: 'button', className: 'ocg-btn', onClick: () => setConfirming(false), disabled: busy === 'disconnect' }, t('disconnect.cancel')),
                  )
                : h('div', null,
                    h('button', { type: 'button', className: 'ocg-btn', onClick: () => setConfirming(true) }, t('disconnect.action')),
                  ),
            )
          : null,
      )
    }

    // ------------------------------------------------------------------
    // Composer dock widget
    // ------------------------------------------------------------------
    function DockWidget({ t, locale }) {
      useLocaleTick(locale)
      const s = useStore()
      const [open, setOpen] = useState(false)
      const now = useTick(30000)

      useEffect(() => {
        loadState(false)
        const timer = setInterval(() => loadState(false), 60000)
        return () => clearInterval(timer)
      }, [])

      const state = s.state
      const localeId = locale && typeof locale.getSnapshot === 'function' ? locale.getSnapshot().active : undefined
      const connected = Boolean(state && state.keyResolved)
      const usage = state ? state.usage : null
      const wins = usage && usage.windows ? usage.windows : null

      const metrics = connected && wins
        ? WINDOWS.map(id => {
            const win = wins[id]
            const percent = win && typeof win.percent === 'number' ? win.percent : null
            return h('span', { key: id, className: 'ocg-dock-metric' },
              h('i', { className: 'ocg-dot', style: { background: toneVar(percent) }, 'aria-hidden': true }),
              t('short.' + id) + ' ' + (percent === null ? '—' : Math.round(percent) + '%'),
            )
          })
        : [h('span', { key: 'nc', className: 'ocg-dock-metric' }, connected ? t('usage.loading') : t('dock.notConnected'))]

      return h('div', { className: 'ocg-dock' },
        h('style', null, CSS),
        h('button', {
          type: 'button', className: 'ocg-dock-pill',
          onClick: () => setOpen(x => !x),
          'aria-expanded': open,
          'aria-label': open ? t('dock.collapse') : t('dock.expand'),
          title: open ? t('dock.collapse') : t('dock.expand'),
        },
          h('span', { className: 'ocg-dock-name' }, t('dock.loading')),
          metrics,
          h('span', { 'aria-hidden': true }, open ? '▴' : '▾'),
        ),
        open
          ? h('div', { className: 'ocg-dock-panel' },
              connected && wins
                ? h('div', { className: 'ocg-grid ocg-dock-grid' }, WINDOWS.map(id => h(WindowCard, { key: id, id, win: wins[id], t, now, localeId })))
                : h('p', { className: 'ocg-note' }, connected ? t('usage.loading') : t('usage.empty')),
              usage && usage.error && connected ? h('div', { className: 'ocg-banner error', role: 'alert' }, t('usage.error', { error: usage.error })) : null,
              h('span', { className: 'ocg-note' }, t('dock.manage')),
            )
          : null,
      )
    }

    // ------------------------------------------------------------------
    // Cordis client entry
    // ------------------------------------------------------------------
    return {
      name: NS,
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh: DICT.zh, en: DICT.en }), NS + ': dictionaries')
        const t = ctx.locale.bind(NS)

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: NS,
          order: 55,
          label: () => t('nav'),
          locale: NS,
          inject: () => ({ t, locale: ctx.locale }),
        }, SettingsSection))

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: NS,
          order: 40,
          locale: NS,
          inject: () => ({ t, locale: ctx.locale }),
        }, DockWidget))
      },
    }
  },
})
