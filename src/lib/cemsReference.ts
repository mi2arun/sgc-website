// Pure CEMS reference data (no env, no fetch) — safe to import from client
// components as well as server code. See website_doc/CEMS_Results_API.md §7.

export const PROGRAMS: Record<number, { code: string; name: string }> = {
  1: { code: 'EN', name: 'B.A English' },
  2: { code: 'BA', name: 'B.B.A' },
  3: { code: 'CA', name: 'B.C.A' },
  4: { code: 'CO', name: 'B.Com' },
  5: { code: 'CR', name: 'B.Com (Corporate Secretaryship)' },
  6: { code: 'CS', name: 'B.Sc Computer Science' },
  7: { code: 'CT', name: 'B.Sc Information Technology' },
  8: { code: 'MA', name: 'B.Sc Mathematics' },
  9: { code: 'PH', name: 'B.Sc Physics' },
  10: { code: 'PEN', name: 'M.A English' },
  11: { code: 'PCO', name: 'M.Com' },
  12: { code: 'PCS', name: 'M.Sc Computer Science' },
  13: { code: 'PMA', name: 'M.Sc Mathematics' },
  14: { code: 'PA', name: 'B.Com (Professional Accounting)' },
}

export const ACADEMIC_YEARS: Record<number, string> = {
  3: '2025-26',
  4: '2026-27',
}

// Payload `select` option lists (value = id as string, so the UI stays readable).
export const PROGRAM_OPTIONS = Object.entries(PROGRAMS).map(([id, p]) => ({
  label: `${p.name} (${p.code})`,
  value: id,
}))

export const SEMESTER_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8'].map((n) => ({
  label: `Semester ${n}`,
  value: n,
}))

export const ACADEMIC_YEAR_OPTIONS = Object.entries(ACADEMIC_YEARS).map(([id, label]) => ({
  label,
  value: id,
}))

export const SEMESTER_ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']
