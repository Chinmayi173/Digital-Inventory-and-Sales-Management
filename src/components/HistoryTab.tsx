import { useMemo, useState } from 'react';
import { Search, Eye } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { inr, formatDateTime } from '@/lib/format';
import type { Sale, SaleItem } from '@/lib/types';
import ReceiptModal, { type ReceiptData, type ReceiptItem } from '@/components/ReceiptModal';

export default function HistoryTab({ sales }: { sales: Sale[] }) {
  const [search, setSearch] = useState('');
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sales;
    return sales.filter(
      (s) =>
        (s.invoice_number ?? '').toLowerCase().includes(q) ||
        (s.customer_name ?? '').toLowerCase().includes(q) ||
        (s.payment_mode ?? '').toLowerCase().includes(q)
    );
  }, [sales, search]);

  async function openReceipt(sale: Sale) {
    setError('');
    setLoading(true);
    const { data, error: itemsError } = await supabase
      .from('sale_items')
      .select('*')
      .eq('sale_id', sale.id);

    setLoading(false);
    if (itemsError) {
      setError(itemsError.message);
      return;
    }
    const rows = (data ?? []) as Partial<SaleItem>[];
    const items: ReceiptItem[] = rows.map((it, idx) => {
      const quantity = Number(it.quantity) || 0;
      const unit_price = Number(it.unit_price) || 0;
      const gst_rate = Number(it.gst_rate) || 0;
      const line_total =
        it.line_total != null && Number(it.line_total)
          ? Number(it.line_total)
          : unit_price * quantity;
      const gst_amount =
        it.gst_amount != null && Number(it.gst_amount)
          ? Number(it.gst_amount)
          : (line_total * gst_rate) / 100;
      return {
        product_name: it.product_name || 'Item',
        quantity,
        unit_price,
        gst_rate,
        gst_amount,
        line_total,
      };
    });
    setReceipt({
      invoice_number: sale.invoice_number,
      customer_name: sale.customer_name ?? '',
      payment_mode: sale.payment_mode ?? '',
      subtotal: sale.subtotal ?? 0,
      gst_amount: sale.gst_amount ?? 0,
      grand_total: sale.grand_total ?? 0,
      created_at: sale.created_at,
      items,
    });
  }

  return (
    <div>
      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by invoice, customer or payment mode..."
          className="w-full rounded-xl border border-stone-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition"
        />
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/60">
                {['Invoice #', 'Customer', 'Payment Mode', 'Grand Total', 'Date', ''].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-stone-500"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-stone-50/50 transition-colors">
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-stone-800">
                    {s.invoice_number}
                  </td>
                  <td className="px-4 py-3 text-stone-600">{s.customer_name || 'Walk-in'}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">
                      {s.payment_mode}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-stone-900">{inr(s.grand_total)}</td>
                  <td className="px-4 py-3 text-stone-500 text-xs">{formatDateTime(s.created_at)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => openReceipt(s)}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-600 disabled:opacity-50"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Receipt
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-sm text-stone-500">
            {sales.length === 0 ? 'No sales yet. Complete your first sale in the POS tab.' : 'No sales match your search.'}
          </div>
        )}
      </div>

      {error && (
        <div className="mt-4 rounded-xl bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {receipt && <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}
