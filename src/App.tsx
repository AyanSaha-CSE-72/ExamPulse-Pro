import { useState } from 'react';
import { Navbar } from './components/Navbar';
import { DashboardOverview } from './components/DashboardOverview';
import { OMRGeneratorTab } from './components/OMRGeneratorTab';
import { OMRScannerTab } from './components/OMRScannerTab';
import { PrintGuideTab } from './components/PrintGuideTab';
import { AnswerKeySetupTab } from './components/AnswerKeySetupTab';
import { StudentsTab } from './components/StudentsTab';
import { MeritListTab } from './components/MeritListTab';
import { ResultCardsTab } from './components/ResultCardsTab';
import { AboutTab } from './components/AboutTab';
import { SettingsModal } from './components/SettingsModal';
import { AppDataProvider, useAppData } from './services/AppDataProvider';
import { DEFAULT_OMR_CONFIG, EXAM_PRESETS } from './utils/presets';
import type { TabId } from './types/exam';
import type { OMRConfig } from './types/omr';

function Shell() {
  const data = useAppData();
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [config, setConfig] = useState<OMRConfig>(DEFAULT_OMR_CONFIG);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const handleNavigateToGenerator = (presetId?: string): void => {
    if (presetId) {
      const found = EXAM_PRESETS.find((p) => p.id === presetId);
      if (found) setConfig((prev) => ({ ...prev, ...found.config }));
    }
    setActiveTab('omr-generator');
  };

  const handleGenerateForExam = (examId: string): void => {
    const exam = data.db.exams.find((e) => e.id === examId);
    if (exam) {
      setConfig((prev) => ({
        ...prev,
        instituteName: data.institute.name,
        examTitle: exam.name,
        examSubtitle: exam.subjectName,
        examDate: exam.examDate,
        examType: exam.mode,
        questionCount: exam.questionCount,
        optionsCount: exam.optionsCount,
        maxMarks: exam.questionCount * exam.marking.marksPerCorrect,
        negativeMarking: exam.setMarking ? 'Marking configured per set' : `+${exam.marking.marksPerCorrect} correct, -${exam.marking.negativePerWrong} wrong`,
        academicSession: exam.className,
      }));
    }
    setActiveTab('omr-generator');
  };

  const handleQuickPrint = (): void => {
    setActiveTab('omr-generator');
    setTimeout(() => window.print(), 150);
  };

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans">
      <div className="app-shell flex flex-col min-h-screen">
        <Navbar activeTab={activeTab} onTabChange={setActiveTab} instituteName={data.institute.name} onQuickPrint={handleQuickPrint} backend={data.backend} onOpenSettings={() => setSettingsOpen(true)} />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {!data.ready && (
            <div className="flex items-center justify-center py-24 text-sm text-slate-500">
              <span className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mr-3" />
              Loading exam workspace…
            </div>
          )}
          {data.ready && activeTab === 'dashboard' && (
            <DashboardOverview
              exams={data.db.exams}
              students={data.db.students}
              results={data.db.omr_results}
              smsLogs={data.db.sms_logs}
              activeExam={data.activeExam}
              backend={data.backend}
              smsBalance={data.institute.smsBalance}
              onNavigate={setActiveTab}
              onGenerateForExam={handleGenerateForExam}
              onGeneratePreset={handleNavigateToGenerator}
            />
          )}
          {data.ready && activeTab === 'answer-key' && <AnswerKeySetupTab />}
          {activeTab === 'omr-generator' && <OMRGeneratorTab config={config} onChangeConfig={setConfig} />}
          {data.ready && activeTab === 'scanner' && <OMRScannerTab />}
          {data.ready && activeTab === 'students' && <StudentsTab />}
          {data.ready && activeTab === 'merit-list' && <MeritListTab onNavigate={setActiveTab} />}
          {data.ready && activeTab === 'result-cards' && <ResultCardsTab onNavigate={setActiveTab} />}
          {activeTab === 'about' && <AboutTab onNavigate={setActiveTab} />}
          {activeTab === 'print-guide' && <PrintGuideTab onNavigateToGenerator={() => setActiveTab('omr-generator')} />}
        </main>

        <footer className="no-print border-t border-slate-200 bg-white py-4 mt-8 text-center text-xs text-slate-500">
          <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>© 2026 ExamPulse Pro · Answer keys, phone-camera OMR scanning, merit list, result cards & guardian SMS</span>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setActiveTab('answer-key')} className="hover:text-indigo-600 font-medium cursor-pointer">Answer Key Setup</button>
              <span>•</span>
              <button type="button" onClick={() => setActiveTab('result-cards')} className="hover:text-indigo-600 font-medium cursor-pointer">Result Cards</button>
              <span>•</span>
              <button type="button" onClick={() => setActiveTab('about')} className="hover:text-indigo-600 font-medium cursor-pointer">About & Workflow</button>
            </div>
          </div>
        </footer>
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AppDataProvider>
      <Shell />
    </AppDataProvider>
  );
}
