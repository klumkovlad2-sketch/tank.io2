import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  ITEM_CATALOG,
  ItemCategory,
  ItemPool,
  ItemQuality,
  POOL_LABELS,
  QUALITY_META,
  RARITY_META,
} from '../game/items';
import { ItemIcon } from './ItemIcon';

interface ItemCatalogModalProps {
  onClose: () => void;
}

export const ItemCatalogModal: React.FC<ItemCatalogModalProps> = ({ onClose }) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ItemCategory | 'all'>('all');
  const [quality, setQuality] = useState<ItemQuality | 'all'>('all');
  const [pool, setPool] = useState<ItemPool | 'all'>('all');
  const [limit, setLimit] = useState(80);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ITEM_CATALOG.filter((it) => {
      if (category !== 'all' && it.category !== category) return false;
      if (quality !== 'all' && it.quality !== quality) return false;
      if (pool !== 'all' && !it.pools.includes(pool)) return false;
      if (q) {
        return (
          it.name.toLowerCase().includes(q) ||
          it.description.toLowerCase().includes(q) ||
          it.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [query, category, quality, pool]);

  const visible = filtered.slice(0, limit);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6">
      <div className="ink-card flex max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b-2 border-[var(--border-btn)] bg-[var(--bg-card)] px-4 py-3 sm:px-6">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[var(--text-main)] sm:text-xl">
              Каталог предметів
            </h2>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              Показано {visible.length} із {filtered.length} (усього в грі: {ITEM_CATALOG.length})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="ui-btn flex h-9 w-9 items-center justify-center rounded-lg"
            aria-label="Закрити"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-subpanel)] px-4 py-3 sm:flex-row sm:items-center sm:px-6">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(80);
              }}
              placeholder="Пошук за назвою, тегом або ефектом..."
              className="ui-input h-9 w-full rounded-lg pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {(['all', 'passive', 'active', 'consumable', 'pickup'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategory(cat);
                  setLimit(80);
                }}
                className={`h-8 rounded-md px-2.5 text-xs font-semibold ${
                  category === cat ? 'ui-btn-active' : 'ui-btn'
                }`}
              >
                {cat === 'all' ? 'Усі' : CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1">
            <select
              value={quality}
              onChange={(e) => {
                const v = e.target.value;
                setQuality(v === 'all' ? 'all' : (Number(v) as ItemQuality));
                setLimit(80);
              }}
              className="ui-input h-8 rounded-md px-2 text-xs font-semibold outline-none"
            >
              <option value="all">Уся якість (Q0–Q4)</option>
              {([0, 1, 2, 3, 4] as ItemQuality[]).map((q) => (
                <option key={q} value={q}>
                  {QUALITY_META[q].label}
                </option>
              ))}
            </select>

            <select
              value={pool}
              onChange={(e) => {
                setPool(e.target.value as ItemPool | 'all');
                setLimit(80);
              }}
              className="ui-input h-8 rounded-md px-2 text-xs font-semibold outline-none"
            >
              <option value="all">Усі пули</option>
              {(Object.keys(POOL_LABELS) as ItemPool[]).map((p) => (
                <option key={p} value={p}>
                  {POOL_LABELS[p]}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((item) => {
              const qMeta = QUALITY_META[item.quality];
              const rMeta = RARITY_META[item.rarity];
              return (
                <div
                  key={item.id}
                  className="flex items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] p-3"
                >
                  <div
                    className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--border-btn)] text-white shadow-[2px_2px_0px_var(--shadow-color)]"
                    style={{ backgroundColor: item.color }}
                  >
                    <ItemIcon icon={item.icon} className="h-5 w-5" />
                    <span
                      className="absolute -bottom-1.5 -right-1.5 rounded border border-[var(--border-btn)] px-1 font-mono text-[8px] font-bold leading-tight text-white"
                      style={{ backgroundColor: qMeta.border }}
                    >
                      {qMeta.short}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-[var(--text-main)]">{item.name}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      <span style={{ color: qMeta.color }} className="font-bold">
                        {qMeta.label}
                      </span>{' '}
                      · {CATEGORY_LABELS[item.category]}
                      {item.heartCost ? (
                        <span className="font-semibold text-red-500"> · −{item.heartCost}♥</span>
                      ) : item.price > 0 ? (
                        ` · ${item.price}₴`
                      ) : (
                        ''
                      )}
                      <span className="hidden opacity-75 sm:inline"> · {rMeta.label}</span>
                    </div>
                    <div className="mt-1 text-xs leading-snug text-[var(--text-muted)]">
                      {item.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {visible.length < filtered.length && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setLimit((prev) => prev + 100)}
                className="ink-btn ui-btn rounded-lg px-5 py-2 text-xs font-bold"
              >
                Показати ще ({filtered.length - visible.length})
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
