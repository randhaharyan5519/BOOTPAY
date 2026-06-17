import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Barcode, 
  Plus, 
  Minus, 
  Trash2, 
  Tag, 
  Percent, 
  Receipt,
  RotateCcw,
  CheckCircle,
  QrCode,
  CreditCard,
  Banknote,
  AlertTriangle,
  Sparkles,
  ShoppingBag,
  Wallet,
  Copy,
  ExternalLink,
  Edit2
} from 'lucide-react';
import { Product, CartItem, PaymentMethod, Category } from '../types';

interface CashierViewProps {
  products: Product[];
  categories: Category[];
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  onSubmitTransaction: (
    paymentMethod: PaymentMethod, 
    amountPaid: number, 
    discountRate: number, 
    taxRate: number
  ) => void;
}

export default function CashierView({ 
  products, 
  categories, 
  cart, 
  setCart, 
  onSubmitTransaction 
}: CashierViewProps) {
  // Catalog filter states
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  
  // SKU scanning simulator state
  const [skuInput, setSkuInput] = useState('');
  const [scanMessage, setScanMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Cart financial presets
  const [taxRate, setTaxRate] = useState(11); // 11% PPN Indonesia
  const [discountRate, setDiscountRate] = useState(0); // Manual discount %
  const [voucherCode, setVoucherCode] = useState('');
  const [voucherError, setVoucherError] = useState('');
  const [voucherSuccess, setVoucherSuccess] = useState('');

  // Checkout modal states
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [amountPaidInput, setAmountPaidInput] = useState('');
  const [errorInput, setErrorInput] = useState('');

  // Tripay states
  const [tripayChannels, setTripayChannels] = useState<any[]>([]);
  const [isLoadingChannels, setIsLoadingChannels] = useState(false);
  const [selectedChannelCode, setSelectedChannelCode] = useState('QRIS');
  const [customerName, setCustomerName] = useState('Pelanggan POS');
  const [customerEmail, setCustomerEmail] = useState('pos@kafe.id');
  const [customerPhone, setCustomerPhone] = useState('081234567890');
  const [isEditingCustomer, setIsEditingCustomer] = useState(false);
  const [tripayActiveTx, setTripayActiveTx] = useState<any | null>(null);
  const [isCreatingTripayTx, setIsCreatingTripayTx] = useState(false);

  // Load active Tripay Channels
  React.useEffect(() => {
    if (isPayModalOpen && paymentMethod === 'TRIPAY' && tripayChannels.length === 0) {
      setIsLoadingChannels(true);
      fetch('/api/tripay/payment-channels')
        .then(res => res.json())
        .then(json => {
          if (json.success) {
            setTripayChannels(json.data || []);
            const activeQRIS = json.data?.find((c: any) => c.code === 'QRIS' || c.code === 'QRISC');
            if (activeQRIS) {
              setSelectedChannelCode(activeQRIS.code);
            } else if (json.data?.length > 0) {
              setSelectedChannelCode(json.data[0].code);
            }
          }
        })
        .catch(err => {
          console.error("Failed to load Tripay channels:", err);
        })
        .finally(() => {
          setIsLoadingChannels(false);
        });
    }
  }, [isPayModalOpen, paymentMethod, tripayChannels.length]);

  // Real-time Webhook Polling for Active Tripay Bills
  React.useEffect(() => {
    if (!tripayActiveTx) return;

    let pollInterval: any;

    const checkTransactionStatus = async () => {
      try {
        const merchantRef = tripayActiveTx.merchant_ref;
        if (!merchantRef) return;

        const res = await fetch(`/api/tripay/status?merchant_ref=${encodeURIComponent(merchantRef)}`);
        const json = await res.json();
        
        if (json.success && json.status === 'PAID') {
          // Success callback! Update client transaction
          onSubmitTransaction('TRIPAY', tripayActiveTx.amount, discountRate, taxRate);
          setIsPayModalOpen(false);
          setTripayActiveTx(null);
          setVoucherCode('');
          setVoucherSuccess('');
          setDiscountRate(0);
        }
      } catch (err) {
        console.error('Error polling Tripay status:', err);
      }
    };

    // Poll every 2.5 seconds
    pollInterval = setInterval(checkTransactionStatus, 2500);

    return () => {
      clearInterval(pollInterval);
    };
  }, [tripayActiveTx, discountRate, taxRate, onSubmitTransaction]);

  // Available Promo Vouchers description list
  const activeVouchers = [
    { code: 'DISKON10', value: 10, desc: 'Diskon 10% untuk semua menu' },
    { code: 'NGOPIHEMAT', value: 15, desc: 'Diskon 15% hemat akhir bulan' },
    { code: 'HEBATAIS', value: 20, desc: 'Spesial Promo AI Studio 20%' }
  ];

  // Voucher apply logic
  const handleApplyVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    setVoucherError('');
    setVoucherSuccess('');
    
    if (!voucherCode.trim()) {
      setDiscountRate(0);
      return;
    }

    const codeUpper = voucherCode.trim().toUpperCase();
    const foundVoucher = activeVouchers.find(v => v.code === codeUpper);
    
    if (foundVoucher) {
      setDiscountRate(foundVoucher.value);
      setVoucherSuccess(`Kupon diterapkan! Diskon ${foundVoucher.value}% berhasil dipasang.`);
    } else {
      setVoucherError('Kode kupon diskon tidak ditemukan.');
      setDiscountRate(0);
    }
  };

  // Barcode / SKU keypress simulator
  const handleSkuSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setScanMessage(null);
    if (!skuInput.trim()) return;

    const findProduct = products.find(
      p => p.sku.toLowerCase() === skuInput.trim().toLowerCase()
    );

    if (findProduct) {
      if (findProduct.stock <= 0) {
        setScanMessage({ text: `Produk "${findProduct.name}" stok habis!`, type: 'error' });
      } else {
        addToCart(findProduct);
        setScanMessage({ text: `Berhasil memindai "${findProduct.name}"`, type: 'success' });
        setSkuInput('');
      }
    } else {
      setScanMessage({ text: `Kode SKU "${skuInput}" tidak ditemukan!`, type: 'error' });
    }

    // Auto clear scanner notification after 3.5 seconds
    setTimeout(() => setScanMessage(null), 3500);
  };

  // Cart functions
  const addToCart = (product: Product) => {
    setCart((prevCart) => {
      const existing = prevCart.find(item => item.product.id === product.id);
      
      // Check stock limit
      const currentQtyInCart = existing ? existing.quantity : 0;
      if (currentQtyInCart >= product.stock) {
        alert(`Maaf, tidak bisa menambah lagi. Sisa stok "${product.name}" di rak tinggal ${product.stock} unit.`);
        return prevCart;
      }

      if (existing) {
        return prevCart.map(item => 
          item.product.id === product.id 
            ? { ...item, quantity: item.quantity + 1 } 
            : item
        );
      } else {
        return [...prevCart, { product, quantity: 1, discountPercent: 0 }];
      }
    });
  };

  const updateCartQuantity = (productId: string, delta: number) => {
    setCart((prevCart) => {
      const item = prevCart.find(i => i.product.id === productId);
      if (!item) return prevCart;

      const newQty = item.quantity + delta;
      
      if (newQty <= 0) {
        return prevCart.filter(i => i.product.id !== productId);
      }

      // Check stock limit for addition
      if (delta > 0 && newQty > item.product.stock) {
        alert(`Batas maksimum terlampaui. Sisa stok di rak untuk "${item.product.name}" adalah ${item.product.stock}.`);
        return prevCart;
      }

      return prevCart.map(i => 
        i.product.id === productId 
          ? { ...i, quantity: newQty } 
          : i
      );
    });
  };

  const updateProductDiscount = (productId: string, discount: number) => {
    setCart((prevCart) => 
      prevCart.map(i => 
        i.product.id === productId 
          ? { ...i, discountPercent: Math.max(0, Math.min(100, discount)) } 
          : i
      )
    );
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const clearCart = () => {
    if (confirm('Apakah Anda yakin ingin mengosongkan keranjang belanja?')) {
      setCart([]);
      setDiscountRate(0);
      setVoucherCode('');
      setVoucherSuccess('');
      setVoucherError('');
    }
  };

  // Calculations
  const calculatedSums = useMemo(() => {
    // Sum of items price directly (applying item-level discount first)
    let itemSubtotal = 0;
    cart.forEach(item => {
      const originalPrice = item.product.price * item.quantity;
      const discountAmount = originalPrice * (item.discountPercent / 100);
      itemSubtotal += (originalPrice - discountAmount);
    });

    // Global discount applied next
    const globalDiscountAmount = itemSubtotal * (discountRate / 100);
    const subtotalAfterDiscount = itemSubtotal - globalDiscountAmount;

    // Tax applied last
    const computedTaxAmount = subtotalAfterDiscount * (taxRate / 100);
    const calculatedTotal = subtotalAfterDiscount + computedTaxAmount;

    return {
      subtotal: itemSubtotal,
      discountAmount: globalDiscountAmount,
      taxAmount: computedTaxAmount,
      total: Math.round(calculatedTotal)
    };
  }, [cart, taxRate, discountRate]);

  // Handle pay modal setup
  const openPayModal = () => {
    if (cart.length === 0) return;
    setIsPayModalOpen(true);
    setPaymentMethod('CASH');
    // Pre-populate with exact total
    setAmountPaidInput(calculatedSums.total.toString());
    setErrorInput('');
  };

  const handleFastCashPreset = (amount: number) => {
    setAmountPaidInput(amount.toString());
  };

  const handleCheckoutSubmit = () => {
    setErrorInput('');
    const paid = parseFloat(amountPaidInput);

    if (paymentMethod === 'CASH') {
      if (isNaN(paid)) {
        setErrorInput('Harap masukkan nominal uang tunai yang valid.');
        return;
      }
      if (paid < calculatedSums.total) {
        setErrorInput(`Uang tunai kurang dari total belanja (Rp ${(calculatedSums.total - paid).toLocaleString('id-ID')}).`);
        return;
      }
    }

    if (paymentMethod === 'TRIPAY') {
      setIsCreatingTripayTx(true);
      setErrorInput('');

      const payload = {
        method: selectedChannelCode,
        merchant_ref: `POS-${Date.now()}`,
        amount: calculatedSums.total,
        customer_name: customerName,
        customer_email: customerEmail,
        customer_phone: customerPhone,
        order_items: cart.map(item => ({
          sku: item.product.sku,
          name: item.product.name,
          price: item.product.price,
          quantity: item.quantity
        }))
      };

      fetch('/api/tripay/create-transaction', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })
        .then(res => res.json())
        .then(json => {
          if (json.success) {
            setTripayActiveTx(json.data);
          } else {
            setErrorInput(json.error || 'Gagal membuat tagihan pembayaran Tripay.');
          }
        })
        .catch(err => {
          console.error("Error creating Tripay transaction:", err);
          setErrorInput('Terjadi kesalahan sambungan jaringan ke server kasir.');
        })
        .finally(() => {
          setIsCreatingTripayTx(false);
        });

      return; // Hold checkout, wait for simulated success
    }

    // Submit transaction
    const finalAmountPaid = paymentMethod === 'CASH' ? paid : calculatedSums.total;
    onSubmitTransaction(paymentMethod, finalAmountPaid, discountRate, taxRate);
    
    // Close modal and clean up
    setIsPayModalOpen(false);
    setVoucherCode('');
    setVoucherSuccess('');
    setDiscountRate(0);
  };

  // Filter products by category and query
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCategory = selectedCategory === 'all' || p.category === selectedCategory;
      const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.sku.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-full min-h-0 bg-slate-50">
      
      {/* 1. Left Grid (Product Catalog) */}
      <div className="flex-1 p-6 flex flex-col overflow-y-auto border-r border-slate-200">
        
        {/* Top bar searching, SKU simulation & scanner bar */}
        <div className="mb-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-7 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input
              type="text"
              placeholder="Cari produk berdasarkan nama atau SKU..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-sm text-slate-700"
            />
          </div>

          {/* Code scanner simulation */}
          <form onSubmit={handleSkuSubmit} className="md:col-span-5 flex relative">
            <div className="relative flex-1">
              <Barcode className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
              <input
                type="text"
                placeholder="Simulasi SKU (e.g., KPS-001)"
                value={skuInput}
                onChange={(e) => setSkuInput(e.target.value)}
                className="w-full pl-10 pr-3 py-3 bg-white border border-slate-200 rounded-l-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all shadow-sm text-slate-700"
              />
            </div>
            <button
              type="submit"
              className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-3 rounded-r-xl text-xs font-semibold shrink-0 transition-colors"
            >
              Scan SKU
            </button>
          </form>
        </div>

        {/* Scan alerts feedback banner */}
        {scanMessage && (
          <div className={`p-3 rounded-lg mb-4 flex items-center gap-2 text-xs transition-all duration-300 ${
            scanMessage.type === 'success' 
              ? 'bg-indigo-50 text-indigo-800 border-l-4 border-indigo-500' 
              : 'bg-rose-50 text-rose-800 border-l-4 border-rose-500'
          }`}>
            <span className="font-semibold">{scanMessage.type === 'success' ? 'Sukses:' : 'Kesalahan:'}</span>
            <span>{scanMessage.text}</span>
          </div>
        )}

        {/* Category filters */}
        <div className="flex gap-2.5 pb-2 mb-6 overflow-x-auto no-scrollbar scroll-smooth">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all duration-200 border cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/10'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Catalog grid */}
        {filteredProducts.length === 0 ? (
          <div className="flex-1 flex flex-col justify-center items-center py-12 p-6 text-center bg-white rounded-2xl border border-slate-200">
            <AlertTriangle className="h-10 w-10 text-slate-300 mb-3" />
            <h3 className="font-semibold text-slate-700 text-base">Produk Tidak Ditemukan</h3>
            <p className="text-slate-400 text-xs mt-1 max-w-sm">
              Coba gunakan filter berlainan atau periksa ejaan pencarian Anda di kotak pencarian.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map((p) => {
              const countInCart = cart.find(i => i.product.id === p.id)?.quantity || 0;
              const isOutOfStock = p.stock <= 0;
              return (
                <button
                  key={p.id}
                  disabled={isOutOfStock}
                  id={`btn-product-${p.id}`}
                  onClick={() => addToCart(p)}
                  className={`text-left bg-white border border-slate-200 rounded-2xl p-4 flex flex-col justify-between transition-all duration-200 shadow-xs relative cursor-pointer hover:shadow-md hover:border-slate-300 ${
                    isOutOfStock ? 'opacity-60 cursor-not-allowed bg-slate-100' : ''
                  }`}
                >
                  {/* Badge quantity counter inside cart */}
                  {countInCart > 0 && (
                    <span id={`cart-count-${p.id}`} className="absolute top-2.5 right-2.5 bg-indigo-600 text-white text-[10px] px-2 py-0.5 rounded-full font-bold shadow-sm inline-flex items-center">
                      {countInCart} Di Keranjang
                    </span>
                  )}

                  {/* Aesthetic placeholder icon / color banner */}
                  <div className={`w-full aspect-square rounded-xl mb-3.5 flex flex-col items-center justify-center border border-slate-100 ${p.color ? p.color.replace(/emerald/g, 'indigo') : "bg-indigo-50 text-indigo-700"}`}>
                    <span className="text-2xl font-black">{p.name.substring(0, 2).toUpperCase()}</span>
                    <span className="font-mono text-[9px] mt-1 opacity-75">{p.sku}</span>
                  </div>

                  <div>
                    <h4 className="font-bold text-sm text-slate-800 line-clamp-1">{p.name}</h4>
                    <p className="text-xs text-slate-400 capitalize mt-0.5">{p.category}</p>
                    
                    <div className="mt-3.5 flex items-end justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-semibold">Harga Jual</span>
                        <span className="font-black text-slate-900 text-base font-mono">
                          Rp {p.price.toLocaleString('id-ID')}
                        </span>
                      </div>
                      
                      {/* Stock indicator badge */}
                      <span className={`text-[10px] font-bold px-2 py-1 rounded-sm ${
                        isOutOfStock 
                          ? 'bg-rose-50 text-rose-600' 
                          : p.stock <= 5 
                            ? 'bg-amber-50 text-amber-700 animate-pulse' 
                            : 'bg-indigo-50 text-indigo-700'
                      }`}>
                        {isOutOfStock ? 'Habis' : `Stok: ${p.stock}`}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Right Cart Sidebar Panel */}
      <div className="w-full lg:w-96 bg-white border-t lg:border-t-0 border-slate-200 flex flex-col h-full shrink-0 shadow-lg">
        
        {/* Cart Header */}
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-indigo-50 rounded-lg text-indigo-800">
              <Receipt className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-800 text-sm">Pesanan Aktif</h3>
              <p className="text-[10px] text-slate-400 font-medium">Item & Diskon dihitung otomatis</p>
            </div>
          </div>
          
          {cart.length > 0 && (
            <button
              onClick={clearCart}
              className="text-xs text-rose-500 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 rounded-lg border border-rose-200 font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        {/* Scrollable Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/40">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col justify-center items-center py-24 p-6 text-center text-slate-400">
              <div className="p-4 bg-slate-100 rounded-full mb-3 text-slate-300">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <p className="text-sm font-semibold text-slate-600">Keranjang Belanja Kosong</p>
              <p className="text-xs text-slate-400 mt-1 max-w-[200px]">
                Silakan ketuk produk atau ketikkan SKU untuk menambah ke pesanan.
              </p>
            </div>
          ) : (
            cart.map((item) => {
              const originalPrice = item.product.price * item.quantity;
              const discountedPrice = originalPrice * (1 - item.discountPercent / 100);
              return (
                <div 
                  key={item.product.id}
                  id={`cart-item-${item.product.id}`}
                  className="bg-white p-3.5 rounded-xl border border-slate-100 shadow-xs flex flex-col gap-2.5"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex-1">
                      <span className="font-mono text-[9px] text-slate-400 uppercase tracking-wider block">{item.product.sku}</span>
                      <h4 className="font-bold text-xs text-slate-800 line-clamp-2">{item.product.name}</h4>
                    </div>
                    {/* Delete item wholly button */}
                    <button
                      onClick={() => removeFromCart(item.product.id)}
                      className="text-slate-300 hover:text-rose-500 cursor-pointer p-0.5 rounded transition-colors"
                      title="Hapus item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Quantity control & price */}
                  <div className="flex items-center justify-between mt-1">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateCartQuantity(item.product.id, -1)}
                        className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-l-lg transition-colors cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="px-3.5 py-1 text-xs font-bold text-slate-800 bg-slate-100 font-mono">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => updateCartQuantity(item.product.id, 1)}
                        className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-r-lg transition-colors cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    {/* Costing calculation */}
                    <div className="text-right">
                      {item.discountPercent > 0 && (
                        <span className="text-[10px] text-slate-400 line-through mr-1 font-mono">
                          Rp {(item.product.price * item.quantity).toLocaleString('id-ID')}
                        </span>
                      )}
                      <span className="font-black font-mono text-xs text-slate-800 block">
                        Rp {discountedPrice.toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>

                  {/* Inline item discount selector (high utility POS) */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                    <span className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                      <Percent className="h-3 w-3 text-amber-500" />
                      Diskon Item:
                    </span>
                    <div className="flex gap-1">
                      {[0, 5, 10, 20].map((disc) => (
                        <button
                          key={disc}
                          onClick={() => updateProductDiscount(item.product.id, disc)}
                          className={`text-[9px] font-bold px-2 py-0.5 rounded transition-colors cursor-pointer ${
                            item.discountPercent === disc
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                          }`}
                        >
                          {disc}%
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Dynamic Vouchers apply form */}
        {cart.length > 0 && (
          <div className="p-4 border-t border-slate-100 bg-slate-50/50 space-y-2">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
              <Tag className="h-3.5 w-3.5 text-indigo-600" />
              Kode Kupon Belanja
            </span>
            <form onSubmit={handleApplyVoucher} className="flex gap-1.5">
              <input
                type="text"
                value={voucherCode}
                onChange={(e) => setVoucherCode(e.target.value)}
                placeholder="CONTOH: NGOPIHEMAT"
                className="flex-1 bg-white border border-slate-200 px-3 py-1.5 text-xs font-bold uppercase rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg shrink-0 transition-colors cursor-pointer"
              >
                Gunakan
              </button>
            </form>
            {voucherError && <p className="text-[10px] text-rose-600 font-semibold">{voucherError}</p>}
            {voucherSuccess && <p className="text-[10px] text-indigo-600 font-semibold flex items-center gap-1">
              <CheckCircle className="h-3 w-3" /> {voucherSuccess}
            </p>}
          </div>
        )}

        {/* Invoice Summary and pay triggger */}
        <div className="p-4 border-t border-slate-200 space-y-3 bg-white">
          <div className="space-y-1.5 text-xs text-slate-600">
            <div className="flex justify-between">
              <span>Subtotal Item</span>
              <span className="font-mono text-slate-800">Rp {calculatedSums.subtotal.toLocaleString('id-ID')}</span>
            </div>
            
            {discountRate > 0 && (
              <div className="flex justify-between text-indigo-600 font-semibold">
                <span>Diskon Promo ({discountRate}%)</span>
                <span className="font-mono">- Rp {calculatedSums.discountAmount.toLocaleString('id-ID')}</span>
              </div>
            )}

            {/* Editable Tax Toggler */}
            <div className="flex justify-between items-center py-0.5">
              <div className="flex items-center gap-1">
                <span>Pajak (PPN {taxRate}%)</span>
                <button 
                  onClick={() => setTaxRate(prev => prev === 11 ? 0 : 11)}
                  className="text-[9px] bg-slate-100 hover:bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-bold cursor-pointer transition-colors"
                  title="Klik untuk menghidup/matikan pajak"
                >
                  {taxRate > 0 ? 'Matikan' : 'Aktifkan'}
                </button>
              </div>
              <span className="font-mono text-slate-800">Rp {calculatedSums.taxAmount.toLocaleString('id-ID')}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-dashed border-slate-200 flex justify-between items-center">
            <span className="text-sm font-bold text-slate-800">Total Tagihan</span>
            <span id="grand-total-amount" className="font-black font-mono text-xl text-indigo-600">
              Rp {calculatedSums.total.toLocaleString('id-ID')}
            </span>
          </div>

          <button
            onClick={openPayModal}
            disabled={cart.length === 0}
            id="btn-pay-trigger"
            className={`w-full py-4 px-4 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg transition-all duration-200 text-sm cursor-pointer ${
              cart.length === 0 
                ? 'bg-slate-350 cursor-not-allowed shadow-none' 
                : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-600/10 hover:shadow-indigo-600/20 active:translate-y-0.5'
            }`}
          >
            <Banknote className="h-5 w-5" />
            <span>BAYAR PENJUALAN</span>
          </button>
        </div>
      </div>

      {/* 3. HTML dialog checkout Modal */}
      {isPayModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div 
            id="checkout-payment-modal"
            className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-slate-200 flex flex-col max-h-[90vh]"
          >
            {/* Modal header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-indigo-100 rounded-lg text-indigo-700">
                  <Sparkles className="h-4 w-4" />
                </div>
                <h4 className="font-bold text-slate-800 text-base">Metode & Nominal Pembayaran</h4>
              </div>
              <button 
                onClick={() => setIsPayModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-bold p-1 cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Modal content */}
            <div className="p-5 overflow-y-auto space-y-5 flex-1 text-slate-700">
              
              {tripayActiveTx ? (
                /* Tripay Active Bill Screen */
                <div className="space-y-5 animate-fadeIn">
                  
                  {/* Status header alert banner */}
                  <div className="bg-amber-50 border border-amber-200 text-amber-900 p-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
                      <span className="text-xs font-bold font-sans">MENUNGGU PEMBAYARAN KONSUMEN</span>
                    </div>
                    <span className="text-[10px] font-mono font-bold bg-amber-100 px-2 py-0.5 rounded text-amber-800 self-start sm:self-auto">REF: {tripayActiveTx.reference}</span>
                  </div>

                  {/* Payment channel and transaction amount layout block */}
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col space-y-3">
                    <div className="flex justify-between items-center pb-3 border-b border-slate-200/65">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Virtual Gateway</span>
                        <h5 className="font-extrabold text-sm text-slate-800 mt-0.5">{tripayActiveTx.payment_name}</h5>
                      </div>
                      <span className="text-xs font-black font-mono text-slate-600 bg-white border px-2.5 py-1 rounded-lg">Rp {tripayActiveTx.amount.toLocaleString('id-ID')}</span>
                    </div>

                    {/* QR Code Scan display OR Numeric payment address code display */}
                    {tripayActiveTx.qr_url ? (
                      <div className="flex flex-col items-center justify-center py-2 space-y-3">
                        <div className="p-3 bg-white border border-slate-200 rounded-2xl shadow-sm relative">
                          <img src={tripayActiveTx.qr_url} alt="Tripay QRIS" className="w-44 h-44 object-contain" />
                          <div className="absolute inset-x-0 bottom-2 flex justify-center">
                            <span className="text-[8px] font-mono font-bold bg-indigo-600 text-white px-2 py-0.5 rounded shadow-sm opacity-90 tracking-widest uppercase">SCAN QRIS</span>
                          </div>
                        </div>
                        <p className="text-[10.5px] text-slate-500 text-center max-w-xs leading-relaxed">
                          Tunjukkan QRIS dinamis di atas kepada pelanggan. Dapat di-scan dengan e-wallet (Gopay, ShopeePay, OVO, Dana) atau mobile banking apa saja.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5 py-1">
                        <span className="text-[10px] font-bold text-slate-450 uppercase block">KODE BAYAR / NOMOR VIRTUAL ACCOUNT</span>
                        <div className="bg-white border border-slate-200 p-3.5 rounded-xl flex items-center justify-between shadow-2xs">
                          <span className="font-mono text-lg font-black text-slate-900 tracking-wider select-all">{tripayActiveTx.pay_code}</span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(tripayActiveTx.pay_code || '');
                              alert('Kode bayar berhasil disalin ke clipboard!');
                            }}
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-550 hover:bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 transition-colors cursor-pointer"
                          >
                            Salin Kode
                          </button>
                        </div>
                        <p className="text-[10.5px] text-slate-500 leading-relaxed">
                          Salin kode bayar di atas untuk diserahkan ke pembeli guna merampungkan transfer lewat ATM, Retail Outlets, atau m-Banking.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Accordion payment instructions detail items */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">PANDUAN PEMBAYARAN KONSUMEN</span>
                    <div className="max-h-40 overflow-y-auto space-y-2.5 pr-1 text-slate-600 text-xs">
                      {tripayActiveTx.instructions?.map((inst: any, index: number) => (
                        <div key={index} className="bg-white border rounded-xl p-3 space-y-2.5 self-start shadow-2xs">
                          <h6 className="font-bold text-slate-800 text-[11.5px] flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-black text-[10px]">{index + 1}</span>
                            {inst.title}
                          </h6>
                          <ol className="list-decimal list-inside space-y-1.5 pl-1.5 text-[11px] text-slate-600 leading-relaxed font-sans">
                            {inst.steps?.map((step: string, sIndex: number) => (
                              <li key={sIndex} className="pl-1 text-slate-550">
                                {step.replace("[TOTAL]", tripayActiveTx.amount.toLocaleString('id-ID'))}
                              </li>
                            ))}
                          </ol>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Sandbox/Simulation Control Panel */}
                  <div className="p-3.5 bg-emerald-50 border border-emerald-100 rounded-2xl space-y-2">
                    <div className="flex items-center gap-1.5 text-emerald-800">
                      <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
                      <span className="text-xs font-bold">MODE PENGUJIAN - GATEWAY SIMULASI</span>
                    </div>
                    <p className="text-[10px] text-emerald-700 leading-relaxed">
                      Layar kasir ini terhubung dalam mode simulasi / Tripay sandbox. Anda dapat mensimulasikan notifikasi sukses instan dari API Tripay dengan satu ketukan di bawah untuk merampungkan checkout:
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onSubmitTransaction('TRIPAY', tripayActiveTx.amount, discountRate, taxRate);
                        setIsPayModalOpen(false);
                        setTripayActiveTx(null);
                        setVoucherCode('');
                        setVoucherSuccess('');
                        setDiscountRate(0);
                      }}
                      className="w-full bg-emerald-600 hover:bg-emerald-750 text-white font-black text-xs py-2.5 px-4 rounded-xl shadow-md shadow-emerald-600/10 transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Simulasikan Pembayaran Sukses!
                    </button>
                  </div>
                </div>
              ) : (
                /* Core Payment Selector Screen */
                <>
                  {/* Payment Summary Box */}
                  <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 flex justify-between items-center">
                    <span className="text-xs font-bold text-indigo-800">TOTAL BELANJA</span>
                    <span className="font-mono font-black text-xl text-indigo-700">
                      Rp {calculatedSums.total.toLocaleString('id-ID')}
                    </span>
                  </div>

                  {/* Payment Method Selector Grid */}
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-slate-500 block">PILIH METODE PEMBAYARAN</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('CASH');
                          setAmountPaidInput(calculatedSums.total.toString());
                        }}
                        className={`p-3 border rounded-xl font-semibold text-xs flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                          paymentMethod === 'CASH'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-750 font-bold shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Banknote className="h-4.5 w-4.5" />
                        <span>TUNAI / CASH</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('QRIS');
                          setAmountPaidInput(calculatedSums.total.toString());
                        }}
                        className={`p-3 border rounded-xl font-semibold text-xs flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                          paymentMethod === 'QRIS'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-750 font-bold shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <QrCode className="h-4.5 w-4.5" />
                        <span>PAS-QRIS</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('DEBIT_CREDIT');
                          setAmountPaidInput(calculatedSums.total.toString());
                        }}
                        className={`p-3 border rounded-xl font-semibold text-xs flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                          paymentMethod === 'DEBIT_CREDIT'
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-750 font-bold shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <CreditCard className="h-4.5 w-4.5" />
                        <span>KARTU EDC</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setPaymentMethod('TRIPAY');
                          setAmountPaidInput(calculatedSums.total.toString());
                        }}
                        className={`p-3 border rounded-xl font-semibold text-xs flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                          paymentMethod === 'TRIPAY'
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800 font-bold shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <Wallet className="h-4.5 w-4.5 text-emerald-600" />
                        <span>TRIPAY PG</span>
                      </button>
                    </div>
                  </div>

                  {/* Conditional displays */}
                  {paymentMethod === 'CASH' ? (
                    <div className="space-y-3.5 animate-fadeIn">
                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-1.5">NOMINAL UANG TUNAI DITERIMA</label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-505">Rp</span>
                          <input
                            type="number"
                            id="cash-amount-paid-input"
                            placeholder="0"
                            value={amountPaidInput}
                            onChange={(e) => setAmountPaidInput(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-250 rounded-lg text-sm font-semibold font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all text-slate-800"
                            autoFocus
                          />
                        </div>
                      </div>

                      {/* Cash Presets Quick Choice Buttons */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Uang Pas & Preset Populer</span>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleFastCashPreset(calculatedSums.total)}
                            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg font-mono cursor-pointer"
                          >
                            Uang Pas
                          </button>
                          {[20000, 50000, 100000, 200000].map((preset) => {
                            if (preset >= calculatedSums.total) {
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => handleFastCashPreset(preset)}
                                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-lg font-mono cursor-pointer"
                                >
                                  Rp {preset.toLocaleString('id-ID')}
                                </button>
                              );
                            }
                            return null;
                          })}
                        </div>
                      </div>

                      {/* Change calculation */}
                      {parseFloat(amountPaidInput) >= calculatedSums.total && (
                        <div className="bg-slate-50 border border-slate-150 rounded-xl p-3.5 flex justify-between items-center">
                          <span className="text-xs font-bold text-slate-500">UANG KEMBALIAN</span>
                          <span id="cash-change-amount" className="font-mono font-black text-lg text-amber-600">
                            Rp {(parseFloat(amountPaidInput) - calculatedSums.total).toLocaleString('id-ID')}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : paymentMethod === 'QRIS' ? (
                    <div className="p-4 bg-indigo-50/40 border border-dashed border-indigo-200 rounded-xl flex flex-col items-center justify-center text-center space-y-3.5 animate-fadeIn">
                      <div className="p-4 bg-white border border-slate-200 rounded-xl shadow-xs">
                        <div className="w-40 h-40 bg-slate-100 flex flex-col items-center justify-center relative border border-slate-200">
                          <QrCode className="w-32 h-32 text-slate-900" />
                          <div className="absolute inset-0 flex items-center justify-center bg-white/10 opacity-70">
                            <span className="text-[8px] font-bold font-mono text-slate-505 bg-white/95 p-1 border rounded shadow-xs">KA-QR-{Math.floor(100 + Math.random() * 900)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-black text-slate-800 tracking-wide block">QRIS DILENGKAPI DIGITAL RECEIPT</span>
                        <p className="text-[11px] text-slate-500 max-w-sm leading-relaxed">
                          Dinamis QRIS otomatis dibuat. Pelanggan memindai QR ini melalui GoPay, OVO, ShopeePay, Dana, atau Mobile Banking untuk pembayaran instan Rp {calculatedSums.total.toLocaleString('id-ID')}.
                        </p>
                      </div>
                    </div>
                  ) : paymentMethod === 'DEBIT_CREDIT' ? (
                    <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col items-center justify-center text-center space-y-3 animate-fadeIn">
                      <div className="p-3 bg-white border border-slate-200 rounded-full text-slate-705 shadow-sm">
                        <CreditCard className="h-8 w-8 text-indigo-600 animate-pulse" />
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-slate-700">Simulasi Swipe Kartu EDC</span>
                        <p className="text-[11px] text-slate-500 leading-relaxed max-w-xs mx-auto">
                          Masukkan kartu debit atau kredit pada mesin EDC eksternal. Selesaikan otorisasi tanda tangan atau PIN pelanggan.
                        </p>
                      </div>
                      <span className="text-[10px] font-mono text-indigo-600 bg-indigo-50 border border-indigo-100 px-3 py-1 rounded font-bold">EDC READY - Rp {calculatedSums.total.toLocaleString('id-ID')}</span>
                    </div>
                  ) : (
                    /* TRIPAY CONTROL PANEL */
                    <div className="space-y-3.5 animate-fadeIn">
                      <div>
                        <label className="text-xs font-bold text-slate-500 block mb-2">PILIH CHANNEL PEMBAYARAN TRIPAY</label>
                        {isLoadingChannels ? (
                          <div className="py-10 text-center flex flex-col items-center justify-center space-y-1.5 bg-slate-50 rounded-xl border">
                            <div className="w-6 h-6 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                            <span className="text-[11px] font-bold text-slate-400">Menghubungkan ke Tripay API...</span>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                            {tripayChannels.map((ch) => (
                              <button
                                key={ch.code}
                                type="button"
                                onClick={() => setSelectedChannelCode(ch.code)}
                                className={`p-2.5 border rounded-xl flex items-center gap-2.5 transition-all text-left cursor-pointer ${
                                  selectedChannelCode === ch.code
                                    ? 'border-indigo-500 bg-indigo-50 shadow-xs ring-1 ring-indigo-505'
                                    : 'border-slate-200 bg-white hover:bg-slate-50'
                                }`}
                              >
                                <img src={ch.logo} alt={ch.name} className="h-6 w-auto shrink-0 bg-white p-0.5 rounded border border-slate-100 max-w-[38px] object-contain" />
                                <div className="min-w-0 flex-1">
                                  <span className="font-extrabold text-[10.5px] block text-slate-800 leading-tight truncate">{ch.name}</span>
                                  <span className="text-[9px] font-black text-indigo-600 block leading-none mt-0.5 whitespace-nowrap">
                                    Fee: {ch.fee_merchant ? (ch.fee_merchant.flat > 0 ? `Rp ${ch.fee_merchant.flat}` : `${ch.fee_merchant.percent}%`) : '0.7%'}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Customer Info drawer */}
                      <div className="border border-slate-200 rounded-xl bg-slate-50 p-3.5 space-y-3">
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-700">DATA PELANGGAN</span>
                            <span className="text-[9px] text-indigo-650 bg-indigo-50 border px-1 rounded font-bold">KIRIM STRUK EMAIL</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setIsEditingCustomer(!isEditingCustomer)}
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-500 cursor-pointer flex items-center gap-1"
                          >
                            <Edit2 className="w-3 h-3" />
                            {isEditingCustomer ? 'Selesai' : 'Ubah Data'}
                          </button>
                        </div>

                        {!isEditingCustomer ? (
                          <div className="grid grid-cols-3 gap-2 text-[10.5px]">
                            <div>
                              <span className="text-slate-400 block font-semibold">Nama</span>
                              <span className="font-bold text-slate-750 truncate block">{customerName}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block font-semibold truncate font-sans">Email POS</span>
                              <span className="font-bold text-slate-750 truncate block">{customerEmail}</span>
                            </div>
                            <div>
                              <span className="text-slate-400 block font-semibold">WhatsApp</span>
                              <span className="font-bold font-mono text-slate-750 truncate block">{customerPhone}</span>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2.5 animate-fadeIn text-xs">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] uppercase font-extrabold text-slate-400 block mb-1">Nama Pembeli</label>
                                <input
                                  type="text"
                                  value={customerName}
                                  onChange={(e) => setCustomerName(e.target.value)}
                                  className="w-full p-2 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] uppercase font-extrabold text-slate-400 block mb-1">WhatsApp</label>
                                <input
                                  type="text"
                                  value={customerPhone}
                                  onChange={(e) => setCustomerPhone(e.target.value)}
                                  className="w-full p-2 bg-white border border-slate-200 rounded-lg font-bold font-mono text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                />
                              </div>
                            </div>
                            <div>
                              <label className="text-[9px] uppercase font-extrabold text-slate-400 block mb-1">Alamat Email</label>
                              <input
                                type="email"
                                value={customerEmail}
                                onChange={(e) => setCustomerEmail(e.target.value)}
                                className="w-full p-2 bg-white border border-slate-200 rounded-lg font-bold text-slate-700 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Notification / error input field error warning */}
              {errorInput && (
                <div className="p-3 bg-rose-50 border-l-4 border-rose-500 text-rose-800 text-xs font-semibold rounded-r-lg">
                  {errorInput}
                </div>
              )}
            </div>

            {/* Modal footer submit */}
            <div className="p-5 border-t border-slate-100 flex gap-3 bg-slate-50 rounded-b-2xl">
              {tripayActiveTx ? (
                <button
                  type="button"
                  onClick={() => setTripayActiveTx(null)}
                  className="flex-1 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold py-3 px-4 border border-slate-200 rounded-xl transition-all cursor-pointer uppercase tracking-wider"
                >
                  Kembali & Ganti Metode
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setIsPayModalOpen(false)}
                    className="flex-1 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold py-3 px-4 border border-slate-200 rounded-xl transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  
                  <button
                    type="button"
                    onClick={handleCheckoutSubmit}
                    disabled={isCreatingTripayTx}
                    id="btn-confirm-checkout"
                    className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-3 px-4 rounded-xl shadow-md shadow-indigo-600/10 transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:bg-slate-300 disabled:cursor-wait"
                  >
                    {isCreatingTripayTx ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>PROSES TRIPAY GW...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle className="h-4 w-4" />
                        <span>{paymentMethod === 'TRIPAY' ? 'BUAT TAGIHAN TRIPAY' : 'KONFIRMASI BAYAR'}</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
