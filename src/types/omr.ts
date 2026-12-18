export type ExamType = 'Academic' | 'Admission';

export type QuestionCount = 10 | 20 | 30 | 40 | 50 | 100;

export type OptionsCount = 4 | 5; // A-D or A-E

export type SetCode = 'A' | 'B' | 'C' | 'D';

export type PrintTheme = 'classic-black' | 'scan-maroon' | 'scan-navy';

export interface OMRConfig {
  // 1. Institute & Exam Info
  instituteName: string;
  instituteSubtext: string;
  examTitle: string;
  examSubtitle: string;
  examDate: string;
  examType: ExamType;
  academicSession: string;
  subjectName: string;
  subjectCode: string;
  centerCode: string;
  durationMinutes: number;
  maxMarks: number;
  negativeMarking: string;

  // 2. Question Configuration
  questionCount: QuestionCount;
  optionsCount: OptionsCount;
  columnsLayout?: number;

  // 3. Identification & Features
  showRollNumberGrid: boolean;
  rollNumberLength: number; // 6 digits as specified
  showSetCodeGrid: boolean;
  availableSets: SetCode[];
  showCandidateNameBox: boolean;
  showTimingTracks: boolean;
  showCornerMarkers: boolean;
  showBarcode: boolean;
  showInstructions: boolean;
  showSignatures: boolean;

  // 4. Styling & Calibration
  theme: PrintTheme;
  bubbleStyle: 'circle' | 'rounded-box';
  customSheetId: string;
}

export interface PresetExam {
  id: string;
  title: string;
  category: ExamType;
  questionCount: QuestionCount;
  config: Partial<OMRConfig>;
  description: string;
}
