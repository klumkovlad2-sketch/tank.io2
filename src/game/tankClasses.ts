export type GraphicsMode = 'classic' | 'grim';

export type TankCategoryId =
  | 'scout'
  | 'heavy'
  | 'sniper'
  | 'artillery'
  | 'assault'
  | 'cqb'
  | 'engineer'
  | 'experimental';

export type TankAttackMechanic =
  // 1. Scouts
  | 'rapid_ballistic'
  | 'phase_dash'
  | 'accel_ricochet'
  | 'drone_carrier'
  // 2. Heavy
  | 'ram_shield'
  | 'shockwave'
  | 'charge_boulder'
  | 'unstoppable_shell'
  // 3. Sniper
  | 'pierce_td'
  | 'charge_laser'
  | 'marker_split'
  | 'harpoon'
  // 4. Artillery
  | 'mortar'
  | 'cluster_mortar'
  | 'acid_flask'
  | 'orbital_marker'
  // 5. Assault
  | 'classic'
  | 'dual_cannon'
  | 'boomerang'
  | 'burst3'
  // 6. CQB
  | 'shotgun6'
  | 'flamer'
  | 'sword_slash'
  | 'buzzsaw'
  // 7. Engineer
  | 'cloaked_mine'
  | 'cryo_freeze'
  | 'turret_builder'
  | 'medic_vampire'
  // 8. Experimental
  | 'homing_missile'
  | 'gravity_orb'
  | 'mini_army'
  | 'mimic';

export interface TankCategoryMeta {
  id: TankCategoryId;
  name: string;
  nameEn: string;
  short: string;
  shortEn: string;
  desc: string;
  descEn: string;
  accent: string;
  icon: 'wind' | 'shield' | 'crosshair' | 'flame' | 'swords' | 'zap' | 'wrench' | 'sparkles';
}

export const TANK_CATEGORIES: TankCategoryMeta[] = [
  {
    id: 'scout',
    name: 'Скаути',
    nameEn: 'Scouts',
    short: 'Скаут',
    shortEn: 'Scout',
    desc: 'Висока швидкість, мала броня, блискавична маневреність',
    descEn: 'High speed, light armor, agile flanking',
    accent: '#0EA5E9',
    icon: 'wind',
  },
  {
    id: 'heavy',
    name: 'Тяжкі',
    nameEn: 'Heavies',
    short: 'Тяж',
    shortEn: 'Heavy',
    desc: 'Щит, ударні хвилі, зарядні валуни та незламна броня',
    descEn: 'Shields, shockwaves, charged boulders, heavy armor',
    accent: '#64748B',
    icon: 'shield',
  },
  {
    id: 'sniper',
    name: 'Снайперські',
    nameEn: 'Snipers',
    short: 'Снайпер',
    shortEn: 'Sniper',
    desc: 'Пробиття ПТ-САУ, єдиний лазер, маркер-телепорт і гарпун',
    descEn: 'Piercing TD, sole laser beam, split marker, harpoon',
    accent: '#8B5CF6',
    icon: 'crosshair',
  },
  {
    id: 'artillery',
    name: 'Артилерія',
    nameEn: 'Artillery',
    short: 'Арта',
    shortEn: 'Arty',
    desc: 'Міномет, касетні бомби, кислотні колби та орбітальний удар',
    descEn: 'Mortar, cluster shells, acid flasks, orbital strike',
    accent: '#F97316',
    icon: 'flame',
  },
  {
    id: 'assault',
    name: 'Штурмові',
    nameEn: 'Assault',
    short: 'Штурм',
    shortEn: 'Assault',
    desc: 'Класичний універсал, спарені стволи, бумеранг і черги по 3',
    descEn: 'Balanced MBT, twin cannon, steel boomerang, 3-round bursts',
    accent: '#2563EB',
    icon: 'swords',
  },
  {
    id: 'cqb',
    name: 'Дробові / Ближній бій',
    nameEn: 'Close Quarters',
    short: 'Ближній',
    shortEn: 'CQB',
    desc: 'Шотган, єдиний вогнемет, меч-гладіатор і передня циркулярка',
    descEn: 'Shotgun, sole flamer, bullet-cutting sword, buzzsaw',
    accent: '#E11D48',
    icon: 'zap',
  },
  {
    id: 'engineer',
    name: 'Інженерні',
    nameEn: 'Engineers',
    short: 'Інженер',
    shortEn: 'Eng',
    desc: 'Невидимі міни, єдина кріо-заморозка, авто-турелі й санітар',
    descEn: 'Cloaked mines, sole cryo freeze, turrets, medic/vampire',
    accent: '#14B8A6',
    icon: 'wrench',
  },
  {
    id: 'experimental',
    name: 'Унікальні',
    nameEn: 'Experimental',
    short: 'Прототип',
    shortEn: 'Proto',
    desc: 'Єдині ракети, гравітаційна куля, міні-армія та мімик',
    descEn: 'Sole homing missiles, gravity orb, mini-army, mimic',
    accent: '#10B981',
    icon: 'sparkles',
  },
];

