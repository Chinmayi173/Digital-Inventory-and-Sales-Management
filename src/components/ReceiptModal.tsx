import { X, Printer, ShoppingBag } from 'lucide-react';
import type { ReactNode } from 'react';
import { inr, formatDateTime } from '@/lib/format';
import type { GstRateGroup } from '@/lib/types';

export interface ReceiptItem {
  product_name: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  gst_amount: number;
  line_total: number;
}

export interface ReceiptData {
  invoice_number: string;
  customer_name: string;
  payment_mode: string;
  subtotal: number;
  gst_amount: number;
  grand_total: number;
  created_at: string;
  items: ReceiptItem[];
}

const TH = 'px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wider text-stone-500';

function gstFromItems(items: ReceiptItem[]): GstRateGroup[] {
  const map = new Map<number, GstRateGroup>();
  for (const it of items) {
    const taxable = it.line_total;
    const gst = (taxable * it.gst_rate) / 100;
    const entry = map.get(it.gst_rate) ?? { rate: it.gst_rate, taxable: 0, gst: 0 };
    entry.taxable += taxable;
    entry.gst += gst;
    map.set(it.gst_rate, entry);
  }
  return [...map.values()].sort((a, b) => a.rate - b.rate);
}

export default function ReceiptModal({
  receipt,
  onClose,
}: {
  receipt: ReceiptData;
  onClose: () => void;
}) {
  const dateLabel = receipt.created_at ? formatDateTime(receipt.created_at) : '';
  const gstGroups = gstFromItems(receipt.items);
  const itemsSubtotal = receipt.items.reduce((s, it) => s + it.line_total, 0);
  const itemsGst = gstGroups.reduce((s, g) => s + g.gst, 0);
  const showSubtotal = itemsSubtotal > 0 ? itemsSubtotal : receipt.subtotal;
  const showGst = itemsGst > 0 ? itemsGst : receipt.gst_amount;
  const showTotal = showSubtotal + showGst;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-stone-950/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg bg-white rounded-2xl shadow-2xl flex flex-col max-h-[90vh] animate-[fadeUp_.18s_ease-out]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-100">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-emerald-600/10 text-emerald-700 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-semibold text-stone-900">Receipt</h3>
              <p className="text-xs text-stone-500">{receipt.invoice_number}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors"
            >
              <Printer className="w-4 h-4" /> Print
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-6 py-5 overflow-y-auto" id="receipt-body">
          <div className="text-center mb-5">
            <p className="text-lg font-bold tracking-tight text-stone-900">My Store</p>
            <p className="text-xs text-stone-500 mt-0.5">Thank you for your purchase!</p>
            <p className="text-xs text-stone-500 mt-1">
              Invoice <span className="font-semibold text-stone-700">{receipt.invoice_number}</span>
              {dateLabel && <span> &middot; {dateLabel}</span>}
            </p>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wide text-stone-400">Customer</p>
              <p className="text-stone-800 font-medium">{receipt.customer_name || 'Walk-in'}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-medium uppercase tracking-wide text-stone-400">Payment</p>
              <p className="text-stone-800 font-medium">{receipt.payment_mode}</p>
            </div>
          </div>

          <table className="w-full text-sm mb-4">
            <thead>
              <tr className="border-b border-stone-200">
                <th className={TH}>Item</th>
                <th className={`${TH} text-center`}>Qty</th>
                <th className={`${TH} text-right`}>GST</th>
                <th className={`${TH} text-right`}>Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {receipt.items.map((it, idx) => {
                const lineTotal = it.line_total || it.unit_price * it.quantity;
                return (
                  <tr key={idx}>
                    <td className="px-3 py-2">
                      <p className="font-medium text-stone-800">{it.product_name}</p>
                      <p className="text-xs text-stone-500">{inr(it.unit_price)} each</p>
                    </td>
                    <td className="px-3 py-2 text-center text-stone-700">{it.quantity}</td>
                    <td className="px-3 py-2 text-right text-stone-600">{it.gst_rate}%</td>
                    <td className="px-3 py-2 text-right font-medium text-stone-900">{inr(lineTotal)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {gstGroups.length > 0 && (
            <div className="rounded-xl bg-stone-50 border border-stone-100 p-3 mb-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-2">GST Summary</p>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-stone-400">
                    <th className="text-left font-medium">Rate</th>
                    <th className="text-right font-medium">Taxable</th>
                    <th className="text-right font-medium">GST</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {gstGroups.map((g) => (
                    <tr key={g.rate}>
                      <td className="py-1 text-stone-700 font-medium">{g.rate}%</td>
                      <td className="py-1 text-right text-stone-600">{inr(g.taxable)}</td>
                      <td className="py-1 text-right text-stone-600">{inr(g.gst)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="space-y-1.5 text-sm border-t border-dashed border-stone-200 pt-3">
            <div className="flex justify-between text-stone-600">
              <span>Subtotal</span>
              <span>{inr(showSubtotal)}</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>GST</span>
              <span>{inr(showGst)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-stone-900 pt-1">
              <span>Grand Total</span>
              <span className="text-emerald-700">{inr(showTotal)}</span>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-stone-100 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
