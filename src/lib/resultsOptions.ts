import { getPayload } from 'payload'
import config from '@payload-config'

export type ProgrammeOption = {
  programId: number
  name: string
  code: string
  level: 'UG' | 'PG'
  semesters: number
}
export type YearOption = { academicYearId: number; label: string }

// Reads the CMS-managed Programmes + Academic Years for the public result forms.
// Server-only (used by the result pages). Falls back to empty lists on error so a
// page never crashes — the form just shows no options until the data loads.
export async function getResultsFormOptions(): Promise<{
  programmes: ProgrammeOption[]
  academicYears: YearOption[]
}> {
  try {
    const payload = await getPayload({ config })
    const [progs, yrs] = await Promise.all([
      payload.find({
        collection: 'programmes',
        where: { enabled: { equals: true } },
        sort: 'sortOrder',
        limit: 200,
        depth: 0,
        overrideAccess: true,
      }),
      payload.find({
        collection: 'academic-years',
        where: { enabled: { equals: true } },
        sort: 'sortOrder',
        limit: 50,
        depth: 0,
        overrideAccess: true,
      }),
    ])
    const programmes: ProgrammeOption[] = (progs.docs as Array<Record<string, unknown>>).map((p) => ({
      programId: Number(p.programId),
      name: String(p.name || ''),
      code: String(p.programCode || ''),
      level: (p.level === 'PG' ? 'PG' : 'UG') as 'UG' | 'PG',
      semesters: Number(p.semesters) || 6,
    }))
    const academicYears: YearOption[] = (yrs.docs as Array<Record<string, unknown>>).map((y) => ({
      academicYearId: Number(y.academicYearId),
      label: String(y.label || ''),
    }))
    return { programmes, academicYears }
  } catch {
    return { programmes: [], academicYears: [] }
  }
}
