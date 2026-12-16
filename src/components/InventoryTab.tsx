import { useMemo, useState } from 'react';
import { Plus, PackagePlus, Search, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { inr } from '@/lib/format';
import type { Product, StockMovement } from '@/lib/types';
import Modal, { Field, inputCls } from '@/components/Modal';
import CategoryPills from '@/components/CategoryPills';
import ProductFormModal from '@/components/ProductFormModal';

export default function InventoryTab({
  products,
  stockMovements,
  onChanged,
}: {
  products: Product[];
  stockMovements: StockMovement[];
  onChanged: () => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState<'name' | 'asc' | 'desc'>('name');
  const [showAdd, setShowAdd] = useState(false);
  const [editProduct, setEditProduct] = useState<Product | null>(null);
  const [restockProduct, setRestockProduct] = useState<Product | null>(null);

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

  const lowCount = products.filter((p) => p.current_stock < 10).length;

  const restockCounts = useMemo(() => {
    const month = new Date().toISOString().slice(0, 7);
    const m = new Map<string, number>();
    for (const mv of stockMovements) {
      if ((mv.created_at ?? '').slice(0, 7) === month && mv.product_id) {
        m.set(mv.product_id, (m.get(mv.product_id) ?? 0) + 1);
      }
    }
    return m;
  }, [stockMovements]);

  const sorted = useMemo(() => {
    const list = [...filtered];
    if (sort === 'name') return list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === 'asc') return list.sort((a, b) => a.current_stock - b.current_stock);
    return list.sort((a, b) => b.current_stock - a.current_stock);
  }, [filtered, sort]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-56">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search inventory..."
            className="w-full rounded-xl border border-stone-200 bg-white pl-10 pr-4 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 transition"
          />
        </div>
        {lowCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-100 px-3 py-1.5 text-xs font-semibold text-red-700">
            {lowCount} low stock
          </span>
        )}
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          className="rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-700 outline-none focus:border-emerald-500 transition"
        >
          <option value="name">Sort: Name</option>
          <option value="asc">Low to High Stock</option>
          <option value="desc">High to Low Stock</option>
        </select>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Add Product
        </button>
        <button
          onClick={() => {
            if (products.length === 0) return;
            setRestockProduct(products[0]);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
        >
          <PackagePlus className="w-4 h-4" /> Restock
        </button>
      </div>

      <div className="mt-3 mb-4">
        <CategoryPills categories={categories} value={category} onChange={setCategory} />
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-50/60">
                {['Name', 'SKU', 'Category', 'Cost', 'Selling', 'GST', 'Stock', 'Restocks', ''].map((h) => (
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
              {sorted.map((p) => {
                const low = p.current_stock < 10;
                return (
                  <tr key={p.id} className="hover:bg-stone-50/50 transition-colors group">
                    <td className="px-4 py-3 font-medium text-stone-900">{p.name}</td>
                    <td className="px-4 py-3 text-stone-500 font-mono text-xs">{p.sku}</td>
                    <td className="px-4 py-3 text-stone-600">{p.category}</td>
                    <td className="px-4 py-3 text-stone-600">{inr(p.cost_price)}</td>
                    <td className="px-4 py-3 font-medium text-stone-900">{inr(p.selling_price)}</td>
                    <td className="px-4 py-3 text-stone-600">{p.gst_rate}%</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex min-w-14 justify-center rounded-full px-2.5 py-1 text-xs font-bold ${
                          low ? 'bg-red-100 text-red-700' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {p.current_stock}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex min-w-14 justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${
                          (restockCounts.get(p.id) ?? 0) > 0
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-stone-100 text-stone-500'
                        }`}
                      >
                        {restockCounts.get(p.id) ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => setEditProduct(p)}
                        className="text-xs font-semibold text-stone-500 hover:text-stone-800 mr-3"
                      >
                        <Pencil className="w-3.5 h-3.5 inline" /> Edit
                      </button>
                      <button
                        onClick={() => setRestockProduct(p)}
                        className="text-xs font-semibold text-emerald-700 hover:text-emerald-600"
                      >
                        Restock
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-sm text-stone-500">
            No products found. Add your first product to get started.
          </div>
        )}
      </div>

      {showAdd && (
        <ProductFormModal
          categories={categories}
          onClose={() => setShowAdd(false)}
          onSaved={() => {
            setShowAdd(false);
            onChanged();
          }}
        />
      )}

      {editProduct && (
        <ProductFormModal
          product={editProduct}
          categories={categories}
          onClose={() => setEditProduct(null)}
          onSaved={() => {
            setEditProduct(null);
            onChanged();
          }}
        />
      )}

      {restockProduct && (
        <RestockModal
          product={restockProduct}
          products={products}
          onClose={() => setRestockProduct(null)}
          onSaved={() => {
            setRestockProduct(null);
            onChanged();
          }}
        />
      )}
    </div>
  );
}

function RestockModal({
  product,
  products,
  onClose,
  onSaved,
}: {
  product: Product;
  products: Product[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [productId, setProductId] = useState(product.id);
  const [qty, setQty] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selected = products.find((p) => p.id === productId) ?? product;
  const qtyNum = Number(qty) || 0;

  async function save() {
    if (qtyNum <= 0 || saving) return;
    setSaving(true);
    setError('');

    const { error: updError } = await supabase
      .from('products')
      .update({ current_stock: selected.current_stock + qtyNum })
      .eq('id', selected.id);
    if (updError) {
      setError(updError.message);
      setSaving(false);
      return;
    }
    const { error: movError } = await supabase.from('stock_movements').insert({
      product_id: selected.id,
      movement_type: 'IN',
      quantity: qtyNum,
      notes: 'Restock',
    });
    if (movError) {
      setError(movError.message);
      setSaving(false);
      return;
    }
    onSaved();
  }

  return (
    <Modal title="Restock" onClose={onClose}>
      <div className="space-y-4">
        <Field label="Product">
          <select
            className={inputCls}
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.current_stock} in stock)
              </option>
            ))}
          </select>
        </Field>
        <Field label="Quantity to add">
          <input
            className={inputCls}
            type="number"
            min="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            placeholder="e.g. 50"
            autoFocus
          />
        </Field>
        <div className="rounded-xl bg-stone-50 border border-stone-100 px-3 py-2.5 text-sm text-stone-600">
          New stock level:{' '}
          <span className="font-bold text-stone-900">
            {selected.current_stock + qtyNum}
          </span>{' '}
          units
        </div>
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-100 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button onClick={onClose} className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-50 transition-colors">
          Cancel
        </button>
        <button
          onClick={save}
          disabled={qtyNum <= 0 || saving}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:bg-stone-200 disabled:text-stone-400 transition-colors"
        >
          {saving ? 'Saving...' : 'Add Stock'}
        </button>
      </div>
    </Modal>
  );
}
