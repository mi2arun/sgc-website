import type { CollectionConfig, Access } from 'payload'
import { PROGRAMS, ACADEMIC_YEARS, PROGRAM_OPTIONS, SEMESTER_OPTIONS, ACADEMIC_YEAR_OPTIONS } from '../lib/cems'

// Registry of the classes (program + semester + academic year) we sync from CEMS.
// Admin adds a row and enables it; the sync engine takes the first Snapshot, then
// polls Delta using the stored `cursor`. Admin-only, like the results themselves.
const adminOnly: Access = ({ req: { user } }) => Boolean(user)

export const ResultClasses: CollectionConfig = {
  slug: 'result-classes',
  labels: { singular: 'Result Class', plural: 'Result Classes' },
  access: {
    read: adminOnly,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'published', 'enabled', 'studentCount', 'lastStatus', 'lastSyncedAt'],
    group: 'Results',
    description:
      'Each row is one class to pull results for. Enable it, then use “Sync results now” — it creates missing students and updates existing ones (safe to repeat). The status shows ✓ when CEMS’s count matches ours. Publish to reveal results on the website. ⚠ Deleting a class also permanently deletes all its student results (recover only by re-syncing).',
  },
  hooks: {
    beforeChange: [
      ({ data }) => {
        // Build a readable title from the chosen program/semester/year.
        const pid = Number(data?.program)
        const ayid = Number(data?.academicYearId)
        const prog = PROGRAMS[pid]
        const ay = ACADEMIC_YEARS[ayid]
        if (prog && data?.semesterNumber) {
          data.label = `${prog.name} · Sem ${data.semesterNumber}${ay ? ` · ${ay}` : ''}`
        }
        return data
      },
    ],
    // Cascade delete: removing a Result Class also removes ALL its student results
    // (same program + semester + academic year). Permanent — recover only by re-sync.
    afterDelete: [
      async ({ req, doc }) => {
        const programId = Number((doc as any)?.program)
        const semesterNumber = Number((doc as any)?.semesterNumber)
        const academicYearId = Number((doc as any)?.academicYearId)
        if (!programId || !semesterNumber || !academicYearId) return
        try {
          await req.payload.delete({
            collection: 'exam-results',
            where: {
              and: [
                { programId: { equals: programId } },
                { semesterNumber: { equals: semesterNumber } },
                { academicYearId: { equals: academicYearId } },
              ],
            },
            overrideAccess: true,
          })
        } catch (err) {
          req.payload.logger.error(`Cascade delete of exam-results failed for class ${String((doc as any)?.id)}: ${(err as any)?.message}`)
        }
      },
    ],
  },
  fields: [
    {
      name: 'label',
      type: 'text',
      admin: { readOnly: true, description: 'Auto-generated from the fields below.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'program', type: 'select', required: true, options: PROGRAM_OPTIONS, admin: { width: '50%' } },
        { name: 'semesterNumber', type: 'select', required: true, options: SEMESTER_OPTIONS, admin: { width: '25%' } },
        { name: 'academicYearId', type: 'select', required: true, options: ACADEMIC_YEAR_OPTIONS, admin: { width: '25%' } },
      ],
    },
    {
      name: 'enabled',
      type: 'checkbox',
      defaultValue: true,
      admin: { description: 'Only enabled classes are synced.' },
    },

    // The admin "Sync results now" button (renders via the importMap-registered component).
    {
      name: 'syncNow',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/ResultsSync#default' } },
    },

    // ── Publish gate ──────────────────────────────────────────────────────────
    // Synced results stay HIDDEN on the public site until this class is published.
    // The button below flips `published`; the optional window auto-hides later.
    {
      name: 'publishControl',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/ResultsPublish#default' } },
    },
    {
      name: 'published',
      type: 'checkbox',
      defaultValue: false,
      admin: {
        readOnly: true,
        description: 'Driven by the Publish / Unpublish button above. On = results are live.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'publishFrom',
          type: 'date',
          admin: {
            width: '50%',
            description: 'Optional: hide results until this date/time.',
            date: { pickerAppearance: 'dayAndTime' },
          },
        },
        {
          name: 'publishUntil',
          type: 'date',
          admin: {
            width: '50%',
            description: 'Optional: auto-hide results after this date/time (e.g. 1 week).',
            date: { pickerAppearance: 'dayAndTime' },
          },
        },
      ],
    },

    // Sync state (written by the engine; read-only in the UI).
    {
      name: 'cursor',
      type: 'text',
      admin: {
        readOnly: true,
        description: 'Delta watermark. Empty = Snapshot not taken yet.',
      },
    },
    { name: 'studentCount', type: 'number', admin: { readOnly: true } },
    { name: 'lastStatus', type: 'text', admin: { readOnly: true } },
    { name: 'lastSyncedAt', type: 'date', admin: { readOnly: true } },

    // Danger zone: delete this class + all its student results (with a strong confirm).
    {
      name: 'deleteControl',
      type: 'ui',
      admin: { components: { Field: '@/components/admin/DeleteResultClass#default' } },
    },
  ],
}
