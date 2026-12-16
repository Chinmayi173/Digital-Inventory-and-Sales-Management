export default function CategoryPills({
  categories,
  value,
  onChange,
}: {
  categories: string[];
  value: string;
  onChange: (next: string) => void;
}) {
  const all = ['All', ...categories.filter((c) => c && c !== 'All' && c !== 'Uncategorised')];
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
      {all.map((c) => (
        <button
          key={c}
          onClick={() => onChange(c)}
          className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
            value === c
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
          }`}
        >
          {c}
        </button>
      ))}
    </div>
  );
}