export type TankClassId =
  // 1. Scouts (4)
  | 'scout_fox'
  | 'hover'
  | 'scout_wasp'
  | 'scout_lynx'
  // 2. Heavy (4)
  | 'heavy_bastion'
  | 'heavy_mammoth'
  | 'heavy_titan'
  | 'juggernaut'
  // 3. Sniper (4)
  | 'destroyer'
  | 'sniper_gauss'
  | 'sniper'
  | 'sniper_viper'
  // 4. Artillery (4)
  | 'mortar'
  | 'arty_grad'
  | 'arty_napalm'
  | 'arty_howitzer'
  // 5. Assault (4)
  | 'standard'
  | 'twin'
  | 'assault_centurion'
  | 'gatling'
  // 6. CQB (4)
  | 'shotgun'
  | 'flamer'
  | 'cqb_sawed'
  | 'cqb_inferno'
  // 7. Engineer (4)
  | 'miner'
  | 'cryo'
  | 'eng_sapper'
  | 'eng_frostbite'
  // 8. Experimental (4)
  | 'missile'
  | 'exp_prism'
  | 'exp_swarm'
  | 'laser';

export type TankVisualArchetype =
  | 'standard'
  | 'destroyer'
  | 'twin'
  | 'sniper'
  | 'hover'
  | 'juggernaut'
  | 'mortar'
  | 'shotgun'
  | 'flamer'
  | 'gatling'
  | 'miner'
  | 'cryo'
  | 'laser'
  | 'missile';

/** Base shell damage in classic/team/tournament modes (10× scaled for finer balancing). */
export const BASE_CLASSIC_DAMAGE = 10;

export interface TankClassSpec {
  id: TankClassId;
  category: TankCategoryId;
  visualArchetype: TankVisualArchetype;
  attackMechanic: TankAttackMechanic;
  name: string;
  short: string;
  desc: string;
  hasRotatingTurret: boolean;
  turretTurnSpeed: number; // rad/s (0 if fixed forward gun)
  hullTurnSpeed: number;   // rad/s
  moveSpeed: number;       // px/s (roguelite base; multiplier in classic)
  damageMult: number;      // multiplier vs BASE_CLASSIC_DAMAGE (10)
  fireRateMult: number;    // multiplier vs standard
  bulletSpeedMult: number;
  bulletSizeBonus: number;
  maxHpBonus: number;      // roguelite HP units (+2 = 1 full heart)
  soulHpBonus: number;     // roguelite armor hearts
  radius: number;
  flying: boolean;
  pierce: boolean;
  lobbing: boolean;
  laserSight: boolean;
  dualBarrel: boolean;
  ramDamage: number;
  classicSpeedMult: number;
  classicMaxAmmo: number;
  classicCooldownMult: number;
  classicHp: number;       // 10× scaled HP per tank class in classic/team/tournament modes
  accent: string;
  darkAccent: string;
  pelletCount?: number;
  pelletSpread?: number;
  maxBounces?: number;
  bulletLife?: number;
  lobMinRange?: number;
  lobRange?: number;
  splashRadius?: number;
  incendiary?: boolean;
  burnDamage?: number;
  cryo?: boolean;
  mineLayer?: boolean;
  laserBeam?: boolean;
  homing?: boolean;
  frontalShield?: boolean;
  chargeTime?: number;
  unstoppableShell?: boolean;
  noBarrel?: boolean;
}

export type TankBalanceOverride = Partial<
  Pick<
    TankClassSpec,
    | 'classicHp'
    | 'classicSpeedMult'
    | 'moveSpeed'
    | 'damageMult'
    | 'fireRateMult'
    | 'classicCooldownMult'
    | 'classicMaxAmmo'
    | 'bulletSpeedMult'
    | 'turretTurnSpeed'
    | 'hullTurnSpeed'
    | 'pelletCount'
    | 'maxBounces'
    | 'lobRange'
    | 'splashRadius'
  >
>;

