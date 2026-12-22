import type {
  ActiveEffectType,
  ItemCategory,
  ItemIconKey,
  ItemPool,
  ItemQuality,
  ItemRarity,
  ItemStats,
  RogueliteItem,
} from './items';

export interface ItemSeedSpec {
  codeNum: number;
  name: string;
  group: string;
  category?: ItemCategory;
  quality: ItemQuality;
  pools: ItemPool[];
  icon: ItemIconKey;
  color: string;
  price?: number;
  heartCost?: number;
  stats: ItemStats;
  positives: string[];
  negatives?: string[];
  tags: string[];
  maxCharges?: number;
  activeEffect?: ActiveEffectType;
}

function rarityFromQuality(q: ItemQuality): ItemRarity {
  if (q <= 1) return 'common';
  if (q === 2) return 'uncommon';
  if (q === 3) return 'rare';
  return 'legendary';
}

function formatCode(n: number): string {
  return `item_${String(n).padStart(3, '0')}`;
}

function buildDescription(positives: string[], negatives: string[]): string {
  const posText = positives.join(' · ');
  if (negatives.length === 0) return posText;
  return `${posText} | Дебаф: ${negatives.join(' · ')}`;
}

function makeItem(spec: ItemSeedSpec): RogueliteItem {
  const negatives = spec.negatives ?? [];
  const category: ItemCategory = spec.category ?? (spec.activeEffect ? 'active' : 'passive');
  const rarity: ItemRarity =
    spec.quality === 4 && spec.pools.includes('secret')
      ? 'legendary'
      : spec.quality === 4
        ? 'epic'
        : rarityFromQuality(spec.quality);
  const basePrice =
    spec.price ??
    (category === 'active'
      ? 14 + spec.quality * 3
      : 9 + spec.quality * 4);
  return {
    id: spec.codeNum,
    itemCode: formatCode(spec.codeNum),
    name: spec.name,
    description: buildDescription(spec.positives, negatives),
    positives: [...spec.positives],
    negatives: [...negatives],
    group: spec.group,
    category,
    rarity,
    quality: spec.quality,
    pools: spec.pools,
    heartCost: spec.heartCost,
    color: spec.color,
    icon: spec.icon,
    price: basePrice,
    stats: spec.stats,
    tags: Array.from(new Set([...spec.tags, `Q${spec.quality}`])),
    maxCharges: spec.maxCharges,
    activeEffect: spec.activeEffect,
  };
}

// ============================================================================
// GROUP I (001–100): STATS & HULL (20 Named + 80 Crafted Unique Combinations)
// ============================================================================
const GROUP_1_NAMED: ItemSeedSpec[] = [
  { codeNum: 1, name: 'Загартований поршень', group: 'Стати й корпус', quality: 2, pools: ['boss', 'treasure', 'shop'], icon: 'bolt', color: '#DC2626', stats: { damage: 0.75, fireRate: 0.25 }, positives: ['+0.75 шкоди', '+0.25 темпу'], tags: ['Шкода', 'Темп'] },
  { codeNum: 2, name: 'Подвійний карбюратор', group: 'Стати й корпус', quality: 2, pools: ['boss', 'shop', 'treasure'], icon: 'bolt', color: '#EA580C', stats: { fireRate: 0.85, moveSpeed: 18 }, positives: ['+0.85 темпу', '+18 швидк.'], tags: ['Темп', 'Швидкість'] },
  { codeNum: 3, name: 'Важкий лафет', group: 'Стати й корпус', quality: 3, pools: ['boss', 'treasure', 'devil'], icon: 'anvil', color: '#475569', stats: { damageMult: 0.28, damage: 0.8, moveSpeed: -22 }, positives: ['+28% шкоди', '+0.8 базової шкоди'], negatives: ['-22 швидкості'], tags: ['Шкода', 'Баф/Дебаф'] },
  { codeNum: 4, name: 'Снайперський ствол', group: 'Стати й корпус', quality: 3, pools: ['treasure', 'shop', 'angel'], icon: 'crosshair', color: '#0F766E', stats: { bulletSpeed: 150, range: 0.65, critChance: 0.12 }, positives: ['+150 швидк. снаряда', '+0.65с дальність', '+12% кріт'], tags: ['Снайпер', 'Дальність'] },
  { codeNum: 5, name: 'Тонкостінний корпус', group: 'Стати й корпус', quality: 2, pools: ['boss', 'treasure', 'shop'], icon: 'feather', color: '#0284C7', stats: { moveSpeed: 48, turretTraverse: 0.22, armor: -0.05 }, positives: ['+48 швидкості', '+22% поворот башти'], negatives: ['-5% броні'], tags: ['Швидкість', 'Башта'] },
  { codeNum: 6, name: 'Титановий каркас', group: 'Стати й корпус', quality: 3, pools: ['boss', 'angel', 'treasure'], icon: 'heart', color: '#2563EB', stats: { maxHp: 2, heal: 4, armor: 0.08 }, positives: ['+2 макс. серця', 'Повне лікування 2 сердець', '+8% броні'], tags: ['HP', 'Броня'] },
  { codeNum: 7, name: 'Кевларова підкладка', group: 'Стати й корпус', quality: 2, pools: ['angel', 'shop', 'boss'], icon: 'shield', color: '#1D4ED8', stats: { soulHearts: 4, armor: 0.06 }, positives: ['+2 синіх щити', '+6% броні'], tags: ['Броня'] },
  { codeNum: 8, name: 'Посилена ресора', group: 'Стати й корпус', quality: 2, pools: ['boss', 'shop'], icon: 'gear', color: '#64748B', stats: { moveSpeed: 28, armor: 0.06, turretTraverse: 0.1 }, positives: ['+28 швидкості', '+6% броні', '+10% поворот башти'], tags: ['Швидкість', 'Броня'] },
  { codeNum: 9, name: 'Нітро-прискорювач', group: 'Стати й корпус', quality: 3, pools: ['treasure', 'boss', 'shop'], icon: 'flame', color: '#F97316', stats: { moveSpeed: 55, fireRate: 0.55 }, positives: ['+55 швидкості', '+0.55 темпу вогню'], tags: ['Швидкість', 'Темп'] },
  { codeNum: 10, name: 'Форсована гідравліка', group: 'Стати й корпус', quality: 3, pools: ['treasure', 'shop', 'boss'], icon: 'gear', color: '#0891B2', stats: { turretTraverse: 0.35, fireRate: 0.35 }, positives: ['+35% поворот башти', '+0.35 темпу'], tags: ['Башта', 'Темп'] },
  { codeNum: 11, name: 'Противага башти', group: 'Стати й корпус', quality: 2, pools: ['treasure', 'shop', 'boss'], icon: 'anchor', color: '#334155', stats: { damage: 0.9, critChance: 0.08, turretTraverse: -0.15 }, positives: ['+0.9 шкоди', '+8% кріт'], negatives: ['-15% поворот башти'], tags: ['Шкода', 'Башта'] },
  { codeNum: 12, name: 'Кришталева лінза', group: 'Стати й корпус', quality: 3, pools: ['treasure', 'angel', 'shop'], icon: 'eye', color: '#06B6D4', stats: { critChance: 0.22, range: 0.5, laserSight: true }, positives: ['+22% кріт', '+0.5с дальність', 'Лазерний приціл'], tags: ['Кріт', 'Оптика'] },
  { codeNum: 13, name: 'Свинцева болванка', group: 'Стати й корпус', quality: 2, pools: ['boss', 'treasure'], icon: 'bomb', color: '#52525B', stats: { damage: 1.15, bulletSize: 2.2, bulletSpeed: -55 }, positives: ['+1.15 шкоди', '+2.2 розмір снаряда'], negatives: ['-55 швидк. снаряда'], tags: ['Шкода', 'Калібр'] },
  { codeNum: 14, name: 'Полегшений затвор', group: 'Стати й корпус', quality: 2, pools: ['shop', 'boss', 'treasure'], icon: 'layers', color: '#0D9488', stats: { fireRate: 1.15, bulletSpeed: 35, damageMult: -0.08 }, positives: ['+1.15 темпу', '+35 швидк. снаряда'], negatives: ['-8% шкоди'], tags: ['Темп'] },
  { codeNum: 15, name: 'Масло вищого ґатунку', group: 'Стати й корпус', quality: 2, pools: ['shop', 'boss'], icon: 'droplet', color: '#CA8A04', stats: { moveSpeed: 22, fireRate: 0.45, turretTraverse: 0.25 }, positives: ['+22 швидк.', '+0.45 темпу', '+25% поворот башти'], tags: ['Башта', 'Баланс'] },
  { codeNum: 16, name: 'Бойовий раціон', group: 'Стати й корпус', quality: 2, pools: ['boss', 'shop', 'angel'], icon: 'heart', color: '#16A34A', stats: { maxHp: 1, heal: 4, damage: 0.35 }, positives: ['+1 макс. серце', 'Лікує 2 серця', '+0.35 шкоди'], tags: ['HP'] },
  { codeNum: 17, name: 'Броньований радіатор', group: 'Стати й корпус', quality: 3, pools: ['boss', 'angel', 'treasure'], icon: 'shield', color: '#3B82F6', stats: { maxHp: 1, soulHearts: 2, armor: 0.12 }, positives: ['+1 макс. серце', '+1 синій щит', '+12% броні'], tags: ['Броня', 'HP'] },
  { codeNum: 18, name: 'Гіро-підшипники', group: 'Стати й корпус', quality: 2, pools: ['shop', 'treasure'], icon: 'orbit', color: '#6366F1', stats: { turretTraverse: 0.28, moveSpeed: 20, critChance: 0.06 }, positives: ['+28% поворот башти', '+20 швидк.', '+6% кріт'], tags: ['Башта', 'Швидкість'] },
  { codeNum: 19, name: 'Компактний боєкомплект', group: 'Стати й корпус', quality: 2, pools: ['shop', 'treasure', 'boss'], icon: 'layers', color: '#B45309', stats: { fireRate: 0.75, bombs: 2, coins: 4 }, positives: ['+0.75 темпу', '+2 міни', '+4 монети'], tags: ['Темп', 'Ресурси'] },
  { codeNum: 20, name: 'Золотий калібр', group: 'Стати й корпус', quality: 4, pools: ['treasure', 'angel', 'secret'], icon: 'crown', color: '#D97706', stats: { damageMult: 0.35, critChance: 0.15, luck: 2, coins: 8 }, positives: ['+35% шкоди', '+15% кріт', '+2 удачі', '+8 монет'], tags: ['Шкода', 'Удача'] },
];

