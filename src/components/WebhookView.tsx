import React, { useState, useEffect } from 'react';
import { 
  Globe, 
  Copy, 
  Check, 
  Zap, 
  RefreshCw, 
  Terminal, 
  CheckCircle, 
  XCircle, 
  Clock, 
  AlertTriangle,
  Play,
  Database,
  ChevronDown,
  ChevronUp,
  Shield,
  ShieldAlert,
  Plus,
  Trash2,
  Lock,
  Unlock
} from 'lucide-react';
import { Transaction } from '../types';

interface WebhookViewProps {
  transactions: Transaction[];
}

interface WebhookLog {
  id: string;
  timestamp: string;
  method: string;
  url: string;
  ip: string;
  headers: Record<string, string>;
  body: any;
  signatureVerified: boolean;
  matchStatus: string;
}

export default function WebhookView({ transactions }: WebhookViewProps) {
  // Webhook Logs states
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [copied, setCopied] = useState(false);

  // Simulation form states
  const tripayTxList = transactions.filter(tx => tx.paymentMethod === 'TRIPAY');
  
  const [selectedTxId, setSelectedTxId] = useState<string>('manual');
  const [customMerchantRef, setCustomMerchantRef] = useState<string>(`POS-${Date.now()}`);
  const [customAmount, setCustomAmount] = useState<number>(35000);
  const [simulatedStatus, setSimulatedStatus] = useState<string>('PAID');
  const [simulatedChannel, setSimulatedChannel] = useState<string>('QRIS');
  
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationResponse, setSimulationResponse] = useState<any | null>(null);
  
  // Expanded logs state
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);

  // IP Whitelisting States
  const [whitelistEnabled, setWhitelistEnabled] = useState(false);
  const [whitelistedIps, setWhitelistedIps] = useState<string[]>([]);
  const [newIpInput, setNewIpInput] = useState('');
  const [isIpActionLoading, setIsIpActionLoading] = useState(false);
  const [ipError, setIpError] = useState('');
  const [ipSuccess, setIpSuccess] = useState('');

  // Webhook URL string
  const webhookUrl = `${window.location.origin}/api/tripay/callback`;

  // Load and refresh webhook logs from server
  const fetchLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const response = await fetch('/api/tripay/webhook-logs');
      if (response.ok) {
        const data = await response.json();
        setLogs(data.logs || []);
      }
    } catch (error) {
      console.error('Failed to load webhook logs:', error);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const fetchWhitelist = async () => {
    try {
      const res = await fetch('/api/tripay/whitelist');
      if (res.ok) {
        const data = await res.json();
        setWhitelistEnabled(data.enabled);
        setWhitelistedIps(data.ips || []);
      }
    } catch (err) {
      console.error('Failed to fetch IP whitelist:', err);
    }
  };

  const handleToggleWhitelist = async (checked: boolean) => {
    setIsIpActionLoading(true);
    setIpError('');
    setIpSuccess('');
    try {
      const res = await fetch('/api/tripay/whitelist/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: checked })
      });
      if (res.ok) {
        const data = await res.json();
        setWhitelistEnabled(data.enabled);
        setIpSuccess(checked ? 'IP Whitelisting diaktifkan secara ketat!' : 'IP Whitelisting dinonaktifkan.');
      } else {
        setIpError('Gagal mengubah pengaturan IP Whitelist.');
      }
    } catch (err) {
      setIpError('Kesalahan jaringan saat mengubah IP Whitelist.');
    } finally {
      setIsIpActionLoading(false);
    }
  };

  const handleAddIp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIpInput.trim()) return;
    setIsIpActionLoading(true);
    setIpError('');
    setIpSuccess('');
    try {
      const res = await fetch('/api/tripay/whitelist/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: newIpInput.trim() })
      });
      const data = await res.json();
      if (res.ok) {
        setWhitelistedIps(data.ips || []);
        setNewIpInput('');
        setIpSuccess(`IP ${newIpInput.trim()} berhasil didaftarkan!`);
      } else {
        setIpError(data.error || 'Gagal menambahkan IP address.');
      }
    } catch (err) {
      setIpError('Kehilangan koneksi internet.');
    } finally {
      setIsIpActionLoading(false);
    }
  };

  const handleDeleteIp = async (ip: string) => {
    setIsIpActionLoading(true);
    setIpError('');
    setIpSuccess('');
    try {
      const res = await fetch('/api/tripay/whitelist/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip })
      });
      const data = await res.json();
      if (res.ok) {
        setWhitelistedIps(data.ips || []);
        setIpSuccess(`IP ${ip} berhasil dihapus dari whitelist.`);
      } else {
        setIpError(data.error || 'Gagal menghapus IP address.');
      }
    } catch (err) {
      setIpError('Terjadi kesalahan koneksi.');
    } finally {
      setIsIpActionLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
    fetchWhitelist();
    // Auto pull logs every 5 seconds for live feedback feeling
    const interval = setInterval(() => {
      fetchLogs();
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Update form inputs when selected transaction changes
  useEffect(() => {
    if (selectedTxId !== 'manual') {
      const tx = transactions.find(t => t.id === selectedTxId);
      if (tx) {
        setCustomMerchantRef(tx.invoiceNumber);
        setCustomAmount(tx.total);
      }
    } else {
      setCustomMerchantRef(`POS-${Date.now()}`);
      setCustomAmount(35000);
    }
  }, [selectedTxId, transactions]);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Generate dynamic JSON payload preview
  const getPayloadPreview = () => {
    return {
      reference: `T000100000${Math.floor(100000 + Math.random() * 900000)}`,
      merchant_ref: customMerchantRef,
      payment_method: simulatedChannel,
      payment_method_code: simulatedChannel,
      total_amount: customAmount,
      fee_merchant: simulatedChannel === 'QRIS' ? Math.round(customAmount * 0.007) : 4500,
      fee_customer: 0,
      total_fee: simulatedChannel === 'QRIS' ? Math.round(customAmount * 0.007) : 4500,
      amount_received: customAmount - (simulatedChannel === 'QRIS' ? Math.round(customAmount * 0.007) : 4500),
      is_closed_payment: 1,
      status: simulatedStatus,
      paid_at: simulatedStatus === 'PAID' ? Math.floor(Date.now() / 1000) : null,
      note: 'Simulated from POS Webhook Sandbox Panel'
    };
  };

  const handleRunSimulation = async () => {
    setIsSimulating(true);
    setSimulationResponse(null);
    try {
      const payload = getPayloadPreview();
      const response = await fetch('/api/tripay/simulate-callback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });
      
      const json = await response.json();
      setSimulationResponse(json);
      
      // Instantly pull logs to show the new entry!
      fetchLogs();
    } catch (err) {
      console.error('Webhook simulation hit a snag:', err);
      setSimulationResponse({ success: false, error: 'Connection failed.' });
    } finally {
      setIsSimulating(false);
    }
  };

  const toggleExpandLog = (id: string) => {
    setExpandedLogId(expandedLogId === id ? null : id);
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto bg-slate-50 text-slate-800">
      
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-150 border border-emerald-250 text-emerald-800 rounded-full flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
              STATUS: AKTIF / LIVE
            </span>
            <span className="text-[10px] uppercase font-bold text-slate-400">KasirPintar Sandbox Environment</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 mt-1">Integrasi Webhook Callback</h2>
          <p className="text-xs text-slate-500 mt-1">
            Pantau log callback pembayaran Tripay, salin URL Webhook untuk merchant portal Anda, atau jalankan simulasi lunas instan.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchLogs}
          disabled={isLoadingLogs}
          className="bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold py-2 px-4 border border-slate-200 rounded-xl transition-all shadow-2xs flex items-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-slate-500 ${isLoadingLogs ? 'animate-spin' : ''}`} />
          Segarkan Data Logs
        </button>
      </div>

      {/* Grid: Webhook URL info & Config */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* URL copy block */}
        <div className="lg:col-span-2 bg-slate-900 text-white p-5 rounded-2xl shadow-lg border border-slate-800 flex flex-col justify-between space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-indigo-400" />
              <h3 className="font-extrabold text-sm tracking-wide">URL CAPTURER WEBHOOK CALLBACK (TRIPAY)</h3>
            </div>
            <p className="text-[11px] text-slate-450 leading-relaxed">
              Konfigurasikan URL di bawah ini pada menu <strong className="text-slate-300">"Pengaturan Callback"</strong> di Dashboard Merchant Tripay Anda. Backend POS akan otomatis menerima, memverifikasi tanda tangan HMAC-SHA256, dan melunasi transaksi POS.
            </p>
          </div>

          <div className="bg-slate-950/80 p-3 rounded-xl border border-slate-800/80 flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-amber-400 select-all truncate">{webhookUrl}</span>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="bg-slate-800 hover:bg-slate-700 p-2 rounded-lg transition-colors border border-slate-750 text-slate-300 cursor-pointer flex items-center justify-center shrink-0"
              title="Salin ke Clipboard"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1 text-[10px] text-slate-400 border-t border-slate-800/60 font-mono">
            <div>
              <span className="text-slate-550 block font-sans">Kalkulasi Algoritma</span>
              <span className="font-bold text-slate-300 text-[10.5px]">HMAC-SHA256 (Private Key)</span>
            </div>
            <div>
              <span className="text-slate-550 block font-sans">Format Payload Resmi</span>
              <span className="font-bold text-indigo-450 text-[10.5px]">JSON POST Request</span>
            </div>
          </div>
        </div>

        {/* Security / Signature verification explanation card */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-3.5 flex flex-col justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-indigo-600">
              <Database className="h-5 w-5 stroke-[2.5px]" />
              <h3 className="font-extrabold text-xs tracking-wider uppercase text-slate-850">Mengapa Webhook Aman?</h3>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Setiap kali Tripay mengirim callback, server akan merentangkan tanda tangan payload menggunakan <strong className="text-slate-700">Merchant Private Key</strong>. Pembayaran palsu yang dibuat oleh pembeli bad-actor akan ditolak mentah-mentah (Status: <span className="text-rose-600 font-bold">Rejected Unsigned</span>).
            </p>
          </div>
          
          <div className="p-3 bg-indigo-50 border border-indigo-100/70 rounded-xl text-[10px] text-indigo-800 leading-relaxed font-semibold">
            Tanda Tangan Terbuka dihitung dengan mencocokkan header <strong>X-Callback-Signature</strong>.
          </div>
        </div>

      </div>

      {/* IP Whitelist Security Policy Panel */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-3xs space-y-4 animate-fadeIn">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-3">
          <div className="flex items-start gap-2.5">
            <div className={`p-2 rounded-xl shrink-0 ${whitelistEnabled ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
              <Shield className="w-5 h-5 stroke-[2.5px]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-sm text-slate-800 tracking-tight">Filtering IP Whitelist Webhook</h3>
                <span className={`px-2 py-0.5 text-[9px] font-bold rounded-full ${whitelistEnabled ? 'bg-emerald-150 border border-emerald-250 text-emerald-800' : 'bg-slate-150 text-slate-500'}`}>
                  {whitelistEnabled ? 'AKTIF (SANGAT AMAN)' : 'TIDAK AKTIF (HANYA CEK SIGNATURE)'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Batasi penerimaan callback hanya dari IP Address resmi milik Tripay Payment Gateway dan IP pengujian Anda.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleWhitelist(!whitelistEnabled)}
              disabled={isIpActionLoading}
              className={`text-xs font-bold py-1.5 px-3 rounded-lg flex items-center gap-1.5 cursor-pointer transition-all ${
                whitelistEnabled 
                  ? 'bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700' 
                  : 'bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-700'
              }`}
            >
              {whitelistEnabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {whitelistEnabled ? 'Nonaktifkan Filter IP' : 'Aktifkan Filter IP'}
            </button>
          </div>
        </div>

        {/* IP alerts and status */}
        {(ipError || ipSuccess) && (
          <div className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
            ipError ? 'bg-rose-50 border-rose-100 text-rose-850' : 'bg-emerald-50 border-emerald-100 text-emerald-850'
          }`}>
            {ipError ? <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" /> : <Shield className="w-4 h-4 shrink-0 text-emerald-600" />}
            <span className="font-semibold">{ipError || ipSuccess}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* List of currently whitelisted IPs */}
          <div className="md:col-span-2 space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Daftar Whitelisted IP Address ({whitelistedIps.length})</span>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1.5 bg-slate-50 border border-slate-100 rounded-xl">
              {whitelistedIps.map((ip) => {
                const isProtected = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip);
                const isOfficial = ["103.150.191.196", "128.199.117.200", "128.199.198.81", "128.199.78.118"].includes(ip);
                return (
                  <div 
                    key={ip} 
                    className="flex items-center gap-2 bg-white border border-slate-250 pl-2.5 pr-1 py-1 rounded-lg text-xs font-mono font-bold text-slate-700 hover:border-slate-350 transition-colors"
                  >
                    <span className="flex items-center gap-1.5">
                      {isOfficial && <span className="w-1.5 h-1.5 rounded-full bg-indigo-505 bg-indigo-500 animate-pulse" title="Tripay Official IP" />}
                      {isProtected && <span className="w-1.5 h-1.5 rounded-full bg-amber-505 bg-amber-500 animate-pulse" title="Standard Local IP" />}
                      {ip}
                    </span>
                    {!isProtected ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteIp(ip)}
                        disabled={isIpActionLoading}
                        className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-1 rounded-md transition-colors cursor-pointer"
                        title="Hapus dari Whitelist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <span className="text-[9px] font-sans font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded mr-1">
                        PROTECTED
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-4 text-[10px] text-slate-400 font-medium pt-1">
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-indigo-500" /> Gateway Tripay</span>
              <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Sandbox / Local</span>
            </div>
          </div>

          {/* Add IP address form */}
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col justify-between space-y-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">DAFTARKAN IP BARU</span>
              <p className="text-[10px] text-slate-500 leading-tight">
                Tambahkan IP Publik router internet toko Anda atau tools pengujian (misal. Ngrok, Localtunnel).
              </p>
            </div>
            
            <form onSubmit={handleAddIp} className="flex gap-2">
              <input
                type="text"
                value={newIpInput}
                onChange={(e) => setNewIpInput(e.target.value)}
                placeholder="e.g. 36.85.12.100"
                className="flex-1 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={isIpActionLoading || !newIpInput.trim()}
                className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white p-2 rounded-lg font-bold text-xs shrink-0 cursor-pointer flex items-center justify-center transition-all"
              >
                <Plus className="w-4 h-4 text-white" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Grid: Simulator & Code preview on one side, and Webhook logs on other side */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        
        {/* Simulator Column */}
        <div className="xl:col-span-2 space-y-5">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 border-b pb-3 border-slate-100">
              <Zap className="h-5 w-5 text-indigo-600" />
              <div>
                <h3 className="font-extrabold text-sm text-slate-800 leading-tight">Simulator Webhook Terintegrasi</h3>
                <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">Uji kesiapan integrasi digital Anda tanpa gateway asli</span>
              </div>
            </div>

            {/* Simulated target choice */}
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] font-black text-slate-500 block mb-1">PILIH INVOICE POS UNTUK DILUNASI</label>
                <select
                  value={selectedTxId}
                  onChange={(e) => setSelectedTxId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="manual">-- Input Manual (Custom Merchant Ref) --</option>
                  {tripayTxList.map(tx => (
                    <option key={tx.id} value={tx.id}>
                      {tx.invoiceNumber} - Rp {tx.total.toLocaleString('id-ID')} [{tx.cashierName}]
                    </option>
                  ))}
                </select>
              </div>

              {selectedTxId === 'manual' && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-black text-slate-500 block mb-1">MERCHANT REF (INVOICE)</label>
                    <input
                      type="text"
                      value={customMerchantRef}
                      onChange={(e) => setCustomMerchantRef(e.target.value)}
                      placeholder="e.g. POS-12345"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-mono font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-505"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-black text-slate-500 block mb-1">TOTAL NOMINAL (RP)</label>
                    <input
                      type="number"
                      value={customAmount}
                      onChange={(e) => setCustomAmount(Number(e.target.value))}
                      placeholder="35000"
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-mono font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-505"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-black text-slate-500 block mb-1">SIMULASIKAN STATUS BAYAR</label>
                  <select
                    value={simulatedStatus}
                    onChange={(e) => setSimulatedStatus(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-black text-slate-700 focus:outline-none"
                  >
                    <option value="PAID">PAID (Sukses / Lunas)</option>
                    <option value="FAILED">FAILED (Gagal)</option>
                    <option value="EXPIRED">EXPIRED (Kedaluwarsa)</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-black text-slate-500 block mb-1">CHANNEL PEMBAYARAN</label>
                  <select
                    value={simulatedChannel}
                    onChange={(e) => setSimulatedChannel(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-black text-slate-700 focus:outline-none"
                  >
                    <option value="QRIS">QRIS Dinamis</option>
                    <option value="BCAVA">BCA Virtual Account</option>
                    <option value="MANDIRIVA">Mandiri VA</option>
                    <option value="BNIVA">BNI VA</option>
                    <option value="BRIVA">BRI VA</option>
                    <option value="ALFAMART">Alfamart</option>
                    <option value="INDOMARET">Indomaret</option>
                  </select>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                onClick={handleRunSimulation}
                disabled={isSimulating}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs py-3 px-4 rounded-xl shadow-md shadow-indigo-600/10 transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider mt-2 disabled:bg-slate-300 disabled:cursor-wait"
              >
                {isSimulating ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Mengirim Callback Webhook...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Kirim Callback Webhook (Simulasi)</span>
                  </>
                )}
              </button>

              {/* Feedback responses */}
              {simulationResponse && (
                <div className={`p-4 rounded-xl border text-[11px] leading-relaxed transition-all ${
                  simulationResponse.success 
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-850' 
                    : 'bg-rose-50 border-rose-200 text-rose-850'
                }`}>
                  <div className="font-bold flex items-center gap-1.5 uppercase tracking-wide">
                    {simulationResponse.success ? (
                      <>
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                        <span>Koneksi Berhasil!</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="w-4 h-4 text-rose-600" />
                        <span>Koneksi Gagal / Warning!</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 font-semibold">{simulationResponse.message || simulationResponse.error}</p>
                  {simulationResponse.data && (
                    <div className="mt-2 text-[10px] font-mono bg-white/70 p-2 rounded border border-emerald-100 max-h-24 overflow-y-auto">
                      {JSON.stringify(simulationResponse.data, null, 2)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Json Preview Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-slate-305 pb-2 border-b border-slate-800">
              <Terminal className="w-4 h-4 text-amber-500" />
              <span className="text-[10px] font-bold tracking-widest font-mono text-slate-400">PAYLOAD PREVIEW (RAW JSON BODY)</span>
            </div>
            <pre className="text-[10px] font-mono text-cyan-400 overflow-x-auto max-h-48 leading-relaxed select-all bg-slate-950 p-3 rounded-xl border border-slate-800/60">
              {JSON.stringify(getPayloadPreview(), null, 2)}
            </pre>
          </div>
        </div>

        {/* Webhook Logs list column */}
        <div className="xl:col-span-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4 min-h-[500px]">
          <div className="flex justify-between items-center border-b pb-3 border-slate-100">
            <div>
              <h3 className="font-extrabold text-sm text-slate-800 leading-tight">Logs Callback Webhook Masuk</h3>
              <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">Riwayat notifikasi http post masuk ke server kasir</span>
            </div>
            <span className="text-[10px] font-mono font-bold bg-slate-150 px-2.5 py-1 rounded-full text-slate-600">
              Total: {logs.length} entries
            </span>
          </div>

          {logs.length === 0 ? (
            <div className="py-20 text-center flex flex-col items-center justify-center space-y-3 bg-slate-50 border border-dashed rounded-2xl">
              <div className="p-3.5 bg-slate-100 text-slate-400 rounded-full">
                <Globe className="w-8 h-8 opacity-60" />
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-700 block">Belum ada Log Webhook Terbaca</span>
                <p className="text-[10.5px] text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Lakukan pembayaran simulasi atau kirim webhook sandbox di panel kiri untuk memicu log callback http pertama Anda.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {logs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                const body = log.body || {};
                
                return (
                  <div 
                    key={log.id} 
                    className={`border rounded-xl transition-all ${
                      isExpanded 
                        ? 'border-indigo-400 shadow-xs' 
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {/* Log header tab info bar */}
                    <div 
                      onClick={() => toggleExpandLog(log.id)}
                      className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer select-none"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {log.signatureVerified ? (
                          <div className="p-1.5 bg-emerald-50 text-emerald-600 border border-emerald-150 rounded-lg shrink-0 mt-0.5" title="Signature Valid">
                            <CheckCircle className="w-4 h-4" />
                          </div>
                        ) : (
                          <div className="p-1.5 bg-rose-50 text-rose-600 border border-rose-150 rounded-lg shrink-0 mt-0.5" title="Signature Tidak Valid / Default Key">
                            <XCircle className="w-4 h-4" />
                          </div>
                        )}
                        
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-black text-slate-800">{body.merchant_ref || 'NO-REF'}</span>
                            <span className="text-[9px] font-mono leading-none font-bold bg-slate-100 border text-slate-500 px-1.5 py-0.5 rounded">
                              {body.payment_method || 'UNKNOWN'}
                            </span>
                          </div>
                          
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 leading-none mt-1">
                            <Clock className="w-3 h-3 text-slate-400" />
                            <span>{new Date(log.timestamp).toLocaleTimeString('id-ID', { hour12: false })}</span>
                            <span>•</span>
                            <span className="font-mono">{log.ip}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right badge block */}
                      <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
                        <span className="font-mono font-bold text-xs text-slate-700 bg-slate-50 px-2 py-0.5 border rounded">
                          Rp {Number(body.total_amount || 0).toLocaleString('id-ID')}
                        </span>
                        
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${
                          body.status === 'PAID' 
                            ? 'bg-emerald-100 border border-emerald-200 text-emerald-850' 
                            : body.status === 'FAILED'
                            ? 'bg-rose-100 border border-rose-200 text-rose-850'
                            : 'bg-amber-100 border border-amber-200 text-amber-850'
                        }`}>
                          {body.status || 'UNPAID'}
                        </span>

                        {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-450" /> : <ChevronDown className="w-4 h-4 text-slate-455" />}
                      </div>
                    </div>

                    {/* Collapsible log detail inspectors */}
                    {isExpanded && (
                      <div className="px-4 pb-4 pt-1 border-t border-slate-100 bg-slate-50/50 rounded-b-xl space-y-3 animate-fadeIn text-xs">
                        
                        {/* Process result log status */}
                        <div className="bg-slate-100 p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <span className="font-bold text-slate-600 block uppercase tracking-wider text-[9.5px]">SINKRONISASI AKTIF POS KASIR:</span>
                          <span className="font-mono font-bold text-[10.5px] text-indigo-700 block bg-white border border-indigo-100 px-2.5 py-0.5 rounded shadow-3xs">
                            {log.matchStatus}
                          </span>
                        </div>

                        {/* System Metadata tables */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <span className="text-[10px] text-slate-400 font-bold block mb-1">DOKUMEN REQUEST HEADERS</span>
                            <div className="bg-slate-900 text-cyan-400 p-3 rounded-xl border font-mono text-[9.5px] leading-relaxed overflow-x-auto max-h-32">
                              {Object.entries(log.headers).map(([key, val]) => (
                                <div key={key} className="truncate">
                                  <span className="text-slate-400 font-bold">{key}:</span> {val}
                                </div>
                              ))}
                            </div>
                          </div>
                          
                          <div>
                            <span className="text-[10px] text-slate-400 font-bold block mb-1">DOKUMEN RAW PAYLOAD BODY JSON</span>
                            <div className="bg-slate-905 bg-slate-900 text-amber-300 p-3 rounded-xl border font-mono text-[9.5px] leading-relaxed overflow-x-auto max-h-32">
                              <pre className="whitespace-pre-wrap">{JSON.stringify(body, null, 2)}</pre>
                            </div>
                          </div>
                        </div>

                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
