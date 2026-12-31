import { useEffect, useState } from 'react';
import {
  X,
  Briefcase,
  MapPin,
  Trophy,
  Users,
  CheckCircle2,
  Store,
  Car,
  Wallet,
  Zap,
  Sparkles,
  Check,
  ShieldAlert,
  TrendingUp,
  Skull,
  Star,
  HeartHandshake,
  Lock,
  ShoppingBag,
  Building2,
  Home,
  AlertTriangle,
  KeyRound,
  Navigation,
  Fish,
  Dumbbell,
} from 'lucide-react';
import {
  AGENCIES,
  AGENCY_MAP,
  ASN_RANKS,
  CharacterProfile,
  CRIME_MISSIONS,
  CrimeMissionDef,
  ESELON_IV_MIN_LEVEL,
  FISH_CATCHES,
  FishCatchDef,
  formatRupiah,
  getNextRank,
  getRankByXp,
  HOUSING_MAP,
  HOUSING_OPTIONS,
  HousingOption,
  LeaderboardEntry,
  MissionDef,
  MISSIONS,
  NetPlayer,
  NetVehicle,
  SalarySlip,
  SHOP_ITEMS,
  ShopId,
  ShopItem,
  SHOWROOM_VEHICLES,
  ShowroomVehicle,
  SIDE_QUESTS,
  SideQuestDef,
  SPORT_ACTIVITIES,
  SportActivityDef,
  WorldEventState,
  buildRoleMissions,
  getRoleById,
  type OwnedPropertyRecord,
  PROPERTY_LISTINGS,
} from '../shared/types';
import type { ActivitySpot, NpcSpawn } from '../shared/indramayuMap';
import type { StreetEventSnapshot } from '../game/world3d';
import {
  JoggingMiniGame,
  PushupMiniGame,
  RallyMiniGame,
  SportPerformance,
  SportResultView,
} from './SportMiniGames';
import {
  ACTIVITY_SPOTS,
  BEACH_ZONE,
  BRIDGES,
  BUILDINGS,
  BUNDERAN_MANGGA,
  computeRoadRoute,
  HIDING_SPOTS,
  INTERACTIVE_PLACES,
  LANDMARK_LABELS,
  PARKING_LOTS,
  PARKS,
  PIER_RECT,
  RAILWAY_Y,
  RIVER_CENTER_X,
  RIVER_HALF_WIDTH,
  ROADS,
  SEA_SHORE_X,
  TRAFFIC_LIGHTS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  GYM_SPOTS,
  HOSPITAL_SPOTS,
  KARAOKE_SPOTS,
} from '../shared/indramayuMap';
import { fetchLeaderboard } from '../lib/firebase';

const SHOP_META: Record<
  Exclude<ShopId, 'showroom'>,
  { title: string; subtitle: string; accent: string }
> = {
  mall: {
    title: 'Mall Indramayu',
    subtitle: 'Beli baju, jaket rebel, batik sutra, jas pejabat & aksesori.',
    accent: 'text-sky-400',
  },
  cafe: {
    title: 'Cafe Kopi Cimanuk',
    subtitle: 'Tempat makan khas Indramayu untuk mengisi ulang energi dinas.',
    accent: 'text-amber-400',
  },
  yogya: {
    title: 'Swalayan Yogya Indramayu',
    subtitle: 'Minuman segar, snack mangga, jas hujan pesisir & bingkisan.',
    accent: 'text-red-400',
  },
  surya: {
    title: 'Toserba Surya Indramayu',
    subtitle: 'Sembako hemat, vitamin stamina, kopi kantor & perlengkapan.',
    accent: 'text-orange-400',
  },
  alfamart: {
    title: 'Alfamart Sudirman',
    subtitle: 'Bean Spot kopi, onigiri, minuman isotonik & e-money.',
    accent: 'text-red-400',
  },
  indomaret: {
    title: 'Indomaret Margadadi',
    subtitle: 'Point Coffee latte, sandwich, air mineral & camilan lembur.',
    accent: 'text-blue-400',
  },
  vantiara: {
    title: 'Vantiara Mart Indramayu',
    subtitle: 'Minimarket lokal: jus mangga, nasi bento & perlengkapan harian.',
    accent: 'text-teal-400',
  },
};

interface MissionModalProps {
  profile: CharacterProfile;
  initialTab?: 'instansi' | 'kriminal' | 'sidequest';
  activeMission: MissionDef | null;
  activeCrime: CrimeMissionDef | null;
  activeSideQuest: SideQuestDef | null;
  festivalActive: boolean;
  onAcceptMission: (mission: MissionDef) => void;
  onCancelMission: () => void;
  onAcceptCrime: (crime: CrimeMissionDef) => void;
  onCancelCrime: () => void;
  onAcceptSideQuest: (quest: SideQuestDef) => void;
  onCancelSideQuest: () => void;
  activeRoleId?: string;
  onOpenRoleSelector?: () => void;
  onClose: () => void;
}