// ============================================================================
// GROUP II (101–200): TRAJECTORY & PROJECTILE MODIFIERS (20 Named + 80 Crafted)
// ============================================================================
const GROUP_2_NAMED: ItemSeedSpec[] = [
  { codeNum: 101, name: 'Спарений ствол', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'shop', 'boss'], icon: 'layers', color: '#DC2626', stats: { extraShots: 1, fireRate: -0.15 }, positives: ['Подвійний залп (+1 снаряд)'], negatives: ['-0.15 темпу'], tags: ['Залп', 'Атака'] },
  { codeNum: 102, name: 'Триплекс', group: 'Траєкторії та снаряди', quality: 4, pools: ['treasure', 'secret', 'devil'], icon: 'crown', color: '#D97706', stats: { extraShots: 2, damageMult: -0.1 }, positives: ['Потрійний залп (+2 снаряди)'], negatives: ['-10% шкоди'], tags: ['Залп', 'Атака'] },
  { codeNum: 103, name: 'Квадро-залп', group: 'Траєкторії та снаряди', quality: 4, pools: ['treasure', 'devil', 'secret'], icon: 'sparkles', color: '#B91C1C', stats: { extraShots: 3, fireRateMult: -0.25 }, positives: ['Четверний залп (+3 снаряди)'], negatives: ['-25% темпу'], tags: ['Залп', 'Атака'] },
  { codeNum: 104, name: 'Гумовий сплав', group: 'Траєкторії та снаряди', quality: 2, pools: ['treasure', 'shop', 'boss'], icon: 'orbit', color: '#059669', stats: { ricochet: 2, bulletSpeed: 30 }, positives: ['+2 рикошети від стін', '+30 швидк. кулі'], tags: ['Рикошет'] },
  { codeNum: 105, name: 'Супер-рикошет', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'angel', 'secret'], icon: 'crosshair', color: '#10B981', stats: { ricochet: 3, enemyRicochet: true, damage: 0.45 }, positives: ['+3 рикошети (стіни й вороги)', '+0.45 шкоди'], tags: ['Рикошет', 'Атака'] },
  { codeNum: 106, name: 'Вольфрамове свердло', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'boss', 'devil'], icon: 'sword', color: '#1D4ED8', stats: { pierce: true, damage: 0.75, bulletSpeed: 50 }, positives: ['Пробиває ворогів наскрізь', '+0.75 шкоди', '+50 швидк. кулі'], tags: ['Пробиття', 'Атака'] },
  { codeNum: 107, name: 'Примарний снаряд', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'secret', 'angel'], icon: 'eye', color: '#0891B2', stats: { spectral: true, range: 0.4 }, positives: ['Спектральні кулі (крізь перешкоди)', '+0.4с дальність'], tags: ['Спектр', 'Атака'] },
  { codeNum: 108, name: 'Петля простору', group: 'Траєкторії та снаряди', quality: 4, pools: ['secret', 'angel', 'treasure'], icon: 'vortex', color: '#7C3AED', stats: { continuum: true, range: 0.85 }, positives: ['Continuum: переліт через край арени', '+0.85с дальність'], tags: ['Атака', 'Спектр'] },
  { codeNum: 109, name: 'Радар-головка', group: 'Траєкторії та снаряди', quality: 4, pools: ['treasure', 'angel', 'secret'], icon: 'crosshair', color: '#7C3AED', stats: { homing: true, damage: 0.45, range: 0.45 }, positives: ['Самонаведення куль на ворогів', '+0.45 шкоди'], tags: ['Самонаведення', 'Атака'] },
  { codeNum: 110, name: 'Бумеранг-гільза', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'secret', 'shop'], icon: 'feather', color: '#06B6D4', stats: { boomerang: true, pierce: true, range: 0.65, bulletSpeed: -60 }, positives: ['Повертається назад + пробиття'], negatives: ['-60 швидк. кулі'], tags: ['Бумеранг', 'Атака'] },
  { codeNum: 111, name: 'Залп Хрестом', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'boss', 'secret'], icon: 'compass', color: '#D97706', stats: { multiDirectional: true, damage: 0.3 }, positives: ['Стріляє одночасно на 4 боки', '+0.3 шкоди'], tags: ['Залп', 'Атака'] },
  { codeNum: 112, name: 'Касетний уламок', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'shop', 'boss'], icon: 'bomb', color: '#EA580C', stats: { splitShot: true, damage: 0.5 }, positives: ['Снаряд розлітається на уламки', '+0.5 шкоди'], tags: ['Розщеплення', 'Атака'] },
  { codeNum: 113, name: 'Зависаючий снаряд', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'secret', 'devil'], icon: 'hourglass', color: '#6D28D9', stats: { antiGravity: true, damageMult: 0.25 }, positives: ['Відкладений залп при утриманні', '+25% шкоди'], tags: ['Атака'] },
  { codeNum: 114, name: 'Хвильовий модулятор', group: 'Траєкторії та снаряди', quality: 2, pools: ['treasure', 'shop'], icon: 'vortex', color: '#DB2777', stats: { wavePath: true, damageMult: 0.2, range: 0.4 }, positives: ['Синусоїдна хвиля', '+20% шкоди', '+0.4с дальність'], tags: ['Атака'] },
  { codeNum: 115, name: 'Балістичний ріст', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'boss', 'angel'], icon: 'star', color: '#CA8A04', stats: { dynamicScaling: true, range: 0.65 }, positives: ['Кулі ростуть і сильнішають у польоті', '+0.65с дальність'], tags: ['Атака', 'Калібр'] },
  { codeNum: 116, name: 'Мінометна дуга', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'boss', 'shop'], icon: 'anvil', color: '#EA580C', stats: { lobbingSplash: true, damageMult: 0.25 }, positives: ['Навісний політ над стінами + сплеш', '+25% шкоди'], tags: ['Атака', 'Вибух'] },
  { codeNum: 117, name: 'Липка смола', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'shop', 'devil'], icon: 'biohazard', color: '#65A30D', stats: { stickyBullets: true, damageMult: 0.18 }, positives: ['Снаряди чіпляються й детонують', '+18% шкоди'], tags: ['Атака', 'Вибух'] },
  { codeNum: 118, name: 'Магнітна рейка', group: 'Траєкторії та снаряди', quality: 2, pools: ['treasure', 'shop'], icon: 'chip', color: '#475569', stats: { beamAlignment: true, bulletSpeed: 90, critChance: 0.08 }, positives: ['Вирівнює залп у пряму рейку', '+90 швидк. кулі', '+8% кріт'], tags: ['Атака', 'Оптика'] },
  { codeNum: 119, name: 'Стрибаючий камінь', group: 'Траєкторії та снаряди', quality: 2, pools: ['treasure', 'shop'], icon: 'droplet', color: '#0D9488', stats: { bouncingFloor: true, damageMult: 0.14 }, positives: ['Стрибки по підлозі з ударною хвилею', '+14% шкоди'], tags: ['Атака'] },
  { codeNum: 120, name: 'Спиральний трасер', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'angel', 'secret'], icon: 'orbit', color: '#0284C7', stats: { orbitalBullets: true, wavePath: true, range: 1.2 }, positives: ['Спірально-орбітальні снаряди', '+1.2с дальність'], tags: ['Атака', 'Орбіта'] },
];

// ============================================================================
// GROUP III (201–300): STATUS EFFECTS & ELEMENTS (15 Named + 85 Crafted)
// ============================================================================
const GROUP_3_NAMED: ItemSeedSpec[] = [
  { codeNum: 201, name: 'Напалмова суміш', group: 'Статус-ефекти та стихії', quality: 3, pools: ['treasure', 'devil', 'shop'], icon: 'flame', color: '#EA580C', stats: { burn: true, damage: 0.65 }, positives: ['Підпалює ворогів (DoT)', '+0.65 шкоди'], tags: ['Вогонь'] },
  { codeNum: 202, name: 'Азотний картридж', group: 'Статус-ефекти та стихії', quality: 3, pools: ['treasure', 'angel', 'shop'], icon: 'snowflake', color: '#0284C7', stats: { freeze: true, fireRate: 0.45 }, positives: ['Заморожує й уповільнює ворогів', '+0.45 темпу'], tags: ['Лід'] },
  { codeNum: 203, name: 'Токсичний бак', group: 'Статус-ефекти та стихії', quality: 3, pools: ['treasure', 'devil', 'shop'], icon: 'biohazard', color: '#65A30D', stats: { corrosiveChance: 0.35, burn: true, damage: 0.45 }, positives: ['35% шанс отруїти/розʼїсти броню', '+0.45 шкоди'], tags: ['Хімія'] },
  { codeNum: 204, name: 'Генератор Тесла', group: 'Статус-ефекти та стихії', quality: 4, pools: ['treasure', 'secret', 'angel'], icon: 'bolt', color: '#7C3AED', stats: { chainLightning: true, damage: 0.7, fireRate: 0.35 }, positives: ['Ланцюгова блискавка між ворогами', '+0.7 шкоди'], tags: ['Електрика'] },
  { codeNum: 205, name: 'Сирена жаху', group: 'Статус-ефекти та стихії', quality: 3, pools: ['treasure', 'shop', 'devil'], icon: 'skull', color: '#9333EA', stats: { fearChance: 0.25, damage: 0.4 }, positives: ['25% шанс налякати ворога (тікає)', '+0.4 шкоди'], tags: ['Контроль'] },
  { codeNum: 206, name: 'Хакерський імпульс', group: 'Статус-ефекти та стихії', quality: 4, pools: ['secret', 'treasure', 'shop'], icon: 'chip', color: '#EC4899', stats: { charmChance: 0.2, luck: 1 }, positives: ['20% шанс перехопити ворога (бʼє своїх)', '+1 удача'], tags: ['Контроль', 'Хак'] },
  { codeNum: 207, name: 'Світлова граната', group: 'Статус-ефекти та стихії', quality: 2, pools: ['shop', 'treasure', 'angel'], icon: 'sparkles', color: '#F59E0B', stats: { blindChance: 0.28, lightTracers: true }, positives: ['28% шанс засліпити ворога', 'Освітлює Темряву'], tags: ['Контроль', 'Світло'] },
  { codeNum: 208, name: 'Корозійна кислота', group: 'Статус-ефекти та стихії', quality: 3, pools: ['treasure', 'devil', 'boss'], icon: 'flask', color: '#16A34A', stats: { corrosiveChance: 0.45, damage: 0.55 }, positives: ['45% шанс +35% вразливості ворога', '+0.55 шкоди'], tags: ['Хімія'] },
  { codeNum: 209, name: 'Граві-пастка', group: 'Статус-ефекти та стихії', quality: 3, pools: ['treasure', 'secret'], icon: 'vortex', color: '#6366F1', stats: { gravTrap: true, damage: 0.4 }, positives: ['Стягує ворогів у точку влучання', '+0.4 шкоди'], tags: ['Контроль'] },
  { codeNum: 210, name: 'Кровотеча / Витік палива', group: 'Статус-ефекти та стихії', quality: 3, pools: ['devil', 'treasure', 'boss'], icon: 'droplet', color: '#B91C1C', stats: { burn: true, vampirism: true, damage: 0.5 }, positives: ['Тривала втрата палива + вампіризм', '+0.5 шкоди'], tags: ['Вогонь', 'HP'] },
  { codeNum: 211, name: 'Іонізоване поле', group: 'Статус-ефекти та стихії', quality: 4, pools: ['angel', 'secret', 'treasure'], icon: 'orbit', color: '#0EA5E9', stats: { auraChain: true, chainLightning: true }, positives: ['Електро-дуги між твоїми снарядами'], tags: ['Електрика', 'Атака'] },
  { codeNum: 212, name: 'Золоте торкання', group: 'Статус-ефекти та стихії', quality: 4, pools: ['secret', 'shop', 'treasure'], icon: 'coin', color: '#CA8A04', stats: { midasChance: 0.22, luck: 2, coins: 6 }, positives: ['22% шанс золотити ворога (+монети)', '+2 удачі', '+6 монет'], tags: ['Економіка', 'Контроль'] },
  { codeNum: 213, name: 'Параліч', group: 'Статус-ефекти та стихії', quality: 3, pools: ['treasure', 'angel', 'boss'], icon: 'bolt', color: '#EAB308', stats: { stunChance: 0.22, bulletSpeed: 40 }, positives: ['22% шанс паралізувати ворога на 1.2с', '+40 швидк. кулі'], tags: ['Контроль', 'Електрика'] },
  { codeNum: 214, name: 'Радіоактивне ядро', group: 'Статус-ефекти та стихії', quality: 3, pools: ['devil', 'treasure', 'secret'], icon: 'biohazard', color: '#84CC16', stats: { radAura: true, damageMult: 0.16 }, positives: ['Аура радіації шкодить ворогам поруч', '+16% шкоди'], tags: ['Хімія', 'Аура'] },
  { codeNum: 215, name: 'Термічний шок', group: 'Статус-ефекти та стихії', quality: 4, pools: ['treasure', 'angel', 'devil'], icon: 'flame', color: '#F43F5E', stats: { burn: true, freeze: true, damageMult: 0.22 }, positives: ['Вогонь + Лід одночасно', '+22% шкоди'], tags: ['Вогонь', 'Лід'] },
];

