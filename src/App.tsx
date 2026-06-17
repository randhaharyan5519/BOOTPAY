import React, { useState, useEffect } from 'react';
import { ShoppingBag, RefreshCw } from 'lucide-react';
import Sidebar from './components/Sidebar';
import CashierView from './components/CashierView';
import DashboardView from './components/DashboardView';
import InventoryView from './components/InventoryView';
import HistoryView from './components/HistoryView';
import WebhookView from './components/WebhookView';
import { INITIAL_PRODUCTS, INITIAL_CATEGORIES } from './initialData';
import { Product, CartItem, Transaction, PaymentMethod } from './types';

// Firebase core & auth integrations
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  deleteDoc, 
  getDocFromServer,
  writeBatch
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebase';

// Helper function to establish rich starting transactions (if local storage is blank)
const generateInitialTransactions = (productsList: Product[]): Transaction[] => {
  const p1 = productsList.find(p => p.id === 'prod-1') || productsList[0];
  const p2 = productsList.find(p => p.id === 'prod-2') || productsList[1];
  const p4 = productsList.find(p => p.id === 'prod-4') || productsList[3];
  const p7 = productsList.find(p => p.id === 'prod-7') || productsList[2];

  const now = new Date();
  
  // Simulated dates
  const t1 = new Date(now.getTime() - 2.5 * 60 * 60 * 1000).toISOString(); // 2.5 hours ago
  const t2 = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(); // 24 hours ago
  const t3 = new Date(now.getTime() - 47 * 60 * 60 * 1000).toISOString(); // ~2 days ago

  return [
    {
      id: 'tx-starter-1',
      invoiceNumber: `INV-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}17-0435`,
      timestamp: t1,
      items: [
        { productId: p1.id, name: p1.name, sku: p1.sku, price: p1.price, costPrice: p1.costPrice, quantity: 2, discountPercent: 0 },
        { productId: p7.id, name: p7.name, sku: p7.sku, price: p7.price, costPrice: p7.costPrice, quantity: 1, discountPercent: 10 }
      ],
      subtotal: p1.price * 2 + (p7.price * 1 * 0.9), // 44000 + 16200 = 60200
      discountRate: 0,
      discountAmount: 0,
      taxRate: 11,
      taxAmount: Math.round(60200 * 0.11), // 6622
      total: Math.round(60200 * 1.11), // 66822
      paymentMethod: 'CASH',
      amountPaid: 100000,
      change: 100000 - Math.round(60200 * 1.11),
      cashierName: 'Aulia Putri'
    },
    {
      id: 'tx-starter-2',
      invoiceNumber: `INV-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}16-0182`,
      timestamp: t2,
      items: [
        { productId: p4.id, name: p4.name, sku: p4.sku, price: p4.price, costPrice: p4.costPrice, quantity: 1, discountPercent: 0 }
      ],
      subtotal: p4.price, // 25000
      discountRate: 15, // voucher Applied (15% off)
      discountAmount: 3750, // 3750
      taxRate: 0,
      taxAmount: 0,
      total: 21250, // 21250
      paymentMethod: 'QRIS',
      amountPaid: 21250,
      change: 0,
      cashierName: 'Aulia Putri'
    },
    {
      id: 'tx-starter-3',
      invoiceNumber: `INV-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}15-0921`,
      timestamp: t3,
      items: [
        { productId: p2.id, name: p2.name, sku: p2.sku, price: p2.price, costPrice: p2.costPrice, quantity: 1, discountPercent: 0 },
        { productId: p7.id, name: p7.name, sku: p7.sku, price: p7.price, costPrice: p7.costPrice, quantity: 2, discountPercent: 0 }
      ],
      subtotal: p2.price + (p7.price * 2), // 18000 + 36000 = 54000
      discountRate: 0,
      discountAmount: 0,
      taxRate: 11,
      taxAmount: Math.round(54000 * 0.11), // 5940
      total: Math.round(54000 * 1.11), // 59940
      paymentMethod: 'DEBIT_CREDIT',
      amountPaid: 59940,
      change: 0,
      cashierName: 'Rian Kurniawan'
    }
  ];
};

