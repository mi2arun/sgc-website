import type { ResultMode, StudentResult, MarksheetSubject } from '@/lib/resultsTypes'

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

function fmt(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return Number.isInteger(n) ? String(n) : n.toFixed(1)
}

// yyyy-MM-dd -> dd.mm.yyyy (matches the official statement). Leaves other formats as-is.
function fmtDob(s: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '')
  return m ? `${m[3]}.${m[2]}.${m[1]}` : s || '—'
}

function subjectSem(s: MarksheetSubject, fallback: string): string {
  if (s.semesterRoman) return s.semesterRoman
  if (s.semester) return ROMAN[s.semester] || String(s.semester)
  return fallback || '—'
}

function InfoCell({ label, value }: { label: string; value: string }) {
  return (
    <>
      <td className="w-28 border border-border/70 bg-gray-50 px-3 py-2 text-xs font-semibold text-muted">
        {label}
      </td>
      <td className="border border-border/70 px-3 py-2 text-sm font-medium text-foreground">
        {value || '—'}
      </td>
    </>
  )
}

export default function Marksheet({ result, mode }: { result: StudentResult; mode: ResultMode }) {
  const pass = (result.overallResult || '').toLowerCase() === 'pass'
  const showChanges = mode === 'revaluation' && result.revised
  const semRoman = result.semesterRoman || ROMAN[result.semesterNumber] || String(result.semesterNumber)
  const hasGrade = result.subjects.some((s) => s.grade)
  const hasSgpa = result.sgpa !== null && result.sgpa !== undefined && result.sgpa !== ''

  return (
    <div className="mt-8 overflow-hidden rounded-xl border border-border/70 bg-white shadow-sm print:shadow-none">
      {/* Re-evaluation notice (our addition, not part of the official layout) */}
      {result.revised && (
        <div className="border-b border-accent/30 bg-accent/15 px-6 py-3 text-sm text-primary-dark">
          <span className="font-semibold">Revised result.</span>{' '}
          {result.revisedAt
            ? `Updated after re-totalling / re-evaluation on ${new Date(result.revisedAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}.`
            : 'Updated after re-totalling / re-evaluation.'}
          {showChanges && ' Changed subjects are highlighted below.'}
        </div>
      )}

      {/* Official header */}
      <div className="border-b-2 border-primary px-6 py-6 text-center">
        <img
          src="/logo.png"
          alt="Saradha Gangadharan College"
          className="mx-auto h-16 w-16 object-contain"
        />
        <h2 className="mt-2 text-2xl font-bold tracking-tight text-primary">
          Saradha Gangadharan College
        </h2>
        <p className="text-sm font-semibold text-foreground">(Autonomous)</p>
        <p className="mt-0.5 text-xs text-muted">Affiliated to Pondicherry University</p>
        <p className="mt-3 text-sm font-semibold uppercase tracking-wider text-primary-dark">
          Provisional Statement of Marks
        </p>
      </div>

      {/* Student details */}
      <div className="px-6 pt-5">
        <table className="w-full border-collapse">
          <tbody>
            <tr>
              <td
                colSpan={4}
                className="border border-border/70 bg-primary/5 px-3 py-2 text-center text-sm font-bold text-primary"
              >
                {result.programName}
                {result.programCode ? ` (${result.programCode})` : ''}
              </td>
            </tr>
            <tr>
              <InfoCell label="Name" value={result.fullName} />
              <InfoCell label="Reg. No." value={result.registrationNumber} />
            </tr>
            <tr>
              <InfoCell label="Father's Name" value={result.fatherName} />
              <InfoCell label="Y.O.A" value={result.yearOfAdmission || ''} />
            </tr>
            <tr>
              <InfoCell label="Semester" value={semRoman} />
              <InfoCell label="D.O.B" value={fmtDob(result.dateOfBirth)} />
            </tr>
          </tbody>
        </table>
      </div>

      {/* Marks table */}
      <div className="overflow-x-auto px-6 pt-4">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-gray-50 text-primary-dark">
              <th rowSpan={2} className="border border-border/70 px-2 py-2 text-center font-semibold">Sem.</th>
              <th rowSpan={2} className="border border-border/70 px-3 py-2 text-left font-semibold">Subject Name</th>
              <th rowSpan={2} className="border border-border/70 px-2 py-2 text-center font-semibold">Course</th>
              <th rowSpan={2} className="border border-border/70 px-2 py-2 text-center font-semibold">Credits</th>
              <th colSpan={2} className="border border-border/70 px-2 py-1.5 text-center font-semibold">Marks</th>
              {hasGrade && <th rowSpan={2} className="border border-border/70 px-2 py-2 text-center font-semibold">Grade</th>}
              <th rowSpan={2} className="border border-border/70 px-2 py-2 text-center font-semibold">Result</th>
            </tr>
            <tr className="bg-gray-50 text-muted">
              <th className="border border-border/70 px-2 py-1.5 text-center font-semibold">Max</th>
              <th className="border border-border/70 px-2 py-1.5 text-center font-semibold">Secured</th>
            </tr>
          </thead>
          <tbody>
            {result.subjects.map((s, i) => {
              const subjPass = (s.result || '').toLowerCase() === 'pass'
              const highlight = showChanges && s.changed
              return (
                <tr key={`${s.courseCode}-${i}`} className={highlight ? 'bg-accent/10' : ''}>
                  <td className="border border-border/70 px-2 py-2 text-center text-muted">
                    {subjectSem(s, semRoman)}
                  </td>
                  <td className="border border-border/70 px-3 py-2">
                    <span className="font-medium text-foreground">{s.subjectName || '—'}</span>
                    {s.courseCode && (
                      <span className="ml-2 font-mono text-[11px] text-muted">{s.courseCode}</span>
                    )}
                    {highlight && (
                      <span className="ml-2 inline-block rounded bg-accent px-1.5 py-0.5 align-middle text-[10px] font-semibold text-primary-dark">
                        updated
                      </span>
                    )}
                  </td>
                  <td className="border border-border/70 px-2 py-2 text-center text-muted">{s.courseType || '—'}</td>
                  <td className="border border-border/70 px-2 py-2 text-center text-muted">{fmt(s.credits)}</td>
                  <td className="border border-border/70 px-2 py-2 text-center text-muted">{fmt(s.maxMarks)}</td>
                  <td className="border border-border/70 px-2 py-2 text-center font-semibold">
                    {s.absent ? <span className="text-danger">AB</span> : fmt(s.marksSecured)}
                  </td>
                  {hasGrade && (
                    <td className="border border-border/70 px-2 py-2 text-center font-medium">{s.grade || '—'}</td>
                  )}
                  <td className="border border-border/70 px-2 py-2 text-center">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${subjPass ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>
                      {s.result || '—'}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Totals / SGPA / overall result */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-muted">
          <span>
            Total: <span className="font-semibold text-foreground">{fmt(result.totalMarks)}</span>
            {result.totalMax ? <span> / {fmt(result.totalMax)}</span> : null}
          </span>
          {hasSgpa && (
            <span>
              SGPA: <span className="font-semibold text-foreground">{result.sgpa}</span>
            </span>
          )}
        </div>
        <div className={`rounded-full px-4 py-1.5 text-sm font-bold ${pass ? 'bg-success/15 text-success' : 'bg-danger/15 text-danger'}`}>
          {result.overallResult ? `Result: ${result.overallResult}` : '—'}
        </div>
      </div>

      <p className="pb-2 text-center text-xs font-semibold tracking-wider text-muted">*** End of Statement ***</p>

      <p className="border-t border-border/40 px-6 py-3 text-[11px] text-muted">
        This is a provisional result for information only. The official statement of marks issued by the
        College / University is the authoritative record.
      </p>
    </div>
  )
}