// ============================================================================
// GROUP IV (301–400): COMPANIONS, DRONES & ORBITALS (10 Named + 90 Crafted)
// ============================================================================
const GROUP_4_NAMED: ItemSeedSpec[] = [
  { codeNum: 301, name: 'Дрон-Кулеметник', group: 'Дрони та орбітали', quality: 3, pools: ['treasure', 'shop', 'boss'], icon: 'rocket', color: '#2563EB', stats: { microFactory: true, fireRate: 0.35 }, positives: ['Союзний бойовий міні-танк', '+0.35 темпу'], tags: ['Дрон'] },
  { codeNum: 302, name: 'Орбітальний щит', group: 'Дрони та орбітали', quality: 3, pools: ['angel', 'treasure', 'shop'], icon: 'orbit', color: '#0284C7', stats: { orbitalShield: true, soulHearts: 2 }, positives: ['Орбітальний щит блокує кулі', '+1 синій щит'], tags: ['Орбіта', 'Захист'] },
  { codeNum: 303, name: 'Дрон-Інкасатор', group: 'Дрони та орбітали', quality: 2, pools: ['shop', 'treasure'], icon: 'magnet', color: '#CA8A04', stats: { magnet: true, coins: 6, luck: 1 }, positives: ['Автозбір монет і луту', '+6 монет', '+1 удача'], tags: ['Дрон', 'Економіка'] },
  { codeNum: 304, name: 'Дрон-Сапер', group: 'Дрони та орбітали', quality: 3, pools: ['treasure', 'shop'], icon: 'bomb', color: '#EA580C', stats: { bombs: 4, explosive: true }, positives: ['Вибухові заряди', '+4 міни'], tags: ['Дрон', 'Міни'] },
  { codeNum: 305, name: 'Дрон-Медик', group: 'Дрони та орбітали', quality: 3, pools: ['angel', 'shop', 'boss'], icon: 'heart', color: '#16A34A', stats: { medicDrone: true, heal: 2 }, positives: ['Лікує +0.5 серця кожні 4 кімнати', '+1 серце одразу'], tags: ['Дрон', 'HP'] },
  { codeNum: 306, name: 'Циркулярний орбітал', group: 'Дрони та орбітали', quality: 3, pools: ['treasure', 'devil', 'boss'], icon: 'gear', color: '#DC2626', stats: { orbitalShield: true, sawOrbital: true }, positives: ['Обертова пилка ріже ворогів поруч'], tags: ['Орбіта', 'Ближній бій'] },
  { codeNum: 307, name: 'Лазерна турель-супутник', group: 'Дрони та орбітали', quality: 4, pools: ['angel', 'secret', 'treasure'], icon: 'eye', color: '#10B981', stats: { laserDrone: true, laserSight: true }, positives: ['Супутник бʼє лазером по ворогах', 'Лазерний приціл'], tags: ['Дрон', 'Промінь'] },
  { codeNum: 308, name: 'Ройовий вулик', group: 'Дрони та орбітали', quality: 4, pools: ['treasure', 'secret', 'devil'], icon: 'sparkles', color: '#D97706', stats: { microFactory: true, homing: true }, positives: ['Спавнить рій самонавідних дронів'], tags: ['Дрон', 'Самонаведення'] },
  { codeNum: 309, name: 'Дрон-Снайпер', group: 'Дрони та орбітали', quality: 3, pools: ['treasure', 'angel', 'shop'], icon: 'crosshair', color: '#0F766E', stats: { laserDrone: true, critChance: 0.12, bulletSpeed: 60 }, positives: ['Дальнобійний супутник', '+12% кріт', '+60 швидк. кулі'], tags: ['Дрон', 'Снайпер'] },
  { codeNum: 310, name: 'Дрон-Магніт', group: 'Дрони та орбітали', quality: 3, pools: ['shop', 'treasure', 'angel'], icon: 'magnet', color: '#0891B2', stats: { magnet: true, shieldingBullets: true }, positives: ['Притягує лут і збиває ворожі кулі'], tags: ['Дрон', 'Захист'] },
];

// ============================================================================
// GROUP V (401–500): ACTIVE MODULES ON [Q] (10 Named + 90 Crafted Variants)
// ============================================================================
const GROUP_5_NAMED: ItemSeedSpec[] = [
  { codeNum: 401, name: 'Генератор Реролу', group: 'Активні модулі [Q]', category: 'active', quality: 4, pools: ['treasure', 'secret'], icon: 'dice', color: '#DC2626', maxCharges: 4, activeEffect: 'reroll', stats: { luck: 1 }, positives: ['[Q] Перекидає всі предмети на пʼєдесталах', '+1 удача'], tags: ['Активка', 'Рерол'] },
  { codeNum: 402, name: 'ЕМП-Хвиля', group: 'Активні модулі [Q]', category: 'active', quality: 3, pools: ['treasure', 'shop', 'angel'], icon: 'bolt', color: '#38BDF8', maxCharges: 3, activeEffect: 'emp_wave', stats: {}, positives: ['[Q] Знищує всі ворожі кулі й глушить ворогів на 2.5с'], tags: ['Активка', 'ЕМП'] },
  { codeNum: 403, name: 'Енергокупол', group: 'Активні модулі [Q]', category: 'active', quality: 3, pools: ['angel', 'treasure'], icon: 'shield', color: '#2563EB', maxCharges: 3, activeEffect: 'shield_dome', stats: {}, positives: ['[Q] Повна невразливість на 4 секунди'], tags: ['Активка', 'Захист'] },
  { codeNum: 404, name: 'Бойовий Клон', group: 'Активні модулі [Q]', category: 'active', quality: 4, pools: ['treasure', 'secret', 'devil'], icon: 'rocket', color: '#7C3AED', maxCharges: 4, activeEffect: 'combat_clone', stats: {}, positives: ['[Q] Викликає 2 союзні бойові міні-танки'], tags: ['Активка', 'Дрон'] },
  { codeNum: 405, name: 'Авіаудар', group: 'Активні модулі [Q]', category: 'active', quality: 4, pools: ['treasure', 'boss', 'devil'], icon: 'flame', color: '#EA580C', maxCharges: 4, activeEffect: 'orbital_strike', stats: {}, positives: ['[Q] 4 потужні авіаудари по позиціях ворогів'], tags: ['Активка', 'Вибух'] },
  { codeNum: 406, name: 'Кишеньковий Компресор', group: 'Активні модулі [Q]', category: 'active', quality: 2, pools: ['shop', 'treasure'], icon: 'anvil', color: '#64748B', maxCharges: 2, activeEffect: 'trash_compactor', stats: {}, positives: ['[Q] Переробляє уламки/ящики в монети або міну'], tags: ['Активка', 'Економіка'] },
  { codeNum: 407, name: 'Сміттєпереробник', group: 'Активні модулі [Q]', category: 'active', quality: 3, pools: ['shop', 'secret', 'treasure'], icon: 'gear', color: '#059669', maxCharges: 3, activeEffect: 'recycle_pedestal', stats: {}, positives: ['[Q] Перетворює предмет на пʼєдесталі на +0.6 шкоди й +0.4 темпу'], tags: ['Активка', 'Стати'] },
  { codeNum: 408, name: 'Мінний Веєр', group: 'Активні модулі [Q]', category: 'active', quality: 3, pools: ['treasure', 'shop'], icon: 'bomb', color: '#111111', maxCharges: 3, activeEffect: 'bomb_rain', stats: {}, positives: ['[Q] Розсипає 5 вибухових мін навколо ворогів'], tags: ['Активка', 'Міни'] },
  { codeNum: 409, name: 'Аварійний Ремонт', group: 'Активні модулі [Q]', category: 'active', quality: 3, pools: ['angel', 'shop'], icon: 'heart', color: '#16A34A', maxCharges: 5, activeEffect: 'heal_full', stats: {}, positives: ['[Q] Відновлює +2 серця та +1 синій щит'], tags: ['Активка', 'HP'] },
  { codeNum: 410, name: 'Коробка Контрабанди', group: 'Активні модулі [Q]', category: 'active', quality: 3, pools: ['shop', 'secret'], icon: 'coin', color: '#CA8A04', maxCharges: 4, activeEffect: 'coin_shower', stats: {}, positives: ['[Q] Видає 5–8 монет, ключів або бомб'], tags: ['Активка', 'Економіка'] },
];

// ============================================================================
// GROUP VI (501–600): ECONOMY, RULES, PICKUPS & PROTECTION (10 Named + 90)
// ============================================================================
const GROUP_6_NAMED: ItemSeedSpec[] = [
  { codeNum: 501, name: 'Рентген-сканер', group: 'Економіка, правила й захист', quality: 3, pools: ['secret', 'shop', 'treasure'], icon: 'eye', color: '#06B6D4', stats: { xraySecret: true, range: 0.35 }, positives: ['Показує Секретні кімнати на мінікарті', '+0.35с дальність'], tags: ['Мапа', 'Секрет'] },
  { codeNum: 502, name: 'Картка VIP', group: 'Економіка, правила й захист', quality: 3, pools: ['shop', 'secret', 'treasure'], icon: 'coin', color: '#D97706', stats: { vipDiscount: true, coins: 8 }, positives: ['50% знижка на всі товари в Складі', '+8 монет'], tags: ['Економіка', 'Склад'] },
  { codeNum: 503, name: 'Проклятий Гаманець', group: 'Економіка, правила й захист', quality: 3, pools: ['devil', 'shop', 'secret'], icon: 'coin', color: '#991B1B', stats: { coins: 25, damageMult: 0.15, luck: -1 }, positives: ['+25 монет одразу', '+15% шкоди'], negatives: ['-1 удачі'], tags: ['Економіка', 'Баф/Дебаф'] },
  { codeNum: 504, name: 'Броньовані двері', group: 'Економіка, правила й захист', quality: 3, pools: ['shop', 'treasure', 'angel'], icon: 'key', color: '#0284C7', stats: { freeDoorsOnZeroKeys: true, keys: 2 }, positives: ['Відкриває Арсенали й Блокпости при 0 ключів', '+2 ключі'], tags: ['Ключі', 'Правила'] },
  { codeNum: 505, name: 'Магнітний збирач', group: 'Економіка, правила й захист', quality: 2, pools: ['shop', 'treasure'], icon: 'magnet', color: '#0891B2', stats: { magnet: true, luck: 2, coins: 4 }, positives: ['Притягує всі ресурси в кімнаті', '+2 удачі', '+4 монети'], tags: ['Магніт', 'Економіка'] },
  { codeNum: 506, name: 'Ящик Пандори', group: 'Економіка, правила й захист', quality: 3, pools: ['secret', 'devil', 'treasure'], icon: 'sparkles', color: '#9333EA', stats: { coins: 12, keys: 3, bombs: 3, soulHearts: 2 }, positives: ['+12 монет, +3 ключі, +3 міни, +1 щит'], tags: ['Ресурси'] },
  { codeNum: 507, name: 'Подвійний контракт', group: 'Економіка, правила й захист', quality: 3, pools: ['boss', 'shop', 'treasure'], icon: 'crown', color: '#CA8A04', stats: { coins: 10, luck: 3, damage: 0.5 }, positives: ['+10 монет', '+3 удачі', '+0.5 шкоди'], tags: ['Економіка', 'Удача'] },
  { codeNum: 508, name: 'Страховий поліс', group: 'Економіка, правила й захист', quality: 4, pools: ['angel', 'secret', 'shop'], icon: 'heart', color: '#16A34A', stats: { extraLife: true, soulHearts: 2 }, positives: ['Відроджує 1 раз при смерті з 1 серцем', '+1 синій щит'], tags: ['Захист', 'HP'] },
  { codeNum: 509, name: 'Політ / Антиграв', group: 'Економіка, правила й захист', quality: 4, pools: ['angel', 'secret', 'treasure'], icon: 'wings', color: '#38BDF8', stats: { flying: true, moveSpeed: 28 }, positives: ['Політ над ямами та лавою', '+28 швидкості'], tags: ['Політ'] },
  { codeNum: 510, name: 'Компас штабу', group: 'Економіка, правила й захист', quality: 3, pools: ['shop', 'angel', 'treasure'], icon: 'compass', color: '#2563EB', stats: { compassBossShop: true, moveSpeed: 14 }, positives: ['Показує Боса, Склад і Арсенал на мінікарті', '+14 швидк.'], tags: ['Мапа'] },
];

