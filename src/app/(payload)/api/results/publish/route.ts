import { getPayload } from 'payload'
import config from '@payload-config'
import { NextResponse } from 'next/server'

// POST /api/results/publish  { classId, published }
// Flips a result class's publish gate. Admin-only (session cookie), or a server
// caller with X-Sync-Secret (same secret as the sync route) for automation.
export async function POST(req: Request) {
  const payload = await getPayload({ config })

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

  try {
    const body = await req.json().catch(() => ({}))
    const classId = body?.classId ? String(body.classId) : undefined
    const published = Boolean(body?.published)
    if (!classId) {
      return NextResponse.json({ success: false, error: 'classId is required' }, { status: 400 })
    }

    // We already authorised above (admin session or sync secret), so override the
    // collection access check here rather than re-deriving the user.
    const updated = await payload.update({
      collection: 'result-classes',
      id: classId,
      data: { published },
      overrideAccess: true,
    })

    return NextResponse.json({ success: true, published: Boolean((updated as any).published) })
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'publish failed' }, { status: 500 })
  }
}
