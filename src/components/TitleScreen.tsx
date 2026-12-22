import React, { useMemo, useState } from 'react';
import {
  Play,
  RotateCcw,
  Swords,
  Users,
  Compass,
  Settings,
  Volume2,
  VolumeX,
  Music,
  Maximize2,
  Minimize2,
  Wrench,
  Sparkles,
  Shuffle,
  Sliders,
  Wifi,
  Layers,
  Bot,
  User,
  Eye,
  Flame,
} from 'lucide-react';
import {
  createDefaultDraftSlots,
  DraftMultiPickMode,
  DraftSlotConfig,
  DraftSubMode,
  isDraftTeamMode,
} from '../game/draftArenas';
import { FFA_PALETTES, TEAM_PALETTES } from '../game/types';
import {
  AppLanguage,
  CustomTankDesign,
  PlayerProfile,
  SavedRunPreview,
  tr,
} from '../game/playerMeta';
import { generateRandomSeedCode } from '../game/rng';
import {
  getRogueliteHero,
  ROGUELITE_HEROES,
  RogueliteHeroId,
} from '../game/rogueliteHeroes';
import {
  getTankClass,
  getTanksByCategory,
  TANK_CATEGORIES,
  TankCategoryId,
  TankClassId,
} from '../game/tankClasses';
import {
  BotDifficulty,
  GameConfig,
  GameMode,
  MapSize,
  MatchRule,
  RogueliteMapSize,
} from '../game/types';
import { PlayerAvatar } from './PlayerAvatar';
import { TankPreviewCard } from './TankPreviewCard';

