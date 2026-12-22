'use server'

import { getPayload } from 'payload'
import config from '@payload-config'
import { cookies, headers } from 'next/headers'
import crypto from 'node:crypto'
import type { LookupState, MarksheetSubject, StudentResult } from '@/lib/resultsTypes'
import { consumeNonce, createNonce, rateLimit, verifyTurnstile } from '@/lib/resultsGuard'

// Server-side student result lookup. The exam-results collection is admin-read-only,
// so results are NEVER listable publicly — a student can only retrieve their OWN
// record by proving identity with registration number + date of birth.
//
// Abuse guard (so a captured request can't be replayed from Postman, and the portal
// can't be scraped): Cloudflare Turnstile + a single-use nonce + campus-safe rate limits.
export async function lookupResult(_prev: LookupState, formData: FormData): Promise<LookupState> {
  // Always hand the client a fresh nonce for its NEXT submit (the old one is consumed).
  const nextNonce = createNonce()
  const fail = (message: string): LookupState => ({ status: 'error', message, nonce: nextNonce })

  const programId = Number(formData.get('programId'))
  const semesterNumber = Number(formData.get('semesterNumber'))
  const academicYearId = Number(formData.get('academicYearId'))
  const registrationNumber = String(formData.get('registrationNumber') || '').trim().toUpperCase()
  const dateOfBirth = String(formData.get('dateOfBirth') || '').trim() // yyyy-MM-dd
  const captchaToken = String(formData.get('cf-turnstile-response') || '')
  const nonce = String(formData.get('nonce') || '')

  if (!programId || !semesterNumber || !academicYearId || !registrationNumber || !dateOfBirth) {
    return fail('Please fill in all fields.')
  }

  // Identify the browser (a random httpOnly cookie) and the client IP.
  const hdrs = await headers()
  const ip = (hdrs.get('x-forwarded-for') || '').split(',')[0].trim() || null
  const jar = await cookies()
  let sid = jar.get('rlsid')?.value
  if (!sid) {
    sid = crypto.randomUUID()
    try {
      jar.set('rlsid', sid, {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 6,
      })
    } catch {
      /* cookies may be read-only in some contexts; the other limits still apply */
    }
  }

  // 1) Rate limit first (cheap, and cuts floods before any external CAPTCHA call).
  //    Per-session and per-regNo are the real controls; IP is only a high flood ceiling
  //    so a whole campus behind one NAT IP is never blocked.
  const rl = await rateLimit([
    { key: `sid:${sid}`, limit: 15, windowSec: 120 },
    { key: `reg:${registrationNumber}`, limit: 8, windowSec: 600 },
    { key: `ip:${ip || 'na'}`, limit: 300, windowSec: 60 },
  ])
  if (!rl.ok) return fail('Too many attempts. Please wait a minute and try again.')

  // 2) CAPTCHA — blocks automated clients; single-use token blocks replay.
  if (!(await verifyTurnstile(captchaToken, ip))) {
    return fail('Please complete the verification and try again.')
  }

  // 3) Single-use nonce — blocks replay of a captured request (even with the same cookie).
  const n = await consumeNonce(nonce)
  if (!n.ok) {
    return fail(
      n.reason === 'replay'
        ? 'This request was already used. Please submit the form again.'
        : 'Your session expired. Please reload the page and try again.',
    )
  }

  // v1 CEMS only produces 'semester' records (re-evaluation is a revision of one,
  // flagged on the record). Arrears arrive inside the same semester list.
  const resultType = 'semester'

  try {
    const payload = await getPayload({ config })

    // Publish gate: results stay hidden until the matching Result Class is published
    // (and, if a window is set, until now is inside [publishFrom, publishUntil]).
    const { docs: classes } = await payload.find({
      collection: 'result-classes',
      where: {
        and: [
          { program: { equals: String(programId) } },
          { semesterNumber: { equals: String(semesterNumber) } },
          { academicYearId: { equals: String(academicYearId) } },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const cls = classes[0] as any
    const now = Date.now()
    const isPublished =
      Boolean(cls?.published) &&
      (!cls?.publishFrom || now >= Date.parse(cls.publishFrom)) &&
      (!cls?.publishUntil || now <= Date.parse(cls.publishUntil))
    if (!isPublished) {
      return {
        status: 'notfound',
        message:
          'Results for this selection have not been published yet. Please check back later.',
        nonce: nextNonce,
      }
    }

    const { docs } = await payload.find({
      collection: 'exam-results',
      where: {
        and: [
          { registrationNumber: { equals: registrationNumber } },
          { dateOfBirth: { equals: dateOfBirth } },
          { programId: { equals: programId } },
          { semesterNumber: { equals: semesterNumber } },
          { academicYearId: { equals: academicYearId } },
          { resultType: { equals: resultType } },
        ],
      },
      limit: 1,
      depth: 0,
      overrideAccess: true, // Local API; we gate by regNo + DOB above, not by collection access.
    })

    const doc = docs[0] as any
    if (!doc) {
      return {
        status: 'notfound',
        message:
          'No result found. Check your registration number, date of birth, and the class you selected.',
        nonce: nextNonce,
      }
    }

    const changedSet = new Set<string>(
      ((doc.changedCourses as any[]) || []).map((c) => c?.courseCode).filter(Boolean),
    )

    const subjects: MarksheetSubject[] = ((doc.subjects as any[]) || []).map((s) => ({
      courseCode: s.courseCode || '',
      subjectName: s.subjectName || '',
      credits: s.credits ?? null,
      maxMarks: s.maxMarks ?? null,
      marksSecured: s.marksSecured ?? null,
      result: s.result || '',
      changed: changedSet.has(s.courseCode),
      // CEMS v2 — populated once the updated API ships; null/undefined until then.
      semester: s.semesterNumber ?? s.semester ?? null,
      semesterRoman: s.semesterRoman ?? null,
      courseType: s.courseType ?? null,
      grade: s.grade ?? null,
      absent: s.absent ?? null,
    }))

    const result: StudentResult = {
      registrationNumber: doc.registrationNumber,
      fullName: doc.fullName || '',
      fatherName: doc.fatherName || '',
      dateOfBirth: doc.dateOfBirth || '',
      yearOfAdmission: doc.yearOfAdmission || null,
      programName: doc.programName || '',
      programCode: doc.programCode || '',
      semesterNumber: doc.semesterNumber,
      semesterRoman: doc.semesterRoman || '',
      academicYear: doc.academicYear || '',
      subjects,
      totalMarks: doc.totalMarks ?? null,
      totalMax: doc.totalMax ?? null,
      overallResult: doc.overallResult || '',
      sgpa: doc.sgpa ?? null,
      revised: Boolean(doc.revised),
      revisedAt: doc.revisedAt || null,
    }

    return { status: 'ok', result, nonce: nextNonce }
  } catch {
    return fail('Something went wrong. Please try again in a moment.')
  }
}
