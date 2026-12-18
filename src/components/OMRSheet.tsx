import React from 'react';
import { OMRConfig } from '../types/omr';

interface OMRSheetProps {
  config: OMRConfig;
  interactive?: boolean;
  filledAnswers?: Record<number, string>;
  onAnswerChange?: (questionNum: number, option: string) => void;
  rollNumberDigits?: string[];
  onRollNumberChange?: (colIdx: number, digit: string) => void;
  selectedSet?: string;
  onSetChange?: (set: string) => void;
  candidateName?: string;
}

export const OMRSheet: React.FC<OMRSheetProps> = ({
  config,
  interactive = false,
  filledAnswers = {},
  onAnswerChange,
  rollNumberDigits = ['', '', '', '', '', ''],
  onRollNumberChange,
  selectedSet = 'A',
  onSetChange,
  candidateName = '',
}) => {
  const {
    instituteName,
    instituteSubtext,
    examTitle,
    examSubtitle,
    examDate,
    examType,
    subjectName,
    subjectCode,
    centerCode,
    durationMinutes,
    maxMarks,
    negativeMarking,
    questionCount,
    optionsCount,
    showRollNumberGrid,
    showSetCodeGrid,
    availableSets,
    showCandidateNameBox,
    showTimingTracks,
    showCornerMarkers,
    showBarcode,
    showInstructions,
    showSignatures,
    theme,
    customSheetId,
  } = config;

  // Determine columns layout
  // 20 Qs: 2 columns of 10
  // 40 Qs: 2 columns of 20
  // 50 Qs: 2 columns of 25
  // 100 Qs: 4 columns of 25
  const columns = questionCount === 100 ? 4 : questionCount === 20 ? 2 : 2;
  const questionsPerCol = Math.ceil(questionCount / columns);

  const optionLetters = optionsCount === 5 ? ['A', 'B', 'C', 'D', 'E'] : ['A', 'B', 'C', 'D'];

  // Theme color styles
  const currentTheme = {
    'classic-black': {
      borderCol: 'border-black',
      fillBg: 'bg-black text-white border-black',
      headerPill: 'bg-black text-white',
      badgeBorder: 'border-black',
    },
    'scan-maroon': {
      borderCol: 'border-rose-950',
      fillBg: 'bg-rose-950 text-white border-rose-950',
      headerPill: 'bg-rose-950 text-white',
      badgeBorder: 'border-rose-950',
    },
    'scan-navy': {
      borderCol: 'border-blue-950',
      fillBg: 'bg-blue-950 text-white border-blue-950',
      headerPill: 'bg-blue-950 text-white',
      badgeBorder: 'border-blue-950',
    },
  }[theme];

  const handleBubbleClick = (qNum: number, opt: string) => {
    if (!interactive || !onAnswerChange) return;
    if (filledAnswers[qNum] === opt) {
      onAnswerChange(qNum, '');
    } else {
      onAnswerChange(qNum, opt);
    }
  };

  const handleRollBubbleClick = (colIdx: number, digit: string) => {
    if (!interactive || !onRollNumberChange) return;
    if (rollNumberDigits[colIdx] === digit) {
      onRollNumberChange(colIdx, '');
    } else {
      onRollNumberChange(colIdx, digit);
    }
  };

  const handleSetBubbleClick = (set: string) => {
    if (!interactive || !onSetChange) return;
    onSetChange(set);
  };

  // Generate question numbers for each column
  const columnData: number[][] = [];
  for (let c = 0; c < columns; c++) {
    const start = c * questionsPerCol + 1;
    const end = Math.min((c + 1) * questionsPerCol, questionCount);
    const colList: number[] = [];
    for (let q = start; q <= end; q++) {
      colList.push(q);
    }
    columnData.push(colList);
  }

  // Row height adjustments to ensure perfect fit inside A4 297mm
  const is100Q = questionCount === 100;
  const is50Q = questionCount === 50;

  return (
    <div
      id="omr-print-area"
      className="relative bg-white text-black font-sans box-border select-none mx-auto shadow-2xl print:shadow-none"
      style={{
        width: '210mm',
        minHeight: '297mm',
        height: '297mm',
        maxHeight: '297mm',
        padding: '7mm 8mm 6mm 8mm',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      {/* ================= CORNER ALIGNMENT MARKERS (OPTICAL SCANNING CALIBRATION) ================= */}
      {showCornerMarkers && (
        <>
          {/* Top-Left Alignment Square */}
          <div
            className="absolute top-[3mm] left-[3mm] flex items-center justify-center bg-white p-[1mm] z-20"
            title="Optical Calibration Marker (TL)"
          >
            <div className="w-[8.5mm] h-[8.5mm] bg-black flex items-center justify-center relative">
              <div className="w-[2.5mm] h-[2.5mm] bg-white rounded-none" />
              {/* Center Crosshair Tick */}
              <div className="absolute w-[1mm] h-[1mm] bg-black" />
            </div>
          </div>

          {/* Top-Right Alignment Square */}
          <div
            className="absolute top-[3mm] right-[3mm] flex items-center justify-center bg-white p-[1mm] z-20"
            title="Optical Calibration Marker (TR)"
          >
            <div className="w-[8.5mm] h-[8.5mm] bg-black flex items-center justify-center relative">
              <div className="w-[2.5mm] h-[2.5mm] bg-white rounded-none" />
              <div className="absolute w-[1mm] h-[1mm] bg-black" />
            </div>
          </div>

          {/* Bottom-Left Alignment Square */}
          <div
            className="absolute bottom-[3mm] left-[3mm] flex items-center justify-center bg-white p-[1mm] z-20"
            title="Optical Calibration Marker (BL)"
          >
            <div className="w-[8.5mm] h-[8.5mm] bg-black flex items-center justify-center relative">
              <div className="w-[2.5mm] h-[2.5mm] bg-white rounded-none" />
              <div className="absolute w-[1mm] h-[1mm] bg-black" />
            </div>
          </div>

          {/* Bottom-Right Alignment Square */}
          <div
            className="absolute bottom-[3mm] right-[3mm] flex items-center justify-center bg-white p-[1mm] z-20"
            title="Optical Calibration Marker (BR)"
          >
            <div className="w-[8.5mm] h-[8.5mm] bg-black flex items-center justify-center relative">
              <div className="w-[2.5mm] h-[2.5mm] bg-white rounded-none" />
              <div className="absolute w-[1mm] h-[1mm] bg-black" />
            </div>
          </div>
        </>
      )}

      {/* ================= OPTICAL SCANNING SIDE TIMING TRACKS ================= */}
      {showTimingTracks && (
        <>
          {/* Left Timing Track (black solid timing bars) */}
          <div className="absolute left-[1.2mm] top-[18mm] bottom-[18mm] flex flex-col justify-between w-[2mm] z-10 pointer-events-none">
            {Array.from({ length: 42 }).map((_, i) => (
              <div key={`track-l-${i}`} className="w-[1.8mm] h-[1.8mm] bg-black" />
            ))}
          </div>

          {/* Right Timing Track (black solid timing bars) */}
          <div className="absolute right-[1.2mm] top-[18mm] bottom-[18mm] flex flex-col justify-between w-[2mm] z-10 pointer-events-none">
            {Array.from({ length: 42 }).map((_, i) => (
              <div key={`track-r-${i}`} className="w-[1.8mm] h-[1.8mm] bg-black" />
            ))}
          </div>
        </>
      )}

      {/* Main Sheet Container with Precision Outer Border */}
      <div className="h-full w-full flex flex-col justify-between border-[1.5px] border-black p-[2.5mm] relative bg-white">
        
        {/* ================= 1. HEADER SECTION ================= */}
        <header className="border-b-[1.5px] border-black pb-[1.8mm] mb-[1.8mm]">
          <div className="flex items-start justify-between gap-2">
            {/* Left Header Tag / Sheet Barcode */}
            <div className="flex flex-col items-start min-w-[32mm]">
              <span className="text-[7.5px] font-mono font-bold tracking-wider uppercase text-neutral-800">
                FORM NO: OMR-{questionCount}Q
              </span>
              {showBarcode && (
                <div className="mt-[1px] flex flex-col items-start">
                  <div className="flex items-end h-[5mm] gap-[0.8px]">
                    {[2, 1, 3, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1, 2, 4, 2, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2].map((w, idx) => (
                      <div
                        key={idx}
                        className="bg-black h-full"
                        style={{ width: `${w * 0.7}px` }}
                      />
                    ))}
                  </div>
                  <span className="text-[6.5px] font-mono tracking-widest text-neutral-700">
                    {customSheetId}
                  </span>
                </div>
              )}
            </div>

            {/* Center: Institute & Exam Title */}
            <div className="flex-1 text-center px-1">
              <h1 className="text-[12.5px] font-extrabold uppercase tracking-tight text-black leading-tight">
                {instituteName}
              </h1>
              {instituteSubtext && (
                <p className="text-[8px] font-semibold tracking-wide text-neutral-800 uppercase mt-[0.5px]">
                  {instituteSubtext}
                </p>
              )}
              <div className="inline-block border-b border-black w-3/4 my-[1px]" />
              <h2 className="text-[10px] font-black uppercase tracking-wide text-black leading-tight">
                {examTitle}
              </h2>
              {examSubtitle && (
                <p className="text-[7.5px] font-medium text-neutral-800 tracking-tight">
                  {examSubtitle}
                </p>
              )}
            </div>

            {/* Right: Exam Type Badge & Meta */}
            <div className="flex flex-col items-end min-w-[32mm] text-right">
              <div
                className={`inline-flex items-center px-1.5 py-0.5 border text-[8px] font-extrabold uppercase tracking-wider ${
                  examType === 'Admission'
                    ? 'border-black bg-black text-white'
                    : 'border-black bg-neutral-100 text-black'
                }`}
              >
                {examType === 'Admission' ? 'ADMISSION / ENTRANCE' : 'ACADEMIC ASSESSMENT'}
              </div>
              <span className="text-[7.5px] font-semibold mt-[1.5px] font-mono">
                DATE: {examDate || 'DD / MM / YYYY'}
              </span>
              <span className="text-[7px] text-neutral-800 font-mono">
                TIME: {durationMinutes} MINS | MARKS: {maxMarks}
              </span>
            </div>
          </div>

          {/* Exam Details Bar */}
          <div className="mt-[1.5mm] grid grid-cols-4 gap-1 text-[7.5px] border border-black bg-neutral-50 px-1.5 py-[1px] font-mono">
            <div>
              <span className="font-bold">SUBJECT:</span> {subjectName.slice(0, 28)}
            </div>
            <div>
              <span className="font-bold">CODE:</span> {subjectCode}
            </div>
            <div>
              <span className="font-bold">CENTER:</span> {centerCode}
            </div>
            <div className="text-right truncate">
              <span className="font-bold">MARKING:</span> {negativeMarking}
            </div>
          </div>
        </header>

        {/* ================= 2. CANDIDATE IDENTIFICATION & BUBBLE GRIDS ================= */}
        <section className={`grid ${currentTheme.borderCol} grid-cols-12 gap-[2.5mm] mb-[1.8mm]`}>
          
          {/* Candidate Name & Center Details (Col 1-5) */}
          {showCandidateNameBox ? (
            <div className="col-span-5 flex flex-col justify-between border border-black p-[2mm] bg-white">
              <div>
                <div className="flex items-center justify-between border-b border-black pb-1 mb-1.5">
                  <span className="text-[8.5px] font-bold uppercase tracking-wider">
                    1. CANDIDATE NAME (IN CAPITAL LETTERS)
                  </span>
                </div>

              {/* Letter Box Grid for Name */}
              <div className="grid grid-cols-16 gap-[1px] mb-2">
                {Array.from({ length: 16 }).map((_, i) => (
                  <div
                    key={`name-box-${i}`}
                    className="h-[5.2mm] border border-neutral-700 flex items-center justify-center font-mono font-bold text-[9px] bg-white"
                  >
                    {candidateName[i] ? candidateName[i].toUpperCase() : ''}
                  </div>
                ))}
              </div>

              {/* Second row of boxes */}
              <div className="grid grid-cols-16 gap-[1px]">
                {Array.from({ length: 16 }).map((_, i) => (
                  <div
                    key={`name-box-2-${i}`}
                    className="h-[5.2mm] border border-neutral-700 flex items-center justify-center font-mono font-bold text-[9px] bg-white"
                  >
                    {candidateName[16 + i] ? candidateName[16 + i].toUpperCase() : ''}
                  </div>
                ))}
              </div>
              <p className="text-[6.5px] text-neutral-600 italic mt-[1mm]">
                Leave one box blank between First, Middle, and Last Name.
              </p>
            </div>

            {/* Quick Test Instructions Illustration */}
            <div className="border-t border-neutral-300 pt-1.5 mt-1">
              <div className="flex items-center justify-between text-[7px]">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-neutral-800">CORRECT:</span>
                  <div className="w-[3.6mm] h-[3.6mm] rounded-full bg-black flex items-center justify-center text-white text-[6px] font-bold">
                    A
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-neutral-500">
                  <span className="font-bold text-neutral-800">WRONG:</span>
                  <div className="w-[3.6mm] h-[3.6mm] rounded-full border border-black flex items-center justify-center text-[7px] text-red-600 font-bold">
                    ✓
                  </div>
                  <div className="w-[3.6mm] h-[3.6mm] rounded-full border border-black flex items-center justify-center text-[7px] text-red-600 font-bold">
                    ✕
                  </div>
                  <div className="w-[3.6mm] h-[3.6mm] rounded-full border border-black relative overflow-hidden">
                    <div className="w-[50%] h-full bg-black" />
                  </div>
                </div>
              </div>
            </div>
          </div>
          ) : null}

          {/* 6-Digit Roll Number Bubble Grid (Col 6-9) */}
          {showRollNumberGrid && (
            <div className="col-span-4 border border-black p-[1.8mm] flex flex-col items-center bg-white">
              <div className="w-full text-center border-b border-black pb-[1px] mb-[1.5mm]">
                <span className="text-[8.5px] font-bold uppercase tracking-wider">
                  2. ROLL NUMBER (6 DIGITS)
                </span>
              </div>

              {/* 6 Write-in Boxes at Top */}
              <div className="grid grid-cols-6 gap-[2.5mm] w-full max-w-[48mm] mb-[2mm]">
                {Array.from({ length: 6 }).map((_, colIdx) => (
                  <div
                    key={`roll-box-${colIdx}`}
                    className="h-[5.8mm] border-[1.2px] border-black flex items-center justify-center text-[10px] font-mono font-bold bg-neutral-50"
                  >
                    {rollNumberDigits[colIdx] || ''}
                  </div>
                ))}
              </div>

              {/* 6 Vertical Columns of 0-9 Bubbles */}
              <div className="grid grid-cols-6 gap-[2.5mm] w-full max-w-[48mm]">
                {Array.from({ length: 6 }).map((_, colIdx) => (
                  <div key={`roll-col-${colIdx}`} className="flex flex-col gap-[1.1mm] items-center">
                    {Array.from({ length: 10 }).map((_, digit) => {
                      const strDigit = String(digit);
                      const isFilled = rollNumberDigits[colIdx] === strDigit;
                      return (
                        <button
                          type="button"
                          key={`roll-${colIdx}-${digit}`}
                          onClick={() => handleRollBubbleClick(colIdx, strDigit)}
                          className={`w-[3.8mm] h-[3.8mm] rounded-full border-[1px] flex items-center justify-center text-[7.5px] font-mono font-semibold transition-none leading-none ${
                            isFilled
                              ? 'bg-black text-white border-black font-bold'
                              : 'bg-white text-black border-neutral-800 hover:border-black'
                          }`}
                        >
                          {digit}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Question Booklet Set Code Bubbles (Col 10-12) */}
          {showSetCodeGrid && (
            <div className="col-span-3 border border-black p-[1.8mm] flex flex-col items-center justify-between bg-white">
              <div className="w-full text-center border-b border-black pb-[1px] mb-[1.5mm]">
                <span className="text-[8.5px] font-bold uppercase tracking-wider">
                  3. SET CODE
                </span>
              </div>

              {/* Set write-in box */}
              <div className="w-[10mm] h-[7mm] border-[1.5px] border-black flex items-center justify-center text-[13px] font-mono font-black bg-neutral-50 mb-[2mm]">
                {selectedSet}
              </div>

              {/* Set A, B, C, D Bubbles */}
              <div className="flex flex-col gap-[1.8mm] items-center w-full px-2">
                {availableSets.map((setCode) => {
                  const isFilled = selectedSet === setCode;
                  return (
                    <button
                      type="button"
                      key={`set-${setCode}`}
                      onClick={() => handleSetBubbleClick(setCode)}
                      className={`w-full py-[1.2mm] px-2 flex items-center justify-between rounded border text-[8px] font-mono font-bold ${
                        isFilled
                          ? 'border-black bg-neutral-100'
                          : 'border-neutral-300 hover:border-black'
                      }`}
                    >
                      <span className="text-[8px] font-bold">SET {setCode}</span>
                      <div
                        className={`w-[4mm] h-[4mm] rounded-full border-[1.2px] flex items-center justify-center text-[7.5px] font-bold ${
                          isFilled
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-black border-black'
                        }`}
                      >
                        {setCode}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="text-[6.5px] text-center text-neutral-600 mt-1 font-mono">
                Darken appropriate set as per Question Booklet
              </div>
            </div>
          )}
        </section>

        {/* ================= 3. IMPORTANT CANDIDATE INSTRUCTIONS ================= */}
        {showInstructions && (
          <div className="border border-black bg-neutral-50 p-[1.5mm] mb-[2mm] text-[7px] leading-tight">
            <div className="flex items-center gap-2">
              <span className="font-extrabold uppercase bg-black text-white px-1.5 py-[0.5px] text-[6.5px] tracking-wide">
                INSTRUCTIONS
              </span>
              <span className="font-semibold text-neutral-900">
                1. Use Blue or Black Ball Point Pen only. Gel pens, ink pens or pencils are strictly prohibited.
              </span>
              <span className="hidden sm:inline text-neutral-700">|</span>
              <span className="font-semibold text-neutral-900">
                2. Darken only ONE bubble per question completely.
              </span>
              <span className="hidden sm:inline text-neutral-700">|</span>
              <span className="font-semibold text-neutral-900">
                3. Do not make stray marks on corner alignment blocks.
              </span>
            </div>
          </div>
        )}

        {/* ================= 4. MCQ RESPONSE BUBBLES GRID (20, 40, 50, OR 100 QUESTIONS) ================= */}
        <section
          className="flex-1 border border-black p-[2mm] bg-white flex flex-col justify-between"
          style={{ minHeight: is100Q ? '142mm' : is50Q ? '135mm' : '125mm' }}
        >
          {/* Header Row for Question Columns */}
          <div
            className={`grid gap-[3mm] pb-[1mm] mb-[1.5mm] border-b-[1.2px] border-black ${
              columns === 4 ? 'grid-cols-4' : 'grid-cols-2'
            }`}
          >
            {columnData.map((_, colIdx) => (
              <div
                key={`col-hdr-${colIdx}`}
                className="flex items-center justify-between px-1 text-[7.5px] font-bold font-mono uppercase bg-neutral-100 py-[0.8px] border border-neutral-300"
              >
                <span className="w-[7mm] text-center">Q.NO</span>
                <div className="flex items-center gap-[2.2mm] flex-1 justify-center pr-1">
                  {optionLetters.map((opt) => (
                    <span key={`hdr-${colIdx}-${opt}`} className="w-[3.6mm] text-center">
                      {opt}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Matrix Columns */}
          <div
            className={`grid gap-[3mm] flex-1 ${
              columns === 4 ? 'grid-cols-4' : 'grid-cols-2'
            }`}
          >
            {columnData.map((colQuestions, colIdx) => (
              <div
                key={`col-body-${colIdx}`}
                className="flex flex-col justify-between h-full border-r last:border-r-0 border-neutral-200 pr-1"
              >
                {colQuestions.map((qNum) => {
                  const isMultipleOf5 = qNum % 5 === 0 && qNum !== colQuestions[colQuestions.length - 1];
                  const currentAnswer = filledAnswers[qNum];

                  return (
                    <div
                      key={`q-row-${qNum}`}
                      className={`flex items-center justify-between py-[0.4mm] px-0.5 rounded ${
                        qNum % 2 === 0 ? 'bg-neutral-50/70' : 'bg-white'
                      } ${isMultipleOf5 ? 'border-b border-neutral-300 mb-[0.6mm]' : ''}`}
                    >
                      {/* Question Number Badge */}
                      <span className="w-[6.5mm] text-[8px] font-mono font-bold text-neutral-900 text-center">
                        {String(qNum).padStart(2, '0')}
                      </span>

                      {/* Bubbles A, B, C, D (and E) */}
                      <div className="flex items-center gap-[2.2mm] flex-1 justify-center">
                        {optionLetters.map((opt) => {
                          const isFilled = currentAnswer === opt;
                          return (
                            <button
                              type="button"
                              key={`q-${qNum}-${opt}`}
                              onClick={() => handleBubbleClick(qNum, opt)}
                              className={`w-[3.8mm] h-[3.8mm] rounded-full border-[1.1px] flex items-center justify-center text-[7px] font-mono font-bold transition-none leading-none ${
                                isFilled
                                  ? 'bg-black text-white border-black ring-0'
                                  : 'bg-white text-neutral-800 border-neutral-800 hover:border-black'
                              }`}
                              title={`Q${qNum} Option ${opt}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>

        {/* ================= 5. SIGNATURE & VERIFICATION FOOTER ================= */}
        {showSignatures && (
          <footer className="border-t-[1.5px] border-black pt-[2mm] mt-[2mm]">
            <div className="grid grid-cols-3 gap-3">
              {/* Candidate Signature Box */}
              <div className="border border-black p-1.5 flex flex-col justify-between h-[17mm] bg-white">
                <span className="text-[7.5px] font-bold uppercase tracking-wider text-neutral-800">
                  CANDIDATE'S SIGNATURE (WITH DATE)
                </span>
                <div className="border-b border-dashed border-neutral-400 pb-1" />
                <span className="text-[6.5px] text-neutral-500 italic">
                  Sign strictly within this frame
                </span>
              </div>

              {/* Invigilator Signature Box */}
              <div className="border border-black p-1.5 flex flex-col justify-between h-[17mm] bg-white">
                <div className="flex items-center justify-between">
                  <span className="text-[7.5px] font-bold uppercase tracking-wider text-neutral-800">
                    INVIGILATOR'S SIGNATURE & STAMP
                  </span>
                  <span className="text-[6px] font-mono font-bold bg-neutral-200 px-1">VERIFIED</span>
                </div>
                <div className="border-b border-dashed border-neutral-400 pb-1" />
                <span className="text-[6.5px] text-neutral-500 italic">
                  Certified identity, roll no. and set match
                </span>
              </div>

              {/* OMR Reader Calibration & Security Check */}
              <div className="border border-black p-1.5 flex flex-col justify-between h-[17mm] bg-neutral-50 text-[6.5px] font-mono">
                <div className="flex items-center justify-between font-bold text-black border-b border-neutral-300 pb-0.5">
                  <span>OMR CALIBRATION CODE</span>
                  <span>ACCURACY 99.9%</span>
                </div>
                <div className="flex items-center justify-between text-neutral-700">
                  <span>SCAN GRID: A4-ISO-210</span>
                  <span>SKEW TOLERANCE: &lt; 0.5°</span>
                </div>
                <div className="flex items-center justify-between text-neutral-600 text-[6px]">
                  <span>REF: {customSheetId}</span>
                  <span className="font-bold text-black">DO NOT FOLD SHEET</span>
                </div>
              </div>
            </div>
          </footer>
        )}

      </div>
    </div>
  );
};
