import type { ExamType, QuestionCount, OptionsCount, SetCode } from './omr';

export type { ExamType, QuestionCount, OptionsCount, SetCode };

export interface MarkingRule {
  marksPerCorrect: number;
  negativePerWrong: number;
}

export type AnswerKeyMap = Record<number, string>;

export interface Exam {
  id: string;
  instituteId: string;
  name: string;
  mode: ExamType;
  className: string;
  subjectName: string;
  examDate: string;
  questionCount: QuestionCount;
  optionsCount: OptionsCount;
  marking: MarkingRule;
  answerKeys: Record<SetCode, AnswerKeyMap>;
  /** Optional per-set marking overrides (Set 1 = A … Set 4 = D). Falls back to `marking`. */
  setMarking?: Record<SetCode, MarkingRule>;
  createdAt: string;
  updatedAt: string;
  isSample?: boolean;
}

export interface Student {
  id: string;
  instituteId: string;
  roll: string;
  name: string;
  className: string;
  guardianPhone: string;
  createdAt: string;
  isSample?: boolean;
}

export type BubbleStatus = 'ok' | 'blank' | 'double' | 'invalid';

export interface BubbleRead {
  question: number;
  status: BubbleStatus;
  answer: string | null;
  marked: string[];
  fill: Record<string, number>;
}

export type RollDigitStatus = 'ok' | 'blank' | 'double' | 'missing';

export interface RollRead {
  digits: (number | null)[];
  status: RollDigitStatus[];
  value: string | null;
}

export type SetStatus = 'ok' | 'blank' | 'double' | 'not-detected';

export interface SetRead {
  value: SetCode | null;
  status: SetStatus;
}

export interface OMRScanResult {
  id: string;
  examId: string | null;
  roll: string | null;
  set: SetCode | null;
  answers: Record<number, string>;
  bubbleReads: BubbleRead[];
  correct: number;
  wrong: number;
  blank: number;
  double: number;
  score: number;
  maxScore: number;
  percent: number;
  gpa: number;
  meritPosition: number | null;
  cornerMarkersDetected: number;
  skewDeg: number;
  otsuThreshold: number;
  fillThreshold: number;
  bubblesDetected: number;
  gridBlocks: number;
  gridRows: number;
  warnings: string[];
  scannedAt: string;
}

export type SmsStatus = 'Queued' | 'Sent' | 'Delivered' | 'Failed';
export type SmsGatewayId = 'bulksmsbd' | 'sslwireless';
export type SmsLanguage = 'bn' | 'en';

export interface SmsSettings {
  gateway: SmsGatewayId;
  apiKey: string;
  senderId: string;
  sslSid: string;
  language: SmsLanguage;
  templateBn: string;
  templateEn: string;
}

export interface Institute {
  id: string;
  name: string;
  eiin: string;
  sms: SmsSettings;
  smsBalance: number;
  createdAt: string;
}

export interface SmsLog {
  id: string;
  examId: string | null;
  resultId: string | null;
  roll: string;
  recipient: string;
  studentName: string;
  gateway: SmsGatewayId;
  language: SmsLanguage;
  body: string;
  segments: number;
  status: SmsStatus;
  cost: number;
  providerMessageId: string | null;
  error: string | null;
  simulated: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TabId =
  | 'dashboard'
  | 'answer-key'
  | 'omr-generator'
  | 'scanner'
  | 'students'
  | 'merit-list'
  | 'result-cards'
  | 'about'
  | 'print-guide';
