import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  CalendarCheck, 
  CalendarClock, 
  Clock, 
  Image as ImageIcon,
  Check, 
  X, 
  RefreshCw, 
  Sparkles,
  ChevronRight,
  Bot,
  Upload,
  Plus
} from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../hooks/useAuth';

interface PMSchedule {
  id: string;
  asset: { code: string; name: string; category: string; location: string };
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
  startDate: string;
  nextDueDate: string;
  active: boolean;
}

interface PMOrder {
  id: string;
  title: string;
  description?: string;
  dueDate: string;
  completedDate?: string;
  status: 'SCHEDULED' | 'IN_PROGRESS' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'REVISION_REQUIRED';
  asset: { code: string; name: string; category: string; location: string };
  technician?: { id: string; name: string; email: string };
  reviewer?: { name: string };
  checklistData: Array<{ task: string; checked: boolean }>;
  beforePhotos: string[];
  afterPhotos: string[];
  technicianNotes?: string;
  remarks?: string;
}

export const PreventiveMaintenance: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'orders' | 'schedules'>('orders');
  const [orders, setOrders] = useState<PMOrder[]>([]);
  const [schedules, setSchedules] = useState<PMSchedule[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filter states
  const [orderStatusFilter, setOrderStatusFilter] = useState('');
  
  // Selected Order Detail / Execution Flow States
  const [selectedOrder, setSelectedOrder] = useState<PMOrder | null>(null);
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [checklistState, setChecklistState] = useState<Array<{ task: string; checked: boolean }>>([]);
  const [beforePhotos, setBeforePhotos] = useState<string[]>([]);
  const [afterPhotos, setAfterPhotos] = useState<string[]>([]);
  const [photoType, setPhotoType] = useState<'before' | 'after'>('before');
  const [isPhotoUploading, setIsPhotoUploading] = useState(false);

  // AI Summary States
  const [aiSummary, setAiSummary] = useState<any | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Review states
  const [reviewRemarks, setReviewRemarks] = useState('');

  // Schedule form states
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [schedAssetId, setSchedAssetId] = useState('');
  const [schedFrequency, setSchedFrequency] = useState('MONTHLY');
  const [schedStartDate, setSchedStartDate] = useState('');

  useEffect(() => {
    fetchOrders();
    fetchSchedules();
    fetchAssets();
  }, []);

  const fetchOrders = async () => {
    setIsLoading(true);
    try {
      const res = await axios.get('/api/pm/orders');
      setOrders(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSchedules = async () => {
    try {
      const res = await axios.get('/api/pm/schedules');
      setSchedules(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchAssets = async () => {
    try {
      const res = await axios.get('/api/assets');
      setAssets(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const triggerAutoGenerate = async () => {
    try {
      const res = await axios.post('/api/pm/schedules/generate');
      alert(res.data.message);
      fetchOrders();
      fetchSchedules();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await axios.post('/api/pm/schedules', {
        assetId: schedAssetId,
        frequency: schedFrequency,
        startDate: schedStartDate,
      });
      setIsScheduleModalOpen(false);
      setSchedAssetId('');
      setSchedStartDate('');
      fetchSchedules();
      triggerAutoGenerate(); // Generate initial order
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save PM schedule');
    }
  };

  const selectOrderForWork = (order: PMOrder) => {
    setSelectedOrder(order);
    setTechnicianNotes(order.technicianNotes || '');
    setChecklistState(order.checklistData || []);
    setBeforePhotos(order.beforePhotos || []);
    setAfterPhotos(order.afterPhotos || []);
    setAiSummary(null);
    setReviewRemarks('');
  };

  const toggleChecklistItem = (idx: number) => {
    const nextState = [...checklistState];
    nextState[idx].checked = !nextState[idx].checked;
    setChecklistState(nextState);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    
    setIsPhotoUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await axios.post('/api/pm/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const url = res.data.url;
      if (photoType === 'before') {
        setBeforePhotos(prev => [...prev, url]);
      } else {
        setAfterPhotos(prev => [...prev, url]);
      }
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to upload photo');
    } finally {
      setIsPhotoUploading(false);
    }
  };

  const handleCompletePM = async () => {
    if (!selectedOrder) return;
    try {
      await axios.put(`/api/pm/orders/${selectedOrder.id}/complete`, {
        checklistData: checklistState,
        beforePhotos,
        afterPhotos,
        technicianNotes,
      });
      alert('PM submitted for review!');
      setSelectedOrder(null);
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to complete PM task');
    }
  };

  const handleReviewOrder = async (action: 'approve' | 'reject' | 'revision') => {
    if (!selectedOrder) return;
    try {
      await axios.post(`/api/pm/orders/${selectedOrder.id}/${action}`, {
        remarks: reviewRemarks
      });
      alert(`PM routine ${action}d successfully.`);
      setSelectedOrder(null);
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.error || `Failed to ${action} PM routine`);
    }
  };

  const getAISummary = async () => {
    if (!selectedOrder) return;
    setIsAiLoading(true);
    try {
      const res = await axios.post('/api/ai/order-summary', {
        checklistData: checklistState,
        technicianNotes,
        assetName: selectedOrder.asset.name,
        category: selectedOrder.asset.category,
      });
      setAiSummary(res.data);
    } catch (err) {
      console.error(err);
      alert('Failed to connect to Gemini summary assistant');
    } finally {
      setIsAiLoading(false);
    }
  };

  const filteredOrders = orders.filter(o => {
    return orderStatusFilter === '' || o.status === orderStatusFilter;
  });

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Preventive Maintenance</h1>
          <p className="text-sm text-muted-foreground font-medium">Schedule recurring routines and track technician task checklists.</p>
        </div>
        
        {/* Navigation Tabs & Actions */}
        <div className="flex gap-3">
          <button
            onClick={triggerAutoGenerate}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card text-xs hover:bg-secondary font-medium transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Generate Scheduled PMs</span>
          </button>
          
          {activeTab === 'schedules' && user?.role !== 'VIEWER' && (
            <button
              onClick={() => setIsScheduleModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Create Schedule</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Tabs Selection */}
      <div className="flex border-b border-border pb-2">
        <button
          onClick={() => { setActiveTab('orders'); setSelectedOrder(null); }}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'orders' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          PM Job Orders
        </button>
        <button
          onClick={() => { setActiveTab('schedules'); setSelectedOrder(null); }}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
            activeTab === 'schedules' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'
          }`}
        >
          Maintenance Schedules
        </button>
      </div>

      {/* ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Orders Listing Grid */}
          <div className={`lg:col-span-2 space-y-4 ${selectedOrder ? 'hidden lg:block' : ''}`}>
            {/* Filter tool */}
            <div className="bg-card border border-border p-4 rounded-xl flex gap-3 shadow-sm">
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="bg-card border border-border rounded-lg px-3 py-2 text-xs text-foreground"
              >
                <option value="">All Statuses</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="PENDING_APPROVAL">Pending Approval</option>
                <option value="APPROVED">Approved (Completed)</option>
                <option value="REJECTED">Rejected</option>
                <option value="REVISION_REQUIRED">Revision Required</option>
              </select>
            </div>

            {/* List */}
            <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden divide-y divide-border">
              {isLoading ? (
                <div className="p-8 text-center"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>
              ) : filteredOrders.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted-foreground">No maintenance jobs match filters.</div>
              ) : (
                filteredOrders.map((o) => (
                  <div 
                    key={o.id}
                    onClick={() => selectOrderForWork(o)}
                    className={`p-4 hover:bg-secondary/20 cursor-pointer transition-colors flex items-center justify-between ${
                      selectedOrder?.id === o.id ? 'bg-secondary/40' : ''
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-xs font-bold text-foreground">{o.title}</h4>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                          o.status === 'APPROVED' ? 'bg-emerald-100 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300' :
                          o.status === 'PENDING_APPROVAL' ? 'bg-amber-100 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300' :
                          o.status === 'REVISION_REQUIRED' ? 'bg-purple-100 dark:bg-purple-950/20 text-purple-800 dark:text-purple-300' :
                          o.status === 'REJECTED' ? 'bg-rose-100 dark:bg-rose-950/20 text-rose-800 dark:text-rose-300' :
                          'bg-blue-100 dark:bg-blue-950/20 text-blue-800 dark:text-blue-300'
                        }`}>
                          {o.status.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="text-[10px] text-muted-foreground">Asset: <span className="font-mono font-semibold">{o.asset.code}</span> • Location: {o.asset.location}</p>
                      <span className="text-[10px] text-muted-foreground flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Due: {format(new Date(o.dueDate), 'MMM dd, yyyy')}</span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground" />
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Details / Work Panel */}
          {selectedOrder && (
            <div className="bg-card border border-border rounded-xl p-5 shadow-lg space-y-6 flex flex-col justify-between max-h-[85vh] overflow-y-auto">
              <div className="space-y-5">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <h3 className="text-xs font-bold text-foreground truncate max-w-[200px]">{selectedOrder.title}</h3>
                    <span className="text-[10px] text-muted-foreground font-mono">{selectedOrder.asset.code}</span>
                  </div>
                  <button onClick={() => setSelectedOrder(null)} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
                </div>

                {/* Details list */}
                <div className="bg-secondary/40 border border-border p-3 rounded-lg text-[11px] space-y-2">
                  <p><span className="text-muted-foreground font-semibold">Location:</span> {selectedOrder.asset.location}</p>
                  <p><span className="text-muted-foreground font-semibold">Category:</span> {selectedOrder.asset.category}</p>
                  <p><span className="text-muted-foreground font-semibold">Technician:</span> {selectedOrder.technician?.name || 'Unassigned'}</p>
                  {selectedOrder.remarks && (
                    <p className="text-rose-500 font-semibold mt-1">
                      <span className="text-muted-foreground block text-[10px]">Supervisor Feedback:</span>
                      "{selectedOrder.remarks}"
                    </p>
                  )}
                </div>

                {/* Checklist Section */}
                <div className="space-y-2.5">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Checklist</h4>
                  <div className="space-y-2">
                    {checklistState.map((item, idx) => (
                      <label 
                        key={idx} 
                        className={`flex items-center gap-3 p-2 rounded-lg border border-border cursor-pointer transition-colors text-xs ${
                          item.checked ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-secondary/20 hover:bg-secondary/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={selectedOrder.status === 'APPROVED' || (user?.role === 'VIEWER')}
                          checked={item.checked}
                          onChange={() => toggleChecklistItem(idx)}
                          className="rounded text-primary focus:ring-primary w-4 h-4"
                        />
                        <span className={item.checked ? 'line-through text-muted-foreground' : 'text-foreground font-semibold'}>{item.task}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Photos Panel */}
                <div className="space-y-2.5">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Photos</h4>
                  
                  {/* Photo Input (Technician flow only) */}
                  {selectedOrder.status !== 'APPROVED' && user?.role !== 'VIEWER' && (
                    <div className="flex gap-2 items-center">
                      <select 
                        value={photoType}
                        onChange={(e) => setPhotoType(e.target.value as any)}
                        className="bg-card border border-border rounded-lg text-[10px] px-2 py-1.5 text-foreground"
                      >
                        <option value="before">Before</option>
                        <option value="after">After</option>
                      </select>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                        id="technician-photo-upload"
                      />
                      <label
                        htmlFor="technician-photo-upload"
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-secondary hover:bg-secondary/70 border border-border rounded-lg text-[10px] font-semibold cursor-pointer text-foreground"
                      >
                        {isPhotoUploading ? (
                          <div className="w-3.5 h-3.5 border border-primary border-t-transparent rounded-full animate-spin"></div>
                        ) : (
                          <>
                            <Upload className="w-3.5 h-3.5" />
                            <span>Upload File</span>
                          </>
                        )}
                      </label>
                    </div>
                  )}

                  {/* Previews Grid */}
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div>
                      <span className="text-muted-foreground font-semibold">Before PM ({beforePhotos.length})</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {beforePhotos.map((url, i) => (
                          <img key={i} src={url} alt="Before" className="w-10 h-10 object-cover rounded border border-border" />
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="text-muted-foreground font-semibold">After PM ({afterPhotos.length})</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {afterPhotos.map((url, i) => (
                          <img key={i} src={url} alt="After" className="w-10 h-10 object-cover rounded border border-border" />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Notes Input */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">Technician Notes</label>
                  <textarea
                    value={technicianNotes}
                    onChange={(e) => setTechnicianNotes(e.target.value)}
                    disabled={selectedOrder.status === 'APPROVED' || (user?.role === 'VIEWER')}
                    rows={2}
                    className="w-full bg-secondary/50 border border-border rounded-lg p-2.5 text-xs text-foreground placeholder:text-muted-foreground"
                    placeholder="Enter notes about anomalies, cleanups, parts replaced..."
                  />
                </div>

                {/* AI Summary Assistant Widget */}
                {selectedOrder.status !== 'APPROVED' && user?.role !== 'VIEWER' && (
                  <div className="border border-primary/20 bg-primary/5 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-primary flex items-center gap-1.5"><Bot className="w-4 h-4 shrink-0 animate-pulse" /> MaintAI Summary Generator</span>
                      <button 
                        onClick={getAISummary}
                        disabled={isAiLoading}
                        className="text-[10px] bg-primary text-primary-foreground font-semibold px-2 py-0.5 rounded shadow-sm flex items-center gap-1"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Summarize
                      </button>
                    </div>

                    {isAiLoading && <div className="text-[10px] text-muted-foreground animate-pulse">Running diagnostic analysis...</div>}

                    {aiSummary && (
                      <div className="text-[10px] space-y-2 leading-relaxed">
                        <p><strong className="text-primary">Summary:</strong> {aiSummary.summary}</p>
                        <p><strong className="text-primary">Possible Causes:</strong> {aiSummary.possibleCauses}</p>
                        <p><strong className="text-primary">Immediate Recommendations:</strong> {aiSummary.recommendations}</p>
                        <p><strong className="text-primary">Long-term Prevention:</strong> {aiSummary.preventiveSuggestions}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Supervisor Remarks area */}
                {selectedOrder.status === 'PENDING_APPROVAL' && (user?.role === 'SUPERVISOR' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
                  <div className="space-y-1.5 border-t border-border pt-4">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">Review remarks</label>
                    <textarea
                      value={reviewRemarks}
                      onChange={(e) => setReviewRemarks(e.target.value)}
                      rows={2}
                      className="w-full bg-secondary/50 border border-border rounded-lg p-2.5 text-xs text-foreground"
                      placeholder="Remarks required for rejects/revisions..."
                    />
                  </div>
                )}
              </div>

              {/* Bottom Actions Row */}
              <div className="border-t border-border pt-4 flex gap-2 justify-end mt-4">
                {/* Supervisor Flow */}
                {selectedOrder.status === 'PENDING_APPROVAL' && (user?.role === 'SUPERVISOR' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') ? (
                  <>
                    <button
                      onClick={() => handleReviewOrder('revision')}
                      className="px-3 py-1.5 border border-purple-500/20 text-purple-600 dark:text-purple-400 hover:bg-purple-500/10 rounded-lg text-xs font-semibold"
                    >
                      Request Revision
                    </button>
                    <button
                      onClick={() => handleReviewOrder('reject')}
                      className="px-3 py-1.5 border border-rose-500/20 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-lg text-xs font-semibold"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleReviewOrder('approve')}
                      className="px-4 py-1.5 bg-emerald-500 hover:bg-emerald-500/90 text-white font-semibold rounded-lg text-xs flex items-center gap-1 shadow"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve PM
                    </button>
                  </>
                ) : (
                  /* Technician Flow */
                  selectedOrder.status !== 'APPROVED' && user?.role !== 'VIEWER' && (
                    <button
                      onClick={handleCompletePM}
                      className="w-full px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold rounded-lg text-xs flex items-center justify-center gap-1.5 shadow"
                    >
                      <Check className="w-4 h-4" /> Submit for Approval
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SCHEDULES TAB */}
      {activeTab === 'schedules' && (
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-secondary/40 text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-6 py-4 font-semibold">Asset Code</th>
                  <th className="px-6 py-4 font-semibold">Name</th>
                  <th className="px-6 py-4 font-semibold">Frequency</th>
                  <th className="px-6 py-4 font-semibold">Start Date</th>
                  <th className="px-6 py-4 font-semibold">Next Run</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-foreground">
                {schedules.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-muted-foreground">No maintenance schedules configured. Click Create Schedule.</td>
                  </tr>
                ) : (
                  schedules.map((s) => (
                    <tr key={s.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="px-6 py-4 font-mono font-bold">{s.asset.code}</td>
                      <td className="px-6 py-4 font-semibold">{s.asset.name}</td>
                      <td className="px-6 py-4">
                        <span className="px-2.5 py-0.5 rounded-full bg-secondary text-foreground border border-border font-medium">
                          {s.frequency}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-muted-foreground">{format(new Date(s.startDate), 'MMM dd, yyyy')}</td>
                      <td className="px-6 py-4 font-semibold text-primary">{format(new Date(s.nextDueDate), 'MMM dd, yyyy')}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          s.active ? 'bg-emerald-100 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-300'
                        }`}>
                          {s.active ? 'Active' : 'Paused'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SCHEDULE MODAL */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4 border-b border-border pb-3">
              <h3 className="text-sm font-bold">Configure PM Schedule</h3>
              <button onClick={() => setIsScheduleModalOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSaveSchedule} className="space-y-4 text-xs">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Asset *</label>
                <select
                  required
                  value={schedAssetId}
                  onChange={(e) => setSchedAssetId(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 text-foreground"
                >
                  <option value="">Select Asset...</option>
                  {assets.map(a => (
                    <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Frequency *</label>
                <select
                  value={schedFrequency}
                  onChange={(e) => setSchedFrequency(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 text-foreground"
                >
                  <option value="DAILY">Daily</option>
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="QUARTERLY">Quarterly</option>
                  <option value="YEARLY">Yearly</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Start Date *</label>
                <input
                  type="date"
                  required
                  value={schedStartDate}
                  onChange={(e) => setSchedStartDate(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 text-foreground"
                />
              </div>

              <div className="border-t border-border pt-4 mt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-4 py-2 border border-border rounded-lg hover:bg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold rounded-lg"
                >
                  Save Schedule
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default PreventiveMaintenance;
