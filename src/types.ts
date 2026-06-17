export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  costPrice: number; // Harga modal untuk penghitungan profit/margin
  stock: number;
  imageUrl?: string;
  color?: string; // Untuk inisial produk jika tidak ada gambar (aesthetic colors)
}

export interface CartItem {
  product: Product;
  quantity: number;
  discountPercent: number; // Diskon khusus produk ini (0 - 100)
}

export type PaymentMethod = 'CASH' | 'QRIS' | 'DEBIT_CREDIT' | 'TRIPAY';

export interface Transaction {
  id: string;
  invoiceNumber: string;
  timestamp: string; // ISO String
  items: {
    productId: string;
    name: string;
    sku: string;
    price: number;
    costPrice: number;
    quantity: number;
    discountPercent: number;
  }[];
  subtotal: number;
  discountRate: number; // Diskon global tambahan %
  discountAmount: number; // Total rupiah potongan diskon tambahan
  taxRate: number; // Persentase pajak % (misal 11% PPN)
  taxAmount: number; // Total rupiah pajak PPN
  total: number;
  paymentMethod: PaymentMethod;
  amountPaid: number;
  change: number;
  cashierName: string;
}

export interface Category {
  id: string;
  name: string;
  icon?: string;
}
