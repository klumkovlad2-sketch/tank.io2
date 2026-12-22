import { TankClassId } from './tankClasses';

export type RogueliteHeroId =
  | 'vanguard'
  | 'mole'
  | 'herald'
  | 'gunner'
  | 'ghost'
  | 'bulldozer'
  | 'chemist'
  | 'magnet';

export interface RogueliteHeroSpec {
  id: RogueliteHeroId;
  name: string;
  role: string;
  passiveName: string;
  passiveDesc: string;
  desc: string;
  accent: string;
  darkAccent: string;
  /** Візуальна модель-заглушка для рендера, поки немає PNG-спрайтів */
  visualClass: TankClassId;
  redHearts: number;       // 0 для Привида (тільки сині щити!)
  soulHearts: number;      // стартові сині щити
  onlySoulHearts: boolean; // не може збирати червоні серця
  startCoins: number;
  startKeys: number;
  startBombs: number;
  moveSpeed: number;
  damage: number;
  fireRate: number;
  bulletSpeed: number;
  turretTraverseMult: number;
  blastRadiusMult: number;
  bombBreaksConcrete: boolean;
  radarRevealAll: boolean;
  lobbing: boolean;
  phaseShift: boolean;     // ривок з невразливістю 0.4с, КД 3с
  ramWallBreaker: boolean; // таран ламає цеглу/ящики й відкидає ворогів
  corrosiveEvery3: boolean;// кожен 3-й постріл +25% отримуваної шкоди
  magnetRadius: number;
  shopDiscount: number;    // 0.2 = 20% знижка
}

