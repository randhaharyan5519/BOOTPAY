import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Trash2, 
  Printer, 
  Filter, 
  Calendar, 
  FileText, 
  CheckCircle, 
  X,
  Banknote,
  QrCode,
  CreditCard,
  RotateCcw
} from 'lucide-react';
import { Transaction, PaymentMethod } from '../types';

interface HistoryViewProps {
  transactions: Transaction[];
  onCancelTransaction: (transactionId: string) => void;
}

export default function HistoryView({ transactions, onCancelTransaction }: HistoryViewProps) {
  
  // Search query & Payment method filter
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');

  // Receipt Modal State
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  // Grouped and sorted transactions (latest first)
  const filteredTx = useMemo(() => {
    return [...transactions]
      .filter(tx => {
        const matchesQuery = tx.invoiceNumber.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             tx.cashierName.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesMethod = methodFilter === 'ALL' || tx.paymentMethod === methodFilter;
        return matchesQuery && matchesMethod;
      })
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [transactions, searchQuery, methodFilter]);

  // Helper date formatter
  const formatTxDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }) + ' WIB';
    } catch {
      return isoString;
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto bg-slate-50 text-slate-800">
      
      {/* View Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Riwayat Penjualan & Transaksi</h2>
        <p className="text-xs text-slate-500 mt-1">Audit seluruh invoice penjualan, cetak ulang struk thermal pembeli, atau batalkan transaksi.</p>
      </div>

      {/* Lookup controls bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Ketik kata kunci Kode Invoice atau nama Kasir..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
          <Filter className="h-4 w-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-500">Metode Bayar:</span>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="flex-1 md:w-44 bg-slate-50 border border-slate-200 rounded-lg text-xs p-2 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-bold text-slate-700"
          >
            <option value="ALL">Semua Pembayaran</option>
            <option value="CASH">Cash / Uang Pas</option>
            <option value="QRIS">QRIS E-Wallet</option>
            <option value="DEBIT_CREDIT">Debit / Kredit EDC</option>
            <option value="TRIPAY">Tripay Payment Gateway</option>
          </select>
        </div>
      </div>

      {/* Main Journal table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredTx.length === 0 ? (
          <div className="py-20 text-center">
            <FileText className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <h4 className="font-bold text-slate-700 text-sm">Belum Ada Transaksi Ditemukan</h4>
            <p className="text-slate-450 text-xs mt-1 max-w-xs mx-auto">
              Cobalah sesuaikan filter pencarian di atas atau lakukan transaksi uji coba di menu Kasir.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                  <th className="py-3.5 px-4 font-black">No. Invoice & Tanggal</th>
                  <th className="py-3.5 px-4 text-center">Jumlah Item</th>
                  <th className="py-3.5 px-4">Kasir Bertugas</th>
                  <th className="py-3.5 px-4 text-center">Metode Pembayaran</th>
                  <th className="py-3.5 px-4 text-right">Total Transaksi</th>
                  <th className="py-3.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {filteredTx.map((tx) => {
                  const itemsCount = tx.items.reduce((s, x) => s + x.quantity, 0);
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                      {/* Invoice & Date */}
                      <td className="py-4 px-4">
                        <span className="font-mono font-black text-slate-900 block">{tx.invoiceNumber}</span>
                        <span className="text-[10px] text-slate-450 font-semibold block mt-0.5">{formatTxDate(tx.timestamp)}</span>
                      </td>

                      {/* Items Count */}
                      <td className="py-4 px-4 text-center font-bold font-mono">
                        {itemsCount} pcs
                      </td>

                      {/* Cashier Name */}
                      <td className="py-4 px-4 font-semibold text-slate-600 truncate max-w-[120px]">
                        {tx.cashierName}
                      </td>

                      {/* Pay Method Badge */}
                      <td className="py-4 px-4 text-center">
                        <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black tracking-wider inline-flex items-center gap-1.5 ${
                          tx.paymentMethod === 'CASH'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : tx.paymentMethod === 'QRIS'
                              ? 'bg-sky-50 text-sky-850 border border-sky-200'
                              : tx.paymentMethod === 'DEBIT_CREDIT'
                                ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}>
                          {tx.paymentMethod === 'CASH' ? (
                            <Banknote className="h-3 w-3" />
                          ) : tx.paymentMethod === 'QRIS' ? (
                            <QrCode className="h-3 w-3" />
                          ) : (
                            <CreditCard className="h-3 w-3" />
                          )}
                          {tx.paymentMethod === 'CASH'
                            ? 'TUNAI'
                            : tx.paymentMethod === 'QRIS'
                              ? 'QRIS'
                              : tx.paymentMethod === 'DEBIT_CREDIT'
                                ? 'EDC KARTU'
                                : 'TRIPAY'}
                        </span>
                      </td>

                      {/* Grand Total */}
                      <td className="py-4 px-4 text-right font-mono font-black text-slate-900 text-sm">
                        Rp {tx.total.toLocaleString('id-ID')}
                      </td>

                      {/* Re-print and refund actions */}
                      <td className="py-4 px-4 text-right whitespace-nowrap space-x-2">
                        <button
                          onClick={() => setSelectedTx(tx)}
                          id={`btn-open-receipt-${tx.id}`}
                          className="px-2.5 py-1.5 bg-slate-100 hover:bg-indigo-55 hover:text-indigo-700 text-slate-650 font-semibold text-[11px] rounded-lg border border-slate-200 hover:border-indigo-200 transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Printer className="h-3 w-3" />
                          <span>Cetak Struk</span>
                        </button>
                        
                        <button
                          onClick={() => {
                            if (confirm(`PENTING: Apakah Anda yakin ingin mengembalikan/membatalkan Transaksi ${tx.invoiceNumber}?\nSemua produk di dalam struk ini akan dikembalikan ke stok toko.`)) {
                              onCancelTransaction(tx.id);
                            }
                          }}
                          className="p-1.5 text-slate-350 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer inline-flex items-center"
                          title="Batalkan Transaksi (Retur & Restock)"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Styled Paper Thermal 58mm Receipt Overlay View */}
      {selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-slate-200 flex flex-col my-8">
            
            {/* Modal actions close & print header */}
            <div className="p-4 border-b border-indigo-50 flex items-center justify-between bg-slate-50 rounded-t-2xl shrink-0">
              <span className="text-xs font-bold text-slate-500">Pratinjau Struk Kasir</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak (A4/POS)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTx(null)}
                  className="text-slate-400 hover:text-slate-600 p-1 font-bold text-lg cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Simulated 58mm thermal receipt scrollable wrapper */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-100 flex justify-center">
              
              <div 
                id="printable-receipt"
                className="w-full max-w-[300px] bg-white p-5 border border-slate-300 shadow-sm rounded-sm font-mono text-slate-800 text-xs leading-5 relative"
              >
                {/* Paper scissor-cut style top borders ornament */}
                <div className="absolute top-0 inset-x-0 h-1 bg-[radial-gradient(circle,transparent_50%,#f1f5f9_50%)] bg-[length:12px_12px] transform rotate-180 z-10" />
                
                {/* Cafe meta Header */}
                <div className="text-center pb-4 border-b border-dashed border-slate-300 mb-4 pt-1">
                  <h4 className="font-bold text-sm tracking-tight capitalize text-slate-900 font-sans block">CAFE KASIR PINTAR</h4>
                  <p className="text-[10px] text-slate-505">Gedung AI Studio Craft, lt. 1</p>
                  <p className="text-[10px] text-slate-505">WhatsApp: +62 812-3456-7890</p>
                  <p className="text-[10px] text-slate-505 mt-1">Jakarta, Indonesia</p>
                </div>

                {/* Voucher Meta details */}
                <div className="space-y-1.5 pb-3 border-b border-slate-200 mb-3.5 text-[10.5px]">
                  <div className="flex justify-between">
                    <span>Invoice:</span>
                    <span className="font-bold">{selectedTx.invoiceNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Kasir:</span>
                    <span className="font-bold">{selectedTx.cashierName}</span>
                  </div>
                  <div className="flex justify-between text-slate-500">
                    <span>Selesai:</span>
                    <span>{new Date(selectedTx.timestamp).toLocaleString('id-ID', { hour12: false, dateStyle: 'short', timeStyle: 'short' })}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Metode:</span>
                    <span className="font-bold uppercase">
                      {selectedTx.paymentMethod === 'CASH'
                        ? 'TUNAI'
                        : selectedTx.paymentMethod === 'QRIS'
                          ? 'QRIS'
                          : selectedTx.paymentMethod === 'DEBIT_CREDIT'
                            ? 'EDC KARTU'
                            : 'TRIPAY'}
                    </span>
                  </div>
                </div>

                {/* Items sold List detail */}
                <div className="space-y-3.5 pb-4 border-b border-dashed border-slate-300 mb-4">
                  {selectedTx.items.map((item, idx) => {
                    const originalPriceSum = item.price * item.quantity;
                    const discountValueSum = originalPriceSum * (item.discountPercent / 100);
                    const netPriceSum = originalPriceSum - discountValueSum;

                    return (
                      <div key={idx} className="space-y-0.5">
                        <div className="flex justify-between font-bold text-slate-905">
                          <span className="line-clamp-2 pr-2">{item.name}</span>
                          <span className="shrink-0">Rp {netPriceSum.toLocaleString('id-ID')}</span>
                        </div>
                        <div className="flex justify-between text-[10.5px] text-slate-500 pl-1 border-l-2 border-slate-100">
                          <span>
                            {item.quantity} pcs x Rp {item.price.toLocaleString('id-ID')}
                            {item.discountPercent > 0 && ` (Diskon ${item.discountPercent}%)`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Totals arithmetic breakdown info */}
                <div className="space-y-1.5 pb-3 border-b border-slate-200 mb-3 ml-6 text-[10.5px]">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span>Rp {selectedTx.subtotal.toLocaleString('id-ID')}</span>
                  </div>
                  
                  {selectedTx.discountAmount > 0 && (
                    <div className="flex justify-between text-indigo-700">
                      <span>Potongan Kupon ({selectedTx.discountRate}%):</span>
                      <span>-Rp {selectedTx.discountAmount.toLocaleString('id-ID')}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-655">
                    <span>Pajak (PPN {selectedTx.taxRate}%):</span>
                    <span>Rp {selectedTx.taxAmount.toLocaleString('id-ID')}</span>
                  </div>

                  <div className="flex justify-between font-black text-slate-900 border-t border-slate-100 pt-1.5 text-[11px]">
                    <span>TOTAL AKHIR:</span>
                    <span>Rp {selectedTx.total.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                {/* Payment summary returned detail */}
                <div className="space-y-1 ml-6 text-[10.5px] pb-5 border-b border-dashed border-slate-300 mb-5">
                  <div className="flex justify-between text-slate-600">
                    <span>Diterima:</span>
                    <span>Rp {selectedTx.amountPaid.toLocaleString('id-ID')}</span>
                  </div>
                  {selectedTx.paymentMethod === 'CASH' && (
                    <div className="flex justify-between font-bold text-slate-800">
                      <span>Uang Kembalian:</span>
                      <span>Rp {selectedTx.change.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                </div>

                {/* Simulated static barcode in font mono */}
                <div className="text-center pb-2.5 space-y-1 text-slate-600">
                  <div className="text-xs font-mono tracking-[4px] whitespace-nowrap overflow-hidden">
                    ||||| | || ||||| ||| ||| | ||| || ||
                  </div>
                  <span className="text-[9px] font-mono tracking-wider">{selectedTx.invoiceNumber}</span>
                </div>

                {/* Receipt Footer */}
                <div className="text-center text-[10px] text-slate-450 pt-2 border-t border-slate-100">
                  <p className="font-bold">TERIMA KASIH ATAS KUNJUNGANNYA!</p>
                  <p className="mt-0.5 font-medium italic">Powered by KasirPintar Studio</p>
                </div>

                {/* Paper scissor-cut style bottom borders ornament */}
                <div className="absolute bottom-0 inset-x-0 h-1 bg-[radial-gradient(circle,transparent_50%,#f1f5f9_50%)] bg-[length:12px_12px] z-10" />

              </div>

            </div>

          </div>
        </div>
      )}

    </div>
  );
}
