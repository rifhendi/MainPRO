import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  FileDown, 
  Sparkles, 
  Printer, 
  Bot,
  Calendar,
  Layers,
  Wrench,
  AlertTriangle
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { format } from 'date-fns';

interface PDFReportData {
  generatedAt: string;
  summary: {
    totalAssets: number;
    breakdownCount: number;
    maintenanceCount: number;
    operationalCount: number;
  };
  recentPMs: Array<{
    code: string;
    asset: string;
    title: string;
    dueDate: string;
    status: string;
    technician: string;
  }>;
}

export const Reports: React.FC = () => {
  const [selectedMonth, setSelectedMonth] = useState('August 2026');
  const [executiveSummary, setExecutiveSummary] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  
  const [pdfData, setPdfData] = useState<PDFReportData | null>(null);
  const [isPdfLoading, setIsPdfLoading] = useState(false);

  useEffect(() => {
    fetchPDFReportData();
  }, []);

  const fetchPDFReportData = async () => {
    setIsPdfLoading(true);
    try {
      const res = await axios.get('/api/reports/export/pdf');
      setPdfData(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsPdfLoading(false);
    }
  };

  const handleExcelExport = () => {
    // Direct link trigger to trigger download response
    const token = localStorage.getItem('maint_ai_token');
    const downloadUrl = `${axios.defaults.baseURL || 'http://localhost:5000'}/api/reports/export/excel?authorization=Bearer ${token}`;
    
    // We can fetch it with axios or use window.open. Since it has JWT protection, 
    // our backend protects with protect middleware. 
    // To support token in query parameter, let's create a temporary link or download via blob.
    // Axios blob is much cleaner and preserves headers!
    axios({
      url: '/api/reports/export/excel',
      method: 'GET',
      responseType: 'blob', // Important
    }).then((response) => {
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `MaintAI_Report_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    }).catch((err) => {
      alert('Failed to export Excel report.');
    });
  };

  const generateAISummary = async () => {
    setIsAiLoading(true);
    try {
      const res = await axios.post('/api/ai/executive-summary', { monthLabel: selectedMonth });
      setExecutiveSummary(res.data.summary);
    } catch (err) {
      alert('Failed to connect to Gemini executive reporting.');
    } finally {
      setIsAiLoading(false);
    }
  };

  const handlePrintPDF = () => {
    window.print();
  };

  const months = ['August 2026', 'July 2026', 'June 2026', 'May 2026'];

  return (
    <div className="space-y-6 print:p-0">
      {/* Title Header (hide on print) */}
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Executive Reports</h1>
          <p className="text-sm text-muted-foreground font-medium">Export raw audit spreadsheets or trigger AI executive summary reports.</p>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleExcelExport}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border bg-card hover:bg-secondary text-sm font-semibold transition-colors shadow-sm"
          >
            <FileDown className="w-4 h-4" />
            <span>Export Excel</span>
          </button>
          
          <button
            onClick={handlePrintPDF}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-semibold transition-colors shadow-sm"
          >
            <Printer className="w-4 h-4" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Renders AI Executive summary selection form (hide on print) */}
      <div className="bg-card border border-border p-5 rounded-xl shadow-sm space-y-4 print:hidden">
        <div className="flex items-center gap-2 border-b border-border pb-2.5">
          <Bot className="w-5 h-5 text-primary animate-pulse" />
          <h3 className="text-sm font-bold">MaintAI Executive reporting</h3>
        </div>
        
        <div className="flex gap-4 items-end text-xs">
          <div className="flex-1 max-w-xs">
            <label className="text-xs text-muted-foreground block mb-1 font-semibold">Select Month</label>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 text-foreground"
            >
              {months.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <button
            onClick={generateAISummary}
            disabled={isAiLoading}
            className="px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold rounded-lg flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {isAiLoading ? 'Synthesizing...' : 'Generate Monthly Executive Summary'}
          </button>
        </div>

        {/* AI summary markdown panel */}
        {executiveSummary && (
          <div className="border border-primary/20 bg-primary/5 rounded-xl p-6 leading-relaxed text-xs max-h-[350px] overflow-y-auto">
            <div className="prose prose-sm dark:prose-invert [&>h3]:text-sm [&>h3]:font-bold [&>h3]:mt-4 [&>h3]:mb-2 [&>h4]:text-xs [&>h4]:font-bold [&>h4]:mt-3 [&>h4]:mb-1 [&>ul]:list-disc [&>ul]:pl-4 [&>li]:mb-1 last:[&>p]:mb-0 text-foreground">
              <ReactMarkdown>{executiveSummary}</ReactMarkdown>
            </div>
          </div>
        )}
      </div>

      {/* PDF PRINT REPORT PREVIEW AREA */}
      <div className="bg-white text-zinc-950 p-8 rounded-xl border border-zinc-200 shadow-lg print:border-none print:shadow-none print:p-0 max-w-[850px] mx-auto space-y-8">
        {/* Report Header */}
        <div className="border-b-2 border-zinc-950 pb-5 flex justify-between items-end">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">MaintAI Operations Report</h1>
            <p className="text-xs text-zinc-500 font-medium">Preventive Maintenance Executive Summary Directory</p>
          </div>
          <div className="text-right text-[10px] font-mono text-zinc-500">
            <p>Generated: {pdfData ? format(new Date(pdfData.generatedAt), 'MMMM dd, yyyy HH:mm') : ''}</p>
            <p>Status: CONFIDENTIAL</p>
          </div>
        </div>

        {isPdfLoading || !pdfData ? (
          <div className="py-12 text-center text-zinc-400">Loading audit history...</div>
        ) : (
          <>
            {/* KPI statistics cards */}
            <div className="grid grid-cols-4 gap-4 text-center">
              <div className="border border-zinc-200 p-4 rounded-lg">
                <span className="text-[10px] text-zinc-500 font-semibold block uppercase tracking-wider">Total Assets</span>
                <span className="text-2xl font-bold tracking-tight">{pdfData.summary.totalAssets}</span>
              </div>
              <div className="border border-zinc-200 p-4 rounded-lg bg-emerald-50">
                <span className="text-[10px] text-emerald-800 font-semibold block uppercase tracking-wider">Operational</span>
                <span className="text-2xl font-bold tracking-tight text-emerald-800">{pdfData.summary.operationalCount}</span>
              </div>
              <div className="border border-zinc-200 p-4 rounded-lg bg-amber-50">
                <span className="text-[10px] text-amber-800 font-semibold block uppercase tracking-wider">Maintenance</span>
                <span className="text-2xl font-bold tracking-tight text-amber-800">{pdfData.summary.maintenanceCount}</span>
              </div>
              <div className="border border-zinc-200 p-4 rounded-lg bg-rose-50">
                <span className="text-[10px] text-rose-800 font-semibold block uppercase tracking-wider">Breakdowns</span>
                <span className="text-2xl font-bold tracking-tight text-rose-800">{pdfData.summary.breakdownCount}</span>
              </div>
            </div>

            {/* Assets Health Summary Detail */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider border-b border-zinc-200 pb-1.5">1. Plant Asset Distribution</h3>
              <p className="text-xs text-zinc-600 leading-relaxed">
                The plant currently registers {pdfData.summary.totalAssets} primary industrial assets. Out of these, {pdfData.summary.operationalCount} assets are operational ({(pdfData.summary.operationalCount / pdfData.summary.totalAssets * 100).toFixed(0)}% runtime safety). 
                An active count of {pdfData.summary.breakdownCount} machinery components are in Breakdown, and {pdfData.summary.maintenanceCount} are under maintenance routines.
              </p>
            </div>

            {/* Recent PM Table */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider border-b border-zinc-200 pb-1.5">2. Recent Maintenance Operations History</h3>
              
              <table className="w-full text-[10px] text-left border-collapse">
                <thead>
                  <tr className="border-b-2 border-zinc-300 text-zinc-500 font-semibold uppercase">
                    <th className="py-2">Asset Code</th>
                    <th className="py-2">Equipment</th>
                    <th className="py-2">PM Task Description</th>
                    <th className="py-2 text-center">Due Date</th>
                    <th className="py-2 text-center">Status</th>
                    <th className="py-2 text-right">Technician</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {pdfData.recentPMs.map((pm, idx) => (
                    <tr key={idx} className="text-zinc-800">
                      <td className="py-2 font-mono font-semibold">{pm.code}</td>
                      <td className="py-2">{pm.asset}</td>
                      <td className="py-2">{pm.title}</td>
                      <td className="py-2 text-center">{pm.dueDate}</td>
                      <td className="py-2 text-center">
                        <span className="font-semibold">{pm.status}</span>
                      </td>
                      <td className="py-2 text-right">{pm.technician}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Sign off area */}
            <div className="pt-12 grid grid-cols-2 gap-8 text-center text-xs font-semibold text-zinc-700">
              <div>
                <div className="border-b border-zinc-300 h-16 w-48 mx-auto"></div>
                <p className="mt-2">Maintenance Supervisor</p>
              </div>
              <div>
                <div className="border-b border-zinc-300 h-16 w-48 mx-auto"></div>
                <p className="mt-2">Plant Operations Director</p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
export default Reports;
