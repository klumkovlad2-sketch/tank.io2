export type AppLanguage = 'ua' | 'en';

export type PresetAvatarId =
  | 'tank'
  | 'shield'
  | 'skull'
  | 'star'
  | 'flame'
  | 'bolt'
  | 'crosshair'
  | 'crown';

export interface PlayerProfile {
  nickname: string;
  avatarId: PresetAvatarId;
  customAvatarDataUrl?: string | null;
  onboarded: boolean;
}

export type ParticleIntensity = 'low' | 'medium' | 'high';
export type MinimapSizeOption = 'small' | 'medium' | 'large';
export type ShieldKeyOption = 'shift' | 'rmb' | 'e';

export interface AppSettings {
  language: AppLanguage;
  crtMode: boolean; // Default OFF
  particleIntensity: ParticleIntensity;
  showLeftStats: boolean;
  showRightArtifacts: boolean;
  minimapSize: MinimapSizeOption;
  sfxVolume: number; // 0..1
  bgmVolume: number; // 0..1
  forceTouchControls: boolean;
  showAiRays: boolean; // Debug 8-ray feelers for non-Roguelite bots
  shieldKey: ShieldKeyOption; // PC Shield/Block keybind: Shift / Right-Click / E
  showExactCardStats: boolean; // Exact percentages vs qualitative labels on Draft Cards
}

export type TurretStyleId = 'classic' | 'twin' | 'sniper' | 'howitzer' | 'radar' | 'laser_prism';
export type TurretAddonId = 'none' | 'antenna' | 'rangefinder' | 'reactive' | 'visor';
export type HullStyleId = 'standard' | 'sloped' | 'heavy_skirt' | 'wedge' | 'compact';
export type HullAddonId = 'none' | 'fuel_drums' | 'dozer' | 'side_plates' | 'ammo_rack';
export type TrackStyleId = 'standard' | 'heavy_wide' | 'light_narrow' | 'spiked' | 'dual' | 'hover';
export type CamoPatternId =
  | 'steel'
  | 'forest'
  | 'urban'
  | 'desert'
  | 'carbon'
  | 'hazard'
  | 'rust'
  | 'neon';

export interface CustomTankDesign {
  enabled: boolean;
  applyScope: 'player_only' | 'all_tanks';
  turretStyle: TurretStyleId;
  turretAddon: TurretAddonId;
  hullStyle: HullStyleId;
  hullAddon: HullAddonId;
  trackStyle: TrackStyleId;
  turretPattern: CamoPatternId;
  hullPattern: CamoPatternId;
  turretColor: string;
  hullColor: string;
  accentColor: string;
}

export interface MobileControlSlot {
  xPct: number; // 0..100 viewport width
  yPct: number; // 0..100 viewport height
  scale: number; // 0.7..1.4
}

export type MobileControlKey =
  | 'move'
  | 'aim'
  | 'shield'
  | 'reload'
  | 'dash'
  | 'bomb'
  | 'active'
  | 'consumable';

export type MobileLayoutConfig = Record<MobileControlKey, MobileControlSlot>;

export interface SavedRunPreview {
  seed: string;
  heroId: string;
  floorNumber: number;
  kills: number;
  savedAt: number;
}

const PROFILE_KEY = 'tanchiki_profile_v1';
const SETTINGS_KEY = 'tanchiki_settings_v1';
const HANGAR_KEY = 'tanchiki_hangar_v1';
const MOBILE_LAYOUT_KEY = 'tanchiki_mobile_layout_v1';
const SAVED_RUN_KEY = 'tanchiki_last_run_v1';

export const DEFAULT_PROFILE: PlayerProfile = {
  nickname: 'Командир',
  avatarId: 'tank',
  customAvatarDataUrl: null,
  onboarded: false,
};

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'ua',
  crtMode: false,
  particleIntensity: 'high',
  showLeftStats: true,
  showRightArtifacts: true,
  minimapSize: 'medium',
  sfxVolume: 0.85,
  bgmVolume: 0.65,
  forceTouchControls: false,
  showAiRays: false,
  shieldKey: 'shift',
  showExactCardStats: false,
};

export const DEFAULT_CUSTOM_TANK: CustomTankDesign = {
  enabled: false,
  applyScope: 'player_only',
  turretStyle: 'classic',
  turretAddon: 'antenna',
  hullStyle: 'sloped',
  hullAddon: 'side_plates',
  trackStyle: 'heavy_wide',
  turretPattern: 'urban',
  hullPattern: 'forest',
  turretColor: '#3B82F6',
  hullColor: '#1E3A8A',
  accentColor: '#F59E0B',
};

export const DEFAULT_MOBILE_LAYOUT: MobileLayoutConfig = {
  move: { xPct: 12, yPct: 79, scale: 1 },
  aim: { xPct: 88, yPct: 79, scale: 1 },
  shield: { xPct: 74, yPct: 84, scale: 1 },
  reload: { xPct: 75, yPct: 64, scale: 0.92 },
  dash: { xPct: 26, yPct: 84, scale: 0.95 },
  bomb: { xPct: 74, yPct: 84, scale: 1 },
  active: { xPct: 75, yPct: 65, scale: 0.95 },
  consumable: { xPct: 88, yPct: 56, scale: 0.9 },
};

