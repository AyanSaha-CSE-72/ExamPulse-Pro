import React, { type ReactNode } from 'react';
import {
  FileSpreadsheet,
  LayoutDashboard,
  ScanLine,
  Printer,
  HelpCircle,
  Users,
  GraduationCap,
  ListOrdered,
  Settings,
  Server,
  HardDrive,
  IdCard,
  Info,
} from 'lucide-react';
import type { TabId } from '../types/exam';
import type { BackendMode } from '../services/gateway';
import { cn } from '../utils/cn';

const TABS: Array<{ id: TabId; label: string; icon: ReactNode }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'answer-key', label: 'Answer Key Setup', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'omr-generator', label: 'Sheet Generator', icon: <FileSpreadsheet className="w-4 h-4" /> },
  { id: 'scanner', label: 'OMR Scanner', icon: <ScanLine className="w-4 h-4" /> },
  { id: 'students', label: 'Students', icon: <Users className="w-4 h-4" /> },
  { id: 'merit-list', label: 'Merit List', icon: <ListOrdered className="w-4 h-4" /> },
  { id: 'result-cards', label: 'Result Cards', icon: <IdCard className="w-4 h-4" /> },
  { id: 'about', label: 'About & Workflow', icon: <Info className="w-4 h-4" /> },
  { id: 'print-guide', label: 'Print Guide', icon: <HelpCircle className="w-4 h-4" /> },
];

interface NavbarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  instituteName: string;
  onQuickPrint: () => void;
  backend: BackendMode | 'checking';
  onOpenSettings: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ activeTab, onTabChange, instituteName, onQuickPrint, backend, onOpenSettings }) => {
  return (
    <header className="app-header no-print sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <button type="button" onClick={() => onTabChange('dashboard')} className="flex items-center gap-3 text-left cursor-pointer">
            <div className="w-12 h-12 shrink-0 rounded-[18px] bg-[#4934ee] flex items-center justify-center text-white shadow-[0_4px_10px_rgba(73,52,238,0.28)]" aria-hidden="true">
              <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 2.75h7.2L18.5 8v12.25c0 .55-.45 1-1 1h-11c-.55 0-1-.45-1-1V3.75c0-.55.45-1 1-1Z" />
                <path d="M13 3v5h5" />
                <path d="M9 11.5h1m3 0h1m-5 3h1m3 0h1m-5 3h1m3 0h1" strokeWidth="2.2" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-slate-900 text-base tracking-tight">ExamPulse Pro</span>
                <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 rounded-md border border-indigo-200">OMR A4 Engine</span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium truncate max-w-[220px] md:max-w-xs">{instituteName}</p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition cursor-pointer',
                backend === 'server' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : backend === 'local' ? 'border-amber-200 bg-amber-50 text-amber-800' : 'border-slate-200 bg-slate-50 text-slate-500',
              )}
              title="Backend connection & SMS gateway settings"
            >
              {backend === 'server' ? <Server className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{backend === 'server' ? 'Server connected' : backend === 'local' ? 'Local storage' : 'Checking…'}</span>
            </button>
            <button type="button" onClick={onOpenSettings} className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition cursor-pointer" aria-label="Settings" title="Institute settings, SMS gateway & backend">
              <Settings className="w-4 h-4" />
            </button>
            <button type="button" onClick={onQuickPrint} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold transition shadow-xs cursor-pointer" title="Open the OMR sheet print dialog (Ctrl+P)">
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print OMR Sheet</span>
            </button>
          </div>
        </div>

        <nav className="flex items-center gap-0.5 -mb-px overflow-x-auto scrollbar-thin">
          {TABS.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange(t.id)}
                title={t.label}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 py-2.5 text-xs font-bold whitespace-nowrap border-b-2 transition-colors cursor-pointer',
                  active ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-600 hover:text-slate-900',
                )}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
