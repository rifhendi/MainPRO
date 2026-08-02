import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Plus, Trash2, Edit3, Save, X, ClipboardList } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

interface ChecklistTemplate {
  id: string;
  category: string;
  items: string[];
}

export const Checklists: React.FC = () => {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<ChecklistTemplate | null>(null);

  // Edit / Create checklist state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [items, setItems] = useState<string[]>([]);
  const [newItemText, setNewItemText] = useState('');

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    setIsLoading(true);
    try {
      const res = await axios.get('/api/checklists');
      setTemplates(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const openAddModal = () => {
    setSelectedTemplate(null);
    setCategory('');
    setItems([]);
    setNewItemText('');
    setIsModalOpen(true);
  };

  const openEditModal = (tpl: ChecklistTemplate) => {
    setSelectedTemplate(tpl);
    setCategory(tpl.category);
    setItems([...tpl.items]);
    setNewItemText('');
    setIsModalOpen(true);
  };

  const addItem = () => {
    const text = newItemText.trim();
    if (!text) return;
    if (items.includes(text)) {
      alert('This task item already exists in checklist.');
      return;
    }
    setItems(prev => [...prev, text]);
    setNewItemText('');
  };

  const removeItem = (idx: number) => {
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category || items.length === 0) {
      alert('Category and at least one checklist item are required.');
      return;
    }

    try {
      await axios.post('/api/checklists', { category, items });
      setIsModalOpen(false);
      fetchTemplates();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save checklist template');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this checklist template?')) return;
    try {
      await axios.delete(`/api/checklists/${id}`);
      fetchTemplates();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete checklist template');
    }
  };

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Checklist Configuration</h1>
          <p className="text-sm text-muted-foreground font-medium">Configure customized verification tasks based on asset category types.</p>
        </div>

        {user?.role !== 'VIEWER' && (
          <button
            onClick={openAddModal}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Create Checklist</span>
          </button>
        )}
      </div>

      {/* Grid of Templates cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-3 text-center py-8"><div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div></div>
        ) : templates.length === 0 ? (
          <div className="col-span-3 text-center py-8 text-muted-foreground bg-card border border-border rounded-xl">No checklist configurations set yet. Click Create Checklist.</div>
        ) : (
          templates.map((tpl) => (
            <div key={tpl.id} className="bg-card border border-border rounded-xl shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2.5">
                  <div className="p-1 rounded bg-primary/10 text-primary">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-bold text-foreground">{tpl.category} Checklist</h3>
                </div>

                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {tpl.items.map((item, idx) => (
                    <li key={idx} className="flex items-center gap-2 font-medium">
                      <span className="text-primary">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {user?.role !== 'VIEWER' && (
                <div className="flex justify-end gap-2 border-t border-border pt-4 mt-6">
                  <button
                    onClick={() => openEditModal(tpl)}
                    className="p-1.5 rounded text-primary hover:bg-primary/10 text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => handleDeleteTemplate(tpl.id)}
                    className="p-1.5 rounded text-destructive hover:bg-destructive/10 text-xs font-semibold flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl shadow-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4 border-b border-border pb-3">
              <h3 className="text-sm font-bold">{selectedTemplate ? `Modify ${category} Checklist` : 'Create Checklist Template'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSaveTemplate} className="space-y-4 text-xs">
              <div>
                <label className="text-xs font-semibold text-muted-foreground block mb-1">Asset Category *</label>
                <input
                  type="text"
                  required
                  disabled={!!selectedTemplate}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2 text-foreground disabled:opacity-50"
                  placeholder="e.g. Printer, Switch, Boiler"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-muted-foreground block">Checklist Items *</label>
                
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newItemText}
                    onChange={(e) => setNewItemText(e.target.value)}
                    placeholder="Enter task description..."
                    className="flex-1 bg-secondary/50 border border-border rounded-lg px-3 py-1.5 text-foreground"
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addItem(); } }}
                  />
                  <button
                    type="button"
                    onClick={addItem}
                    className="px-3 py-1.5 bg-secondary border border-border hover:bg-secondary/70 rounded-lg font-semibold"
                  >
                    Add
                  </button>
                </div>

                <div className="border border-border rounded-lg p-2 max-h-40 overflow-y-auto space-y-1 bg-secondary/20">
                  {items.length === 0 ? (
                    <p className="text-[10px] text-muted-foreground text-center py-2">Add at least one verification task.</p>
                  ) : (
                    items.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between p-1.5 rounded hover:bg-secondary/50">
                        <span className="text-[11px] font-medium">{item}</span>
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="text-destructive hover:bg-destructive/10 p-0.5 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="border-t border-border pt-4 mt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-border rounded-lg hover:bg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold rounded-lg flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" /> Save Checklist
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default Checklists;
