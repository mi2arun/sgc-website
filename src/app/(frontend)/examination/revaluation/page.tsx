export const dynamic = 'force-dynamic'
import type { Metadata } from 'next'
import ResultsPortal from '@/components/results/ResultsPortal'
import { createNonce } from '@/lib/resultsGuard'
import { getResultsFormOptions } from '@/lib/resultsOptions'

export const metadata: Metadata = {
  title: 'Re-totalling / Re-evaluation Results',
  description: 'Check your revised SGC result after re-totalling or re-evaluation.',
}

export default async function RevaluationPage() {
  const { programmes, academicYears } = await getResultsFormOptions()
  return (
    <section className="py-16 bg-gray-50 min-h-[70vh]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <p className="text-xs font-semibold tracking-wider text-accent uppercase">Examination</p>
          <h1 className="text-3xl md:text-4xl font-bold text-primary mt-2">Re-totalling / Re-evaluation Results</h1>
          <p className="text-muted max-w-2xl mx-auto mt-3">
            If you applied for re-totalling or re-evaluation, check your revised result here. Updated
            subjects are highlighted, with the date the revision was published.
          </p>
        </div>
        <ResultsPortal mode="revaluation" siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} initialNonce={createNonce()} programmes={programmes} academicYears={academicYears} />
      </div>
    </section>
  )
}