// ============================================================================
// GROUP VII-A (601–640): CURSE COUNTERS & LIGHT MODULES (8 Named + 32 Crafted)
// ============================================================================
const GROUP_7A_NAMED: ItemSeedSpec[] = [
  { codeNum: 601, name: 'Ксеноновий Прожектор', group: 'Контр-прокляття та оптика', quality: 3, pools: ['shop', 'treasure', 'angel'], icon: 'eye', color: '#38BDF8', stats: { lightConeMult: 1.5, blindChance: 0.12, range: 0.3 }, positives: ['Фара ×2.5 у Темряві', '12% засліплення', '+0.3с дальність'], tags: ['Контр-Темрява', 'Оптика'] },
  { codeNum: 602, name: 'Тепловізор', group: 'Контр-прокляття та оптика', quality: 3, pools: ['shop', 'treasure', 'secret'], icon: 'crosshair', color: '#EF4444', stats: { thermalVision: true, critChance: 0.14 }, positives: ['Підсвічує ворогів червоним крізь Темряву', '+14% кріт'], tags: ['Контр-Темрява', 'Оптика'] },
  { codeNum: 603, name: 'Аварійний Маяк', group: 'Контр-прокляття та оптика', quality: 2, pools: ['shop', 'treasure'], icon: 'sparkles', color: '#F59E0B', stats: { glowingCasings: true, fireRate: 0.35 }, positives: ['Гільзи світяться 10с і освітлюють кімнату', '+0.35 темпу'], tags: ['Контр-Темрява', 'Світло'] },
  { codeNum: 604, name: 'Анти-Радарний Глушник', group: 'Контр-прокляття та оптика', quality: 3, pools: ['shop', 'angel', 'treasure'], icon: 'shield', color: '#0891B2', stats: { antiConfusion: true, armor: 0.1 }, positives: ['Повний імунітет до Плутанини', '+10% блок/ухилення'], tags: ['Контр-Плутанина', 'Захист'] },
  { codeNum: 605, name: 'Сканер Ідентифікації', group: 'Контр-прокляття та оптика', quality: 3, pools: ['shop', 'secret', 'treasure'], icon: 'chip', color: '#A855F7', stats: { antiBlindness: true, luck: 2 }, positives: ['Розкриває клас і силует під Сліпотою', '+2 удачі'], tags: ['Контр-Сліпота', 'Оптика'] },
  { codeNum: 606, name: 'Детектор Обшивки', group: 'Контр-прокляття та оптика', quality: 2, pools: ['shop', 'angel', 'boss'], icon: 'heart', color: '#10B981', stats: { hullDetector: true, soulHearts: 2 }, positives: ['Замінює «?» при Невідомому HP на Зел/Жов/Черв індикатор', '+1 щит'], tags: ['Контр-HP', 'HP'] },
  { codeNum: 607, name: 'Нічний Прилад', group: 'Контр-прокляття та оптика', quality: 3, pools: ['treasure', 'shop', 'secret'], icon: 'eye', color: '#22C55E', stats: { nightOps: true, turretTraverse: 0.15, critChance: 0.08 }, positives: ['У Темряві +40% поворот башти та +15% кріт', '+15% поворот башти'], tags: ['Контр-Темрява', 'Башта'] },
  { codeNum: 608, name: 'Світлові трасери', group: 'Контр-прокляття та оптика', quality: 2, pools: ['shop', 'treasure'], icon: 'flame', color: '#FACC15', stats: { lightTracers: true, bulletSpeed: 65 }, positives: ['Кожен постріл освітлює траєкторію в Темряві', '+65 швидк. кулі'], tags: ['Контр-Темрява', 'Світло'] },
];

// ============================================================================
// GROUP VII-B (641–680): TEARDOWN VOXEL & DEBRIS PHYSICS (8 Named + 32 Crafted)
// ============================================================================
const GROUP_7B_NAMED: ItemSeedSpec[] = [
  { codeNum: 641, name: 'Відбійний Молот', group: 'Руйнування та уламки', quality: 3, pools: ['treasure', 'boss', 'shop'], icon: 'anvil', color: '#EA580C', stats: { wallBreakerMult: 2.0, damage: 0.5 }, positives: ['Снаряди руйнують цеглу й бетон ×3 швидше', '+0.5 шкоди'], tags: ['Стіни', 'Шкода'] },
  { codeNum: 642, name: 'Шрапнельний Скол', group: 'Руйнування та уламки', quality: 3, pools: ['treasure', 'shop', 'boss'], icon: 'sparkles', color: '#F97316', stats: { wallShrapnel: true, damage: 0.45 }, positives: ['Руйнування стін випускає 3 гострі уламки у ворогів', '+0.45 шкоди'], tags: ['Стіни', 'Атака'] },
  { codeNum: 643, name: 'Броня-Бульдозер', group: 'Руйнування та уламки', quality: 3, pools: ['boss', 'treasure', 'angel'], icon: 'shield', color: '#475569', stats: { bulldozerRam: true, armor: 0.1, soulHearts: 2 }, positives: ['Таран ламає цегляні стіни корпусом без шкоди', '+10% броні'], tags: ['Стіни', 'Таран'] },
  { codeNum: 644, name: 'Імпульсний Пилосос', group: 'Руйнування та уламки', quality: 3, pools: ['shop', 'treasure'], icon: 'magnet', color: '#0D9488', stats: { debrisVacuum: true, magnet: true, damage: 0.35 }, positives: ['Втягує уламки стін для тимчасового +шкоди', 'Магніт'], tags: ['Стіни', 'Магніт'] },
  { codeNum: 645, name: 'Арматурний Різак', group: 'Руйнування та уламки', quality: 3, pools: ['treasure', 'devil', 'boss'], icon: 'sword', color: '#DC2626', stats: { armorCutter: true, pierce: true, wallBreakerMult: 1.2 }, positives: ['Пробиває бетон і руйнує укриття ворогів', 'Пробиття'], tags: ['Стіни', 'Пробиття'] },
  { codeNum: 646, name: 'Цементна Суміш', group: 'Руйнування та уламки', category: 'active', quality: 2, pools: ['shop', 'treasure'], icon: 'anvil', color: '#94A3B8', maxCharges: 2, activeEffect: 'cement_wall', stats: { armor: 0.05 }, positives: ['[Q] Зводить захисну стіну з цегли перед танком', '+5% броні'], tags: ['Активка', 'Стіни'] },
  { codeNum: 647, name: 'Резонатор Стін', group: 'Руйнування та уламки', quality: 3, pools: ['treasure', 'shop'], icon: 'bomb', color: '#B45309', stats: { wallResonator: true, bombs: 3 }, positives: ['Вибух міни викликає ланцюгове руйнування стін', '+3 міни'], tags: ['Стіни', 'Міни'] },
  { codeNum: 648, name: 'Камʼяна Шкіра', group: 'Руйнування та уламки', quality: 3, pools: ['boss', 'angel', 'treasure'], icon: 'shield', color: '#64748B', stats: { stoneSkin: true, maxHp: 1, heal: 2 }, positives: ['Зруйновані стіни у кімнаті дають до +35% блоку', '+1 серце'], tags: ['Стіни', 'Броня'] },
];

// ============================================================================
// GROUP VII-C (681–720): TURRET & HULL INTERACTION (8 Named + 32 Crafted)
// ============================================================================
const GROUP_7C_NAMED: ItemSeedSpec[] = [
  { codeNum: 681, name: 'Стабілізатор Гіроскопа', group: 'Башта та корпус', quality: 3, pools: ['shop', 'treasure', 'angel'], icon: 'gear', color: '#0284C7', stats: { turretTraverse: 0.5, critChance: 0.1 }, positives: ['+50% швидкість повороту башти', '+10% кріт'], tags: ['Башта', 'Кріт'] },
  { codeNum: 682, name: 'Двовісна Башта', group: 'Башта та корпус', quality: 4, pools: ['treasure', 'secret', 'boss'], icon: 'orbit', color: '#7C3AED', stats: { rearTurret: true, fireRate: 0.25 }, positives: ['Тилова міні-турель сама відстрілює ворогів ззаду', '+0.25 темпу'], tags: ['Башта', 'Дрон'] },
  { codeNum: 683, name: 'Динамічна Інерція', group: 'Башта та корпус', quality: 3, pools: ['treasure', 'shop', 'boss'], icon: 'bolt', color: '#F59E0B', stats: { flickBonus: true, turretTraverse: 0.25 }, positives: ['Постріл після різкого фліку баштою +30% шкоди', '+25% башта'], tags: ['Башта', 'Шкода'] },
  { codeNum: 684, name: 'Кований Фронт', group: 'Башта та корпус', quality: 3, pools: ['angel', 'boss', 'treasure'], icon: 'shield', color: '#334155', stats: { frontalArmor: true, soulHearts: 2, turretTraverse: -0.15 }, positives: ['Лоб корпусу блокує 40% вхідної шкоди', '+1 синій щит'], negatives: ['-15% поворот башти'], tags: ['Корпус', 'Броня'] },
  { codeNum: 685, name: 'Дрифт-Режим', group: 'Башта та корпус', quality: 3, pools: ['treasure', 'shop'], icon: 'feather', color: '#06B6D4', stats: { moveSpeed: 42, turretTraverse: 0.4 }, positives: ['+42 швидкості', '+40% швидкість башти й розвороту'], tags: ['Корпус', 'Башта'] },
  { codeNum: 686, name: 'Башта-Вентилятор', group: 'Башта та корпус', quality: 3, pools: ['treasure', 'secret'], icon: 'vortex', color: '#0D9488', stats: { fanTurret: true, turretTraverse: 0.45 }, positives: ['Швидке обертання башти здуває ворожі кулі поруч', '+45% башта'], tags: ['Башта', 'Захист'] },
  { codeNum: 687, name: 'Противага-Маховик', group: 'Башта та корпус', quality: 3, pools: ['treasure', 'boss', 'shop'], icon: 'anchor', color: '#4F46E5', stats: { flywheelBonus: true, turretTraverse: 0.25 }, positives: ['При башті >1.5× дає +0.45 темпу стрільби', '+25% башта'], tags: ['Башта', 'Темп'] },
  { codeNum: 688, name: 'Незалежний Двигун', group: 'Башта та корпус', quality: 2, pools: ['shop', 'boss', 'treasure'], icon: 'gear', color: '#16A34A', stats: { equalReverse: true, moveSpeed: 24 }, positives: ['Задній хід такий же швидкий, як передній', '+24 швидк.'], tags: ['Корпус', 'Швидкість'] },
];

