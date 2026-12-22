import { getPayload } from 'payload'
import config from '@payload-config'
import { NextResponse } from 'next/server'
import { syncAllEnabled, syncClass } from '@/lib/resultsSync'

// POST /api/results/sync
// Pulls results from CEMS for every enabled result-class (Snapshot first run,
// Delta after). Two ways to authorise:
//   1. A logged-in admin (the "Sync results now" button sends the session cookie).
//   2. A cron / server caller sending  X-Sync-Secret: <RESULTS_SYNC_SECRET>.
// Optional JSON body { "classId": "<id>" } syncs just one class.
export async function POST(req: Request) {
  const payload = await getPayload({ config })

  // ── auth ──
  const secret = process.env.RESULTS_SYNC_SECRET
  const provided = req.headers.get('x-sync-secret')
  let authorised = Boolean(secret && provided && provided === secret)

  if (!authorised) {
    try {
      const { user } = await payload.auth({ headers: req.headers })
      authorised = Boolean(user)
    } catch {
      authorised = false
    }
  }
  if (!authorised) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 })
  }

  if (!process.env.CEMS_API_KEY) {
    return NextResponse.json(
      { success: false, error: 'CEMS_API_KEY is not configured on the server.' },
      { status: 503 },
    )
  }

  try {
    let classId: string | undefined
    try {
      const body = await req.json()
      classId = body?.classId ? String(body.classId) : undefined
    } catch {
      // no body — sync all
    }

    if (classId) {
      const cls = await payload.findByID({ collection: 'result-classes', id: classId, depth: 0 })
      const result = await syncClass(payload, cls as any)
      return NextResponse.json({ success: !result.error, results: [result] })
    }

    const results = await syncAllEnabled(payload)
    const ok = results.every((r) => !r.error)
    return NextResponse.json({ success: ok, count: results.length, results })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'sync failed' }, { status: 500 })
  }
}
