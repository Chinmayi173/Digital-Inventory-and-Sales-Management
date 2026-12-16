import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import Modal, { Field, inputCls } from '@/components/Modal';
import type { Product } from '@/lib/types';

export default function ProductFormModal({
  product,
  categories,
  onClose,
  onSaved,
}: {
  product?: Product;
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const editing = !!product;
  const [form, setForm] = useState({
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    category: product?.category ?? '',
    cost_price: product ? String(product.cost_price) : '',
    selling_price: product ? String(product.selling_price) : '',
    gst_rate: product ? String(product.gst_rate) : '18',
    current_stock: product ? String(product.current_stock) : '0',
    low_stock_threshold: product ? String(product.low_stock_threshold) : '5',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save() {
    if (!form.name.trim() || saving) return;
    setSaving(true);
    setError('');
    const values = {
      name: form.name.trim(),
      sku: form.sku.trim() || null,
      category: form.category.trim() || null,
      cost_price: Number(form.cost_price) || 0,
      selling_price: Number(form.selling_price) || 0,
      gst_rate: Number(form.gst_rate) || 0,
      low_stock_threshold: Number(form.low_stock_threshold) || 0,
    };
    const { error: dbError } = editing
      ? await supabase.from('products').update(values).eq('id', product!.id)
      : await supabase
          .from('products')
          .insert({ ...values, current_stock: Number(form.current_stock) || 0 });
    if (dbError) {
      setError(dbError.message);
      setSaving(false);
      return;
    }
    onSaved();
  }

  return (
    <Modal title={editing ? 'Edit Product' : 'Add Product'} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Product name *">
          <input
            className={inputCls}
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="e.g. Cotton T-Shirt"
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="SKU">
            <input
              className={inputCls}
              value={form.sku}
              onChange={(e) => set('sku', e.target.value)}
              placeholder="SKU-001"
            />
          </Field>
          <Field label="Category">
            <input
              className={inputCls}
              list="category-options"
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
              placeholder="e.g. Beverages"
            />
            <datalist id="category-options">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Cost price (₹)">
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={form.cost_price}
              onChange={(e) => set('cost_price', e.target.value)}
            />
          </Field>
          <Field label="Selling price (₹)">
            <input
              className={inputCls}
              type="number"
              min="0"
              step="0.01"
              value={form.selling_price}
              onChange={(e) => set('selling_price', e.target.value)}
            />
          </Field>
          <Field label="GST rate (%)">
            <select
              className={inputCls}
              value={form.gst_rate}
              onChange={(e) => set('gst_rate', e.target.value)}
            >
              {[0, 5, 12, 18, 28].map((r) => (
                <option key={r} value={r}>
                  {r}%
                </option>
              ))}
            </select>
          </Field>
          {editing ? (
            <Field label="Low stock alert at">
              <input
                className={inputCls}
                type="number"
                min="0"
                value={form.low_stock_threshold}
                onChange={(e) => set('low_stock_threshold', e.target.value)}
              />
            </Field>
          ) : (
            <>
              <Field label="Opening stock">
                <input
                  className={inputCls}
                  type="number"
                  min="0"
                  value={form.current_stock}
                  onChange={(e) => set('current_stock', e.target.value)}
                />
              </Field>
              <Field label="Low stock alert at">
                <input
                  className={inputCls}
                  type="number"
                  min="0"
                  value={form.low_stock_threshold}
                  onChange={(e) => set('low_stock_threshold', e.target.value)}
                />
              </Field>
            </>
          )}
        </div>
        {editing && (
          <p className="text-xs text-stone-500">
            Use Restock to change stock levels — edits here don&apos;t touch stock.
          </p>
        )}
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button
          onClick={onClose}
          className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-50 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={save}
          disabled={!form.name.trim() || saving}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:bg-stone-200 disabled:text-stone-400 transition-colors"
        >
          {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Product'}
        </button>
      </div>
    </Modal>
  );
}