// ============================================================================
// GROUP VII-D (721–800): TANK SYNERGIES, CREW & TACTICS (10 Named + 70 Crafted)
// ============================================================================
const GROUP_7D_NAMED: ItemSeedSpec[] = [
  { codeNum: 721, name: 'Польовий Кухар', group: 'Екіпаж і тактика', quality: 3, pools: ['angel', 'shop', 'boss'], icon: 'heart', color: '#16A34A', stats: { fieldCook: true, heal: 2 }, positives: ['Кожні 2 зачищені кімнати без шкоди = +1 щит', '+1 серце'], tags: ['Екіпаж', 'HP'] },
  { codeNum: 722, name: 'Дизельний Турбонаддув', group: 'Екіпаж і тактика', quality: 3, pools: ['treasure', 'boss', 'shop'], icon: 'flame', color: '#EA580C', stats: { dieselTurbo: true, moveSpeed: 16 }, positives: ['Постій 2с → ривок +50% шкоди на 3с', '+16 швидк.'], tags: ['Тактика', 'Шкода'] },
  { codeNum: 723, name: 'Мінний Штовхач', group: 'Екіпаж і тактика', quality: 2, pools: ['shop', 'treasure'], icon: 'bomb', color: '#D97706', stats: { minePusher: true, bombs: 3 }, positives: ['Танк штовхає міни й бомби корпусом у ворогів', '+3 міни'], tags: ['Тактика', 'Міни'] },
  { codeNum: 724, name: 'Касетна Гільза', group: 'Екіпаж і тактика', quality: 3, pools: ['treasure', 'boss', 'shop'], icon: 'sparkles', color: '#DC2626', stats: { splitShot: true, ricochet: 1, damage: 0.4 }, positives: ['Кожен постріл розсипає уламки', '+1 рикошет', '+0.4 шкоди'], tags: ['Атака', 'Уламки'] },
  { codeNum: 725, name: 'Радіоперехоплювач', group: 'Екіпаж і тактика', quality: 3, pools: ['shop', 'angel', 'secret'], icon: 'compass', color: '#0284C7', stats: { compassBossShop: true, xraySecret: true, luck: 1 }, positives: ['Розкриває всі спецкімнати й секрети поверху', '+1 удача'], tags: ['Тактика', 'Мапа'] },
  { codeNum: 726, name: 'Танковий Таран-Шип', group: 'Екіпаж і тактика', quality: 3, pools: ['boss', 'devil', 'treasure'], icon: 'sword', color: '#B91C1C', stats: { bulldozerRam: true, damage: 0.65, moveSpeed: 18 }, positives: ['Таран пробиває ворогів і цеглу', '+0.65 шкоди', '+18 швидк.'], tags: ['Таран', 'Шкода'] },
  { codeNum: 727, name: 'Польова Кузня', group: 'Екіпаж і тактика', quality: 4, pools: ['secret', 'angel', 'boss'], icon: 'anvil', color: '#CA8A04', stats: { damageMult: 0.24, armor: 0.08, maxHp: 1, heal: 2 }, positives: ['Посилює корпус і гармату (+24% шкоди, +8% броні, +1 серце)'], tags: ['Екіпаж', 'Баланс'] },
  { codeNum: 728, name: 'Захисний Дим', group: 'Екіпаж і тактика', quality: 3, pools: ['shop', 'angel', 'treasure'], icon: 'shield', color: '#64748B', stats: { smokeOnLowHp: true, soulHearts: 2 }, positives: ['При <1 серці випускає димову завісу (сліпить ворогів)', '+1 щит'], tags: ['Тактика', 'Захист'] },
  { codeNum: 729, name: 'Заряджений Снарядник', group: 'Екіпаж і тактика', quality: 3, pools: ['shop', 'treasure', 'angel'], icon: 'battery', color: '#7C3AED', stats: { chargePer5Kills: true, fireRate: 0.35 }, positives: ['Кожні 5 убивств дають +1 заряд активки [Q]', '+0.35 темпу'], tags: ['Екіпаж', 'Активка'] },
  { codeNum: 730, name: 'Військовий Планшет v2', group: 'Екіпаж і тактика', quality: 4, pools: ['secret', 'angel', 'shop'], icon: 'chip', color: '#0891B2', stats: { compassBossShop: true, xraySecret: true, antiBlindness: true, rangefinder: true }, positives: ['Повний тактичний радар: секрети, бос, далекомір, контр-Сліпота'], tags: ['Тактика', 'Оптика'] },
];

// ============================================================================
// PROCEDURAL CURATED FILLERS FOR EXACTLY 800 UNIQUE ITEMS (item_001 .. item_800)
// Every generated item has a unique Ukrainian name, distinct stat combo,
// and STRICTLY >= 1 real positive effect!
// ============================================================================

interface ModifierSlice {
  prefix: string;
  color: string;
  tag: string;
  stats: ItemStats;
  pos: string;
  neg?: string;
  qBias: number;
}

interface CoreSlice {
  noun: string;
  icon: ItemIconKey;
  tag: string;
  stats: ItemStats;
  pos: string;
  neg?: string;
}

function mergeItemStats(a: ItemStats, b: ItemStats): ItemStats {
  const out: ItemStats = { ...a };
  for (const key of Object.keys(b) as Array<keyof ItemStats>) {
    const bv = b[key];
    const av = out[key];
    if (typeof bv === 'number') {
      const sum = ((typeof av === 'number' ? av : 0) + bv);
      (out as Record<string, unknown>)[key] = Math.round(sum * 1000) / 1000;
    } else if (typeof bv === 'boolean') {
      (out as Record<string, unknown>)[key] = Boolean(av || bv);
    }
  }
  return out;
}

function generateSliceItems(
  startCode: number,
  endCode: number,
  group: string,
  prefixes: ModifierSlice[],
  cores: CoreSlice[],
  defaultPools: ItemPool[]
): ItemSeedSpec[] {
  const result: ItemSeedSpec[] = [];
  const total = endCode - startCode + 1;
  for (let idx = 0; idx < total; idx++) {
    const pi = idx % prefixes.length;
    const ci = Math.floor(idx / prefixes.length) % cores.length;
    const p = prefixes[pi];
    const c = cores[(ci + pi) % cores.length];
    const tier = Math.floor(idx / (prefixes.length * cores.length));
    const suffix = tier > 0 ? ` Mk.${tier + 1}` : '';
    const merged = mergeItemStats(p.stats, c.stats);
    const positives = [p.pos, c.pos];
    const negatives = [p.neg, c.neg].filter((x): x is string => Boolean(x));
    const quality = Math.max(1, Math.min(4, 1 + p.qBias + (idx % 3 === 2 ? 1 : 0))) as ItemQuality;
    const pools: ItemPool[] = [...defaultPools];
    if (quality >= 3 && !pools.includes('boss')) pools.push('boss');
    if (quality === 4 && !pools.includes('secret')) pools.push('secret');

    const name = `${p.prefix} ${c.noun}${suffix}`;
    result.push({
      codeNum: startCode + idx,
      name,
      group,
      quality,
      pools,
      icon: c.icon,
      color: p.color,
      stats: merged,
      positives,
      negatives,
      tags: [p.tag, c.tag],
    });
  }
  return result;
}

// Group I fillers: 021–100 (80 items)
const G1_PREFIXES: ModifierSlice[] = [
  { prefix: 'Хромований', color: '#475569', tag: 'Шкода', stats: { damage: 0.45 }, pos: '+0.45 шкоди', qBias: 0 },
  { prefix: 'Форсований', color: '#EA580C', tag: 'Темп', stats: { fireRate: 0.45 }, pos: '+0.45 темпу', qBias: 1 },
  { prefix: 'Титановий', color: '#2563EB', tag: 'Броня', stats: { armor: 0.06, soulHearts: 1 }, pos: '+6% броні, +0.5 щита', qBias: 1 },
  { prefix: 'Реактивний', color: '#D97706', tag: 'Швидкість', stats: { moveSpeed: 26 }, pos: '+26 швидкості', qBias: 1 },
  { prefix: 'Гіроскопічний', color: '#0891B2', tag: 'Башта', stats: { turretTraverse: 0.22 }, pos: '+22% поворот башти', qBias: 1 },
  { prefix: 'Вольфрамовий', color: '#334155', tag: 'Шкода', stats: { damageMult: 0.14, moveSpeed: -8 }, pos: '+14% шкоди', neg: '-8 швидк.', qBias: 1 },
  { prefix: 'Карбоновий', color: '#0F172A', tag: 'Швидкість', stats: { moveSpeed: 22, turretTraverse: 0.15 }, pos: '+22 швидк., +15% башта', qBias: 1 },
  { prefix: 'Керамічний', color: '#64748B', tag: 'HP', stats: { maxHp: 1, heal: 2 }, pos: '+1 макс. серце', qBias: 1 },
  { prefix: 'Імперський', color: '#CA8A04', tag: 'Шкода', stats: { damageMult: 0.18, critChance: 0.06 }, pos: '+18% шкоди, +6% кріт', qBias: 2 },
  { prefix: 'Загартований', color: '#B91C1C', tag: 'Шкода', stats: { damage: 0.65, range: 0.25 }, pos: '+0.65 шкоди, +0.25с дальність', qBias: 1 },
];
const G1_CORES: CoreSlice[] = [
  { noun: 'циліндр', icon: 'bolt', tag: 'Темп', stats: { fireRate: 0.3 }, pos: '+0.3 темпу' },
  { noun: 'компенсатор', icon: 'sword', tag: 'Шкода', stats: { damage: 0.4 }, pos: '+0.4 шкоди' },
  { noun: 'бронелист', icon: 'shield', tag: 'Броня', stats: { armor: 0.05 }, pos: '+5% броні' },
  { noun: 'редуктор', icon: 'gear', tag: 'Башта', stats: { turretTraverse: 0.18 }, pos: '+18% башта' },
  { noun: 'маховик', icon: 'anchor', tag: 'Швидкість', stats: { moveSpeed: 18 }, pos: '+18 швидк.' },
  { noun: 'затвор', icon: 'layers', tag: 'Дальність', stats: { bulletSpeed: 55 }, pos: '+55 швидк. кулі' },
  { noun: 'приціл', icon: 'crosshair', tag: 'Кріт', stats: { critChance: 0.08 }, pos: '+8% кріт' },
  { noun: 'серцевик', icon: 'heart', tag: 'HP', stats: { soulHearts: 2 }, pos: '+1 синій щит' },
];

// Group II fillers: 121–200 (80 items) — also includes iconic signature attack mods (Brimstone, Katana, Colossus, Capacitor, Rocket, Laser)
const GROUP_2_EXTRA_SIGNATURE: ItemSeedSpec[] = [
  { codeNum: 121, name: 'Смертельний промінь', group: 'Траєкторії та снаряди', quality: 4, pools: ['devil', 'treasure', 'boss'], icon: 'flame', color: '#DC2626', heartCost: 2, stats: { brimstoneLaser: true, pierce: true, fireRateMult: -0.45 }, positives: ['Зарядний Brimstone-лазер (пробиває ворогів і цеглу)'], negatives: ['-45% темпу вогню'], tags: ['Промінь', 'Баф/Дебаф'] },
  { codeNum: 122, name: 'Сталева Катана', group: 'Траєкторії та снаряди', quality: 4, pools: ['treasure', 'boss', 'secret'], icon: 'sword', color: '#94A3B8', stats: { steelKatana: true, damageMult: 0.8 }, positives: ['Широка дуга меча ріже ворожі кулі', '+80% шкоди'], negatives: ['Лише ближня дистанція'], tags: ['Ближній бій', 'Баф/Дебаф'] },
  { codeNum: 123, name: 'Глухий Колос', group: 'Траєкторії та снаряди', quality: 4, pools: ['boss', 'treasure', 'devil'], icon: 'anvil', color: '#64748B', stats: { colossusShot: true, giantShot: true, damageMult: 0.6, moveSpeed: -30, fireRateMult: -0.3 }, positives: ['Снаряд ×2.5 ламає камінь', '+60% шкоди'], negatives: ['-30 швидк., -30% темпу'], tags: ['Колос', 'Баф/Дебаф'] },
  { codeNum: 124, name: 'Перевантажений Конденсатор', group: 'Траєкторії та снаряди', quality: 4, pools: ['treasure', 'secret', 'devil'], icon: 'battery', color: '#F59E0B', stats: { overchargedCapacitor: true, damage: 0.4 }, positives: ['Заряд пострілу до ×2.8 шкоди й розміру', '+0.4 шкоди'], negatives: ['>3с заряду викликає перегрів'], tags: ['Заряд', 'Баф/Дебаф'] },
  { codeNum: 125, name: 'Скляна Гармата', group: 'Траєкторії та снаряди', quality: 4, pools: ['devil', 'secret', 'treasure'], icon: 'sword', color: '#BE185D', stats: { damageMult: 1.0, critChance: 0.2, capMaxRedHearts: 2 }, positives: ['Шкода ×2.0', '+20% кріт'], negatives: ['Ліміт червоних сердець = 2'], tags: ['Ризик', 'Баф/Дебаф'] },
  { codeNum: 126, name: 'Нервовий Спуск', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'shop', 'devil'], icon: 'bolt', color: '#EA580C', stats: { fireRateMult: 0.55, nervousSpread: true, damageMult: -0.15 }, positives: ['+55% темпу стрільби'], negatives: ['Широкий розліт, -15% шкоди'], tags: ['Темп', 'Баф/Дебаф'] },
  { codeNum: 127, name: 'Іонний Промінь', group: 'Траєкторії та снаряди', quality: 4, pools: ['treasure', 'angel', 'secret'], icon: 'bolt', color: '#10B981', stats: { laserBeam: true, pierce: true, laserSight: true, damageMult: 0.2 }, positives: ['Миттєвий рикошетний лазер', 'Пробиття', '+20% шкоди'], tags: ['Промінь', 'Атака'] },
  { codeNum: 128, name: 'Ракетна Касета', group: 'Траєкторії та снаряди', quality: 4, pools: ['treasure', 'boss', 'devil'], icon: 'rocket', color: '#F43F5E', stats: { homingRocket: true, homing: true, explosive: true, damageMult: 0.15 }, positives: ['Самонавідні ракети зі сплеш-вибухом', '+15% шкоди'], tags: ['Ракети', 'Атака'] },
  { codeNum: 129, name: 'Дзеркало Рикошету', group: 'Траєкторії та снаряди', quality: 4, pools: ['angel', 'secret', 'boss'], icon: 'sparkles', color: '#0284C7', stats: { deflectingBullets: true, shieldingBullets: true, ricochet: 1 }, positives: ['Відбиває ворожі кулі назад у ворогів', '+1 рикошет'], tags: ['Захист', 'Рикошет'] },
  { codeNum: 130, name: 'Синтез Ядер', group: 'Траєкторії та снаряди', quality: 3, pools: ['treasure', 'secret', 'devil'], icon: 'gem', color: '#9333EA', stats: { mergingBullets: true, extraShots: 1 }, positives: ['Кулі зливаються в повітрі й вибухають уламками', '+1 снаряд'], tags: ['Атака', 'Залп'] },
];

