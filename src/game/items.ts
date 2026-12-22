import { SeededRng } from './rng';
import { buildCatalog800 } from './itemCatalog800';

export type ItemCategory = 'passive' | 'active' | 'consumable' | 'pickup';
export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type ItemQuality = 0 | 1 | 2 | 3 | 4;
export type ItemPool = 'treasure' | 'shop' | 'boss' | 'secret' | 'angel' | 'devil';

export type ItemIconKey =
  | 'heart'
  | 'shield'
  | 'sword'
  | 'bolt'
  | 'flame'
  | 'snowflake'
  | 'crosshair'
  | 'star'
  | 'coin'
  | 'key'
  | 'bomb'
  | 'battery'
  | 'magnet'
  | 'crown'
  | 'dice'
  | 'skull'
  | 'droplet'
  | 'layers'
  | 'orbit'
  | 'sparkles'
  | 'feather'
  | 'wings'
  | 'gear'
  | 'eye'
  | 'gem'
  | 'rocket'
  | 'compass'
  | 'anvil'
  | 'anchor'
  | 'flask'
  | 'chip'
  | 'vortex'
  | 'hourglass'
  | 'biohazard';

export interface ItemStats {
  maxHp?: number;       // +max red hearts (each heart = 2 hp units)
  heal?: number;        // heal hp units
  soulHearts?: number;  // +blue armor hp units
  damage?: number;      // flat damage delta
  damageMult?: number;  // multiplier delta e.g. 0.15 = +15%
  fireRate?: number;    // shots/sec bonus
  moveSpeed?: number;   // px/s bonus
  bulletSpeed?: number; // px/s bonus
  bulletSize?: number;  // radius bonus
  range?: number;       // bullet max lifetime sec bonus
  ricochet?: number;    // extra wall bounces
  luck?: number;        // luck stat delta
  critChance?: number;  // 0..1 bonus
  armor?: number;       // flat damage reduction / block percent (0..0.5)
  coins?: number;
  keys?: number;
  bombs?: number;
  extraShots?: number;  // +1 parallel/fan projectile
  pierce?: boolean;
  homing?: boolean;
  explosive?: boolean;
  freeze?: boolean;
  burn?: boolean;
  vampirism?: boolean;
  chainLightning?: boolean;
  laserSight?: boolean;
  rangefinder?: boolean;
  ricochetSight?: boolean;
  magnet?: boolean;
  orbitalShield?: boolean;
  giantShot?: boolean;
  splitShot?: boolean;
  flying?: boolean;     // hover over ravines (still blocked by tall pillars!)
  // === Attack-Changing Projectile Modifiers ===
  spectral?: boolean;          // ignores interior obstacles/crates/tiles
  continuum?: boolean;         // wraps through opposite room walls
  shieldingBullets?: boolean;  // destroys enemy bullets on contact
  deflectingBullets?: boolean; // reflects enemy bullets back at enemies
  stickyBullets?: boolean;     // attaches to enemies & explodes after delay
  multiDirectional?: boolean;  // fires 4-way cross pattern
  mergingBullets?: boolean;    // player bullets merge mid-air & burst
  enemyRicochet?: boolean;     // ricochets off enemies too
  bouncingFloor?: boolean;     // hops rhythmically across floor with shockwaves
  boomerang?: boolean;         // slows, reverses, flies back past player
  orbitalBullets?: boolean;    // orbits around player as protective ring
  beamAlignment?: boolean;     // snaps fired shots onto straight rail
  remoteControl?: boolean;     // steers active shot manually toward aim
  inFlightSteering?: boolean;  // curves bullets gently toward current aim while firing
  antiGravity?: boolean;       // hovers while holding fire, launches on release
  wavePath?: boolean;          // sinusoidal / erratic / spiral trajectory
  dynamicScaling?: boolean;    // grows bigger & stronger with flight distance
  floatingBumping?: boolean;   // slows to hover & pushes sibling shots apart
  auraChain?: boolean;         // damage aura + laser links between shots + chain lightning
  lobbingSplash?: boolean;     // high arc over obstacles + splash blast on landing
  laserBeam?: boolean;         // instant ricocheting piercing laser beam
  homingRocket?: boolean;      // smoke-trail homing rockets with splash blast
  // === Signature Buff + Debuff Roguelite Artifacts ===
  fireRateMult?: number;       // multiplicative fire rate delta e.g. -0.45 or +0.55
  turretTurnMult?: number;     // legacy alias for turretTraverse
  turretTraverse?: number;     // canonical Turret Rotation / Traverse multiplier delta (e.g. +0.35, -0.15)
  brimstoneLaser?: boolean;    // 1.2s charge thick piercing laser breaking bricks
  steelKatana?: boolean;       // wide melee arc sword destroying enemy bullets
  colossusShot?: boolean;      // x2.5 bullet size, breaks stone obstacles
  capMaxRedHearts?: number;    // hard cap on max red hearts (e.g. 2 = 4 hp units)
  microFactory?: boolean;      // spawns allied mini-tank every 10s of combat
  overchargedCapacitor?: boolean; // charge shot up to x2.8 dmg/size; >3s overheats
  nervousSpread?: boolean;     // wide uncontrollable fan spread
  disableDroneAutoAim?: boolean; // disables drone & homing auto-aim
  // === Group III Status Effects ===
  fearChance?: number;         // enemy flees from player
  charmChance?: number;        // hacked enemy attacks nearby enemies
  blindChance?: number;        // enemy misses / shoots randomly
  corrosiveChance?: number;    // enemy takes +35% damage
  gravTrap?: boolean;          // pulls nearby enemies toward impact point
  midasChance?: number;        // turns killed/hit enemy to gold & drops coins
  stunChance?: number;         // paralyzes enemy for 1.2s
  radAura?: boolean;           // damages enemies close to player
  // === Group IV Companions & Orbitals ===
  sawOrbital?: boolean;        // spinning saw orbital damages nearby enemies
  medicDrone?: boolean;        // heals +1 hp every 4 cleared combat rooms
  laserDrone?: boolean;        // companion fires laser shots at enemies
  // === Group VI Economy & Rules ===
  xraySecret?: boolean;        // reveals secret rooms on minimap
  vipDiscount?: boolean;       // 50% off shop items
  freeDoorsOnZeroKeys?: boolean; // opens locked treasure/blockpost when keys === 0
  extraLife?: boolean;         // revive once upon fatal hit with 1 full heart
  compassBossShop?: boolean;   // reveals Boss, Shop, Treasure rooms on minimap
  // === Group VII-A Curse Counters & Light Modules ===
  lightConeMult?: number;      // widens/extends headlight cone in Blackout
  thermalVision?: boolean;     // highlights enemies red through Blackout darkness
  glowingCasings?: boolean;    // leaves glowing floor casings for 10s
  antiConfusion?: boolean;     // full immunity to Confusion curse + dodge
  antiBlindness?: boolean;     // reveals item class/silhouette under Blindness
  hullDetector?: boolean;      // replaces Unknown HP '?' with Green/Yellow/Red badge
  nightOps?: boolean;          // +40% traverse & +15% crit while in Blackout
  lightTracers?: boolean;      // fired bullets illuminate darkness along path
  // === Group VII-B Teardown Voxel & Debris Physics ===
  wallBreakerMult?: number;    // bonus multiplier damage to brick/concrete walls
  wallShrapnel?: boolean;      // wall hits launch 3 sharp shrapnel pieces at enemies
  bulldozerRam?: boolean;      // ramming breaks brick walls without damage
  debrisVacuum?: boolean;      // pulls broken debris for temporary +damage buff
  armorCutter?: boolean;       // bullets damage concrete walls & cover
  wallResonator?: boolean;     // bombs trigger chain-collapse on adjacent bricks
  stoneSkin?: boolean;         // broken tiles in room grant up to +35% block chance
  // === Group VII-C Turret & Hull Interaction ===
  rearTurret?: boolean;        // rear mini-turret auto-fires at enemies behind player
  flickBonus?: boolean;        // rapid turret flick grants +30% next-shot damage
  frontalArmor?: boolean;      // front 90° hull arc mitigates 40% incoming damage
  fanTurret?: boolean;         // rapid turret rotation blows away nearby enemy bullets
  flywheelBonus?: boolean;     // turretTraverse > 1.5x grants +0.45 fireRate
  equalReverse?: boolean;      // reverse speed equals 100% forward speed
  // === Group VII-D Crew & Tank Tactics ===
  fieldCook?: boolean;         // every 2 flawless cleared combat rooms -> +1 soul shield
  dieselTurbo?: boolean;       // stand still 2s -> next move bursts +50% dmg for 3s
  minePusher?: boolean;        // player hull pushes placed bombs/mines across room
  smokeOnLowHp?: boolean;      // dropping below 1 heart releases blinding smoke
  chargePer5Kills?: boolean;   // every 5 kills adds +1 active [Q] charge
}

