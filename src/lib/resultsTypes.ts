// Shared, serialisable types for the public results lookup (no server-only imports,
// so both the server action and client components can use them).

export type ResultMode = 'semester' | 'revaluation'

export type MarksheetSubject = {
  courseCode: string
  subjectName: string
  credits: number | null
  maxMarks: number | null
  marksSecured: number | null
  result: string
  changed: boolean
  // CEMS v2 (optional until the updated API ships; rendered only when present).
  semester?: number | null // the course's own semester (an arrear shows a lower one)
  semesterRoman?: string | null
  courseType?: string | null // e.g. MJD, MID, MLD, AEC, SEC, VAC3
  grade?: string | null
  absent?: boolean | null // AB — student was absent for this course
}

export type StudentResult = {
  registrationNumber: string
  fullName: string
  fatherName: string
  dateOfBirth: string
  yearOfAdmission?: string | null
  programName: string
  programCode: string
  semesterNumber: number
  semesterRoman: string
  academicYear: string
  subjects: MarksheetSubject[]
  totalMarks: number | null
  totalMax: number | null
  overallResult: string
  sgpa?: string | number | null // CEMS v2
  revised: boolean
  revisedAt: string | null
}

export type LookupState = {
  status: 'idle' | 'ok' | 'notfound' | 'error'
  message?: string
  result?: StudentResult | null
  // A fresh single-use nonce for the NEXT submit (the previous one is consumed).
  nonce?: string
}

export const INITIAL_LOOKUP_STATE: LookupState = { status: 'idle' }