const G2_PREFIXES: ModifierSlice[] = [
  { prefix: 'Пружний', color: '#059669', tag: 'Рикошет', stats: { ricochet: 1, bulletSpeed: 30 }, pos: '+1 рикошет, +30 швидк. кулі', qBias: 0 },
  { prefix: 'Наскрізний', color: '#1D4ED8', tag: 'Пробиття', stats: { pierce: true, range: 0.3 }, pos: 'Пробиття, +0.3с дальність', qBias: 2 },
  { prefix: 'Спектральний', color: '#0891B2', tag: 'Спектр', stats: { spectral: true, bulletSpeed: 35 }, pos: 'Крізь стіни, +35 швидк. кулі', qBias: 2 },
  { prefix: 'Віяловий', color: '#DC2626', tag: 'Залп', stats: { extraShots: 1, damageMult: -0.06 }, pos: '+1 снаряд', neg: '-6% шкоди', qBias: 2 },
  { prefix: 'Уламковий', color: '#EA580C', tag: 'Розщеплення', stats: { splitShot: true, damage: 0.3 }, pos: 'Розщеплення +0.3 шкоди', qBias: 2 },
  { prefix: 'Вибуховий', color: '#B91C1C', tag: 'Вибух', stats: { explosive: true, bulletSize: 1.2 }, pos: 'Вибухові кулі, +1.2 калібр', qBias: 2 },
  { prefix: 'Магнітний', color: '#7C3AED', tag: 'Самонаведення', stats: { inFlightSteering: true, range: 0.4 }, pos: 'Коригування в польоті', qBias: 1 },
  { prefix: 'Щитовий', color: '#2563EB', tag: 'Захист', stats: { shieldingBullets: true, bulletSize: 1.0 }, pos: 'Знищує ворожі кулі в повітрі', qBias: 1 },
  { prefix: 'Балістичний', color: '#CA8A04', tag: 'Дальність', stats: { range: 0.55, bulletSpeed: 70 }, pos: '+0.55с дальність, +70 швидк. кулі', qBias: 1 },
  { prefix: 'Орбітальний', color: '#0284C7', tag: 'Орбіта', stats: { floatingBumping: true, range: 0.7 }, pos: 'Зависання й відштовхування куль', qBias: 1 },
];
const G2_CORES: CoreSlice[] = [
  { noun: 'дульник', icon: 'crosshair', tag: 'Атака', stats: { damage: 0.45 }, pos: '+0.45 шкоди' },
  { noun: 'калібр', icon: 'bomb', tag: 'Калібр', stats: { bulletSize: 1.4, damage: 0.35 }, pos: '+1.4 розмір, +0.35 шкоди' },
  { noun: 'трасер', icon: 'sparkles', tag: 'Оптика', stats: { critChance: 0.1 }, pos: '+10% кріт' },
  { noun: 'снаряд', icon: 'sword', tag: 'Атака', stats: { bulletSpeed: 50 }, pos: '+50 швидк. кулі' },
  { noun: 'стабілізатор', icon: 'compass', tag: 'Дальність', stats: { range: 0.4 }, pos: '+0.4с дальність' },
  { noun: 'дефлектор', icon: 'orbit', tag: 'Рикошет', stats: { ricochet: 1 }, pos: '+1 рикошет' },
  { noun: 'модулятор', icon: 'vortex', tag: 'Темп', stats: { fireRate: 0.4 }, pos: '+0.4 темпу' },
];

// Group III fillers: 216–300 (85 items)
const G3_PREFIXES: ModifierSlice[] = [
  { prefix: 'Термітний', color: '#EA580C', tag: 'Вогонь', stats: { burn: true, damage: 0.35 }, pos: 'Підпал +0.35 шкоди', qBias: 1 },
  { prefix: 'Кріогенний', color: '#0284C7', tag: 'Лід', stats: { freeze: true, bulletSpeed: 30 }, pos: 'Заморозка +30 швидк. кулі', qBias: 1 },
  { prefix: 'Високовольтний', color: '#7C3AED', tag: 'Електрика', stats: { chainLightning: true, critChance: 0.06 }, pos: 'Ланцюгова блискавка', qBias: 2 },
  { prefix: 'Кислотний', color: '#65A30D', tag: 'Хімія', stats: { corrosiveChance: 0.3, damage: 0.3 }, pos: '30% корозія броні', qBias: 1 },
  { prefix: 'Ізотопний', color: '#84CC16', tag: 'Радіація', stats: { radAura: true, damage: 0.3 }, pos: 'Радіоактивна аура', qBias: 1 },
  { prefix: 'Акустичний', color: '#9333EA', tag: 'Контроль', stats: { fearChance: 0.2, fireRate: 0.25 }, pos: '20% страх ворогів', qBias: 1 },
  { prefix: 'Світлошумовий', color: '#F59E0B', tag: 'Світло', stats: { blindChance: 0.24, lightTracers: true }, pos: '24% засліплення + світло', qBias: 1 },
  { prefix: 'Нейро-хакерський', color: '#EC4899', tag: 'Хак', stats: { charmChance: 0.16, luck: 1 }, pos: '16% перехоплення ворога', qBias: 2 },
  { prefix: 'Шоковий', color: '#EAB308', tag: 'Контроль', stats: { stunChance: 0.18, damage: 0.35 }, pos: '18% параліч +0.35 шкоди', qBias: 1 },
  { prefix: 'Алхімічний', color: '#CA8A04', tag: 'Золото', stats: { midasChance: 0.16, coins: 4 }, pos: '16% золоте торкання, +4₴', qBias: 2 },
  { prefix: 'Гравітаційний', color: '#6366F1', tag: 'Контроль', stats: { gravTrap: true, range: 0.35 }, pos: 'Граві-стягування ворогів', qBias: 1 },
];
const G3_CORES: CoreSlice[] = [
  { noun: 'реактор', icon: 'flame', tag: 'Шкода', stats: { damageMult: 0.12 }, pos: '+12% шкоди' },
  { noun: 'інжектор', icon: 'flask', tag: 'Темп', stats: { fireRate: 0.35 }, pos: '+0.35 темпу' },
  { noun: 'заряд', icon: 'bolt', tag: 'Кріт', stats: { critChance: 0.1 }, pos: '+10% кріт' },
  { noun: 'балон', icon: 'biohazard', tag: 'Калібр', stats: { bulletSize: 1.2 }, pos: '+1.2 калібр' },
  { noun: 'конденсатор', icon: 'battery', tag: 'Дальність', stats: { range: 0.45 }, pos: '+0.45с дальність' },
  { noun: 'елемент', icon: 'snowflake', tag: 'Захист', stats: { soulHearts: 2 }, pos: '+1 синій щит' },
  { noun: 'випромінювач', icon: 'sparkles', tag: 'Удача', stats: { luck: 2 }, pos: '+2 удачі' },
  { noun: 'каталізатор', icon: 'droplet', tag: 'HP', stats: { vampirism: true }, pos: 'Вампіризм' },
];

// Group IV fillers: 311–400 (90 items)
const G4_PREFIXES: ModifierSlice[] = [
  { prefix: 'Штурмовий', color: '#DC2626', tag: 'Дрон', stats: { microFactory: true, damage: 0.25 }, pos: 'Спавн міні-танка +0.25 шкоди', qBias: 2 },
  { prefix: 'Орбітальний', color: '#2563EB', tag: 'Орбіта', stats: { orbitalShield: true, armor: 0.05 }, pos: 'Орбіт. щит +5% броні', qBias: 1 },
  { prefix: 'Циркулярний', color: '#B91C1C', tag: 'Орбіта', stats: { sawOrbital: true, damage: 0.35 }, pos: 'Пилка-орбітал +0.35 шкоди', qBias: 2 },
  { prefix: 'Лазерний', color: '#10B981', tag: 'Промінь', stats: { laserDrone: true, range: 0.3 }, pos: 'Лазерний супутник', qBias: 2 },
  { prefix: 'Медичний', color: '#16A34A', tag: 'HP', stats: { medicDrone: true, maxHp: 1 }, pos: 'Дрон-медик +1 серце', qBias: 1 },
  { prefix: 'Магнітний', color: '#0891B2', tag: 'Магніт', stats: { magnet: true, luck: 1 }, pos: 'Магніт луту +1 удача', qBias: 0 },
  { prefix: 'Саперний', color: '#D97706', tag: 'Міни', stats: { bombs: 2, explosive: true }, pos: 'Вибухові кулі +2 міни', qBias: 1 },
  { prefix: 'Розвідувальний', color: '#0D9488', tag: 'Оптика', stats: { laserSight: true, rangefinder: true }, pos: 'Лазер + далекомір', qBias: 1 },
  { prefix: 'Тиловий', color: '#7C3AED', tag: 'Башта', stats: { rearTurret: true, turretTraverse: 0.15 }, pos: 'Тилова турель +15% башта', qBias: 2 },
  { prefix: 'Гвардійський', color: '#334155', tag: 'Захист', stats: { orbitalShield: true, soulHearts: 2 }, pos: 'Щит-орбітал +1 синій щит', qBias: 1 },
];
const G4_CORES: CoreSlice[] = [
  { noun: 'дрон-супровід', icon: 'rocket', tag: 'Дрон', stats: { fireRate: 0.3 }, pos: '+0.3 темпу' },
  { noun: 'супутник', icon: 'orbit', tag: 'Орбіта', stats: { bulletSpeed: 45 }, pos: '+45 швидк. кулі' },
  { noun: 'модуль-охоронець', icon: 'shield', tag: 'Захист', stats: { armor: 0.06 }, pos: '+6% броні' },
  { noun: 'мікро-бот', icon: 'chip', tag: 'Швидкість', stats: { moveSpeed: 18 }, pos: '+18 швидк.' },
  { noun: 'ротор', icon: 'gear', tag: 'Башта', stats: { turretTraverse: 0.2 }, pos: '+20% башта' },
  { noun: 'вулик', icon: 'sparkles', tag: 'Кріт', stats: { critChance: 0.09 }, pos: '+9% кріт' },
  { noun: 'перехоплювач', icon: 'crosshair', tag: 'Шкода', stats: { damage: 0.45 }, pos: '+0.45 шкоди' },
  { noun: 'збирач', icon: 'magnet', tag: 'Економіка', stats: { coins: 5 }, pos: '+5 монет' },
  { noun: 'координатор', icon: 'compass', tag: 'Удача', stats: { luck: 2 }, pos: '+2 удачі' },
];

