import React, { useState, useEffect } from 'react';
import { Save, Building, Phone, Mail, Globe, Heading, CreditCard, ChevronDown, Check, AlertCircle } from 'lucide-react';
import { CompanySettingsData } from '../types.ts';

interface CompanySettingsProps {
  authToken: string;
}

export default function CompanySettings({ authToken }: CompanySettingsProps) {
  const [settings, setSettings] = useState<CompanySettingsData>({
    companyName: '',
    gstNumber: '',
    address: '',
    mobileNumber: '',
    email: '',
    website: '',
    bankDetails: '',
    upiNumber: '',
    companyLogo: null,
    signature: null
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorStr, setErrorStr] = useState<string | null>(null);

  // Load current settings from database
  const loadSettings = async () => {
    try {
      setLoading(true);
      setErrorStr(null);
      const res = await fetch('/api/company-settings', {
        headers: {
          'Authorization': `Bearer ${authToken}`
        }
      });
      if (!res.ok) {
        throw new Error('Could not retrieve company profile information');
      }
      const data = await res.json();
      if (data) {
        setSettings({
          companyName: data.companyName || '',
          gstNumber: data.gstNumber || '',
          address: data.address || '',
          mobileNumber: data.mobileNumber || '',
          email: data.email || '',
          website: data.website || '',
          bankDetails: data.bankDetails || '',
          upiNumber: data.upiNumber || '',
          companyLogo: data.companyLogo,
          signature: data.signature
        });
      }
    } catch (err: any) {
      console.warn('Unable to load company settings:', err);
      setErrorStr('Profile records empty. Fill out and save below.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authToken) {
      loadSettings();
    }
  }, [authToken]);

  // Handle saving update
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setSuccess(false);
      setErrorStr(null);

      const res = await fetch('/api/company-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify(settings)
      });

      if (!res.ok) {
        throw new Error('Database write operation failed.');
      }

      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      console.error(err);
      setErrorStr(err.message || 'Saving failed.');
    } finally {
      setSaving(false);
    }
  };

  // Process file upload directly to Base64
  const handleFileChange = (field: 'companyLogo' | 'signature', file: File) => {
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      alert("Image is too large. Please select a file smaller than 2MB.");
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setSettings(prev => ({
        ...prev,
        [field]: reader.result as string
      }));
    };
    reader.readAsDataURL(file);
  };

  const clearImage = (field: 'companyLogo' | 'signature') => {
    setSettings(prev => ({
      ...prev,
      [field]: null
    }));
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-400 animate-pulse">
        Polling company configuration profile from database...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6" id="company-settings-form-wrapper">
      <div>
        <h1 className="text-xl font-bold text-slate-950">Company Profile & Branding</h1>
        <p className="text-xs text-slate-500">Configure tax parameters, visual identities, and signatures for generated prints.</p>
      </div>

      {success && (
        <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-100 flex items-center gap-3 text-sm animate-fade-in">
          <Check className="h-5 w-5 shrink-0" />
          <span>Profile configuration saved to Cloud SQL successfully!</span>
        </div>
      )}

      {errorStr && (
        <div className="p-4 bg-amber-50 text-amber-800 rounded-xl border border-amber-100 flex items-center gap-3 text-sm">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorStr}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-100 shadow-sm p-6 space-y-6">
        
        {/* Core details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">Company Name</label>
            <div className="relative">
              <Building className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                required
                placeholder="E.g., Supreme Sanitary Ware Co."
                value={settings.companyName || ''}
                onChange={(e) => setSettings({ ...settings, companyName: e.target.value })}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">GST Identification (GSTIN)</label>
            <div className="relative">
              <Heading className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Format: 22AAAAA0000A1Z5"
                value={settings.gstNumber || ''}
                onChange={(e) => setSettings({ ...settings, gstNumber: e.target.value })}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">Contact Number</label>
            <div className="relative">
              <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="E.g., +91 98765 43210"
                value={settings.mobileNumber || ''}
                onChange={(e) => setSettings({ ...settings, mobileNumber: e.target.value })}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                placeholder="E.g., billing@supremesanitary.com"
                value={settings.email || ''}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">Physical Address</label>
            <textarea
              rows={2}
              placeholder="Full shop/warehouse address for headers"
              value={settings.address || ''}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="w-full px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">Website Address</label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="E.g., www.supremesanitary.com"
                value={settings.website || ''}
                onChange={(e) => setSettings({ ...settings, website: e.target.value })}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">UPI Number / ID (Dynamic QR fallback)</label>
            <input
              type="text"
              placeholder="E.g., 9876543210@paytm"
              value={settings.upiNumber || ''}
              onChange={(e) => setSettings({ ...settings, upiNumber: e.target.value })}
              className="w-full px-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500"
            />
          </div>
        </div>

        {/* Bank Details section */}
        <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl space-y-3">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-slate-700" />
            <h3 className="text-xs font-bold font-mono uppercase tracking-wider text-slate-700">Bank Account Specifications</h3>
          </div>
          <p className="text-[11px] text-slate-400">Enter your official company bank parameters. This prints on the bottom-left column of estimate sheets.</p>
          <textarea
            rows={3}
            placeholder={`Bank Name: HDFC Bank Ltd\nAccount No: 50200012345678\nBranch: South Extension, Delhi\nIFSC Code: HDFC0001234`}
            value={settings.bankDetails || ''}
            onChange={(e) => setSettings({ ...settings, bankDetails: e.target.value })}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/10 focus:border-blue-500 font-mono text-xs"
          />
        </div>

        {/* Branding Images Upload */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          
          {/* Logo Field */}
          <div className="border border-slate-100 rounded-xl p-4 space-y-3 bg-white">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">Company Logo</label>
            <p className="text-[11px] text-slate-400">Recommended size: 450x180 px. PNG format preferred for transparencies.</p>
            {settings.companyLogo ? (
              <div className="relative border border-slate-200 rounded-lg p-3 bg-slate-50 flex flex-col items-center justify-center min-h-[140px] group">
                <img src={settings.companyLogo} alt="Logo preview" className="max-h-24 max-w-full object-contain" />
                <button
                  type="button"
                  onClick={() => clearImage('companyLogo')}
                  className="absolute right-2 top-2 px-2 py-1 bg-red-600 text-white rounded text-[10px] font-bold hover:bg-red-700 transition"
                >
                  Clear
                </button>
              </div>
            ) : (
              <div className="border border-dashed border-slate-200 rounded-lg min-h-[140px] flex flex-col items-center justify-center p-4 bg-slate-50 relative hover:bg-slate-100/50 transition cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files && handleFileChange('companyLogo', e.target.files[0])}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <span className="text-xs font-medium text-slate-500">Drag & Drop or Click to upload Logo</span>
                <span className="text-[10px] text-slate-400 mt-1">Maximum 2MB file limit</span>
              </div>
            )}
          </div>

          {/* Signature Field */}
          <div className="border border-slate-100 rounded-xl p-4 space-y-3 bg-white">
            <label className="text-xs font-mono font-bold uppercase text-slate-400">Authorized Signature</label>
            <p className="text-[11px] text-slate-400">Used inside invoice signature blocks. Black/Blue ink signature on white background.</p>
            {settings.signature ? (
              <div className="relative border border-slate-200 rounded-lg p-3 bg-slate-50 flex flex-col items-center justify-center min-h-[140px] group">
                <img src={settings.signature} alt="Signature preview" className="max-h-20 object-contain" />
                <button
                  type="button"
                  onClick={() => clearImage('signature')}
                  className="absolute right-2 top-2 px-2 py-1 bg-red-600 text-white rounded text-[10px] font-bold hover:bg-red-700 transition"
                >
                  Clear
                </button>
              </div>
            ) : (
              <div className="border border-dashed border-slate-200 rounded-lg min-h-[140px] flex flex-col items-center justify-center p-4 bg-slate-50 relative hover:bg-slate-100/50 transition cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => e.target.files && handleFileChange('signature', e.target.files[0])}
                  className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                />
                <span className="text-xs font-medium text-slate-500">Drag & Drop or Click to upload Signature</span>
                <span className="text-[10px] text-slate-400 mt-1">Maximum 2MB file limit</span>
              </div>
            )}
          </div>

        </div>

        {/* Submit */}
        <div className="flex justify-end pt-4 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition active:scale-95 disabled:opacity-50 text-sm cursor-pointer shadow-sm shadow-blue-100"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving changes...' : 'Save Profile Settings'}
          </button>
        </div>

      </form>
    </div>
  );
}