export type ActiveEffectType =
  | 'reroll'
  | 'bomb_rain'
  | 'freeze_room'
  | 'heal_full'
  | 'shield_dome'
  | 'mega_barrage'
  | 'coin_shower'
  | 'laser_nova'
  | 'dash_blast'
  | 'overdrive'
  | 'orbital_strike'
  | 'teleport_treasure'
  | 'emp_wave'
  | 'combat_clone'
  | 'cement_wall'
  | 'trash_compactor'
  | 'recycle_pedestal';

export type ConsumableEffectType =
  | 'heal_half'
  | 'heal_two'
  | 'soul_two'
  | 'dmg_boost_room'
  | 'speed_boost_room'
  | 'drop_coins'
  | 'drop_keys'
  | 'drop_bombs'
  | 'charge_active'
  | 'reveal_map'
  | 'nuke_room'
  | 'reroll_room'
  | 'luck_up'
  | 'triple_shot_room'
  | 'invuln_short';

export interface RogueliteItem {
  id: number;
  itemCode: string; // e.g. 'item_001' .. 'item_800'
  name: string;
  description: string;
  positives: string[]; // STRICT INVARIANT: positives.length >= 1 for EVERY item
  negatives: string[];
  group: string;
  category: ItemCategory;
  rarity: ItemRarity;
  quality: ItemQuality; // 0 = ризиковий/компромісний, 1 = базовий, 2 = середній, 3 = сильний, 4 = елітний
  pools: ItemPool[];
  heartCost?: number; // paid in red heart containers inside Dark Market (Devil room)
  color: string;
  icon: ItemIconKey;
  price: number;
  stats: ItemStats;
  tags: string[];
  maxCharges?: number;
  activeEffect?: ActiveEffectType;
  consumableEffect?: ConsumableEffectType;
}

