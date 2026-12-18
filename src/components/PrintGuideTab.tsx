import React from 'react';
import {
  Printer,
  CheckCircle2,
  Maximize2,
  Hash,
  Grid,
  FileCheck,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

interface PrintGuideTabProps {
  onNavigateToGenerator: () => void;
}

export const PrintGuideTab: React.FC<PrintGuideTabProps> = ({
  onNavigateToGenerator,
}) => {
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-100">
            A4 Print Standards & Calibration
          </span>
          <h2 className="text-2xl font-bold text-slate-900 mt-2">
            A4 Print & Optical Scanning Calibration Guide
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Standard operating procedure for printing OMR sheets and ensuring 99.9% optical scanner read rates.
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateToGenerator}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-sm transition"
        >
          <Printer className="w-4 h-4" />
          <span>Go to OMR Generator</span>
          <ArrowRight className="w-4 h-4 ml-1" />
        </button>
      </div>

      {/* Recommended Print Dialog Settings */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-4">
        <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FileCheck className="w-5 h-5 text-indigo-600" />
          <span>Browser Print Dialog Settings (Chrome, Edge, Safari, Firefox)</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
            <div className="font-bold text-emerald-950 text-sm flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Recommended Settings:</span>
            </div>
            <ul className="space-y-1.5 text-emerald-900">
              <li>• <strong>Paper size:</strong> A4 (210 × 297 mm)</li>
              <li>• <strong>Orientation:</strong> Portrait</li>
              <li>• <strong>Margins:</strong> <em>None</em> or <em>Default</em></li>
              <li>• <strong>Scale:</strong> 100% (or Default)</li>
              <li>• <strong>Background graphics:</strong> <span className="underline font-bold">CHECKED</span> (Required for corner marks)</li>
              <li>• <strong>Headers &amp; footers:</strong> <span className="underline font-bold">UNCHECKED</span></li>
            </ul>
          </div>

          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2">
            <div className="font-bold text-amber-950 text-sm flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Common Pitfalls to Avoid:</span>
            </div>
            <ul className="space-y-1.5 text-amber-900">
              <li>• Do not choose "Fit to page" with heavy shrinking (causes bubble distortion).</li>
              <li>• Never uncheck "Background graphics" or solid corner blocks will not print.</li>
              <li>• Avoid rough or folded paper (use 80 GSM or 100 GSM standard bond paper).</li>
              <li>• Instruct candidates to use dark black/blue ballpoint pens.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Optical Recognition Architecture */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-2">
          <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl w-fit">
            <Maximize2 className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">
            4-Corner Alignment Markers
          </h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            The solid black squares at the 4 corners provide software with rotation angle, skew factor, and scaling coordinates.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-2">
          <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl w-fit">
            <Hash className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">
            6-Digit Roll Number Matrix
          </h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            Students write digits in top boxes, then darken the vertical 0-9 bubbles. Optical scanners read vertical intensity column by column.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-2">
          <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl w-fit">
            <Grid className="w-5 h-5" />
          </div>
          <h4 className="font-bold text-slate-900 text-sm">
            Multi-Column Geometry
          </h4>
          <p className="text-xs text-slate-500 leading-relaxed">
            20, 40, 50, and 100 question arrangements are geometrically computed to fit within 297mm height without second-page spillover.
          </p>
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left">
          <div className="flex items-center justify-center sm:justify-start gap-2 text-indigo-400 font-bold text-xs uppercase tracking-wider">
            <ShieldCheck className="w-4 h-4" />
            <span>Ready for Exam Generation</span>
          </div>
          <p className="text-sm font-semibold text-white">
            Customise your institute, questions count, roll number grid, and print now.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateToGenerator}
          className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition shadow-md shadow-indigo-600/30"
        >
          Open OMR Sheet Generator
        </button>
      </div>
    </div>
  );
};
