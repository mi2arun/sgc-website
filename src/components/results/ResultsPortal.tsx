'use client'

import { useActionState, useEffect, useMemo, useRef, useState } from 'react'
import Script from 'next/script'
import { lookupResult } from '@/app/(frontend)/examination/actions'
import { INITIAL_LOOKUP_STATE, type ResultMode } from '@/lib/resultsTypes'
import type { ProgrammeOption, YearOption } from '@/lib/resultsOptions'
import Marksheet from './Marksheet'

type Props = {
  mode: ResultMode
  siteKey?: string
  initialNonce: string
  programmes: ProgrammeOption[]
  academicYears: YearOption[]
}

export default function ResultsPortal({ mode, siteKey, initialNonce, programmes, academicYears }: Props) {
  const [state, formAction, pending] = useActionState(lookupResult, INITIAL_LOOKUP_STATE)
  const [nonce, setNonce] = useState(initialNonce)
  const [captchaDone, setCaptchaDone] = useState(false)
  const [programId, setProgramId] = useState('')
  const [semester, setSemester] = useState('')
  const wasPending = useRef(false)
  const needCaptcha = Boolean(siteKey)

  const ug = useMemo(() => programmes.filter((p) => p.level === 'UG'), [programmes])
  const pg = useMemo(() => programmes.filter((p) => p.level === 'PG'), [programmes])
  const selected = programmes.find((p) => String(p.programId) === programId)
  const semCount = selected ? selected.semesters : 0

  function onProgrammeChange(value: string) {
    setProgramId(value)
    const p = programmes.find((pp) => String(pp.programId) === value)
    const max = p ? p.semesters : 0
    if (semester && Number(semester) > max) setSemester('')
  }

  // Turnstile callbacks: "View Result" only enables once the user has verified.
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>
    w.__sgcCaptchaOk = () => setCaptchaDone(true)
    w.__sgcCaptchaReset = () => setCaptchaDone(false)
    return () => {
      delete w.__sgcCaptchaOk
      delete w.__sgcCaptchaReset
    }
  }, [])

  // Each submit consumes its nonce; the action returns a fresh one for the next try.
  useEffect(() => {
    if (state.nonce) setNonce(state.nonce)
  }, [state])

  // After a submit finishes, refresh the CAPTCHA so the student must verify again.
  useEffect(() => {
    if (wasPending.current && !pending) {
      try {
        ;(window as unknown as { turnstile?: { reset: () => void } }).turnstile?.reset()
      } catch {
        /* widget not ready; harmless */
      }
      setCaptchaDone(false)
    }
    wasPending.current = pending
  }, [pending])

  return (
    <div className="max-w-3xl mx-auto">
      {siteKey && (
        <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js" strategy="afterInteractive" />
      )}

      <form
        action={formAction}
        className="rounded-2xl border border-border/60 bg-white shadow-sm p-6 sm:p-8"
      >
        <input type="hidden" name="mode" value={mode} />
        <input type="hidden" name="nonce" value={nonce} />

        <div className="grid sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-sm font-medium text-foreground">Programme</span>
            <select
              name="programId"
              required
              value={programId}
              onChange={(e) => onProgrammeChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              <option value="" disabled>Select programme</option>
              {ug.length > 0 && (
                <optgroup label="Undergraduate (UG)">
                  {ug.map((p) => (
                    <option key={p.programId} value={p.programId}>
                      {p.name}{p.code ? ` (${p.code})` : ''}
                    </option>
                  ))}
                </optgroup>
              )}
              {pg.length > 0 && (
                <optgroup label="Postgraduate (PG)">
                  {pg.map((p) => (
                    <option key={p.programId} value={p.programId}>
                      {p.name}{p.code ? ` (${p.code})` : ''}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm font-medium text-foreground">Semester</span>
              <select
                name="semesterNumber"
                required
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                disabled={!selected}
                className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none disabled:bg-gray-50 disabled:text-muted"
              >
                <option value="" disabled>{selected ? '—' : 'Select programme first'}</option>
                {Array.from({ length: semCount }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-sm font-medium text-foreground">Academic Year</span>
              <select name="academicYearId" required defaultValue="" className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none">
                <option value="" disabled>—</option>
                {academicYears.map((y) => (
                  <option key={y.academicYearId} value={y.academicYearId}>{y.label}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-foreground">Registration Number</span>
            <input name="registrationNumber" required placeholder="e.g. 26BA1999" autoComplete="off"
              className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm uppercase placeholder:normal-case focus:border-primary focus:outline-none" />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-foreground">Date of Birth</span>
            <input name="dateOfBirth" type="date" required
              className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:border-primary focus:outline-none" />
          </label>
        </div>

        {siteKey && (
          <div className="mt-5">
            <span className="text-sm font-medium text-foreground">Verification</span>
            <div
              className="cf-turnstile mt-1"
              data-sitekey={siteKey}
              data-theme="light"
              data-size="flexible"
              data-callback="__sgcCaptchaOk"
              data-expired-callback="__sgcCaptchaReset"
              data-error-callback="__sgcCaptchaReset"
            />
          </div>
        )}

        <button type="submit" disabled={pending || (needCaptcha && !captchaDone)}
          className="mt-6 inline-flex items-center justify-center rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-60 disabled:cursor-not-allowed transition-colors">
          {pending ? 'Checking…' : 'View Result'}
        </button>
        {needCaptcha && !captchaDone && (
          <p className="mt-2 text-xs text-muted">Please complete the verification above to view your result.</p>
        )}

        <p className="mt-3 text-xs text-muted">
          Your result is shown only to you. We verify your registration number and date of birth before displaying it.
        </p>
      </form>

      {state.status === 'error' && (
        <p className="mt-4 rounded-lg bg-danger/10 border border-danger/30 px-4 py-3 text-sm text-danger">{state.message}</p>
      )}
      {state.status === 'notfound' && (
        <p className="mt-4 rounded-lg bg-accent/10 border border-accent/30 px-4 py-3 text-sm text-primary-dark">{state.message}</p>
      )}
      {state.status === 'ok' && state.result && (
        <>
          {mode === 'revaluation' && !state.result.revised && (
            <p className="mt-4 rounded-lg bg-primary/5 border border-primary/20 px-4 py-3 text-sm text-primary-dark">
              No re-evaluation change has been recorded for this result yet. Shown below is your latest result.
            </p>
          )}
          <Marksheet result={state.result} mode={mode} />
        </>
      )}
    </div>
  )
}