export function MissionModal({
  profile,
  initialTab = 'instansi',
  activeMission,
  activeCrime,
  activeSideQuest,
  festivalActive,
  onAcceptMission,
  onCancelMission,
  onAcceptCrime,
  onCancelCrime,
  onAcceptSideQuest,
  onCancelSideQuest,
  activeRoleId,
  onOpenRoleSelector,
  onClose,
}: MissionModalProps) {
  const [tab, setTab] = useState<'instansi' | 'kriminal' | 'sidequest'>(initialTab);
  const [filter, setFilter] = useState<'mine' | 'all'>('mine');
  const myAgency = AGENCY_MAP[profile.agency];
  const myRole = getRoleById(activeRoleId, profile.agency);
  const roleMissions = buildRoleMissions(profile.agency, myRole.id);
  const list =
    filter === 'mine'
      ? roleMissions
      : [...roleMissions, ...MISSIONS.filter((m) => m.agency !== profile.agency)];

  return (
    <div className="fixed inset-0 z-40 bg-black/82 flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top safe-bottom">
      <div className="w-full sm:max-w-2xl bg-slate-900 border-t sm:border border-white/15 rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[88dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {tab === 'kriminal' ? (
              <Skull className="w-5 h-5 text-red-400 shrink-0" />
            ) : tab === 'sidequest' ? (
              <HeartHandshake className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <Briefcase className="w-5 h-5 text-amber-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
                {tab === 'kriminal'
                  ? 'Misi Gelap (Risiko Polisi)'
                  : tab === 'sidequest'
                    ? 'Side Quest Warga & Pedagang'
                    : 'Misi Instansi Indramayu'}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {tab === 'kriminal'
                  ? 'Hadiah besar, tetapi patroli polisi akan mengejar & menahan Anda!'
                  : tab === 'sidequest'
                    ? 'Bantu pedagang kaki lima, pengamen & supir angkot di jalanan.'
                    : `Jabatan aktif: ${myRole.title} (${myAgency.shortName})`}
              </p>
              {tab === 'instansi' && onOpenRoleSelector && (
                <button
                  type="button"
                  onClick={onOpenRoleSelector}
                  className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-[10px] font-bold text-amber-300"
                >
                  Ganti Jabatan ({myRole.shortTitle})
                </button>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-4 sm:px-5 pt-2.5 pb-2 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setTab('instansi')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                tab === 'instansi'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              Instansi ({MISSIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('kriminal')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                tab === 'kriminal'
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-800 text-red-300 hover:text-white'
              }`}
            >
              <Skull className="w-3.5 h-3.5" />
              Misi Gelap ({CRIME_MISSIONS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('sidequest')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                tab === 'sidequest'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-emerald-300 hover:text-white'
              }`}
            >
              <HeartHandshake className="w-3.5 h-3.5" />
              Side Quest ({SIDE_QUESTS.length})
            </button>
          </div>
          {festivalActive && tab === 'instansi' && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-950 border border-amber-400/70 text-[10px] font-semibold text-amber-300">
              <Sparkles className="w-3 h-3" />
              Festival +35%
            </span>
          )}
        </div>

        {tab === 'instansi' && (
          <div className="px-4 sm:px-5 pt-2.5 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setFilter('mine')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                filter === 'mine'
                  ? 'bg-slate-700 text-amber-300 border border-amber-400/50'
                  : 'bg-slate-800/70 text-slate-400 hover:text-white'
              }`}
            >
              Tugas {myAgency.shortName} (3)
            </button>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                filter === 'all'
                  ? 'bg-slate-700 text-amber-300 border border-amber-400/50'
                  : 'bg-slate-800/70 text-slate-400 hover:text-white'
              }`}
            >
              Semua Instansi ({MISSIONS.length})
            </button>
          </div>
        )}

        <div className="flex-1 min-h-0 mobile-scroll chat-scroll p-4 sm:p-5 space-y-3">
          {tab === 'instansi' &&
            list.map((m) => {
              const isActive = activeMission?.id === m.id;
              const ag = AGENCY_MAP[m.agency];
              const cashShown = festivalActive
                ? Math.round(m.rewardCash * 1.35)
                : m.rewardCash;
              return (
                <div
                  key={m.id}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-amber-950/35 border-amber-400/75'
                      : 'bg-slate-950/75 border-white/10'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span className="font-bold" style={{ color: ag.color }}>
                          {ag.shortName}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {m.targetName}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-0.5 text-yellow-300">
                          <Zap className="w-3 h-3" />
                          -{m.energyCost}%
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white">{m.title}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{m.summary}</p>
                      <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
                        <span className="text-amber-300 font-semibold">
                          {formatRupiah(cashShown)}
                        </span>
                        <span className="text-emerald-300">+{m.rewardXp} XP</span>
                        <span className="text-sky-300">+{m.rewardRebel} Rebel</span>
                      </div>
                    </div>
                    <div className="shrink-0">
                      {isActive ? (
                        <button
                          type="button"
                          onClick={onCancelMission}
                          className="w-full sm:w-auto px-4 py-2 rounded-lg bg-slate-800 hover:bg-red-900/70 text-xs font-semibold text-slate-200 transition-colors"
                        >
                          Batalkan
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onAcceptMission(m);
                            onClose();
                          }}
                          className="w-full sm:w-auto px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-colors"
                        >
                          Ambil Misi
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

          {tab === 'kriminal' && (
            <>
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/50 flex items-start gap-2.5 text-xs text-red-100">
                <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Peringatan Polisi Indramayu</div>
                  <div className="text-red-200/90 text-[11px] leading-snug">
                    Saat misi gelap aktif, mobil patroli polisi bersirine langsung mengejar Anda. Jika tertangkap, gaji dipotong denda dan Anda masuk sel tahanan Mapolres!
                  </div>
                </div>
              </div>

              {CRIME_MISSIONS.map((c) => {
                const isActive = activeCrime?.id === c.id;
                return (
                  <div
                    key={c.id}
                    className={`p-3.5 rounded-xl border transition-colors ${
                      isActive
                        ? 'bg-red-950/55 border-red-400'
                        : 'bg-slate-950/80 border-red-500/25'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-red-900/90 border border-red-400/50 text-red-100 font-bold">
                            {[1, 2, 3, 4].map((s) => (
                              <Star
                                key={s}
                                className={`w-2.5 h-2.5 ${
                                  s <= c.wantedLevel
                                    ? 'fill-red-400 text-red-300'
                                    : 'text-slate-600'
                                }`}
                              />
                            ))}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-300">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {c.targetName}
                          </span>
                          <span className="text-red-300 font-mono text-[10px]">
                            Sel {c.jailSeconds}d · Denda {formatRupiah(c.fineAmount)}
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-bold text-white">{c.title}</h3>
                        <p className="text-xs text-slate-300 leading-relaxed">{c.summary}</p>
                        <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
                          <span className="text-amber-300 font-bold">
                            +{formatRupiah(c.rewardCash)}
                          </span>
                          <span className="text-emerald-300">+{c.rewardXp} XP</span>
                          <span className="text-red-300">+{c.rewardRebel} Rebel</span>
                        </div>
                      </div>
                      <div className="shrink-0">
                        {isActive ? (
                          <button
                            type="button"
                            onClick={onCancelCrime}
                            className="w-full sm:w-auto px-4 py-2 rounded-lg bg-slate-800 hover:bg-red-900 text-xs font-semibold text-slate-200 transition-colors"
                          >
                            Batalkan
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onAcceptCrime(c);
                              onClose();
                            }}
                            className="w-full sm:w-auto px-4 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold transition-colors"
                          >
                            Jalankan Aksi
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {tab === 'sidequest' &&
            SIDE_QUESTS.map((sq) => {
              const isActive = activeSideQuest?.id === sq.id;
              return (
                <div
                  key={sq.id}
                  className={`p-3.5 rounded-xl border transition-colors ${
                    isActive
                      ? 'bg-emerald-950/45 border-emerald-400'
                      : 'bg-slate-950/75 border-emerald-500/20'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span className="font-bold text-emerald-300">
                          Dari {sq.giverName}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-300">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {sq.targetName}
                        </span>
                      </div>
                      <h3 className="text-sm sm:text-base font-bold text-white">{sq.title}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">{sq.summary}</p>
                      <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs font-mono tabular-nums">
                        <span className="text-amber-300 font-semibold">
                          +{formatRupiah(sq.rewardCash)}
                        </span>
                        <span className="text-emerald-300">+{sq.rewardXp} XP</span>
                        <span className="text-sky-300">+{sq.rewardRebel} Rebel</span>
                      </div>
                    </div>
                    <div className="shrink-0">
                      {isActive ? (
                        <button
                          type="button"
                          onClick={onCancelSideQuest}
                          className="w-full sm:w-auto px-4 py-2 rounded-lg bg-slate-800 hover:bg-red-900/70 text-xs font-semibold text-slate-200 transition-colors"
                        >
                          Batalkan
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            onAcceptSideQuest(sq);
                            onClose();
                          }}
                          className="w-full sm:w-auto px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
                        >
                          Bantu Warga
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}

interface ShopModalProps {
  shopId: Exclude<ShopId, 'showroom'>;
  profile: CharacterProfile;
  busy: boolean;
  onSwitchShop: (shop: ShopId) => void;
  onBuyItem: (item: ShopItem) => Promise<void>;
  onEquipOutfit: (outfitId: NonNullable<ShopItem['outfitId']>) => Promise<void>;
  onClose: () => void;
}

export function ShopModal({
  shopId,
  profile,
  busy,
  onSwitchShop,
  onBuyItem,
  onEquipOutfit,
  onClose,
}: ShopModalProps) {
  const meta = SHOP_META[shopId];
  const items = SHOP_ITEMS.filter((it) => it.shop === shopId);

  return (
    <div className="fixed inset-0 z-40 bg-black/78 flex items-center justify-center p-2.5 sm:p-4 safe-top safe-bottom">
      <div className="w-full max-w-2xl bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Store className={`w-5 h-5 shrink-0 ${meta.accent}`} />
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
                {meta.title}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Location tabs + balance */}
        <div className="px-4 sm:px-5 pt-3 pb-2 border-b border-white/10 flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['mall', 'cafe', 'yogya', 'surya', 'alfamart', 'indomaret', 'vantiara'] as Exclude<ShopId, 'showroom'>[]).map((sid) => (
              <button
                key={sid}
                type="button"
                onClick={() => onSwitchShop(sid)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  shopId === sid
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {sid === 'mall'
                  ? 'Mall'
                  : sid === 'cafe'
                    ? 'Cafe'
                    : sid === 'yogya'
                      ? 'Yogya'
                      : sid === 'surya'
                        ? 'Surya'
                        : sid === 'alfamart'
                          ? 'Alfamart'
                          : sid === 'indomaret'
                            ? 'Indomaret'
                            : 'Vantiara'}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Saldo: <strong className="font-mono text-amber-400">{formatRupiah(profile.cash)}</strong>
            </span>
            <span className="text-slate-400 inline-flex items-center gap-1 font-mono">
              <Zap className="w-3.5 h-3.5 text-yellow-400" />
              {profile.energy}%
            </span>
          </div>
        </div>

        <div className="flex-1 min-h-0 mobile-scroll chat-scroll p-4 sm:p-5 space-y-2.5">
          {items.map((item) => {
            const isOutfitOwned = Boolean(
              item.outfitId && profile.ownedOutfits.includes(item.outfitId)
            );
            const isEquipped = Boolean(
              item.outfitId && profile.uniformStyle === item.outfitId
            );
            const isItemOwned =
              item.category !== 'makanan' &&
              item.category !== 'minuman' &&
              !item.outfitId &&
              profile.ownedItems.includes(item.id);
            const canAfford = profile.cash >= item.price;

            return (
              <div
                key={item.id}
                className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="font-semibold text-sm text-white">{item.name}</div>
                  <div className="text-xs text-slate-400">{item.effectText}</div>
                  <div className="font-mono text-xs font-bold text-amber-400 pt-0.5">
                    {formatRupiah(item.price)}
                  </div>
                </div>
                <div className="shrink-0">
                  {isOutfitOwned && item.outfitId ? (
                    <button
                      type="button"
                      disabled={busy || isEquipped}
                      onClick={() => onEquipOutfit(item.outfitId!)}
                      className={`w-full sm:w-auto px-4 py-2 rounded-lg text-xs font-bold transition-colors ${
                        isEquipped
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                          : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                      }`}
                    >
                      {isEquipped ? 'Dipakai' : 'Pakai'}
                    </button>
                  ) : isItemOwned ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 text-xs font-semibold">
                      <Check className="w-3.5 h-3.5" />
                      Dimiliki
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || !canAfford}
                      onClick={() => onBuyItem(item)}
                      className="w-full sm:w-auto px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-bold transition-colors"
                    >
                      {canAfford ? 'Beli' : 'Uang Kurang'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface ShowroomModalProps {
  profile: CharacterProfile;
  busy: boolean;
  onBuyVehicle: (veh: ShowroomVehicle) => Promise<void>;
  onSpawnVehicle: (veh: ShowroomVehicle) => void;
  onInsufficientBalance?: (veh: ShowroomVehicle) => void;
  onClose: () => void;
}

export function ShowroomModal({
  profile,
  busy,
  onBuyVehicle,
  onSpawnVehicle,
  onInsufficientBalance,
  onClose,
}: ShowroomModalProps) {
  const [filter, setFilter] = useState<'all' | 'motor' | 'mobil'>('all');
  const [inlineNotice, setInlineNotice] = useState<string | null>(null);
  const filteredVehicles =
    filter === 'all'
      ? SHOWROOM_VEHICLES
      : SHOWROOM_VEHICLES.filter((v) => v.category === filter);

  const handleCardAction = (v: ShowroomVehicle) => {
    const owned = profile.ownedVehicles.includes(v.id);
    if (owned) {
      onSpawnVehicle(v);
      return;
    }
    if (busy) return;
    if (profile.cash < v.price) {
      const shortage = v.price - profile.cash;
      setInlineNotice(`Saldo kurang ${formatRupiah(shortage)} untuk membeli ${v.name}.`);
      onInsufficientBalance?.(v);
      return;
    }
    setInlineNotice(null);
    onBuyVehicle(v);
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/78 flex items-center justify-center p-2.5 sm:p-4 safe-top safe-bottom">
      <div className="w-full max-w-2xl bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Car className="w-5 h-5 text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
                Showroom Motor &amp; Mobil
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Khusus penjualan motor &amp; mobil pribadi Indramayu. Klik kartu untuk beli atau keluarkan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 sm:px-5 pt-3 pb-2.5 border-b border-white/10 flex flex-col gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {(
              [
                ['all', `Semua (${SHOWROOM_VEHICLES.length})`],
                ['motor', `Motor (${SHOWROOM_VEHICLES.filter((v) => v.category === 'motor').length})`],
                ['mobil', `Mobil (${SHOWROOM_VEHICLES.filter((v) => v.category === 'mobil').length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  filter === key
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Saldo: <strong className="font-mono text-amber-400">{formatRupiah(profile.cash)}</strong>
              <span className="mx-2 text-slate-600">·</span>
              Dimiliki: <strong className="text-white">{profile.ownedVehicles.length}</strong> kendaraan
            </span>
          </div>
          {inlineNotice && (
            <div className="px-3 py-1.5 rounded-lg bg-amber-950/75 border border-amber-500/45 text-[11px] font-semibold text-amber-200">
              {inlineNotice}
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 mobile-scroll chat-scroll p-3.5 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredVehicles.map((v) => {
            const owned = profile.ownedVehicles.includes(v.id);
            const canAfford = profile.cash >= v.price;
            return (
              <div
                key={v.id}
                role="button"
                tabIndex={0}
                onClick={() => handleCardAction(v)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardAction(v);
                  }
                }}
                className={`cursor-pointer rounded-xl border overflow-hidden flex flex-col justify-between transition-all active:scale-[0.98] ${
                  owned
                    ? 'bg-cyan-950/35 border-cyan-500/60 hover:border-cyan-300'
                    : canAfford
                      ? 'bg-slate-950/85 border-amber-400/35 hover:border-amber-400'
                      : 'bg-slate-950/80 border-white/12 hover:border-amber-500/40'
                }`}
              >
                <div>
                  {v.image && (
                    <div className="relative aspect-[16/9] w-full bg-slate-900 overflow-hidden">
                      <img
                        src={v.image}
                        alt={v.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/85 border border-white/15 text-[10px] font-bold uppercase tracking-wider text-slate-200">
                        {v.category} · {v.topSpeedLabel}
                      </span>
                      {owned && (
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-cyan-500 text-slate-950 text-[10px] font-extrabold">
                          Dimiliki
                        </span>
                      )}
                    </div>
                  )}
                  <div className="p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-sm text-white truncate">{v.name}</div>
                      <span
                        className="w-3.5 h-3.5 rounded-sm border border-white/30 shrink-0"
                        style={{ backgroundColor: v.color }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{v.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-t border-white/10 bg-slate-900/50">
                  <span className="font-mono text-xs font-bold text-amber-400">
                    {formatRupiah(v.price)}
                  </span>
                  {owned ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSpawnVehicle(v);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors shrink-0"
                    >
                      Keluarkan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCardAction(v);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors shrink-0 ${
                        canAfford
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : 'bg-slate-700 hover:bg-slate-600 text-amber-200'
                      }`}
                    >
                      {busy ? '...' : canAfford ? 'Beli Sekarang' : 'Saldo Kurang'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface CareerModalProps {
  profile: CharacterProfile;
  workdaysCompleted: number;
  salarySlips: SalarySlip[];
  onOpenHousing?: (housingId: string) => void;
  onClose: () => void;
}

export function CareerModal({
  profile,
  workdaysCompleted,
  salarySlips,
  onOpenHousing,
  onClose,
}: CareerModalProps) {
  const rank = getRankByXp(profile.xp);
  const nextRank = getNextRank(profile.xp);
  const xpProgress = nextRank
    ? Math.min(100, Math.round(((profile.xp - rank.minXp) / (nextRank.minXp - rank.minXp)) * 100))
    : 100;
  const currentHousing = HOUSING_MAP[profile.housingId] || HOUSING_OPTIONS[0];
  const kostRent = profile.origin === 'luar_kota' ? currentHousing.monthlyRent : 0;
  const estNet = rank.baseSalary + rank.allowance - rank.deductionBpjs - kostRent;
  const canUseOfficialCar = rank.level >= ESELON_IV_MIN_LEVEL;

  return (
    <div className="fixed inset-0 z-40 bg-black/78 flex items-center justify-center p-2.5 sm:p-4 safe-top safe-bottom">
      <div className="w-full max-w-2xl bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Wallet className="w-5 h-5 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
                Karier ASN &amp; Slip Gaji
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Naik jabatan dari Staf Pelaksana hingga Kepala Dinas / Pejabat.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 mobile-scroll chat-scroll p-4 sm:p-5 space-y-5">
          {/* Current rank card */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-emerald-500/35 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-[11px] text-emerald-400 font-semibold">
                  Golongan {rank.golongan} · Level {rank.level}
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                  {rank.title}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-[11px] text-slate-400">Siklus Gajian (3 Hari)</div>
                <div className="text-lg font-bold text-amber-400">
                  Hari Kerja: {workdaysCompleted}/3
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-slate-300 font-mono">
                <span>XP {profile.xp}</span>
                <span>{nextRank ? `Menuju ${nextRank.title} (${nextRank.minXp} XP)` : 'Jabatan Tertinggi!'}</span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${xpProgress}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-white/10 text-xs font-mono">
              <div>
                <div className="text-[10px] text-slate-400 font-sans">Gaji Pokok</div>
                <div className="text-white font-semibold">{formatRupiah(rank.baseSalary)}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-sans">Tunjangan</div>
                <div className="text-emerald-300 font-semibold">+{formatRupiah(rank.allowance)}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-sans">Pot. BPJS/Taspen</div>
                <div className="text-red-300 font-semibold">-{formatRupiah(rank.deductionBpjs)}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400 font-sans">Bersih/Periode</div>
                <div className="text-amber-400 font-bold">{formatRupiah(estNet)}</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs text-slate-400">
              <span>
                Total Potongan &amp; Denda: <strong className="font-mono text-red-300">{formatRupiah(profile.totalDeductions)}</strong>
              </span>
              <span className="inline-flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5 text-orange-400" />
                Pelanggaran: <strong className="text-white font-mono">{profile.fineCount}x</strong>
              </span>
            </div>

            {/* Origin, housing & official vehicle privilege summary */}
            <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 text-purple-300 font-semibold">
                  <Home className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {profile.origin === 'indramayu'
                      ? 'Asli Indramayu'
                      : `Pendatang (${profile.originCity})`}{' '}
                    · {currentHousing.name}
                  </span>
                </span>
                {kostRent > 0 ? (
                  <span className="font-mono text-[11px] text-amber-300">
                    Sewa -{formatRupiah(kostRent)}/gajian
                  </span>
                ) : (
                  <span className="text-[11px] text-emerald-300">Bebas sewa</span>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${
                    canUseOfficialCar
                      ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-300'
                      : 'bg-slate-800 border-white/15 text-slate-300'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  {canUseOfficialCar ? 'Izin Mobil Dinas' : 'Staf (Perlu Eselon IV)'}
                </span>
                {onOpenHousing && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenHousing(currentHousing.id);
                    }}
                    className="px-2 py-0.5 rounded bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold"
                  >
                    Hunian
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Ladder */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <TrendingUp className="w-4 h-4 text-amber-400" />
              Jenjang Jabatan ASN Indramayu
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ASN_RANKS.map((r) => {
                const reached = profile.xp >= r.minXp;
                const current = r.level === rank.level;
                return (
                  <div
                    key={r.level}
                    className={`px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                      current
                        ? 'bg-emerald-950/50 border-emerald-400 text-white'
                        : reached
                          ? 'bg-slate-800/70 border-white/15 text-slate-200'
                          : 'bg-slate-950/50 border-white/5 text-slate-500'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {r.golongan} · {r.title}
                      </div>
                      <div className="font-mono text-[10px] opacity-80">
                        {r.minXp} XP · Gaji {formatRupiah(r.baseSalary + r.allowance - r.deductionBpjs)}
                      </div>
                    </div>
                    {current && (
                      <span className="text-[10px] font-bold text-emerald-300 shrink-0">Aktif</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Slip Gaji History */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-200">Riwayat Slip Gaji &amp; Denda</div>
            {salarySlips.length === 0 ? (
              <div className="p-3 rounded-lg bg-slate-950/60 border border-white/10 text-xs text-slate-400">
                Belum ada slip gaji di sesi ini. Tunggu penghitung gajian atau ikuti apel pagi tepat waktu.
              </div>
            ) : (
              <div className="space-y-2">
                {salarySlips.map((slip) => (
                  <div
                    key={slip.id}
                    className="p-3 rounded-lg bg-slate-950/75 border border-white/10 text-xs flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">{slip.note}</div>
                      <div className="text-[11px] text-slate-400">
                        {slip.rankTitle} · Potongan {formatRupiah(slip.deductionBpjs + slip.fines)}
                      </div>
                    </div>
                    <div
                      className={`font-mono font-bold shrink-0 ${
                        slip.netPay >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {slip.netPay >= 0 ? '+' : ''}
                      {formatRupiah(slip.netPay)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface FullMapModalProps {
  profile: CharacterProfile;
  myClientId: string;
  playerPos: { x: number; y: number };
  playerAngle?: number;
  onlinePlayers: NetPlayer[];
  activeMission: MissionDef | null;
  activeCrime: CrimeMissionDef | null;
  activeSideQuest: SideQuestDef | null;
  worldEvent: WorldEventState;
  waypoint: { x: number; y: number; label: string } | null;
  streetEvent?: StreetEventSnapshot | null;
  propertyOwners?: Record<string, OwnedPropertyRecord>;
  onSetWaypoint: (wp: { x: number; y: number; label: string } | null) => void;
  onClose: () => void;
}

export function FullMapModal({
  profile,
  myClientId,
  playerPos,
  playerAngle = 0,
  onlinePlayers,
  activeMission,
  activeCrime,
  activeSideQuest,
  worldEvent,
  waypoint,
  streetEvent,
  propertyOwners,
  onSetWaypoint,
  onClose,
}: FullMapModalProps) {
  const [mapZoom, setMapZoom] = useState<1 | 1.6 | 2.5>(1);
  const realBuildings = BUILDINGS.filter((b) => Boolean(b.facadeImage));
  const otherPlayers = onlinePlayers.filter((p) =>
    myClientId ? p.clientId !== myClientId : p.uid !== profile.uid
  );
  const routePts = waypoint
    ? computeRoadRoute(playerPos.x, playerPos.y, waypoint.x, waypoint.y)
    : [];
  const routeDistanceM = waypoint
    ? Math.round(Math.hypot(waypoint.x - playerPos.x, waypoint.y - playerPos.y) * 0.6)
    : 0;

  // Compute active 1:1 viewBox centered on player when zoomed in
  const vbW = WORLD_WIDTH / mapZoom;
  const vbH = WORLD_HEIGHT / mapZoom;
  const vbX =
    mapZoom === 1
      ? 0
      : Math.max(0, Math.min(WORLD_WIDTH - vbW, playerPos.x - vbW / 2));
  const vbY =
    mapZoom === 1
      ? 0
      : Math.max(0, Math.min(WORLD_HEIGHT - vbH, playerPos.y - vbH / 2));

  const keyBadges: Array<{ txt: string; x: number; y: number; bg: string; w: number }> = [
    { txt: 'KPU', x: 1060, y: 1928, bg: '#dc2626', w: 185 },
    { txt: 'Bank BRI', x: 1002, y: 2358, bg: '#00529c', w: 290 },
    { txt: 'Mall', x: 1945, y: 940, bg: '#db2777', w: 190 },
    { txt: 'MPP', x: 1026, y: 98, bg: '#0284c7', w: 185 },
    { txt: 'Pasar Ikan', x: 3594, y: 1522, bg: '#0891b2', w: 340 },
    { txt: 'Minimarket', x: 248, y: 970, bg: '#ef4444', w: 345 },
    { txt: 'Minimarket', x: 2010, y: 508, bg: '#2563eb', w: 345 },
    { txt: 'Spot Olahraga', x: 1468, y: 224, bg: '#16a34a', w: 430 },
    { txt: 'Spot Olahraga', x: 1470, y: 1380, bg: '#16a34a', w: 430 },
    { txt: 'Masjid Agung', x: 1008, y: 1246, bg: '#059669', w: 390 },
  ];
  HOSPITAL_SPOTS.forEach((hs) => {
    keyBadges.push({ txt: hs.shortLabel, x: hs.x, y: hs.y - 36, bg: '#0d9488', w: 280 });
  });
  GYM_SPOTS.forEach((gs) => {
    keyBadges.push({ txt: gs.shortLabel, x: gs.x, y: gs.y - 36, bg: '#65a30d', w: 270 });
  });
  KARAOKE_SPOTS.forEach((ks) => {
    keyBadges.push({ txt: ks.shortLabel, x: ks.x, y: ks.y - 36, bg: '#a21caf', w: 270 });
  });
  PROPERTY_LISTINGS.forEach((p) => {
    const own = propertyOwners?.[p.id];
    keyBadges.push({
      txt: own ? (own.isPlayer ? 'Milik Saya' : 'Terjual') : p.kind === 'land' ? 'Tanah' : 'Rumah',
      x: p.x + p.w / 2,
      y: p.y + p.h / 2,
      bg: own ? (own.isPlayer ? '#10b981' : '#475569') : '#d97706',
      w: own?.isPlayer ? 310 : 210,
    });
  });
  HOUSING_OPTIONS.forEach((hOpt) => {
    keyBadges.push({
      txt: hOpt.id === profile.housingId ? 'Kost Saya' : 'Kost',
      x: hOpt.x,
      y: hOpt.y - 44,
      bg: '#7c3aed',
      w: hOpt.id === profile.housingId ? 310 : 185,
    });
  });

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scale = Math.min(rect.width / vbW, rect.height / vbH);
    const drawW = vbW * scale;
    const drawH = vbH * scale;
    const offsetX = (rect.width - drawW) / 2;
    const offsetY = (rect.height - drawH) / 2;
    const rawX = vbX + (e.clientX - rect.left - offsetX) / scale;
    const rawY = vbY + (e.clientY - rect.top - offsetY) / scale;
    const tx = Math.max(120, Math.min(WORLD_WIDTH - 120, Math.round(rawX)));
    const ty = Math.max(120, Math.min(WORLD_HEIGHT - 120, Math.round(rawY)));

    let label = 'Titik Tujuan Peta';
    let bestD = 125;
    for (const b of BUILDINGS) {
      if (!b.shortLabel && !b.agencyId && !b.shopId && !b.housingId) continue;
      const bx = b.x + b.w / 2;
      const by = b.y + b.h / 2;
      const d = Math.hypot(bx - tx, by - ty);
      if (d < bestD) {
        bestD = d;
        label = b.shortLabel || b.name;
      }
    }
    for (const pl of INTERACTIVE_PLACES) {
      const d = Math.hypot(pl.x - tx, pl.y - ty);
      if (d < bestD) {
        bestD = d;
        label = pl.name;
      }
    }
    onSetWaypoint({ x: tx, y: ty, label });
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-2.5 sm:p-4 safe-top safe-bottom">
      <div className="w-full max-w-4xl bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
              Peta Kota Indramayu (Klik Tujuan GPS)
            </h2>
            <p className="text-[11px] text-slate-400 truncate">
              Klik lokasi mana saja di peta untuk menampilkan rute arah jalan &amp; panah 3D.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {waypoint && (
              <button
                type="button"
                onClick={() => onSetWaypoint(null)}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-950 hover:bg-red-900 border border-cyan-400/60 text-cyan-200 text-[11px] font-bold transition-colors"
              >
                Hapus Rute ({routeDistanceM}m)
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 mobile-scroll chat-scroll grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-9 p-3 sm:p-4 bg-slate-950 relative">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              {waypoint ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-sky-950/90 border border-sky-400/60 text-xs text-sky-200 font-semibold">
                  <Navigation className="w-3.5 h-3.5 text-sky-300" />
                  <span>
                    Tujuan: <strong className="text-white">{waypoint.label}</strong> · {routeDistanceM}m
                  </span>
                </div>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Klik lokasi di peta untuk pasang penunjuk arah minimalis.
                </span>
              )}
              <div className="flex items-center gap-1 bg-slate-900 border border-white/10 p-0.5 rounded-lg">
                {([1, 1.6, 2.5] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setMapZoom(z)}
                    className={`px-2 py-1 rounded-md text-[11px] font-mono font-bold transition-colors ${
                      mapZoom === z
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>
            </div>
            <svg
              viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
              onClick={handleMapClick}
              className="w-full h-auto max-h-[60dvh] rounded-lg border border-slate-300/25 bg-[#1a2430] cursor-crosshair"
            >
              {/* Solid clean landmass */}
              <rect x={0} y={0} width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="#1a2430" />
              {/* Sandy beach & Java Sea (Pantai Karangsong) */}
              <rect x={BEACH_ZONE.x} y={0} width={BEACH_ZONE.w} height={WORLD_HEIGHT} fill="#bda16a" />
              <rect x={SEA_SHORE_X} y={0} width={WORLD_WIDTH - SEA_SHORE_X} height={WORLD_HEIGHT} fill="#14668a" />
              {/* Wooden pier at Karangsong */}
              <rect x={PIER_RECT.x} y={PIER_RECT.y} width={PIER_RECT.w} height={PIER_RECT.h} fill="#9a6b39" />
              {/* Pantura Railway Line (Stasiun Jatibarang) */}
              <line
                x1={0}
                y1={RAILWAY_Y}
                x2={SEA_SHORE_X}
                y2={RAILWAY_Y}
                stroke="#cbd5e1"
                strokeWidth={16}
                strokeOpacity={0.75}
                strokeDasharray="48 28"
              />
              <path
                d={Array.from({ length: 34 }, (_, i) => {
                  const y = (WORLD_HEIGHT / 33) * i;
                  const x = RIVER_CENTER_X(y);
                  return `${i === 0 ? 'M' : 'L'} ${x} ${y}`;
                }).join(' ')}
                stroke="#14668a"
                strokeWidth={RIVER_HALF_WIDTH * 2}
                fill="none"
                strokeLinecap="round"
              />
              {PARKS.map((p, idx) => (
                <rect key={idx} x={p.x} y={p.y} width={p.w} height={p.h} rx={12} fill="#22543d" />
              ))}
              {/* High-contrast Roads: subtle white border layer underneath dark gray asphalt */}
              {ROADS.map((r, idx) => (
                <rect
                  key={`rb-${idx}`}
                  x={r.x - 10}
                  y={r.y - 10}
                  width={r.w + 20}
                  height={r.h + 20}
                  fill="#e2e8f0"
                  fillOpacity={0.48}
                />
              ))}
              {ROADS.map((r, idx) => (
                <rect key={idx} x={r.x} y={r.y} width={r.w} height={r.h} fill="#2c3543" />
              ))}
              {BRIDGES.map((b) => (
                <rect key={b.id} x={b.x} y={b.y} width={b.w} height={b.h} fill="#475569" stroke="#cbd5e1" strokeOpacity={0.5} strokeWidth={8} />
              ))}
              {PARKING_LOTS.map((pk) => (
                <rect key={pk.id} x={pk.x} y={pk.y} width={pk.w} height={pk.h} fill="#242e3d" />
              ))}
              {/* Bundaran Mangga (1:1 hollow ring, dashed divider, 4 diagonal curb arcs, 4 crosswalks, green island & mango monument) */}
              {(() => {
                const bx = BUNDERAN_MANGGA.x;
                const by = BUNDERAN_MANGGA.y;
                const oR = BUNDERAN_MANGGA.outerR;
                const iR = BUNDERAN_MANGGA.innerR;
                const mR = (oR + iR) * 0.5;
                const curbArcs: Array<[number, number]> = [
                  [0.48, 1.09],
                  [2.05, 2.66],
                  [-2.66, -2.05],
                  [-1.09, -0.48],
                ];
                return (
                  <g>
                    <circle cx={bx} cy={by} r={oR} fill="#2c3543" />
                    <circle
                      cx={bx}
                      cy={by}
                      r={mR}
                      fill="none"
                      stroke="rgba(248,250,252,0.72)"
                      strokeWidth={4}
                      strokeDasharray="18 14"
                    />
                    {curbArcs.map(([a0, a1], idx) => {
                      const x0 = bx + Math.cos(a0) * (oR + 4);
                      const y0 = by + Math.sin(a0) * (oR + 4);
                      const x1 = bx + Math.cos(a1) * (oR + 4);
                      const y1 = by + Math.sin(a1) * (oR + 4);
                      return (
                        <path
                          key={idx}
                          d={`M ${x0} ${y0} A ${oR + 4} ${oR + 4} 0 0 1 ${x1} ${y1}`}
                          fill="none"
                          stroke="#e2e8f0"
                          strokeOpacity={0.75}
                          strokeWidth={10}
                          strokeLinecap="round"
                        />
                      );
                    })}
                    {/* 4 symmetric exit crosswalk bars */}
                    <line x1={bx - 36} y1={by + oR + 10} x2={bx + 36} y2={by + oR + 10} stroke="#f8fafc" strokeOpacity={0.8} strokeWidth={8} strokeDasharray="8 6" />
                    <line x1={bx - 36} y1={by - oR - 10} x2={bx + 36} y2={by - oR - 10} stroke="#f8fafc" strokeOpacity={0.8} strokeWidth={8} strokeDasharray="8 6" />
                    <line x1={bx + oR + 10} y1={by - 36} x2={bx + oR + 10} y2={by + 36} stroke="#f8fafc" strokeOpacity={0.8} strokeWidth={8} strokeDasharray="8 6" />
                    <line x1={bx - oR - 10} y1={by - 36} x2={bx - oR - 10} y2={by + 36} stroke="#f8fafc" strokeOpacity={0.8} strokeWidth={8} strokeDasharray="8 6" />
                    <circle cx={bx} cy={by} r={iR} fill="#2d6a4f" stroke="#f8fafc" strokeWidth={6} />
                    <circle cx={bx} cy={by} r={iR * 0.42} fill="#f59e0b" />
                  </g>
                );
              })()}
              {/* Alun-Alun Monumen Bambu Runcing emblem */}
              <g transform="translate(1468, 1374)">
                <circle cx={0} cy={0} r={26} fill="#d6d3d1" stroke="#475569" strokeWidth={4} />
                <polygon points="0,-24 -7,10 7,10" fill="#f8fafc" />
                <polygon points="-11,-14 -16,10 -6,10" fill="#ef4444" />
                <polygon points="11,-14 6,10 16,10" fill="#ef4444" />
              </g>
              {/* Subtle main road corridor labels */}
              {[
                { x: 600, y: 1858, text: 'Jl. Soekarno-Hatta' },
                { x: 1020, y: 1212, text: 'Jl. Jend. Sudirman' },
                { x: 1520, y: 1858, text: 'Jl. Olahraga' },
                { x: 1540, y: 1212, text: 'Jl. Mayjen Sutoyo' },
              ].map((rl) => (
                <text
                  key={rl.text}
                  x={rl.x}
                  y={rl.y}
                  fill="rgba(241,245,249,0.72)"
                  fontSize={22}
                  fontWeight={700}
                  textAnchor="middle"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  letterSpacing={0.6}
                >
                  {rl.text}
                </text>
              ))}

              {BUILDINGS.map((b) => (
                <rect
                  key={b.id}
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  fill={
                    b.agencyId
                      ? AGENCY_MAP[b.agencyId].color
                      : b.kind === 'mpp'
                        ? '#0284c7'
                        : b.kind === 'bank'
                          ? '#1d4ed8'
                          : b.kind === 'fish_market'
                            ? '#06b6d4'
                            : b.kind === 'mall'
                              ? '#db2777'
                              : b.kind === 'swalayan'
                                ? '#38bdf8'
                                : b.kind === 'mosque'
                                  ? '#10b981'
                                  : b.kind === 'cafe' || b.kind === 'showroom'
                                    ? '#f59e0b'
                                    : b.kind === 'sport_center'
                                      ? '#16a34a'
                                      : b.kind === 'minimarket'
                                        ? b.shopId === 'alfamart'
                                          ? '#ef4444'
                                          : b.shopId === 'indomaret'
                                            ? '#2563eb'
                                            : '#14b8a6'
                                        : b.housingId
                                          ? b.housingId === profile.housingId
                                            ? '#a855f7'
                                            : '#7c3aed'
                                          : b.kind === 'station'
                                            ? '#ea580c'
                                            : b.kind === 'hospital'
                                              ? '#0d9488'
                                              : b.kind === 'gym'
                                                ? '#84cc16'
                                                : b.kind === 'karaoke'
                                                  ? '#c026d3'
                                                  : b.kind === 'hidden_spa'
                                                    ? '#3d4c61'
                                                    : b.kind === 'house'
                                                      ? '#3d4c61'
                                                      : '#4f5f76'
                  }
                  stroke={b.kind === 'bank' ? '#f97316' : '#0f172a'}
                  strokeWidth={b.kind === 'bank' ? 16 : 9}
                />
              ))}

              {LANDMARK_LABELS.map((lm) => (
                <text
                  key={lm.name}
                  x={lm.x}
                  y={lm.y}
                  fill="rgba(226,232,240,0.48)"
                  fontSize={36}
                  fontWeight={600}
                  textAnchor="middle"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  {lm.name}
                </text>
              ))}

              {/* Crisp color-coded Landmark Icon Badges + Short Readable Labels */}
              {keyBadges.map((kb, idx) => (
                <g key={`${kb.txt}-${idx}`}>
                  <rect
                    x={kb.x - kb.w / 2}
                    y={kb.y - 38}
                    width={kb.w}
                    height={72}
                    rx={16}
                    fill={kb.bg}
                    stroke="#0f172a"
                    strokeWidth={10}
                  />
                  <text
                    x={kb.x}
                    y={kb.y + 12}
                    fill="#ffffff"
                    fontSize={44}
                    fontWeight={800}
                    textAnchor="middle"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    {kb.txt}
                  </text>
                </g>
              ))}

              {/* Live street event (Copet dikejar Polisi) marker */}
              {streetEvent?.active && (
                <g>
                  <circle cx={streetEvent.thiefX} cy={streetEvent.thiefY} r={100} fill="none" stroke="#f97316" strokeWidth={18} />
                  <circle cx={streetEvent.thiefX} cy={streetEvent.thiefY} r={42} fill="#f97316" stroke="#0f172a" strokeWidth={10} />
                </g>
              )}

              {worldEvent.x && worldEvent.y && (
                <g>
                  <circle
                    cx={worldEvent.x}
                    cy={worldEvent.y}
                    r={125}
                    fill="none"
                    stroke={worldEvent.kind === 'kerusuhan' ? '#ef4444' : '#f59e0b'}
                    strokeWidth={22}
                  />
                  <circle
                    cx={worldEvent.x}
                    cy={worldEvent.y}
                    r={42}
                    fill={worldEvent.kind === 'kerusuhan' ? '#ef4444' : '#f59e0b'}
                    opacity={0.75}
                  />
                </g>
              )}

              {activeMission && (
                <g>
                  <circle cx={activeMission.targetX} cy={activeMission.targetY} r={90} fill="none" stroke="#f59e0b" strokeWidth={18} />
                  <circle cx={activeMission.targetX} cy={activeMission.targetY} r={36} fill="#f59e0b" />
                </g>
              )}

              {activeCrime && (
                <g>
                  <circle cx={activeCrime.targetX} cy={activeCrime.targetY} r={105} fill="none" stroke="#ef4444" strokeWidth={20} />
                  <circle cx={activeCrime.targetX} cy={activeCrime.targetY} r={40} fill="#ef4444" />
                </g>
              )}

              {activeSideQuest && (
                <g>
                  <circle cx={activeSideQuest.targetX} cy={activeSideQuest.targetY} r={85} fill="none" stroke="#10b981" strokeWidth={18} />
                  <circle cx={activeSideQuest.targetX} cy={activeSideQuest.targetY} r={34} fill="#10b981" />
                </g>
              )}

              {HIDING_SPOTS.map((hs) => (
                <rect
                  key={hs.id}
                  x={hs.x - 30}
                  y={hs.y - 30}
                  width={60}
                  height={60}
                  rx={10}
                  fill="#a855f7"
                  stroke="#0f172a"
                  strokeWidth={8}
                />
              ))}

              {ACTIVITY_SPOTS.map((act) => (
                <circle
                  key={act.id}
                  cx={act.x}
                  cy={act.y}
                  r={38}
                  fill={act.kind === 'fishing' ? '#06b6d4' : '#22c55e'}
                  stroke="#0f172a"
                  strokeWidth={8}
                />
              ))}

              {TRAFFIC_LIGHTS.map((tl) => (
                <circle key={tl.id} cx={tl.x} cy={tl.y} r={22} fill="#facc15" stroke="#0f172a" strokeWidth={6} />
              ))}

              {routePts.length >= 2 && (
                <polyline
                  points={routePts.map((pt) => `${pt.x},${pt.y}`).join(' ')}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth={28}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="62 36"
                />
              )}

              {waypoint && (
                <g>
                  <circle cx={waypoint.x} cy={waypoint.y} r={96} fill="none" stroke="#22d3ee" strokeWidth={18} />
                  <circle cx={waypoint.x} cy={waypoint.y} r={42} fill="#22d3ee" stroke="#0f172a" strokeWidth={10} />
                </g>
              )}

              {otherPlayers.map((p) => (
                <g key={p.clientId}>
                  <circle cx={p.x} cy={p.y} r={42} fill="#38bdf8" stroke="#0f172a" strokeWidth={10} />
                  <text
                    x={p.x}
                    y={p.y - 54}
                    fill="#bae6fd"
                    fontSize={38}
                    fontWeight={700}
                    textAnchor="middle"
                  >
                    {p.name}
                  </text>
                </g>
              ))}

              <g
                transform={`translate(${playerPos.x}, ${playerPos.y}) rotate(${(playerAngle * 180) / Math.PI})`}
              >
                <polygon
                  points="92,0 -58,-58 -26,0 -58,58"
                  fill="#ffffff"
                  stroke="#f59e0b"
                  strokeWidth={14}
                  strokeLinejoin="round"
                />
              </g>
            </svg>
          </div>

          <div className="lg:col-span-3 p-4 border-t lg:border-t-0 lg:border-l border-white/10 space-y-4 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-200">7 Instansi ASN</div>
              {AGENCIES.map((ag) => (
                <div key={ag.id} className="flex items-center gap-2 text-slate-300">
                  <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: ag.color }} />
                  <span className="truncate">{ag.shortName}</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-white/10 space-y-1.5">
              <div className="font-semibold text-slate-200">Fasilitas Kota</div>
              {INTERACTIVE_PLACES.map((pl) => (
                <div key={pl.id} className="flex items-center gap-2 text-slate-300">
                  <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: pl.color }} />
                  <span className="truncate">{pl.name}</span>
                </div>
              ))}
            </div>
            <div className="pt-3 border-t border-white/10 space-y-1.5 text-slate-300">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-white border-2 border-amber-400" />
                Posisi Anda
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-sky-400" />
                Pemain Lain ({otherPlayers.length})
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-cyan-400" />
                Rute Tujuan GPS
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-yellow-400" />
                Lampu Merah ({TRAFFIC_LIGHTS.length})
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-red-500" />
                Kriminal / Kejadian
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-400" />
                Side Quest Warga
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-sky-500" />
                Rumah Pribadi Indramayu
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm bg-purple-500" />
                Pos Ronda (Sembunyi)
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-cyan-400" />
                Spot Memancing
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-green-500" />
                Agenda Berolahraga
              </div>
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="font-semibold text-slate-200">Tujuan Cepat GPS</div>
                {[
                  { label: 'Mall Pelayanan Publik', x: 1026, y: 236 },
                  { label: 'Bank BRI Indramayu', x: 1126, y: 2409 },
                  { label: 'KPU Indramayu', x: 1060, y: 2050 },
                  { label: 'Pasar Ikan Karangsong', x: 3592, y: 1516 },
                  { label: 'Pantai Karangsong', x: 3640, y: 1180 },
                  { label: 'Dermaga Pancing', x: 3940, y: 1180 },
                  { label: 'Stasiun Jatibarang', x: 1600, y: 2900 },
                  { label: 'Sport Center GOR', x: 1468, y: 268 },
                  { label: 'Showroom Otomotif', x: 605, y: 2150 },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => onSetWaypoint(q)}
                    className="w-full text-left px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-cyan-900/70 border border-white/10 text-[11px] font-semibold text-cyan-200 transition-colors"
                  >
                    → {q.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Authentic Indramayu Building Gallery */}
        <div className="border-t border-white/10 bg-slate-950/95 px-4 py-2.5 shrink-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 mb-2">
            <Building2 className="w-3.5 h-3.5" />
            <span>Referensi Gedung Asli Indramayu (Terpasang di Peta 3D)</span>
          </div>
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            {realBuildings.map((b) => (
              <div key={b.id} className="w-[140px] shrink-0 rounded-lg overflow-hidden border border-white/15 bg-slate-900">
                <img
                  src={b.facadeImage}
                  alt={b.name}
                  loading="lazy"
                  className="w-full h-[64px] object-cover"
                />
                <div className="px-2 py-1 text-[10px] font-semibold text-slate-200 truncate">
                  {b.shortLabel || b.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

interface LeaderboardModalProps {
  profile: CharacterProfile;
  onlinePlayers: NetPlayer[];
  onClose: () => void;
}

export function LeaderboardModal({
  profile,
  onlinePlayers,
  onClose,
}: LeaderboardModalProps) {
  const [tab, setTab] = useState<'ranking' | 'online'>('ranking');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchLeaderboard()
      .then((rows) => {
        if (active) {
          setEntries(rows);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setError('Gagal memuat papan peringkat.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 bg-black/78 flex items-center justify-center p-2.5 sm:p-4 safe-top safe-bottom">
      <div className="w-full max-w-xl bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[88dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
              Peringkat &amp; Pemain Online
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 sm:px-5 pt-3 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('ranking')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'ranking'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            Top Reputasi Rebel
          </button>
          <button
            type="button"
            onClick={() => setTab('online')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              tab === 'online'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Online ({onlinePlayers.length})
          </button>
        </div>

        <div className="flex-1 min-h-0 mobile-scroll chat-scroll p-4 sm:p-5">
          {tab === 'ranking' ? (
            loading ? (
              <div className="text-center py-8 text-sm text-slate-400">Memuat peringkat...</div>
            ) : error ? (
              <div className="text-center py-8 text-sm text-red-300">{error}</div>
            ) : entries.length === 0 ? (
              <div className="text-center py-8 text-sm text-slate-400">Belum ada skor tercatat.</div>
            ) : (
              <div className="divide-y divide-white/10">
                {entries.map((row, idx) => {
                  const ag = AGENCY_MAP[row.agency];
                  const isMe = row.uid === profile.uid;
                  return (
                    <div
                      key={row.uid}
                      className={`py-2.5 flex items-center justify-between gap-3 ${
                        isMe ? 'text-amber-200' : 'text-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 font-mono tabular-nums text-xs text-slate-400 shrink-0">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">
                            {row.name} {isMe ? '(Anda)' : ''}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            <span style={{ color: ag.color }}>{ag.shortName}</span>
                            <span aria-hidden="true" className="mx-1.5">·</span>
                            <span>{row.gender === 'male' ? 'Laki-laki' : 'Perempuan'}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="text-sm font-bold text-amber-400">{row.rebelScore}</div>
                        <div className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          {row.missionsCompleted} misi
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="divide-y divide-white/10">
              {onlinePlayers.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-400">Belum ada pemain online.</div>
              ) : (
                onlinePlayers.map((p) => {
                  const ag = AGENCY_MAP[p.agency];
                  return (
                    <div key={p.clientId} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {p.name} {p.uid === profile.uid ? '(Anda)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          <span style={{ color: ag.color }}>{ag.name}</span>
                        </div>
                      </div>
                      <div className="text-[11px] text-slate-400 shrink-0">
                        {p.vehicleId ? 'Berkendara' : 'Berjalan'}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface NpcDialogModalProps {
  npc: NpcSpawn;
  quest: SideQuestDef | null;
  activeSideQuestId: string | null;
  cash: number;
  busy: boolean;
  onAcceptQuest: (quest: SideQuestDef) => void;
  onQuickBuy: (npc: NpcSpawn) => void;
  onClose: () => void;
}

export function NpcDialogModal({
  npc,
  quest,
  activeSideQuestId,
  cash,
  busy,
  onAcceptQuest,
  onQuickBuy,
  onClose,
}: NpcDialogModalProps) {
  const roleLabel =
    npc.role === 'pedagang'
      ? 'Pedagang Kaki Lima'
      : npc.role === 'pengamen'
        ? 'Pengamen Jalanan'
        : npc.role === 'supir_angkot'
          ? 'Supir Angkot Dermayu'
          : 'Warga Indramayu';
  const canAffordBuy = !npc.price || cash >= npc.price;
  const questIsActive = Boolean(quest && activeSideQuestId === quest.id);

  return (
    <div className="fixed inset-0 z-40 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4 safe-bottom">
      <div className="w-full sm:max-w-md bg-slate-900 border-t sm:border border-white/20 rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 border-b border-white/10">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
              {roleLabel}
            </div>
            <h3 className="font-display text-xl font-bold text-white truncate">
              {npc.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          <p className="text-sm text-slate-200 leading-relaxed bg-slate-950/75 border border-white/10 rounded-xl p-3 italic">
            &ldquo;{npc.quote}&rdquo;
          </p>

          {quest && (
            <div className="p-3.5 rounded-xl bg-emerald-950/45 border border-emerald-500/45 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                <HeartHandshake className="w-4 h-4" />
                <span>SIDE QUEST TERSEDIA</span>
              </div>
              <div className="font-bold text-sm text-white">{quest.title}</div>
              <p className="text-xs text-slate-300 leading-snug">{quest.summary}</p>
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-mono">
                <span className="text-amber-300 font-bold">+{formatRupiah(quest.rewardCash)}</span>
                <span className="text-emerald-300">+{quest.rewardXp} XP</span>
                <span className="text-sky-300">+{quest.rewardRebel} Rebel</span>
              </div>
              <button
                type="button"
                disabled={questIsActive}
                onClick={() => {
                  onAcceptQuest(quest);
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-300 text-slate-950 text-xs font-extrabold transition-colors"
              >
                {questIsActive ? 'Sedang Dikerjakan' : `Terima Side Quest → ${quest.targetName}`}
              </button>
            </div>
          )}

          {npc.price && (npc.role === 'pedagang' || npc.role === 'pengamen') && (
            <button
              type="button"
              disabled={busy || !canAffordBuy}
              onClick={() => onQuickBuy(npc)}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {npc.role === 'pedagang'
                  ? `Beli Jajanan (+35% Energi) · ${formatRupiah(npc.price)}`
                  : `Kasih Tips (+20 Rebel) · ${formatRupiah(npc.price)}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface JailModalProps {
  crimeTitle: string;
  remainingSec: number;
  fineAmount: number;
  cash: number;
  onPayBail: () => void;
  onRelease: () => void;
}

export function JailModal({
  crimeTitle,
  remainingSec,
  fineAmount,
  cash,
  onPayBail,
  onRelease,
}: JailModalProps) {
  const canExitFree = remainingSec <= 0;
  const bailCost = Math.round(fineAmount * 0.6);
  const canBail = cash >= bailCost && remainingSec > 0;

  return (
    <div className="fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-md bg-slate-950 border-2 border-red-500/75 rounded-2xl overflow-hidden shadow-2xl">
        <div className="bg-red-950/80 border-b border-red-500/40 px-5 py-4 flex items-center gap-3">
          <Lock className="w-7 h-7 text-red-300 shrink-0" />
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-red-300">
              Tertangkap! Patroli Polisi
            </div>
            <h2 className="font-display text-2xl font-bold text-white leading-tight">
              Sel Tahanan Mapolres Indramayu
            </h2>
          </div>
        </div>

        <div className="p-5 space-y-4 text-center">
          <div className="text-xs text-slate-300">
            Pelanggaran: <strong className="text-white">{crimeTitle}</strong>
          </div>
          <div className="py-3 px-4 rounded-xl bg-slate-900 border border-white/10">
            <div className="text-[11px] text-slate-400">Denda Tertangkap (Rp 15.000 – Rp 50.000)</div>
            <div className="font-mono text-xl font-extrabold text-red-400">
              -{formatRupiah(fineAmount)}
            </div>
          </div>

          <div className="py-2">
            <div className="text-xs text-slate-400 mb-1">
              {canExitFree ? 'Masa Tahanan Selesai!' : 'Sisa Hukuman Kurungan'}
            </div>
            <div className="font-mono text-4xl font-extrabold text-amber-400 tabular-nums">
              {remainingSec}s
            </div>
          </div>

          <div className="space-y-2">
            {canExitFree ? (
              <button
                type="button"
                onClick={onRelease}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm transition-colors"
              >
                Keluar dari Mapolres
              </button>
            ) : (
              <button
                type="button"
                disabled={!canBail}
                onClick={onPayBail}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs transition-colors"
              >
                {canBail
                  ? `Bayar Tebusan Cepat (${formatRupiah(bailCost)})`
                  : 'Menunggu masa tahanan selesai...'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

interface HousingModalProps {
  housingId: string;
  profile: CharacterProfile;
  busy: boolean;
  onRest: (housing: HousingOption) => Promise<void>;
  onSelectKost: (housing: HousingOption) => Promise<void>;
  onClose: () => void;
}

export function HousingModal({
  housingId,
  profile,
  busy,
  onRest,
  onSelectKost,
  onClose,
}: HousingModalProps) {
  const viewed = HOUSING_MAP[housingId] || HOUSING_OPTIONS[0];
  const isNative = profile.origin === 'indramayu';
  const isCurrentHome = profile.housingId === viewed.id;
  const kostList = HOUSING_OPTIONS.filter((h) => h.kind === 'kost');

  return (
    <div className="fixed inset-0 z-40 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4 safe-top safe-bottom">
      <div className="w-full sm:max-w-xl bg-slate-900 border-t sm:border border-purple-400/40 rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[88dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Home className="w-5 h-5 text-purple-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
                {viewed.name}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {viewed.district} ·{' '}
                {isNative
                  ? 'ASN Asli Indramayu'
                  : `Pendatang dari ${profile.originCity || 'Luar Kota'}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 mobile-scroll chat-scroll p-4 sm:p-5 space-y-4">
          <div className="p-4 rounded-xl bg-slate-950/80 border border-purple-500/35 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider text-slate-950"
                style={{ backgroundColor: viewed.color }}
              >
                {viewed.kind === 'rumah' ? 'Rumah Pribadi' : 'Tempat Kost'}
              </span>
              {isCurrentHome && (
                <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400/60 text-emerald-300 text-[10px] font-bold">
                  Hunian Aktif Anda
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
                <div className="text-[10px] text-slate-400 font-sans">Sewa per Gajian</div>
                <div className={viewed.monthlyRent === 0 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                  {viewed.monthlyRent === 0 ? 'Gratis' : `${formatRupiah(viewed.monthlyRent)}`}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10">
                <div className="text-[10px] text-slate-400 font-sans">Efek Istirahat</div>
                <div className="text-sky-300 font-bold">
                  +{viewed.energyRestore}% Energi
                  {viewed.rebelBonus > 0 ? ` · +${viewed.rebelBonus} Rebel` : ''}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-300">Fasilitas</div>
              <div className="flex flex-wrap gap-1.5">
                {viewed.facilities.map((f) => (
                  <span
                    key={f}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-900 border border-white/10 text-[11px] text-slate-200"
                  >
                    <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                    {f}
                  </span>
                ))}
              </div>
            </div>

            {isCurrentHome ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onRest(viewed)}
                className="w-full py-2.5 rounded-xl bg-purple-500 hover:bg-purple-400 disabled:bg-slate-700 text-white font-extrabold text-xs inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Zap className="w-4 h-4" />
                Istirahat Sekarang (+{viewed.energyRestore}% Energi)
              </button>
            ) : viewed.kind === 'rumah' && isNative ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onSelectKost(viewed)}
                className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs transition-colors"
              >
                Jadikan Rumah Aktif
              </button>
            ) : viewed.kind === 'rumah' && !isNative ? (
              <div className="p-2.5 rounded-lg bg-slate-900 border border-white/10 text-xs text-slate-400">
                Rumah pribadi ini khusus untuk ASN Asli Orang Indramayu. Sebagai pendatang, Anda dapat menyewa Kost di bawah ini.
              </div>
            ) : (
              <button
                type="button"
                disabled={busy || profile.cash < viewed.upgradeCost}
                onClick={() => onSelectKost(viewed)}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-xs transition-colors"
              >
                {viewed.upgradeCost > 0
                  ? profile.cash >= viewed.upgradeCost
                    ? `Pindah ke Kost Ini (Deposit ${formatRupiah(viewed.upgradeCost)})`
                    : `Uang Kurang untuk Deposit (${formatRupiah(viewed.upgradeCost)})`
                  : 'Pindah ke Kost Hemat Ini (Deposit Gratis)'}
              </button>
            )}
          </div>

          {!isNative && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-200">
                Pilihan Tempat Kost di Indramayu (Saldo: <span className="font-mono text-amber-400">{formatRupiah(profile.cash)}</span>)
              </div>
              <div className="space-y-2">
                {kostList.map((k) => {
                  const active = profile.housingId === k.id;
                  const canAfford = profile.cash >= k.upgradeCost;
                  return (
                    <div
                      key={k.id}
                      className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        active
                          ? 'bg-purple-950/45 border-purple-400'
                          : 'bg-slate-950/75 border-white/10'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: k.color }} />
                          <span className="font-bold text-xs text-white truncate">{k.name}</span>
                          {active && (
                            <span className="text-[10px] font-bold text-emerald-300">Aktif</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                          {k.facilities.join(' · ')}
                        </div>
                        <div className="font-mono text-[11px] text-amber-300 mt-0.5">
                          Sewa {formatRupiah(k.monthlyRent)}/gajian
                          {k.upgradeCost > 0 ? ` · Deposit ${formatRupiah(k.upgradeCost)}` : ' · Deposit Gratis'}
                        </div>
                      </div>
                      {!active && (
                        <button
                          type="button"
                          disabled={busy || !canAfford}
                          onClick={() => onSelectKost(k)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-bold shrink-0"
                        >
                          {canAfford ? 'Pilih' : 'Kurang'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface VehicleAccessModalProps {
  vehicle: NetVehicle;
  reason: 'other_agency' | 'below_eselon4';
  rankTitle: string;
  onSteal: () => void;
  onOpenShowroom: () => void;
  onClose: () => void;
}

export function VehicleAccessModal({
  vehicle,
  reason,
  rankTitle,
  onSteal,
  onOpenShowroom,
  onClose,
}: VehicleAccessModalProps) {
  const ownerAgency = vehicle.agency ? AGENCY_MAP[vehicle.agency] : null;
  return (
    <div className="fixed inset-0 z-50 bg-black/84 flex items-center justify-center p-4 safe-top safe-bottom">
      <div className="w-full max-w-md bg-slate-950 border-2 border-red-500/75 rounded-2xl overflow-hidden shadow-2xl">
        <div className="bg-red-950/85 border-b border-red-500/40 px-5 py-3.5 flex items-center gap-3">
          <AlertTriangle className="w-6 h-6 text-red-300 shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-wider text-red-300">
              Peringatan Kendaraan Dinas
            </div>
            <h2 className="font-display text-xl font-bold text-white truncate">
              {vehicle.label}
            </h2>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-200 leading-relaxed">
            {reason === 'other_agency' ? (
              <>
                Kendaraan ini milik dinas{' '}
                <strong className="text-amber-300">
                  {ownerAgency?.name || 'instansi lain'}
                </strong>
                . Memakai kendaraan dinas instansi lain selalu dihitung sebagai{' '}
                <strong className="text-red-400">pencurian aset negara</strong> dan patroli
                polisi akan langsung mengejar Anda!
              </>
            ) : (
              <>
                Pangkat Anda saat ini (<strong className="text-white">{rankTitle}</strong>) belum
                mencapai <strong className="text-amber-300">Eselon IV (Kasubag III/c)</strong>.
                Staf belum berhak memakai kendaraan dinas — Anda hanya bisa membeli kendaraan
                pribadi di Showroom atau nekat <strong className="text-red-400">mencurinya</strong>.
              </>
            )}
          </p>

          <div className="p-3 rounded-xl bg-red-950/45 border border-red-500/35 text-xs text-red-200">
            Risiko mencuri: <strong>Buronan Polisi 2 Bintang</strong>, kejaran patroli, denda
            gaji &amp; ancaman sel tahanan Mapolres.
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={onSteal}
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs transition-colors"
            >
              Tetap Curi Kendaraan (Polisi Mengejar!)
            </button>
            <button
              type="button"
              onClick={onOpenShowroom}
              className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs transition-colors"
            >
              Beli Kendaraan Pribadi di Showroom
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs transition-colors"
            >
              Batal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ActivityModalProps {
  spot: ActivitySpot;
  profile: CharacterProfile;
  busy: boolean;
  fitnessTotal?: number;
  onFinishFishing: (fish: FishCatchDef) => Promise<void>;
  onFinishSport: (sport: SportActivityDef, perf: SportPerformance) => Promise<void>;
  onClose: () => void;
}

export function ActivityModal({
  spot,
  profile,
  busy,
  fitnessTotal = 0,
  onFinishFishing,
  onFinishSport,
  onClose,
}: ActivityModalProps) {
  const [casting, setCasting] = useState(false);
  const [lastCatch, setLastCatch] = useState<FishCatchDef | null>(null);
  const [activeSportId, setActiveSportId] = useState<string | null>(null);
  const [sportResult, setSportResult] = useState<{ sport: SportActivityDef; perf: SportPerformance } | null>(null);

  const activeSport = activeSportId
    ? SPORT_ACTIVITIES.find((s) => s.id === activeSportId) || null
    : null;

  const handleCompleteSport = async (sport: SportActivityDef, perf: SportPerformance) => {
    setActiveSportId(null);
    setSportResult({ sport, perf });
    await onFinishSport(sport, perf);
  };

  const handleCastLine = () => {
    if (casting || busy) return;
    setCasting(true);
    setLastCatch(null);
    window.setTimeout(async () => {
      const total = FISH_CATCHES.reduce((acc, f) => acc + f.weightChance, 0);
      let roll = Math.random() * total;
      let picked = FISH_CATCHES[0];
      for (const f of FISH_CATCHES) {
        roll -= f.weightChance;
        if (roll <= 0) {
          picked = f;
          break;
        }
      }
      setCasting(false);
      setLastCatch(picked);
      await onFinishFishing(picked);
    }, 1900);
  };

  return (
    <div className="fixed inset-0 z-40 bg-black/78 flex items-center justify-center p-2.5 sm:p-4 safe-top safe-bottom">
      <div className="w-full max-w-lg bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {spot.kind === 'fishing' ? (
              <Fish className="w-5 h-5 text-cyan-400 shrink-0" />
            ) : (
              <Dumbbell className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white truncate">
                {activeSport ? activeSport.name : spot.name}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {activeSport ? activeSport.miniGameLabel : spot.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 mobile-scroll chat-scroll p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-300 bg-slate-950/75 border border-white/10 rounded-xl px-3.5 py-2.5 tabular-nums">
            <span>
              Saldo: <strong className="font-mono text-amber-400">{formatRupiah(profile.cash)}</strong>
            </span>
            <span className="inline-flex items-center gap-3 font-mono">
              {spot.kind === 'sport' && (
                <span className="text-sky-300">Fit {fitnessTotal}</span>
              )}
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-yellow-400" />
                Energi {profile.energy}%
              </span>
            </span>
          </div>

          {spot.kind === 'fishing' ? (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-cyan-950/35 border border-cyan-500/35 text-center space-y-3">
                <div className="text-sm font-bold text-cyan-200">
                  {casting
                    ? 'Menunggu umpan disambar ikan...'
                    : lastCatch
                      ? `Dapat ${lastCatch.name} (${lastCatch.weightLabel})!`
                      : 'Siap melempar kail ke perairan Indramayu'}
                </div>
                {lastCatch && !casting && (
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-950/80 border border-amber-400/50 text-xs font-mono">
                    <span className="text-amber-300 font-bold">+{formatRupiah(lastCatch.price)}</span>
                    <span className="text-emerald-300">+{lastCatch.xp} XP</span>
                  </div>
                )}
                <button
                  type="button"
                  disabled={casting || busy}
                  onClick={handleCastLine}
                  className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-700 disabled:text-slate-300 text-slate-950 font-extrabold text-sm transition-colors"
                >
                  {casting ? 'Sedang Memancing...' : lastCatch ? 'Lempar Kail Lagi' : 'Lempar Kail'}
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-300">Daftar Hasil Tangkapan</div>
                <div className="grid grid-cols-1 gap-1.5">
                  {FISH_CATCHES.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/70 border border-white/10 text-xs"
                    >
                      <span className="text-slate-200 font-medium">
                        {f.name}{' '}
                        <span className="text-[10px] text-slate-400 uppercase">({f.rarity})</span>
                      </span>
                      <span className="font-mono text-amber-400 font-bold">
                        {formatRupiah(f.price)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : sportResult ? (
            <SportResultView
              sport={sportResult.sport}
              result={sportResult.perf}
              fitnessTotal={fitnessTotal}
              onPlayAgain={() => {
                const retryId = sportResult.sport.id;
                setSportResult(null);
                setActiveSportId(retryId);
              }}
              onPickOther={() => setSportResult(null)}
              onClose={onClose}
            />
          ) : activeSport ? (
            activeSport.gameType === 'jogging' ? (
              <JoggingMiniGame
                sport={activeSport}
                onComplete={(perf) => handleCompleteSport(activeSport, perf)}
                onCancel={() => setActiveSportId(null)}
              />
            ) : activeSport.gameType === 'pushup' ? (
              <PushupMiniGame
                sport={activeSport}
                onComplete={(perf) => handleCompleteSport(activeSport, perf)}
                onCancel={() => setActiveSportId(null)}
              />
            ) : (
              <RallyMiniGame
                sport={activeSport}
                onComplete={(perf) => handleCompleteSport(activeSport, perf)}
                onCancel={() => setActiveSportId(null)}
              />
            )
          ) : (
            <div className="space-y-2.5">
              <div className="text-xs text-slate-400">
                Pilih 1 olahraga untuk memainkan mini-game singkat &amp; memulihkan energi/kesehatan.
              </div>
              {SPORT_ACTIVITIES.map((s) => (
                <div
                  key={s.id}
                  className="p-3.5 rounded-xl border bg-slate-950/75 border-white/10 hover:border-emerald-400/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-sm text-white">
                      {s.name}{' '}
                      <span className="text-[11px] font-normal text-emerald-300">
                        · {s.miniGameLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">{s.subtitle}</p>
                    <div className="pt-1 flex flex-wrap items-center gap-2.5 text-[11px] font-mono tabular-nums">
                      <span className="text-emerald-300 font-semibold">Energi +{s.energyGain}%</span>
                      <span className="text-rose-300">Sehat +{s.healthBoost}%</span>
                      <span className="text-amber-300">+{formatRupiah(s.cashBonus)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setSportResult(null);
                      setActiveSportId(s.id);
                    }}
                    className="w-full sm:w-auto px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-300 text-slate-950 text-xs font-extrabold shrink-0 transition-colors"
                  >
                    Main
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