export function loadPlayerProfile(): PlayerProfile {
  if (typeof window === 'undefined') return DEFAULT_PROFILE;
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw);
    return {
      nickname: typeof parsed.nickname === 'string' && parsed.nickname.trim() ? parsed.nickname.trim().slice(0, 18) : DEFAULT_PROFILE.nickname,
      avatarId: parsed.avatarId ?? 'tank',
      customAvatarDataUrl: typeof parsed.customAvatarDataUrl === 'string' ? parsed.customAvatarDataUrl : null,
      onboarded: Boolean(parsed.onboarded),
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota
  }
}

export function loadAppSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const p = JSON.parse(raw);
    return {
      language: p.language === 'en' ? 'en' : 'ua',
      crtMode: Boolean(p.crtMode),
      particleIntensity: p.particleIntensity === 'low' || p.particleIntensity === 'medium' ? p.particleIntensity : 'high',
      showLeftStats: p.showLeftStats !== false,
      showRightArtifacts: p.showRightArtifacts !== false,
      minimapSize: p.minimapSize === 'small' || p.minimapSize === 'large' ? p.minimapSize : 'medium',
      sfxVolume: typeof p.sfxVolume === 'number' ? Math.max(0, Math.min(1, p.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      bgmVolume: typeof p.bgmVolume === 'number' ? Math.max(0, Math.min(1, p.bgmVolume)) : DEFAULT_SETTINGS.bgmVolume,
      forceTouchControls: Boolean(p.forceTouchControls),
      showAiRays: Boolean(p.showAiRays),
      shieldKey: p.shieldKey === 'rmb' || p.shieldKey === 'e' ? p.shieldKey : 'shift',
      showExactCardStats: Boolean(p.showExactCardStats),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export const loadSettings = loadAppSettings;
export const saveSettings = saveAppSettings;

let cachedCustomTank: CustomTankDesign | null = null;

export function loadCustomTankDesign(): CustomTankDesign {
  if (cachedCustomTank) return cachedCustomTank;
  if (typeof window === 'undefined') return DEFAULT_CUSTOM_TANK;
  try {
    const raw = localStorage.getItem(HANGAR_KEY);
    if (!raw) {
      cachedCustomTank = { ...DEFAULT_CUSTOM_TANK };
      return cachedCustomTank;
    }
    const parsed = JSON.parse(raw);
    cachedCustomTank = { ...DEFAULT_CUSTOM_TANK, ...parsed };
    return cachedCustomTank!;
  } catch {
    cachedCustomTank = { ...DEFAULT_CUSTOM_TANK };
    return cachedCustomTank;
  }
}

export function saveCustomTankDesign(design: CustomTankDesign): void {
  cachedCustomTank = { ...design };
  try {
    localStorage.setItem(HANGAR_KEY, JSON.stringify(design));
  } catch {
    // ignore
  }
}

export function loadMobileLayout(): MobileLayoutConfig {
  if (typeof window === 'undefined') return DEFAULT_MOBILE_LAYOUT;
  try {
    const raw = localStorage.getItem(MOBILE_LAYOUT_KEY);
    if (!raw) return DEFAULT_MOBILE_LAYOUT;
    const p = JSON.parse(raw);
    return {
      move: { ...DEFAULT_MOBILE_LAYOUT.move, ...(p.move ?? {}) },
      aim: { ...DEFAULT_MOBILE_LAYOUT.aim, ...(p.aim ?? {}) },
      shield: { ...DEFAULT_MOBILE_LAYOUT.shield, ...(p.shield ?? {}) },
      reload: { ...DEFAULT_MOBILE_LAYOUT.reload, ...(p.reload ?? {}) },
      dash: { ...DEFAULT_MOBILE_LAYOUT.dash, ...(p.dash ?? {}) },
      bomb: { ...DEFAULT_MOBILE_LAYOUT.bomb, ...(p.bomb ?? {}) },
      active: { ...DEFAULT_MOBILE_LAYOUT.active, ...(p.active ?? {}) },
      consumable: { ...DEFAULT_MOBILE_LAYOUT.consumable, ...(p.consumable ?? {}) },
    };
  } catch {
    return DEFAULT_MOBILE_LAYOUT;
  }
}

export function saveMobileLayout(layout: MobileLayoutConfig): void {
  try {
    localStorage.setItem(MOBILE_LAYOUT_KEY, JSON.stringify(layout));
  } catch {
    // ignore
  }
}

export function loadSavedRunPreview(): SavedRunPreview | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SAVED_RUN_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p.seed !== 'string') return null;
    return p as SavedRunPreview;
  } catch {
    return null;
  }
}

export function saveRunPreview(preview: SavedRunPreview | null): void {
  try {
    if (!preview) localStorage.removeItem(SAVED_RUN_KEY);
    else localStorage.setItem(SAVED_RUN_KEY, JSON.stringify(preview));
  } catch {
    // ignore
  }
}

export function tr(lang: AppLanguage, ua: string, en: string): string {
  return lang === 'en' ? en : ua;
}
