import React, { useState, useEffect } from 'react';
import { 
  FileText, CheckCircle2, AlertCircle, ShoppingBag, Plus, Search, 
  ChevronRight, RefreshCw, Layers, Trash2, Edit2 
} from 'lucide-react';
import { DocumentData } from '../types.ts';
import DeleteConfirmationModal from './DeleteConfirmationModal.tsx';

interface DashboardProps {
  currentUserId: string;
  authToken: string;
  onCreateNew: (type: 'QUOTATION' | 'INVOICE') => void;
  onEditDoc: (docId: number) => void;
}

export default function Dashboard({ currentUserId, authToken, onCreateNew, onEditDoc }: DashboardProps) {
  const [metrics, setMetrics] = useState<{ totalQuotes: number, totalInvoices: number, recent: DocumentData[] }>({
    totalQuotes: 0,
    totalInvoices: 0,
    recent: []
  });
  const [activityLogsList, setActivityLogsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [errorString, setErrorString] = useState<string | null>(null);

  // Custom delete safety modal state
  const [docToDelete, setDocToDelete] = useState<DocumentData | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchMetrics = async () => {
    try {
      setLoading(true);
      setErrorString(null);
      
      // Fetch metrics
      const res = await fetch('/api/dashboard-metrics', {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });
      if (!res.ok) {
        throw new Error('Failed to retrieve dashboard metrics from server');
      }
      const data = await res.json();
      setMetrics(data);

      // Fetch activity logs
      try {
        const logsRes = await fetch('/api/activity-logs', {
          headers: {
            'Authorization': `Bearer ${authToken}`
          }
        });
        if (logsRes.ok) {
          const logsData = await logsRes.ok ? await logsRes.json() : [];
          setActivityLogsList(logsData);
        }
      } catch (err) {
        console.error("Failed to load activity logs:", err);
      }

    } catch (err: any) {
      console.error(err);
      setErrorString(err.message || 'Server connection failed');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      fetchMetrics();
    }
  }, [authToken]);

  const handleDeleteDocClick = (doc: DocumentData) => {
    setDocToDelete(doc);
  };

  const handleConfirmDelete = async () => {
    if (!docToDelete) return;
    try {
      setIsDeleting(true);
      setErrorString(null);
      const res = await fetch(`/api/documents/${docToDelete.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });
      if (!res.ok) {
        throw new Error('Failed to delete the document from the server.');
      }
      setDocToDelete(null);
      fetchMetrics();
    } catch (err: any) {
      console.error(err);
      setErrorString(err.message || 'Deletion failed');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredRecent = metrics.recent.filter(doc => {
    return (
      doc.number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (doc.salesPerson || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  return (
    <div className="space-y-6" id="dashboard-main-container">
      {/* Header and Welcome Frame */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 font-sans tracking-tight" id="dashboard-hira-heading">Hira Hardware</h1>
          <p className="text-sm text-slate-500">Hardware & Sanitary GST invoicing console.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={fetchMetrics} 
            className="p-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition active:scale-95"
            title="Reload data"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
          <button
            onClick={() => onCreateNew('QUOTATION')}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition active:scale-95 text-sm cursor-pointer shadow-sm shadow-blue-100"
          >
            <Plus className="h-4 w-4" />
            New Quotation
          </button>
          <button
            onClick={() => onCreateNew('INVOICE')}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white font-medium rounded-lg hover:bg-slate-800 transition active:scale-95 text-sm cursor-pointer shadow-sm"
          >
            <Plus className="h-4 w-4" />
            New Invoice
          </button>
        </div>
      </div>

      {errorString && (
        <div className="p-4 bg-rose-50 text-rose-800 rounded-xl border border-rose-100 flex items-center gap-3 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <div>{errorString}</div>
        </div>
      )}

      {/* Overview stats metric grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-white rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-blue-50 text-blue-600 rounded-lg">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 tracking-wider uppercase font-mono">My Quotations</p>
            <h3 className="text-2xl font-bold text-slate-800 mt-1">
              {loading ? <span className="animate-pulse">...</span> : metrics.totalQuotes}
            </h3>
          </div>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-slate-50 text-slate-800 rounded-lg">
            <ShoppingBag className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 tracking-wider uppercase font-mono">Tax Invoices</p>
            <h3 className="text-2xl font-bold text-slate-800 mt-1">
              {loading ? <span className="animate-pulse">...</span> : metrics.totalInvoices}
            </h3>
          </div>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-emerald-50 text-emerald-600 rounded-lg">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 tracking-wider uppercase font-mono">Pipeline Status</p>
            <h3 className="text-sm font-bold text-slate-700 mt-1">
              Active Sync
            </h3>
            <p className="text-[10px] text-emerald-600 font-mono">Cloud SQL Pool Connected</p>
          </div>
        </div>

        <div className="p-5 bg-white rounded-xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="p-3.5 bg-sky-50 text-sky-600 rounded-lg">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 tracking-wider uppercase font-mono">Quick Access</p>
            <h3 className="text-sm font-bold text-slate-700 mt-1">
              500+ Items loaded
            </h3>
            <p className="text-[10px] text-sky-600 font-mono">Autocomplete ready</p>
          </div>
        </div>
      </div>

      {/* Grid container for recent records and activity tracking */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Recent items layout */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-100 shadow-sm p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Estimates & Bills</h2>
              <p className="text-xs text-slate-400">Review, duplicate, or print your recent pipeline documents</p>
            </div>
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search recent estimates..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400 animate-pulse">
              Executing query against Cloud SQL instance...
            </div>
          ) : filteredRecent.length === 0 ? (
            <div className="py-12 border border-dashed border-slate-100 rounded-xl text-center space-y-2">
              <p className="text-sm text-slate-400">No recent documents found.</p>
              <div className="flex justify-center gap-2">
                <button 
                  onClick={() => onCreateNew('QUOTATION')} 
                  className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
                >
                  Create your first Quotation
                </button>
                <span className="text-slate-300">|</span>
                <button 
                  onClick={() => onCreateNew('INVOICE')} 
                  className="text-xs font-medium text-slate-900 hover:underline cursor-pointer"
                >
                  Create an Invoice
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse" id="dashboard-recent-table">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-mono font-bold tracking-wider text-slate-400 uppercase">
                    <th className="py-3 px-4">Doc Number</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Receipt / Buyer</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-sm text-slate-700">
                  {filteredRecent.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="py-3 px-4 font-mono font-medium text-slate-900">
                        {doc.number}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-bold ${
                          doc.docType === 'QUOTATION' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-800'
                        }`}>
                          {doc.docType}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div>
                          <p className="font-semibold text-slate-800">{doc.customerName}</p>
                          <p className="text-[10px] text-slate-400 font-mono">Gst: {doc.customerGst || 'N/A'}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-mono text-xs">
                        {doc.date}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900">
                        ₹{parseFloat(doc.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className={`inline-flex items-center justify-center text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                          doc.status === 'CONVERTED' 
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                            : doc.status === 'SAVED'
                            ? 'bg-blue-50 text-blue-700 border border-blue-100'
                            : 'bg-amber-50 text-amber-700 border border-amber-100'
                        }`}>
                          {doc.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => onEditDoc(doc.id!)}
                            className="px-2.5 py-1.5 border border-slate-200 rounded text-xs font-bold text-slate-700 hover:bg-slate-50 transition cursor-pointer flex items-center gap-1"
                          >
                            <Edit2 className="h-3 w-3 text-blue-600" />
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteDocClick(doc)}
                            className="px-2.5 py-1.5 border border-rose-100 text-rose-700 bg-rose-50/30 rounded text-xs font-bold hover:bg-rose-100 hover:text-rose-805 transition cursor-pointer flex items-center gap-1"
                            title="Delete permanently"
                          >
                            <Trash2 className="h-3 w-3 text-rose-500" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Business Activity Ledger Pane */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 space-y-4 flex flex-col h-full self-stretch">
          <div>
            <h2 className="text-base font-bold text-slate-900">Business Activity Ledger</h2>
            <p className="text-xs text-slate-400">Real-time audit log trail across the shared terminal</p>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[380px] space-y-3.5 pr-1" id="activity-ledger-scrollbox">
            {activityLogsList.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-100 rounded-lg">
                No active session logs found.
              </div>
            ) : (
              activityLogsList.map((log) => {
                const isProductChange = log.actionType === 'PRODUCT_CHANGE';
                const isLogin = log.actionType === 'LOGIN';
                const isLogout = log.actionType === 'LOGOUT';
                const isQuote = log.actionType === 'CREATE_QUOTATION';
                
                return (
                  <div key={log.id} className="text-xs border-l-2 border-slate-200 hover:border-blue-500/50 pl-3 py-1 transition space-y-1">
                    <div className="flex items-center justify-between text-[10px] uppercase font-mono tracking-wider">
                      <span className="font-semibold text-slate-500 truncate max-w-[120px]" title={log.userEmail}>
                        {log.userEmail.split('@')[0]}
                      </span>
                      <span className="text-slate-400">
                        {log.createdAt ? new Date(log.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Now'}
                      </span>
                    </div>
                    <p className="text-slate-700 leading-tight">
                      {log.description}
                    </p>
                    <div className="flex gap-1.5 pt-0.5">
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded font-mono ${
                        isProductChange ? 'bg-amber-50 text-amber-700' :
                        isLogin ? 'bg-green-50 text-green-700' :
                        isLogout ? 'bg-rose-50 text-rose-700' :
                        isQuote ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {log.actionType}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>

      {/* Polish and Secure Safety Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={docToDelete !== null}
        onClose={() => setDocToDelete(null)}
        onConfirm={handleConfirmDelete}
        documentNumber={docToDelete?.number || ''}
        documentType={docToDelete?.docType || 'INVOICE'}
        customerName={docToDelete?.customerName || ''}
        isDeleting={isDeleting}
      />
    </div>
  );
}
