import type { CollectionConfig, Access } from 'payload'

// Results pulled from CEMS and stored locally (the CEMS doc says to keep our own
// copy and serve students from it). This holds student personal data and marks,
// so it is ADMIN-READ-ONLY — never exposed through the public API. Students see
// their own result only through the server-side lookup action (regNo + DOB).
const adminOnly: Access = ({ req: { user } }) => Boolean(user)

export const ExamResults: CollectionConfig = {
  slug: 'exam-results',
  labels: { singular: 'Exam Result', plural: 'Exam Results' },
  access: {
    read: adminOnly,
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  admin: {
    useAsTitle: 'registrationNumber',
    defaultColumns: [
      'registrationNumber',
      'fullName',
      'programCode',
      'semesterNumber',
      'overallResult',
      'revised',
      'lastSyncedAt',
    ],
    group: 'Results',
    description:
      'Synced automatically from CEMS. Do not edit by hand — changes are overwritten on the next sync.',
  },
  fields: [
    // Identity
    { name: 'registrationNumber', type: 'text', required: true, index: true },
    { name: 'fullName', type: 'text' },
    { name: 'fatherName', type: 'text' },
    // Stored as the raw yyyy-MM-dd string from CEMS, so the student lookup can do
    // an exact string match without any timezone drift.
    { name: 'dateOfBirth', type: 'text', index: true },
    { name: 'yearOfAdmission', type: 'text' },

    // Class
    { name: 'programId', type: 'number', required: true, index: true },
    { name: 'programCode', type: 'text' },
    { name: 'programName', type: 'text' },
    { name: 'semesterNumber', type: 'number', required: true, index: true },
    { name: 'semesterRoman', type: 'text' },
    { name: 'academicYear', type: 'text' },
    { name: 'academicYearId', type: 'number', required: true, index: true },

    // Which kind of result this record is. v1 CEMS only produces 'semester'
    // (re-evaluation is a revision of a semester result, flagged below).
    // 'supplementary' is reserved for CEMS v2.
    {
      name: 'resultType',
      type: 'select',
      required: true,
      defaultValue: 'semester',
      index: true,
      options: [
        { label: 'Semester / Arrear', value: 'semester' },
        { label: 'Supplementary', value: 'supplementary' },
      ],
    },

    // Marks
    {
      name: 'subjects',
      type: 'array',
      fields: [
        { name: 'courseCode', type: 'text' },
        { name: 'subjectName', type: 'text' },
        { name: 'credits', type: 'number' },
        { name: 'maxMarks', type: 'number' },
        { name: 'marksSecured', type: 'number' },
        {
          name: 'result',
          type: 'select',
          options: [
            { label: 'Pass', value: 'Pass' },
            { label: 'Fail', value: 'Fail' },
          ],
        },
      ],
    },
    { name: 'totalMarks', type: 'number' },
    { name: 'totalMax', type: 'number' },
    {
      name: 'overallResult',
      type: 'select',
      options: [
        { label: 'Pass', value: 'Pass' },
        { label: 'Fail', value: 'Fail' },
      ],
    },

    // Re-evaluation tracking (Delta API)
    { name: 'revised', type: 'checkbox', defaultValue: false, index: true },
    { name: 'revisedAt', type: 'date' },
    {
      name: 'changedCourses',
      type: 'array',
      labels: { singular: 'Changed Course', plural: 'Changed Courses' },
      fields: [{ name: 'courseCode', type: 'text' }],
    },

    // Sync bookkeeping
    { name: 'snapshotTakenAt', type: 'text' },
    { name: 'lastSyncedAt', type: 'date' },
    {
      name: 'source',
      type: 'select',
      options: [
        { label: 'Snapshot', value: 'snapshot' },
        { label: 'Delta', value: 'delta' },
      ],
    },
  ],
}
