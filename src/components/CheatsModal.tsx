import React, { useMemo, useState } from 'react';
import {
  BatteryCharging,
  Bomb,
  Coins,
  Crosshair,
  Heart,
  KeyRound,
  PackagePlus,
  Search,
  Shield,
  Skull,
  Sparkles,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { CATEGORY_LABELS, ITEM_CATALOG, ItemCategory, RARITY_META } from '../game/items';
import { EnemyKind, FloorPickup, ZONE_BOSS_POOLS } from '../game/rogueliteFloor';

interface CheatsModalProps {
  currentFloor: number;
  godMode: boolean;
  onClose: () => void;
  onSpawnItem: (itemId: number) => void;
  onGiveItem: (itemId: number) => void;
  onSpawnEnemy: (kind: EnemyKind) => void;
  onSpawnBoss: (bossKey: string) => void;
  onSpawnPickup: (kind: FloorPickup['kind']) => void;
  onFullHeal: () => void;
  onClearRoom: () => void;
  onGiveResources: () => void;
  onToggleGodMode: () => void;
  onJumpFloor: (floorNum: number) => void;
}

const REGULAR_ENEMIES: Array<{ kind: EnemyKind; label: string; group: string; color: string }> = [
  { kind: 'scout', label: 'Розвідник', group: 'Танки', color: '#DC2626' },
  { kind: 'soldier', label: 'Солдат', group: 'Танки', color: '#EA580C' },
  { kind: 'sniper', label: 'Снайпер', group: 'Танки', color: '#7C3AED' },
  { kind: 'turret', label: 'Турель', group: 'Танки', color: '#475569' },
  { kind: 'bomber', label: 'Бомбардир', group: 'Танки', color: '#B45309' },
  { kind: 'charger', label: 'Таранник', group: 'Танки', color: '#E11D48' },
  { kind: 'splitter', label: 'Розщеплювач', group: 'Танки', color: '#0D9488' },
  { kind: 'mini', label: 'Міні-танк', group: 'Танки', color: '#14B8A6' },
  { kind: 'saw_drone', label: 'Пилко-дрон', group: 'Ближній бій', color: '#F97316' },
  { kind: 'blade_beetle', label: 'Жук-лезо', group: 'Ближній бій', color: '#BE123C' },
  { kind: 'ram_hound', label: 'Таранний пес', group: 'Ближній бій', color: '#D97706' },
  { kind: 'shield_guard', label: 'Щитовик', group: 'Спеціалісти', color: '#2563EB' },
  { kind: 'kamikaze_bot', label: 'Камікадзе-бот', group: 'Спеціалісти', color: '#EF4444' },
  { kind: 'mortar_bug', label: 'Мінометний жук', group: 'Спеціалісти', color: '#9A3412' },
  { kind: 'summoner_hive', label: 'Вулик-спавнер', group: 'Спеціалісти', color: '#9333EA' },
  { kind: 'acid_slug', label: 'Кислотний слимак', group: 'Калюжі', color: '#65A30D' },
  { kind: 'oil_crawler', label: 'Нафтовий повзун', group: 'Калюжі', color: '#334155' },
  { kind: 'flame_bug', label: 'Вогняний жук', group: 'Спеціалісти', color: '#EA580C' },
  { kind: 'frost_orb', label: 'Кріо-сфера', group: 'Спеціалісти', color: '#0284C7' },
  { kind: 'rail_spider', label: 'Рейко-павук', group: 'Спеціалісти', color: '#6D28D9' },
  { kind: 'wasp_drone', label: 'Дрон-оса', group: 'Летуни', color: '#CA8A04' },
  { kind: 'spark_fly', label: 'Іскра-муха', group: 'Летуни', color: '#06B6D4' },
  { kind: 'dart_gnat', label: 'Дротик-комар', group: 'Летуни', color: '#E11D48' },
  { kind: 'ember_moth', label: 'Жаро-моль', group: 'Летуни', color: '#F97316' },
  { kind: 'void_mote', label: 'Порожнеча', group: 'Летуни', color: '#7C3AED' },
];

const ZONE_TITLES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Зона 1 · Навчальний табір (Пов. 1–2)',
  2: 'Зона 2 · Жовта зона (Пов. 3–4)',
  3: 'Зона 3 · Червона зона (Пов. 5–6)',
  4: 'Зона 4 · Територія ворога (Пов. 7–8)',
};

