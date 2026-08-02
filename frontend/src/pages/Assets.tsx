import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Plus, 
  Upload, 
  FileSpreadsheet, 
  Trash2, 
  Edit3, 
  QrCode, 
  AlertCircle, 
  Check, 
  X,
  Search,
  Filter,
  Users
} from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../hooks/useAuth';

interface Asset {
  id: string;
  code: string;
  name: string;
  category: string;
  brand?: string;
  model?: string;
  serialNumber?: string;
  location: string;
  department: string;
  purchaseDate?: string;
  warrantyMonths?: number;
  status: 'OPERATIONAL' | 'UNDER_MAINTENANCE' | 'BREAKDOWN' | 'RETIRED';
  qrCode?: string;
  pic?: { name: string; email: string };
  picId?: string;
}

interface ImportRow {
  rowNum: number;
  data: any;
  errors: string[];
}

export const Assets: React.FC = () => {
  const { user } = useAuth();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  
  // Modal states
  const [isCrudModalOpen, setIsCrudModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [qrCodeAssetName, setQrCodeAssetName] = useState('');

  // Form states
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [location, setLocation] = useState('');
  const [department, setDepartment] = useState('');
  const [picId, setPicId] = useState('');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [warrantyMonths, setWarrantyMonths] = useState('');
  const [status, setStatus] = useState<'OPERATIONAL' | 'UNDER_MAINTENANCE' | 'BREAKDOWN' | 'RETIRED'>('OPERATIONAL');

  // Excel Import states
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<any | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    fetchAssets();
    fetchUsers();
  }, []);

  const fetchAssets = async () => {
    setIsLoading(true);
    try {
      const res = await axios.get('/api/assets');
      setAssets(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await axios.get('/api/auth/users');
      setUsers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const openAddModal = () => {
    setEditingAsset(null);
    setCode('');
    setName('');
    setCategory('');
    setBrand('');
    setModel('');
    setSerialNumber('');
    setLocation('');
    setDepartment('');
    setPicId('');
    setPurchaseDate('');
    setWarrantyMonths('');
    setStatus('OPERATIONAL');
    setIsCrudModalOpen(true);
  };

  const openEditModal = (asset: Asset) => {
    setEditingAsset(asset);
    setCode(asset.code);
    setName(asset.name);
    setCategory(asset.category);
    setBrand(asset.brand || '');
    setModel(asset.model || '');
    setSerialNumber(asset.serialNumber || '');
    setLocation(asset.location);
    setDepartment(asset.department);
    setPicId(asset.picId || '');
    setPurchaseDate(asset.purchaseDate ? asset.purchaseDate.split('T')[0] : '');
    setWarrantyMonths(asset.warrantyMonths ? asset.warrantyMonths.toString() : '');
    setStatus(asset.status);
    setIsCrudModalOpen(true);
  };

  const handleSaveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      code,
      name,
      category,
      brand: brand || null,
      model: model || null,
      serialNumber: serialNumber || null,
      location,
      department,
      picId: picId || null,
      purchaseDate: purchaseDate || null,
      warrantyMonths: warrantyMonths ? parseInt(warrantyMonths) : null,
      status
    };

    try {
      if (editingAsset) {
        await axios.put(`/api/assets/${editingAsset.id}`, payload);
      } else {
        await axios.post('/api/assets', payload);
      }
      setIsCrudModalOpen(false);
      fetchAssets();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to save asset');
    }
  };

  const handleDeleteAsset = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this asset? This cannot be undone.')) return;
    try {
      await axios.delete(`/api/assets/${id}`);
      fetchAssets();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete asset');
    }
  };

  const handleExcelPreview = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    setImportFile(file);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post('/api/assets/preview-import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setImportPreview(res.data.sheets);
      setImportErrors(res.data.errors);
      
      const sheetNames = Object.keys(res.data.sheets);
      if (sheetNames.length > 0) setSelectedSheet(sheetNames[0]);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Error parsing excel file');
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview || !selectedSheet) return;
    
    const sheetData = importPreview[selectedSheet];
    const itemsToSave = sheetData.rows
      .filter((r: ImportRow) => r.errors.length === 0)
      .map((r: ImportRow) => r.data);

    if (itemsToSave.length === 0) {
      alert('No valid rows found in this sheet to import.');
      return;
    }

    setIsImporting(true);
    try {
      const res = await axios.post('/api/assets/confirm-import', { items: itemsToSave });
      alert(res.data.message);
      setIsImportModalOpen(false);
      setImportFile(null);
      setImportPreview(null);
      fetchAssets();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to import assets');
    } finally {
      setIsImporting(false);
    }
  };

  const showQrCode = (url: string, name: string) => {
    setQrCodeUrl(url);
    setQrCodeAssetName(name);
    setIsQrModalOpen(true);
  };

  const filteredAssets = assets.filter(a => {
    const matchesSearch = a.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          a.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          (a.brand && a.brand.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === '' || a.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Asset Directory</h1>
          <p className="text-sm text-muted-foreground font-medium">Manage and audit plant machinery, hardware tools, and server systems.</p>
        </div>
        
        {/* Buttons */}
        {user?.role !== 'VIEWER' && (
          <div className="flex gap-3">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border bg-card hover:bg-secondary text-sm font-medium transition-colors"
            >
              <Upload className="w-4 h-4" />
              <span>Import Excel</span>
            </button>
            <button
              onClick={openAddModal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary/95 text-primary-foreground text-sm font-medium transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Add Asset</span>
            </button>
          </div>
        )}
      </div>

      {/* Toolbar Controls */}
      <div className="flex flex-col md:flex-row gap-4 bg-card border border-border p-4 rounded-xl shadow-sm justify-between">
        <div className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by code, asset name, brand..."
            className="w-full bg-secondary/30 border border-border rounded-lg pl-10 pr-4 py-2 text-xs focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary text-foreground"
          />
        </div>
        <div className="flex gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-card border border-border rounded-lg px-3 py-2 text-xs focus:outline-none text-foreground"
          >
            <option value="">All Statuses</option>
            <option value="OPERATIONAL">Operational</option>
            <option value="UNDER_MAINTENANCE">Under Maintenance</option>
            <option value="BREAKDOWN">Breakdown</option>
            <option value="RETIRED">Retired</option>
          </select>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-secondary/40 text-muted-foreground border-b border-border">
              <tr>
                <th className="px-6 py-4 font-semibold">Asset Code</th>
                <th className="px-6 py-4 font-semibold">Name</th>
                <th className="px-6 py-4 font-semibold">Category</th>
                <th className="px-6 py-4 font-semibold">Location</th>
                <th className="px-6 py-4 font-semibold">Department</th>
                <th className="px-6 py-4 font-semibold">PIC</th>
                <th className="px-6 py-4 font-semibold">Status</th>
                <th className="px-6 py-4 font-semibold">QR</th>
                {user?.role !== 'VIEWER' && <th className="px-6 py-4 font-semibold text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="text-center py-8">
                    <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
                  </td>
                </tr>
              ) : filteredAssets.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-8 text-muted-foreground">No assets found matching parameters.</td>
                </tr>
              ) : (
                filteredAssets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="px-6 py-4 font-mono font-bold">{asset.code}</td>
                    <td className="px-6 py-4 font-semibold">
                      <div>
                        {asset.name}
                        <span className="text-[10px] text-muted-foreground block font-normal">{asset.brand} {asset.model}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">{asset.category}</td>
                    <td className="px-6 py-4 text-muted-foreground">{asset.location}</td>
                    <td className="px-6 py-4 text-muted-foreground">{asset.department}</td>
                    <td className="px-6 py-4 font-medium">{asset.pic?.name || 'Unassigned'}</td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        asset.status === 'OPERATIONAL' ? 'bg-emerald-100 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300' :
                        asset.status === 'UNDER_MAINTENANCE' ? 'bg-amber-100 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300' :
                        asset.status === 'BREAKDOWN' ? 'bg-rose-100 dark:bg-rose-950/20 text-rose-800 dark:text-rose-300' :
                        'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-300'
                      }`}>
                        {asset.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {asset.qrCode ? (
                        <button 
                          onClick={() => showQrCode(asset.qrCode!, asset.name)}
                          className="p-1 rounded bg-secondary hover:bg-secondary/70 text-muted-foreground hover:text-foreground transition-all"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      ) : '-'}
                    </td>
                    {user?.role !== 'VIEWER' && (
                      <td className="px-6 py-4 text-right">
                        <div className="flex gap-2 justify-end">
                          <button 
                            onClick={() => openEditModal(asset)}
                            className="p-1 rounded text-primary hover:bg-primary/10 transition-colors"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteAsset(asset.id)}
                            className="p-1 rounded text-destructive hover:bg-destructive/10 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: ADD/EDIT ASSET */}
      {isCrudModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4 border-b border-border pb-3">
              <h3 className="text-sm font-bold">{editingAsset ? 'Edit Asset details' : 'Add New Plant Asset'}</h3>
              <button onClick={() => setIsCrudModalOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
            </div>

            <form onSubmit={handleSaveAsset} className="grid grid-cols-2 gap-4 text-xs">
              <div className="col-span-2 md:col-span-1">
                <label className="text-xs font-medium text-muted-foreground block mb-1">Asset Code *</label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. LATHE-003"
                />
              </div>
              <div className="col-span-2 md:col-span-1">
                <label className="text-xs font-medium text-muted-foreground block mb-1">Asset Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. CNC Lathe Machine"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Category *</label>
                <input
                  type="text"
                  required
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. HVAC, Printer, Switch..."
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Brand</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. Cisco, Daikin"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Model</label>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. RZ-900"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Serial Number</label>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. SN-89472"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Location *</label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. Production Line A"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Department *</label>
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. Operations"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Responsible PIC</label>
                <select
                  value={picId}
                  onChange={(e) => setPicId(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                >
                  <option value="">Unassigned</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Purchase Date</label>
                <input
                  type="date"
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Warranty (Months)</label>
                <input
                  type="number"
                  value={warrantyMonths}
                  onChange={(e) => setWarrantyMonths(e.target.value)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                  placeholder="e.g. 24"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground block mb-1">Status *</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as any)}
                  className="w-full bg-secondary/50 border border-border rounded-lg px-3 py-2"
                >
                  <option value="OPERATIONAL">Operational</option>
                  <option value="UNDER_MAINTENANCE">Under Maintenance</option>
                  <option value="BREAKDOWN">Breakdown</option>
                  <option value="RETIRED">Retired</option>
                </select>
              </div>

              <div className="col-span-2 border-t border-border pt-4 mt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCrudModalOpen(false)}
                  className="px-4 py-2 border border-border rounded-lg hover:bg-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold rounded-lg"
                >
                  Save Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EXCEL IMPORT */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-primary" />
                <h3 className="text-sm font-bold">Import Assets via Excel</h3>
              </div>
              <button onClick={() => setIsImportModalOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="w-5 h-5" /></button>
            </div>

            {/* Select File Panel */}
            <div className="border-2 border-dashed border-border rounded-xl p-8 text-center flex flex-col items-center justify-center mb-6">
              <Upload className="w-10 h-10 text-muted-foreground mb-3" />
              <p className="text-xs font-semibold mb-1">Click to upload or drag Excel (.xlsx) file</p>
              <p className="text-[10px] text-muted-foreground mb-4">Required columns: Code, Name, Category, Location, Department</p>
              <input
                type="file"
                accept=".xlsx"
                onChange={handleExcelPreview}
                className="hidden"
                id="excel-file-upload"
              />
              <label
                htmlFor="excel-file-upload"
                className="px-4 py-2 bg-secondary hover:bg-secondary/70 border border-border rounded-lg text-xs font-semibold cursor-pointer"
              >
                Select File
              </label>
              {importFile && <span className="text-xs text-primary font-semibold mt-3">{importFile.name}</span>}
            </div>

            {/* Preview Area */}
            {importPreview && (
              <div className="flex-1 flex flex-col min-h-0 text-xs">
                {/* Worksheet selection Tabs */}
                <div className="flex gap-2 border-b border-border pb-2 mb-4 overflow-x-auto">
                  {Object.keys(importPreview).map(sheetName => (
                    <button
                      key={sheetName}
                      onClick={() => setSelectedSheet(sheetName)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        selectedSheet === sheetName 
                          ? 'bg-primary text-primary-foreground' 
                          : 'bg-secondary text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {sheetName}
                    </button>
                  ))}
                </div>

                {/* Sheets Warning logs */}
                {importErrors.length > 0 && (
                  <div className="mb-4 bg-amber-50 dark:bg-amber-950/20 border border-border text-amber-800 dark:text-amber-300 p-3 rounded-lg flex flex-col gap-1">
                    {importErrors.map((err, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{err}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Preview Table */}
                <div className="flex-1 overflow-auto border border-border rounded-xl max-h-[300px]">
                  <table className="w-full text-left">
                    <thead className="bg-secondary/40 text-muted-foreground sticky top-0 border-b border-border">
                      <tr>
                        <th className="px-4 py-2">Row</th>
                        <th className="px-4 py-2">Code</th>
                        <th className="px-4 py-2">Asset Name</th>
                        <th className="px-4 py-2">Category</th>
                        <th className="px-4 py-2">Location</th>
                        <th className="px-4 py-2">Status</th>
                        <th className="px-4 py-2">Verification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {importPreview[selectedSheet]?.rows.map((row: ImportRow) => (
                        <tr key={row.rowNum} className={row.errors.length > 0 ? 'bg-rose-500/10' : 'hover:bg-secondary/10'}>
                          <td className="px-4 py-2 font-mono text-muted-foreground">{row.rowNum}</td>
                          <td className="px-4 py-2 font-mono">{row.data.code || '-'}</td>
                          <td className="px-4 py-2 font-semibold">{row.data.name || '-'}</td>
                          <td className="px-4 py-2">{row.data.category || '-'}</td>
                          <td className="px-4 py-2 text-muted-foreground">{row.data.location || '-'}</td>
                          <td className="px-4 py-2 text-muted-foreground">{row.data.status || '-'}</td>
                          <td className="px-4 py-2">
                            {row.errors.length === 0 ? (
                              <span className="text-emerald-500 font-semibold flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Valid</span>
                            ) : (
                              <span className="text-rose-500 font-semibold flex items-center gap-1" title={row.errors.join(', ')}><X className="w-3.5 h-3.5" /> Error</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-3 border-t border-border pt-4 mt-4">
                  <button
                    onClick={() => setIsImportModalOpen(false)}
                    className="px-4 py-2 border border-border rounded-lg hover:bg-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmImport}
                    disabled={isImporting}
                    className="px-4 py-2 bg-primary hover:bg-primary/95 text-primary-foreground font-semibold rounded-lg disabled:opacity-50"
                  >
                    Confirm Import
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 3: QR CODE DISPLAY */}
      {isQrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/50 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-2xl shadow-xl w-full max-w-sm p-6 flex flex-col items-center">
            <div className="w-full flex justify-between items-center mb-4 border-b border-border pb-2">
              <span className="text-xs font-bold truncate pr-3">{qrCodeAssetName} QR Code</span>
              <button onClick={() => setIsQrModalOpen(false)} className="text-muted-foreground hover:text-foreground"><X className="w-4 h-4" /></button>
            </div>
            
            <img 
              src={qrCodeUrl} 
              alt="Asset QR Code" 
              className="w-48 h-48 border border-border rounded-lg p-2 bg-white"
            />
            
            <p className="text-[10px] text-muted-foreground mt-4 text-center">Scan this code using any mobile camera to trace operations history and open checklist records.</p>
          </div>
        </div>
      )}
    </div>
  );
};
export default Assets;
