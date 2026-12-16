import { useMemo, useState } from 'react';
import { Minus, Plus, ShoppingCart, Trash2, BadgeCheck, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { inr, cartTotals, gstBreakdown } from '@/lib/format';
import type { CartLine, Product } from '@/lib/types';
import CategoryPills from '@/components/CategoryPills';

const round2 = (n: number) => Math.round(n * 100) / 100;

function toTitleCase(s: string): string {
  return s.replace(/[A-Za-z]+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
}
import ReceiptModal, { type ReceiptData } from '@/components/ReceiptModal';

const PAYMENT_MODES = ['UPI', 'Cash', 'Card'] as const;

export default function PosTab({
  products,
  onSaleCompleted,
}: {
  products: Product[];
  onSaleCompleted: () => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [paymentMode, setPaymentMode] = useState<(typeof PAYMENT_MODES)[number]>('UPI');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.category).filter(Boolean))].sort(),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        (category === 'All' || p.category === category) &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q))
    );
  }, [products, search, category]);

  const cartMap = useMemo(
    () => new Map(cart.map((l) => [l.product.id, l])),
    [cart]
  );

  const totals = useMemo(() => cartTotals(cart), [cart]);
  const gstGroups = useMemo(() => gstBreakdown(cart), [cart]);

  function addToCart(p: Product) {
    setError('');
    setCart((prev) => {
      const line = prev.find((l) => l.product.id === p.id);
      if (line) {
        if (line.qty >= p.current_stock) return prev;
        return prev.map((l) =>
          l.product.id === p.id ? { ...l, qty: l.qty + 1 } : l
        );
      }
      if (p.current_stock <= 0) return prev;
      return [...prev, { product: p, qty: 1 }];
    });
  }

  function changeQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const next = l.qty + delta;
          if (next > l.product.current_stock) return l;
          if (next <= 0) return null;
          return { ...l, qty: next };
        })
        .filter((l): l is CartLine => l !== null)
    );
  }

  function removeLine(productId: string) {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  }

  async function completeSale() {
    if (cart.length === 0 || saving) return;
    if (!customerName.trim()) {
      setError('Please enter a customer name to complete the sale.');
      return;
    }
    setSaving(true);
    setError('');

    const lines = cart.map((l) => {
      const net = round2(l.product.selling_price * l.qty);
      const gst = round2((net * l.product.gst_rate) / 100);
      return {
        product_id: l.product.id,
        product_name: l.product.name,
        quantity: l.qty,
        unit_price: l.product.selling_price,
        gst_rate: l.product.gst_rate,
        gst_amount: gst,
        line_total: net,
      };
    });
    const subtotal = round2(lines.reduce((s, l) => s + l.line_total, 0));
    const gst_amount = round2(lines.reduce((s, l) => s + l.gst_amount, 0));
    const grand_total = round2(subtotal + gst_amount);

    type SaleRow = {
      id: string;
      invoice_number: string | null;
      customer_name: string | null;
      payment_mode: string | null;
      subtotal: number | null;
      gst_amount: number | null;
      grand_total: number | null;
      created_at: string | null;
    };

    const saleFields = 'id, invoice_number, customer_name, payment_mode, subtotal, gst_amount, grand_total, created_at';
    const baseRow = {
      invoice_number: `INV-${Date.now()}`,
      customer_name: customerName.trim() || null,
      payment_mode: paymentMode,
      subtotal,
      gst_amount,
      grand_total,
    };

    const first = await supabase.from('sales').insert(baseRow).select(saleFields).maybeSingle();
    let saleRow = first.data as SaleRow | null;
    const saleError = first.error;

    if (saleError) {
      // The table may require an invoice number; retry once with a generated one.
      const retry = await supabase
        .from('sales')
        .insert({ ...baseRow, invoice_number: `INV-${Date.now()}` })
        .select(saleFields)
        .maybeSingle();
      if (retry.error || !retry.data) {
        setError((retry.error ?? saleError)?.message ?? 'Could not save the sale. Please try again.');
        setSaving(false);
        return;
      }
      saleRow = retry.data as SaleRow;
    }
    if (!saleRow) {
      setError('The sale could not be saved. Please try again.');
      setSaving(false);
      return;
    }

    const { error: itemsError } = await supabase
      .from('sale_items')
      .insert(lines.map((l) => ({ ...l, sale_id: saleRow!.id })));
    if (itemsError) {
      setError(`The sale was saved, but its items could not be recorded: ${itemsError.message}`);
      setSaving(false);
      return;
    }

    const stockErrors: string[] = [];
    for (const l of lines) {
      const product = cart.find((c) => c.product.id === l.product_id)?.product;
      if (!product) continue;
      const { error } = await supabase
        .from('products')
        .update({ current_stock: Math.max(0, product.current_stock - l.quantity) })
        .eq('id', product.id);
      if (error) stockErrors.push(`${product.name}: ${error.message}`);
    }

    setReceipt({
      invoice_number: saleRow.invoice_number || '—',
      customer_name: saleRow.customer_name ?? customerName.trim(),
      payment_mode: saleRow.payment_mode ?? paymentMode,
      subtotal: saleRow.subtotal ?? subtotal,
      gst_amount: saleRow.gst_amount ?? gst_amount,
      grand_total: saleRow.grand_total ?? grand_total,
      created_at: saleRow.created_at ?? new Date().toISOString(),
      items: lines.map((l) => ({
        product_name: l.product_name,
        quantity: l.quantity,
        unit_price: l.unit_price,
        gst_rate: l.gst_rate,
        gst_amount: l.gst_amount,
        line_total: l.line_total,
      })),
    });
    if (stockErrors.length > 0) {
      setError(`Sale completed, but stock could not be updated for: ${stockErrors.join('; ')}`);
    }
    setCart([]);
    setCustomerName('');
    setSaving(false);
    onSaleCompleted();
  }

  return (
    <div className={cart.length > 0 ? 'grid grid-cols-1 lg:grid-cols-5 gap-6' : 'grid grid-cols-1'}>
      <div className={cart.length > 0 ? 'lg:col-span-3' : ''}>
        <div className="relative">
          <ShoppingCart className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products by name, SKU or category..."
            className="w-full rounded-xl border border-stone-200 bg-white pl-10 pr-4 py-2.5 text-sm text-stone-800 placeholder-stone-400 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition"
          />
        </div>
        <div className="mt-3">
          <CategoryPills categories={categories} value={category} onChange={setCategory} />
        </div>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.map((p) => {
            const inCart = cartMap.get(p.id)?.qty ?? 0;
            const out = p.current_stock <= 0;
            return (
              <button
                key={p.id}
                onClick={() => addToCart(p)}
                disabled={out}
                className={`text-left rounded-2xl border p-4 transition-all ${
                  out
                    ? 'border-stone-200 bg-stone-50 opacity-60 cursor-not-allowed'
                    : 'border-stone-200 bg-white hover:border-emerald-400 hover:shadow-md hover:-translate-y-0.5 active:translate-y-0'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-stone-900 leading-snug">{p.name}</p>
                  {inCart > 0 && (
                    <span className="shrink-0 rounded-full bg-emerald-600 text-white text-xs font-bold px-2 py-0.5">
                      {inCart} in cart
                    </span>
                  )}
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  {p.category || 'Uncategorised'} &middot; {p.sku || 'No SKU'}
                </p>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <p className="text-lg font-bold text-stone-900">{inr(p.selling_price)}</p>
                    <p className="text-[11px] text-stone-400">GST {p.gst_rate}%</p>
                  </div>
                  <span
                    className={`text-xs font-semibold px-2 py-1 rounded-full ${
                      out
                        ? 'bg-red-50 text-red-600'
                        : p.current_stock <= p.low_stock_threshold
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {out ? 'Out of stock' : `${p.current_stock} left`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
        {filtered.length === 0 && (
          <div className="mt-8 text-center text-stone-500 text-sm">
            No products match your search.
          </div>
        )}
      </div>

      {cart.length > 0 && (
      <div className="lg:col-span-2 flex">
        <div className="rounded-2xl border border-stone-200 bg-white shadow-sm flex flex-col w-full lg:sticky lg:top-4 lg:self-start lg:max-h-[calc(100vh-5rem)]">
          <div className="flex items-center justify-between px-5 py-4 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-emerald-600" />
              <h3 className="font-semibold text-stone-900">Cart</h3>
              <span className="text-xs text-stone-400">
                ({cart.reduce((s, l) => s + l.qty, 0)} items)
              </span>
            </div>
            {cart.length > 0 && (
              <button
                onClick={() => setCart([])}
                className="text-xs font-medium text-red-600 hover:text-red-700 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Clear
              </button>
            )}
          </div>

          <div className="px-5 py-4 space-y-3 overflow-y-auto flex-1 min-h-0">
            {cart.length === 0 && (
              <div className="py-10 text-center">
                <ShoppingCart className="w-8 h-8 text-stone-300 mx-auto" />
                <p className="mt-2 text-sm text-stone-400">Click products to add them here</p>
              </div>
            )}
            {cart.map((l) => (
              <div key={l.product.id} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-800 truncate">{l.product.name}</p>
                  <p className="text-xs text-stone-500">
                    {inr(l.product.selling_price)} &middot; GST {l.product.gst_rate}%
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => changeQty(l.product.id, -1)}
                    className="w-7 h-7 rounded-lg border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100 transition-colors"
                    aria-label={`Decrease ${l.product.name}`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-semibold text-stone-900">{l.qty}</span>
                  <button
                    onClick={() => changeQty(l.product.id, 1)}
                    disabled={l.qty >= l.product.current_stock}
                    className="w-7 h-7 rounded-lg border border-stone-200 flex items-center justify-center text-stone-600 hover:bg-stone-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    aria-label={`Increase ${l.product.name}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-20 text-right text-sm font-semibold text-stone-900">
                    {inr(l.product.selling_price * l.qty)}
                  </span>
                  <button
                    onClick={() => removeLine(l.product.id)}
                    className="p-1.5 text-stone-300 hover:text-red-600 transition-colors"
                    aria-label={`Remove ${l.product.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="px-5 py-4 border-t border-stone-100 space-y-3 shrink-0">
            <input
              value={customerName}
              onChange={(e) => {
                setCustomerName(toTitleCase(e.target.value));
                if (error) setError('');
              }}
              placeholder="Customer name *"
              className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition"
            />
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_MODES.map((mode) => (
                <button
                  key={mode}
                  onClick={() => setPaymentMode(mode)}
                  className={`rounded-xl border px-2 py-2 text-sm font-medium transition-colors ${
                    paymentMode === mode
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                      : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-stone-600">
                <span>Subtotal</span>
                <span>{inr(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>GST</span>
                <span>{inr(totals.gst_amount)}</span>
              </div>
              {gstGroups.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {gstGroups.map((g) => (
                    <span
                      key={g.rate}
                      className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] text-stone-500"
                    >
                      GST {g.rate}%: {inr(g.gst)}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-stone-900 pt-1">
                <span>Total</span>
                <span className="text-emerald-700">{inr(totals.grand_total)}</span>
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              onClick={completeSale}
              disabled={cart.length === 0 || saving}
              className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:bg-stone-200 disabled:text-stone-400 transition-colors flex items-center justify-center gap-2"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Completing...
                </>
              ) : (
                <>
                  <BadgeCheck className="w-4 h-4" /> Complete Sale
                </>
              )}
            </button>
          </div>
        </div>
      </div>
      )}

      {receipt && (
        <ReceiptModal
          receipt={receipt}
          onClose={() => setReceipt(null)}
        />
      )}
    </div>
  );
}