export const ROGUELITE_HEROES: RogueliteHeroSpec[] = [
  {
    id: 'vanguard',
    name: 'Авангард',
    role: 'Стандарт',
    passiveName: 'Трофейний ремкомплект',
    passiveDesc: 'Кожна 5-та зачищена кімната дає +0.5 синьої броні.',
    desc: 'Збалансований бойовий танк із надійною бронею.',
    accent: '#2563EB',
    darkAccent: '#1D4ED8',
    visualClass: 'standard',
    redHearts: 3,
    soulHearts: 0,
    onlySoulHearts: false,
    startCoins: 5,
    startKeys: 1,
    startBombs: 3,
    moveSpeed: 215,
    damage: 1.87,
    fireRate: 3.1,
    bulletSpeed: 460,
    turretTraverseMult: 1.0,
    blastRadiusMult: 1,
    bombBreaksConcrete: false,
    radarRevealAll: false,
    lobbing: false,
    phaseShift: false,
    ramWallBreaker: false,
    corrosiveEvery3: false,
    magnetRadius: 42,
    shopDiscount: 0,
  },
  {
    id: 'mole',
    name: 'Крот',
    role: 'Сапер',
    passiveName: 'Посилений заряд',
    passiveDesc: '+30% радіус вибухів; міни пробивають бетон до арматури.',
    desc: 'Повільний інженер із запасом вибухівки та міцним зарядом.',
    accent: '#D97706',
    darkAccent: '#92400E',
    visualClass: 'miner',
    redHearts: 3,
    soulHearts: 1,
    onlySoulHearts: false,
    startCoins: 5,
    startKeys: 1,
    startBombs: 5,
    moveSpeed: 185,
    damage: 2.13,
    fireRate: 2.6,
    bulletSpeed: 420,
    turretTraverseMult: 0.92,
    blastRadiusMult: 1.3,
    bombBreaksConcrete: true,
    radarRevealAll: false,
    lobbing: false,
    phaseShift: false,
    ramWallBreaker: false,
    corrosiveEvery3: false,
    magnetRadius: 42,
    shopDiscount: 0,
  },
  {
    id: 'herald',
    name: 'Вісник',
    role: 'Розвідник',
    passiveName: 'Тактичний радар',
    passiveDesc: 'Бачить усі кімнати поверху на планшеті ще зі старту.',
    desc: 'Дуже швидкий, але має лише 2 контейнери броні.',
    accent: '#0891B2',
    darkAccent: '#155E75',
    visualClass: 'sniper',
    redHearts: 2,
    soulHearts: 0,
    onlySoulHearts: false,
    startCoins: 6,
    startKeys: 1,
    startBombs: 2,
    moveSpeed: 268,
    damage: 1.7,
    fireRate: 3.7,
    bulletSpeed: 540,
    turretTraverseMult: 1.35,
    blastRadiusMult: 1,
    bombBreaksConcrete: false,
    radarRevealAll: true,
    lobbing: false,
    phaseShift: false,
    ramWallBreaker: false,
    corrosiveEvery3: false,
    magnetRadius: 48,
    shopDiscount: 0,
  },
  {
    id: 'gunner',
    name: 'Гарматник',
    role: 'Артилерист',
    passiveName: 'Навіс',
    passiveDesc: 'Снаряди перелітають стіни й залишають вогняну вирву.',
    desc: 'Самохідна артилерія з навісною траєкторією вогню.',
    accent: '#EA580C',
    darkAccent: '#9A3412',
    visualClass: 'mortar',
    redHearts: 3,
    soulHearts: 0,
    onlySoulHearts: false,
    startCoins: 5,
    startKeys: 1,
    startBombs: 3,
    moveSpeed: 196,
    damage: 2.64,
    fireRate: 1.9,
    bulletSpeed: 390,
    turretTraverseMult: 0.9,
    blastRadiusMult: 1.15,
    bombBreaksConcrete: false,
    radarRevealAll: false,
    lobbing: true,
    phaseShift: false,
    ramWallBreaker: false,
    corrosiveEvery3: false,
    magnetRadius: 42,
    shopDiscount: 0,
  },
  {
    id: 'ghost',
    name: 'Привид',
    role: 'РЕБ',
    passiveName: 'Фазовий зсув',
    passiveDesc: 'Ривок на Shift/Space із невразливістю 0.4с (КД 3с). Лише сині щити!',
    desc: 'Легкий експериментальний прототип радіоелектронної боротьби.',
    accent: '#7C3AED',
    darkAccent: '#4C1D95',
    visualClass: 'hover',
    redHearts: 0,
    soulHearts: 3,
    onlySoulHearts: true,
    startCoins: 5,
    startKeys: 1,
    startBombs: 2,
    moveSpeed: 245,
    damage: 1.96,
    fireRate: 3.4,
    bulletSpeed: 500,
    turretTraverseMult: 1.28,
    blastRadiusMult: 1,
    bombBreaksConcrete: false,
    radarRevealAll: false,
    lobbing: false,
    phaseShift: true,
    ramWallBreaker: false,
    corrosiveEvery3: false,
    magnetRadius: 45,
    shopDiscount: 0,
  },
  {
    id: 'bulldozer',
    name: 'Бульдозер',
    role: 'Штурмовик',
    passiveName: 'Таран',
    passiveDesc: 'Ламає цегляні стіни й ящики корпусом, відкидає ворогів без шкоди.',
    desc: 'Надважкий таранний танк із 5 серцями, але дуже повільний.',
    accent: '#475569',
    darkAccent: '#1E293B',
    visualClass: 'juggernaut',
    redHearts: 5,
    soulHearts: 0,
    onlySoulHearts: false,
    startCoins: 4,
    startKeys: 1,
    startBombs: 3,
    moveSpeed: 168,
    damage: 2.21,
    fireRate: 2.4,
    bulletSpeed: 410,
    turretTraverseMult: 0.82,
    blastRadiusMult: 1,
    bombBreaksConcrete: false,
    radarRevealAll: false,
    lobbing: false,
    phaseShift: false,
    ramWallBreaker: true,
    corrosiveEvery3: false,
    magnetRadius: 42,
    shopDiscount: 0,
  },
  {
    id: 'chemist',
    name: 'Хімік',
    role: 'Спецпідрозділ',
    passiveName: 'Корозія',
    passiveDesc: 'Кожен 3-й постріл розʼїдає броню ворога (+25% шкоди).',
    desc: 'Кислотні капсули, що послаблюють броньованих противників.',
    accent: '#16A34A',
    darkAccent: '#166534',
    visualClass: 'flamer',
    redHearts: 3,
    soulHearts: 0,
    onlySoulHearts: false,
    startCoins: 5,
    startKeys: 1,
    startBombs: 3,
    moveSpeed: 212,
    damage: 1.79,
    fireRate: 3.3,
    bulletSpeed: 445,
    turretTraverseMult: 1.0,
    blastRadiusMult: 1,
    bombBreaksConcrete: false,
    radarRevealAll: false,
    lobbing: false,
    phaseShift: false,
    ramWallBreaker: false,
    corrosiveEvery3: true,
    magnetRadius: 42,
    shopDiscount: 0,
  },
  {
    id: 'magnet',
    name: 'Магніт',
    role: 'Барахольщик',
    passiveName: 'Контрабандист',
    passiveDesc: 'Притягує лут у радіусі 120 px і дає 20% знижку в Складі.',
    desc: 'Починає з 15 монетами та 2 ключами — ідеальний для економіки.',
    accent: '#CA8A04',
    darkAccent: '#713F12',
    visualClass: 'twin',
    redHearts: 3,
    soulHearts: 0,
    onlySoulHearts: false,
    startCoins: 15,
    startKeys: 2,
    startBombs: 2,
    moveSpeed: 216,
    damage: 1.7,
    fireRate: 3.2,
    bulletSpeed: 455,
    turretTraverseMult: 1.0,
    blastRadiusMult: 1,
    bombBreaksConcrete: false,
    radarRevealAll: false,
    lobbing: false,
    phaseShift: false,
    ramWallBreaker: false,
    corrosiveEvery3: false,
    magnetRadius: 120,
    shopDiscount: 0.2,
  },
];

export function getRogueliteHero(id: string): RogueliteHeroSpec {
  return ROGUELITE_HEROES.find((h) => h.id === id) ?? ROGUELITE_HEROES[0];
}