/** Exactly 32 unique tanks (8 classes × 4 machines) — zero duplicate primary attack archetypes across classes. */
export const TANK_CLASSES: TankClassSpec[] = [
  // ==================== 1. СКАУТИ (4) ====================
  {
    id: 'scout_fox',
    category: 'scout',
    visualArchetype: 'gatling',
    attackMechanic: 'rapid_ballistic',
    name: 'Стріж',
    short: 'Стріж',
    desc: 'Кулеметник: швидкі легкі кулі з дуже високим темпом, без рикошету',
    hasRotatingTurret: true,
    turretTurnSpeed: 5.2,
    hullTurnSpeed: 3.5,
    moveSpeed: 262,
    damageMult: 0.42,
    fireRateMult: 2.8,
    bulletSpeedMult: 1.32,
    bulletSizeBonus: -1.4,
    maxHpBonus: -2,
    soulHpBonus: 0,
    radius: 14.5,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.28,
    classicMaxAmmo: 12,
    classicCooldownMult: 0.34,
    classicHp: 22,
    accent: '#38BDF8',
    darkAccent: '#0284C7',
    pelletSpread: 0.1,
    maxBounces: 0,
  },
  {
    id: 'hover',
    category: 'scout',
    visualArchetype: 'hover',
    attackMechanic: 'phase_dash',
    name: 'Фантом',
    short: 'Фантом',
    desc: 'Фазовий ривок на Space/Shift (0.35 с невразливості); стріляє швидкими голками',
    hasRotatingTurret: true,
    turretTurnSpeed: 5.0,
    hullTurnSpeed: 3.6,
    moveSpeed: 256,
    damageMult: 0.92,
    fireRateMult: 1.32,
    bulletSpeedMult: 1.65,
    bulletSizeBonus: -1.1,
    maxHpBonus: -2,
    soulHpBonus: 2,
    radius: 15,
    flying: true,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.24,
    classicMaxAmmo: 5,
    classicCooldownMult: 0.78,
    classicHp: 22,
    accent: '#0284C7',
    darkAccent: '#0369A1',
    maxBounces: 0,
  },
  {
    id: 'scout_wasp',
    category: 'scout',
    visualArchetype: 'standard',
    attackMechanic: 'accel_ricochet',
    name: 'Іскра',
    short: 'Іскра',
    desc: 'Рикошетник: компактні кулі з 3 гарантованими відскоками і пришвидшенням',
    hasRotatingTurret: true,
    turretTurnSpeed: 4.9,
    hullTurnSpeed: 3.3,
    moveSpeed: 250,
    damageMult: 0.84,
    fireRateMult: 1.24,
    bulletSpeedMult: 1.12,
    bulletSizeBonus: -0.9,
    maxHpBonus: -2,
    soulHpBonus: 0,
    radius: 15,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.22,
    classicMaxAmmo: 5,
    classicCooldownMult: 0.82,
    classicHp: 24,
    accent: '#06B6D4',
    darkAccent: '#0E7490',
    maxBounces: 3,
  },
  {
    id: 'scout_lynx',
    category: 'scout',
    visualArchetype: 'hover',
    attackMechanic: 'drone_carrier',
    name: 'Дрон-Носій',
    short: 'Дрон-Носій',
    desc: 'Не стріляє напряму: 2 орбітальні союзні міні-танки самі ведуть вогонь по цілях',
    hasRotatingTurret: true,
    turretTurnSpeed: 4.5,
    hullTurnSpeed: 3.2,
    moveSpeed: 244,
    damageMult: 0.65,
    fireRateMult: 1.4,
    bulletSpeedMult: 1.2,
    bulletSizeBonus: -0.8,
    maxHpBonus: -2,
    soulHpBonus: 2,
    radius: 15.5,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.18,
    classicMaxAmmo: 4,
    classicCooldownMult: 0.9,
    classicHp: 26,
    accent: '#0EA5E9',
    darkAccent: '#0369A1',
    maxBounces: 1,
    noBarrel: true,
  },

  // ==================== 2. ТЯЖКІ (4) ====================
  {
    id: 'heavy_bastion',
    category: 'heavy',
    visualArchetype: 'juggernaut',
    attackMechanic: 'ram_shield',
    name: 'Бастіон',
    short: 'Бастіон',
    desc: 'Лобовий щит (-50% шкоди спереду); таранний ривок відкидає ворогів і ламає цеглу',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.0,
    hullTurnSpeed: 2.0,
    moveSpeed: 174,
    damageMult: 1.15,
    fireRateMult: 0.9,
    bulletSpeedMult: 0.96,
    bulletSizeBonus: 1.4,
    maxHpBonus: 4,
    soulHpBonus: 4,
    radius: 21,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 20,
    classicSpeedMult: 0.84,
    classicMaxAmmo: 4,
    classicCooldownMult: 1.08,
    classicHp: 64,
    accent: '#475569',
    darkAccent: '#1E293B',
    frontalShield: true,
    maxBounces: 1,
  },
  {
    id: 'heavy_mammoth',
    category: 'heavy',
    visualArchetype: 'juggernaut',
    attackMechanic: 'shockwave',
    name: 'Танк-Брикет',
    short: 'Брикет',
    desc: 'Хвильовий: конусна ударна хвиля повітря відбиває ворожі снаряди назад',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.4,
    hullTurnSpeed: 1.9,
    moveSpeed: 168,
    damageMult: 1.22,
    fireRateMult: 0.92,
    bulletSpeedMult: 1.0,
    bulletSizeBonus: 2.0,
    maxHpBonus: 2,
    soulHpBonus: 4,
    radius: 21,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 12,
    classicSpeedMult: 0.82,
    classicMaxAmmo: 4,
    classicCooldownMult: 1.06,
    classicHp: 60,
    accent: '#64748B',
    darkAccent: '#334155',
    maxBounces: 0,
  },
  {
    id: 'heavy_titan',
    category: 'heavy',
    visualArchetype: 'juggernaut',
    attackMechanic: 'charge_boulder',
    name: 'Титан',
    short: 'Титан',
    desc: 'Зарядний: утримуй вогонь до 1.5 с — запускає валун, що ламає камінь і зносить 30%+ HP',
    hasRotatingTurret: true,
    turretTurnSpeed: 1.65,
    hullTurnSpeed: 1.75,
    moveSpeed: 160,
    damageMult: 1.6,
    fireRateMult: 0.65,
    bulletSpeedMult: 0.88,
    bulletSizeBonus: 3.8,
    maxHpBonus: 2,
    soulHpBonus: 4,
    radius: 21.5,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 10,
    classicSpeedMult: 0.78,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.35,
    classicHp: 62,
    accent: '#57534E',
    darkAccent: '#292524',
    chargeTime: 1.5,
    splashRadius: 46,
    maxBounces: 0,
  },
  {
    id: 'juggernaut',
    category: 'heavy',
    visualArchetype: 'juggernaut',
    attackMechanic: 'unstoppable_shell',
    name: 'Джаггернаут',
    short: 'Джаггер',
    desc: 'Незламний: повільні важкі ядра з мікро-сплешем, які неможливо знищити чи відбити',
    hasRotatingTurret: true,
    turretTurnSpeed: 1.55,
    hullTurnSpeed: 1.7,
    moveSpeed: 156,
    damageMult: 1.5,
    fireRateMult: 0.74,
    bulletSpeedMult: 0.74,
    bulletSizeBonus: 4.2,
    maxHpBonus: 4,
    soulHpBonus: 4,
    radius: 22,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 14,
    classicSpeedMult: 0.76,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.28,
    classicHp: 70,
    accent: '#334155',
    darkAccent: '#0F172A',
    splashRadius: 38,
    unstoppableShell: true,
    maxBounces: 1,
  },

  // ==================== 3. СНАЙПЕРСЬКІ (4) ====================
  {
    id: 'destroyer',
    category: 'sniper',
    visualArchetype: 'destroyer',
    attackMechanic: 'pierce_td',
    name: 'Вересень',
    short: 'Вересень',
    desc: 'ПТ-САУ без башти: миттєвий надшвидкий снаряд пробиває 2 ворогів наскрізь',
    hasRotatingTurret: false,
    turretTurnSpeed: 0,
    hullTurnSpeed: 2.25,
    moveSpeed: 196,
    damageMult: 1.85,
    fireRateMult: 0.74,
    bulletSpeedMult: 2.1,
    bulletSizeBonus: 1.6,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 18,
    flying: false,
    pierce: true,
    lobbing: false,
    laserSight: true,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.94,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.32,
    classicHp: 38,
    accent: '#B91C1C',
    darkAccent: '#7F1D1D',
    maxBounces: 0,
  },
  {
    id: 'sniper_gauss',
    category: 'sniper',
    visualArchetype: 'laser',
    attackMechanic: 'charge_laser',
    name: 'Світлонос',
    short: 'Світлонос',
    desc: 'ЄДИНИЙ лазерний танк! Зарядка 1.2 с — товстий суцільний промінь пропалює цеглу',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.1,
    hullTurnSpeed: 2.3,
    moveSpeed: 192,
    damageMult: 2.05,
    fireRateMult: 0.52,
    bulletSpeedMult: 2.2,
    bulletSizeBonus: 0,
    maxHpBonus: -2,
    soulHpBonus: 2,
    radius: 17,
    flying: false,
    pierce: true,
    lobbing: false,
    laserSight: true,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.94,
    classicMaxAmmo: 2,
    classicCooldownMult: 1.62,
    classicHp: 26,
    accent: '#10B981',
    darkAccent: '#047857',
    laserBeam: true,
    chargeTime: 1.2,
    maxBounces: 0,
  },
  {
    id: 'sniper',
    category: 'sniper',
    visualArchetype: 'sniper',
    attackMechanic: 'marker_split',
    name: 'Тінь-9',
    short: 'Тінь-9',
    desc: 'Маркерний: повільна куля-маркер — повторний постріл розщеплює її на 2 снаряди у бік прицілу',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.5,
    hullTurnSpeed: 2.45,
    moveSpeed: 204,
    damageMult: 1.3,
    fireRateMult: 0.82,
    bulletSpeedMult: 0.72,
    bulletSizeBonus: 0.6,
    maxHpBonus: -2,
    soulHpBonus: 2,
    radius: 16,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: true,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.98,
    classicMaxAmmo: 4,
    classicCooldownMult: 1.15,
    classicHp: 26,
    accent: '#7C3AED',
    darkAccent: '#5B21B6',
    maxBounces: 1,
  },
  {
    id: 'sniper_viper',
    category: 'sniper',
    visualArchetype: 'sniper',
    attackMechanic: 'harpoon',
    name: 'Арбалетник',
    short: 'Арбалет',
    desc: 'Гарпун на тросі: притягує влученого ворога ближче та оглушає на 0.4 с',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.6,
    hullTurnSpeed: 2.5,
    moveSpeed: 208,
    damageMult: 1.38,
    fireRateMult: 0.78,
    bulletSpeedMult: 1.55,
    bulletSizeBonus: 0.4,
    maxHpBonus: -1,
    soulHpBonus: 2,
    radius: 16.5,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.0,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.24,
    classicHp: 30,
    accent: '#9333EA',
    darkAccent: '#6B21A8',
    maxBounces: 0,
  },

  // ==================== 4. АРТИЛЕРІЯ / ТИЛОВІ (4) ====================
  {
    id: 'mortar',
    category: 'artillery',
    visualArchetype: 'mortar',
    attackMechanic: 'mortar',
    name: 'Грім',
    short: 'Грім',
    desc: 'Міномет: стріляє по високій дузі через стіни з регульованою дальністю, залишає вирву',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.2,
    hullTurnSpeed: 2.15,
    moveSpeed: 185,
    damageMult: 1.55,
    fireRateMult: 0.72,
    bulletSpeedMult: 0.88,
    bulletSizeBonus: 1.8,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 18,
    flying: false,
    pierce: false,
    lobbing: true,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.88,
    classicMaxAmmo: 2,
    classicCooldownMult: 1.42,
    classicHp: 32,
    accent: '#EA580C',
    darkAccent: '#9A3412',
    lobMinRange: 65,
    lobRange: 370,
    splashRadius: 68,
  },
  {
    id: 'arty_grad',
    category: 'artillery',
    visualArchetype: 'mortar',
    attackMechanic: 'cluster_mortar',
    name: 'Касета',
    short: 'Касета',
    desc: 'Кластер: навісний снаряд у найвищій точці розділяється на 5 міні-бомб по колу',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.1,
    hullTurnSpeed: 2.05,
    moveSpeed: 182,
    damageMult: 0.75,
    fireRateMult: 0.64,
    bulletSpeedMult: 0.9,
    bulletSizeBonus: 1.2,
    maxHpBonus: 0,
    soulHpBonus: 0,
    radius: 18.5,
    flying: false,
    pierce: false,
    lobbing: true,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.86,
    classicMaxAmmo: 2,
    classicCooldownMult: 1.52,
    classicHp: 32,
    accent: '#F97316',
    darkAccent: '#C2410C',
    lobMinRange: 80,
    lobRange: 390,
    splashRadius: 46,
  },
  {
    id: 'arty_napalm',
    category: 'artillery',
    visualArchetype: 'mortar',
    attackMechanic: 'acid_flask',
    name: 'Гієна',
    short: 'Гієна',
    desc: 'Кислотний: колби розбиваються в токсичну калюжу DoT на землі',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.4,
    hullTurnSpeed: 2.2,
    moveSpeed: 192,
    damageMult: 0.95,
    fireRateMult: 0.82,
    bulletSpeedMult: 0.92,
    bulletSizeBonus: 1.4,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 18,
    flying: false,
    pierce: false,
    lobbing: true,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.92,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.28,
    classicHp: 32,
    accent: '#65A30D',
    darkAccent: '#3F6212',
    lobMinRange: 60,
    lobRange: 340,
    splashRadius: 62,
  },
  {
    id: 'arty_howitzer',
    category: 'artillery',
    visualArchetype: 'mortar',
    attackMechanic: 'orbital_marker',
    name: 'Око',
    short: 'Око',
    desc: 'Орбітальний наводчик без ствола: ставить червону мітку — через 1.0 с падає удар з неба',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.4,
    hullTurnSpeed: 2.1,
    moveSpeed: 186,
    damageMult: 1.8,
    fireRateMult: 0.56,
    bulletSpeedMult: 1.0,
    bulletSizeBonus: 0,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 18,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.88,
    classicMaxAmmo: 2,
    classicCooldownMult: 1.65,
    classicHp: 30,
    accent: '#DC2626',
    darkAccent: '#991B1B',
    splashRadius: 76,
    noBarrel: true,
  },

  // ==================== 5. ШТУРМОВІ / УНІВЕРСАЛИ (4) ====================
  {
    id: 'standard',
    category: 'assault',
    visualArchetype: 'standard',
    attackMechanic: 'classic',
    name: 'Ветеран',
    short: 'Ветеран',
    desc: 'Класик: збалансована башта, надійні характеристики та 1 рикошет',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.1,
    hullTurnSpeed: 2.5,
    moveSpeed: 210,
    damageMult: 1.05,
    fireRateMult: 1.0,
    bulletSpeedMult: 1.05,
    bulletSizeBonus: 0,
    maxHpBonus: 0,
    soulHpBonus: 0,
    radius: 17,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.0,
    classicMaxAmmo: 4,
    classicCooldownMult: 1.0,
    classicHp: 34,
    accent: '#2563EB',
    darkAccent: '#1D4ED8',
    maxBounces: 1,
  },
  {
    id: 'twin',
    category: 'assault',
    visualArchetype: 'twin',
    attackMechanic: 'dual_cannon',
    name: 'Близнюк',
    short: 'Близнюк',
    desc: 'Спарений: два паралельні стволи ведуть щільний синхронний вогонь',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.5,
    hullTurnSpeed: 2.6,
    moveSpeed: 216,
    damageMult: 0.68,
    fireRateMult: 1.3,
    bulletSpeedMult: 1.05,
    bulletSizeBonus: -0.5,
    maxHpBonus: 0,
    soulHpBonus: 0,
    radius: 17,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: true,
    ramDamage: 0,
    classicSpeedMult: 1.02,
    classicMaxAmmo: 6,
    classicCooldownMult: 0.84,
    classicHp: 34,
    accent: '#D97706',
    darkAccent: '#B45309',
    maxBounces: 1,
  },
  {
    id: 'assault_centurion',
    category: 'assault',
    visualArchetype: 'standard',
    attackMechanic: 'boomerang',
    name: 'Бумеранг',
    short: 'Бумеранг',
    desc: 'Дискомет: сталевий бумеранг летить по дузі, зависає й повертається (шкода в обидва боки)',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.2,
    hullTurnSpeed: 2.5,
    moveSpeed: 210,
    damageMult: 1.05,
    fireRateMult: 0.88,
    bulletSpeedMult: 1.02,
    bulletSizeBonus: 2.2,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 17.5,
    flying: false,
    pierce: true,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.0,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.15,
    classicHp: 36,
    accent: '#1D4ED8',
    darkAccent: '#1E3A8A',
    maxBounces: 0,
  },
  {
    id: 'gatling',
    category: 'assault',
    visualArchetype: 'gatling',
    attackMechanic: 'burst3',
    name: 'Темп',
    short: 'Темп',
    desc: 'Черги: випускає швидку серію з 3 снарядів із короткою паузою на перезарядку',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.3,
    hullTurnSpeed: 2.5,
    moveSpeed: 206,
    damageMult: 0.54,
    fireRateMult: 1.25,
    bulletSpeedMult: 1.22,
    bulletSizeBonus: -0.9,
    maxHpBonus: 0,
    soulHpBonus: 0,
    radius: 17.5,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.98,
    classicMaxAmmo: 6,
    classicCooldownMult: 1.08,
    classicHp: 34,
    accent: '#0D9488',
    darkAccent: '#115E59',
    maxBounces: 1,
  },

  // ==================== 6. ДРОБОВІ / БЛИЖНІЙ БІЙ (4) ====================
  {
    id: 'shotgun',
    category: 'cqb',
    visualArchetype: 'shotgun',
    attackMechanic: 'shotgun6',
    name: 'Рубака',
    short: 'Рубака',
    desc: 'Шотган: віяло з 6 дробин — нищівна шкода впритул і спад на відстані',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.5,
    hullTurnSpeed: 2.55,
    moveSpeed: 208,
    damageMult: 0.56,
    fireRateMult: 0.74,
    bulletSpeedMult: 1.12,
    bulletSizeBonus: -1.1,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 18,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.98,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.38,
    classicHp: 40,
    accent: '#65A30D',
    darkAccent: '#3F6212',
    pelletCount: 6,
    pelletSpread: 0.52,
    maxBounces: 0,
    bulletLife: 0.72,
  },
  {
    id: 'flamer',
    category: 'cqb',
    visualArchetype: 'flamer',
    attackMechanic: 'flamer',
    name: 'Паяльник',
    short: 'Паяльник',
    desc: 'ЄДИНИЙ вогнемет у грі! Безперервний потік полумʼя DoT + підпалює ящики',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.9,
    hullTurnSpeed: 2.7,
    moveSpeed: 214,
    damageMult: 0.46,
    fireRateMult: 2.5,
    bulletSpeedMult: 0.8,
    bulletSizeBonus: 1.6,
    maxHpBonus: 2,
    soulHpBonus: 0,
    radius: 17.5,
    flying: false,
    pierce: true,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.05,
    classicMaxAmmo: 12,
    classicCooldownMult: 0.4,
    classicHp: 42,
    accent: '#E11D48',
    darkAccent: '#9F1239',
    pelletCount: 3,
    pelletSpread: 0.36,
    maxBounces: 0,
    bulletLife: 0.54,
    incendiary: true,
    burnDamage: 3,
  },
  {
    id: 'cqb_sawed',
    category: 'cqb',
    visualArchetype: 'shotgun',
    attackMechanic: 'sword_slash',
    name: 'Гладиатор',
    short: 'Гладиатор',
    desc: 'Широкий змах леза (180°–360°): рубає ворогів, знищує ворожі кулі й трощить цеглу',
    hasRotatingTurret: true,
    turretTurnSpeed: 4.5,
    hullTurnSpeed: 2.9,
    moveSpeed: 228,
    damageMult: 1.65,
    fireRateMult: 1.12,
    bulletSpeedMult: 1.0,
    bulletSizeBonus: 0,
    maxHpBonus: 2,
    soulHpBonus: 2,
    radius: 18,
    flying: false,
    pierce: true,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 8,
    classicSpeedMult: 1.1,
    classicMaxAmmo: 4,
    classicCooldownMult: 0.92,
    classicHp: 46,
    accent: '#F43F5E',
    darkAccent: '#9F1239',
    maxBounces: 0,
  },
  {
    id: 'cqb_inferno',
    category: 'cqb',
    visualArchetype: 'juggernaut',
    attackMechanic: 'buzzsaw',
    name: 'Таран-Пили',
    short: 'Таран-Пила',
    desc: 'Передня дискова пилка постійно ріже впритул + постріл запускає важкий диск пили',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.1,
    hullTurnSpeed: 2.4,
    moveSpeed: 204,
    damageMult: 1.25,
    fireRateMult: 0.86,
    bulletSpeedMult: 1.05,
    bulletSizeBonus: 2.8,
    maxHpBonus: 2,
    soulHpBonus: 2,
    radius: 19,
    flying: false,
    pierce: true,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 16,
    classicSpeedMult: 0.98,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.2,
    classicHp: 48,
    accent: '#BE123C',
    darkAccent: '#881337',
    maxBounces: 2,
  },

  // ==================== 7. ІНЖЕНЕРНІ / СПЕЦТЕХНІКА (4) ====================
  {
    id: 'miner',
    category: 'engineer',
    visualArchetype: 'miner',
    attackMechanic: 'cloaked_mine',
    name: 'Сапер',
    short: 'Сапер',
    desc: 'Кидає контактні міни, які через 1.5 с маскуються й стають невидимими для ворогів',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.0,
    hullTurnSpeed: 2.5,
    moveSpeed: 204,
    damageMult: 1.65,
    fireRateMult: 0.72,
    bulletSpeedMult: 0.76,
    bulletSizeBonus: 2.4,
    maxHpBonus: 2,
    soulHpBonus: 0,
    radius: 18,
    flying: false,
    pierce: false,
    lobbing: true,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.98,
    classicMaxAmmo: 4,
    classicCooldownMult: 1.25,
    classicHp: 40,
    accent: '#CA8A04',
    darkAccent: '#854D0E',
    lobMinRange: 45,
    lobRange: 250,
    splashRadius: 72,
    mineLayer: true,
    bulletLife: 9.5,
  },
  {
    id: 'cryo',
    category: 'engineer',
    visualArchetype: 'cryo',
    attackMechanic: 'cryo_freeze',
    name: 'Айсберг',
    short: 'Айсберг',
    desc: 'ЄДИНИЙ кріо-танк у грі! Бурульки сповільнюють, 3-тє влучання заморожує ворога в лід',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.3,
    hullTurnSpeed: 2.55,
    moveSpeed: 206,
    damageMult: 0.94,
    fireRateMult: 1.12,
    bulletSpeedMult: 1.15,
    bulletSizeBonus: 0.5,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 17.5,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.98,
    classicMaxAmmo: 4,
    classicCooldownMult: 0.94,
    classicHp: 36,
    accent: '#06B6D4',
    darkAccent: '#0E7490',
    cryo: true,
    maxBounces: 1,
  },
  {
    id: 'eng_sapper',
    category: 'engineer',
    visualArchetype: 'miner',
    attackMechanic: 'turret_builder',
    name: 'Турельщик',
    short: 'Турельщик',
    desc: 'Інженер-будівник: ставить до 2 стаціонарних авто-турелей, які самі наводяться й стріляють',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.2,
    hullTurnSpeed: 2.5,
    moveSpeed: 204,
    damageMult: 0.72,
    fireRateMult: 0.7,
    bulletSpeedMult: 1.05,
    bulletSizeBonus: 0,
    maxHpBonus: 2,
    soulHpBonus: 2,
    radius: 18,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.96,
    classicMaxAmmo: 2,
    classicCooldownMult: 1.65,
    classicHp: 42,
    accent: '#EAB308',
    darkAccent: '#A16207',
    maxBounces: 0,
  },
  {
    id: 'eng_frostbite',
    category: 'engineer',
    visualArchetype: 'standard',
    attackMechanic: 'medic_vampire',
    name: 'Санітар',
    short: 'Санітар',
    desc: 'Променевий медик: лікує союзників у Командах; висмоктує HP у ворогів у Соло/Дуелі',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.8,
    hullTurnSpeed: 2.6,
    moveSpeed: 214,
    damageMult: 0.85,
    fireRateMult: 1.45,
    bulletSpeedMult: 1.3,
    bulletSizeBonus: 0,
    maxHpBonus: 2,
    soulHpBonus: 2,
    radius: 17,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.03,
    classicMaxAmmo: 5,
    classicCooldownMult: 0.72,
    classicHp: 38,
    accent: '#14B8A6',
    darkAccent: '#0F766E',
    maxBounces: 0,
  },

  // ==================== 8. УНІКАЛЬНІ / ЕКСПЕРИМЕНТАЛЬНІ (4) ====================
  {
    id: 'missile',
    category: 'experimental',
    visualArchetype: 'missile',
    attackMechanic: 'homing_missile',
    name: 'Сфера',
    short: 'Сфера',
    desc: 'ЄДИНИЙ ракетний танк у грі! Самонавідні ракети з димним слідом і сплешем',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.7,
    hullTurnSpeed: 2.3,
    moveSpeed: 192,
    damageMult: 1.28,
    fireRateMult: 0.74,
    bulletSpeedMult: 0.88,
    bulletSizeBonus: 1.2,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 18,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.94,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.36,
    classicHp: 32,
    accent: '#F43F5E',
    darkAccent: '#BE123C',
    maxBounces: 0,
    bulletLife: 3.4,
    splashRadius: 52,
    homing: true,
  },
  {
    id: 'exp_prism',
    category: 'experimental',
    visualArchetype: 'laser',
    attackMechanic: 'gravity_orb',
    name: 'Гравитон',
    short: 'Гравитон',
    desc: 'Сингулярність: повільна фіолетова куля затягує ворогів і ворожі кулі всередину, потім вибухає',
    hasRotatingTurret: true,
    turretTurnSpeed: 2.8,
    hullTurnSpeed: 2.4,
    moveSpeed: 198,
    damageMult: 1.45,
    fireRateMult: 0.62,
    bulletSpeedMult: 0.56,
    bulletSizeBonus: 4.0,
    maxHpBonus: -1,
    soulHpBonus: 2,
    radius: 17,
    flying: false,
    pierce: true,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 0.97,
    classicMaxAmmo: 2,
    classicCooldownMult: 1.56,
    classicHp: 30,
    accent: '#9333EA',
    darkAccent: '#581C87',
    splashRadius: 78,
    bulletLife: 2.8,
    maxBounces: 0,
  },
  {
    id: 'exp_swarm',
    category: 'experimental',
    visualArchetype: 'hover',
    attackMechanic: 'mini_army',
    name: 'Командир',
    short: 'Командир',
    desc: 'Міні-армія: автоматично випускає до 3 союзних міні-танків, які полюють на ворогів',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.6,
    hullTurnSpeed: 2.7,
    moveSpeed: 214,
    damageMult: 0.72,
    fireRateMult: 0.85,
    bulletSpeedMult: 1.05,
    bulletSizeBonus: -0.6,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 17.5,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.02,
    classicMaxAmmo: 3,
    classicCooldownMult: 1.3,
    classicHp: 34,
    accent: '#EC4899',
    darkAccent: '#9D174D',
    maxBounces: 1,
  },
  {
    id: 'laser',
    category: 'experimental',
    visualArchetype: 'standard',
    attackMechanic: 'mimic',
    name: 'Мімик',
    short: 'Мімик',
    desc: 'Адаптивний: при влучанні першого ворожого снаряда копіює тип атаки нападника на 5 с',
    hasRotatingTurret: true,
    turretTurnSpeed: 3.4,
    hullTurnSpeed: 2.6,
    moveSpeed: 212,
    damageMult: 1.05,
    fireRateMult: 1.05,
    bulletSpeedMult: 1.1,
    bulletSizeBonus: 0,
    maxHpBonus: 0,
    soulHpBonus: 2,
    radius: 17,
    flying: false,
    pierce: false,
    lobbing: false,
    laserSight: false,
    dualBarrel: false,
    ramDamage: 0,
    classicSpeedMult: 1.02,
    classicMaxAmmo: 4,
    classicCooldownMult: 1.0,
    classicHp: 34,
    accent: '#10B981',
    darkAccent: '#047857',
    maxBounces: 1,
  },
];

