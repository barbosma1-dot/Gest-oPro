export type PaymentMethod = 'dinheiro' | 'cartao' | 'pix';

export interface Branch {
  id: string;
  name: string;
  join_code: string;
  created_at: string;
}

export interface Profile {
  id: string;
  branch_id: string;
  full_name: string;
  role: 'admin' | 'gerente' | 'vendedor';
}

export interface Product {
  id: string;
  branch_id: string;
  name: string;
  description?: string | null;
  image_url?: string;
  barcode?: string | null;
  cost_price: number;
  sale_price: number;
  stock_quantity: number;
  min_stock_level: number;
  category: string;
  created_at: string;
}

export interface CashSession {
  id: string;
  branch_id: string;
  opened_at: string;
  closed_at?: string;
  opening_balance: number;
  closing_balance?: number;
  status: 'open' | 'closed';
  user_id: string;
}

export interface Sale {
  id: string;
  branch_id: string;
  session_id: string;
  total_amount: number;
  payment_method: PaymentMethod;
  created_at: string;
  items?: SaleItem[];
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string;
  product_name?: string;
  quantity: number;
  unit_price: number;
}
