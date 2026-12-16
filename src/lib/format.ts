import type { CartLine, GstRateGroup } from './types';

export function inr(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  return '\u20B9' + v.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function num(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  return v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function cartTotals(cart: CartLine[]) {
  const subtotal = cart.reduce((s, l) => s + l.product.selling_price * l.qty, 0);
  const gst_amount = cart.reduce(
    (s, l) => s + (l.product.selling_price * l.qty * l.product.gst_rate) / 100,
    0
  );
  return { subtotal, gst_amount, grand_total: subtotal + gst_amount };
}

export function gstBreakdown(cart: CartLine[]): GstRateGroup[] {
  const map = new Map<number, GstRateGroup>();
  for (const l of cart) {
    const taxable = l.product.selling_price * l.qty;
    const gst = (taxable * l.product.gst_rate) / 100;
    const entry = map.get(l.product.gst_rate) ?? { rate: l.product.gst_rate, taxable: 0, gst: 0 };
    entry.taxable += taxable;
    entry.gst += gst;
    map.set(l.product.gst_rate, entry);
  }
  return [...map.values()].sort((a, b) => a.rate - b.rate);
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isToday(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  );
}
