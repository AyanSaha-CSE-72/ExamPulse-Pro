/**
 * Collection schemas for ExamPulse Pro.
 * The default store is a JSON file (server/data/db.json); every collection maps 1:1 to a
 * MongoDB / Firestore / Supabase table if you later swap the repository in db.js.
 *
 * Unique indexes (enforced on upsert – last write wins):
 *   exams        (id)
 *   students     (instituteId, roll)
 *   omr_results  (examId, roll)
 *   sms_logs     (id)
 */

export const SCHEMAS = {
  institutes: {
    label: 'Institutes',
    unique: ['id'],
    fields: {
      id: { type: 'string', required: true },
      name: { type: 'string', required: true },
      eiin: { type: 'string' },
      smsBalance: { type: 'number', default: 0 },
      sms: { type: 'object' },
      createdAt: { type: 'string' },
    },
  },
  exams: {
    label: 'Exams',
    unique: ['id'],
    fields: {
      id: { type: 'string', required: true },
      instituteId: { type: 'string', required: true },
      name: { type: 'string', required: true },
      mode: { type: 'string', enum: ['Academic', 'Admission'] },
      className: { type: 'string' },
      subjectName: { type: 'string' },
      examDate: { type: 'string' },
      questionCount: { type: 'number', enum: [10, 20, 30, 40, 50, 100] },
      optionsCount: { type: 'number', enum: [4, 5] },
      marking: { type: 'object' }, // { marksPerCorrect, negativePerWrong }
      setMarking: { type: 'object' }, // optional per-set overrides { A: MarkingRule, B: ..., C: ..., D: ... }
      answerKeys: { type: 'object' }, // { A: {1:'A'}, B:..., C:..., D:... }
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' },
    },
  },
  students: {
    label: 'Students',
    unique: ['id', ['instituteId', 'roll']],
    fields: {
      id: { type: 'string', required: true },
      instituteId: { type: 'string', required: true },
      roll: { type: 'string', required: true },
      name: { type: 'string', required: true },
      className: { type: 'string' },
      guardianPhone: { type: 'string', pattern: '^01[3-9]\\d{8}$' },
      createdAt: { type: 'string' },
    },
  },
  omr_results: {
    label: 'OMR_Results',
    unique: ['id', ['examId', 'roll']],
    fields: {
      id: { type: 'string', required: true },
      examId: { type: 'string' },
      roll: { type: 'string' },
      set: { type: 'string' },
      answers: { type: 'object' },
      bubbleReads: { type: 'array' },
      correct: { type: 'number' },
      wrong: { type: 'number' },
      blank: { type: 'number' },
      double: { type: 'number' },
      score: { type: 'number' },
      maxScore: { type: 'number' },
      percent: { type: 'number' },
      gpa: { type: 'number' },
      meritPosition: { type: ['number', 'null'] },
      cornerMarkersDetected: { type: 'number' },
      skewDeg: { type: 'number' },
      warnings: { type: 'array' },
      scannedAt: { type: 'string' },
    },
  },
  sms_logs: {
    label: 'SMS_Logs',
    unique: ['id'],
    fields: {
      id: { type: 'string', required: true },
      examId: { type: ['string', 'null'] },
      resultId: { type: ['string', 'null'] },
      roll: { type: 'string' },
      recipient: { type: 'string' },
      studentName: { type: 'string' },
      gateway: { type: 'string', enum: ['bulksmsbd', 'sslwireless'] },
      language: { type: 'string', enum: ['bn', 'en'] },
      body: { type: 'string' },
      segments: { type: 'number' },
      status: { type: 'string', enum: ['Queued', 'Sent', 'Delivered', 'Failed'] },
      cost: { type: 'number' },
      providerMessageId: { type: ['string', 'null'] },
      error: { type: ['string', 'null'] },
      simulated: { type: 'boolean' },
      createdAt: { type: 'string' },
      updatedAt: { type: 'string' },
    },
  },
};

export function validateDocument(collection, doc) {
  const schema = SCHEMAS[collection];
  if (!schema) return [`Unknown collection "${collection}"`];
  const errors = [];
  for (const [field, rule] of Object.entries(schema.fields)) {
    const value = doc[field];
    if (rule.required && (value === undefined || value === null || value === '')) {
      errors.push(`${field} is required`);
      continue;
    }
    if (value === undefined || value === null) continue;
    const types = Array.isArray(rule.type) ? rule.type : [rule.type];
    const actual = Array.isArray(value) ? 'array' : typeof value;
    if (value === null && types.includes('null')) continue;
    if (!types.includes(actual)) {
      errors.push(`${field} must be of type ${types.join('|')} (got ${actual})`);
      continue;
    }
    if (rule.pattern && typeof value === 'string' && !new RegExp(rule.pattern).test(value)) errors.push(`${field} does not match ${rule.pattern}`);
    if (rule.enum && !rule.enum.includes(value)) errors.push(`${field} must be one of ${rule.enum.join(', ')}`);
  }
  return errors;
}

export function matchesUnique(doc, other, key) {
  if (Array.isArray(key)) return key.every((k) => doc[k] === other[k]);
  return doc[key] === other[key];
}
