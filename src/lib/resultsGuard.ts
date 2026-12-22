// NOTE: server-only module — imported only by server actions and server components.
// (The `server-only` npm guard isn't installed in this project, so it's documented here instead.)
import crypto from 'node:crypto'
import { Pool } from 'pg'

// Standalone pool for the lightweight, high-frequency guard tables (nonces +
// rate-limit events). Kept separate from Payload's pool on purpose — these are
// not CMS content and must stay cheap.
let _pool: Pool | null = null
function pool(): Pool {
  if (!_pool) _pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 })
  return _pool
}

const SECRET = process.env.RESULTS_NONCE_SECRET || process.env.PAYLOAD_SECRET || 'dev-insecure-nonce-secret'
const NONCE_TTL_MS = 30 * 60 * 1000 // a form is valid for 30 minutes after it is rendered

// ---- One-time nonce (signed, so it cannot be forged; single-use, so it cannot be replayed) ----

export function createNonce(): string {
  const ts = Date.now().toString(36)
  const rand = crypto.randomBytes(12).toString('hex')
  const sig = crypto.createHmac('sha256', SECRET).update(`${ts}.${rand}`).digest('hex').slice(0, 32)
  return `${ts}.${rand}.${sig}`
}

function nonceSignatureValid(nonce: string): boolean {
  const parts = (nonce || '').split('.')
  if (parts.length !== 3) return false
  const [ts, rand, sig] = parts
  const expected = crypto.createHmac('sha256', SECRET).update(`${ts}.${rand}`).digest('hex').slice(0, 32)
  if (sig.length !== expected.length) return false
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false
  const t = parseInt(ts, 36)
  if (!Number.isFinite(t) || Date.now() - t > NONCE_TTL_MS) return false
  return true
}

// Returns ok:false with reason 'expired' (bad/old signature) or 'replay' (already used).
export async function consumeNonce(nonce: string): Promise<{ ok: boolean; reason?: 'expired' | 'replay' }> {
  if (!nonceSignatureValid(nonce)) return { ok: false, reason: 'expired' }
  try {
    const r = await pool().query(
      'INSERT INTO result_lookup_nonces (nonce) VALUES ($1) ON CONFLICT DO NOTHING RETURNING nonce',
      [nonce],
    )
    if (r.rowCount === 0) return { ok: false, reason: 'replay' }
    return { ok: true }
  } catch {
    // If the guard table is missing or the DB hiccups, fail OPEN so real students
    // are never locked out by an infrastructure problem.
    return { ok: true }
  }
}

// ---- Cloudflare Turnstile verification ----

// Verifies the browser-issued Turnstile token with Cloudflare. Tokens are single-use
// and short-lived, so a copied request replayed from Postman/curl fails here.
// When no secret is configured (e.g. local dev before keys exist) verification is
// skipped so the portal keeps working.
export async function verifyTurnstile(token: string | null, ip: string | null): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  if (!secret) return true // not configured → skip
  if (!token) return false
  try {
    const body = new URLSearchParams({ secret, response: token })
    if (ip) body.set('remoteip', ip)
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
    })
    const data = (await res.json()) as { success?: boolean }
    return data.success === true
  } catch {
    return false // can't verify → reject (fail closed for the CAPTCHA)
  }
}

// ---- Rate limiting (campus-safe: session + regNo are the real controls, IP is only a flood ceiling) ----

export type RateBucket = { key: string; limit: number; windowSec: number }

export async function rateLimit(buckets: RateBucket[]): Promise<{ ok: boolean; retryAfterSec?: number }> {
  try {
    const p = pool()
    for (const b of buckets) {
      const r = await p.query(
        `SELECT count(*)::int AS c FROM result_lookup_events
         WHERE bucket = $1 AND created_at > now() - make_interval(secs => $2)`,
        [b.key, b.windowSec],
      )
      if ((r.rows[0]?.c ?? 0) >= b.limit) return { ok: false, retryAfterSec: b.windowSec }
    }
    // Record this attempt against every bucket.
    const placeholders = buckets.map((_, i) => `($${i + 1})`).join(',')
    await p.query(`INSERT INTO result_lookup_events (bucket) VALUES ${placeholders}`, buckets.map((b) => b.key))
    // Opportunistic cleanup so the tables stay small.
    if (Math.random() < 0.02) {
      await p.query(`DELETE FROM result_lookup_events WHERE created_at < now() - interval '1 day'`)
      await p.query(`DELETE FROM result_lookup_nonces WHERE created_at < now() - interval '1 day'`)
    }
    return { ok: true }
  } catch {
    return { ok: true } // fail OPEN on DB error — never lock students out over infra
  }
}