export default function App() {
  // Navigation active tab
  const [activeTab, setActiveTab] = useState('cashier');

  // Core synchronized States
  const [products, setProductsState] = useState<Product[]>([]);
  const [transactions, setTransactionsState] = useState<Transaction[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cashierName, setCashierName] = useState('Aulia Putri');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);

  // Sync products helper (writes updates to Firestore if logged in)
  const setProducts = async (newProductsOrFunc: React.SetStateAction<Product[]>) => {
    let nextProducts: Product[];
    if (typeof newProductsOrFunc === 'function') {
      nextProducts = (newProductsOrFunc as Function)(products);
    } else {
      nextProducts = newProductsOrFunc;
    }

    setProductsState(nextProducts);
    localStorage.setItem('kasir_products', JSON.stringify(nextProducts));

    if (auth.currentUser) {
      try {
        // Sync additions & edits
        for (const p of nextProducts) {
          const existing = products.find(ep => ep.id === p.id);
          if (!existing || JSON.stringify(existing) !== JSON.stringify(p)) {
            await setDoc(doc(db, 'products', p.id), p);
          }
        }
        // Sync deletes
        const deleted = products.filter(ep => !nextProducts.some(np => np.id === ep.id));
        for (const p of deleted) {
          await deleteDoc(doc(db, 'products', p.id));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'products');
      }
    }
  };

  // Sync transactions helper (writes updates to Firestore if logged in)
  const setTransactions = async (newTransactionsOrFunc: React.SetStateAction<Transaction[]>) => {
    let nextTransactions: Transaction[];
    if (typeof newTransactionsOrFunc === 'function') {
      nextTransactions = (newTransactionsOrFunc as Function)(transactions);
    } else {
      nextTransactions = newTransactionsOrFunc;
    }

    setTransactionsState(nextTransactions);
    localStorage.setItem('kasir_transactions', JSON.stringify(nextTransactions));

    if (auth.currentUser) {
      try {
        // Sync additions & edits
        for (const t of nextTransactions) {
          const existing = transactions.find(et => et.id === t.id);
          if (!existing || JSON.stringify(existing) !== JSON.stringify(t)) {
            await setDoc(doc(db, 'transactions', t.id), t);
          }
        }
        // Sync deletes
        const deleted = transactions.filter(et => !nextTransactions.some(nt => nt.id === et.id));
        for (const t of deleted) {
          await deleteDoc(doc(db, 'transactions', t.id));
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'transactions');
      }
    }
  };

  // Load state from custom local storage on mount (immediate load)
  useEffect(() => {
    const savedProducts = localStorage.getItem('kasir_products');
    const savedTransactions = localStorage.getItem('kasir_transactions');
    const savedCashier = localStorage.getItem('kasir_cashier_name');

    let loadedProducts: Product[] = [];
    let loadedTransactions: Transaction[] = [];

    // 1. Load or fall back products
    if (savedProducts) {
      try {
        loadedProducts = JSON.parse(savedProducts);
      } catch {
        loadedProducts = INITIAL_PRODUCTS;
      }
    } else {
      loadedProducts = INITIAL_PRODUCTS;
    }

    // 2. Load or fall back transactions (with adjusted stocks matching starter items)
    if (savedTransactions) {
      try {
        loadedTransactions = JSON.parse(savedTransactions);
      } catch {
        loadedTransactions = generateInitialTransactions(loadedProducts);
      }
    } else {
      loadedTransactions = generateInitialTransactions(loadedProducts);
      
      // Fine-tune products stock counts if generating starter logs for the first time
      loadedProducts = loadedProducts.map(p => {
        if (p.id === 'prod-1') return { ...p, stock: Math.max(0, p.stock - 2) };
        if (p.id === 'prod-7') return { ...p, stock: Math.max(0, p.stock - 3) };
        if (p.id === 'prod-4') return { ...p, stock: Math.max(0, p.stock - 1) };
        if (p.id === 'prod-2') return { ...p, stock: Math.max(0, p.stock - 1) };
        return p;
      });
    }

    if (savedCashier) {
      setCashierName(savedCashier);
    }

    setProductsState(loadedProducts);
    setTransactionsState(loadedTransactions);
    // Write changes back to confirm setup on first load
    localStorage.setItem('kasir_products', JSON.stringify(loadedProducts));
    localStorage.setItem('kasir_transactions', JSON.stringify(loadedTransactions));
  }, []);

  // Connection check and authentication state observer on boot
  useEffect(() => {
    // Validate connection to Firestore
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        console.log("Firebase connection verified.");
      } catch (error) {
        if (error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();

    // Observe login state changes
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser && currentUser.displayName) {
        setCashierName(currentUser.displayName);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  // Real-time synchronization loader
  useEffect(() => {
    if (!user) return;

    // Load and subscribe to Product changes
    const unsubscribeProducts = onSnapshot(collection(db, 'products'), async (snapshot) => {
      if (snapshot.empty) {
        // blank database: upload local items so they are preserved in Cloud
        try {
          const batch = writeBatch(db);
          products.forEach(p => {
            const docRef = doc(db, 'products', p.id);
            batch.set(docRef, p);
          });
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'products');
        }
      } else {
        const remoteProducts: Product[] = [];
        snapshot.forEach(docSnap => {
          remoteProducts.push(docSnap.data() as Product);
        });
        setProductsState(remoteProducts);
        localStorage.setItem('kasir_products', JSON.stringify(remoteProducts));
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'products');
    });

    // Load and subscribe to Transaction changes
    const unsubscribeTransactions = onSnapshot(collection(db, 'transactions'), async (snapshot) => {
      if (snapshot.empty) {
        // blank database: upload local items so they are preserved in Cloud
        try {
          const batch = writeBatch(db);
          transactions.forEach(t => {
            const docRef = doc(db, 'transactions', t.id);
            batch.set(docRef, t);
          });
          await batch.commit();
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, 'transactions');
        }
      } else {
        const remoteTransactions: Transaction[] = [];
        snapshot.forEach(docSnap => {
          remoteTransactions.push(docSnap.data() as Transaction);
        });
        // Sort descending
        remoteTransactions.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        setTransactionsState(remoteTransactions);
        localStorage.setItem('kasir_transactions', JSON.stringify(remoteTransactions));
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'transactions');
    });

    return () => {
      unsubscribeProducts();
      unsubscribeTransactions();
    };
  }, [user]);

  // Auth Action handlers
  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      if (result.user.displayName) {
        setCashierName(result.user.displayName);
      }
      triggerToast(`Selamat datang, ${result.user.displayName}! Cloud terhubung.`);
    } catch (error) {
      triggerToast('Gagal masuk dengan Google. Silakan coba lagi.');
      console.error(error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      triggerToast('Cloud terputus. Mode offline diaktifkan.');
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => {
    localStorage.setItem('kasir_cashier_name', cashierName);
  }, [cashierName]);

  // Toast notifier helper
  const triggerToast = (message: string) => {
    setToastMessage(message);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Submit and register transactions
  const handleSubmitTransaction = (
    paymentMethod: PaymentMethod, 
    amountPaid: number, 
    discountRate: number, 
    taxRate: number
  ) => {
    // 1. Calculate financial details
    let itemsSubtotal = 0;
    const itemRecords = cart.map(item => {
      const originalPrice = item.product.price * item.quantity;
      const discountValue = originalPrice * (item.discountPercent / 100);
      itemsSubtotal += (originalPrice - discountValue);

      return {
        productId: item.product.id,
        name: item.product.name,
        sku: item.product.sku,
        price: item.product.price,
        costPrice: item.product.costPrice,
        quantity: item.quantity,
        discountPercent: item.discountPercent
      };
    });

    const promoDiscountAmount = itemsSubtotal * (discountRate / 100);
    const afterPromoSubtotal = itemsSubtotal - promoDiscountAmount;
    const computedTaxAmount = afterPromoSubtotal * (taxRate / 100);
    const finalInvoiceTotal = Math.round(afterPromoSubtotal + computedTaxAmount);

    const changeAmount = paymentMethod === 'CASH' ? (amountPaid - finalInvoiceTotal) : 0;

    // Generate Invoice ID
    const today = new Date();
    const invoiceSlug = `INV-${today.getFullYear()}${String(today.getMonth()+1).padStart(2,'0')}${String(today.getDate()).padStart(2,'0')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newTransaction: Transaction = {
      id: `tx-user-${Date.now()}`,
      invoiceNumber: invoiceSlug,
      timestamp: today.toISOString(),
      items: itemRecords,
      subtotal: itemsSubtotal,
      discountRate,
      discountAmount: promoDiscountAmount,
      taxRate,
      taxAmount: computedTaxAmount,
      total: finalInvoiceTotal,
      paymentMethod,
      amountPaid,
      change: Math.max(0, changeAmount),
      cashierName
    };

    // 2. Subtract sold stock levels from the products list database
    setProducts((prevProducts) => {
      return prevProducts.map((p) => {
        const itemSold = cart.find(cartItem => cartItem.product.id === p.id);
        if (itemSold) {
          return {
            ...p,
            stock: Math.max(0, p.stock - itemSold.quantity)
          };
        }
        return p;
      });
    });

    // 3. Register Transaction history log
    setTransactions((prevTx) => [newTransaction, ...prevTx]);

    // 4. Reset Cart
    setCart([]);

    // 5. Notify & route
    triggerToast(`Transaksi ${invoiceSlug} Berhasil Diproses!`);
    
    // Automatically display the receipt by routing directly to History log panel
    setActiveTab('history');
    
    // Auto trigger printing after state is rendered
    setTimeout(() => {
      const targetBtn = document.getElementById(`btn-open-receipt-${newTransaction.id}`);
      if (targetBtn) {
        targetBtn.click();
      }
    }, 450);
  };

  // Safe Refund / Cancellation process (restores item store stocks)
  const handleCancelTransaction = (transactionId: string) => {
    const targetTx = transactions.find(tx => tx.id === transactionId);
    if (!targetTx) return;

    // 1. Restore product stock levels
    setProducts((prevProducts) => {
      return prevProducts.map((p) => {
        const itemToReturn = targetTx.items.find(item => item.productId === p.id);
        if (itemToReturn) {
          return {
            ...p,
            stock: p.stock + itemToReturn.quantity
          };
        }
        return p;
      });
    });

    // 2. Filter out refunded ID from history list
    setTransactions(prev => prev.filter(tx => tx.id !== transactionId));
    triggerToast(`Transaksi ${targetTx.invoiceNumber} berhasil dibatalkan. Stok direstur!`);
  };

  // Reset products back to starter default dataset
  const handleResetToDefaults = () => {
    if (confirm('Apakah Anda yakin ingin menyetel ulang seluruh data? Ini akan menghapus semua produk buatan kustom, mengosongkan riwayat transaksi Anda, dan memulihkan 10 menu kopi default.')) {
      localStorage.removeItem('kasir_products');
      localStorage.removeItem('kasir_transactions');
      
      const defaults = INITIAL_PRODUCTS;
      const initialTx = generateInitialTransactions(defaults);
      
      // Stock adjustment matching starter transactions
      const adjustedDefaults = defaults.map(p => {
        if (p.id === 'prod-1') return { ...p, stock: Math.max(0, p.stock - 2) };
        if (p.id === 'prod-7') return { ...p, stock: Math.max(0, p.stock - 3) };
        if (p.id === 'prod-4') return { ...p, stock: Math.max(0, p.stock - 1) };
        if (p.id === 'prod-2') return { ...p, stock: Math.max(0, p.stock - 1) };
        return p;
      });

      setProducts(adjustedDefaults);
      setTransactions(initialTx);
      setCart([]);
      
      localStorage.setItem('kasir_products', JSON.stringify(adjustedDefaults));
      localStorage.setItem('kasir_transactions', JSON.stringify(initialTx));
      triggerToast('Seluruh inventori & riwayat transaksi berhasil disetel ulang ke menu kopi cafe default.');
    }
  };

  return (
    <div className="flex flex-col lg:flex-row h-screen w-screen overflow-hidden bg-slate-900 font-sans select-none print:bg-white print:h-auto print:w-auto">
      
      {/* Dynamic Toast Feedback Overlay Banner */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-slate-900 border border-slate-750 text-white px-5 py-3.5 rounded-xl shadow-2xl flex items-center gap-2.5 animate-fadeIn">
          <span className="p-1 bg-indigo-600 rounded">
            <ShoppingBag className="h-4 w-4 text-white" />
          </span>
          <span className="text-xs font-bold font-sans">{toastMessage}</span>
        </div>
      )}

      {/* Main navigation Sidebar (Indonesian POS headers) */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        cashierName={cashierName}
        setCashierName={setCashierName}
        user={user}
        onLogin={handleLogin}
        onLogout={handleLogout}
      />

      {/* Primary view routers */}
      <main className="flex-1 flex flex-col min-h-0 min-w-0 bg-slate-50 print:bg-white">
        {activeTab === 'cashier' && (
          <CashierView 
            products={products} 
            categories={INITIAL_CATEGORIES} 
            cart={cart}
            setCart={setCart}
            onSubmitTransaction={handleSubmitTransaction}
          />
        )}

        {activeTab === 'dashboard' && (
          <DashboardView 
            transactions={transactions} 
            products={products} 
            setActiveTab={setActiveTab}
          />
        )}

        {activeTab === 'inventory' && (
          <InventoryView 
            products={products}
            categories={INITIAL_CATEGORIES}
            setProducts={setProducts}
            onResetToDefaults={handleResetToDefaults}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView 
            transactions={transactions}
            onCancelTransaction={handleCancelTransaction}
          />
        )}

        {activeTab === 'webhook' && (
          <WebhookView 
            transactions={transactions}
          />
        )}
      </main>

    </div>
  );
}