export const QUALITY_META: Record<
  ItemQuality,
  { label: string; short: string; color: string; bg: string; border: string; weight: number }
> = {
  0: {
    label: 'Q0 · Ризиковий',
    short: 'Q0',
    color: '#991B1B',
    bg: '#FEF2F2',
    border: '#7F1D1D',
    weight: 10,
  },
  1: {
    label: 'Q1 · Базовий',
    short: 'Q1',
    color: '#475569',
    bg: '#F8FAFC',
    border: '#64748B',
    weight: 30,
  },
  2: {
    label: 'Q2 · Середній',
    short: 'Q2',
    color: '#15803D',
    bg: '#F0FDF4',
    border: '#16A34A',
    weight: 32,
  },
  3: {
    label: 'Q3 · Сильний',
    short: 'Q3',
    color: '#1D4ED8',
    bg: '#EFF6FF',
    border: '#2563EB',
    weight: 20,
  },
  4: {
    label: 'Q4 · Елітний',
    short: 'Q4',
    color: '#B45309',
    bg: '#FFFBEB',
    border: '#D97706',
    weight: 8,
  },
};

export const POOL_LABELS: Record<ItemPool, string> = {
  treasure: 'Скарбниця',
  shop: 'Склад',
  boss: 'Бос',
  secret: 'Секрет',
  angel: 'Штаб командування',
  devil: 'Чорний ринок',
};

export const RARITY_META: Record<
  ItemRarity,
  { label: string; color: string; bg: string; border: string; weight: number }
> = {
  common: { label: 'Звичайний', color: '#475569', bg: '#F8FAFC', border: '#64748B', weight: 48 },
  uncommon: { label: 'Незвичайний', color: '#15803D', bg: '#F0FDF4', border: '#16A34A', weight: 28 },
  rare: { label: 'Рідкісний', color: '#1D4ED8', bg: '#EFF6FF', border: '#2563EB', weight: 14 },
  epic: { label: 'Епічний', color: '#7E22CE', bg: '#FAF5FF', border: '#9333EA', weight: 7 },
  legendary: { label: 'Легендарний', color: '#B45309', bg: '#FFFBEB', border: '#D97706', weight: 3 },
};

export const CATEGORY_LABELS: Record<ItemCategory, string> = {
  passive: 'Пасивка',
  active: 'Активка',
  consumable: 'Розхідник',
  pickup: 'Підбір',
};

