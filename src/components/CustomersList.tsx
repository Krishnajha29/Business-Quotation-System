import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, Search, X, Check, User, AlertCircle, MapPin, Phone } from 'lucide-react';
import { CustomerData } from '../types.ts';

interface CustomersListProps {
  authToken: string;
}

export default function CustomersList({ authToken }: CustomersListProps) {
  const [customers, setCustomers] = useState<CustomerData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [errorStr, setErrorStr] = useState<string | null>(null);

  // Editor Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerData | null>(null);
  
  // Form fields
  const [name, setName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [billingAddress, setBillingAddress] = useState('');

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setErrorStr(null);
      const res = await fetch('/api/customers', {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (!res.ok) throw new Error('Failed to retrieve customer profiles from SQL');
      const data = await res.json();
      setCustomers(data);
    } catch (err: any) {
      console.error(err);
      setErrorStr(err.message || 'Database connection error.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      fetchCustomers();
    }
  }, [authToken]);

  const openAddModal = () => {
    setEditingCustomer(null);
    setName('');
    setGstNumber('');
    setAddress('');
    setPhone('');
    setState('');
    setCity('');
    setShippingAddress('');
    setBillingAddress('');
    setErrorStr(null);
    setModalOpen(true);
  };

  const openEditModal = (c: CustomerData) => {
    setEditingCustomer(c);
    setName(c.name);
    setGstNumber(c.gstNumber || '');
    setAddress(c.address || '');
    setPhone(c.phone || '');
    setState(c.state || '');
    setCity(c.city || '');
    setShippingAddress(c.shippingAddress || '');
    setBillingAddress(c.billingAddress || '');
    setErrorStr(null);
    setModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to remove this customer record?")) return;
    try {
      setErrorStr(null);
      const res = await fetch(`/api/customers/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (!res.ok) throw new Error('Deletion request rejected.');
      setCustomers(prev => prev.filter(c => c.id !== id));
    } catch (err: any) {
      console.error(err);
      setErrorStr(err.message || 'Failed to delete customer.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      setErrorStr(null);
      const payload: CustomerData = {
        name,
        gstNumber: gstNumber || null,
        address: address || null,
        phone: phone || null,
        state: state || null,
        city: city || null,
        shippingAddress: shippingAddress || address || null,
        billingAddress: billingAddress || address || null
      };

      let res;
      if (editingCustomer) {
        res = await fetch(`/api/customers/${editingCustomer.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          body: JSON.stringify(payload)
        });
      } else {
        res = await fetch('/api/customers', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          body: JSON.stringify(payload)
        });
      }

      if (!res.ok) throw new Error('Database transaction failed.');

      setModalOpen(false);
      fetchCustomers();
    } catch (err: any) {
      console.error(err);
      setErrorStr(err.message || 'Failed to save customer.');
    }
  };

  // Helper to copy billing info to shipping info instantly
  const copyBillingToShipping = () => {
    setShippingAddress(billingAddress || address);
  };

  const filteredCustomers = customers.filter(c => {
    return (
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.gstNumber || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.phone || '').includes(searchTerm) ||
      (c.city || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  return (
    <div className="space-y-6" id="customers-list-module">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h1 className="text-xl font-bold text-slate-950">Customer Profiles</h1>
          <p className="text-xs text-slate-500">Edit trade directories, GSTIN references, and logistics targets.</p>
        </div>
        <button
          onClick={openAddModal}
          className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition active:scale-95 shadow-sm shadow-blue-100"
        >
          <Plus className="h-4 w-4" />
          Add Customer Profile
        </button>
      </div>

      {errorStr && (
        <div className="p-4 bg-rose-50 text-rose-800 rounded-xl border border-rose-100 flex items-center gap-3 text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{errorStr}</span>
        </div>
      )}

      {/* Search filtration header */}
      <div className="flex items-center bg-white border border-slate-150 rounded-xl p-3 shadow-sm max-w-sm">
        <Search className="h-4 w-4 text-slate-400 mr-2 shrink-0" />
        <input 
          type="text"
          placeholder="Filter customers by name, phone or GST..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full text-sm bg-transparent focus:outline-none focus:ring-0 text-slate-700"
        />
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400 animate-pulse">
          Querying customer registry...
        </div>
      ) : filteredCustomers.length === 0 ? (
        <div className="py-12 border border-dashed border-slate-200 rounded-xl text-center space-y-2 bg-white">
          <p className="text-sm text-slate-400">No matching customer registries found.</p>
          <button onClick={openAddModal} className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer">
            Register your first business customer
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" id="customers-cards-grid">
          {filteredCustomers.map(c => (
            <div key={c.id} className="bg-white border border-slate-100 rounded-xl p-5 shadow-sm space-y-4 hover:border-slate-200 transition relative group">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-slate-50 text-slate-600 rounded-lg">
                    <User className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">{c.name}</h3>
                    <p className="text-[10px] text-slate-400 font-mono font-bold tracking-wider">{c.gstNumber ? `GST: ${c.gstNumber}` : 'Composition / Unregistered'}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 border-t border-slate-50 pt-3">
                <div className="flex items-center gap-1.5 font-mono text-slate-500">
                  <Phone className="h-3 w-3 shrink-0" />
                  <span>{c.phone || 'No Phone Registered'}</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <MapPin className="h-3 w-3 mt-0.5 text-slate-400 shrink-0" />
                  <span className="line-clamp-2">{c.address || 'No billing address provided'}</span>
                </div>
                {c.city && (
                  <p className="text-[10px] text-slate-500 pl-4.5">
                    {c.city}, {c.state}
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-50 pt-3">
                <button
                  onClick={() => openEditModal(c)}
                  className="p-1.5 border border-slate-150 rounded text-slate-600 hover:bg-slate-50 hover:text-blue-600 transition text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  Edit
                </button>
                <button
                  onClick={() => handleDelete(c.id!)}
                  className="p-1.5 border border-slate-150 rounded text-slate-600 hover:bg-red-50 hover:text-red-700 hover:border-red-100 transition text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Editor Modal Overlay */}
      {modalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-slate-100 animate-scale-up">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">{editingCustomer ? 'Update Client Record' : 'Register New Client'}</h3>
              <button onClick={() => setModalOpen(false)} className="p-1 hover:bg-slate-50 rounded">
                <X className="h-5 w-5 text-slate-400 hover:text-slate-600" />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-mono font-bold uppercase text-slate-400">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                    placeholder="Enter person/firm name"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono font-bold uppercase text-slate-400">GSTIN Reference</label>
                  <input
                    type="text"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                    placeholder="E.g., 22AAAAA0000A1Z5"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono font-bold uppercase text-slate-400">Mobile/Phone Number</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                    placeholder="Enter phone number"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-mono font-bold uppercase text-slate-400">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                      placeholder="City"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-mono font-bold uppercase text-slate-400">State</label>
                    <input
                      type="text"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                      placeholder="State (e.g. Delhi)"
                    />
                  </div>
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-mono font-bold uppercase text-slate-400">Base Account Address</label>
                  <textarea
                    rows={1.5}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                    placeholder="Enter global reference address..."
                  />
                </div>

                <div className="space-y-1 sm:col-span-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-mono font-bold uppercase text-slate-400">Billing Address</label>
                  </div>
                  <textarea
                    rows={1.5}
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                    placeholder="Leave empty to fallback to Base Address"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-mono font-bold uppercase text-slate-400">Shipping Address</label>
                    <button
                      type="button"
                      onClick={copyBillingToShipping}
                      className="text-[10px] font-bold text-blue-600 hover:underline uppercase tracking-wide cursor-pointer"
                    >
                      Same as Billing
                    </button>
                  </div>
                  <textarea
                    rows={1.5}
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
                    placeholder="Leave empty to fallback to Base Address"
                  />
                </div>

              </div>

              {/* Modal footer */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 rounded-lg text-sm text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg text-sm transition active:scale-95 cursor-pointer"
                >
                  {editingCustomer ? 'Update Record' : 'Create Record'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
