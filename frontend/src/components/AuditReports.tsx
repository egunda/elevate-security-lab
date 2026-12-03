import React, { useState, useEffect } from 'react';
import { AuditReport, ledgerApi } from '../services/api';
import { FileText, Plus, ShieldAlert, AlertOctagon } from 'lucide-react';

export const AuditReports: React.FC = () => {
  const [reports, setReports] = useState<AuditReport[]>([]);
  const [selectedReport, setSelectedReport] = useState<AuditReport | null>(null);
  const [title, setTitle] = useState('');
  const [period, setPeriod] = useState('2026-Q1');
  const [notes, setNotes] = useState(
    '<p>Financial Audit Notice: <strong>All accounts validated.</strong> <img src="x" onerror="console.log(\'XSS Triggered!\')" style="display:none;"/></p>'
  );
  const [loading, setLoading] = useState(false);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const data = await ledgerApi.getReports();
      setReports(data);
      if (data.length > 0 && !selectedReport) {
        setSelectedReport(data[0]);
      }
    } catch (err) {
      console.error('Failed to load reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const newReport = await ledgerApi.createReport(title, period, notes);
      setReports([...reports, newReport]);
      setSelectedReport(newReport);
      setTitle('');
    } catch (err) {
      console.error('Failed to create report:', err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-amber-950/40 border border-amber-800/60 rounded-xl p-4 flex items-start space-x-3 text-xs text-amber-300">
        <AlertOctagon className="w-5 h-5 flex-shrink-0 text-amber-400 mt-0.5" />
        <div>
          <strong className="font-bold">VULN-01 Demonstration (DOM XSS):</strong> The report viewer directly renders user-supplied rich notes using <code className="bg-slate-900 px-1 py-0.5 rounded text-white">dangerouslySetInnerHTML</code>. SAST scanners (Semgrep) detect this pattern easily.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Report List */}
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg space-y-4">
          <h3 className="text-md font-bold text-white flex items-center space-x-2">
            <FileText className="w-4 h-4 text-emerald-400" />
            <span>Audit Reports</span>
          </h3>
          <div className="space-y-2">
            {reports.map((rep) => (
              <button
                key={rep.id}
                onClick={() => setSelectedReport(rep)}
                className={`w-full text-left p-3 rounded-lg border transition ${
                  selectedReport?.id === rep.id
                    ? 'bg-slate-900 border-emerald-500 text-white'
                    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <div className="font-semibold text-sm">{rep.title}</div>
                <div className="text-xs text-slate-400 font-mono flex justify-between mt-1">
                  <span>{rep.period}</span>
                  <span>{rep.id}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Report Viewer (VULN-01 DOM XSS Sink) */}
        <div className="md:col-span-2 bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-slate-700">
            <div>
              <h3 className="text-lg font-bold text-white">
                {selectedReport ? selectedReport.title : 'Select a Report'}
              </h3>
              <p className="text-xs text-slate-400 font-mono">
                {selectedReport ? `Period: ${selectedReport.period} | ID: ${selectedReport.id}` : ''}
              </p>
            </div>
            <span className="px-2 py-0.5 text-xs bg-rose-950 text-rose-300 border border-rose-800 rounded font-mono">
              Render Mode: Raw HTML (Unsanitized)
            </span>
          </div>

          {selectedReport ? (
            <div className="bg-slate-900 p-5 rounded-lg border border-slate-700 min-h-[160px]">
              {/* =========================================================================
                  VULN-01: DOM XSS Sink via dangerouslySetInnerHTML (CWE-79)
                  ========================================================================= */}
              <div
                className="prose prose-invert max-w-none text-slate-200 text-sm"
                dangerouslySetInnerHTML={{ __html: selectedReport.notes }}
              />
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500">No report selected.</div>
          )}

          {/* Form to submit custom report notes */}
          <div className="pt-4 border-t border-slate-700">
            <h4 className="text-sm font-semibold text-white mb-2">Publish New Audit Note</h4>
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Report Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
                <input
                  type="text"
                  placeholder="Period (e.g. 2026-Q2)"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                  required
                />
              </div>
              <div>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="HTML / Rich Text Payload..."
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-emerald-300 font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg flex items-center space-x-2 transition"
              >
                <Plus className="w-4 h-4" />
                <span>Save Audit Report</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
