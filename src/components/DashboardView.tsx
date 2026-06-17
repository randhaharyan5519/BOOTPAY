import React, { useMemo } from 'react';
import { 
  DollarSign, 
  ShoppingBag, 
  TrendingUp, 
  Award, 
  Users, 
  Calendar,
  Wallet,
  ArrowUpRight,
  ChevronRight,
  Info
} from 'lucide-react';
import { Transaction, Product } from '../types';

interface DashboardViewProps {
  transactions: Transaction[];
  products: Product[];
  setActiveTab: (tab: string) => void;
}

export default function DashboardView({ transactions, products, setActiveTab }: DashboardViewProps) {
  
  // Calculate basic analytics
  const analytics = useMemo(() => {
    const totalTx = transactions.length;
    
    let totalGrossRevenue = 0;
    let totalTaxAmount = 0;
    let totalCostOfGoodsSold = 0;
    let paymentBreakdown = { CASH: 0, QRIS: 0, DEBIT_CREDIT: 0, TRIPAY: 0 };
    let categorySales: { [key: string]: number } = {};
    let itemSales: { [key: string]: { name: string; sku: string; qty: number; totalRev: number } } = {};

    transactions.forEach(tx => {
      totalGrossRevenue += tx.total;
      totalTaxAmount += tx.taxAmount;
      paymentBreakdown[tx.paymentMethod] += tx.total;

      tx.items.forEach(item => {
        // Compute cost price
        totalCostOfGoodsSold += (item.costPrice * item.quantity);

        // Compute individual item sales totals
        if (!itemSales[item.productId]) {
          itemSales[item.productId] = { 
            name: item.name, 
            sku: item.sku, 
            qty: 0, 
            totalRev: 0 
          };
        }
        itemSales[item.productId].qty += item.quantity;
        
        const discountedUnitPrice = item.price * (1 - item.discountPercent / 100);
        itemSales[item.productId].totalRev += (discountedUnitPrice * item.quantity);
      });
    });

    // Subtotal of products costs
    const totalNetProfit = totalGrossRevenue - totalCostOfGoodsSold - totalTaxAmount;
    const avgBasketValue = totalTx > 0 ? (totalGrossRevenue / totalTx) : 0;

    // Convert item sales object to sorted array
    const sortedTopSelling = Object.entries(itemSales)
      .map(([id, stats]) => ({ id, ...stats }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5); // top 5 items

    return {
      totalTx,
      totalGrossRevenue,
      totalTaxAmount,
      totalCostOfGoodsSold,
      totalNetProfit: Math.max(0, totalNetProfit),
      avgBasketValue,
      paymentBreakdown,
      sortedTopSelling
    };
  }, [transactions]);

  // Daily Sales Trends for custom SVG chart
  const salesHistoryChartData = useMemo(() => {
    // Generate the last 7 days of dates or simply group the last 8 transactions
    const lastTransactions = [...transactions]
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
      .slice(-8);

    if (lastTransactions.length === 0) return [];

    const maxVal = Math.max(...lastTransactions.map(t => t.total), 10000);

    return lastTransactions.map((tx, idx) => ({
      label: tx.invoiceNumber.split('-')[2] || `#${idx + 1}`,
      rawLabel: tx.invoiceNumber,
      amount: tx.total,
      percentageHeight: (tx.total / maxVal) * 100
    }));
  }, [transactions]);

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto bg-slate-50 text-slate-800">
      
      {/* Dashboard View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Analitika & Laporan Keuangan</h2>
          <p className="text-xs text-slate-500 mt-1">Pantau performa harian kopi kafenya dan hitung laba bersih secara akurat.</p>
        </div>
        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 font-semibold shadow-xs">
          <Calendar className="h-4 w-4 text-indigo-600" />
          <span>Laporan Hari Ini (Real-Time)</span>
        </div>
      </div>

      {/* Main KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Gross Revenue card */}
        <div id="kpi-gross-revenue" className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Omset Kotor (Revenue)</span>
            <span className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
              <TrendingUp className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4">
            <h3 className="font-black text-xl font-mono text-indigo-600 truncate">
              Rp {analytics.totalGrossRevenue.toLocaleString('id-ID')}
            </h3>
            <span className="text-[10px] text-indigo-600 font-semibold bg-indigo-50 px-2 py-0.5 rounded mt-1.5 inline-flex items-center gap-0.5">
              <ArrowUpRight className="h-3 w-3" /> Pemasukan Kasir
            </span>
          </div>
        </div>

        {/* Nest net profit card */}
        <div id="kpi-net-profit" className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between border-l-4 border-l-indigo-500">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Estimasi Laba Bersih</span>
            <span className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
              <DollarSign className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4">
            <h3 className="font-black text-xl font-mono text-slate-900 truncate">
              Rp {analytics.totalNetProfit.toLocaleString('id-ID')}
            </h3>
            <span className="text-[10px] text-indigo-600 font-semibold bg-indigo-50 px-2 py-0.5 rounded mt-1.5 inline-flex items-center gap-1">
              Sudah kurangi modal & PPN
            </span>
          </div>
        </div>

        {/* Transactions volume */}
        <div id="kpi-total-transactions" className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Jumlah Transaksi</span>
            <span className="p-2 bg-sky-50 rounded-lg text-sky-600">
              <ShoppingBag className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4">
            <h3 className="font-black text-2xl font-mono text-slate-800">
              {analytics.totalTx} <span className="text-xs font-normal text-slate-500">struk</span>
            </h3>
            <span className="text-[10px] text-sky-600 font-semibold bg-sky-50 px-2 py-0.5 rounded mt-1.5 inline-flex items-center">
              Penjualan Sukses
            </span>
          </div>
        </div>

        {/* Basket value averages */}
        <div id="kpi-average-basket" className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Rata-rata Pembelian</span>
            <span className="p-2 bg-amber-50 rounded-lg text-amber-600">
              <Users className="h-5 w-5" />
            </span>
          </div>
          <div className="mt-4">
            <h3 className="font-black text-lg font-mono text-slate-800 truncate">
              Rp {Math.round(analytics.avgBasketValue).toLocaleString('id-ID')}
            </h3>
            <span className="text-[10px] text-amber-650 font-semibold bg-amber-50 px-2 py-0.5 rounded mt-1.5 inline-flex items-center">
              Rata-rata per pelanggan
            </span>
          </div>
        </div>

      </div>

      {/* Main Charts & Breakdown panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Sales trend custom dynamic SVG chart */}
        <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-1">
              <h4 className="font-bold text-slate-800 text-sm">Grafik Tren Penjualan</h4>
              <span className="text-[10.5px] font-semibold text-slate-400">8 transaksi terakhir</span>
            </div>
            <p className="text-[11px] text-slate-400">Fluktuasi nominal total tagihan per struk penjualan yang sukses.</p>
          </div>

          <div className="mt-8 h-56 relative flex items-end">
            {salesHistoryChartData.length === 0 ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-400">
                <Info className="h-7 w-7 text-slate-300 mb-1.5" />
                <p className="text-xs font-bold">Data Penjualan Belum Tersedia</p>
                <p className="text-[10px] max-w-xs mt-0.5">Selesaikan beberapa checkout pembayaran di halaman Kasir terlebih dahulu.</p>
              </div>
            ) : (
              <div className="w-full h-full flex items-end justify-between px-2 pt-4">
                {salesHistoryChartData.map((data, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center group relative max-w-[50px] mx-1">
                    {/* Hover tooltip */}
                    <div className="absolute -top-7 opacity-0 group-hover:opacity-100 bg-slate-800 text-white font-mono text-[9px] font-semibold px-2 py-1 rounded shadow-md z-10 transition-opacity whitespace-nowrap">
                      Rp {data.amount.toLocaleString('id-ID')}
                    </div>
                    {/* SVG/HTML Bar */}
                    <div 
                      className="w-full rounded-t-md bg-indigo-500 group-hover:bg-indigo-400 shadow-sm transition-all duration-300 cursor-pointer"
                      style={{ height: `${Math.max(12, data.percentageHeight)}%` }}
                    />
                    {/* Bar Label */}
                    <span className="text-[10px] font-mono text-slate-400 mt-2 truncate max-w-full" title={data.rawLabel}>
                      {data.label}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          
          <div className="pt-3 border-t border-slate-100 flex justify-between items-center mt-4">
            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-indigo-600 inline-block" /> Total Tagihan (IDR)
            </span>
            <button 
              onClick={() => setActiveTab('history')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-500 inline-flex items-center cursor-pointer"
            >
              Lihat Detail Transaksi <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Right side payment method & promo voucher breakdown */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Payment breakdown block */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h4 className="font-bold text-slate-800 text-sm">Metode Pembayaran</h4>
            
            <div className="space-y-3.5">
              {/* Cash item */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5 text-amber-505" /> UANG TUNAI</span>
                  <span className="font-mono">Rp {analytics.paymentBreakdown.CASH.toLocaleString('id-ID')}</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-amber-400 h-full rounded-full" 
                    style={{ width: `${analytics.totalGrossRevenue > 0 ? (analytics.paymentBreakdown.CASH / analytics.totalGrossRevenue * 100) : 0}%` }}
                  />
                </div>
              </div>

              {/* QRIS item */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-1.5"><TrendingUp className="h-3.5 w-3.5 text-sky-500" /> QRIS CODES</span>
                  <span className="font-mono">Rp {analytics.paymentBreakdown.QRIS.toLocaleString('id-ID')}</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-sky-500 h-full rounded-full" 
                    style={{ width: `${analytics.totalGrossRevenue > 0 ? (analytics.paymentBreakdown.QRIS / analytics.totalGrossRevenue * 100) : 0}%` }}
                  />
                </div>
              </div>

              {/* Debit card item */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-1.5"><DollarSign className="h-3.5 w-3.5 text-indigo-505" /> KARTU EDC</span>
                  <span className="font-mono">Rp {analytics.paymentBreakdown.DEBIT_CREDIT.toLocaleString('id-ID')}</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-indigo-500 h-full rounded-full" 
                    style={{ width: `${analytics.totalGrossRevenue > 0 ? (analytics.paymentBreakdown.DEBIT_CREDIT / analytics.totalGrossRevenue * 100) : 0}%` }}
                  />
                </div>
              </div>

              {/* Tripay Gateway item */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span className="flex items-center gap-1.5"><Wallet className="h-3.5 w-3.5 text-emerald-500" /> TRIPAY GATEWAY</span>
                  <span className="font-mono">Rp {analytics.paymentBreakdown.TRIPAY.toLocaleString('id-ID')}</span>
                </div>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className="bg-emerald-500 h-full rounded-full" 
                    style={{ width: `${analytics.totalGrossRevenue > 0 ? (analytics.paymentBreakdown.TRIPAY / analytics.totalGrossRevenue * 100) : 0}%` }}
                  />
                </div>
              </div>
            </div>
            
            <div className="text-[11px] text-slate-400 p-3 bg-slate-50 rounded-xl leading-relaxed">
              Sebagian besar pelanggan lebih menyukai metode non-tunai demi kecepatan bertransaksi langsung.
            </div>
          </div>

          {/* Top Products mini-card list */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <h4 className="font-bold text-slate-800 text-sm flex items-center gap-2">
              <Award className="h-4 w-4 text-indigo-500" />
              Produk Terlaris Cafe
            </h4>

            {analytics.sortedTopSelling.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">Belum ada item terjual hari ini.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {analytics.sortedTopSelling.map((item, index) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-black font-mono text-xs text-slate-300 w-4">#{index + 1}</span>
                      <div className="min-w-0">
                        <span className="font-bold text-xs text-slate-800 block truncate">{item.name}</span>
                        <span className="font-mono text-[9px] text-slate-400 uppercase tracking-widest block">{item.sku}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-xs text-slate-700 block">{item.qty} Pcs</span>
                      <span className="font-mono text-[10px] text-indigo-600">Rp {item.totalRev.toLocaleString('id-ID')}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