// Separate consumables (15) and pickups (12) — kept separate from the exact 800-item catalog
// so ITEM_CATALOG has exactly 800 items (item_001 .. item_800), while floor drops work identically.
export const CONSUMABLE_CATALOG: RogueliteItem[] = (
  [
    { name: 'Пляшка нафти', effect: 'heal_half', desc: '+1 HP (пів серця)', color: '#EF4444', icon: 'heart', rarity: 'common', q: 1 },
    { name: 'Каністра регену', effect: 'heal_two', desc: '+4 HP (2 серця)', color: '#DC2626', icon: 'heart', rarity: 'uncommon', q: 2 },
    { name: 'Синя ампула', effect: 'soul_two', desc: '+2 броне-серця', color: '#2563EB', icon: 'shield', rarity: 'uncommon', q: 2 },
    { name: 'Таблетка люті', effect: 'dmg_boost_room', desc: '+60% шкоди на цю кімнату', color: '#EA580C', icon: 'flame', rarity: 'common', q: 1 },
    { name: 'Таблетка вітру', effect: 'speed_boost_room', desc: '+45% швидкості на цю кімнату', color: '#D97706', icon: 'bolt', rarity: 'common', q: 1 },
    { name: 'Мішечок золота', effect: 'drop_coins', desc: 'Дає +6 монет', color: '#CA8A04', icon: 'coin', rarity: 'common', q: 1 },
    { name: 'Зліпок ключа', effect: 'drop_keys', desc: 'Дає +2 ключі', color: '#0284C7', icon: 'key', rarity: 'common', q: 1 },
    { name: 'Пакет пороху', effect: 'drop_bombs', desc: 'Дає +3 міни', color: '#111111', icon: 'bomb', rarity: 'common', q: 1 },
    { name: 'Батарейка 9V', effect: 'charge_active', desc: 'Повністю заряджає активний предмет', color: '#7C3AED', icon: 'battery', rarity: 'uncommon', q: 2 },
    { name: 'Карта поверху', effect: 'reveal_map', desc: 'Відкриває всі кімнати поверху на мінікарті', color: '#0D9488', icon: 'crosshair', rarity: 'rare', q: 3 },
    { name: 'Картка "Сонце"', effect: 'nuke_room', desc: 'Завдає потужної шкоди всім ворогам у кімнаті', color: '#991B1B', icon: 'skull', rarity: 'rare', q: 3 },
    { name: 'Кубик-фрагмент', effect: 'reroll_room', desc: 'Замінює предмети на пʼєдесталах', color: '#BE185D', icon: 'dice', rarity: 'uncommon', q: 2 },
    { name: 'Монета щастя', effect: 'luck_up', desc: '+2 удачі назавжди', color: '#16A34A', icon: 'sparkles', rarity: 'uncommon', q: 2 },
    { name: 'Касета "Залп"', effect: 'triple_shot_room', desc: 'Потрійний постріл на всю кімнату', color: '#DC2626', icon: 'layers', rarity: 'rare', q: 3 },
    { name: 'Сфера спокою', effect: 'invuln_short', desc: 'Щит-невразливість на 5 секунд', color: '#1D4ED8', icon: 'shield', rarity: 'rare', q: 3 },
  ] as Array<{
    name: string;
    effect: ConsumableEffectType;
    desc: string;
    color: string;
    icon: ItemIconKey;
    rarity: ItemRarity;
    q: ItemQuality;
  }>
).map((c, idx) => ({
  id: 9001 + idx,
  itemCode: `cons_${String(idx + 1).padStart(2, '0')}`,
  name: c.name,
  description: c.desc,
  positives: [c.desc],
  negatives: [],
  group: 'Розхідники',
  category: 'consumable' as const,
  rarity: c.rarity,
  quality: c.q,
  pools: ['shop', 'secret'] as ItemPool[],
  color: c.color,
  icon: c.icon,
  price: 7,
  stats: {},
  tags: ['Розхідник'],
  consumableEffect: c.effect,
}));

