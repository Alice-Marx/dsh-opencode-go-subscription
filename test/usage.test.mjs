import test from 'node:test'
import assert from 'node:assert/strict'
import { clampPercent, maskKey, normalizeUsage, parseReset, remainingPercent } from '../lib/usage.js'

test('normalizes the official usage payload', () => {
  const payload = {
    usage: {
      rolling: { status: 'ok', percent: 12.5, resetsAt: '2026-12-30T11:40:08.082Z' },
      weekly: { status: 'ok', percent: 0, resetsAt: '2027-01-04T00:00:00.000Z' },
      monthly: { status: 'ok', percent: 99.99, resetsAt: '2027-01-29T10:49:23.000Z' },
    },
  }
  const out = normalizeUsage(payload)
  assert.equal(out.known, 3)
  assert.deepEqual(out.windows.rolling, {
    percent: 12.5, resetsAt: '2026-12-30T11:40:08.082Z', status: 'ok',
  })
  assert.equal(out.windows.monthly.percent, 100)
  assert.equal(out.windows.weekly.percent, 0)
})

test('accepts a top-level usage object and used/limit windows', () => {
  const out = normalizeUsage({ rolling: { used: 25, limit: 100 }, weekly: { utilization: 40 } })
  assert.equal(out.known, 2)
  assert.equal(out.windows.rolling.percent, 25)
  assert.equal(out.windows.weekly.percent, 40)
  assert.equal(out.windows.monthly.percent, null)
  assert.equal(out.windows.monthly.status, 'unknown')
  assert.equal(out.windows.rolling.resetsAt, null)
})

test('rejects payloads without any usable window', () => {
  assert.equal(normalizeUsage(null), null)
  assert.equal(normalizeUsage({}), null)
  assert.equal(normalizeUsage({ usage: { rolling: { status: 'ok' } } }), null)
  assert.equal(normalizeUsage('nope'), null)
})

test('clamps and parses numbers defensively', () => {
  assert.equal(clampPercent(150), 100)
  assert.equal(clampPercent(-3), 0)
  assert.equal(clampPercent('42.26'), 42.3)
  assert.equal(clampPercent('abc'), null)
  assert.equal(clampPercent(undefined), null)
  assert.equal(parseReset('not a date'), null)
  assert.equal(parseReset(1798614000), '2026-12-30T07:00:00.000Z')
  assert.equal(parseReset(1798614000000), '2026-12-30T07:00:00.000Z')
  assert.equal(parseReset(''), null)
})

test('remaining percent and key masking', () => {
  assert.equal(remainingPercent(12.5), 87.5)
  assert.equal(remainingPercent(0), 100)
  assert.equal(remainingPercent(null), null)
  assert.equal(maskKey('oc_sk_abcdef1234567890'), '••••••••')
  assert.equal(maskKey(''), null)
  assert.equal(maskKey(null), null)
  assert.ok(!maskKey('oc_sk_abcdef1234567890').includes('abcdef'))
})