// Group V fillers: 411–500 (90 active Q modules!)
function generateGroup5Actives(): ItemSeedSpec[] {
  const templates: Array<{
    effect: ActiveEffectType;
    base: string;
    desc: string;
    charges: number;
    icon: ItemIconKey;
    color: string;
    pools: ItemPool[];
    q: ItemQuality;
  }> = [
    { effect: 'reroll', base: 'Кубик Реролу', desc: '[Q] Перекидає пʼєдестали в кімнаті', charges: 4, icon: 'dice', color: '#DC2626', pools: ['treasure', 'secret'], q: 4 },
    { effect: 'emp_wave', base: 'ЕМП-Пульсар', desc: '[Q] Знищує ворожі кулі й оглушає ворогів', charges: 3, icon: 'bolt', color: '#38BDF8', pools: ['treasure', 'shop', 'angel'], q: 3 },
    { effect: 'shield_dome', base: 'Барʼєр Егіди', desc: '[Q] Щит невразливості на 4с', charges: 3, icon: 'shield', color: '#2563EB', pools: ['angel', 'treasure'], q: 3 },
    { effect: 'combat_clone', base: 'Капсула Клонів', desc: '[Q] Спавнить 2 союзні міні-танки', charges: 4, icon: 'rocket', color: '#7C3AED', pools: ['treasure', 'secret'], q: 3 },
    { effect: 'orbital_strike', base: 'Маяк Авіаудару', desc: '[Q] Залп орбітальних вибухів по ворогах', charges: 4, icon: 'flame', color: '#EA580C', pools: ['treasure', 'devil'], q: 4 },
    { effect: 'trash_compactor', base: 'Прес Уламків', desc: '[Q] Перетворює ящики й сміття на ресурси', charges: 2, icon: 'anvil', color: '#64748B', pools: ['shop', 'treasure'], q: 2 },
    { effect: 'recycle_pedestal', base: 'Утилізатор', desc: '[Q] Конвертує пʼєдестал у постійні стати', charges: 3, icon: 'gear', color: '#059669', pools: ['shop', 'secret'], q: 3 },
    { effect: 'bomb_rain', base: 'Касетний Міномет', desc: '[Q] Скидає 5 мін навколо ворогів', charges: 3, icon: 'bomb', color: '#111111', pools: ['treasure', 'shop'], q: 3 },
    { effect: 'heal_full', base: 'Польовий Госпіталь', desc: '[Q] Відновлює +2 серця й +1 щит', charges: 5, icon: 'heart', color: '#16A34A', pools: ['angel', 'shop'], q: 3 },
    { effect: 'coin_shower', base: 'Скриня Контрабанди', desc: '[Q] Викидає 5–8 монет і ресурсів', charges: 4, icon: 'coin', color: '#CA8A04', pools: ['shop', 'secret'], q: 2 },
    { effect: 'freeze_room', base: 'Кріо-Сфера', desc: '[Q] Заморожує всіх ворогів на 4.5с', charges: 3, icon: 'snowflake', color: '#0284C7', pools: ['treasure', 'angel'], q: 3 },
    { effect: 'mega_barrage', base: 'Залп Нова', desc: '[Q] 12 рикошетних снарядів по колу', charges: 2, icon: 'sparkles', color: '#F97316', pools: ['treasure', 'devil'], q: 2 },
    { effect: 'laser_nova', base: 'Промінь Апогею', desc: '[Q] Потужний круговий лазерний імпульс', charges: 3, icon: 'crosshair', color: '#10B981', pools: ['angel', 'treasure'], q: 3 },
    { effect: 'dash_blast', base: 'Форсаж-Вибух', desc: '[Q] Реактивний ривок + ударна хвиля', charges: 1, icon: 'bolt', color: '#D97706', pools: ['treasure', 'shop'], q: 2 },
    { effect: 'overdrive', base: 'Стимулятор Берсерка', desc: '[Q] ×2 темп і +50% шкоди на 6с', charges: 3, icon: 'flame', color: '#BE185D', pools: ['devil', 'treasure'], q: 3 },
    { effect: 'teleport_treasure', base: 'Варп-Маяк', desc: '[Q] Миттєва телепортація в Арсенал', charges: 4, icon: 'vortex', color: '#0D9488', pools: ['secret', 'shop'], q: 3 },
    { effect: 'cement_wall', base: 'Інженерний Барʼєр', desc: '[Q] Будує цегляну стіну-укриття перед тобою', charges: 2, icon: 'anvil', color: '#94A3B8', pools: ['shop', 'treasure'], q: 2 },
  ];
  const variants: Array<{ adj: string; perk: string; stats: ItemStats }> = [
    { adj: 'Тактичний', perk: '+0.25 шкоди', stats: { damage: 0.25 } },
    { adj: 'Штурмовий', perk: '+0.25 темпу', stats: { fireRate: 0.25 } },
    { adj: 'Гвардійський', perk: '+1 синій щит', stats: { soulHearts: 2 } },
    { adj: 'Квантовий', perk: '+1 удача', stats: { luck: 1 } },
    { adj: 'Командирський', perk: '+15 швидкості', stats: { moveSpeed: 15 } },
    { adj: 'Експериментальний', perk: '+15% башта', stats: { turretTraverse: 0.15 } },
  ];
  const out: ItemSeedSpec[] = [];
  for (let i = 0; i < 90; i++) {
    const t = templates[i % templates.length];
    const v = variants[Math.floor(i / templates.length) % variants.length];
    out.push({
      codeNum: 411 + i,
      name: `${v.adj} ${t.base}`,
      group: 'Активні модулі [Q]',
      category: 'active',
      quality: t.q,
      pools: t.pools,
      icon: t.icon,
      color: t.color,
      maxCharges: t.charges,
      activeEffect: t.effect,
      stats: v.stats,
      positives: [t.desc, `Пасивно: ${v.perk}`],
      tags: ['Активка', v.adj],
    });
  }
  return out;
}

// Group VI fillers: 511–600 (90 items)
const G6_PREFIXES: ModifierSlice[] = [
  { prefix: 'Контрабандний', color: '#CA8A04', tag: 'Економіка', stats: { coins: 8, luck: 1 }, pos: '+8 монет, +1 удача', qBias: 1 },
  { prefix: 'Штабний', color: '#2563EB', tag: 'Мапа', stats: { compassBossShop: true, moveSpeed: 12 }, pos: 'Компас поверху +12 швидк.', qBias: 1 },
  { prefix: 'Секретний', color: '#06B6D4', tag: 'Секрет', stats: { xraySecret: true, keys: 1 }, pos: 'Рентген секретів +1 ключ', qBias: 2 },
  { prefix: 'Дисконтний', color: '#D97706', tag: 'Склад', stats: { vipDiscount: true, coins: 4 }, pos: '50% знижка Складу +4₴', qBias: 2 },
  { prefix: 'Магнітний', color: '#0891B2', tag: 'Магніт', stats: { magnet: true, coins: 5 }, pos: 'Магніт луту +5 монет', qBias: 1 },
  { prefix: 'Страховий', color: '#16A34A', tag: 'Захист', stats: { soulHearts: 2, armor: 0.06 }, pos: '+1 щит, +6% броні', qBias: 1 },
  { prefix: 'Левітаційний', color: '#38BDF8', tag: 'Політ', stats: { flying: true, moveSpeed: 18 }, pos: 'Політ над ямами +18 швидк.', qBias: 2 },
  { prefix: 'Слюсарний', color: '#0369A1', tag: 'Ключі', stats: { keys: 3, freeDoorsOnZeroKeys: true }, pos: '+3 ключі, відкриття при 0', qBias: 1 },
  { prefix: 'Золотоносний', color: '#EAB308', tag: 'Удача', stats: { luck: 3, coins: 6 }, pos: '+3 удачі, +6 монет', qBias: 1 },
  { prefix: 'Трофейний', color: '#9333EA', tag: 'Ресурси', stats: { coins: 6, keys: 1, bombs: 2 }, pos: '+6₴, +1 ключ, +2 міни', qBias: 1 },
];
const G6_CORES: CoreSlice[] = [
  { noun: 'сейф', icon: 'coin', tag: 'Монети', stats: { coins: 6 }, pos: '+6 монет' },
  { noun: 'пропуск', icon: 'key', tag: 'Ключі', stats: { keys: 2 }, pos: '+2 ключі' },
  { noun: 'вексель', icon: 'star', tag: 'Удача', stats: { luck: 2 }, pos: '+2 удачі' },
  { noun: 'ранець', icon: 'layers', tag: 'Міни', stats: { bombs: 2 }, pos: '+2 міни' },
  { noun: 'контракт', icon: 'crown', tag: 'Шкода', stats: { damage: 0.4 }, pos: '+0.4 шкоди' },
  { noun: 'поліс', icon: 'shield', tag: 'Броня', stats: { soulHearts: 2 }, pos: '+1 щит' },
  { noun: 'компас', icon: 'compass', tag: 'Швидкість', stats: { moveSpeed: 16 }, pos: '+16 швидк.' },
  { noun: 'архів', icon: 'chip', tag: 'Кріт', stats: { critChance: 0.08 }, pos: '+8% кріт' },
  { noun: 'пайок', icon: 'heart', tag: 'HP', stats: { maxHp: 1, heal: 2 }, pos: '+1 макс. серце' },
];

// Group VII-A fillers: 609–640 (32 light & anti-curse items)
const G7A_PREFIXES: ModifierSlice[] = [
  { prefix: 'Галогеновий', color: '#38BDF8', tag: 'Контр-Темрява', stats: { lightConeMult: 0.9, range: 0.25 }, pos: '+90% фара в Темряві', qBias: 1 },
  { prefix: 'Інфрачервоний', color: '#EF4444', tag: 'Контр-Темрява', stats: { thermalVision: true, critChance: 0.08 }, pos: 'Тепловізор ворогів +8% кріт', qBias: 2 },
  { prefix: 'Сигнальний', color: '#F59E0B', tag: 'Світло', stats: { glowingCasings: true, lightTracers: true }, pos: 'Світлові гільзи й трасери', qBias: 1 },
  { prefix: 'Екранований', color: '#0891B2', tag: 'Контр-Плутанина', stats: { antiConfusion: true, armor: 0.06 }, pos: 'Анти-Плутанина +6% броні', qBias: 1 },
  { prefix: 'Дешифруючий', color: '#A855F7', tag: 'Контр-Сліпота', stats: { antiBlindness: true, luck: 1 }, pos: 'Сканер під Сліпотою +1 удача', qBias: 1 },
  { prefix: 'Діагностичний', color: '#10B981', tag: 'Контр-HP', stats: { hullDetector: true, heal: 2 }, pos: 'Детектор HP +1 серце', qBias: 1 },
  { prefix: 'Нічний', color: '#22C55E', tag: 'Контр-Темрява', stats: { nightOps: true, turretTraverse: 0.18 }, pos: 'Бонус у Темряві +18% башта', qBias: 2 },
  { prefix: 'Фосфорний', color: '#FACC15', tag: 'Світло', stats: { lightTracers: true, blindChance: 0.16 }, pos: 'Світлові трасери +16% сліпота', qBias: 1 },
];
const G7A_CORES: CoreSlice[] = [
  { noun: 'прожектор', icon: 'eye', tag: 'Оптика', stats: { bulletSpeed: 45 }, pos: '+45 швидк. кулі' },
  { noun: 'візор', icon: 'crosshair', tag: 'Кріт', stats: { critChance: 0.09 }, pos: '+9% кріт' },
  { noun: 'датчик', icon: 'chip', tag: 'Дальність', stats: { range: 0.35 }, pos: '+0.35с дальність' },
  { noun: 'маячок', icon: 'sparkles', tag: 'Темп', stats: { fireRate: 0.3 }, pos: '+0.3 темпу' },
];

