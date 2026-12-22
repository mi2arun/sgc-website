import type { Payload } from 'payload'
import {
  fetchSnapshot,
  PROGRAMS,
  ACADEMIC_YEARS,
  SEMESTER_ROMAN,
  type CemsStudent,
} from './cems'

// ─────────────────────────────────────────────────────────────────────────────
// Sync model: every Sync is a FULL create-or-update of one class
// (program + semester + academic year). We re-pull the whole class from CEMS and,
// per student, CREATE if missing or UPDATE in place if present. Nothing is ever
// deleted or wiped. Any changed marks flag the record as "revised". After the run
// we compare CEMS's total against how many we actually synced, for verification.
// ─────────────────────────────────────────────────────────────────────────────

type ResultClass = {
  id: string | number
  program: string
  semesterNumber: string
  academicYearId: string
  enabled?: boolean
}

type SubjectRow = {
  courseCode?: string
  subjectName?: string
  credits?: number
  maxMarks?: number
  marksSecured?: number
  result?: string
}

function computeTotals(subjects: SubjectRow[]) {
  let totalMarks = 0
  let totalMax = 0
  let anyFail = false
  for (const s of subjects) {
    totalMarks += Number(s.marksSecured) || 0
    totalMax += Number(s.maxMarks) || 0
    if ((s.result || '').toLowerCase() === 'fail') anyFail = true
  }
  return { totalMarks, totalMax, overallResult: anyFail ? 'Fail' : 'Pass' }
}

// Course codes whose marks or pass/fail changed between the stored and incoming lists.
function diffCourses(oldSubs: SubjectRow[], newSubs: SubjectRow[]): string[] {
  const prev = new Map(oldSubs.map((s) => [s.courseCode, s]))
  const changed: string[] = []
  for (const s of newSubs) {
    const old = prev.get(s.courseCode)
    if (!old || Number(old.marksSecured) !== Number(s.marksSecured) || old.result !== s.result) {
      if (s.courseCode) changed.push(s.courseCode)
    }
  }
  return changed
}

type ClassMeta = {
  programId: number
  programCode: string
  programName: string
  semesterNumber: number
  semesterRoman: string
  academicYearId: number
  academicYear: string
}

type UpsertOutcome = 'created' | 'updated' | 'revised'

async function upsertStudent(
  payload: Payload,
  meta: ClassMeta,
  student: CemsStudent,
): Promise<UpsertOutcome> {
  const subjects: SubjectRow[] = (student.subjects || []).map((s) => ({
    courseCode: s.courseCode,
    subjectName: s.subjectName,
    credits: s.credits,
    maxMarks: s.maxMarks,
    marksSecured: s.marksSecured,
    result: s.result,
  }))
  const totals = computeTotals(subjects)

  const { docs } = await payload.find({
    collection: 'exam-results',
    where: {
      and: [
        { registrationNumber: { equals: student.registrationNumber } },
        { programId: { equals: meta.programId } },
        { semesterNumber: { equals: meta.semesterNumber } },
        { academicYearId: { equals: meta.academicYearId } },
        { resultType: { equals: 'semester' } },
      ],
    },
    limit: 1,
    depth: 0,
  })
  const existing = docs[0] as any

  const base = {
    registrationNumber: student.registrationNumber,
    fullName: student.fullName,
    fatherName: student.fatherName,
    dateOfBirth: student.dateOfBirth,
    yearOfAdmission: student.yearOfAdmission,
    programId: meta.programId,
    programCode: meta.programCode,
    programName: meta.programName,
    semesterNumber: meta.semesterNumber,
    semesterRoman: meta.semesterRoman,
    academicYear: meta.academicYear,
    academicYearId: meta.academicYearId,
    resultType: 'semester' as const,
    subjects,
    totalMarks: totals.totalMarks,
    totalMax: totals.totalMax,
    overallResult: totals.overallResult,
    source: 'snapshot' as const,
    lastSyncedAt: new Date().toISOString(),
  }

  // Not in our DB yet → CREATE.
  if (!existing) {
    await payload.create({ collection: 'exam-results', data: { ...base, revised: false } })
    return 'created'
  }

  // Already here → UPDATE in place. If any mark changed, flag it as a revision.
  const changed = diffCourses(existing.subjects || [], subjects)
  const isRevision = changed.length > 0
  await payload.update({
    collection: 'exam-results',
    id: existing.id,
    data: {
      ...base,
      revised: isRevision ? true : existing.revised || false,
      revisedAt: isRevision ? new Date().toISOString() : existing.revisedAt,
      changedCourses: isRevision ? changed.map((c) => ({ courseCode: c })) : existing.changedCourses,
    },
  })
  return isRevision ? 'revised' : 'updated'
}

