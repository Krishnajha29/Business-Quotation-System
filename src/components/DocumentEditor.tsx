import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, Save, Trash2, Printer, Download, Eye, FileSpreadsheet, 
  Search, ArrowLeft, RefreshCw, Sparkles, Building, MapPin, 
  Check, AlertCircle, Copy, FileText, ChevronDown 
} from 'lucide-react';
import { DocumentData, DocumentItemData, CustomerData, ProductData, CompanySettingsData } from '../types.ts';
import { calculateTotals } from '../utils.ts';
import { generateQuotationPdf } from './PdfExportService.ts';
import DeleteConfirmationModal from './DeleteConfirmationModal.tsx';

interface DocumentEditorProps {
  authToken: string;
  docId: number | null; // null if creating a new document
  initialDocType: 'QUOTATION' | 'INVOICE';
  onBack: () => void;
}

export default function DocumentEditor({ authToken, docId, initialDocType, onBack }: DocumentEditorProps) {
  const [docType, setDocType] = useState<'QUOTATION' | 'INVOICE'>(initialDocType);
  const [docNumber, setDocNumber] = useState('');
  const [docDate, setDocDate] = useState(new Date().toISOString().split('T')[0]);
  const [salesPerson, setSalesPerson] = useState('');
  const [status, setStatus] = useState<'DRAFT' | 'SAVED' | 'CONVERTED'>('DRAFT');

  // Customer snapshot
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customerName, setCustomerName] = useState('');
  const [customerGst, setCustomerGst] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerState, setCustomerState] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');

  // Line items
  const [items, setItems] = useState<DocumentItemData[]>([
    { serialNumber: 1, productName: '', description: '', quantity: '1', rate: '0', discountPercent: '0', amount: '0', isAmountOverridden: false }
  ]);

  const [taxInclusive, setTaxInclusive] = useState(true);

  // Lists for autocomplete/dropdown feeds
  const [customersList, setCustomersList] = useState<CustomerData[]>([]);
  const [companySettingsData, setCompanySettingsData] = useState<CompanySettingsData | null>(null);

  // States
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fast Product Search state (per item index slot)
  const [focusedItemIndex, setFocusedItemIndex] = useState<number | null>(null);
  const [productSuggestions, setProductSuggestions] = useState<ProductData[]>([]);
  const [suggestionSelectedIndex, setSuggestionSelectedIndex] = useState<number>(-1);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  // Handle autocomplete search debouncing
  const [searchQuery, setSearchQuery] = useState('');

  // Delete modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Calculate totals dynamically from current items
  const derivedTotals = calculateTotals(items, taxInclusive);

  // Fetch references
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setErrorMsg(null);

        // Fetch customers list for head dropdowns
        const custRes = await fetch('/api/customers', {
          headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (custRes.ok) {
          const custData = await custRes.ok ? await custRes.json() : [];
          setCustomersList(custData);
        }

        // Fetch company profile for PDF bindings
        const compRes = await fetch('/api/company-settings', {
          headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (compRes.ok) {
          const compData = await compRes.json();
          setCompanySettingsData(compData);
        }

        // If editing an existing document, load its fields
        if (docId !== null) {
          const docRes = await fetch(`/api/documents/${docId}`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
          });
          if (!docRes.ok) throw new Error('Failed to retrieve requested document details');
          const docData = await docRes.json();

          setDocType(docData.docType);
          setDocNumber(docData.number);
          setDocDate(docData.date);
          setSalesPerson(docData.salesPerson || '');
          setStatus(docData.status);
          
          setCustomerName(docData.customerName);
          setCustomerGst(docData.customerGst || '');
          setCustomerPhone(docData.customerPhone || '');
          setCustomerState(docData.customerState || '');
          setCustomerCity(docData.customerCity || '');
          setBillingAddress(docData.billingAddress || docData.customerAddress || '');
          setShippingAddress(docData.shippingAddress || docData.customerAddress || '');
          
          setTaxInclusive(docData.taxInclusive);

          if (docData.items && docData.items.length > 0) {
            setItems(docData.items);
          } else {
            setItems([{ serialNumber: 1, productName: '', description: '', quantity: '1', rate: '0', discountPercent: '0', amount: '0', isAmountOverridden: false }]);
          }
        } else {
          // Generate an auto unique reference number for creation
          const prefix = initialDocType === 'QUOTATION' ? 'QT' : 'INV';
          const year = new Date().getFullYear();
          setDocNumber(`${prefix}-${year}-${Math.floor(1000 + Math.random() * 9000)}`);
          setStatus('DRAFT');
        }

      } catch (err: any) {
        console.error(err);
        setErrorMsg(err.message || 'Details pull failed.');
      } finally {
        setLoading(false);
      }
    };

    if (authToken) {
      fetchData();
    }
  }, [authToken, docId]);

  // Autocomplete products polling
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (focusedItemIndex === null) {
        setProductSuggestions([]);
        return;
      }
      try {
        const res = await fetch(`/api/products/search?q=${encodeURIComponent(searchQuery || '')}`, {
          headers: { 'Authorization': `Bearer ${authToken}` }
        });
        if (res.ok) {
          const suggestions = await res.json();
          setProductSuggestions(suggestions);
          setSuggestionSelectedIndex(-1);
        }
      } catch (err) {
        console.error("Failed to query product suggestions:", err);
      }
    };

    const delayDebounceFn = setTimeout(() => {
      fetchSuggestions();
    }, 150);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, focusedItemIndex, authToken]);

  // Click outside suggestions watcher or reset
  useEffect(() => {
    const clickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setFocusedItemIndex(null);
        setProductSuggestions([]);
      }
    };
    document.addEventListener('mousedown', clickOutside);
    return () => document.removeEventListener('mousedown', clickOutside);
  }, []);

  const handleCustomerSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const custId = e.target.value;
    setSelectedCustomerId(custId);
    if (!custId) return;

    const matched = customersList.find(c => String(c.id) === custId);
    if (matched) {
      setCustomerName(matched.name);
      setCustomerGst(matched.gstNumber || '');
      setCustomerPhone(matched.phone || '');
      setCustomerState(matched.state || '');
      setCustomerCity(matched.city || '');
      setBillingAddress(matched.billingAddress || matched.address || '');
      setShippingAddress(matched.shippingAddress || matched.address || '');
    }
  };

  // Line item modifications
  const handleItemFieldChange = (index: number, field: keyof DocumentItemData, value: string) => {
    setItems(prev => {
      const updated = [...prev];
      const item = { ...updated[index] };

      // Update actual value
      (item as any)[field] = value;

      // Track manual amount overrides
      if (field === 'amount') {
        item.isAmountOverridden = true;
      }

      // If quantity, rate, or discount transfers and it's NOT overridden manually, calculate default amount
      if ((field === 'quantity' || field === 'rate' || field === 'discountPercent') && !item.isAmountOverridden) {
        const qty = parseFloat(item.quantity) || 0;
        const rt = parseFloat(item.rate) || 0;
        const disc = parseFloat(item.discountPercent) || 0;
        item.amount = (qty * rt * (1 - disc / 100)).toFixed(2);
      }

      updated[index] = item;
      return updated;
    });
  };

  const handleRecalculateRow = (index: number) => {
    setItems(prev => {
      const updated = [...prev];
      const item = { ...updated[index] };
      item.isAmountOverridden = false;
      const qty = parseFloat(item.quantity) || 0;
      const rt = parseFloat(item.rate) || 0;
      const disc = parseFloat(item.discountPercent) || 0;
      item.amount = (qty * rt * (1 - disc / 100)).toFixed(2);
      updated[index] = item;
      return updated;
    });
  };

  const handleProductSelect = (index: number, product: ProductData) => {
    setItems(prev => {
      const updated = [...prev];
      updated[index] = {
        ...updated[index],
        productName: product.name,
        description: product.description || '',
        rate: parseFloat(product.rate).toFixed(2),
        isAmountOverridden: false
      };

      // Recalculate amount
      const qty = parseFloat(updated[index].quantity) || 0;
      const rt = parseFloat(updated[index].rate) || 0;
      const disc = parseFloat(updated[index].discountPercent) || 0;
      updated[index].amount = (qty * rt * (1 - disc / 100)).toFixed(2);

      return updated;
    });
    setFocusedItemIndex(null);
    setProductSuggestions([]);
    setSuggestionSelectedIndex(-1);
  };

  const handleAddNewRow = () => {
    setItems(prev => [
      ...prev,
      {
        serialNumber: prev.length + 1,
        productName: '',
        description: '',
        quantity: '1',
        rate: '0',
        discountPercent: '0',
        amount: '0',
        isAmountOverridden: false
      }
    ]);
  };

  const handleRemoveRow = (index: number) => {
    if (items.length === 1) {
      // If it is the last remaining item, reset it instead of deleting the array slot
      setItems([
        {
          serialNumber: 1,
          productName: '',
          description: '',
          quantity: '1',
          rate: '0',
          discountPercent: '0',
          amount: '0',
          isAmountOverridden: false
        }
      ]);
      return;
    }
    setItems(prev => {
      const filtered = prev.filter((_, idx) => idx !== index);
      // Re-assign serial integers
      return filtered.map((item, idx) => ({
        ...item,
        serialNumber: idx + 1
      }));
    });
  };

  // Keyboard navigation on dropdown list
  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (focusedItemIndex !== index || productSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSuggestionSelectedIndex(p => (p + 1) % productSuggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSuggestionSelectedIndex(p => (p - 1 + productSuggestions.length) % productSuggestions.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (suggestionSelectedIndex >= 0 && suggestionSelectedIndex < productSuggestions.length) {
        handleProductSelect(index, productSuggestions[suggestionSelectedIndex]);
      }
    } else if (e.key === 'Escape') {
      setFocusedItemIndex(null);
      setProductSuggestions([]);
    }
  };

  const handleSaveDoc = async (saveStatus: 'DRAFT' | 'SAVED') => {
    if (!customerName.trim()) {
      alert("Customer Name is required before saving.");
      return;
    }

    try {
      setSaving(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const payload: DocumentData = {
        docType,
        number: docNumber,
        date: docDate,
        salesPerson,
        status: saveStatus,
        customerName,
        customerGst,
        customerPhone,
        customerState,
        customerCity,
        billingAddress,
        shippingAddress,
        subTotal: derivedTotals.subTotal,
        taxInclusive,
        taxAmount: derivedTotals.taxAmount,
        rounding: derivedTotals.rounding,
        grandTotal: derivedTotals.grandTotal,
        amountInWords: derivedTotals.amountInWords,
        items
      };

      const url = docId !== null ? `/api/documents/${docId}` : '/api/documents';
      const method = docId !== null ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error('Could not synchronize document state with host.');
      }

      setSuccessMsg(`Document saved as ${saveStatus} successfully!`);
      setTimeout(() => {
        setSuccessMsg(null);
        onBack();
      }, 1500);

    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Save routine failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async () => {
    if (docId === null) return;
    try {
      setSaving(true);
      setErrorMsg(null);
      const res = await fetch(`/api/documents/${docId}/duplicate`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (!res.ok) throw new Error('Duplicate execution failed.');
      setSuccessMsg("Document duplicated cleanly! Returning to index.");
      setTimeout(() => {
        setSuccessMsg(null);
        onBack();
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Duplicate fail.');
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async () => {
    if (docId === null || docType !== 'QUOTATION') return;
    try {
      setSaving(true);
      setErrorMsg(null);
      const res = await fetch(`/api/documents/${docId}/convert`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (!res.ok) throw new Error('Conversion process failed.');
      setSuccessMsg("Quotation successfully converted to a Tax Invoice!");
      setTimeout(() => {
        setSuccessMsg(null);
        onBack();
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteDocClick = () => {
    setShowDeleteModal(true);
  };

  const handleConfirmDelete = async () => {
    if (docId === null) return;
    try {
      setSaving(true);
      setErrorMsg(null);
      const res = await fetch(`/api/documents/${docId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });
      if (!res.ok) throw new Error('Database deletion failed.');
      setShowDeleteModal(false);
      setSuccessMsg(`${docType} deleted successfully! Returning to index...`);
      setTimeout(() => {
        setSuccessMsg(null);
        onBack();
      }, 1500);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Deletion failed.');
    } finally {
      setSaving(false);
    }
  };

  const triggerPdf = (action: 'download' | 'print') => {
    const fallbackCompany: CompanySettingsData = companySettingsData || {
      id: 0,
      userId: '',
      companyName: 'My Enterprise Hardware & Sanitary Store',
      gstNumber: '',
      address: 'Main Store Warehouse & Distribution Hub',
      mobileNumber: '',
      email: '',
      website: '',
      bankDetails: 'Bank Details: State Bank of India\nA/C No: 123456789\nIFSC Code: SBIN0001234',
      upiNumber: '',
      companyLogo: null,
      signature: null,
      createdAt: '',
      updatedAt: ''
    };

    const payload: DocumentData = {
      docType,
      number: docNumber,
      date: docDate,
      salesPerson,
      status,
      customerName,
      customerGst,
      customerPhone,
      customerState,
      customerCity,
      billingAddress,
      shippingAddress,
      subTotal: derivedTotals.subTotal,
      taxInclusive,
      taxAmount: derivedTotals.taxAmount,
      rounding: derivedTotals.rounding,
      grandTotal: derivedTotals.grandTotal,
      amountInWords: derivedTotals.amountInWords,
      items
    };

    generateQuotationPdf(payload, fallbackCompany, action);
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-400 animate-pulse">
        Sourcing core tables and generating workspace context...
      </div>
    );
  }

  return (
    <div className="space-y-6" id="document-editor-interface" onKeyDown={(e) => {
      // Prevent backspace or arrow mishaps at global levels
    }}>
      
      {/* Upper Navigation Rail */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div className="flex items-center gap-3">
          <button 
            onClick={onBack} 
            className="p-1 px-2 hover:bg-slate-50 border border-slate-200 text-slate-600 rounded transition flex items-center gap-1 cursor-pointer text-xs font-semibold"
          >
            <ArrowLeft className="h-4.5 w-4.5" />
            Back to pipeline
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-950 flex items-center gap-2">
              {docId ? `Edit ${docType}` : `Create New ${docType}`}
              <span className="text-xs font-mono font-medium text-slate-400">({docNumber})</span>
            </h1>
          </div>
        </div>

        {/* Floating actions */}
        <div className="flex flex-wrap gap-2">
          {docId === null && (
            <button
              type="button"
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-800 border border-rose-100 font-bold rounded text-xs hover:bg-rose-100 transition active:scale-95 cursor-pointer"
              title="Discard unsaved draft"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-600" />
              Discard
            </button>
          )}

          {docId !== null && (
            <>
              <button
                onClick={handleDuplicate}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-700 font-medium rounded text-xs hover:bg-slate-50 transition active:scale-95 cursor-pointer"
                title="Create draft duplicate"
              >
                <Copy className="h-3.5 w-3.5" />
                Duplicate
              </button>

              {docType === 'QUOTATION' && status !== 'CONVERTED' && (
                <button
                  onClick={handleConvert}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-100 font-medium rounded text-xs hover:bg-emerald-100 transition active:scale-95 cursor-pointer"
                  title="Generate Invoice from Quote"
                >
                  <FileText className="h-3.5 w-3.5 text-emerald-600" />
                  Bill GST Invoice
                </button>
              )}

              <button
                onClick={handleDeleteDocClick}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-800 border border-rose-100 font-bold rounded text-xs hover:bg-rose-100 transition active:scale-95 cursor-pointer"
                title="Delete this document permanently"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                Delete
              </button>
            </>
          )}

          <button
            onClick={() => triggerPdf('print')}
            className="flex items-center gap-1 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded text-xs font-semibold text-slate-700 transition active:scale-95 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-indigo-500" />
            Print Quote
          </button>

          <button
            onClick={() => triggerPdf('download')}
            className="flex items-center gap-1 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded text-xs font-semibold text-slate-700 transition active:scale-95 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-blue-600" />
            Download PDF
          </button>

          <button
            onClick={() => handleSaveDoc('DRAFT')}
            disabled={saving}
            className="px-4 py-1.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded text-xs font-bold transition active:scale-95 cursor-pointer"
          >
            Save as Draft
          </button>

          <button
            onClick={() => handleSaveDoc('SAVED')}
            disabled={saving}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded text-xs shadow-sm active:scale-95 transition cursor-pointer"
          >
            Lock & Save
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100 flex items-center gap-3 text-sm animate-fade-in">
          <Check className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-rose-50 text-rose-800 rounded-xl border border-rose-100 flex items-center gap-3 text-sm animate-fade-in">
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Editor Main Canvas layout splits */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Header fields: Bill, Ship, and Metadata details (2 cols width) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 space-y-4">
            <h2 className="text-xs font-bold font-mono tracking-wider text-slate-400 uppercase flex items-center gap-1.5 pb-2 border-b border-slate-50">
              <Building className="h-4 w-4 text-slate-400" />
              Customer Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Load Client Profile:</label>
                <select
                  value={selectedCustomerId}
                  onChange={handleCustomerSelect}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                >
                  <option value="">-- Manual customer entry --</option>
                  {customersList.map(c => (
                    <option key={c.id} value={String(c.id)}>{c.name} {c.city ? `(${c.city})` : ''}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Buyer/Firm Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter business firm name"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">GST Identification (GSTIN)</label>
                <input
                  type="text"
                  value={customerGst}
                  onChange={(e) => setCustomerGst(e.target.value)}
                  placeholder="Composition or Blank if unregistered"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Phone/Contact</label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Buyer's telephone coordinates"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">City / Municipality</label>
                <input
                  type="text"
                  value={customerCity}
                  onChange={(e) => setCustomerCity(e.target.value)}
                  placeholder="E.g., Chennai"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">State / Province</label>
                <input
                  type="text"
                  value={customerState}
                  onChange={(e) => setCustomerState(e.target.value)}
                  placeholder="E.g., Tamil Nadu"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Billing Address</label>
                <textarea
                  rows={2}
                  value={billingAddress}
                  onChange={(e) => setBillingAddress(e.target.value)}
                  placeholder="Enter explicit billing details..."
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Shipping Address / Delivery site</label>
                  <button
                    type="button"
                    onClick={() => setShippingAddress(billingAddress)}
                    className="text-[10px] font-semibold text-blue-600 hover:underline uppercase tracking-wider cursor-pointer"
                  >
                    Copy billing address
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="Enter delivery location coordinates..."
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                />
              </div>

            </div>
          </div>
        </div>

        {/* Global Metadata Column */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 space-y-4 h-full">
            <h2 className="text-xs font-bold font-mono tracking-wider text-slate-400 uppercase pb-2 border-b border-slate-50">
              Estimate Parameters
            </h2>

            <div className="space-y-3.5">
              
              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Document Classification</label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDocType('QUOTATION')}
                    className={`flex-1 py-1 px-3 border rounded text-xs font-bold transition active:scale-95 cursor-pointer ${
                      docType === 'QUOTATION' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Quotation
                  </button>
                  <button
                    type="button"
                    onClick={() => setDocType('INVOICE')}
                    className={`flex-1 py-1 px-3 border rounded text-xs font-bold transition active:scale-95 cursor-pointer ${
                      docType === 'INVOICE' ? 'bg-slate-950 text-white border-slate-950' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    GST Invoice
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Document Serial Number</label>
                <input
                  type="text"
                  value={docNumber}
                  onChange={(e) => setDocNumber(e.target.value)}
                  placeholder="Auto generated"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/10"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Issue Date</label>
                <input
                  type="date"
                  value={docDate}
                  onChange={(e) => setDocDate(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm font-mono focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-mono font-bold uppercase text-slate-400">Technical Sales Representative</label>
                <input
                  type="text"
                  value={salesPerson}
                  onChange={(e) => setSalesPerson(e.target.value)}
                  placeholder="Sales clerk name"
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none"
                />
              </div>

              <div className="space-y-1 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-800">Tax inclusive calculations</label>
                    <p className="text-[10px] text-slate-400 font-medium">Auto-backcalculate GST values inside rates</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={taxInclusive}
                    onChange={(e) => setTaxInclusive(e.target.checked)}
                    className="h-4 w-4 text-blue-600 rounded bg-slate-100 border-slate-300 focus:ring-blue-500 cursor-pointer"
                  />
                </div>
              </div>

            </div>
          </div>
        </div>

      </div>

      {/* ITEMS TABLE GRID (Span 3 cols width) */}
      <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-50 pb-3">
          <h2 className="text-xs font-bold font-mono tracking-wider text-slate-400 uppercase">
            Billable Line Items
          </h2>
          <button
            type="button"
            onClick={handleAddNewRow}
            className="flex items-center gap-1 py-1 px-3 border border-slate-250 text-slate-700 font-bold hover:bg-slate-50 rounded text-xs cursor-pointer active:scale-95 transition"
          >
            <Plus className="h-4 w-4 text-blue-600" />
            Insert Item Line
          </button>
        </div>

        {/* Scrollable table container */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse" id="line-items-editing-grid" style={{ minWidth: "850px" }}>
            <thead>
              <tr className="border-b border-slate-100 text-xs font-mono font-bold tracking-wider text-slate-400 uppercase bg-slate-50/50">
                <th className="py-2.5 px-2 w-12 text-center">S.No</th>
                <th className="py-2.5 px-3 w-72">Search & Auto-find Product Catalogue</th>
                <th className="py-2.5 px-3">Custom Details / Specifications</th>
                <th className="py-2.5 px-2 w-20 text-right">Quantity</th>
                <th className="py-2.5 px-3 w-28 text-right">Unit Rate (₹)</th>
                <th className="py-2.5 px-2 w-20 text-right">Discount %</th>
                <th className="py-2.5 px-3 w-32 text-right">Net Amount (₹)</th>
                <th className="py-2.5 px-2 w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150">
              {items.map((item, idx) => (
                <tr key={idx} className="hover:bg-slate-50/30 transition group">
                  {/* SNo */}
                  <td className="py-3 px-2 text-center text-xs font-mono text-slate-400">
                    {idx + 1}
                  </td>

                  {/* Autocomplete Search input */}
                  <td className="py-5 px-3 relative">
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={item.productName}
                        onChange={(e) => {
                          handleItemFieldChange(idx, 'productName', e.target.value);
                          setSearchQuery(e.target.value);
                          setFocusedItemIndex(idx);
                        }}
                        onFocus={() => {
                          setFocusedItemIndex(idx);
                          setSearchQuery(item.productName);
                        }}
                        onKeyDown={(e) => handleKeyDown(e, idx)}
                        className="w-full px-4 py-2.5 border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 rounded-xl text-sm bg-white text-slate-800 font-semibold transition-all shadow-sm"
                        placeholder="Type to search database (or enter manual item)..."
                      />
                      
                      {/* Autocomplete absolute flybox */}
                      {focusedItemIndex === idx && productSuggestions.length > 0 && (
                        <div 
                          ref={dropdownRef}
                          className="absolute left-0 top-full mt-2 w-[420px] sm:w-[500px] md:w-[580px] bg-white border border-slate-200/80 rounded-xl shadow-2xl z-50 max-h-72 overflow-y-auto divide-y divide-slate-100 font-sans"
                          style={{ minWidth: "320px" }}
                        >
                          {/* Dropdown label/helper */}
                          <div className="px-3 bg-slate-50 text-[10px] font-bold text-slate-400 tracking-wider uppercase flex justify-between items-center py-1.5 font-mono select-none border-b border-slate-100 sticky top-0 bg-white/95 backdrop-blur">
                            <span>Catalog Matches Found</span>
                            <span className="text-[9px] text-slate-400 font-normal normal-case">Use ↑ ↓ & Enter keys to select</span>
                          </div>
                          
                          {productSuggestions.map((product, sIdx) => (
                            <div
                              key={product.id}
                              onClick={() => {
                                handleProductSelect(idx, product);
                              }}
                              className={`px-4 py-3 hover:bg-blue-50/80 cursor-pointer text-xs flex justify-between gap-4 items-center transition-colors ${
                                suggestionSelectedIndex === sIdx ? 'bg-blue-50/90 border-l-2 border-blue-600' : 'border-l-2 border-transparent'
                              }`}
                            >
                              <div className="flex-1 min-w-0">
                                <span className="font-semibold text-slate-800 text-sm block truncate pr-2" title={product.name}>
                                  {product.name}
                                </span>
                                <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-slate-500 font-medium font-mono">
                                  <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-md text-[10px] font-sans font-bold uppercase tracking-wider">
                                    {product.category || 'General'}
                                  </span>
                                  {product.sku && (
                                    <span className="text-slate-400">SKU: {product.sku}</span>
                                  )}
                                  {product.unit && (
                                    <span className="text-slate-400 text-[10px] bg-slate-50 border border-slate-100 px-1 py-0.2 rounded">Unit: {product.unit}</span>
                                  )}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <span className="font-mono font-extrabold text-blue-600 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-lg text-xs block shadow-sm">
                                  ₹{parseFloat(product.rate || '0').toFixed(2)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </td>

                  {/* Description / Custom Specs */}
                  <td className="py-5 px-3">
                    <input
                      type="text"
                      value={item.description || ''}
                      onChange={(e) => handleItemFieldChange(idx, 'description', e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 rounded-xl text-sm bg-white text-slate-800 transition-all shadow-sm"
                      placeholder="Custom specifications write-in..."
                    />
                  </td>

                  {/* Quantity */}
                  <td className="py-5 px-2">
                    <input
                      type="number"
                      step="any"
                      required
                      value={item.quantity}
                      onChange={(e) => handleItemFieldChange(idx, 'quantity', e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 rounded-xl text-sm text-right bg-white text-slate-800 transition-all font-mono shadow-sm"
                      placeholder="1"
                    />
                  </td>

                  {/* Unit Rate */}
                  <td className="py-5 px-3">
                    <input
                      type="number"
                      step="any"
                      required
                      value={item.rate}
                      onChange={(e) => handleItemFieldChange(idx, 'rate', e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 rounded-xl text-sm text-right bg-white text-slate-800 transition-all font-mono shadow-sm"
                      placeholder="0.00"
                    />
                  </td>

                  {/* Discount */}
                  <td className="py-5 px-2">
                    <input
                      type="number"
                      step="any"
                      required
                      value={item.discountPercent}
                      onChange={(e) => handleItemFieldChange(idx, 'discountPercent', e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-200 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 rounded-xl text-sm text-right bg-white text-slate-800 transition-all font-mono shadow-sm"
                      placeholder="0"
                    />
                  </td>

                  {/* Net Amount with manual editing toggle indicator */}
                  <td className="py-5 px-3 relative">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="any"
                        required
                        value={item.amount}
                        onChange={(e) => handleItemFieldChange(idx, 'amount', e.target.value)}
                        className={`w-full px-4 py-2.5 border focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 rounded-xl text-sm text-right bg-white text-slate-800 transition-all font-mono shadow-sm ${
                          item.isAmountOverridden ? 'bg-amber-50/50 border-amber-305 font-bold text-amber-900' : 'border-slate-200'
                        }`}
                        placeholder="0.00"
                      />
                      {item.isAmountOverridden && (
                        <button
                          type="button"
                          onClick={() => handleRecalculateRow(idx)}
                          className="p-1 px-1.5 text-[10px] text-amber-700 bg-amber-100 hover:bg-amber-200 rounded-lg font-bold shrink-0 transition"
                          title="Recalculate automatically"
                        >
                          <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin-reverse" />
                        </button>
                      )}
                    </div>
                  </td>

                  {/* Delete row */}
                  <td className="py-5 px-2 text-center text-slate-400">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(idx)}
                      title={items.length === 1 ? "Clear this line item's values" : "Delete this line item"}
                      className="p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 rounded-xl transition cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Dynamic lower calculations segment */}
        <div className="border-t border-slate-100 pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            
            {/* Left Terms list details */}
            <div className="rounded-xl border border-slate-100 p-4 bg-slate-50 text-[11px] text-slate-500 space-y-1.5 leading-relaxed">
              <span className="font-bold text-slate-700 font-mono text-[10px] uppercase tracking-wider block">Standard GST Framework Terms:</span>
              <p>1. Values are represented in Indian National Rupees (INR).</p>
              <p>2. Calculated taxes represent an 18% integrated or central tax aggregate (CGST + SGST).</p>
              <p>3. Rounding adjustments are compiled automatically to round prices to the nearest complete rupee.</p>
              <p>4. Manual overrides will bypass standard arithmetic. Choose recalculate above if incorrect results occur.</p>
            </div>

            {/* Right-aligned financials list summary details */}
            <div className="bg-slate-50/60 rounded-xl p-5 border border-slate-100 space-y-3 font-sans max-w-sm ml-auto w-full text-slate-700">
              
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Lines Subtotal:</span>
                <span className="font-mono font-medium">₹{parseFloat(derivedTotals.subTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
              </div>

              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Tax inclusive GST (18.00%):</span>
                <span className="font-mono font-medium text-slate-600">
                  {taxInclusive ? 'Included ' : 'Extra '}
                  ₹{parseFloat(derivedTotals.taxAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Rounding adjustments:</span>
                <span className="font-mono">₹{parseFloat(derivedTotals.rounding).toFixed(2)}</span>
              </div>

              <div className="border-t border-slate-100 pt-2.5 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-900">Final Grand Total:</span>
                <span className="font-mono font-extrabold text-blue-600 text-sm">
                  ₹{parseFloat(derivedTotals.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="text-[10px] text-slate-400 leading-normal italic text-right border-t border-slate-100 pt-2 block">
                {derivedTotals.amountInWords}
              </div>

            </div>

          </div>
        </div>

      </div>

      {/* Polish and Secure Safety Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleConfirmDelete}
        documentNumber={docNumber}
        documentType={docType}
        customerName={customerName}
        isDeleting={saving}
      />
    </div>
  );
}
