import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Save, Calendar, Check, ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export const Settings: React.FC = () => {
  const { user } = useAuth();
  const [companyName, setCompanyName] = useState('MaintAI Industrial Solutions');
  const [workingDays, setWorkingDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [holidayCalendar, setHolidayCalendar] = useState<string[]>([]);
  const [newHoliday, setNewHoliday] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await axios.get('/api/settings');
      if (res.data) {
        setCompanyName(res.data.companyName);
        setWorkingDays(res.data.workingDays || [1, 2, 3, 4, 5]);
        setHolidayCalendar(res.data.holidayCalendar || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const toggleWorkingDay = (day: number) => {
    if (workingDays.includes(day)) {
      setWorkingDays(prev => prev.filter(d => d !== day));
    } else {
      setWorkingDays(prev => [...prev, day].sort());
    }
  };

  const addHoliday = () => {
    if (!newHoliday) return;
    if (holidayCalendar.includes(newHoliday)) {
      alert('This holiday date already exists in the calendar.');
      return;
    }
    setHolidayCalendar(prev => [...prev, newHoliday].sort());
    setNewHoliday('');
  };

  const removeHoliday = (date: string) => {
    setHolidayCalendar(prev => prev.filter(d => d !== date));
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.role === 'VIEWER' || user?.role === 'TECHNICIAN' || user?.role === 'SUPERVISOR') {
      alert('Unauthorized to update settings.');
      return;
    }

    setIsSaving(true);
    setSaveSuccess(false);

    try {
      await axios.put('/api/settings', {
        companyName,
        workingDays,
        holidayCalendar,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const weekdays = [
    { label: 'Monday', value: 1 },
    { label: 'Tuesday', value: 2 },
    { label: 'Wednesday', value: 3 },
    { label: 'Thursday', value: 4 },
    { label: 'Friday', value: 5 },
    { label: 'Saturday', value: 6 },
    { label: 'Sunday', value: 0 },
  ];

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">System Settings</h1>
        <p className="text-sm text-muted-foreground font-medium">Manage company profile details, working days configurations, and holiday dates.</p>
      </div>

      <div className="max-w-2xl bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <form onSubmit={handleSaveSettings} className="p-6 space-y-6 text-xs">
          
          {/* Company Profile */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold border-b border-border pb-1.5">Company Profile</h3>
            <div>
              <label className="text-xs text-muted-foreground font-semibold block mb-1">Company Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                disabled={user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN'}
                className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 text-foreground disabled:opacity-50"
                placeholder="e.g. MaintAI Solutions Inc."
                required
              />
            </div>
          </div>

          {/* Plant Working Days */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold border-b border-border pb-1.5">Working Days Schedule</h3>
            <p className="text-[10px] text-muted-foreground">Select days when maintenance schedules should run.</p>
            <div className="flex flex-wrap gap-2">
              {weekdays.map(d => {
                const isActive = workingDays.includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    disabled={user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN'}
                    onClick={() => toggleWorkingDay(d.value)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                      isActive 
                        ? 'bg-primary/10 border-primary text-primary shadow-sm shadow-primary/5' 
                        : 'border-border bg-secondary/30 text-muted-foreground hover:bg-secondary'
                    } disabled:opacity-50`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Holiday Calendar */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold border-b border-border pb-1.5">Holiday Calendar</h3>
            <p className="text-[10px] text-muted-foreground">Preventive Maintenance orders will not generate on configured holidays.</p>
            
            {user?.role !== 'VIEWER' && user?.role !== 'TECHNICIAN' && user?.role !== 'SUPERVISOR' && (
              <div className="flex gap-2">
                <input
                  type="date"
                  value={newHoliday}
                  onChange={(e) => setNewHoliday(e.target.value)}
                  className="bg-secondary/50 border border-border rounded-lg px-3 py-1.5 text-foreground"
                />
                <button
                  type="button"
                  onClick={addHoliday}
                  className="px-4 py-1.5 bg-secondary hover:bg-secondary/70 border border-border rounded-lg font-semibold"
                >
                  Add Date
                </button>
              </div>
            )}

            <div className="flex flex-wrap gap-2 mt-2">
              {holidayCalendar.length === 0 ? (
                <p className="text-[10px] text-muted-foreground italic py-1">No custom holiday dates added.</p>
              ) : (
                holidayCalendar.map(date => (
                  <div key={date} className="flex items-center gap-1.5 bg-secondary border border-border rounded-lg px-2.5 py-1 text-[11px] font-medium text-foreground">
                    <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                    <span>{date}</span>
                    {user?.role !== 'VIEWER' && user?.role !== 'TECHNICIAN' && user?.role !== 'SUPERVISOR' && (
                      <button
                        type="button"
                        onClick={() => removeHoliday(date)}
                        className="text-destructive font-bold hover:bg-destructive/10 px-0.5 rounded ml-0.5"
                      >
                        ×
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Save Status Alert Info */}
          {user?.role !== 'ADMIN' && user?.role !== 'SUPER_ADMIN' && (
            <div className="flex gap-3 bg-amber-50 dark:bg-amber-950/20 border border-border text-amber-800 dark:text-amber-300 rounded-lg p-3 text-[11px] font-semibold">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>Only system Administrators can update working schedule profile configurations.</span>
            </div>
          )}

          {/* Action Row */}
          {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && (
            <div className="border-t border-border pt-4 flex items-center justify-between mt-2">
              {saveSuccess && (
                <span className="text-emerald-500 font-semibold flex items-center gap-1"><Check className="w-4 h-4" /> Profile saved successfully</span>
              )}
              <button
                type="submit"
                disabled={isSaving}
                className="ml-auto px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold rounded-lg flex items-center gap-1.5 shadow"
              >
                <Save className="w-4 h-4" />
                {isSaving ? 'Saving...' : 'Save Settings'}
              </button>
            </div>
          )}

        </form>
      </div>
    </div>
  );
};
export default Settings;
