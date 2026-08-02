import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ShieldCheck, History, Search } from 'lucide-react';
import { format } from 'date-fns';

interface AuditLog {
  id: string;
  userEmail?: string;
  action: string;
  target: string;
  details: string;
  ipAddress?: string;
  createdAt: string;
  user?: { name: string; email: string };
}

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [targetFilter, setTargetFilter] = useState('');

  useEffect(() => {
    fetchLogs();
  }, [search, actionFilter, targetFilter]);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const params: any = {};
      if (search) params.search = search;
      if (actionFilter) params.action = actionFilter;
      if (targetFilter) params.target = targetFilter;

      const res = await axios.get('/api/logs', { params });
      setLogs(res.data.logs);
      setTotal(res.data.total);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const actions = ['REGISTER', 'LOGIN', 'CREATE', 'UPDATE', 'DELETE', 'IMPORT', 'APPROVE', 'REJECT', 'REVISION', 'AUTO_GENERATE'];
  const targets = ['USER', 'ASSET', 'PM_SCHEDULE', 'PM_ORDER', 'CHECKLIST', 'SETTINGS'];

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Security Audit Logs</h1>
          <p className="text-sm text-muted-foreground font-medium">Trace all operations, system records, administrative logins, and checklist approvals.</p>
        </div>
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-600 font-semibold">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>ISO 27001 Compliant Tracing</span>
        </div>
      </div>

      {/* Toolbar filters */}
      <div className="flex flex-col md:flex-row gap-4 bg-card border border-border p-4 rounded-xl shadow-sm">
        <div className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search logs by email, details..."
            className="w-full bg-secondary/30 border border-border rounded-lg pl-10 pr-4 py-2 text-xs focus:outline-none text-foreground"
          />
        </div>
        <div className="flex gap-3 text-xs">
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-none"
          >
            <option value="">All Actions</option>
            {actions.map(a => <option key={a} value={a}>{a}</option>)}
          </select>

          <select
            value={targetFilter}
            onChange={(e) => setTargetFilter(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2 text-xs text-foreground focus:outline-none"
          >
            <option value="">All Modules</option>
            {targets.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>

      {/* Table list */}
      <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-secondary/40 text-muted-foreground border-b border-border">
              <tr>
                <th className="px-6 py-4 font-semibold">Timestamp</th>
                <th className="px-6 py-4 font-semibold">Operator</th>
                <th className="px-6 py-4 font-semibold">Action</th>
                <th className="px-6 py-4 font-semibold">Module</th>
                <th className="px-6 py-4 font-semibold">Details</th>
                <th className="px-6 py-4 font-semibold text-right">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="text-center py-8">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-muted-foreground">No audit logs found.</td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-6 py-4 text-muted-foreground font-medium">
                      {format(new Date(log.createdAt), 'yyyy-MM-dd HH:mm:ss')}
                    </td>
                    <td className="px-6 py-4 font-semibold">
                      {log.user?.name || log.userEmail || 'System Process'}
                      <span className="text-[10px] text-muted-foreground block font-normal">{log.user?.email || ''}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        log.action === 'DELETE' || log.action === 'REJECT' ? 'bg-rose-100 dark:bg-rose-950/20 text-rose-800 dark:text-rose-300' :
                        log.action === 'CREATE' || log.action === 'APPROVE' || log.action === 'REGISTER' ? 'bg-emerald-100 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300' :
                        'bg-secondary text-foreground'
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono font-medium text-muted-foreground uppercase">{log.target}</td>
                    <td className="px-6 py-4 text-foreground/90 font-medium">{log.details}</td>
                    <td className="px-6 py-4 text-right font-mono text-muted-foreground">{log.ipAddress || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
export default AuditLogs;
