import type { Exam, Institute, Student, AnswerKeyMap } from '../types/exam';
import type { QuestionCount, OptionsCount, SetCode } from '../types/omr';
import { DEFAULT_OMR_CONFIG } from '../utils/presets';
import { LETTERS, generateSampleMarks, mulberry32, nowIso, uid } from '../utils/helpers';

export const DEFAULT_TEMPLATE_EN =
  'Dear Guardian, {name} (Roll {roll}) obtained {score}/{max} in {exam}. GPA: {gpa}, Merit Position: {position}. Regards, {institute}';
export const DEFAULT_TEMPLATE_BN =
  'প্রিয় অভিভাবক, {name} (রোল {roll}) {exam} পরীক্ষায় {score}/{max} নম্বর পেয়েছেন। জিপিএ: {gpa}, মেধা ক্রম: {position}। ধন্যবাদ, {institute}';

export const SAMPLE_ROSTER: Array<[string, string, string, string]> = [
  ['100901', 'Tanvir Ahmed', 'HSC 2026 - Science (Batch A)', '01712345678'],
  ['100902', 'Nusrat Jahan', 'HSC 2026 - Science (Batch A)', '01812345679'],
  ['100903', 'Rafiqul Islam', 'HSC 2026 - Science (Batch B)', '01912345680'],
  ['100904', 'Sumaiya Akter', 'HSC 2026 - Science (Batch B)', '01612345681'],
  ['100905', 'Mehedi Hasan', 'HSC 2026 - Commerce (Batch A)', '01512345682'],
  ['100906', 'Farhana Rahman', 'HSC 2026 - Commerce (Batch A)', '01712345683'],
  ['100907', 'Sadia Islam', 'HSC 2026 - Science (Batch A)', '01812345684'],
  ['100908', 'Abdullah Al Mamun', 'HSC 2026 - Humanities (Batch C)', '01912345685'],
  ['100909', 'Jannatul Ferdous', 'HSC 2026 - Humanities (Batch C)', '01612345686'],
  ['100910', 'Shakib Hasan', 'HSC 2026 - Science (Batch B)', '01712345687'],
  ['100911', 'Mim Akter', 'HSC 2026 - Commerce (Batch A)', '01812345688'],
  ['100912', 'Rakib Hossain', 'HSC 2026 - Science (Batch A)', '01912345689'],
];

/** Deterministic master key so the seeded exams are reproducible. */
export function generateKey(questionCount: number, optionsCount: number, seed: number): AnswerKeyMap {
  const rnd = mulberry32(seed);
  const key: AnswerKeyMap = {};
  const letters = LETTERS.slice(0, optionsCount);
  for (let q = 1; q <= questionCount; q++) key[q] = letters[Math.floor(rnd() * optionsCount)];
  return key;
}

export function defaultInstitute(): Institute {
  return {
    id: 'inst_default',
    name: DEFAULT_OMR_CONFIG.instituteName,
    eiin: '130874',
    smsBalance: 250,
    createdAt: nowIso(),
    sms: {
      gateway: 'bulksmsbd',
      apiKey: '',
      senderId: '',
      sslSid: '',
      language: 'en',
      templateBn: DEFAULT_TEMPLATE_BN,
      templateEn: DEFAULT_TEMPLATE_EN,
    },
  };
}

export function sampleExam(
  instituteId: string,
  partial: Partial<Exam> & Pick<Exam, 'name' | 'mode' | 'questionCount' | 'marking'>,
): Exam {
  const optionsCount: OptionsCount = 4;
  const keyA = generateKey(partial.questionCount, optionsCount, partial.questionCount * 13 + 5);
  const now = nowIso();
  const sets: SetCode[] = ['A', 'B', 'C', 'D'];
  const answerKeys = {} as Record<SetCode, AnswerKeyMap>;
  sets.forEach((s, i) => {
    answerKeys[s] = i === 0 ? keyA : shuffleKeyForSet(keyA, partial.questionCount, optionsCount, 100 + i);
  });
  return {
    id: uid('exam'),
    instituteId,
    className: 'HSC 2026',
    subjectName: 'Physics 1st Paper',
    examDate: '2026-04-15',
    optionsCount,
    createdAt: now,
    updatedAt: now,
    isSample: true,
    ...partial,
    answerKeys: (partial.answerKeys as Record<SetCode, AnswerKeyMap>) || answerKeys,
  };
}

function shuffleKeyForSet(source: AnswerKeyMap, questionCount: number, optionsCount: number, seed: number): AnswerKeyMap {
  const rnd = mulberry32(seed);
  const letters = LETTERS.slice(0, optionsCount);
  const out: AnswerKeyMap = {};
  for (let q = 1; q <= questionCount; q++) {
    const src = source[q];
    if (!src) continue;
    const perm = [...letters];
    for (let i = perm.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    out[q] = perm[letters.indexOf(src)];
  }
  return out;
}

export function seedExams(instituteId: string): Exam[] {
  return [
    sampleExam(instituteId, {
      name: "DU 'Ka' Unit – Model Admission Test 2026",
      mode: 'Admission',
      questionCount: 50 as QuestionCount,
      marking: { marksPerCorrect: 1, negativePerWrong: 0.25 },
      className: 'HSC 2026 (Admission Candidates)',
      subjectName: 'Physics, Chemistry, Higher Mathematics',
      examDate: '2026-05-10',
    }),
    sampleExam(instituteId, {
      name: 'SSC 2026 – Higher Mathematics MCQ (Model Test)',
      mode: 'Academic',
      questionCount: 30 as QuestionCount,
      marking: { marksPerCorrect: 2, negativePerWrong: 0 },
      className: 'Class 10 - Science',
      subjectName: 'Higher Mathematics',
      examDate: '2026-04-02',
    }),
  ];
}

export function sampleStudents(instituteId: string): Student[] {
  const now = nowIso();
  return SAMPLE_ROSTER.map(([roll, name, className, guardianPhone]) => ({
    id: uid('stu'),
    instituteId,
    roll,
    name,
    className,
    guardianPhone,
    createdAt: now,
    isSample: true,
  }));
}

export const SAMPLE_CSV = [
  ['Roll', 'Student Name', 'Class/Batch', 'Guardian Phone'],
  ...SAMPLE_ROSTER.map((r) => [...r]),
];

/** Sample OMR marks for a given student index (used by the scanner's synthetic sheets). */
export function sampleMarksFor(exam: Exam, set: SetCode, studentIndex: number): Record<number, string[]> {
  return generateSampleMarks(exam.answerKeys[set], exam.questionCount, exam.optionsCount, 1000 + studentIndex * 17);
}