export const PICKUP_CATALOG: RogueliteItem[] = (
  [
    { name: 'Монета', desc: '+1 монета для Складу', rarity: 'common', q: 1, color: '#D97706', icon: 'coin', price: 0, stats: { coins: 1 } },
    { name: 'Пʼятірка монет', desc: '+5 монет одразу', rarity: 'uncommon', q: 2, color: '#B45309', icon: 'coin', price: 0, stats: { coins: 5 } },
    { name: 'Золотий злиток', desc: '+10 монет', rarity: 'rare', q: 3, color: '#CA8A04', icon: 'coin', price: 0, stats: { coins: 10 } },
    { name: 'Ключ', desc: '+1 ключ для Арсеналів', rarity: 'common', q: 1, color: '#0284C7', icon: 'key', price: 5, stats: { keys: 1 } },
    { name: 'Вʼязка ключів', desc: '+3 ключі', rarity: 'uncommon', q: 2, color: '#0369A1', icon: 'key', price: 12, stats: { keys: 3 } },
    { name: 'Міна', desc: '+1 міна (E)', rarity: 'common', q: 1, color: '#111111', icon: 'bomb', price: 5, stats: { bombs: 1 } },
    { name: 'Ящик мін', desc: '+3 міни (E)', rarity: 'uncommon', q: 2, color: '#374151', icon: 'bomb', price: 12, stats: { bombs: 3 } },
    { name: 'Червоне серце', desc: 'Відновлює 1 повне серце', rarity: 'common', q: 1, color: '#DC2626', icon: 'heart', price: 5, stats: { heal: 2 } },
    { name: 'Півсерця', desc: 'Відновлює пів серця', rarity: 'common', q: 1, color: '#EF4444', icon: 'heart', price: 3, stats: { heal: 1 } },
    { name: 'Броне-серце', desc: '+1 синє броне-серце', rarity: 'uncommon', q: 2, color: '#2563EB', icon: 'shield', price: 7, stats: { soulHearts: 2 } },
    { name: 'Подвійне броне-серце', desc: '+2 сині броне-серця', rarity: 'rare', q: 3, color: '#1D4ED8', icon: 'shield', price: 12, stats: { soulHearts: 4 } },
    { name: 'Бойовий комплект', desc: '+1 ключ, +1 міна, +3 монети', rarity: 'uncommon', q: 2, color: '#0F766E', icon: 'layers', price: 10, stats: { keys: 1, bombs: 1, coins: 3 } },
  ] as Array<{
    name: string;
    desc: string;
    rarity: ItemRarity;
    q: ItemQuality;
    color: string;
    icon: ItemIconKey;
    price: number;
    stats: ItemStats;
  }>
).map((p, idx) => ({
  id: 9501 + idx,
  itemCode: `pick_${String(idx + 1).padStart(2, '0')}`,
  name: p.name,
  description: p.desc,
  positives: [p.desc],
  negatives: [],
  group: 'Підбори',
  category: 'pickup' as const,
  rarity: p.rarity,
  quality: p.q,
  pools: ['shop', 'secret'] as ItemPool[],
  color: p.color,
  icon: p.icon,
  price: p.price,
  stats: p.stats,
  tags: ['Підбір'],
}));

export interface CatalogValidationReport {
  valid: boolean;
  totalItems: number;
  pureNegativeIds: string[];
  duplicateIds: number[];
  duplicateCodes: string[];
  missingPositivesCount: number;
  passiveCount: number;
  activeCount: number;
}

/**
 * Startup catalog validator enforcing the Golden Rule from 800.md:
 * - Exactly 800 core items (item_001 .. item_800)
 * - ZERO pure-negative items: EVERY item MUST have positives.length >= 1
 */
export function validateItemCatalog(items: RogueliteItem[]): CatalogValidationReport {
  const pureNegativeIds: string[] = [];
  const duplicateIds: number[] = [];
  const duplicateCodes: string[] = [];
  const seenIds = new Set<number>();
  const seenCodes = new Set<string>();
  let passiveCount = 0;
  let activeCount = 0;

  for (const item of items) {
    if (seenIds.has(item.id)) duplicateIds.push(item.id);
    seenIds.add(item.id);
    if (seenCodes.has(item.itemCode)) duplicateCodes.push(item.itemCode);
    seenCodes.add(item.itemCode);

    if (item.category === 'passive') passiveCount++;
    if (item.category === 'active') activeCount++;

    if (!Array.isArray(item.positives) || item.positives.length < 1) {
      pureNegativeIds.push(item.itemCode || String(item.id));
    }
  }

  const valid =
    items.length === 800 &&
    pureNegativeIds.length === 0 &&
    duplicateIds.length === 0 &&
    duplicateCodes.length === 0;

  return {
    valid,
    totalItems: items.length,
    pureNegativeIds,
    duplicateIds,
    duplicateCodes,
    missingPositivesCount: pureNegativeIds.length,
    passiveCount,
    activeCount,
  };
}

