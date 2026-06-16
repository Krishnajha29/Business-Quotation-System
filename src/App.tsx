import React, { useState, useEffect } from 'react';
import { 
  onAuthStateChanged, signInWithPopup, signOut, User as FirebaseUser 
} from 'firebase/auth';
import { auth, googleAuthProvider } from './lib/firebase.ts';
import { 
  Building2, Users, ShoppingBag, FileDiff, Settings, LogOut, 
  HelpCircle, Menu, X, CheckSquare, HeartHandshake, Database, ChevronRight,
  AlertCircle, ExternalLink 
} from 'lucide-react';

import Dashboard from './components/Dashboard.tsx';
import CompanySettings from './components/CompanySettings.tsx';
import CustomersList from './components/CustomersList.tsx';
import ProductsList from './components/ProductsList.tsx';
import DocumentEditor from './components/DocumentEditor.tsx';

type TabType = 'DASHBOARD' | 'CREATOR' | 'CUSTOMERS' | 'PRODUCTS' | 'SETTINGS';

export default function App() {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authToken, setAuthToken] = useState<string>('');
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('DASHBOARD');
  const [authError, setAuthError] = useState<{ code?: string; message: string } | null>(null);
  
  // Custom document editor routing parameters
  const [editingDocId, setEditingDocId] = useState<number | null>(null);
  const [editorInitialDocType, setEditorInitialDocType] = useState<'QUOTATION' | 'INVOICE'>('QUOTATION');

  // Mobile menu parameters
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);

  // Authenticate & register with backend on state shifts
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthLoading(true);
      if (user) {
        setCurrentUser(user);
        setAuthError(null);
        try {
          // Retrieve standard bearer idToken
          const token = await user.getIdToken();
          setAuthToken(token);

          // Sync authenticated session with back-end database immediately
          setCloudSyncing(true);
          const syncRes = await fetch('/api/auth/sync', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
          if (!syncRes.ok) {
            console.error("Backend user indexing rejected. Verify relational schema.");
          }
        } catch (err) {
          console.error("Auth sync error:", err);
        } finally {
          setCloudSyncing(false);
        }
      } else {
        setCurrentUser(null);
        setAuthToken('');
      }
      setAuthLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    try {
      setAuthLoading(true);
      setAuthError(null);
      await signInWithPopup(auth, googleAuthProvider);
    } catch (err: any) {
      console.error("Google authentication process failed:", err);
      const code = err?.code || 'auth/unknown';
      let message = err?.message || 'Verification rejected. Please re-try login.';
      if (code === 'auth/unauthorized-domain') {
        message = 'Google requires you to register this Vercel domain in your Firebase Console. By security default, Google Sign-In popups are locked down to secure origins.';
      } else if (code === 'auth/popup-blocked') {
        message = 'Browser popups were blocked. Please enable popups/redirects in your browser address bar next to the URL and click login again.';
      }
      setAuthError({ code, message });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogOut = async () => {
    if (confirm("Sign out of current hardwares management terminal?")) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${authToken}`
          }
        });
      } catch (err) {
        console.error("Failed to post logout activity log:", err);
      }
      await signOut(auth);
      setEditingDocId(null);
      setActiveTab('DASHBOARD');
    }
  };

  // Quick navigation pipelines
  const triggerCreateDoc = (type: 'QUOTATION' | 'INVOICE') => {
    setEditingDocId(null);
    setEditorInitialDocType(type);
    setActiveTab('CREATOR');
  };

  const triggerEditDoc = (id: number) => {
    setEditingDocId(id);
    setActiveTab('CREATOR');
  };

  // Authenticating frame
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center font-sans space-y-4">
        <div className="relative flex justify-center items-center">
          <div className="h-10 w-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <Database className="absolute h-4 w-4 text-blue-400" />
        </div>
        <p className="text-slate-400 text-xs font-mono tracking-widest uppercase">Connecting Cloud SQL Pipeline...</p>
      </div>
    );
  }

  // Visual Login Card
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 relative flex items-center justify-center p-4 overflow-hidden font-sans">
        {/* Abstract background shapes */}
        <div className="absolute top-[-20%] left-[-10%] h-[35rem] w-[35rem] bg-blue-600/10 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-20%] right-[-10%] h-[35rem] w-[35rem] bg-slate-900/40 rounded-full blur-3xl"></div>

        <div className="relative max-w-sm w-full bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 text-center space-y-6">
          <div className="space-y-3">
            <div className="mx-auto h-12 w-12 bg-blue-600/10 border border-blue-500/20 rounded-xl flex items-center justify-center text-blue-400">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">Hira Hardware</h1>
              <p className="text-xs text-slate-400 mt-1">Hardware & Sanitary GST Quotation Console</p>
            </div>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 p-4 text-left space-y-3 transition-all duration-250 animate-fadeIn">
              <div className="flex items-start gap-2 text-rose-400">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold text-xs">Sign-In Failed</p>
                  <p className="text-[10px] text-rose-300/80 font-mono">[{authError.code}]</p>
                </div>
              </div>

              <p className="text-xs text-rose-200/90 leading-relaxed font-sans">
                {authError.message}
              </p>

              {authError.code === 'auth/unauthorized-domain' && (
                <div className="pt-2 border-t border-rose-500/10 space-y-2 font-sans text-slate-300">
                  <p className="text-[11px] font-bold text-white flex items-center gap-1">
                    <span>⚡ Quick 1-Minute Fix:</span>
                  </p>
                  <ol className="text-[11px] list-decimal list-inside space-y-1 text-slate-400">
                    <li>Open parent project <a href="https://console.firebase.google.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 underline inline-flex items-center gap-0.5 font-semibold hover:text-blue-300">Firebase Console <ExternalLink className="h-3 w-3" /></a></li>
                    <li>Choose your current app's Firebase project.</li>
                    <li>In LHS navigation menu, click <strong className="text-slate-300">Authentication</strong>.</li>
                    <li>Click the <strong className="text-slate-300">Settings</strong> tab on the top-bar.</li>
                    <li>Click <strong className="text-slate-300">Authorized domains</strong> in left sub-menu.</li>
                    <li>Press <strong className="text-white bg-blue-600 px-1 py-0.5 rounded text-[9px]">Add domain</strong> and paste exactly:</li>
                    <li className="mt-1 bg-slate-950 p-2 rounded text-blue-300 font-mono text-center text-xs select-all border border-slate-800 font-bold block">
                      hirahardware.vercel.app
                    </li>
                  </ol>
                  <p className="text-[10px] text-slate-400 italic">
                    Once added, refresh your Vercel deployment and google sign-in will authenticate successfully!
                  </p>
                </div>
              )}

              <button 
                onClick={() => setAuthError(null)}
                className="w-full text-center text-[10px] text-slate-400 hover:text-white uppercase tracking-wider font-bold py-1 border border-slate-800 hover:bg-slate-850 rounded-lg cursor-pointer transition"
              >
                Dismiss Error & Try Again
              </button>
            </div>
          )}

          <div className="rounded-xl bg-slate-950/60 p-4 border border-slate-850 text-left text-xs text-slate-300 space-y-2 font-mono">
            <div className="flex items-center gap-1.5 text-blue-400 font-bold">
              <CheckSquare className="h-4 w-4 shrink-0" />
              <span>Full-Stack Ready:</span>
            </div>
            <p>• Fast search for 500+ items</p>
            <p>• Autocomplete dropdown entry</p>
            <p>• PDF multi-page tax quotation print</p>
            <p>• persistent Cloud SQL storage</p>
          </div>

          <button
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-white hover:bg-slate-50 text-slate-900 font-semibold rounded-xl text-sm transition active:scale-95 shadow-lg shadow-white/5 cursor-pointer"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24">
              <path fill="#EA4335" d="M12.24 10.285V14.4h6.887c-.275 1.565-1.88 4.604-6.887 4.604-4.33 0-7.859-3.578-7.859-8s3.53-8 7.859-8c2.46 0 4.105 1.025 5.047 1.926l3.258-3.133C18.423 2.152 15.608 1 12.24 1 5.92 1 1 5.92 1 12.24s4.92 11.24 11.24 11.24c6.6 0 11-4.64 11-11.24 0-.756-.08-1.333-.26-1.955h-10.74z" />
            </svg>
            Sign In with Google ID
          </button>

          <p className="text-[10px] text-slate-500 font-mono">Managed under secure development sandboxes.</p>
        </div>
      </div>
    );
  }

  // Dashboard Frame Layout
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row font-sans text-[#1E293B]">
      
      {/* 1. SIDEBAR NAVIGATION - DESKTOP RAIL */}
      <aside className="hidden md:flex w-64 bg-[#0F172A] text-slate-300 shrink-0 flex-col border-r border-slate-800">
        
        {/* Brand */}
        <div className="p-6 border-b border-slate-900 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600 text-white rounded shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-white tracking-tight text-sm truncate leading-none uppercase">Hira Hardware</h2>
              <span className="text-[10px] text-slate-400 font-mono mt-1 block">Hardware & Sanitary</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-2 bg-slate-900/60 rounded border border-slate-800 text-[10px] text-blue-400 font-mono">
            <Database className="h-3.5 w-3.5 shrink-0" />
            <span>Cloud SQL Active</span>
          </div>
        </div>

        {/* Tab Items */}
        <nav className="flex-1 py-4 space-y-0.5">
          <button
            onClick={() => { setActiveTab('DASHBOARD'); setEditingDocId(null); }}
            className={`w-full flex items-center gap-3 px-6 py-3 text-sm font-medium transition-colors cursor-pointer text-left border-l-4 ${
              activeTab === 'DASHBOARD'
                ? 'bg-[#1E293B] text-white border-blue-600 font-semibold'
                : 'border-transparent hover:bg-[#1E293B]/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <CheckSquare className="h-4.5 w-4.5 shrink-0" />
            Overview Dashboard
          </button>

          <button
            onClick={() => triggerCreateDoc('QUOTATION')}
            className={`w-full flex items-center gap-3 px-6 py-3 text-sm font-medium transition-colors cursor-pointer text-left border-l-4 ${
              activeTab === 'CREATOR'
                ? 'bg-[#1E293B] text-white border-blue-600 font-semibold'
                : 'border-transparent hover:bg-[#1E293B]/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileDiff className="h-4.5 w-4.5 shrink-0" />
            Document Builder
          </button>

          <button
            onClick={() => { setActiveTab('CUSTOMERS'); setEditingDocId(null); }}
            className={`w-full flex items-center gap-3 px-6 py-3 text-sm font-medium transition-colors cursor-pointer text-left border-l-4 ${
              activeTab === 'CUSTOMERS'
                ? 'bg-[#1E293B] text-white border-blue-600 font-semibold'
                : 'border-transparent hover:bg-[#1E293B]/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Users className="h-4.5 w-4.5 shrink-0" />
            Customer Profiles
          </button>

          <button
            onClick={() => { setActiveTab('PRODUCTS'); setEditingDocId(null); }}
            className={`w-full flex items-center gap-3 px-6 py-3 text-sm font-medium transition-colors cursor-pointer text-left border-l-4 ${
              activeTab === 'PRODUCTS'
                ? 'bg-[#1E293B] text-white border-blue-600 font-semibold'
                : 'border-transparent hover:bg-[#1E293B]/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShoppingBag className="h-4.5 w-4.5 shrink-0" />
            Product Catalogue
          </button>

          <button
            onClick={() => { setActiveTab('SETTINGS'); setEditingDocId(null); }}
            className={`w-full flex items-center gap-3 px-6 py-3 text-sm font-medium transition-colors cursor-pointer text-left border-l-4 ${
              activeTab === 'SETTINGS'
                ? 'bg-[#1E293B] text-white border-blue-600 font-semibold'
                : 'border-transparent hover:bg-[#1E293B]/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Settings className="h-4.5 w-4.5 shrink-0" />
            Branding Settings
          </button>
        </nav>

        {/* User Log-out Block */}
        <div className="p-4 border-t border-slate-900 space-y-3">
          <div className="flex items-center gap-2.5 px-2">
            {currentUser.photoURL ? (
              <img src={currentUser.photoURL} alt="pfp" className="h-7 w-7 rounded-full border border-slate-800" referrerPolicy="no-referrer" />
            ) : (
              <div className="h-7 w-7 rounded-full bg-slate-800 flex items-center justify-center font-bold text-white text-[11px] font-mono shrink-0">G</div>
            )}
            <div className="min-w-0">
              <p className="text-xs text-white truncate font-semibold leading-normal">{currentUser.displayName || 'Hardware Manager'}</p>
              <p className="text-[10px] text-slate-500 truncate font-mono">{currentUser.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogOut}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-mono font-bold text-slate-400 hover:text-white rounded-lg hover:bg-slate-900 transition-colors cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Disconnect Console
          </button>
        </div>

      </aside>

      {/* 2. COLLAPSIBLE DRAWER - MOBILE NAVIGATION */}
      <div className="md:hidden bg-[#0F172A] text-slate-300 px-4 py-3 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-blue-500" />
          <h2 className="font-bold text-white tracking-tight text-sm">Enterprise System</h2>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-1.5 hover:bg-slate-900 rounded text-slate-400 hover:text-white transition"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <aside className="md:hidden bg-[#0F172A] text-slate-300 flex flex-col border-b border-slate-800 p-4 space-y-4 animate-scale-up">
          <nav className="space-y-1">
            <button
              onClick={() => { setActiveTab('DASHBOARD'); setEditingDocId(null); setMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-sm font-semibold rounded-lg transition-colors text-left ${activeTab === 'DASHBOARD' ? 'bg-[#1E293B] text-white border-l-4 border-blue-600' : 'text-slate-400'}`}
            >
              Overview Dashboard
            </button>
            <button
              onClick={() => { triggerCreateDoc('QUOTATION'); setMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-sm font-semibold rounded-lg transition-colors text-left ${activeTab === 'CREATOR' ? 'bg-[#1E293B] text-white border-l-4 border-blue-600' : 'text-slate-400'}`}
            >
              Document Builder
            </button>
            <button
              onClick={() => { setActiveTab('CUSTOMERS'); setEditingDocId(null); setMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-sm font-semibold rounded-lg transition-colors text-left ${activeTab === 'CUSTOMERS' ? 'bg-[#1E293B] text-white border-l-4 border-blue-600' : 'text-slate-400'}`}
            >
              Customer Profiles
            </button>
            <button
              onClick={() => { setActiveTab('PRODUCTS'); setEditingDocId(null); setMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-sm font-semibold rounded-lg transition-colors text-left ${activeTab === 'PRODUCTS' ? 'bg-[#1E293B] text-white border-l-4 border-blue-600' : 'text-slate-400'}`}
            >
              Product Catalogue
            </button>
            <button
              onClick={() => { setActiveTab('SETTINGS'); setEditingDocId(null); setMobileMenuOpen(false); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-sm font-semibold rounded-lg transition-colors text-left ${activeTab === 'SETTINGS' ? 'bg-[#1E293B] text-white border-l-4 border-blue-600' : 'text-slate-400'}`}
            >
              Branding Settings
            </button>
          </nav>
          <div className="border-t border-slate-900 pt-3 flex justify-between items-center text-xs text-slate-500 font-mono">
            <span>{currentUser.email}</span>
            <button onClick={handleLogOut} className="text-red-400 font-bold">Disconnect</button>
          </div>
        </aside>
      )}

      {/* 3. MAIN WORKSPACE VIEW CANVASES */}
      <main className="flex-1 overflow-y-auto p-4 md:p-8" id="master-application-main-view">
        {activeTab === 'DASHBOARD' && (
          <Dashboard 
            currentUserId={currentUser.uid} 
            authToken={authToken} 
            onCreateNew={triggerCreateDoc} 
            onEditDoc={triggerEditDoc} 
          />
        )}

        {activeTab === 'CREATOR' && (
          <DocumentEditor 
            authToken={authToken} 
            docId={editingDocId} 
            initialDocType={editorInitialDocType}
            onBack={() => { setActiveTab('DASHBOARD'); setEditingDocId(null); }}
          />
        )}

        {activeTab === 'CUSTOMERS' && (
          <CustomersList 
            authToken={authToken} 
          />
        )}

        {activeTab === 'PRODUCTS' && (
          <ProductsList 
            authToken={authToken} 
            userEmail={currentUser?.email || ''}
          />
        )}

        {activeTab === 'SETTINGS' && (
          <CompanySettings 
            authToken={authToken} 
          />
        )}
      </main>

    </div>
  );
}