export const CheatsModal: React.FC<CheatsModalProps> = ({
  currentFloor,
  godMode,
  onClose,
  onSpawnItem,
  onGiveItem,
  onSpawnEnemy,
  onSpawnBoss,
  onSpawnPickup,
  onFullHeal,
  onClearRoom,
  onGiveResources,
  onToggleGodMode,
  onJumpFloor,
}) => {
  const [tab, setTab] = useState<'items' | 'enemies' | 'pickups'>('items');
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<ItemCategory | 'all'>('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  const flash = (msg: string) => {
    setFeedback(msg);
  };

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ITEM_CATALOG.filter((it) => {
      if (catFilter !== 'all' && it.category !== catFilter) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.description.toLowerCase().includes(q) ||
        String(it.id).includes(q)
      );
    }).slice(0, 90);
  }, [query, catFilter]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--bg-backdrop)' }}
    >
      <div className="ink-card rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 px-4 py-3 border-b-2 border-[var(--border-btn)]"
          style={{ backgroundColor: 'var(--bg-subpanel)' }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border-2 border-amber-500 flex items-center justify-center text-amber-500 shrink-0">
              <Terminal className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight leading-none text-[var(--text-main)]">
                ЧІТИ / МЕНЮ СПАВНУ
              </h2>
              <p className="text-[11px] font-medium text-[var(--text-muted)] mt-0.5 truncate">
                Миттєвий тест предметів, синергій, ворогів, босів та поверхів · Гаряча клавіша F2
              </p>
            </div>
          </div>
          {feedback && (
            <span className="hidden md:inline-block px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/60 text-emerald-500 text-xs font-bold truncate max-w-[240px]">
              {feedback}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ui-btn px-2.5 py-1.5 rounded-lg flex items-center gap-1 text-xs font-bold shrink-0"
          >
            <X className="w-4 h-4" />
            Закрити
          </button>
        </div>

        {/* Quick utilities strip */}
        <div
          className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center gap-1.5"
          style={{ backgroundColor: 'var(--bg-card)' }}
        >
          <button
            type="button"
            onClick={() => {
              onFullHeal();
              flash('HP + Щит відновлено!');
            }}
            className="ui-btn px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 text-emerald-500"
          >
            <Heart className="w-3.5 h-3.5 fill-current" />
            Повне HP+Щит
          </button>
          <button
            type="button"
            onClick={() => {
              onClearRoom();
              flash('Кімнату зачищено!');
            }}
            className="ui-btn px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 text-rose-500"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Зачистити кімнату
          </button>
          <button
            type="button"
            onClick={() => {
              onGiveResources();
              flash('+20 монет, +5 ключів, +5 бомб');
            }}
            className="ui-btn px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 text-amber-500"
          >
            <Coins className="w-3.5 h-3.5" />
            +20₴ / +5🔑 / +5💣
          </button>
          <button
            type="button"
            onClick={() => {
              onToggleGodMode();
              flash(!godMode ? 'Безсмертя УВІМКНЕНО' : 'Безсмертя ВИМКНЕНО');
            }}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
              godMode ? 'ui-btn-active' : 'ui-btn'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            Безсмертя: {godMode ? 'ВКЛ' : 'ВИКЛ'}
          </button>

          <div className="flex items-center gap-1 ml-auto">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mr-1">
              Поверх:
            </span>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  onJumpFloor(f);
                  flash(`Перехід на поверх ${f}/8`);
                }}
                className={`w-7 h-7 rounded-md text-xs font-extrabold font-mono ${
                  currentFloor === f ? 'ui-btn-active' : 'ui-btn'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Section Tabs */}
        <div
          className="px-4 pt-2.5 pb-2 border-b border-[var(--border-subtle)] flex items-center gap-2"
          style={{ backgroundColor: 'var(--bg-subpanel)' }}
        >
          <button
            type="button"
            onClick={() => setTab('items')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 ${
              tab === 'items' ? 'ui-btn-active' : 'ui-btn'
            }`}
          >
            <PackagePlus className="w-3.5 h-3.5" />
            Предмети ({ITEM_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('enemies')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 ${
              tab === 'enemies' ? 'ui-btn-active' : 'ui-btn'
            }`}
          >
            <Skull className="w-3.5 h-3.5" />
            Вороги і 23 Боси
          </button>
          <button
            type="button"
            onClick={() => setTab('pickups')}
            className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 ${
              tab === 'pickups' ? 'ui-btn-active' : 'ui-btn'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Пікапи на підлогу
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4" style={{ backgroundColor: 'var(--bg-card)' }}>
          {tab === 'items' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Пошук предмета за назвою або ефектом..."
                    className="ui-input w-full pl-8 pr-3 py-1.5 rounded-lg text-xs font-medium"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {(['all', 'passive', 'active', 'consumable'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatFilter(cat)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${
                        catFilter === cat ? 'ui-btn-active' : 'ui-btn'
                      }`}
                    >
                      {cat === 'all' ? 'Усі' : CATEGORY_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {filteredItems.map((it) => {
                  const rar = RARITY_META[it.rarity];
                  return (
                    <div
                      key={it.id}
                      className="ui-subpanel rounded-xl p-2.5 flex flex-col justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-extrabold text-[var(--text-main)] truncate">
                            {it.name}
                          </span>
                          <span
                            className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0"
                            style={{ color: rar.color, backgroundColor: `${rar.color}20` }}
                          >
                            {rar.label}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] leading-snug mt-1 line-clamp-2">
                          {it.description}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() => {
                            onSpawnItem(it.id);
                            flash(`Заспавнено: ${it.name}`);
                          }}
                          className="ui-btn py-1 rounded-md text-[11px] font-bold"
                        >
                          На підлогу
                        </button>
                        <button
                          onClick={() => {
                            onGiveItem(it.id);
                            flash(`Отримано: ${it.name}`);
                          }}
                          className="ui-btn ui-btn-active py-1 rounded-md text-[11px] font-bold"
                        >
                          Взяти
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {filteredItems.length === 0 && (
                <div className="text-center py-8 text-xs font-bold text-[var(--text-muted)]">
                  Нічого не знайдено за запитом «{query}»
                </div>
              )}
            </div>
          )}

          {tab === 'enemies' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)] mb-2 flex items-center gap-1.5">
                  <Crosshair className="w-3.5 h-3.5" />
                  Звичайні вороги ({REGULAR_ENEMIES.length})
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5">
                  {REGULAR_ENEMIES.map((e) => (
                    <button
                      key={e.kind}
                      onClick={() => {
                        onSpawnEnemy(e.kind);
                        flash(`Спавн ворога: ${e.label}`);
                      }}
                      className="ui-btn px-2 py-2 rounded-lg text-left flex flex-col gap-0.5"
                    >
                      <span className="text-xs font-extrabold flex items-center gap-1.5 truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: e.color }}
                        />
                        <span className="truncate">{e.label}</span>
                      </span>
                      <span className="text-[10px] opacity-70">{e.group}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-500 flex items-center gap-1.5">
                  <Skull className="w-3.5 h-3.5" />
                  Боси зон (23 унікальних боси)
                </h3>
                {([1, 2, 3, 4] as const).map((zone) => (
                  <div key={zone} className="ui-subpanel rounded-xl p-2.5">
                    <div className="text-[11px] font-extrabold text-[var(--text-muted)] mb-2">
                      {ZONE_TITLES[zone]}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {ZONE_BOSS_POOLS[zone].map((boss) => (
                        <button
                          key={boss.key}
                          onClick={() => {
                            onSpawnBoss(boss.key);
                            flash(`Спавн боса: ${boss.name}`);
                          }}
                          className="ui-btn px-2.5 py-2 rounded-lg text-left flex items-center gap-2"
                        >
                          <span
                            className="w-3 h-3 rounded-sm shrink-0 border border-black/30"
                            style={{ backgroundColor: boss.color }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold truncate">{boss.name}</div>
                            <div className="text-[10px] opacity-70 mono">
                              HP ×{boss.hpMult.toFixed(2)}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'pickups' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {(
                [
                  { kind: 'coin', label: 'Монета (+1₴)', icon: Coins, color: '#F59E0B' },
                  { kind: 'coin5', label: 'Злиток (+5₴)', icon: Coins, color: '#D97706' },
                  { kind: 'key', label: 'Ключ-карта (+1)', icon: KeyRound, color: '#38BDF8' },
                  { kind: 'bomb', label: 'Бомба (+1)', icon: Bomb, color: '#64748B' },
                  { kind: 'heart', label: 'Серце HP (+2)', icon: Heart, color: '#EF4444' },
                  { kind: 'half_heart', label: 'Пів-серця (+1)', icon: Heart, color: '#F87171' },
                  { kind: 'soul_heart', label: 'Броне-щит (+2)', icon: Shield, color: '#3B82F6' },
                  { kind: 'battery', label: 'Батарея (Заряд)', icon: BatteryCharging, color: '#10B981' },
                ] as const
              ).map((pk) => {
                const Icon = pk.icon;
                return (
                  <button
                    key={pk.kind}
                    onClick={() => {
                      onSpawnPickup(pk.kind);
                      flash(`Заспавнено пікап: ${pk.label}`);
                    }}
                    className="ui-btn p-3.5 rounded-xl flex flex-col items-center justify-center gap-2 text-center"
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: `${pk.color}22`, color: pk.color }}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-extrabold">{pk.label}</span>
                  </button>
                );
              })}
              <button
                onClick={() => {
                  for (const k of ['coin', 'coin5', 'key', 'bomb', 'heart', 'soul_heart', 'battery'] as const) {
                    onSpawnPickup(k);
                  }
                  flash('Заспавнено набір усіх пікапів!');
                }}
                className="ui-btn ui-btn-active p-3.5 rounded-xl flex flex-col items-center justify-center gap-2 text-center col-span-2 sm:col-span-3 md:col-span-4"
              >
                <Zap className="w-5 h-5" />
                <span className="text-xs font-extrabold uppercase tracking-wide">
                  Заспавнити по 1 кожного пікапа (тест фізики відштовхування)
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
