import { useMemo, useState } from 'react';
import { Search, X, TrendingUp, TrendingDown, Trophy } from 'lucide-react';
import { inr, isToday, formatDateTime } from '@/lib/format';
import type { Product, Sale, SaleItem } from '@/lib/types';
import { inputCls } from '@/components/Modal';

interface DayPoint {
  date: string;
  label: string;
  revenue: number;
  profit: number;
  units: number;
  demo?: boolean;
}

interface MonthPoint {
  key: string;
  label: string;
  revenue: number;
  demo: boolean;
}

const CHART_COLORS = ['#059669', '#d97706', '#0e7490', '#b91c1c', '#6d28d9', '#4d7c0f', '#be185d'];

function toTitleCase(s: string): string {
  return s.replace(/[A-Za-z]+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
}

function monthKey(iso: string): string {
  return (iso ?? '').slice(0, 7);
}

function addMonths(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function seedDemoMonthly(liveMap: Map<string, number>, liveUserMonthMin: string): MonthPoint[] {
  const months: MonthPoint[] = [];
  const end = liveUserMonthMin || currentMonthKey();
  // 6 demo months leading into the earliest live month (or current month if none).
  const first = addMonths(end, -6);
  for (let i = 0; i < 6; i++) {
    const key = addMonths(first, i);
    const seasonal = 1 + 0.15 * Math.sin(i * 1.1);
    const base = 42000 * seasonal + ((i * 7919) % 9000);
    months.push({
      key,
      label: monthLabel(key),
      revenue: Math.round(base / 100) * 100,
      demo: true,
    });
  }
  // Continue with live months between first live month and now.
  let cursor = liveUserMonthMin || currentMonthKey();
  const now = currentMonthKey();
  let guard = 0;
  while (cursor <= now && guard < 24) {
    months.push({
      key: cursor,
      label: monthLabel(cursor),
      revenue: liveMap.get(cursor) ?? 0,
      demo: false,
    });
    cursor = addMonths(cursor, 1);
    guard++;
  }
  return months;
}

function MonthTrendChart({ points }: { points: MonthPoint[] }) {
  const W = 680;
  const H = 260;
  const pad = { t: 18, r: 18, b: 36, l: 56 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const maxVal = Math.max(1, ...points.map((p) => p.revenue));
  const bw = points.length > 0 ? Math.min(48, (iw / points.length) * 0.6) : 0;
  const x = (i: number) =>
    pad.l + (points.length > 1 ? (i * iw) / (points.length - 1) : iw / 2) - bw / 2;
  const y = (v: number) => pad.t + ih - (v / maxVal) * ih;
  const gridLines = [0, 0.5, 1].map((f) => ({ v: maxVal * f, y: y(maxVal * f) }));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Monthly sales trend">
      {gridLines.map((g, i) => (
        <g key={i}>
          <line x1={pad.l} y1={g.y} x2={W - pad.r} y2={g.y} stroke="#e7e5e4" strokeWidth="1" />
          <text x={pad.l - 8} y={g.y + 4} textAnchor="end" fontSize="10" fill="#a8a29e">
            {Math.round(g.v).toLocaleString('en-IN')}
          </text>
        </g>
      ))}
      {points.map((p, i) => (
        <g key={p.key}>
          <rect
            x={x(i)}
            y={y(p.revenue)}
            width={bw}
            height={pad.t + ih - y(p.revenue)}
            rx="6"
            fill={p.demo ? '#a7f3d0' : '#059669'}
          >
            <title>{`${p.label} — ${inr(p.revenue)}${p.demo ? ' (demo data)' : ''}`}</title>
          </rect>
          <text x={x(i) + bw / 2} y={H - 12} textAnchor="middle" fontSize="10" fill="#78716c">
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function CategoryDonut({
  data,
}: {
  data: { name: string; value: number }[];
}) {
  const total = data.reduce((s, d) => s + d.value, 0);
  const size = 220;
  const r = 88;
  const stroke = 34;
  const c = size / 2;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-52 h-52 shrink-0" role="img" aria-label="Today's category breakdown">
        <circle cx={c} cy={c} r={r} fill="none" stroke="#f5f5f4" strokeWidth={stroke} />
        {total > 0 &&
          data.map((d, i) => {
            const frac = d.value / total;
            const dash = frac * circ;
            const el = (
              <circle
                key={d.name}
                cx={c}
                cy={c}
                r={r}
                fill="none"
                stroke={CHART_COLORS[i % CHART_COLORS.length]}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${circ - dash}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${c} ${c})`}
              >
                <title>{`${d.name}: ${inr(d.value)}`}</title>
              </circle>
            );
            offset += dash;
            return el;
          })}
        <text x={c} y={c - 6} textAnchor="middle" fontSize="11" fill="#a8a29e">
          Today's Revenue
        </text>
        <text x={c} y={c + 14} textAnchor="middle" fontSize="16" fontWeight="700" fill="#1c1917">
          {inr(total)}
        </text>
      </svg>
      <div className="space-y-2 w-full">
        {data.map((d, i) => (
          <div key={d.name} className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-2 text-stone-700">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ background: CHART_COLORS[i % CHART_COLORS.length] }}
              />
              {d.name}
            </span>
            <span className="font-semibold text-stone-900">{inr(d.value)}</span>
          </div>
        ))}
        {data.length === 0 && (
          <p className="text-sm text-stone-500">No sales recorded today yet.</p>
        )}
      </div>
    </div>
  );
}

export default function AnalyticsTab({
  products,
  sales,
  saleItems,
}: {
  products: Product[];
  sales: Sale[];
  saleItems: SaleItem[];
}) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [popularRange, setPopularRange] = useState<'week' | 'month'>('week');

  const saleDateById = useMemo(
    () => new Map(sales.map((s) => [s.id, s.created_at])),
    [sales]
  );

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  const totalRevenue = useMemo(
    () => sales.reduce((s, x) => s + (x.grand_total ?? 0), 0),
    [sales]
  );
  const totalCost = useMemo(
    () =>
      saleItems.reduce((s, it) => {
        const p = it.product_id ? productMap.get(it.product_id) : undefined;
        return s + (p?.cost_price ?? 0) * (Number(it.quantity) || 0);
      }, 0),
    [saleItems, productMap]
  );
  const netProfit = totalRevenue - totalCost;

  const todayDonut = useMemo(() => {
    const byCategory = new Map<string, number>();
    for (const it of saleItems) {
      const saleDate = it.sale_id ? saleDateById.get(it.sale_id) : undefined;
      if (!saleDate || !isToday(saleDate)) continue;
      const p = it.product_id ? productMap.get(it.product_id) : undefined;
      const cat = p?.category || 'Other';
      const rev = Number(it.line_total) || Number(it.unit_price) * (Number(it.quantity) || 0);
      byCategory.set(cat, (byCategory.get(cat) ?? 0) + rev);
    }
    return [...byCategory.entries()]
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value);
  }, [saleItems, saleDateById, productMap]);

  const monthlyPoints = useMemo(() => {
    const liveMap = new Map<string, number>();
    let minLive: string | null = null;
    for (const s of sales) {
      const key = monthKey(s.created_at);
      if (!key) continue;
      liveMap.set(key, (liveMap.get(key) ?? 0) + (s.grand_total ?? 0));
      if (!minLive || key < minLive) minLive = key;
    }
    return seedDemoMonthly(liveMap, minLive ?? currentMonthKey());
  }, [sales]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || selectedId) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) || (p.category ?? '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [products, query, selectedId]);

  const selected = selectedId ? productMap.get(selectedId) : undefined;

  const productStats = useMemo(() => {
    if (!selectedId) return null;
    let units = 0;
    let revenue = 0;
    for (const it of saleItems) {
      if (it.product_id !== selectedId) continue;
      units += Number(it.quantity) || 0;
      revenue += Number(it.line_total) || Number(it.unit_price) * (Number(it.quantity) || 0);
    }
    const cost = (selected?.cost_price ?? 0) * units;
    return { units, revenue, cost, profit: revenue - cost };
  }, [saleItems, selectedId, selected]);

  const productTrend = useMemo<DayPoint[]>(() => {
    if (!selectedId) return [];
    const byDay = new Map<string, DayPoint>();
    for (const it of saleItems) {
      if (it.product_id !== selectedId) continue;
      const saleDate = it.sale_id ? saleDateById.get(it.sale_id) : undefined;
      if (!saleDate) continue;
      const date = saleDate.slice(0, 10);
      const qty = Number(it.quantity) || 0;
      const rev = Number(it.line_total) || Number(it.unit_price) * qty;
      const cost = (selected?.cost_price ?? 0) * qty;
      const entry = byDay.get(date) ?? {
        date,
        label: formatDateTime(saleDate).split(',')[0],
        revenue: 0,
        profit: 0,
        units: 0,
      };
      entry.revenue += rev;
      entry.profit += rev - cost;
      entry.units += qty;
      byDay.set(date, entry);
    }
    const live = [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
    // Demo baseline weeks leading into the first live day.
    const baseline: DayPoint[] = [];
    const baseRevenue = Math.max(
      400,
      Math.round(((selected?.selling_price ?? 100) * 8) / 10) * 10
    );
    const anchor = live[0]?.date ?? new Date().toISOString().slice(0, 10);
    const anchorTime = new Date(anchor + 'T00:00:00').getTime();
    for (let i = 8; i >= 1; i--) {
      const d = new Date(anchorTime - i * 7 * 24 * 3600 * 1000);
      const wobble = 1 + 0.3 * Math.sin(i * 2.3);
      const rev = Math.round((baseRevenue * wobble) / 10) * 10;
      baseline.push({
        date: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        revenue: rev,
        profit: Math.round(rev * 0.32),
        units: 0,
        demo: true,
      });
    }
    return [...baseline, ...live];
  }, [saleItems, selectedId, selected, saleDateById]);

  const popular = useMemo(() => {
    const now = new Date();
    const start =
      popularRange === 'week'
        ? new Date(now.getTime() - 7 * 24 * 3600 * 1000)
        : new Date(now.getFullYear(), now.getMonth(), 1);
    const resolveName = (it: SaleItem): string => {
      const fromItem = (it.product_name ?? '').trim();
      if (fromItem) return fromItem;
      const fromProduct = it.product_id ? productMap.get(it.product_id) : undefined;
      return fromProduct?.name?.trim() || 'Unnamed product';
    };
    const agg = new Map<string, { name: string; units: number; revenue: number }>();
    for (const it of saleItems) {
      const saleDate = it.sale_id ? saleDateById.get(it.sale_id) : undefined;
      if (!saleDate) continue;
      if (new Date(saleDate) < start) continue;
      const name = resolveName(it);
      const key = name.toLowerCase();
      const entry = agg.get(key) ?? { name, units: 0, revenue: 0 };
      entry.units += Number(it.quantity) || 0;
      entry.revenue += Number(it.line_total) || Number(it.unit_price) * (Number(it.quantity) || 0);
      agg.set(key, entry);
    }
    return [...agg.values()].sort((a, b) => b.units - a.units).slice(0, 8);
  }, [saleItems, saleDateById, popularRange, productMap]);

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            Total Revenue
          </p>
          <p className="mt-2 text-2xl font-bold text-stone-900">{inr(totalRevenue)}</p>
          <p className="mt-1 text-xs text-stone-400">{sales.length} bills</p>
        </div>
        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            Total Cost
          </p>
          <p className="mt-2 text-2xl font-bold text-stone-900">{inr(totalCost)}</p>
          <p className="mt-1 text-xs text-stone-400">Cost of goods sold</p>
        </div>
        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            {netProfit >= 0 ? 'Net Profit' : 'Net Loss'}
          </p>
          <p
            className={`mt-2 text-2xl font-bold ${
              netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {inr(Math.abs(netProfit))}
          </p>
          <p className="mt-1 text-xs text-stone-400">
            {netProfit >= 0 ? 'You are in profit' : 'You are at a loss'}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-stone-200 shadow-sm p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            Total Bills
          </p>
          <p className="mt-2 text-2xl font-bold text-stone-900">{sales.length}</p>
          <p className="mt-1 text-xs text-stone-400">All time</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-6">
        <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-5">
          <p className="text-sm font-semibold text-stone-900 mb-4">
            Today's Sales by Category
          </p>
          <CategoryDonut data={todayDonut} />
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold text-stone-900">Monthly Sales Revenue</p>
            <span className="inline-flex items-center gap-3 text-xs text-stone-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-300" /> Demo history
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-emerald-600" /> Live
              </span>
            </span>
          </div>
          <MonthTrendChart points={monthlyPoints} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 mt-5">
        <div className="lg:col-span-3 rounded-2xl border border-stone-200 bg-white shadow-sm p-5">
          <p className="text-sm font-semibold text-stone-900 mb-3">Product Trend Explorer</p>
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-400" />
            <input
              value={selected ? selected.name : query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedId(null);
              }}
              placeholder="Search a product to see its sales & profit trend..."
              className={inputCls + ' pl-10 pr-10 py-2.5'}
            />
            {selected && (
              <button
                onClick={() => {
                  setSelectedId(null);
                  setQuery('');
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                aria-label="Clear selected product"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            {suggestions.length > 0 && (
              <div className="absolute z-20 mt-2 w-full rounded-xl border border-stone-200 bg-white shadow-lg overflow-hidden">
                {suggestions.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setSelectedId(p.id);
                      setQuery('');
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-stone-50 transition-colors"
                  >
                    <p className="text-sm font-medium text-stone-900">{p.name}</p>
                    <p className="text-xs text-stone-500">
                      {p.category || 'Uncategorised'} &middot; {inr(p.selling_price)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selected && productStats ? (
            <div className="mt-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-stone-50 border border-stone-100 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    Units Sold
                  </p>
                  <p className="mt-1 text-lg font-bold text-stone-900">{productStats.units}</p>
                </div>
                <div className="rounded-xl bg-stone-50 border border-stone-100 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    Revenue
                  </p>
                  <p className="mt-1 text-lg font-bold text-stone-900">{inr(productStats.revenue)}</p>
                </div>
                <div className="rounded-xl bg-stone-50 border border-stone-100 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    Total Cost
                  </p>
                  <p className="mt-1 text-lg font-bold text-stone-900">{inr(productStats.cost)}</p>
                </div>
                <div className="rounded-xl bg-stone-50 border border-stone-100 p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                    {productStats.profit >= 0 ? 'Net Profit' : 'Net Loss'}
                  </p>
                  <p
                    className={`mt-1 text-lg font-bold inline-flex items-center gap-1.5 ${
                      productStats.profit >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {productStats.profit >= 0 ? (
                      <TrendingUp className="w-4 h-4" />
                    ) : (
                      <TrendingDown className="w-4 h-4" />
                    )}
                    {inr(Math.abs(productStats.profit))}
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-stone-500">
                    Weekly sales &amp; profit trend
                  </p>
                  <div className="flex items-center gap-4 text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 rounded bg-emerald-600" /> Revenue
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 rounded bg-amber-600" /> Profit
                    </span>
                  </div>
                </div>
                <ProductTrend points={productTrend} />
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-stone-300 bg-stone-50/50 p-8 text-center">
              <TrendingUp className="w-7 h-7 text-stone-300 mx-auto" />
              <p className="mt-2 text-sm text-stone-500">
                Search and select a product to see its units sold, revenue, cost, and
                sales &amp; profit trend.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm font-semibold text-stone-900 inline-flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" /> Popular Products
            </p>
            <div className="inline-flex rounded-xl border border-stone-200 p-0.5">
              {(['week', 'month'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setPopularRange(r)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    popularRange === r
                      ? 'bg-emerald-600 text-white'
                      : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {r === 'week' ? 'This Week' : 'This Month'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2.5">
            {popular.map((p, i) => (
              <div key={p.name + i} className="flex items-center gap-3">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    i === 0
                      ? 'bg-amber-100 text-amber-700'
                      : i === 1
                        ? 'bg-stone-200 text-stone-700'
                        : i === 2
                          ? 'bg-orange-100 text-orange-700'
                          : 'bg-stone-100 text-stone-500'
                  }`}
                >
                  {i + 1}
                </span>
                <span className="flex-1 min-w-0 text-sm font-medium text-stone-800 truncate">
                  {p.name}
                </span>
                <span className="text-xs text-stone-500 shrink-0">{p.units} units</span>
                <span className="text-sm font-semibold text-stone-900 shrink-0">
                  {inr(p.revenue)}
                </span>
              </div>
            ))}
            {popular.length === 0 && (
              <p className="py-8 text-center text-sm text-stone-500">
                No sales in this period yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProductTrend({ points }: { points: DayPoint[] }) {
  const W = 640;
  const H = 220;
  const pad = { t: 16, r: 16, b: 30, l: 52 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const maxVal = Math.max(1, ...points.map((p) => Math.max(p.revenue, p.profit)));
  const stepX = points.length > 1 ? iw / (points.length - 1) : 0;
  const x = (i: number) => (points.length > 1 ? pad.l + i * stepX : pad.l + iw / 2);
  const y = (v: number) => pad.t + ih - (v / maxVal) * ih;
  const revPts = points.map((p, i) => `${x(i)},${y(p.revenue)}`).join(' ');
  const proPts = points.map((p, i) => `${x(i)},${y(p.profit)}`).join(' ');
  const areaPath =
    points.length > 1
      ? `M ${x(0)},${pad.t + ih} L ${points
          .map((p, i) => `${x(i)},${y(p.revenue)}`)
          .join(' L ')} L ${x(points.length - 1)},${pad.t + ih} Z`
      : '';
  const gridLines = [0, 0.5, 1].map((f) => ({ v: maxVal * f, y: y(maxVal * f) }));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Product trend">
      <defs>
        <linearGradient id="prodRevFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#059669" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#059669" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {gridLines.map((g, i) => (
        <g key={i}>
          <line x1={pad.l} y1={g.y} x2={W - pad.r} y2={g.y} stroke="#e7e5e4" strokeWidth="1" />
          <text x={pad.l - 8} y={g.y + 4} textAnchor="end" fontSize="10" fill="#a8a29e">
            {Math.round(g.v).toLocaleString('en-IN')}
          </text>
        </g>
      ))}
      {areaPath && <path d={areaPath} fill="url(#prodRevFill)" />}
      <polyline points={proPts} fill="none" stroke="#d97706" strokeWidth="2" strokeDasharray="5 4" strokeLinejoin="round" />
      <polyline points={revPts} fill="none" stroke="#059669" strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={`${p.date}-${i}`}>
          <circle cx={x(i)} cy={y(p.revenue)} r="3" fill={p.demo === true ? '#6ee7b7' : '#059669'}>
            <title>{`${p.label} — Revenue ${inr(p.revenue)} · Profit ${inr(p.profit)}${p.demo ? ' (demo)' : ''}`}</title>
          </circle>
          <circle cx={x(i)} cy={y(p.profit)} r="2.5" fill="#d97706">
            <title>{`${p.label} — Revenue ${inr(p.revenue)} · Profit ${inr(p.profit)}${p.demo ? ' (demo)' : ''}`}</title>
          </circle>
        </g>
      ))}
      {points.map((p, i) => {
        const show =
          points.length <= 6 || i === 0 || i === points.length - 1 || i === Math.floor(points.length / 2);
        if (!show) return null;
        return (
          <text
            key={`t-${p.date}-${i}`}
            x={x(i)}
            y={H - 10}
            textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
            fontSize="10"
            fill="#78716c"
          >
            {p.label}
          </text>
        );
      })}
    </svg>
  );
}
