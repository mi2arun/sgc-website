// CEMS Results API client + reference data.
//
// CEMS exposes two read-only, bulk (one-class-per-call) endpoints authenticated
// by an `X-API-Key` header. See website_doc/CEMS_Results_API.md.
//   - Snapshot: all published results of a program+semester (arrears included).
//   - Delta:    students whose results changed since a timestamp (re-evaluation).
//
// The key is read from the server env and MUST NEVER be exposed to the browser.

// Reference data lives in cemsReference (pure, client-safe). Re-exported here so
// existing server imports (`@/lib/cems`) keep working.
export {
  PROGRAMS,
  ACADEMIC_YEARS,
  PROGRAM_OPTIONS,
  SEMESTER_OPTIONS,
  ACADEMIC_YEAR_OPTIONS,
  SEMESTER_ROMAN,
} from './cemsReference'

const DEFAULT_BASE = 'https://cems.apps.sgc.edu.in/api'

export function cemsConfig() {
  const base = (process.env.CEMS_API_BASE || DEFAULT_BASE).replace(/\/$/, '')
  const key = process.env.CEMS_API_KEY || ''
  return { base, key }
}

export function isCemsConfigured(): boolean {
  return Boolean(process.env.CEMS_API_KEY)
}

// ─── API response shapes ────────────────────────────────────────────────────

export type CemsSubject = {
  courseCode: string
  subjectName: string
  credits: number
  maxMarks: number
  marksSecured: number
  result: 'Pass' | 'Fail' | string
}

export type CemsStudent = {
  registrationNumber: string
  fullName: string
  fatherName: string
  dateOfBirth: string // yyyy-MM-dd
  yearOfAdmission: string
  subjects: CemsSubject[]
}

export type SnapshotData = {
  academicYear: string
  academicYearId: number
  programId: number
  programCode: string
  programName: string
  semesterNumber: number
  semesterRoman: string
  snapshotTakenAt: string
  totalStudents: number
  students: CemsStudent[]
}

export type DeltaData = {
  academicYearId: number
  programId: number
  semesterNumber: number
  since: string
  deltaAsOf: string
  changedCount: number
  students: CemsStudent[]
}

export type ClassParams = {
  programId: number
  semesterNumber: number
  academicYearId: number
}

class CemsError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'CemsError'
    this.status = status
  }
}

async function cemsGet<T>(path: string, params: Record<string, string | number>): Promise<T> {
  const { base, key } = cemsConfig()
  if (!key) throw new CemsError(0, 'CEMS_API_KEY is not set on the server.')

  const qs = new URLSearchParams(
    Object.entries(params).map(([k, v]) => [k, String(v)]),
  ).toString()

  const res = await fetch(`${base}${path}?${qs}`, {
    headers: { 'X-API-Key': key, Accept: 'application/json' },
    cache: 'no-store',
  })

  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    // Surface CEMS's own error message but never echo the key.
    const msg = (body && (body.error || body.message)) || `CEMS request failed (${res.status})`
    throw new CemsError(res.status, msg)
  }
  return body.data as T
}

export function fetchSnapshot(p: ClassParams): Promise<SnapshotData> {
  return cemsGet<SnapshotData>('/integration/results/snapshot', {
    programId: p.programId,
    semesterNumber: p.semesterNumber,
    academicYearId: p.academicYearId,
  })
}

export function fetchDelta(p: ClassParams & { since: string }): Promise<DeltaData> {
  return cemsGet<DeltaData>('/integration/results/delta', {
    programId: p.programId,
    semesterNumber: p.semesterNumber,
    academicYearId: p.academicYearId,
    since: p.since,
  })
}

export { CemsError }
