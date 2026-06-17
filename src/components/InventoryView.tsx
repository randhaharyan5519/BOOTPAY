import React, { useState, useMemo } from 'react';
import { 
  Plus, 
  Search, 
  Edit2, 
  Trash2, 
  AlertTriangle, 
  RotateCcw, 
  Package, 
  Coins, 
  Filter,
  CheckCircle,
  HelpCircle,
  TrendingDown
} from 'lucide-react';
import { Product, Category } from '../types';

interface InventoryViewProps {
  products: Product[];
  categories: Category[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  onResetToDefaults: () => void;
}

export default function InventoryView({ 
  products, 
  categories, 
  setProducts, 
  onResetToDefaults 
}: InventoryViewProps) {
  
  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Product edit modal state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [targetProductID, setTargetProductID] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('kopi');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stock, setStock] = useState('');
  const [colorClass, setColorClass] = useState('bg-teal-100 text-teal-850 border-teal-300');
  const [formError, setFormError] = useState('');

  // Selected preset colors for product visual circle placeholder
  const colorPresets = [
    { class: 'bg-amber-100 text-amber-800 border-amber-300 shadow-amber-100', name: 'Amber Cokelat' },
    { class: 'bg-emerald-100 text-emerald-800 border-emerald-300 shadow-emerald-100', name: 'Emerald Hijau' },
    { class: 'bg-rose-100 text-rose-850 border-rose-300 shadow-rose-100', name: 'Rose Red' },
    { class: 'bg-sky-100 text-sky-850 border-sky-300 shadow-sky-100', name: 'Sky Blue' },
    { class: 'bg-stone-200 text-stone-800 border-stone-400 shadow-stone-100', name: 'Stone Gray' },
    { class: 'bg-orange-100 text-orange-850 border-orange-300 shadow-orange-100', name: 'Orange Jingga' },
    { class: 'bg-yellow-100 text-yellow-800 border-yellow-300 shadow-yellow-100', name: 'Yellow Kuning' },
    { class: 'bg-violet-100 text-violet-800 border-violet-300 shadow-violet-100', name: 'Violet Ungu' }
  ];

  // Calculated widgets
  const stats = useMemo(() => {
    const totalTypes = products.length;
    const lowStockItems = products.filter(p => p.stock <= 5).length;
    
    let totalAssetValue = 0;
    let totalInvestedValue = 0;
    products.forEach(p => {
      totalAssetValue += (p.price * p.stock);
      totalInvestedValue += (p.costPrice * p.stock);
    });

    return {
      totalTypes,
      lowStockItems,
      totalAssetValue,
      totalInvestedValue,
      potentialProfit: totalAssetValue - totalInvestedValue
    };
  }, [products]);

  // Open modal for a new product
  const handleOpenAddModal = () => {
    setIsEditing(false);
    setTargetProductID('');
    setName('');
    // Auto-generate a descriptive SKU prefix
    setSku(`PROD-${Math.floor(1000 + Math.random() * 9000)}`);
    setCategory('kopi');
    setPrice('');
    setCostPrice('');
    setStock('');
    setColorClass('bg-emerald-100 text-emerald-800 border-emerald-300 shadow-emerald-100');
    setFormError('');
    setIsProductModalOpen(true);
  };

  // Open modal for editing an existing product
  const handleOpenEditModal = (product: Product) => {
    setIsEditing(true);
    setTargetProductID(product.id);
    setName(product.name);
    setSku(product.sku);
    setCategory(product.category);
    setPrice(product.price.toString());
    setCostPrice(product.costPrice.toString());
    setStock(product.stock.toString());
    setColorClass(product.color || 'bg-emerald-100 text-emerald-800 border-emerald-300 shadow-emerald-100');
    setFormError('');
    setIsProductModalOpen(true);
  };

  // Form submit handler with validations
  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const parsedPrice = parseFloat(price);
    const parsedCostPrice = parseFloat(costPrice);
    const parsedStock = parseInt(stock);