export const TANK_CLASS_MAP: Record<TankClassId, TankClassSpec> = Object.fromEntries(
  TANK_CLASSES.map((c) => [c.id, c])
) as Record<TankClassId, TankClassSpec>;

export function getTanksByCategory(category: TankCategoryId): TankClassSpec[] {
  return TANK_CLASSES.filter((c) => c.category === category);
}

const OVERRIDES_KEY = 'tanchiki_balance_overrides_v3';
let balanceOverrides: Partial<Record<TankClassId, TankBalanceOverride>> = loadOverridesFromStorage();

function loadOverridesFromStorage(): Partial<Record<TankClassId, TankBalanceOverride>> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistOverrides(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OVERRIDES_KEY, JSON.stringify(balanceOverrides));
  } catch {
    // ignore storage errors
  }
}

export function getTankOverride(id: TankClassId): TankBalanceOverride {
  return balanceOverrides[id] ?? {};
}

export function getAllTankOverrides(): Partial<Record<TankClassId, TankBalanceOverride>> {
  return { ...balanceOverrides };
}

export function setTankOverride(id: TankClassId, patch: TankBalanceOverride): void {
  balanceOverrides = {
    ...balanceOverrides,
    [id]: { ...(balanceOverrides[id] ?? {}), ...patch },
  };
  persistOverrides();
}

export function resetTankOverride(id: TankClassId): void {
  const next = { ...balanceOverrides };
  delete next[id];
  balanceOverrides = next;
  persistOverrides();
}

export function resetAllTankOverrides(): void {
  balanceOverrides = {};
  persistOverrides();
}

export function getBaseTankClass(id: TankClassId | undefined): TankClassSpec {
  return TANK_CLASS_MAP[id ?? 'standard'] ?? TANK_CLASS_MAP.standard;
}

export function getTankClass(id: TankClassId | undefined): TankClassSpec {
  const base = getBaseTankClass(id);
  const ov = balanceOverrides[base.id];
  if (!ov) return base;
  return { ...base, ...ov };
}

export function normalizeAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Smoothly rotates `current` toward `target` with finite turn speed delay. */
export function turnTowardAngle(current: number, target: number, maxStep: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStep) return target;
  return normalizeAngle(current + Math.sign(diff) * maxStep);
}
