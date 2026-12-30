/**
 * Pure helpers for the OpenCode Go usage payload.
 *
 * The official endpoint (GET https://opencode.ai/inference/go/v1/usage) answers
 *
 *   { "usage": { "rolling": { "status": "ok", "percent": 12, "resetsAt": "..." },
 *                "weekly":  { ... }, "monthly": { ... } } }
 *
 * `percent` is the share already *used* in that window. Everything here is
 * defensive: a missing window, a stringified number or an older `used`/`limit`
 * shape must never crash the settings page.
 */

export const WINDOW_IDS = ['rolling', 'weekly', 'monthly'];

/** Clamp a percentage to [0, 100] and keep at most one decimal. */
export function clampPercent(value) {
  let number = value;
  if (typeof number === 'string' && number.trim() !== '') number = Number(number);
  if (typeof number !== 'number' || !Number.isFinite(number)) return null;
  const clamped = Math.min(100, Math.max(0, number));
  return Math.round(clamped * 10) / 10;
}

/** Normalize a reset timestamp (ISO string, epoch seconds or epoch milliseconds) to ISO. */
export function parseReset(value) {
  let date = null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Epoch seconds are below 1e12 until the year 33658.
    date = new Date(value < 1e12 ? value * 1000 : value);
  } else if (typeof value === 'string' && value.trim() !== '') {
    date = new Date(value);
  }
  if (date === null || Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/**
 * Turn any accepted usage payload into `{ windows: { rolling, weekly, monthly } }`.
 * Returns null when no window carries a usable percentage.
 */
export function normalizeUsage(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const root = payload.usage && typeof payload.usage === 'object' ? payload.usage : payload;
  const windows = {};
  let known = 0;

  for (const id of WINDOW_IDS) {
    const raw = root[id];
    if (!raw || typeof raw !== 'object') {
      windows[id] = { percent: null, resetsAt: null, status: 'unknown' };
      continue;
    }
    let percent = clampPercent(
      raw.percent ?? raw.used_percent ?? raw.usedPercent ?? raw.utilization ?? raw.usage_percent,
    );
    if (percent === null) {
      const used = Number(raw.used);
      const limit = Number(raw.limit);
      if (Number.isFinite(used) && Number.isFinite(limit) && limit > 0) {
        percent = clampPercent((used / limit) * 100);
      }
    }
    const resetsAt = parseReset(raw.resetsAt ?? raw.resets_at ?? raw.resetAt ?? raw.reset_at ?? raw.reset);
    const status = typeof raw.status === 'string' && raw.status ? raw.status : 'ok';
    if (percent !== null) known += 1;
    windows[id] = { percent, resetsAt, status };
  }

  if (known === 0) return null;
  return { windows, known };
}

/** Share left in a window, rounded to one decimal. */
export function remainingPercent(percent) {
  if (typeof percent !== 'number' || !Number.isFinite(percent)) return null;
  return Math.round(Math.max(0, 100 - percent) * 10) / 10;
}

/** Never reveal a key to a browser — not even a tail. */
export function maskKey(key) {
  if (typeof key !== 'string' || key.length === 0) return null;
  return '••••••••';
}