    // Validation checks
    if (!name.trim() || !sku.trim()) {
      setFormError('Harap isi Nama Produk dan Kode SKU.');
      return;
    }
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setFormError('Harga Jual harus diisi dengan angka positif.');
      return;
    }
    if (isNaN(parsedCostPrice) || parsedCostPrice < 0) {
      setFormError('Harga Modal harus diisi dengan angka valid (bisa 0).');
      return;
    }
    if (parsedPrice < parsedCostPrice) {
      setFormError('Peringatan: Harga Jual tidak boleh lebih rendah dari Harga Modal.');
      return;
    }
    if (isNaN(parsedStock) || parsedStock < 0) {
      setFormError('Jumlah stok harus diisi dengan angka bulat positif.');
      return;
    }

    // SKU uniqueness control
    const skuConflict = products.find(
      p => p.sku.toLowerCase() === sku.trim().toLowerCase() && p.id !== targetProductID
    );
    if (skuConflict) {
      setFormError(`Kode SKU "${sku}" sudah digunakan oleh produk lain ("${skuConflict.name}").`);
      return;
    }

    if (isEditing) {
      // Edit mode
      setProducts(prev => prev.map(p => 
        p.id === targetProductID 
          ? {
              ...p,
              name: name.trim(),
              sku: sku.trim().toUpperCase(),
              category,
              price: parsedPrice,
              costPrice: parsedCostPrice,
              stock: parsedStock,
              color: colorClass
            }
          : p
      ));
    } else {
      // Create mode
      const newProduct: Product = {
        id: `prod-user-${Date.now()}`,
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        category,
        price: parsedPrice,
        costPrice: parsedCostPrice,
        stock: parsedStock,
        color: colorClass
      };
      setProducts(prev => [...prev, newProduct]);
    }

    setIsProductModalOpen(false);
  };

  // Handler to delete a product
  const handleDeleteProduct = (productId: string, productName: string) => {
    if (confirm(`Apakah Anda yakin ingin menghapus produk "${productName}" secara permanen? Tindakan ini tidak dapat dibatalkan.`)) {
      setProducts(prev => prev.filter(p => p.id !== productId));
    }
  };

  // Quick Inline Stock Adjustment (Add 5 or Reset inline)
  const handleQuickAddStock = (productId: string, increment: number) => {
    setProducts(prevProducts => 
      prevProducts.map(p => 
        p.id === productId ? { ...p, stock: Math.max(0, p.stock + increment) } : p
      )
    );
  };

  // Filter items in the inventory table
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchCategory = selectedCategory === 'all' || p.category === selectedCategory;
      const matchSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.sku.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCategory && matchSearch;
    });
  }, [products, selectedCategory, searchQuery]);

  return (
    <div className="flex-1 p-6 space-y-6 overflow-y-auto bg-slate-50 text-slate-800">
      
      {/* View Header with Trigger buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">Kelola Inventori Produk</h2>
          <p className="text-xs text-slate-500 mt-1">Atur stok, ubah harga, hitung modal, dan tambahkan barang ke etalase toko.</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={onResetToDefaults}
            className="px-4 py-2.5 bg-white border border-slate-200 text-slate-650 hover:bg-slate-150 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Data Cafe
          </button>
          
          <button
            onClick={handleOpenAddModal}
            id="btn-add-product"
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold shadow-md shadow-indigo-600/10 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Tambah Produk Baru
          </button>
        </div>
      </div>

      {/* Stats Widget Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600 shrink-0">
            <Package className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Variasi Produk</span>
            <h4 className="font-black text-2xl font-mono text-slate-800">{stats.totalTypes} <span className="text-xs font-normal text-slate-500">item</span></h4>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-amber-50 rounded-xl text-amber-600 shrink-0">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Peringatan Stok Tipis</span>
            <h4 className={`font-black text-2xl font-mono ${stats.lowStockItems > 0 ? 'text-amber-605 animate-pulse' : 'text-slate-800'}`}>
              {stats.lowStockItems} <span className="text-xs font-normal text-slate-500">item</span>
            </h4>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4">
          <div className="p-3 bg-sky-50 rounded-xl text-sky-600 shrink-0">
            <Coins className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Nilai Modal Inventori</span>
            <h4 className="font-black text-lg font-mono text-slate-800">
              Rp {stats.totalInvestedValue.toLocaleString('id-ID')}
            </h4>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-4 border-l-4 border-l-indigo-500">
          <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600 shrink-0">
            <Coins className="h-6 w-6" />
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Nilai Jual Inventori</span>
            <h4 className="font-black text-lg font-mono text-indigo-600">
              Rp {stats.totalAssetValue.toLocaleString('id-ID')}
            </h4>
          </div>
        </div>
      </div>

      {/* Search and Filters grid */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Ketik kata kunci nama atau kode SKU produk..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto shrink-0 border-t md:border-t-0 pt-3 md:pt-0">
          <Filter className="h-4 w-4 text-slate-400 hidden md:block" />
          <span className="text-xs font-semibold text-slate-500 hidden md:block">Kategori:</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="flex-1 md:w-48 bg-slate-50 border border-slate-200 rounded-lg text-xs p-2 focus:outline-none focus:ring-1 focus:ring-indigo-500 font-medium"
          >
            {categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Main inventory table card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredProducts.length === 0 ? (
          <div className="py-16 text-center">
            <Package className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <h4 className="font-bold text-slate-700 text-sm">Belum Ada Inventori Terpilih</h4>
            <p className="text-slate-400 text-xs mt-1 max-w-xs mx-auto">
              Cobalah ubah kata kunci pencarian, saring kategori, atau ketuk tombol tambah produk baru di atas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                  <th className="py-3 px-4">Produk / SKU</th>
                  <th className="py-3 px-4 capitalize">Kategori</th>
                  <th className="py-3 px-4 text-right">Harga Modal (Beli)</th>
                  <th className="py-3 px-4 text-right">Harga Jual (Retail)</th>
                  <th className="py-3 px-4 text-center">Laba Bersih (%)</th>
                  <th className="py-3 px-4 text-center">Jumlah Stok Toko</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredProducts.map((p) => {
                  // Gross Profit margin calculation: ((Price - Cost) / Price) * 100
                  const marginPercent = p.price > 0 
                    ? Math.round(((p.price - p.costPrice) / p.price) * 100) 
                    : 0;
                  
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/50 transition-colors">
                      {/* Name & SKU */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm ${p.color ? p.color.replace(/emerald/g, 'indigo') : "bg-indigo-50 text-indigo-800"}`}>
                            {p.name.substring(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-slate-800 block line-clamp-1">{p.name}</span>
                            <span className="font-mono text-[9px] text-slate-400 uppercase tracking-wider">{p.sku}</span>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="py-4 px-4 font-semibold text-slate-600 capitalize">
                        {p.category}
                      </td>

                      {/* Cost Price */}
                      <td className="py-4 px-4 text-right font-mono text-slate-600">
                        Rp {p.costPrice.toLocaleString('id-ID')}
                      </td>

                      {/* Price */}
                      <td className="py-4 px-4 text-right font-mono font-bold text-slate-850">
                        Rp {p.price.toLocaleString('id-ID')}
                      </td>

                      {/* Margin % */}
                      <td className="py-4 px-4 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          marginPercent >= 40 
                            ? 'bg-indigo-50 text-indigo-700' 
                            : marginPercent >= 20 
                              ? 'bg-amber-50 text-amber-700' 
                              : 'bg-rose-50 text-rose-700'
                        }`}>
                          {marginPercent}% Untung
                        </span>
                      </td>

                      {/* Stock Level in Store */}
                      <td className="py-4 px-4">
                        <div className="flex items-center justify-center gap-2">
                          {/* Minus 1 stock shortcut */}
                          <button
                            onClick={() => handleQuickAddStock(p.id, -1)}
                            disabled={p.stock <= 0}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-600 w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold cursor-pointer disabled:opacity-50"
                            title="Kurang 1 stok"
                          >
                            -
                          </button>
                          
                          <span className={`w-14 text-center font-mono font-bold px-2 py-0.5 rounded text-[11px] ${
                            p.stock <= 0
                              ? 'bg-rose-150 text-rose-800'
                              : p.stock <= 5
                                ? 'bg-amber-100 text-amber-800 font-bold'
                                : 'bg-slate-100 text-slate-800'
                          }`}>
                            {p.stock <= 0 ? 'Habis' : p.stock}
                          </span>

                          {/* Plus 5 stock shortcut */}
                          <button
                            onClick={() => handleQuickAddStock(p.id, 5)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-600 w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold cursor-pointer"
                            title="Tambah 5 stok"
                          >
                            +5
                          </button>
                        </div>
                      </td>

                      {/* Edit Delete action buttons */}
                      <td className="py-4 px-4 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          onClick={() => handleOpenEditModal(p)}
                          className="p-1 px-2.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 text-slate-500 border border-slate-200 rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1 font-semibold text-[10px]"
                        >
                          <Edit2 className="h-3 w-3" />
                         <span>Ubah</span>
                        </button>

                        <button
                          onClick={() => handleDeleteProduct(p.id, p.name)}
                          className="p-1 px-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 border border-transparent rounded-lg transition-colors cursor-pointer inline-flex items-center"
                          title="Hapus Produk Permanen"
                        >
                          <Trash2 className="h-3 w-3" />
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

      {/* Product Form Modal (HTML mockup standard) */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 flex flex-col">
            
            {/* Modal header */}
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50 rounded-t-2xl">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-indigo-100 text-indigo-750 rounded-lg">
                  <Package className="h-4 w-4" />
                </div>
                <h4 className="font-bold text-slate-800 text-base">{isEditing ? 'Ubah Informasi Produk' : 'Tambah Produk Baru'}</h4>
              </div>
              <button 
                onClick={() => setIsProductModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xl font-black p-1 cursor-pointer"
              >
                &times;
              </button>
            </div>

            {/* Modal Body form */}
            <form onSubmit={handleFormSubmit} className="p-5 space-y-4">
              
              {/* Product name */}
              <div>
                <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">NAMA PRODUK</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Red Velvet Latte Ice"
                  className="w-full border border-slate-200 bg-white px-3 py-2 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 font-semibold"
                  maxLength={40}
                />
              </div>

              {/* SKU & Category side-by-side */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                   <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">KODE SKU / BARCODE</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="e.g. KPS-004"
                    className="w-full border border-slate-200 bg-white px-3 py-2 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    maxLength={15}
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">KATEGORI ETALASE</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full border border-slate-200 bg-white px-3 py-2 rounded-lg text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-705"
                  >
                    {categories.filter(c => c.id !== 'all').map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Prices: Cost and Retail */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">HARGA MODAL (BELI)</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Rp</span>
                    <input
                      type="number"
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                      placeholder="8000"
                      className="w-full border border-slate-200 bg-white pl-8 pr-2 py-2 rounded-lg text-xs font-semibold font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">HARGA JUAL (MEMBUAT RETAIL)</label>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">Rp</span>
                    <input
                      type="number"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="15000"
                      className="w-full border border-slate-200 bg-white pl-8 pr-2 py-2 rounded-lg text-xs font-bold font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                    />
                  </div>
                </div>
              </div>

              {/* Stock and color select */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">STOK WAL AWAL</label>
                  <input
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    placeholder="30"
                    className="w-full border border-slate-200 bg-white px-3 py-2 rounded-lg text-xs font-semibold font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">WARNA VISUAL DISPLAY</label>
                  <select
                    value={colorClass}
                    onChange={(e) => setColorClass(e.target.value)}
                    className="w-full border border-slate-200 bg-white px-3 py-2 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-705"
                  >
                    {colorPresets.map(preset => (
                      <option key={preset.class} value={preset.class}>{preset.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Form errors warnings */}
              {formError && (
                <div className="p-3 bg-rose-50 text-rose-800 border-l-4 border-rose-500 text-xs font-medium rounded-r">
                  {formError}
                </div>
              )}

              {/* Modal controls */}
              <div className="pt-3 flex gap-3.5">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="flex-1 bg-white hover:bg-slate-100 text-slate-705 border border-slate-200 text-xs font-bold py-2.5 px-4 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  id="btn-save-product-modal"
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-md shadow-indigo-600/10 transition-colors cursor-pointer"
                >
                  {isEditing ? 'Simpan Perubahan' : 'Simpan Produk'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