export const ITEM_CATALOG: RogueliteItem[] = buildCatalog800();

export const CATALOG_VALIDATION: CatalogValidationReport = validateItemCatalog(ITEM_CATALOG);
if (!CATALOG_VALIDATION.valid) {
  throw new Error(
    `Item catalog validation failed! total=${CATALOG_VALIDATION.totalItems}, pureNegatives=${CATALOG_VALIDATION.pureNegativeIds.join(',')}, dupIds=${CATALOG_VALIDATION.duplicateIds.join(',')}`
  );
}

export const ITEM_COUNT = ITEM_CATALOG.length;

export function getItemById(id: number): RogueliteItem | undefined {
  return (
    ITEM_CATALOG.find((it) => it.id === id) ??
    CONSUMABLE_CATALOG.find((it) => it.id === id) ??
    PICKUP_CATALOG.find((it) => it.id === id)
  );
}

export function pickItemFromPool(
  rng: SeededRng,
  pool: ItemPool,
  minQuality: ItemQuality = 0,
  excludeIds?: Set<number>
): RogueliteItem {
  let candidates = ITEM_CATALOG.filter((it) => {
    if (!it.pools.includes(pool)) return false;
    if (it.quality < minQuality) return false;
    if (excludeIds && excludeIds.has(it.id)) return false;
    return true;
  });

  if (candidates.length === 0) {
    candidates = ITEM_CATALOG.filter(
      (it) => it.category === 'passive' && (!excludeIds || !excludeIds.has(it.id))
    );
  }
  if (candidates.length === 0) {
    candidates = ITEM_CATALOG.filter((it) => it.category === 'passive');
  }

  const qualities: ItemQuality[] = ([0, 1, 2, 3, 4] as ItemQuality[]).filter(
    (q) => q >= minQuality && candidates.some((it) => it.quality === q)
  );
  const effectiveQualities =
    qualities.length > 0
      ? qualities
      : ([0, 1, 2, 3, 4] as ItemQuality[]).filter((q) => candidates.some((it) => it.quality === q));
  const totalWeight = effectiveQualities.reduce<number>((s, q) => s + QUALITY_META[q].weight, 0);
  let roll = rng.next() * totalWeight;
  let pickedQ: ItemQuality = effectiveQualities[0] ?? 1;
  for (const q of effectiveQualities) {
    roll -= QUALITY_META[q].weight;
    if (roll <= 0) {
      pickedQ = q;
      break;
    }
  }

  const qPool = candidates.filter((it) => it.quality === pickedQ);
  return rng.pick(qPool);
}

export function pickWeightedItem(
  rng: SeededRng,
  category: ItemCategory | 'any',
  minRarity?: ItemRarity,
  excludeIds?: Set<number>
): RogueliteItem {
  const order: ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const minIdx = minRarity ? order.indexOf(minRarity) : 0;

  const source =
    category === 'consumable'
      ? CONSUMABLE_CATALOG
      : category === 'pickup'
        ? PICKUP_CATALOG
        : ITEM_CATALOG;

  let pool = source.filter((it) => {
    if (category !== 'any' && it.category !== category) return false;
    if (excludeIds && excludeIds.has(it.id)) return false;
    if (order.indexOf(it.rarity) < minIdx) return false;
    return true;
  });

  if (pool.length === 0 && excludeIds) {
    pool = source.filter(
      (it) => (category === 'any' || it.category === category) && !excludeIds.has(it.id)
    );
  }
  if (pool.length === 0) {
    pool = source.filter((it) => category === 'any' || it.category === category);
  }

  const availableQ: ItemQuality[] = ([0, 1, 2, 3, 4] as ItemQuality[]).filter((q) =>
    pool.some((it) => it.quality === q)
  );
  const totalWeight = availableQ.reduce<number>((acc, q) => acc + QUALITY_META[q].weight, 0);
  let roll = rng.next() * totalWeight;
  let chosenQ: ItemQuality = availableQ[0] ?? 1;
  for (const q of availableQ) {
    roll -= QUALITY_META[q].weight;
    if (roll <= 0) {
      chosenQ = q;
      break;
    }
  }
  return rng.pick(pool.filter((it) => it.quality === chosenQ));
}
