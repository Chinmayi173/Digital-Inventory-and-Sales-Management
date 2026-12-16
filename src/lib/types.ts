export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  cost_price: number;
  selling_price: number;
  gst_rate: number;
  current_stock: number;
  low_stock_threshold: number;
}

export interface Sale {
  id: string;
  invoice_number: string;
  customer_name: string;
  payment_mode: string;
  subtotal: number;
  gst_amount: number;
  grand_total: number;
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  gst_amount: number;
  line_total: number;
}

export interface CartLine {
  product: Product;
  qty: number;
}

export interface StockMovement {
  id: string;
  product_id: string | null;
  movement_type: string | null;
  quantity: number;
  created_at: string;
}

export interface GstRateGroup {
  rate: number;
  taxable: number;
  gst: number;
}