// Group VII-B fillers: 649–680 (32 Teardown voxel & debris items)
const G7B_PREFIXES: ModifierSlice[] = [
  { prefix: 'Дробильний', color: '#EA580C', tag: 'Стіни', stats: { wallBreakerMult: 1.4, damage: 0.3 }, pos: 'Руйнування стін ×2.4', qBias: 1 },
  { prefix: 'Уламковий', color: '#F97316', tag: 'Уламки', stats: { wallShrapnel: true, critChance: 0.06 }, pos: 'Шрапнель зі стін +6% кріт', qBias: 2 },
  { prefix: 'Таранний', color: '#475569', tag: 'Таран', stats: { bulldozerRam: true, moveSpeed: 16 }, pos: 'Ломає цеглу корпусом +16 швидк.', qBias: 1 },
  { prefix: 'Вакуумний', color: '#0D9488', tag: 'Уламки', stats: { debrisVacuum: true, magnet: true }, pos: 'Втягує уламки для +шкоди', qBias: 1 },
  { prefix: 'Бетонобійний', color: '#DC2626', tag: 'Стіни', stats: { armorCutter: true, damage: 0.45 }, pos: 'Пробиває бетон +0.45 шкоди', qBias: 2 },
  { prefix: 'Сейсмічний', color: '#B45309', tag: 'Міни', stats: { wallResonator: true, bombs: 2 }, pos: 'Ланцюговий обвал стін +2 міни', qBias: 1 },
  { prefix: 'Гранітний', color: '#64748B', tag: 'Броня', stats: { stoneSkin: true, armor: 0.06 }, pos: 'Броня від битих стін +6% броні', qBias: 1 },
  { prefix: 'Перфораторний', color: '#991B1B', tag: 'Стіни', stats: { wallBreakerMult: 1.8, fireRate: 0.3 }, pos: '×2.8 по стінах +0.3 темпу', qBias: 1 },
];
const G7B_CORES: CoreSlice[] = [
  { noun: 'ківш', icon: 'anvil', tag: 'Стіни', stats: { soulHearts: 2 }, pos: '+1 синій щит' },
  { noun: 'відвал', icon: 'shield', tag: 'Броня', stats: { armor: 0.05 }, pos: '+5% броні' },
  { noun: 'різак', icon: 'sword', tag: 'Шкода', stats: { damage: 0.4 }, pos: '+0.4 шкоди' },
  { noun: 'детонатор', icon: 'bomb', tag: 'Міни', stats: { bombs: 2 }, pos: '+2 міни' },
];

// Group VII-C fillers: 689–720 (32 turret & hull interaction items)
const G7C_PREFIXES: ModifierSlice[] = [
  { prefix: 'Сервопривідний', color: '#0284C7', tag: 'Башта', stats: { turretTraverse: 0.35 }, pos: '+35% поворот башти', qBias: 1 },
  { prefix: 'Двовісний', color: '#7C3AED', tag: 'Башта', stats: { rearTurret: true, turretTraverse: 0.15 }, pos: 'Тилова турель +15% башта', qBias: 2 },
  { prefix: 'Фліковий', color: '#F59E0B', tag: 'Башта', stats: { flickBonus: true, critChance: 0.08 }, pos: '+30% шкоди після фліку баштою', qBias: 2 },
  { prefix: 'Лобовий', color: '#334155', tag: 'Корпус', stats: { frontalArmor: true, armor: 0.05 }, pos: '40% блок лобом +5% броні', qBias: 1 },
  { prefix: 'Дрифтовий', color: '#06B6D4', tag: 'Корпус', stats: { moveSpeed: 28, turretTraverse: 0.25 }, pos: '+28 швидк., +25% башта', qBias: 1 },
  { prefix: 'Вихровий', color: '#0D9488', tag: 'Захист', stats: { fanTurret: true, turretTraverse: 0.22 }, pos: 'Здуває кулі обертом башти', qBias: 1 },
  { prefix: 'Маховиковий', color: '#4F46E5', tag: 'Темп', stats: { flywheelBonus: true, turretTraverse: 0.2 }, pos: 'Башта >1.5× дає +темп', qBias: 1 },
  { prefix: 'Реверсивний', color: '#16A34A', tag: 'Корпус', stats: { equalReverse: true, moveSpeed: 18 }, pos: '100% швидкість заднього ходу', qBias: 0 },
];
const G7C_CORES: CoreSlice[] = [
  { noun: 'погон башти', icon: 'gear', tag: 'Башта', stats: { turretTraverse: 0.18 }, pos: '+18% башта' },
  { noun: 'стабілізатор', icon: 'anchor', tag: 'Шкода', stats: { damage: 0.4 }, pos: '+0.4 шкоди' },
  { noun: 'гіроскоп', icon: 'orbit', tag: 'Кріт', stats: { critChance: 0.09 }, pos: '+9% кріт' },
  { noun: 'привід', icon: 'bolt', tag: 'Темп', stats: { fireRate: 0.35 }, pos: '+0.35 темпу' },
];

// Group VII-D fillers: 731–800 (70 tank synergies, crew & tactics items)
const G7D_PREFIXES: ModifierSlice[] = [
  { prefix: 'Польовий', color: '#16A34A', tag: 'Екіпаж', stats: { fieldCook: true, maxHp: 1 }, pos: 'Щит за 2 чисті кімнати +1 серце', qBias: 1 },
  { prefix: 'Турбодизельний', color: '#EA580C', tag: 'Тактика', stats: { dieselTurbo: true, moveSpeed: 14 }, pos: 'Ривок +50% шкоди після паузи', qBias: 1 },
  { prefix: 'Штовхальний', color: '#D97706', tag: 'Міни', stats: { minePusher: true, bombs: 2 }, pos: 'Штовхає міни корпусом +2 міни', qBias: 1 },
  { prefix: 'Димовий', color: '#64748B', tag: 'Захист', stats: { smokeOnLowHp: true, armor: 0.06 }, pos: 'Дим при <1 серці +6% броні', qBias: 1 },
  { prefix: 'Заряджаючий', color: '#7C3AED', tag: 'Активка', stats: { chargePer5Kills: true, fireRate: 0.25 }, pos: '+1 заряд [Q] за 5 убивств', qBias: 2 },
  { prefix: 'Командирський', color: '#0891B2', tag: 'Оптика', stats: { rangefinder: true, laserSight: true, critChance: 0.07 }, pos: 'Далекомір + лазер +7% кріт', qBias: 1 },
  { prefix: 'Штурмовий', color: '#DC2626', tag: 'Таран', stats: { bulldozerRam: true, damage: 0.45 }, pos: 'Таран-пробій +0.45 шкоди', qBias: 1 },
  { prefix: 'Механічний', color: '#334155', tag: 'Башта', stats: { turretTraverse: 0.25, equalReverse: true }, pos: '+25% башта, швидкий реверс', qBias: 1 },
  { prefix: 'Балістичний', color: '#059669', tag: 'Рикошет', stats: { ricochetSight: true, ricochet: 1 }, pos: 'Приціл рикошету +1 відскок', qBias: 2 },
  { prefix: 'Артилерійський', color: '#B45309', tag: 'Вибух', stats: { explosive: true, wallBreakerMult: 1.0 }, pos: 'Фугасні снаряди + руйнування стін', qBias: 2 },
];
const G7D_CORES: CoreSlice[] = [
  { noun: 'екіпаж', icon: 'heart', tag: 'Екіпаж', stats: { heal: 2, damage: 0.35 }, pos: '+1 серце, +0.35 шкоди' },
  { noun: 'інструктаж', icon: 'compass', tag: 'Тактика', stats: { luck: 2 }, pos: '+2 удачі' },
  { noun: 'боєкомплект', icon: 'layers', tag: 'Темп', stats: { fireRate: 0.35 }, pos: '+0.35 темпу' },
  { noun: 'ремкомплект', icon: 'shield', tag: 'Броня', stats: { soulHearts: 2 }, pos: '+1 синій щит' },
  { noun: 'планшет', icon: 'chip', tag: 'Оптика', stats: { range: 0.4 }, pos: '+0.4с дальність' },
  { noun: 'досилач', icon: 'bolt', tag: 'Швидкість', stats: { bulletSpeed: 55 }, pos: '+55 швидк. кулі' },
  { noun: 'приціл-автомат', icon: 'crosshair', tag: 'Кріт', stats: { critChance: 0.1 }, pos: '+10% кріт' },
];

export function buildCatalog800(): RogueliteItem[] {
  const allSpecs: ItemSeedSpec[] = [
    // Group I: 001–100
    ...GROUP_1_NAMED,
    ...generateSliceItems(21, 100, 'Стати й корпус', G1_PREFIXES, G1_CORES, ['treasure', 'shop', 'boss']),
    // Group II: 101–200
    ...GROUP_2_NAMED,
    ...GROUP_2_EXTRA_SIGNATURE,
    ...generateSliceItems(131, 200, 'Траєкторії та снаряди', G2_PREFIXES, G2_CORES, ['treasure', 'shop']),
    // Group III: 201–300
    ...GROUP_3_NAMED,
    ...generateSliceItems(216, 300, 'Статус-ефекти та стихії', G3_PREFIXES, G3_CORES, ['treasure', 'shop', 'devil']),
    // Group IV: 301–400
    ...GROUP_4_NAMED,
    ...generateSliceItems(311, 400, 'Дрони та орбітали', G4_PREFIXES, G4_CORES, ['treasure', 'shop', 'angel']),
    // Group V: 401–500
    ...GROUP_5_NAMED,
    ...generateGroup5Actives(),
    // Group VI: 501–600
    ...GROUP_6_NAMED,
    ...generateSliceItems(511, 600, 'Економіка, правила й захист', G6_PREFIXES, G6_CORES, ['shop', 'treasure', 'secret']),
    // Group VII-A: 601–640
    ...GROUP_7A_NAMED,
    ...generateSliceItems(609, 640, 'Контр-прокляття та оптика', G7A_PREFIXES, G7A_CORES, ['shop', 'treasure', 'angel']),
    // Group VII-B: 641–680
    ...GROUP_7B_NAMED,
    ...generateSliceItems(649, 680, 'Руйнування та уламки', G7B_PREFIXES, G7B_CORES, ['treasure', 'shop', 'boss']),
    // Group VII-C: 681–720
    ...GROUP_7C_NAMED,
    ...generateSliceItems(689, 720, 'Башта та корпус', G7C_PREFIXES, G7C_CORES, ['treasure', 'shop', 'boss']),
    // Group VII-D: 721–800
    ...GROUP_7D_NAMED,
    ...generateSliceItems(731, 800, 'Екіпаж і тактика', G7D_PREFIXES, G7D_CORES, ['treasure', 'shop', 'angel', 'boss']),
  ];

  // Guarantee unique display names if any combination overlaps
  const usedNames = new Set<string>();
  const items: RogueliteItem[] = [];
  for (const spec of allSpecs) {
    let finalName = spec.name;
    let dup = 2;
    while (usedNames.has(finalName.toLowerCase())) {
      finalName = `${spec.name} v${dup++}`;
    }
    usedNames.add(finalName.toLowerCase());
    items.push(makeItem({ ...spec, name: finalName }));
  }
  return items;
}
