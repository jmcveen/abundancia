// Bot protection for the "Join the Community" forms (homepage + pop-up).
// Same invisible checks the applications use, plus one for the dotted-Gmail
// trick (Gmail ignores dots, so bots scatter them to reuse one stolen address).
// Every check is invisible to real visitors; dropped bots get a silent 200.

const _hits = new Map<string, number[]>()

export function isRateLimited(ip: string, max = 4, windowMs = 10 * 60_000): boolean {
  const now = Date.now()
  const hits = (_hits.get(ip) || []).filter(t => now - t < windowMs)
  hits.push(now)
  _hits.set(ip, hits)
  return hits.length > max
}

/** Gmail address whose name part carries 3 or more dots, e.g. d.f.a.ndr.ews.1.2@gmail.com */
export function isDottedGmail(email: string): boolean {
  const [local, domain] = email.trim().toLowerCase().split('@')
  if (!local || !domain) return false
  if (domain !== 'gmail.com' && domain !== 'googlemail.com') return false
  return (local.match(/\./g) || []).length >= 3
}

export type LeadGuardResult = { drop: boolean; reason?: string }

export function checkLeadSubmission(body: Record<string, unknown>, ip: string, email: string): LeadGuardResult {
  // 1) Honeypot: a hidden field only bots fill
  if (typeof body._hp === 'string' && body._hp.trim() !== '') return { drop: true, reason: 'honeypot' }
  // 2) Time trap: our forms always send when they were shown; people take more than 3 seconds
  const t0 = Number(body._t)
  if (!t0) return { drop: true, reason: 'no-timestamp' }
  if (Date.now() - t0 < 3000) return { drop: true, reason: 'too-fast' }
  // 3) Dotted-Gmail trick
  if (isDottedGmail(email)) return { drop: true, reason: 'dotted-gmail' }
  // 4) Per-IP rate limit
  if (isRateLimited(ip)) return { drop: true, reason: 'rate-limit' }
  return { drop: false }
}
