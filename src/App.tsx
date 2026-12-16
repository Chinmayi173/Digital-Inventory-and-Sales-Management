import { useCallback, useEffect, useMemo, useState } from 'react';
import { LogOut, IndianRupee, TrendingUp, AlertTriangle, Boxes, Store, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { inr, isToday, num } from '@/lib/format';
import type { Product, Sale, SaleItem, StockMovement } from '@/lib/types';
import AuthScreen from '@/components/AuthScreen';
import PosTab from '@/components/PosTab';
import InventoryTab from '@/components/InventoryTab';
import HistoryTab from '@/components/HistoryTab';
import AnalyticsTab from '@/components/AnalyticsTab';

type Tab = 'pos' | 'inventory' | 'analytics' | 'history';

const TABS: { id: Tab; label: string }[] = [
  { id: 'pos', label: 'POS Billing' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'history', label: 'Sales History' },
  { id: 'analytics', label: 'Sales Analytics' },
];

export default function App() {
  const [session, setSession] = useState<boolean>(false);
  const [tab, setTab] = useState<Tab>('pos');
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [businessName, setBusinessName] = useState('');
  const [nameEditing, setNameEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) setSession(!!data.session);
      })
      .catch(() => {
        if (mounted) setSession(false);
      });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => setSession(!!s));
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    const [prodRes, saleRes, itemsRes, movRes] = await Promise.all([
      supabase.from('products').select('*').order('name'),
      supabase.from('sales').select('*').order('created_at', { ascending: false }).limit(500),
      supabase.from('sale_items').select('*'),
      supabase.from('stock_movements').select('*'),
    ]);
    if (prodRes.error || saleRes.error || itemsRes.error || movRes.error) {
      setLoadError(
        (prodRes.error ?? saleRes.error ?? itemsRes.error ?? movRes.error)?.message ??
          'Could not load data. Please check your connection and retry.'
      );
      setLoading(false);
      return;
    }
    setProducts((prodRes.data ?? []) as Product[]);
    setSales((saleRes.data ?? []) as Sale[]);
    setSaleItems((itemsRes.data ?? []) as SaleItem[]);
    setStockMovements((movRes.data ?? []) as StockMovement[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (session) fetchData();
  }, [session, fetchData]);

  useEffect(() => {
    if (!session) return;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        const meta = data.user?.user_metadata ?? {};
        setBusinessName((meta.business_name as string | undefined) ?? '');
      })
      .catch(() => setBusinessName(''));
  }, [session]);

  async function saveBusinessName() {
    const trimmed = nameDraft.trim();
    if (!trimmed) return;
    const { error } = await supabase.auth.updateUser({
      data: { business_name: trimmed },
    });
    if (!error) {
      setBusinessName(trimmed);
      setNameEditing(false);
    }
  }

  const stats = useMemo(() => {
    const todaySales = sales
      .filter((s) => isToday(s.created_at))
      .reduce((sum, s) => sum + (s.grand_total ?? 0), 0);
    const lowStock = products.filter((p) => p.current_stock <= p.low_stock_threshold).length;
    const inventoryValue = products.reduce(
      (sum, p) => sum + p.cost_price * p.current_stock,
      0
    );
    return { todaySales, lowStock, inventoryValue };
  }, [sales, products]);

  async function signOut() {
    await supabase.auth.signOut();
  }

  if (!session) {
    return <AuthScreen onSignedIn={() => setSession(true)} />;
  }

  return (
    <div className="min-h-screen bg-stone-100">
      <header className="bg-stone-900 text-white print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center">
              <Store className="w-5 h-5" />
            </span>
            <div>
              {nameEditing ? (
                <div className="flex items-center gap-2">
                  <input
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    placeholder="Business name"
                    autoFocus
                    className="rounded-lg bg-stone-800 border border-stone-600 px-2.5 py-1 text-base font-bold tracking-tight text-white outline-none focus:border-emerald-500 w-56"
                  />
                  <button
                    onClick={saveBusinessName}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setNameEditing(false)}
                    className="text-xs text-stone-400 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold tracking-tight leading-tight">
                    {businessName || 'My Store POS'}
                  </h1>
                  <button
                    onClick={() => {
                      setNameDraft(businessName);
                      setNameEditing(true);
                    }}
                    className="rounded-md p-1 text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
                    aria-label="Edit business name"
                    title={businessName ? 'Edit business name' : 'Set business name'}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <p className="text-xs text-stone-400">Digital Inventory &amp; Sales</p>
            </div>
          </div>
          <button
            onClick={signOut}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-700 px-3.5 py-2 text-sm font-medium text-stone-200 hover:bg-stone-800 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 print:hidden">
          <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                Today's Sales
              </span>
              <span className="w-9 h-9 rounded-xl bg-emerald-600/10 text-emerald-700 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-stone-900">{inr(stats.todaySales)}</p>
          </div>

          <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                Low Stock
              </span>
              <span className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-stone-900">
              {num(stats.lowStock)}
              <span className="ml-1 text-sm font-medium text-stone-400">items</span>
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                Inventory Value
              </span>
              <span className="w-9 h-9 rounded-xl bg-stone-900/5 text-stone-700 flex items-center justify-center">
                <Boxes className="w-5 h-5" />
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-stone-900 flex items-center">
              <IndianRupee className="w-5 h-5 mr-0.5 text-stone-400" />
              {num(stats.inventoryValue)}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <div className="inline-flex rounded-2xl bg-white border border-stone-200 shadow-sm p-1 print:hidden">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 sm:px-5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={fetchData}
            disabled={loading}
            className="text-xs font-semibold text-stone-500 hover:text-stone-800 disabled:opacity-50 print:hidden"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loadError && (
          <div className="mt-4 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700 print:hidden">
            {loadError}
          </div>
        )}

        <div className="mt-5">
          {loading && products.length === 0 ? (
            <div className="py-20 text-center text-sm text-stone-400">Loading your data...</div>
          ) : (
            <>
              {tab === 'pos' && <PosTab products={products} onSaleCompleted={fetchData} />}
              {tab === 'inventory' && (
                <InventoryTab
                  products={products}
                  stockMovements={stockMovements}
                  onChanged={fetchData}
                />
              )}
              {tab === 'history' && <HistoryTab sales={sales} />}
              {tab === 'analytics' && (
                <AnalyticsTab products={products} sales={sales} saleItems={saleItems} />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