interface TitleScreenProps {
  config: GameConfig;
  profile: PlayerProfile;
  lang: AppLanguage;
  customTank: CustomTankDesign;
  savedRun: SavedRunPreview | null;
  muted: boolean;
  musicMuted: boolean;
  isFullscreen: boolean;
  onChangeConfig: (patch: Partial<GameConfig>) => void;
  onStart: () => void;
  onStartDraft: (slots: DraftSlotConfig[]) => void;
  onStartNewRun: () => void;
  onContinueRun: () => void;
  onOpenHangar: () => void;
  onOpenOptions: () => void;
  onOpenProfile: () => void;
  onOpenCheats: () => void;
  onOpenMultiplayer: () => void;
  mpRoomCode?: string | null;
  mpConnected?: boolean;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onToggleFullscreen: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  config,
  profile,
  lang,
  customTank,
  savedRun,
  muted,
  musicMuted,
  isFullscreen,
  onChangeConfig,
  onStart,
  onStartDraft,
  onStartNewRun,
  onContinueRun,
  onOpenHangar,
  onOpenOptions,
  onOpenProfile,
  onOpenCheats,
  onOpenMultiplayer,
  mpRoomCode,
  mpConnected,
  onToggleLanguage,
  onToggleMute,
  onToggleMusic,
  onToggleFullscreen,
}) => {
  const activeTankSpec = getTankClass(config.tankClass);
  const [selectedCategory, setSelectedCategory] = useState<TankCategoryId>(
    activeTankSpec.category
  );
  const draftSubMode: DraftSubMode = config.draftSubMode ?? '2v2';
  const [draftSlots, setDraftSlots] = useState<DraftSlotConfig[]>(() =>
    createDefaultDraftSlots(draftSubMode, profile.nickname, config.difficulty)
  );

  const categoryTanks = useMemo(
    () => getTanksByCategory(selectedCategory),
    [selectedCategory]
  );

  const stats = useMemo(() => {
    try {
      const raw = localStorage.getItem('tanchiki_stats');
      const parsed = raw ? JSON.parse(raw) : {};
      const rlRaw = localStorage.getItem('tanchiki_roguelite_best');
      const rl = rlRaw ? JSON.parse(rlRaw) : {};
      return {
        wins: Number(parsed.wins || 0),
        bestKills: Number(parsed.bestKills || 0),
        bestFloor: Number(rl.bestFloor || 0),
      };
    } catch {
      return { wins: 0, bestKills: 0, bestFloor: 0 };
    }
  }, []);

  const selectedHeroId: RogueliteHeroId = config.rogueliteHero ?? 'vanguard';
  const selectedHero = getRogueliteHero(selectedHeroId);
  const isRoguelite = config.mode === 'roguelite';
  const isDraftArena = config.mode === 'draft_arena';

  const handleSelectDraftSubMode = (sub: DraftSubMode) => {
    onChangeConfig({ draftSubMode: sub });
    setDraftSlots(createDefaultDraftSlots(sub, profile.nickname, config.difficulty));
  };

  const handleCycleSlotRole = (slotId: string) => {
    setDraftSlots((prev) =>
      prev.map((s) => {
        if (s.slotId !== slotId) return s;
        if (s.role === 'human') return { ...s, role: 'bot', name: `Бот-${s.slotId.slice(-1)}` };
        if (s.role === 'bot') return { ...s, role: 'empty' };
        return { ...s, role: 'human', name: profile.nickname || 'Командир' };
      })
    );
  };

  const handleCycleBotDiff = (slotId: string) => {
    setDraftSlots((prev) =>
      prev.map((s) => {
        if (s.slotId !== slotId) return s;
        const next: BotDifficulty =
          s.botDifficulty === 'easy' ? 'medium' : s.botDifficulty === 'medium' ? 'hard' : 'easy';
        return { ...s, botDifficulty: next };
      })
    );
  };

  const handleSetAllBotsSpectator = () => {
    setDraftSlots((prev) =>
      prev.map((s, idx) => ({
        ...s,
        role: 'bot',
        name: ['Вектор', 'Граніт', 'Кобальт', 'Сапфір', 'Імпульс', 'Шторм'][idx % 6],
      }))
    );
  };

  const handleSelectCategory = (catId: TankCategoryId) => {
    setSelectedCategory(catId);
    const list = getTanksByCategory(catId);
    if (list.length > 0 && !list.some((t) => t.id === config.tankClass)) {
      onChangeConfig({ tankClass: list[0].id, experimentalTanks: true });
    }
  };

  const handleSelectTank = (tankId: TankClassId) => {
    onChangeConfig({ tankClass: tankId, experimentalTanks: true });
  };

  const handleModeChange = (mode: GameMode) => {
    onChangeConfig({ mode });
  };

  return (
    <div className="menu-vignette-overlay fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto text-slate-100">
      {/* TOP BAR */}
      <header className="flex w-full items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3">
        {/* Left: Player Profile Card + Best Records */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenProfile}
            className="group flex items-center gap-2.5 rounded-xl border border-slate-600/80 bg-slate-900/85 px-2.5 py-1.5 text-left shadow-lg transition hover:border-amber-400/80 hover:bg-slate-800/90"
            title={tr(lang, 'Редагувати профіль', 'Edit Profile')}
          >
            <PlayerAvatar profile={profile} size={34} />
            <div className="min-w-0">
              <div className="max-w-[120px] truncate font-display text-xs font-extrabold text-white group-hover:text-amber-300">
                {profile.nickname}
              </div>
              <div className="text-[10px] font-semibold text-slate-400">
                {tr(lang, 'Профіль', 'Profile')}
              </div>
            </div>
          </button>

          <div className="hidden items-center gap-3 rounded-xl border border-slate-700/80 bg-slate-900/75 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-300 sm:flex">
            <span title={tr(lang, 'Перемоги', 'Wins')}>
              <span className="text-amber-400">★</span> {stats.wins}
            </span>
            <span className="text-slate-600">|</span>
            <span title={tr(lang, 'Рекорд фрагів', 'Best Kills')}>
              <span className="text-rose-400">✦</span> {stats.bestKills}
            </span>
            {stats.bestFloor > 0 && (
              <>
                <span className="text-slate-600">|</span>
                <span title={tr(lang, 'Кращий поверх', 'Best Floor')}>
                  <span className="text-sky-400">F</span>
                  {stats.bestFloor}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right: Language UA/EN, Fullscreen, Settings */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleLanguage}
            className="rounded-lg border border-slate-600/80 bg-slate-900/85 px-2.5 py-1.5 font-mono text-xs font-extrabold text-amber-300 shadow hover:border-amber-400 hover:bg-slate-800"
            title={tr(lang, 'Змінити мову', 'Switch Language')}
          >
            {lang === 'ua' ? 'UA' : 'EN'}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600/80 bg-slate-900/85 text-slate-200 shadow hover:border-slate-400 hover:bg-slate-800"
            title={tr(lang, 'На весь екран', 'Fullscreen')}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/60 bg-slate-900/90 px-3 py-1.5 text-xs font-extrabold text-emerald-200 shadow hover:border-emerald-400 hover:bg-emerald-950/70"
          >
            <Wifi className={`h-3.5 w-3.5 ${mpConnected ? 'text-emerald-400' : 'text-slate-400'}`} />
            <span className="hidden sm:inline">
              {mpRoomCode ? `ОНЛАЙН · ${mpRoomCode}` : tr(lang, 'Мультиплеєр', 'Online')}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenOptions}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/60 bg-slate-900/90 px-3 py-1.5 text-xs font-extrabold text-sky-200 shadow hover:border-sky-400 hover:bg-sky-950/70"
          >
            <Settings className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{tr(lang, 'Налаштування', 'Options')}</span>
          </button>
        </div>
      </header>

      {/* CENTER HERO & TACTICAL CARD */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-3 py-1 sm:px-5">
        {/* Bold Logo */}
        <div className="mb-2.5 text-center sm:mb-3.5">
          <h1
            className="font-display text-3xl font-black tracking-tight text-white sm:text-5xl"
            style={{
              textShadow:
                '0 3px 0 #0F172A, 0 0 26px rgba(245, 158, 11, 0.35), 0 8px 24px rgba(0, 0, 0, 0.85)',
            }}
          >
            {lang === 'en' ? 'TANKI' : 'ТАНЧИКИ'}
            <span className="text-amber-400">.ІО</span>
          </h1>
          <div className="mt-0.5 flex items-center justify-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-slate-300/90">
            <span>v2.5 · TACTICAL EDITION</span>
            <span>·</span>
            <span className="text-amber-300">
              {tr(lang, '32 ТАНКИ · 8 КЛАСІВ', '32 TANKS · 8 CLASSES')}
            </span>
          </div>
        </div>

        {/* Central Translucent Dark Card */}
        <div className="w-full rounded-2xl border border-slate-600/75 bg-slate-950/78 p-3 shadow-2xl backdrop-blur-md sm:p-4">
          {/* Mode Tabs (4 Modes: Draft Arena, Roguelite, Teams, FFA) */}
          <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 p-1 sm:grid-cols-4">
            {(
              [
                ['draft_arena', Layers, tr(lang, 'Драфт-Арена', 'Draft Arena'), 'text-amber-300'],
                ['roguelite', Compass, tr(lang, 'Роглайт', 'Roguelite'), 'text-emerald-300'],
                ['teams', Users, tr(lang, 'Команди', 'Teams'), 'text-sky-300'],
                ['ffa', Swords, tr(lang, 'FFA Бій', 'FFA'), 'text-rose-300'],
              ] as Array<[GameMode, typeof Compass, string, string]>
            ).map(([m, Icon, label, accentTxt]) => {
              const active = config.mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleModeChange(m)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                    active
                      ? 'border border-amber-400/80 bg-slate-800 text-white shadow-md ring-1 ring-amber-400/40'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${active ? accentTxt : ''}`} />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {/* DRAFT ARENA LOBBY SETUP */}
          {isDraftArena ? (
            <div className="flex flex-col gap-2.5">
              {/* Row 1: Format (with 1v1) + Target Points + Wins Per Point */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-2">
                  <div className="mb-1 text-[10px] font-extrabold uppercase text-slate-400">
                    {tr(lang, 'Формат бою', 'Format')}
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {(['1v1', '2v2', '2v2v2', '3v3', '1v1v1', '1v1v1v1'] as DraftSubMode[]).map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handleSelectDraftSubMode(sub)}
                        className={`rounded py-1 font-mono text-[9px] font-black transition ${
                          draftSubMode === sub
                            ? 'bg-amber-500 text-slate-950 shadow'
                            : 'bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        {sub}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-2">
                  <div className="mb-1 text-[10px] font-extrabold uppercase text-slate-400">
                    {tr(lang, 'Очок до перемоги', 'Points to Win')}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[3, 5, 7, 10].map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => onChangeConfig({ draftTargetScore: pts })}
                        className={`rounded py-1 font-mono text-[10px] font-black ${
                          (config.draftTargetScore ?? 5) === pts
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {pts}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-2">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-400">
                    <span>{tr(lang, 'Перемог за 1 очко', 'Wins per Point')}</span>
                    <span className="font-mono text-[9px] text-amber-300/90">
                      {tr(lang, 'скидає чужі', 'resets others')}
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {[1, 2, 3, 4, 5].map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onChangeConfig({ draftWinsPerPoint: w })}
                        className={`rounded py-1 font-mono text-[10px] font-black ${
                          (config.draftWinsPerPoint ?? 2) === w
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Row 2: Cards per Draft + Offer Count + Multi-Pick Deck Mode + Friendly Fire */}
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-2">
                  <div className="mb-1 text-[10px] font-extrabold uppercase text-slate-400">
                    {tr(lang, 'Карт за очко ворога', 'Cards per Point')}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[1, 2, 3].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => onChangeConfig({ draftCardsPerDraft: cnt })}
                        className={`rounded py-1 font-mono text-[10px] font-black ${
                          (config.draftCardsPerDraft ?? 1) === cnt
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-2">
                  <div className="mb-1 text-[10px] font-extrabold uppercase text-slate-400">
                    {tr(lang, 'Карт на вибір', 'Cards Offered')}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[3, 4, 5, 6].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => onChangeConfig({ draftOfferCount: cnt })}
                        className={`rounded py-1 font-mono text-[10px] font-black ${
                          (config.draftOfferCount ?? 5) === cnt
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-2">
                  <div className="mb-1 text-[10px] font-extrabold uppercase text-slate-400">
                    {tr(lang, 'Джерело карт', 'Multi-Pick Deck')}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        ['same_hand', tr(lang, 'З 1 колоди', '1 Deck')],
                        ['new_hand', tr(lang, 'З різних', 'New Decks')],
                      ] as Array<[DraftMultiPickMode, string]>
                    ).map(([modeVal, lbl]) => (
                      <button
                        key={modeVal}
                        type="button"
                        onClick={() => onChangeConfig({ draftMultiPickMode: modeVal })}
                        className={`rounded py-1 text-[9px] font-extrabold ${
                          (config.draftMultiPickMode ?? 'new_hand') === modeVal
                            ? 'bg-violet-500 text-white'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/80 bg-slate-900/75 p-2">
                  <div className="mb-1 text-[10px] font-extrabold uppercase text-slate-400">
                    {tr(lang, 'Дружній вогонь', 'Friendly Fire')}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig({
                        draftFriendlyFire: !(config.draftFriendlyFire ?? true),
                      })
                    }
                    className={`flex w-full items-center justify-center gap-1.5 rounded py-1 text-[10px] font-black ${
                      (config.draftFriendlyFire ?? true)
                        ? 'bg-rose-600 text-white'
                        : 'bg-emerald-600 text-white'
                    }`}
                  >
                    <Flame className="h-3 w-3" />
                    {(config.draftFriendlyFire ?? true)
                      ? tr(lang, 'УВІМКНЕНО', 'ENABLED')
                      : tr(lang, 'ВИМКНЕНО', 'DISABLED')}
                  </button>
                </div>
              </div>

              {/* Slots Configuration Grid */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-900/70 p-2.5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-extrabold text-slate-200">
                    {tr(
                      lang,
                      'Слоти арени (клік по ролі: Гравець / Бот / Пусто) · Рівний танк: 3 набої, 0 рикошетів',
                      'Arena Slots (click role: Player / Bot / Empty) · Equal starter tank: 3 ammo, 0 ricochet'
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftSlots(
                          createDefaultDraftSlots(draftSubMode, profile.nickname, config.difficulty)
                        )
                      }
                      className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-200 hover:border-amber-400"
                    >
                      {tr(lang, 'Я + Боти', 'Me + Bots')}
                    </button>
                    <button
                      type="button"
                      onClick={handleSetAllBotsSpectator}
                      className="inline-flex items-center gap-1 rounded border border-sky-500/60 bg-sky-950/60 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-900/70"
                    >
                      <Eye className="h-3 w-3" />
                      {tr(lang, 'Спостерігач (Тільки боти)', 'Spectator (All Bots)')}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {draftSlots.map((slot) => {
                    const teamMode = isDraftTeamMode(draftSubMode);
                    const pal = (teamMode ? TEAM_PALETTES : FFA_PALETTES)[slot.teamId % 4];
                    return (
                      <div
                        key={slot.slotId}
                        className="flex items-center justify-between gap-1.5 rounded-lg border bg-slate-950/80 px-2 py-1.5"
                        style={{
                          borderColor: slot.role === 'empty' ? '#334155' : `${pal.color}99`,
                          opacity: slot.role === 'empty' ? 0.55 : 1,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleCycleSlotRole(slot.slotId)}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                        >
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: pal.color }}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-[11px] font-extrabold text-white">
                              {slot.role === 'human' ? (
                                <User className="h-3 w-3 text-amber-300" />
                              ) : slot.role === 'bot' ? (
                                <Bot className="h-3 w-3 text-sky-300" />
                              ) : null}
                              <span className="truncate">
                                {slot.role === 'empty'
                                  ? tr(lang, 'Пустий слот', 'Empty Slot')
                                  : slot.name}
                              </span>
                            </div>
                            <div className="font-mono text-[9px] text-slate-400">
                              {teamMode ? `${tr(lang, 'Команда', 'Team')} ${pal.name}` : `FFA #${slot.teamId + 1}`}
                            </div>
                          </div>
                        </button>

                        {slot.role === 'bot' && (
                          <button
                            type="button"
                            onClick={() => handleCycleBotDiff(slot.slotId)}
                            className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-black ${
                              slot.botDifficulty === 'hard'
                                ? 'bg-rose-600 text-white'
                                : slot.botDifficulty === 'medium'
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-emerald-600 text-white'
                            }`}
                            title={tr(lang, 'Змінити складність бота', 'Cycle Bot Difficulty')}
                          >
                            {slot.botDifficulty === 'easy'
                              ? tr(lang, 'Новачок', 'Easy')
                              : slot.botDifficulty === 'medium'
                                ? tr(lang, 'Стандарт', 'Std')
                                : tr(lang, 'Ас', 'Ace')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : isRoguelite ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_275px]">
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                    {tr(lang, 'Оберіть героя-танка (8 класів)', 'Select Hero Tank (8 Classes)')}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCheats}
                    className="inline-flex items-center gap-1 rounded-md border border-purple-500/60 bg-purple-950/60 px-2 py-0.5 text-[10px] font-bold text-purple-200 hover:bg-purple-900/70"
                  >
                    <Sliders className="h-3 w-3" />
                    {tr(lang, 'Чіти (F2)', 'Cheats (F2)')}
                  </button>
                </div>

                {/* 8 Hero Cards with colored borders & gold active ring */}
                <div className="grid grid-cols-4 gap-1.5">
                  {ROGUELITE_HEROES.map((hero) => {
                    const active = hero.id === selectedHeroId;
                    return (
                      <button
                        key={hero.id}
                        type="button"
                        onClick={() =>
                          onChangeConfig({
                            rogueliteHero: hero.id,
                            tankClass: hero.visualClass,
                          })
                        }
                        className={`flex flex-col items-start rounded-lg border-2 px-2 py-1.5 text-left transition ${
                          active
                            ? 'bg-amber-500/15 ring-2 ring-amber-400'
                            : 'bg-slate-900/75 hover:bg-slate-800/85'
                        }`}
                        style={{
                          borderColor: active ? '#FBBF24' : `${hero.accent}88`,
                        }}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: hero.accent }}
                          />
                          <span className="font-mono text-[9px] font-bold text-slate-400">
                            {hero.onlySoulHearts ? `${hero.soulHearts}⛨` : `${hero.redHearts}♥`}
                          </span>
                        </div>
                        <span className="mt-0.5 w-full truncate text-[11px] font-extrabold text-white">
                          {hero.name}
                        </span>
                        <span className="w-full truncate text-[9px] text-slate-400">
                          {hero.role}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Seed & Sector Size */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/75 px-2.5 py-1.5">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      {tr(lang, 'Сід:', 'Seed:')}
                    </span>
                    <input
                      type="text"
                      value={config.seed}
                      onChange={(e) =>
                        onChangeConfig({ seed: e.target.value.toUpperCase().slice(0, 10) })
                      }
                      className="w-full bg-transparent font-mono text-xs font-bold text-amber-300 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => onChangeConfig({ seed: generateRandomSeedCode() })}
                      className="rounded border border-slate-600 bg-slate-800 p-1 text-slate-300 hover:text-white"
                      title={tr(lang, 'Новий сід', 'New Seed')}
                    >
                      <Shuffle className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-700/80 bg-slate-900/75 p-1">
                    {(
                      [
                        ['compact', tr(lang, 'Малий', 'Small')],
                        ['standard', tr(lang, 'Стандарт', 'Std')],
                        ['operation', tr(lang, 'Великий', 'Large')],
                      ] as Array<[RogueliteMapSize, string]>
                    ).map(([sz, label]) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onChangeConfig({ rogueliteMapSize: sz })}
                        className={`rounded py-1 text-[10px] font-bold ${
                          (config.rogueliteMapSize ?? 'standard') === sz
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Hero Live Preview */}
              <TankPreviewCard
                key={`rl-${selectedHero.id}`}
                tankId={selectedHero.visualClass}
                heroId={selectedHero.id}
                graphicsMode={config.graphicsMode}
                titleOverride={selectedHero.name}
                descOverride={selectedHero.desc}
                accentOverride={selectedHero.accent}
                darkAccentOverride={selectedHero.darkAccent}
                hpLabelOverride={
                  selectedHero.onlySoulHearts
                    ? `${selectedHero.soulHearts} щитів`
                    : `${selectedHero.redHearts} ♥${selectedHero.soulHearts > 0 ? ` +${selectedHero.soulHearts}⛨` : ''}`
                }
                passiveBadge={{
                  name: selectedHero.passiveName,
                  desc: selectedHero.passiveDesc,
                }}
                statsOverride={{
                  speed: `${Math.round((selectedHero.moveSpeed / 215) * 100)}%`,
                  damage: `${selectedHero.damage.toFixed(1)}`,
                  fireRate: `${selectedHero.fireRate.toFixed(1)}/с`,
                }}
              />
            </div>
          ) : (
            /* CLASSIC / TEAMS / TOURNAMENT: 2-STEP SELECTION (8 CLASSES -> 4 TANKS EACH = 32) */
            <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_268px]">
              <div className="flex flex-col gap-2.5">
                {/* Step 1: 8 Tank Classes */}
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                      {tr(lang, '1. Клас техніки (8 баз)', '1. Tank Class (8 Categories)')}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      {tr(lang, '32 унікальні моделі', '32 Unique Models')}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {TANK_CATEGORIES.map((cat) => {
                      const active = selectedCategory === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handleSelectCategory(cat.id)}
                          className={`rounded-lg border-2 px-2 py-1.5 text-left transition ${
                            active
                              ? 'bg-amber-500/18 ring-2 ring-amber-400'
                              : 'bg-slate-900/75 hover:bg-slate-800/85'
                          }`}
                          style={{
                            borderColor: active ? '#FBBF24' : `${cat.accent}88`,
                          }}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 shrink-0 rounded-sm"
                              style={{ backgroundColor: cat.accent }}
                            />
                            <span className="truncate text-[11px] font-extrabold text-white">
                              {lang === 'en' ? cat.shortEn : cat.short}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: 4 Specific Tanks inside selected class */}
                <div>
                  <div className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                    {tr(lang, '2. Модель танка (4 у класі)', '2. Tank Model (4 per Class)')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {categoryTanks.map((tank) => {
                      const active = config.tankClass === tank.id;
                      return (
                        <button
                          key={tank.id}
                          type="button"
                          onClick={() => handleSelectTank(tank.id)}
                          className={`flex flex-col rounded-lg border px-2 py-1.5 text-left transition ${
                            active
                              ? 'border-amber-400 bg-amber-500/20 text-white ring-1 ring-amber-400'
                              : 'border-slate-700 bg-slate-900/75 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: tank.accent }}
                            />
                            <span className="font-mono text-[9px] font-bold text-slate-400">
                              {tank.classicHp}HP
                            </span>
                          </div>
                          <span className="mt-0.5 truncate text-[11px] font-extrabold">
                            {tank.short}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mode-Specific Parameters */}
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 p-2 sm:grid-cols-4">
                    <div>
                      <div className="mb-1 text-[9px] font-bold uppercase text-slate-400">
                        {tr(lang, 'Складність', 'Difficulty')}
                      </div>
                      <div className="grid grid-cols-3 gap-0.5">
                        {(['easy', 'medium', 'hard'] as BotDifficulty[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => onChangeConfig({ difficulty: d })}
                            className={`rounded py-1 text-[9px] font-extrabold ${
                              config.difficulty === d
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {d === 'easy' ? 'I' : d === 'medium' ? 'II' : 'III'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 text-[9px] font-bold uppercase text-slate-400">
                        {tr(lang, 'Карта', 'Arena')}
                      </div>
                      <div className="grid grid-cols-4 gap-0.5">
                        {(['small', 'medium', 'large', 'huge'] as MapSize[]).map((ms) => (
                          <button
                            key={ms}
                            type="button"
                            onClick={() => onChangeConfig({ mapSize: ms })}
                            className={`rounded py-1 text-[9px] font-extrabold uppercase ${
                              config.mapSize === ms
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {ms[0]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 text-[9px] font-bold uppercase text-slate-400">
                        {config.mode === 'ffa'
                          ? tr(lang, 'Боти', 'Bots')
                          : tr(lang, 'Команд', 'Teams')}
                      </div>
                      <div className="grid grid-cols-4 gap-0.5">
                        {(config.mode === 'ffa' ? [3, 5, 7, 1] : [2, 3, 4]).map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() =>
                              config.mode === 'ffa'
                                ? onChangeConfig({ ffaBotCount: n })
                                : onChangeConfig({ teamCount: n })
                            }
                            className={`rounded py-1 font-mono text-[10px] font-extrabold ${
                              (config.mode === 'ffa' ? config.ffaBotCount : config.teamCount) === n
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 text-[9px] font-bold uppercase text-slate-400">
                        {tr(lang, 'Правило', 'Rule')}
                      </div>
                      <div className="grid grid-cols-2 gap-0.5">
                        {(['score', 'elimination'] as MatchRule[]).map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => onChangeConfig({ rule: r })}
                            className={`rounded py-1 text-[9px] font-extrabold ${
                              config.rule === r
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {r === 'score' ? tr(lang, 'Очки', 'Pts') : tr(lang, 'Раунд', 'KO')}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
              </div>

              {/* Right: Selected Tank Live Preview */}
              <TankPreviewCard
                key={`cls-${config.tankClass}`}
                tankId={config.tankClass}
                graphicsMode={config.graphicsMode}
              />
            </div>
          )}
        </div>

        {/* BIG TACTICAL ACTION BUTTONS BELOW CARD */}
        <div className="mt-3 grid w-full grid-cols-2 gap-2 sm:grid-cols-4">
          {/* 1. GREEN: CONTINUE RUN */}
          <button
            type="button"
            disabled={!savedRun}
            onClick={onContinueRun}
            className={`flex flex-col items-center justify-center rounded-xl border-2 px-3 py-2.5 font-display text-xs font-extrabold shadow-lg transition ${
              savedRun
                ? 'border-emerald-300 bg-gradient-to-b from-emerald-500 to-emerald-700 text-white hover:brightness-110 active:scale-[0.98]'
                : 'cursor-not-allowed border-slate-700 bg-slate-900/65 text-slate-500'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" />
              {tr(lang, 'ПРОДОВЖИТИ', 'CONTINUE')}
            </span>
            <span className="mt-0.5 font-mono text-[9px] font-bold opacity-85">
              {savedRun
                ? `${savedRun.seed} · F${savedRun.floorNumber}`
                : tr(lang, 'Немає збереження', 'No saved run')}
            </span>
          </button>

          {/* 2. BLUE: NEW RUN / START SELECTED MODE */}
          <button
            type="button"
            onClick={
              isDraftArena
                ? () => onStartDraft(draftSlots)
                : isRoguelite
                  ? onStartNewRun
                  : onStart
            }
            className="flex flex-col items-center justify-center rounded-xl border-2 border-sky-300 bg-gradient-to-b from-blue-500 to-blue-700 px-3 py-2.5 font-display text-xs font-extrabold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98]"
          >
            <span className="flex items-center gap-1.5">
              <Play className="h-3.5 w-3.5 fill-current" />
              {isDraftArena
                ? tr(lang, 'СТАРТ ДРАФТУ', 'START DRAFT')
                : isRoguelite
                  ? tr(lang, 'НОВИЙ РАН', 'NEW RUN')
                  : tr(lang, 'ПОЧАТИ БІЙ', 'START BATTLE')}
            </span>
            <span className="mt-0.5 font-mono text-[9px] font-bold text-sky-100/90">
              {isDraftArena
                ? `${draftSubMode.toUpperCase()} · 350 карт · ${config.draftWinsPerPoint ?? 2} пер./очко`
                : isRoguelite
                  ? `${selectedHero.name} · ${config.seed}`
                  : activeTankSpec.short}
            </span>
          </button>

          {/* 3. TEAL: ONLINE MULTIPLAYER */}
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="flex flex-col items-center justify-center rounded-xl border-2 border-teal-300 bg-gradient-to-b from-teal-500 to-emerald-700 px-3 py-2.5 font-display text-xs font-extrabold text-white shadow-lg transition hover:brightness-110 active:scale-[0.98]"
          >
            <span className="flex items-center gap-1.5">
              <Wifi className="h-3.5 w-3.5" />
              {tr(lang, 'МУЛЬТИПЛЕЄР', 'MULTIPLAYER')}
            </span>
            <span className="mt-0.5 font-mono text-[9px] font-bold text-teal-100/90">
              {mpRoomCode
                ? `Кімната ${mpRoomCode}`
                : tr(lang, 'Драфт · Co-op · PvP', 'Draft · Co-op · PvP')}
            </span>
          </button>

          {/* 4. AMBER/GOLD: HANGAR CUSTOMIZATION */}
          <button
            type="button"
            onClick={onOpenHangar}
            className="flex flex-col items-center justify-center rounded-xl border-2 border-amber-300 bg-gradient-to-b from-amber-400 to-amber-600 px-3 py-2.5 font-display text-xs font-extrabold text-slate-950 shadow-lg transition hover:brightness-110 active:scale-[0.98]"
          >
            <span className="flex items-center gap-1.5">
              <Wrench className="h-3.5 w-3.5" />
              {tr(lang, 'АНГАР / СКІНИ', 'HANGAR / SKINS')}
            </span>
            <span className="mt-0.5 font-mono text-[9px] font-bold text-amber-950/85">
              {customTank.enabled
                ? tr(lang, 'Кастом активний ✓', 'Custom Active ✓')
                : tr(lang, 'Башта · Корпус · Камо', 'Turret · Hull · Camo')}
            </span>
          </button>
        </div>
      </main>

      {/* FOOTER HOTKEYS & AUDIO */}
      <footer className="flex w-full items-center justify-between gap-2 px-3 py-2 text-[11px] text-slate-300 sm:px-5">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold text-slate-300/90">
          <span className="rounded border border-slate-700 bg-slate-900/80 px-1.5 py-0.5 text-amber-300">
            Space / Enter
          </span>
          <span>{tr(lang, 'Почати', 'Start')}</span>
          <span className="text-slate-600">·</span>
          <span className="rounded border border-slate-700 bg-slate-900/80 px-1.5 py-0.5 text-amber-300">
            Esc
          </span>
          <span>{tr(lang, 'Пауза', 'Pause')}</span>
          <span className="text-slate-600">·</span>
          <span className="rounded border border-slate-700 bg-slate-900/80 px-1.5 py-0.5 text-amber-300">
            M
          </span>
          <span>{tr(lang, 'Звук', 'Mute')}</span>
        </div>

        <div className="flex items-center gap-1.5">
          {customTank.enabled && (
            <span className="hidden items-center gap-1 rounded-md border border-amber-500/50 bg-amber-950/60 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300 sm:inline-flex">
              <Sparkles className="h-3 w-3" />
              {customTank.applyScope === 'all_tanks'
                ? tr(lang, 'Скін: усі танки', 'Skin: All')
                : tr(lang, 'Скін: мій танк', 'Skin: Player')}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 text-slate-200 hover:border-slate-500"
            title={tr(lang, 'Звук (M)', 'Sound (M)')}
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-700 bg-slate-900/80 text-slate-200 hover:border-slate-500"
            title={tr(lang, 'Музика', 'Music')}
          >
            <Music className={`h-3.5 w-3.5 ${musicMuted ? 'text-slate-500' : 'text-sky-400'}`} />
          </button>
        </div>
      </footer>
    </div>
  );
};