export type ClassSyncResult = {
  classId: string | number
  label: string
  count: number
  expected: number
  created: number
  updated: number
  revised: number
  verified: boolean
  status: string
  error?: string
}

export async function syncClass(payload: Payload, cls: ResultClass): Promise<ClassSyncResult> {
  const programId = Number(cls.program)
  const semesterNumber = Number(cls.semesterNumber)
  const academicYearId = Number(cls.academicYearId)
  const prog = PROGRAMS[programId]
  const label = `${prog?.name || programId} · Sem ${semesterNumber} · ${ACADEMIC_YEARS[academicYearId] || academicYearId}`

  const meta: ClassMeta = {
    programId,
    programCode: prog?.code || '',
    programName: prog?.name || '',
    semesterNumber,
    semesterRoman: SEMESTER_ROMAN[semesterNumber] || '',
    academicYearId,
    academicYear: ACADEMIC_YEARS[academicYearId] || '',
  }

  try {
    // Always a full pull: create-or-update every student in the class.
    const data = await fetchSnapshot({ programId, semesterNumber, academicYearId })
    const fullMeta: ClassMeta = {
      ...meta,
      programCode: data.programCode || meta.programCode,
      programName: data.programName || meta.programName,
      semesterRoman: data.semesterRoman || meta.semesterRoman,
      academicYear: data.academicYear || meta.academicYear,
    }

    let created = 0
    let updated = 0
    let revised = 0
    for (const student of data.students || []) {
      const r = await upsertStudent(payload, fullMeta, student)
      if (r === 'created') created++
      else if (r === 'revised') { revised++; updated++ }
      else updated++
    }

    const synced = created + updated
    const expected = data.totalStudents ?? (data.students ? data.students.length : synced)
    const verified = synced === expected
    const status =
      `${verified ? '✓' : '⚠'} CEMS ${expected} / synced ${synced}` +
      (revised ? ` · ${revised} revised` : '')

    await payload.update({
      collection: 'result-classes',
      id: cls.id,
      data: {
        studentCount: synced,
        lastStatus: status,
        lastSyncedAt: new Date().toISOString(),
      },
    })

    return { classId: cls.id, label, count: synced, expected, created, updated, revised, verified, status }
  } catch (err: any) {
    const msg = err?.message || 'sync failed'
    await payload
      .update({
        collection: 'result-classes',
        id: cls.id,
        data: { lastStatus: `Error: ${msg}`, lastSyncedAt: new Date().toISOString() },
      })
      .catch(() => {})
    return {
      classId: cls.id,
      label,
      count: 0,
      expected: 0,
      created: 0,
      updated: 0,
      revised: 0,
      verified: false,
      status: 'error',
      error: msg,
    }
  }
}

export async function syncAllEnabled(payload: Payload): Promise<ClassSyncResult[]> {
  const { docs } = await payload.find({
    collection: 'result-classes',
    where: { enabled: { equals: true } },
    limit: 500,
    depth: 0,
  })
  const results: ClassSyncResult[] = []
  for (const cls of docs as any[]) {
    results.push(await syncClass(payload, cls as ResultClass))
  }
  return results
}
