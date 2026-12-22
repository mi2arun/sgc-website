import type { CollectionConfig, Access } from 'payload'

// Academic years shown in the public result-page dropdown. `academicYearId` is
// CEMS's own id (3 = 2025-26, 4 = 2026-27) and MUST match CEMS.
const adminOnly: Access = ({ req: { user } }) => Boolean(user)

export const AcademicYears: CollectionConfig = {
  slug: 'academic-years',
  labels: { singular: 'Academic Year', plural: 'Academic Years' },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'academicYearId', 'current', 'sortOrder', 'enabled'],
    group: 'Results',
    description: 'Academic years listed on the public result pages. academicYearId MUST match CEMS.',
  },
  access: { read: adminOnly, create: adminOnly, update: adminOnly, delete: adminOnly },
  fields: [
    { name: 'label', type: 'text', required: true, admin: { description: 'e.g. 2025-26' } },
    {
      name: 'academicYearId',
      type: 'number',
      required: true,
      unique: true,
      index: true,
      admin: { description: 'CEMS academicYearId (3 = 2025-26, 4 = 2026-27).' },
    },
    { name: 'current', type: 'checkbox', defaultValue: false, admin: { description: 'The current academic year.' } },
    { name: 'sortOrder', type: 'number', defaultValue: 0, admin: { description: 'Display order (lower first).' } },
    { name: 'enabled', type: 'checkbox', defaultValue: true, admin: { description: 'Show on the result pages.' } },
  ],
}
