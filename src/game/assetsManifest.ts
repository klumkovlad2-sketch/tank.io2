export interface AssetEntry {
  path: string;
  size: string;
  category: 'tank' | 'boss' | 'enemy' | 'tile' | 'projectile' | 'item' | 'stat' | 'ui';
  pivot?: { x: number; y: number };
  note: string;
}

/**
 * Єдиний реєстр зовнішніх спрайтів і текстур для гри «Танчики.ІО».
 * Гра автоматично використовує векторну/canvas-заглушку, якщо файл ще відсутній.
 */
export const ASSETS_MANIFEST: Record<string, AssetEntry> = {
  // === 8 ГЕРОЇВ ROGUELITE (окремі корпус + башта з pivot по центру) ===
  tank_vanguard_body: { path: 'assets/tanks/vanguard_body.png', size: '64x64', category: 'tank', pivot: { x: 0.5, y: 0.5 }, note: 'Авангард — корпус' },
  tank_vanguard_turret: { path: 'assets/tanks/vanguard_turret.png', size: '64x64', category: 'tank', pivot: { x: 0.45, y: 0.5 }, note: 'Авангард — башта' },
  tank_mole_body: { path: 'assets/tanks/mole_body.png', size: '64x64', category: 'tank', pivot: { x: 0.5, y: 0.5 }, note: 'Крот — корпус сапера' },
  tank_mole_turret: { path: 'assets/tanks/mole_turret.png', size: '64x64', category: 'tank', pivot: { x: 0.45, y: 0.5 }, note: 'Крот — башта' },
  tank_herald_body: { path: 'assets/tanks/herald_body.png', size: '64x64', category: 'tank', pivot: { x: 0.5, y: 0.5 }, note: 'Вісник — легкий розвідкорпус' },
  tank_herald_turret: { path: 'assets/tanks/herald_turret.png', size: '64x64', category: 'tank', pivot: { x: 0.45, y: 0.5 }, note: 'Вісник — башта' },
  tank_gunner_body: { path: 'assets/tanks/gunner_body.png', size: '64x64', category: 'tank', pivot: { x: 0.5, y: 0.5 }, note: 'Гарматник — корпус артилерії' },
  tank_gunner_turret: { path: 'assets/tanks/gunner_turret.png', size: '64x64', category: 'tank', pivot: { x: 0.42, y: 0.5 }, note: 'Гарматник — гаубиця' },
  tank_ghost_body: { path: 'assets/tanks/ghost_body.png', size: '64x64', category: 'tank', pivot: { x: 0.5, y: 0.5 }, note: 'Привид — РЕБ корпус' },
  tank_ghost_turret: { path: 'assets/tanks/ghost_turret.png', size: '64x64', category: 'tank', pivot: { x: 0.48, y: 0.5 }, note: 'Привид — променева башта' },
  tank_bulldozer_body: { path: 'assets/tanks/bulldozer_body.png', size: '64x64', category: 'tank', pivot: { x: 0.5, y: 0.5 }, note: 'Бульдозер — ківш/корпус' },
  tank_bulldozer_turret: { path: 'assets/tanks/bulldozer_turret.png', size: '64x64', category: 'tank', pivot: { x: 0.44, y: 0.5 }, note: 'Бульдозер — важка башта' },
  tank_chemist_body: { path: 'assets/tanks/chemist_body.png', size: '64x64', category: 'tank', pivot: { x: 0.5, y: 0.5 }, note: 'Хімік — корпус спецпідрозділу' },
  tank_chemist_turret: { path: 'assets/tanks/chemist_turret.png', size: '64x64', category: 'tank', pivot: { x: 0.45, y: 0.5 }, note: 'Хімік — балони й ствол' },
  tank_magnet_body: { path: 'assets/tanks/magnet_body.png', size: '64x64', category: 'tank', pivot: { x: 0.5, y: 0.5 }, note: 'Магніт — корпус барахольщика' },
  tank_magnet_turret: { path: 'assets/tanks/magnet_turret.png', size: '64x64', category: 'tank', pivot: { x: 0.45, y: 0.5 }, note: 'Магніт — котушкова башта' },

  // === ТАЙЛИ СТІН І ПІДЛОГИ (48x48) ===
  tile_floor_z1: { path: 'assets/tiles/floor_z1.png', size: '48x48', category: 'tile', note: 'Плитка підлоги — Навчальний табір' },
  tile_floor_z2: { path: 'assets/tiles/floor_z2.png', size: '48x48', category: 'tile', note: 'Плитка підлоги — Жовта зона' },
  tile_floor_z3: { path: 'assets/tiles/floor_z3.png', size: '48x48', category: 'tile', note: 'Плитка підлоги — Червона зона' },
  tile_floor_z4: { path: 'assets/tiles/floor_z4.png', size: '48x48', category: 'tile', note: 'Плитка підлоги — Територія ворога' },
  tile_wall_brick: { path: 'assets/tiles/wall_brick.png', size: '48x48', category: 'tile', note: 'Цегла / штукатурка (Teardown)' },
  tile_wall_concrete: { path: 'assets/tiles/wall_concrete.png', size: '48x48', category: 'tile', note: 'Бетон / камінь' },
  tile_wall_rebar: { path: 'assets/tiles/wall_rebar.png', size: '48x48', category: 'tile', note: 'Армований метал (каркас)' },
  tile_wall_iron: { path: 'assets/tiles/wall_iron.png', size: '48x48', category: 'tile', note: 'Незламна залізна стіна' },
  tile_crate_wood: { path: 'assets/tiles/crate_wood.png', size: '48x48', category: 'tile', note: 'Деревʼяний ящик' },
  tile_barrel_fuel: { path: 'assets/tiles/barrel_fuel.png', size: '48x48', category: 'tile', note: 'Вибухова бочка ПММ' },

  // === СНАРЯДИ (32x32) ===
  proj_shell: { path: 'assets/projectiles/shell.png', size: '32x32', category: 'projectile', note: 'Звичайний латунний снаряд' },
  proj_ap: { path: 'assets/projectiles/ap_slug.png', size: '32x32', category: 'projectile', note: 'Бронебійна болванка ПТ-САУ' },
  proj_pellet: { path: 'assets/projectiles/pellet.png', size: '16x16', category: 'projectile', note: 'Картечина дробовика' },
  proj_mortar: { path: 'assets/projectiles/mortar.png', size: '32x32', category: 'projectile', note: 'Мінометний снаряд / міна' },
  proj_cryo: { path: 'assets/projectiles/cryo.png', size: '32x32', category: 'projectile', note: 'Крижаний кристал' },
  proj_rocket: { path: 'assets/projectiles/rocket.png', size: '32x32', category: 'projectile', note: 'Самонавідна ракета' },
  proj_acid: { path: 'assets/projectiles/acid.png', size: '32x32', category: 'projectile', note: 'Кислотна капсула Хіміка' },

  // === БОСИ (96x96) ===
  boss_btr_instructor: { path: 'assets/bosses/btr_instructor.png', size: '96x96', category: 'boss', note: 'БТР-Інструктор (Зона 1)' },
  boss_giant_bulldozer: { path: 'assets/bosses/giant_bulldozer.png', size: '96x96', category: 'boss', note: 'Велетень-Бульдозер (Зона 1)' },
  boss_turret_mk3: { path: 'assets/bosses/turret_mk3.png', size: '96x96', category: 'boss', note: 'Навчальна Турель МК-3 (Зона 1)' },
  boss_kamikaze_mother: { path: 'assets/bosses/kamikaze_mother.png', size: '96x96', category: 'boss', note: 'Камікадзе-Матка (Старий Ангар)' },
  boss_fuel_tanker: { path: 'assets/bosses/fuel_tanker.png', size: '96x96', category: 'boss', note: 'Бензовоз-Підривник (Склад ГСМ)' },
  boss_rail_draisine: { path: 'assets/bosses/rail_draisine.png', size: '96x96', category: 'boss', note: 'Бронепоїзд-Дрезина (Зона 2)' },
  boss_sapper_commander: { path: 'assets/bosses/sapper_commander.png', size: '96x96', category: 'boss', note: 'Сапер-Командир (Зона 2)' },
  boss_excavator: { path: 'assets/bosses/excavator.png', size: '96x96', category: 'boss', note: 'Кран-Екскаватор (Сіра промзона)' },
  boss_quarry_drill: { path: 'assets/bosses/quarry_drill.png', size: '96x96', category: 'boss', note: 'Карʼєрний Бур (Карʼєр)' },
  boss_twin_wardens: { path: 'assets/bosses/twin_wardens.png', size: '96x96', category: 'boss', note: 'Близнюки-Вартові (Зона 2)' },
  boss_aa_gun: { path: 'assets/bosses/aa_gun.png', size: '96x96', category: 'boss', note: 'ППО-Зенітка (Зона 2)' },
  boss_grad_division: { path: 'assets/bosses/grad_division.png', size: '96x96', category: 'boss', note: 'Арт-дивізіон «Град» (Зона 3)' },
  boss_double_grasp: { path: 'assets/bosses/double_grasp.png', size: '96x96', category: 'boss', note: 'Подвійний Захват (Зона 3)' },
  boss_smelter_golem: { path: 'assets/bosses/smelter_golem.png', size: '96x96', category: 'boss', note: 'Плавильний Голем (Ливарня)' },
  boss_desert_scorpion: { path: 'assets/bosses/desert_scorpion.png', size: '96x96', category: 'boss', note: 'Пустельний Скорпіон (Пустеля)' },
  boss_zeus_railgun: { path: 'assets/bosses/zeus_railgun.png', size: '96x96', category: 'boss', note: 'Рейкотрон «Зевс» (Зона 3)' },
  boss_pyro_dreadnought: { path: 'assets/bosses/pyro_dreadnought.png', size: '96x96', category: 'boss', note: 'Піроман-Дредноут (Зона 3)' },
  boss_mammoth_cruiser: { path: 'assets/bosses/mammoth_cruiser.png', size: '128x128', category: 'boss', note: 'Крейсер «Мамонт» (Зона 4)' },
  boss_factory_core: { path: 'assets/bosses/factory_core.png', size: '128x128', category: 'boss', note: 'Головне Ядро Заводу (Зона 4)' },
  boss_shadow_prototype: { path: 'assets/bosses/shadow_prototype.png', size: '96x96', category: 'boss', note: 'Прототип «Тінь» (Зона 4)' },
  boss_cyber_storm: { path: 'assets/bosses/cyber_storm.png', size: '96x96', category: 'boss', note: 'Кібер-Штурм (Зона 4)' },
  boss_giga_crusher: { path: 'assets/bosses/giga_crusher.png', size: '96x96', category: 'boss', note: 'Гіга-Крош (Зона 4)' },
  boss_monolith_titan: { path: 'assets/bosses/monolith_titan.png', size: '128x128', category: 'boss', note: 'Фінальний Титан «Моноліт» (Поверх 8)' },

  // === ВОРОГИ (48x48) ===
  enemy_scout: { path: 'assets/enemies/scout.png', size: '48x48', category: 'enemy', note: 'Легкий розвідник' },
  enemy_soldier: { path: 'assets/enemies/soldier.png', size: '48x48', category: 'enemy', note: 'Базовий танк' },
  enemy_sniper: { path: 'assets/enemies/sniper.png', size: '48x48', category: 'enemy', note: 'Снайперська САУ' },
  enemy_shield_guard: { path: 'assets/enemies/shield_guard.png', size: '48x48', category: 'enemy', note: 'Щитоносець' },
  enemy_kamikaze: { path: 'assets/enemies/kamikaze.png', size: '48x48', category: 'enemy', note: 'Бот-камікадзе' },
  enemy_mortar_bug: { path: 'assets/enemies/mortar_bug.png', size: '48x48', category: 'enemy', note: 'Мінометний жук' },
  enemy_drone: { path: 'assets/enemies/wasp_drone.png', size: '32x32', category: 'enemy', note: 'Малий літаючий дрон' },

  // === ІКОНКИ СТАТІВ ТА UI (32x32) ===
  stat_damage: { path: 'assets/ui/stat_damage.png', size: '32x32', category: 'stat', note: 'Іконка шкоди' },
  stat_fire_rate: { path: 'assets/ui/stat_fire_rate.png', size: '32x32', category: 'stat', note: 'Іконка темпу стрільби' },
  stat_speed: { path: 'assets/ui/stat_speed.png', size: '32x32', category: 'stat', note: 'Іконка швидкості' },
  stat_ricochet: { path: 'assets/ui/stat_ricochet.png', size: '32x32', category: 'stat', note: 'Іконка рикошету' },
  stat_crit: { path: 'assets/ui/stat_crit.png', size: '32x32', category: 'stat', note: 'Іконка криту' },
  stat_luck: { path: 'assets/ui/stat_luck.png', size: '32x32', category: 'stat', note: 'Іконка удачі' },
  stat_armor: { path: 'assets/ui/stat_armor.png', size: '32x32', category: 'stat', note: 'Іконка броні' },
  stat_items: { path: 'assets/ui/stat_items.png', size: '32x32', category: 'stat', note: 'Іконка артефактів' },

  // === ПРЕДМЕТИ (базові ключі, прозорий PNG 32x32) ===
  item_ammo_box: { path: 'assets/items/ammo_box.png', size: '32x32', category: 'item', note: 'Ящик патронів (базова іконка)' },
  item_medkit: { path: 'assets/items/medkit.png', size: '32x32', category: 'item', note: 'Ремкомплект / аптечка' },
  item_shield_cell: { path: 'assets/items/shield_cell.png', size: '32x32', category: 'item', note: 'Енергощит' },
  item_bomb_pack: { path: 'assets/items/bomb_pack.png', size: '32x32', category: 'item', note: 'Тротиловий заряд / міна' },
  item_keycard: { path: 'assets/items/keycard.png', size: '32x32', category: 'item', note: 'Ключ-карта доступу' },
  item_battery: { path: 'assets/items/battery.png', size: '32x32', category: 'item', note: 'Батарея заряду активки' },
  item_parachute_crate: { path: 'assets/items/parachute_crate.png', size: '48x48', category: 'ui', note: 'Вантаж HQ на парашуті' },
};

export type AssetKey = keyof typeof ASSETS_MANIFEST;
