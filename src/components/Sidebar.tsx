import React from 'react';
import { 
  ShoppingBag, 
  LayoutDashboard, 
  Package, 
  History, 
  Store, 
  Clock,
  Globe
} from 'lucide-react';
import { User } from 'firebase/auth';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  cashierName: string;
  setCashierName: (name: string) => void;
  user: User | null;
  onLogin: () => void;
  onLogout: () => void;
}

export default function Sidebar({ activeTab, setActiveTab, cashierName, setCashierName, user, onLogin, onLogout }: SidebarProps) {
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [tempName, setTempName] = React.useState(cashierName);
  const [currentTime, setCurrentTime] = React.useState(new Date());

  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const menuItems = [
    { id: 'cashier', label: 'Kasir (POS Tempel)', icon: ShoppingBag },
    { id: 'dashboard', label: 'Analitika & Laporan', icon: LayoutDashboard },
    { id: 'inventory', label: 'Kelola Produk', icon: Package },
    { id: 'history', label: 'Riwayat Penjualan', icon: History },
    { id: 'webhook', label: 'Integrasi Webhook', icon: Globe },
  ];

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (tempName.trim()) {
      setCashierName(tempName.trim());
      setIsEditingName(false);
    }
  };

  return (
    <aside className="w-full lg:w-72 bg-slate-900 text-white flex flex-col border-r border-slate-800 shrink-0">
      {/* Brand Header */}
      <div className="p-6 border-b border-slate-800 flex items-center gap-3">
        <div className="p-2.5 bg-indigo-600 rounded-xl shadow-md shadow-indigo-900/40">
          <Store className="h-6 w-6 text-white" />
        </div>
        <div>
          <h1 className="font-bold text-lg tracking-tight text-white leading-none">KasirPintar</h1>
          <span className="text-xs text-slate-400 mt-1 block">Sistem Point of Sale</span>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        <p className="px-3 text-[10px] font-semibold text-slate-500 uppercase tracking-widest mb-2">Menu Utama</p>
        
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl translation-all duration-200 text-left font-medium text-sm ${
                isActive 
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'}`} />
              <span>{item.label}</span>
              {isActive && (
                <span className="ml-auto w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer Info & Active Cashier Selection */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/40 space-y-4">
        {/* Dynamic Clock */}
        <div className="flex items-center gap-2.5 text-slate-400 bg-slate-900/60 p-3 rounded-lg border border-slate-800/40">
          <Clock className="h-4 w-4 text-indigo-400 shrink-0" />
          <div className="text-xs font-mono">
            <div className="text-slate-300 font-semibold">
              {currentTime.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}
            </div>
            <div className="text-indigo-400 mt-0.5">
              {currentTime.toLocaleTimeString('id-ID', { hour12: false })} WIB
            </div>
          </div>
        </div>

        {/* Google Authentication Profile Card */}
        <div className="p-3 bg-slate-900/60 border border-slate-800/40 rounded-lg space-y-2">
          {user ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                {user.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName || "User"} className="w-8 h-8 rounded-full border border-slate-705" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center font-bold text-sm text-white">
                    {user.displayName?.substring(0,1).toUpperCase() || "U"}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-200 truncate leading-none">{user.displayName || "Kasir Cloud"}</p>
                  <p className="text-[9px] text-indigo-400 font-semibold uppercase tracking-wider mt-0.5">Cloud Terhubung</p>
                </div>
              </div>
              <button 
                type="button"
                onClick={onLogout}
                className="w-full bg-slate-800/50 hover:bg-slate-800 text-[10px] text-slate-400 hover:text-white font-bold py-1.5 rounded border border-slate-800 hover:border-slate-700 transition cursor-pointer text-center"
              >
                Log Out dari Cloud
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-[10px] text-slate-400 font-medium leading-relaxed">Aktifkan sinkronisasi cloud untuk akses database & penjualan instan.</p>
              <button 
                type="button"
                onClick={onLogin}
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-[11px] text-white font-bold py-2 px-3 rounded flex items-center justify-center gap-1.5 shadow-md shadow-indigo-900/30 transition cursor-pointer"
              >
                <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
                </svg>
                Masuk dengan Google
              </button>
            </div>
          )}
        </div>

        {/* Cashier profile card */}
        <div className="p-3 bg-slate-900/60 border border-slate-800/40 rounded-lg">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-1">Kasir Bertugas</p>
          {isEditingName ? (
            <form onSubmit={handleSaveName} className="flex gap-1.5 mt-1">
              <input
                type="text"
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white text-xs px-2 py-1 rounded focus:outline-none focus:border-indigo-500"
                placeholder="Nama Kasir"
                autoFocus
                maxLength={20}
              />
              <button 
                type="submit" 
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold px-2 py-1 rounded"
              >
                Simpan
              </button>
            </form>
          ) : (
            <div className="flex justify-between items-center group">
              <span className="text-sm font-semibold text-slate-200 truncate">{cashierName}</span>
              <button
                type="button"
                onClick={() => {
                  setTempName(cashierName);
                  setIsEditingName(true);
                }}
                className="text-xs text-indigo-400 hover:text-indigo-300 font-medium transition-colors cursor-pointer"
              >
                Ubah
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
