export const dynamic = 'force-dynamic'
import type { Metadata } from 'next'
import ResultsPortal from '@/components/results/ResultsPortal'
import { createNonce } from '@/lib/resultsGuard'
import { getResultsFormOptions } from '@/lib/resultsOptions'

export const metadata: Metadata = {
  title: 'Semester & Arrear Results',
  description: 'Check your SGC semester examination and arrear results online.',
}

export default async function ResultsPage() {
  const { programmes, academicYears } = await getResultsFormOptions()
  return (
    <section className="py-16 bg-gray-50 min-h-[70vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold tracking-wider text-accent uppercase">Examination</p>
          <h1 className="text-3xl md:text-4xl font-bold text-primary mt-2">Semester &amp; Arrear Results</h1>
          <p className="text-muted max-w-2xl mx-auto mt-3">
            Enter your details to view your semester examination result. Arrear (re-appeared) subjects
            appear alongside your regular subjects for that semester.
          </p>
        </div>
        <ResultsPortal mode="semester" siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} initialNonce={createNonce()} programmes={programmes} academicYears={academicYears} />
      </div>
    </section>
  )
}
