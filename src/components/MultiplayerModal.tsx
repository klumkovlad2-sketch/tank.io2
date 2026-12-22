import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Radio,
  Shield,
  Swords,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  MultiplayerMode,
  MultiplayerRoomConfig,
  PlayerJoinIdentity,
} from '../game/multiplayerTypes';
import { AppLanguage, CustomTankDesign, PlayerProfile, tr } from '../game/playerMeta';
import { getRogueliteHero, RogueliteHeroId } from '../game/rogueliteHeroes';
import { getTankClass, TankClassId } from '../game/tankClasses';
import type { Difficulty, MapSize, RogueliteMapSize } from '../game/types';
import type { UseMultiplayerResult } from '../hooks/useMultiplayer';
import { PlayerAvatar } from './PlayerAvatar';

interface MultiplayerModalProps {
  open: boolean;
  lang: AppLanguage;
  profile: PlayerProfile;
  tankClass: TankClassId;
  heroId: RogueliteHeroId;
  customTank: CustomTankDesign;
  mp: UseMultiplayerResult;
  onClose: () => void;
}

const MODE_OPTIONS: Array<{
  id: MultiplayerMode;
  ua: string;
  en: string;
  descUa: string;
}> = [
  {
    id: 'roguelite_coop',
    ua: 'Кооп-забіг',
    en: 'Co-op Run',
    descUa: 'Спільний сід поверху 13×13, синхронізація кімнат і босів',
  },
  {
    id: 'roguelite_race',
    ua: 'Гонка на сідах',
    en: 'Seed Race',
    descUa: 'Хто першим пройде однаковий сід Роглайту до фіналу',
  },
  {
    id: 'pvp_duel',
    ua: 'Дуель 1v1',
    en: '1v1 Duel',
    descUa: 'Арена по раундах із підрахунком життів та очок на сервері',
  },
  {
    id: 'teams',
    ua: 'Командний бій',
    en: 'Team Battle',
    descUa: 'Сині проти Червоних із серверним розподілом команд',
  },
  {
    id: 'draft_arena',
    ua: 'Драфт-Арена (350 карт)',
    en: 'Draft Arena (350 Cards)',
    descUa: '1v1 / 2v2 / 2v2v2 / 3v3 / FFA · карти підсилень, щит, пастки + боти',
  },
];

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  open,
  lang,
  profile,
  tankClass,
  heroId,
  customTank,
  mp,
  onClose,
}) => {
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const [draftConfig, setDraftConfig] = useState<Partial<MultiplayerRoomConfig>>({
    mode: 'draft_arena',
    difficulty: 'medium',
    mapSize: 'medium',
    rogueliteMapSize: 'standard',
    scoreLimit: 5,
    maxPlayers: 8,
    draftSubMode: '1v1',
    draftWinsPerPoint: 2,
    draftCardsPerDraft: 1,
    draftOfferCount: 5,
    draftMultiPickMode: 'new_hand',
    draftFriendlyFire: true,
  });

  useEffect(() => {
    if (open && !mp.connected && !mp.connecting) {
      mp.connect();
    }
  }, [open, mp]);

  if (!open) return null;

  const identity: PlayerJoinIdentity = {
    nickname: profile.nickname,
    avatarId: profile.avatarId,
    customAvatarDataUrl: profile.customAvatarDataUrl,
    tankClass,
    heroId,
    customTank: customTank.enabled ? customTank : null,
  };

  const room = mp.room;
  const me = room?.players.find((p) => p.playerId === mp.playerId) ?? null;
  const isHost = Boolean(room && mp.playerId && room.hostId === mp.playerId);

  const handleCopyCode = async () => {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleCreate = () => {
    mp.createRoom(identity, draftConfig);
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    mp.joinRoom(joinCode.trim(), identity);
  };

  const activeConfig = room ? room.config : draftConfig;
  const updateRoomOrDraft = (patch: Partial<MultiplayerRoomConfig>) => {
    if (room && isHost) {
      mp.updateConfig(patch);
    } else {
      setDraftConfig((prev) => ({ ...prev, ...patch }));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-600/80 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-700/80 bg-slate-950/70 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-emerald-300">
              <Radio className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-black tracking-wide text-white">
                {tr(lang, 'МУЛЬТИПЛЕЄР · ОНЛАЙН-ЛОБІ', 'MULTIPLAYER · ONLINE LOBBY')}
              </h2>
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold">
                {mp.connected ? (
                  <span className="inline-flex items-center gap-1 text-emerald-400">
                    <Wifi className="h-3 w-3" />
                    {tr(lang, 'Сервер онлайн (/ws)', 'Server Online (/ws)')}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-400">
                    <WifiOff className="h-3 w-3" />
                    {mp.connecting
                      ? tr(lang, 'Підключення...', 'Connecting...')
                      : tr(lang, 'Немає звʼязку', 'Disconnected')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {mp.error && (
            <div className="mb-3 flex items-center justify-between rounded-lg border border-rose-500/60 bg-rose-950/60 px-3 py-2 text-xs font-bold text-rose-200">
              <span>{mp.error}</span>
              <button
                type="button"
                onClick={mp.clearError}
                className="ml-2 text-rose-300 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!room ? (
            /* NO ROOM YET: CREATE OR JOIN */
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-700 bg-slate-950/70 p-1">
                <button
                  type="button"
                  onClick={() => setTab('create')}
                  className={`rounded-lg py-2 text-xs font-extrabold transition ${
                    tab === 'create'
                      ? 'bg-emerald-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tr(lang, 'Створити кімнату', 'Create Room')}
                </button>
                <button
                  type="button"
                  onClick={() => setTab('join')}
                  className={`rounded-lg py-2 text-xs font-extrabold transition ${
                    tab === 'join'
                      ? 'bg-sky-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tr(lang, 'Приєднатися за кодом', 'Join by Code')}
                </button>
              </div>

              {tab === 'create' ? (
                <div className="flex flex-col gap-3">
                  <div>
                    <div className="mb-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      {tr(lang, 'Режим кімнати', 'Room Mode')}
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                      {MODE_OPTIONS.map((opt) => {
                        const active = (activeConfig.mode ?? 'roguelite_coop') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateRoomOrDraft({ mode: opt.id })}
                            className={`rounded-xl border px-3 py-2 text-left transition ${
                              active
                                ? 'border-emerald-400 bg-emerald-500/15 text-white ring-1 ring-emerald-400/50'
                                : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            <div className="text-xs font-extrabold">
                              {lang === 'en' ? opt.en : opt.ua}
                            </div>
                            <div className="mt-0.5 text-[10px] text-slate-400">{opt.descUa}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-700/80 bg-slate-950/60 p-3 sm:grid-cols-3">
                    <div>
                      <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                        {tr(lang, 'Складність', 'Difficulty')}
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                          <button
                            key={d}
                            type="button"
                            onClick={() => updateRoomOrDraft({ difficulty: d })}
                            className={`rounded py-1 text-[10px] font-extrabold ${
                              (activeConfig.difficulty ?? 'medium') === d
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {d === 'easy' ? 'I' : d === 'medium' ? 'II' : 'III'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {activeConfig.mode === 'roguelite_coop' ||
                    activeConfig.mode === 'roguelite_race' ? (
                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                          {tr(lang, 'Розмір поверху', 'Floor Size')}
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {(['compact', 'standard', 'operation'] as RogueliteMapSize[]).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => updateRoomOrDraft({ rogueliteMapSize: sz })}
                              className={`rounded py-1 text-[10px] font-extrabold ${
                                (activeConfig.rogueliteMapSize ?? 'standard') === sz
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {sz === 'compact' ? 'S' : sz === 'standard' ? 'M' : 'L'}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                          {tr(lang, 'Арена', 'Map')}
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {(['small', 'medium', 'large'] as MapSize[]).map((ms) => (
                            <button
                              key={ms}
                              type="button"
                              onClick={() => updateRoomOrDraft({ mapSize: ms })}
                              className={`rounded py-1 text-[10px] font-extrabold uppercase ${
                                (activeConfig.mapSize ?? 'medium') === ms
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {ms[0]}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                        {tr(lang, 'Макс. гравців', 'Max Players')}
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {[2, 4, 8, 16].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => updateRoomOrDraft({ maxPlayers: n })}
                            className={`rounded py-1 font-mono text-[10px] font-extrabold ${
                              (activeConfig.maxPlayers ?? 8) === n
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-800 text-slate-300'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    {activeConfig.mode === 'draft_arena' && (
                      <>
                        <div className="col-span-2 sm:col-span-3">
                          <div className="mb-1 text-[10px] font-bold uppercase text-amber-300">
                            {tr(lang, 'Формат Драфт-Арени (порожні слоти заповнять боти)', 'Draft Arena Format (bots fill open slots)')}
                          </div>
                          <div className="grid grid-cols-6 gap-1">
                            {(['1v1', '2v2', '2v2v2', '3v3', '1v1v1', '1v1v1v1'] as const).map((sub) => (
                              <button
                                key={sub}
                                type="button"
                                onClick={() => updateRoomOrDraft({ draftSubMode: sub })}
                                className={`rounded py-1 font-mono text-[10px] font-black ${
                                  (activeConfig.draftSubMode ?? '1v1') === sub
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {sub}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                            {tr(lang, 'Очок до перемоги', 'Points to Win')}
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[3, 5, 7, 10].map((pts) => (
                              <button
                                key={pts}
                                type="button"
                                onClick={() => updateRoomOrDraft({ scoreLimit: pts })}
                                className={`rounded py-1 font-mono text-[10px] font-black ${
                                  (activeConfig.scoreLimit ?? 5) === pts
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {pts}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                            {tr(lang, 'Перемог за 1 очко', 'Wins / Point')}
                          </div>
                          <div className="grid grid-cols-5 gap-1">
                            {[1, 2, 3, 4, 5].map((w) => (
                              <button
                                key={w}
                                type="button"
                                onClick={() => updateRoomOrDraft({ draftWinsPerPoint: w })}
                                className={`rounded py-1 font-mono text-[10px] font-black ${
                                  (activeConfig.draftWinsPerPoint ?? 2) === w
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {w}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                            {tr(lang, 'Карт за очко ворога', 'Cards / Point')}
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {[1, 2, 3].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => updateRoomOrDraft({ draftCardsPerDraft: cnt })}
                                className={`rounded py-1 font-mono text-[10px] font-black ${
                                  (activeConfig.draftCardsPerDraft ?? 1) === cnt
                                    ? 'bg-sky-500 text-slate-950'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                            {tr(lang, 'Карт на вибір', 'Offer Size')}
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[3, 4, 5, 6].map((cnt) => (
                              <button
                                key={cnt}
                                type="button"
                                onClick={() => updateRoomOrDraft({ draftOfferCount: cnt })}
                                className={`rounded py-1 font-mono text-[10px] font-black ${
                                  (activeConfig.draftOfferCount ?? 5) === cnt
                                    ? 'bg-sky-500 text-slate-950'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {cnt}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                            {tr(lang, 'Джерело карт', 'Multi-Pick Deck')}
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            {(
                              [
                                ['same_hand', tr(lang, '1 колода', '1 Deck')],
                                ['new_hand', tr(lang, 'Різні', 'New')],
                              ] as const
                            ).map(([mVal, lbl]) => (
                              <button
                                key={mVal}
                                type="button"
                                onClick={() => updateRoomOrDraft({ draftMultiPickMode: mVal })}
                                className={`rounded py-1 text-[10px] font-extrabold ${
                                  (activeConfig.draftMultiPickMode ?? 'new_hand') === mVal
                                    ? 'bg-violet-500 text-white'
                                    : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="mb-1 text-[10px] font-bold uppercase text-slate-400">
                            {tr(lang, 'Дружній вогонь', 'Friendly Fire')}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              updateRoomOrDraft({
                                draftFriendlyFire: !(activeConfig.draftFriendlyFire ?? true),
                              })
                            }
                            className={`w-full rounded py-1 text-[10px] font-black ${
                              (activeConfig.draftFriendlyFire ?? true)
                                ? 'bg-rose-600 text-white'
                                : 'bg-emerald-600 text-white'
                            }`}
                          >
                            {(activeConfig.draftFriendlyFire ?? true)
                              ? tr(lang, 'УВІМК.', 'ON')
                              : tr(lang, 'ВИМК.', 'OFF')}
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleCreate}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-emerald-300 bg-gradient-to-b from-emerald-500 to-emerald-700 py-3 font-display text-sm font-black text-white shadow-lg transition hover:brightness-110"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {tr(lang, 'СТВОРИТИ КІМНАТУ', 'CREATE ROOM')}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleJoin} className="flex flex-col gap-3">
                  <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-4">
                    <label className="mb-1.5 block text-xs font-extrabold text-slate-300">
                      {tr(lang, 'Введіть 6-символьний код кімнати', 'Enter 6-character Room Code')}
                    </label>
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase().slice(0, 7))}
                      placeholder="K7B-42X"
                      className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2.5 text-center font-mono text-xl font-black tracking-[0.25em] text-amber-300 outline-none focus:border-sky-400"
                    />
                    <p className="mt-2 text-[11px] text-slate-400">
                      {tr(
                        lang,
                        'Попросіть хоста скопіювати код зі створеної кімнати. Дефіс можна не вводити.',
                        'Ask the host to share the room code. Hyphen is optional.'
                      )}
                    </p>
                  </div>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-sky-300 bg-gradient-to-b from-sky-500 to-blue-700 py-3 font-display text-sm font-black text-white shadow-lg transition hover:brightness-110"
                  >
                    <Users className="h-4 w-4" />
                    {tr(lang, 'ПРИЄДНАТИСЯ ДО КІМНАТИ', 'JOIN ROOM')}
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* INSIDE ACTIVE ROOM LOBBY */
            <div className="flex flex-col gap-3">
              {/* Room Code Banner */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-500/10 px-3.5 py-2.5">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {tr(lang, 'Код кімнати (поділіться з друзями)', 'Room Code (Share with friends)')}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-2xl font-black tracking-[0.18em] text-white">
                      {room.roomCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/60 bg-slate-900/90 px-2.5 py-1 text-[11px] font-extrabold text-amber-300 hover:bg-slate-800"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? tr(lang, 'Скопійовано', 'Copied') : tr(lang, 'Копіювати', 'Copy')}
                    </button>
                  </div>
                </div>

                <div className="text-right font-mono text-[11px] text-slate-300">
                  <div>
                    {tr(lang, 'Сід:', 'Seed:')}{' '}
                    <span className="font-bold text-sky-300">{room.seed}</span>
                  </div>
                  <div>
                    {tr(lang, 'Гравців:', 'Players:')}{' '}
                    <span className="font-bold text-white">
                      {room.players.length}/{room.config.maxPlayers}
                    </span>
                  </div>
                </div>
              </div>

              {/* Mode Selector (Host Editable) */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-2.5">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    {tr(lang, 'Режим матчу', 'Match Mode')}
                  </span>
                  {!isHost && (
                    <span className="text-[10px] text-slate-500">
                      {tr(lang, 'Налаштовує хост', 'Controlled by Host')}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-5">
                  {MODE_OPTIONS.map((opt) => {
                    const active = room.config.mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!isHost || room.phase !== 'lobby'}
                        onClick={() => mp.updateConfig({ mode: opt.id })}
                        className={`rounded-lg px-2 py-1.5 text-[10px] font-extrabold transition ${
                          active
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-60'
                        }`}
                      >
                        {lang === 'en' ? opt.en : opt.ua}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Players List */}
              <div className="rounded-xl border border-slate-700/80 bg-slate-950/60 p-2.5">
                <div className="mb-2 flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <span>{tr(lang, 'Учасники в кімнаті', 'Players in Room')}</span>
                  {room.config.mode === 'teams' && me && (
                    <button
                      type="button"
                      onClick={() =>
                        mp.updatePlayer({ team: me.team === 'blue' ? 'red' : 'blue' })
                      }
                      className="rounded border border-sky-500/60 bg-sky-950/70 px-2 py-0.5 text-[10px] font-bold text-sky-200 hover:bg-sky-900"
                    >
                      {tr(lang, 'Змінити команду', 'Switch Team')}
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  {room.players.map((p) => {
                    const tankSpec = getTankClass(p.tankClass);
                    const heroSpec = getRogueliteHero(p.heroId);
                    const isMe = p.playerId === mp.playerId;
                    const isRl =
                      room.config.mode === 'roguelite_coop' ||
                      room.config.mode === 'roguelite_race';

                    return (
                      <div
                        key={p.playerId}
                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 ${
                          isMe
                            ? 'border-amber-400/60 bg-amber-500/10'
                            : 'border-slate-800 bg-slate-900/75'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <PlayerAvatar
                            profile={{
                              nickname: p.nickname,
                              avatarId: p.avatarId,
                              customAvatarDataUrl: p.customAvatarDataUrl,
                            }}
                            size={30}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {p.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                              <span className="truncate text-xs font-extrabold text-white">
                                {p.nickname}
                              </span>
                              {isMe && (
                                <span className="rounded bg-amber-500/20 px-1 py-0.5 font-mono text-[9px] font-bold text-amber-300">
                                  ВИ
                                </span>
                              )}
                              {p.team && (
                                <span
                                  className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                    p.team === 'blue'
                                      ? 'bg-sky-500/25 text-sky-300'
                                      : 'bg-rose-500/25 text-rose-300'
                                  }`}
                                >
                                  {p.team === 'blue' ? 'СИНІ' : 'ЧЕРВОНІ'}
                                </span>
                              )}
                            </div>
                            <div className="truncate font-mono text-[10px] text-slate-400">
                              {isRl ? `Герой: ${heroSpec.name}` : `Танк: ${tankSpec.name}`}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                              p.ready
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {p.ready ? tr(lang, 'ГОТОВИЙ', 'READY') : tr(lang, 'ОЧІКУЄ', 'WAIT')}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={mp.leaveRoom}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/60 bg-rose-950/60 px-3 py-2 text-xs font-extrabold text-rose-200 hover:bg-rose-900/70"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {tr(lang, 'Вийти з кімнати', 'Leave Room')}
                </button>

                <div className="flex items-center gap-2">
                  {me && (
                    <button
                      type="button"
                      onClick={() => mp.setReady(!me.ready)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition ${
                        me.ready
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-600 bg-slate-800 text-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      <Shield className="h-3.5 w-3.5" />
                      {me.ready ? tr(lang, 'Готовий ✓', 'Ready ✓') : tr(lang, 'Я готовий', 'Ready Up')}
                    </button>
                  )}

                  {isHost && (
                    <button
                      type="button"
                      onClick={mp.startMatch}
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 border-amber-300 bg-gradient-to-b from-amber-400 to-amber-600 px-4 py-2 font-display text-xs font-black text-slate-950 shadow-lg hover:brightness-110"
                    >
                      {room.config.mode === 'pvp_duel' ? (
                        <Swords className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5 fill-current" />
                      )}
                      {tr(lang, 'СТАРТ МАТЧУ', 'START MATCH')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
