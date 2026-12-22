import type { CollectionConfig, Access } from 'payload'

// Programmes shown in the public result-page dropdowns. The college manages this
// list in admin. IMPORTANT: `programId` is CEMS's own id (CEMS doc §7) and MUST
// match CEMS — adding a programme here only lists it in the dropdown; results
// appear once that programme's class is synced.
const adminOnly: Access = ({ req: { user } }) => Boolean(user)

export const Programmes: CollectionConfig = {
  slug: 'programmes',
  labels: { singular: 'Programme', plural: 'Programmes' },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'programCode', 'programId', 'level', 'semesters', 'enabled'],
    group: 'Results',
    description:
      'Programmes listed on the public result pages. programId MUST match CEMS (CEMS doc §7). Adding one here only lists it in the dropdown — results show once its class is synced.',
  },
  access: { read: adminOnly, create: adminOnly, update: adminOnly, delete: adminOnly },
  fields: [
    { name: 'name', type: 'text', required: true, admin: { description: 'e.g. B.Sc Mathematics' } },
    { name: 'programCode', type: 'text', admin: { description: 'e.g. MA' } },
    {
      name: 'programId',
      type: 'number',
      required: true,
      unique: true,
      index: true,
      admin: { description: 'CEMS programId from CEMS doc §7 — must match CEMS exactly.' },
    },
    {
      name: 'level',
      type: 'select',
      required: true,
      defaultValue: 'UG',
      options: [
        { label: 'UG (Undergraduate)', value: 'UG' },
        { label: 'PG (Postgraduate)', value: 'PG' },
      ],
    },
    {
      name: 'semesters',
      type: 'number',
      required: true,
      defaultValue: 6,
      admin: { description: 'Number of semesters offered (UG usually 6, PG usually 4).' },
    },
    { name: 'sortOrder', type: 'number', defaultValue: 0, admin: { description: 'Display order (lower first).' } },
    { name: 'enabled', type: 'checkbox', defaultValue: true, admin: { description: 'Show on the result pages.' } },
  ],
}
