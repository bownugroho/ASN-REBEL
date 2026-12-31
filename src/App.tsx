import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  createCharacterProfile,
  loadCharacterProfile,
  saveBankTransfer,
  saveCatchFish,
  saveMissionReward,
  saveP2pMoneyChange,
  saveP2pTradeSwap,
  saveSalaryAdjustment,
  saveSellFish,
  saveShopPurchase,
  signInWithGoogle,
  signOutAccount,
  updateCharacterAppearance,
} from './lib/firebase';
import {
  ABSEN_DAILY_PENALTY_TOTAL,
  ABSEN_FINE_AMOUNT,
  ABSEN_LATE_FINE_AMOUNT,
  APEL_FINE_AMOUNT,
  DEFAULT_ARREST_FINE,
  AGENCY_MAP,
  AGENCY_UNIFORMS,
  AgencyId,
  CharacterProfile,
  CrimeMissionDef,
  DAILY_MISSION_FINE_AMOUNT,
  FishCatchDef,
  formatRupiah,
  Gender,
  getGameClock,
  getRankByXp,
  HOUSING_MAP,
  HousingOption,
  isMallOutfit,
  MissionDef,
  type MoneyRequestPayload,
  type NetPlayer,
  NetVehicle,
  OriginType,
  SalarySlip,
  WORKDAYS_PER_PAYDAY,
  ShopId,
  ShopItem,
  ShowroomVehicle,
  SIDE_QUESTS,
  SideQuestDef,
  SportActivityDef,
  type TradeSessionPayload,
  UNIFORM_MAP,
  UniformStyle,
  WorldEventState,
  getRoleById,
  HIDDEN_SPA_INFO,
  HOSPITAL_SERVICES,
  KARAOKE_ROOMS,
  KARAOKE_SERVICES,
  NPC_PROPERTY_BUYERS,
  type OwnedPropertyRecord,
  PROPERTY_LISTINGS,
} from './shared/types';
import {
  canMoveTo,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type ActivitySpot,
  type HidingSpot,
  type NpcSpawn,
} from './shared/indramayuMap';
import {
  ActionKey,
  CameraMode,
  GraphicsQuality,
  Indramayu3DEngine,
  InteractionHint,
  StreetEventSnapshot,
} from './game/world3d';
import type { SportPerformance } from './components/SportMiniGames';
import { useMultiplayer } from './game/useMultiplayer';
import { gameAudio } from './lib/audio';
import { LoginScreen } from './components/LoginScreen';
import { CharacterCreator } from './components/CharacterCreator';
import { HudOverlays } from './components/HudOverlays';
import {
  ActivityModal,
  CareerModal,
  FullMapModal,
  HousingModal,
  JailModal,
  LeaderboardModal,
  MissionModal,
  NpcDialogModal,
  ShopModal,
  ShowroomModal,
  VehicleAccessModal,
} from './components/Modals';
import { MallVendorModal } from './components/MallVendorModal';
import { MallFloor2Modal, type Floor2OfferItem } from './components/MallFloor2Modal';
import type { MallVendorDef } from './game/mallInterior';
import type { MallF2ZoneDef } from './game/mallFloor2Interior';
import type { MppCounterDef } from './game/mppInterior';
import type { OfficeCoworkerDef, WorkplaceInteriorId } from './game/officeInterior';
import {
  AttendanceStationModal,
  BankBriModal,
  CoworkerDialogModal,
  FishMarketModal,
  MoneyRequestIncomingModal,
  MppCounterModal,
  PlayerInteractModal,
  RulesModal,
  TradeInviteModal,
  TradeWindowModal,
} from './components/GameModalsNew';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  HiddenVenueModal,
  HospitalModal,
  type KaraokeBookingPayload,
  KaraokeModal,
  MasjidActionBanner,
  PropertyModal,
  RoleSelectorModal,
} from './components/ExpansionModals';

type AppPhase = 'loading' | 'login' | 'create_character' | 'playing';
type ActiveModal =
  | null
  | 'missions'
  | 'career'
  | 'map'
  | 'leaderboard'
  | 'edit_character'
  | 'shop';

function AsnRebelApp() {
  const [phase, setPhase] = useState<AppPhase>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CharacterProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [shopBusy, setShopBusy] = useState(false);

  // Game HUD state
  const [district, setDistrict] = useState('Kota Indramayu');
  const [speedKmh, setSpeedKmh] = useState(0);
  const [vehicleLabel, setVehicleLabel] = useState<string | null>(null);
  const [interactionHint, setInteractionHint] = useState<InteractionHint | null>(null);
  const [interactionHints, setInteractionHints] = useState<InteractionHint[]>([]);
  const [activeMission, setActiveMission] = useState<MissionDef | null>(null);
  const [activeCrime, setActiveCrime] = useState<CrimeMissionDef | null>(null);
  const [activeSideQuest, setActiveSideQuest] = useState<SideQuestDef | null>(null);
  const [missionModalTab, setMissionModalTab] = useState<'instansi' | 'kriminal' | 'sidequest'>('instansi');
  const [npcDialog, setNpcDialog] = useState<NpcSpawn | null>(null);
  const [jailState, setJailState] = useState<{
    crimeTitle: string;
    remainingSec: number;
    fineAmount: number;
  } | null>(null);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [activeShopId, setActiveShopId] = useState<ShopId>('mall');
  const [activeMallVendor, setActiveMallVendor] = useState<MallVendorDef | null>(null);
  const [activeMallF2Zone, setActiveMallF2Zone] = useState<MallF2ZoneDef | null>(null);
  const [cinemaMovieTitle, setCinemaMovieTitle] = useState<string | null>(null);
  const [activeMppCounter, setActiveMppCounter] = useState<MppCounterDef | null>(null);
  const [attendanceWorkplaceId, setAttendanceWorkplaceId] = useState<WorkplaceInteriorId | null>(null);
  const [activeCoworker, setActiveCoworker] = useState<OfficeCoworkerDef | null>(null);
  const [activePlayerTarget, setActivePlayerTarget] = useState<NetPlayer | null>(null);
  const [incomingMoneyReq, setIncomingMoneyReq] = useState<MoneyRequestPayload | null>(null);
  const [incomingTradeInvite, setIncomingTradeInvite] = useState<{
    fromClientId: string;
    fromName: string;
    fromAgency: AgencyId;
  } | null>(null);
  const [activeTradeSession, setActiveTradeSession] = useState<TradeSessionPayload | null>(null);
  const [isSimTrade, setIsSimTrade] = useState(false);
  const [showBankBri, setShowBankBri] = useState(false);
  const [showFishMarket, setShowFishMarket] = useState(false);
  const [showRules, setShowRules] = useState(true);
  const [policeEscapeSecLeft, setPoliceEscapeSecLeft] = useState<number | null>(null);
  const [mallFading, setMallFading] = useState(false);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('gta');
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('medium');
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [chatFocused, setChatFocused] = useState(false);

  // Career, 3-Workday Payday Cycle, Day/Night Clock, Attendance & Events
  const workdaysRef = useRef(0);
  const workdayCountedDayRef = useRef(0);
  const paydayInFlightRef = useRef(false);
  const mallTransitioningRef = useRef(false);
  const [daySeconds, setDaySeconds] = useState(0);
  const [dailyState, setDailyState] = useState({
    dayNumber: 1,
    checkedIn: false,
    lateIn: false,
    checkedOut: false,
    dailyMissionDone: false,
    missedIn: false,
    missedOut: false,
    missedMission: false,
  });
  const remindedInDayRef = useRef(0);
  const remindedOutDayRef = useRef(0);
  const [housingModalId, setHousingModalId] = useState<string | null>(null);
  const [activityModalSpot, setActivityModalSpot] = useState<ActivitySpot | null>(null);
  const [stealPrompt, setStealPrompt] = useState<{
    vehicle: NetVehicle;
    reason: 'other_agency' | 'below_eselon4';
  } | null>(null);
  const [manualWantedLevel, setManualWantedLevel] = useState(0);
  const [waypoint, setWaypoint] = useState<{ x: number; y: number; label: string } | null>(null);
  const [minimapZoom, setMinimapZoom] = useState<1 | 2>(1);
  const [streetEvent, setStreetEvent] = useState<StreetEventSnapshot | null>(null);
  const [fitnessTotal, setFitnessTotal] = useState<number>(() => {
    try {
      return Math.max(0, Number(localStorage.getItem('asn_rebel_fitness_xp') || '0') || 0);
    } catch {
      return 0;
    }
  });
  const [selectedRoleId, setSelectedRoleId] = useState<string>(() => {
    try {
      return localStorage.getItem('asn_rebel_role_id') || '';
    } catch {
      return '';
    }
  });
  const [propertyOwners, setPropertyOwners] = useState<Record<string, OwnedPropertyRecord>>(() => {
    try {
      const raw = localStorage.getItem('asn_rebel_property_owners');
      return raw ? (JSON.parse(raw) as Record<string, OwnedPropertyRecord>) : {};
    } catch {
      return {};
    }
  });
  const [hasWudhu, setHasWudhu] = useState(false);
  const [showRoleSelector, setShowRoleSelector] = useState(false);
  const [activePropertyId, setActivePropertyId] = useState<string | null>(null);
  const [activeHospitalId, setActiveHospitalId] = useState<string | null>(null);
  const [activeKaraokeId, setActiveKaraokeId] = useState<string | null>(null);
  const [showHiddenVenue, setShowHiddenVenue] = useState(false);
  const [masjidBanner, setMasjidBanner] = useState<'wudhu' | 'sholat' | null>(null);
  const [salarySlips, setSalarySlips] = useState<SalarySlip[]>([]);
  const [, setEventTick] = useState(0);
  const apelAttendedRef = useRef(false);
  const lastEventKindRef = useRef<WorldEventState['kind']>('normal');
  const daySecondsRef = useRef(0);
  const lastClockTsRef = useRef(0);
  const lastClockFormattedRef = useRef('');
  const lastEventTickTsRef = useRef(0);
  const dailyStateRef = useRef(dailyState);
  dailyStateRef.current = dailyState;
  const gameClock = getGameClock(daySeconds);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Empty <div> container for Three.js WebGL renderer
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Indramayu3DEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const profileRef = useRef<CharacterProfile | null>(profile);
  profileRef.current = profile;

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current !== null) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const handleWorldEventUpdate = useCallback(
    (ev: WorldEventState) => {
      const prevKind = lastEventKindRef.current;
      lastEventKindRef.current = ev.kind;

      // If previous apel_pagi ended and player did not attend -> disciplinary fine
      if (prevKind === 'apel_pagi' && ev.kind !== 'apel_pagi' && !apelAttendedRef.current) {
        const cur = profileRef.current;
        if (cur) {
          const fine = APEL_FINE_AMOUNT;
          saveSalaryAdjustment({
            current: cur,
            netChange: -fine,
            deductionAdded: fine,
            isFine: true,
          })
            .then((updated) => {
              setProfile(updated);
              setSalarySlips((prev) => [
                {
                  id: `fine_${Date.now()}`,
                  timestamp: Date.now(),
                  rankTitle: getRankByXp(updated.xp).title,
                  baseSalary: 0,
                  allowance: 0,
                  deductionBpjs: 0,
                  fines: fine,
                  netPay: -fine,
                  note: 'Denda Tidak Apel Pagi',
                },
                ...prev.slice(0, 14),
              ]);
              showToast(`Terlewat Apel Pagi! Potongan disiplin ${formatRupiah(fine)}.`);
            })
            .catch(() => {});
        }
      }

      if (ev.kind === 'apel_pagi') {
        apelAttendedRef.current = false;
        showToast('Apel Pagi dimulai! Kunjungi kantor instansi Anda agar tidak didenda.');
      } else if (ev.kind === 'kerusuhan') {
        showToast('Waspada: Unjuk rasa ramai di depan Pendopo/Pemda!');
      } else if (ev.kind === 'banjir_rob') {
        showToast('Hujan & Banjir Rob melanda pesisir. Jalanan lebih licin.');
      } else if (ev.kind === 'festival_mangga') {
        showToast('Festival Mangga dimulai! Bonus hadiah misi +35%!');
      } else if (ev.kind === 'razia') {
        showToast('Razia gabungan berlangsung di koridor Jl. Jenderal Sudirman.');
      }
    },
    [showToast]
  );

  const mpClientIdRef = useRef('');

  const mp = useMultiplayer({
    enabled: phase === 'playing' && Boolean(profile),
    profile,
    engineRef,
    onNotice: showToast,
    onWorldEvent: handleWorldEventUpdate,
    onMoneyIncoming: (req) => {
      gameAudio.playChatPop();
      setIncomingMoneyReq(req);
    },
    onMoneyResolved: (ev) => {
      const cur = profileRef.current;
      if (!cur) return;
      const isRequester = ev.fromClientId === mpClientIdRef.current;
      if (!ev.accepted) {
        showToast(
          isRequester
            ? `${ev.toName} menolak permintaan uang ${formatRupiah(ev.amount)}.`
            : `Anda menolak permintaan uang dari ${ev.fromName}.`
        );
        return;
      }
      const delta = isRequester ? ev.amount : -ev.amount;
      saveP2pMoneyChange({ current: cur, delta })
        .then((updated) => {
          setProfile(updated);
          gameAudio.playMissionComplete();
          showToast(
            isRequester
              ? `${ev.toName} mengirim ${formatRupiah(ev.amount)}!`
              : `Berhasil mengirim ${formatRupiah(ev.amount)} ke ${ev.fromName}.`
          );
        })
        .catch(() => showToast('Gagal menyimpan transaksi uang.'));
    },
    onTradeInvited: (ev) => {
      gameAudio.playChatPop();
      setIncomingTradeInvite(ev);
    },
    onTradeState: (session) => {
      setIsSimTrade(false);
      setActiveTradeSession(session);
    },
    onTradeCancelled: (reason) => {
      setActiveTradeSession(null);
      setIsSimTrade(false);
      showToast(reason || 'Pertukaran barang dibatalkan.');
    },
    onTradeComplete: (ev) => {
      setActiveTradeSession(null);
      setIsSimTrade(false);
      const cur = profileRef.current;
      if (!cur) return;
      saveP2pTradeSwap({
        current: cur,
        giveIds: ev.givenItems,
        receiveIds: ev.receivedItems,
      })
        .then((updated) => {
          setProfile(updated);
          gameAudio.playMissionComplete();
          showToast(`Tukar barang dengan ${ev.partnerName} selesai!`);
        })
        .catch(() => showToast('Gagal menyimpan hasil pertukaran barang.'));
    },
  });
  mpClientIdRef.current = mp.myClientId;

  const worldEventRef = useRef<WorldEventState>(mp.worldEvent);
  worldEventRef.current = mp.worldEvent;

  // Firebase Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        setProfile(null);
        setPhase('login');
        return;
      }

      try {
        const existing = await loadCharacterProfile(nextUser.uid);
        if (existing) {
          setProfile(existing);
          setPhase('playing');
        } else {
          setProfile(null);
          setPhase('create_character');
        }
      } catch (err) {
        console.error('Failed loading character:', err);
        setAuthError('Gagal memuat profil karakter dari server.');
        setPhase('login');
      }
    });
    return () => unsub();
  }, []);

  // Mission completion callback (applies Festival Mangga +35% bonus)
  const handleMissionComplete = useCallback(
    async (mission: MissionDef) => {
      setActiveMission(null);
      setDailyState((prev) => ({ ...prev, dailyMissionDone: true }));
      gameAudio.playMissionComplete();

      const festivalBonus = worldEventRef.current.kind === 'festival_mangga';
      const cashReward = Math.min(
        600000,
        festivalBonus ? Math.round(mission.rewardCash * 1.35) : mission.rewardCash
      );

      showToast(
        festivalBonus
          ? `Misi selesai! +${formatRupiah(cashReward)} (Bonus Festival) · +${mission.rewardRebel} Rebel`
          : `Misi selesai! +${formatRupiah(cashReward)} · +${mission.rewardXp} XP`
      );
      mp.announceMissionComplete(mission.title, mission.agency);

      const current = profileRef.current;
      if (!current) return;
      const oldLevel = getRankByXp(current.xp).level;
      try {
        const updated = await saveMissionReward({
          current,
          rewardCash: cashReward,
          rewardXp: mission.rewardXp,
          rewardRebel: mission.rewardRebel,
          energyCost: mission.energyCost,
        });
        setProfile(updated);
        const newRank = getRankByXp(updated.xp);
        if (newRank.level > oldLevel) {
          showToast(`Naik Jabatan! Kini Anda ${newRank.title} (${newRank.golongan}).`);
        }
      } catch (err) {
        console.error('Failed saving reward:', err);
        showToast('Hadiah misi belum tersimpan ke cloud.');
      }
    },
    [mp, showToast]
  );

  // Crime mission completion callback
  const handleCrimeComplete = useCallback(
    async (crime: CrimeMissionDef) => {
      setActiveCrime(null);
      setManualWantedLevel(0);
      gameAudio.playMissionComplete();
      showToast(
        `Aksi berhasil! +${formatRupiah(crime.rewardCash)} · +${crime.rewardRebel} Rebel (Polisi mundur)`
      );
      mp.announceMissionComplete(`Aksi Gelap: ${crime.title}`, profileRef.current?.agency || 'pemda');

      const current = profileRef.current;
      if (!current) return;
      const oldLevel = getRankByXp(current.xp).level;
      try {
        const updated = await saveMissionReward({
          current,
          rewardCash: Math.min(600000, crime.rewardCash),
          rewardXp: Math.min(1200, crime.rewardXp),
          rewardRebel: Math.min(500, crime.rewardRebel),
          energyCost: crime.energyCost,
        });
        setProfile(updated);
        const newRank = getRankByXp(updated.xp);
        if (newRank.level > oldLevel) {
          showToast(`Naik Jabatan! Kini Anda ${newRank.title} (${newRank.golongan}).`);
        }
      } catch {
        showToast('Hadiah misi gelap belum tersimpan ke cloud.');
      }
    },
    [mp, showToast]
  );

  // Side Quest completion callback
  const handleSideQuestComplete = useCallback(
    async (quest: SideQuestDef) => {
      setActiveSideQuest(null);
      gameAudio.playMissionComplete();
      showToast(`Side Quest selesai! Terima kasih dari ${quest.giverName}: +${formatRupiah(quest.rewardCash)}`);

      const current = profileRef.current;
      if (!current) return;
      try {
        const updated = await saveMissionReward({
          current,
          rewardCash: Math.min(600000, quest.rewardCash),
          rewardXp: Math.min(1200, quest.rewardXp),
          rewardRebel: Math.min(500, quest.rewardRebel),
          energyCost: quest.energyCost,
        });
        setProfile(updated);
      } catch {
        showToast('Hadiah side quest belum tersimpan.');
      }
    },
    [showToast]
  );

  // Caught by police -> Fine + Jail countdown modal + Respawn at Mapolres
  const handleBusted = useCallback(
    async (crime: CrimeMissionDef | null) => {
      const fine = crime?.fineAmount ?? DEFAULT_ARREST_FINE;
      const jailSeconds = crime?.jailSeconds ?? 10;
      const title = crime?.title ?? 'Pelanggaran Hukum Jalanan';

      setActiveCrime(null);
      setManualWantedLevel(0);
      setStealPrompt(null);
      setModal(null);
      setNpcDialog(null);
      setHousingModalId(null);
      setJailState({ crimeTitle: title, remainingSec: jailSeconds, fineAmount: fine });
      engineRef.current?.respawnAtPoliceStation();
      showToast(`TERTANGKAP! Denda ${formatRupiah(fine)} · Masuk sel tahanan ${jailSeconds} detik.`);

      const cur = profileRef.current;
      if (!cur) return;
      try {
        const updated = await saveSalaryAdjustment({
          current: cur,
          netChange: -fine,
          deductionAdded: fine,
          isFine: true,
        });
        setProfile(updated);
        setSalarySlips((prev) => [
          {
            id: `jail_${Date.now()}`,
            timestamp: Date.now(),
            rankTitle: getRankByXp(updated.xp).title,
            baseSalary: 0,
            allowance: 0,
            deductionBpjs: 0,
            fines: fine,
            netPay: -fine,
            note: `Denda Tahanan · ${title}`,
          },
          ...prev.slice(0, 14),
        ]);
      } catch {
        // Non-blocking
      }
    },
    [showToast]
  );

  // Street NPC interaction -> opens dialog modal (with side quest + buy/tip option)
  const handleNpcInteract = useCallback((npc: NpcSpawn) => {
    setNpcDialog(npc);
  }, []);

  const handleNpcQuickBuy = useCallback(
    async (npc: NpcSpawn) => {
      const cur = profileRef.current;
      if (!cur || !npc.price || shopBusy) return;
      if (cur.cash < npc.price) {
        showToast(`${npc.name}: Uang Anda kurang (${formatRupiah(npc.price)}).`);
        return;
      }
      setShopBusy(true);
      try {
        if (npc.role === 'pedagang') {
          const updated = await saveShopPurchase({
            current: cur,
            cost: npc.price,
            energyGain: 35,
          });
          setProfile(updated);
          gameAudio.playMissionComplete();
          showToast(`Beli dari ${npc.name}: Energi +35% (${formatRupiah(npc.price)})`);
        } else if (npc.role === 'pengamen') {
          const updated = await saveShopPurchase({
            current: cur,
            cost: npc.price,
            rebelGain: 20,
          });
          setProfile(updated);
          gameAudio.playChatPop();
          showToast(`Memberi tips ke ${npc.name}: +20 Reputasi Rebel!`);
        }
      } catch {
        showToast('Transaksi gagal.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  // Attendance (absen pagi target 07:30 [07:00-07:45] / absen pulang 16:00 [16:00-20:30]) at own agency office
  const handleAttendance = useCallback(
    (mode: 'in' | 'out') => {
      const cur = profileRef.current;
      if (!cur) return;
      const ag = AGENCY_MAP[cur.agency] || AGENCY_MAP.pemda;
      const clock = getGameClock(daySecondsRef.current);
      if (mode === 'in') {
        if (dailyStateRef.current.checkedIn) return;
        const isLate = clock.hourFloat > 7.5; // lewat 07:30 -> Terlambat
        dailyStateRef.current = { ...dailyStateRef.current, checkedIn: true, lateIn: isLate };
        setDailyState((prev) => ({ ...prev, checkedIn: true, lateIn: isLate }));
        if (isLate) {
          const lateFine = ABSEN_LATE_FINE_AMOUNT;
          showToast(`Absen Masuk ${ag.shortName} TERLAMBAT (${clock.formatted})! Potongan ${formatRupiah(lateFine)}.`);
          saveSalaryAdjustment({
            current: cur,
            netChange: -lateFine,
            deductionAdded: lateFine,
            isFine: true,
          })
            .then((updated) => {
              setProfile(updated);
              setSalarySlips((prev) => [
                {
                  id: `late_${Date.now()}`,
                  timestamp: Date.now(),
                  rankTitle: getRankByXp(updated.xp).title,
                  baseSalary: 0,
                  allowance: 0,
                  deductionBpjs: 0,
                  fines: lateFine,
                  netPay: -lateFine,
                  note: `Potongan Terlambat Absen (${clock.formatted})`,
                },
                ...prev.slice(0, 14),
              ]);
            })
            .catch(() => {});
        } else {
          gameAudio.playMissionComplete();
          showToast(`Absen Pagi tepat waktu di ${ag.shortName}! Bonus +${formatRupiah(25000)}.`);
          saveSalaryAdjustment({
            current: cur,
            netChange: 25000,
            deductionAdded: 0,
            isFine: false,
          })
            .then((updated) => setProfile(updated))
            .catch(() => {});
        }
        return;
      }

      if (dailyStateRef.current.checkedOut) return;
      dailyStateRef.current = { ...dailyStateRef.current, checkedOut: true };
      setDailyState((prev) => ({ ...prev, checkedOut: true }));
      gameAudio.playMissionComplete();

      const completedBothToday =
        dailyStateRef.current.checkedIn && workdayCountedDayRef.current !== clock.dayNumber;
      const curWorkdays = Math.min(3, Math.max(0, Number(cur.workdaysCompleted ?? workdaysRef.current ?? 0)));

      if (completedBothToday && !paydayInFlightRef.current) {
        workdayCountedDayRef.current = clock.dayNumber;
        const nextDays = curWorkdays + 1;

        if (nextDays >= WORKDAYS_PER_PAYDAY) {
          // Trigger full ASN salary payout on completing 3rd workday, then reset counter to 0/3!
          paydayInFlightRef.current = true;
          const rank = getRankByXp(cur.xp);
          const housing = HOUSING_MAP[cur.housingId];
          const kostRent = cur.origin === 'luar_kota' ? housing?.monthlyRent || 0 : 0;
          const totalDeduction = rank.deductionBpjs + kostRent;
          const netPay = rank.baseSalary + rank.allowance - totalDeduction + 25000;
          workdaysRef.current = 0;
          saveSalaryAdjustment({
            current: cur,
            netChange: netPay,
            deductionAdded: totalDeduction,
            isFine: false,
            energyGain: 15,
            workdaysCompleted: 0,
          })
            .then((updated) => {
              setProfile(updated);
              setSalarySlips((slips) => [
                {
                  id: `pay_${Date.now()}`,
                  timestamp: Date.now(),
                  rankTitle: rank.title,
                  baseSalary: rank.baseSalary,
                  allowance: rank.allowance,
                  deductionBpjs: rank.deductionBpjs,
                  fines: kostRent,
                  netPay,
                  note:
                    kostRent > 0
                      ? `Gajian 3 Hari Kerja ${rank.golongan} · Sewa ${housing?.name || 'Kost'}`
                      : `Gajian 3 Hari Kerja · ${rank.golongan}`,
                },
                ...slips.slice(0, 14),
              ]);
              showToast(
                `Hari Kerja 3/3 selesai! Gajian ${rank.golongan} cair +${formatRupiah(netPay)}`
              );
            })
            .catch(() => {})
            .finally(() => {
              paydayInFlightRef.current = false;
            });
          return;
        }

        workdaysRef.current = nextDays;
        showToast(
          `Absen Pulang (${clock.formatted}) · Hari Kerja: ${nextDays}/${WORKDAYS_PER_PAYDAY}! +${formatRupiah(25000)}`
        );
        saveSalaryAdjustment({
          current: cur,
          netChange: 25000,
          deductionAdded: 0,
          isFine: false,
          workdaysCompleted: nextDays,
        })
          .then((updated) => setProfile(updated))
          .catch(() => {});
        return;
      }

      showToast(`Absen Pulang (${clock.formatted}) di ${ag.shortName} berhasil! Bonus +${formatRupiah(25000)}.`);
      saveSalaryAdjustment({
        current: cur,
        netChange: 25000,
        deductionAdded: 0,
        isFine: false,
      })
        .then((updated) => setProfile(updated))
        .catch(() => {});
    },
    [showToast]
  );

  // Housing rest & Kost upgrade/move handlers
  const handleRestAtHousing = useCallback(
    async (housing: HousingOption) => {
      const cur = profileRef.current;
      if (!cur || shopBusy) return;
      setShopBusy(true);
      try {
        const updated = await saveShopPurchase({
          current: cur,
          cost: 0,
          energyGain: housing.energyRestore,
          rebelGain: housing.rebelBonus,
        });
        setProfile(updated);
        gameAudio.playMissionComplete();
        showToast(
          `Istirahat di ${housing.name}: Energi +${housing.energyRestore}%${
            housing.rebelBonus > 0 ? ` · +${housing.rebelBonus} Rebel` : ''
          }`
        );
        setHousingModalId(null);
      } catch {
        showToast('Gagal menyimpan status istirahat.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleSelectKost = useCallback(
    async (housing: HousingOption) => {
      const cur = profileRef.current;
      if (!cur || shopBusy) return;
      if (cur.cash < housing.upgradeCost) {
        showToast(`Saldo kurang untuk deposit ${formatRupiah(housing.upgradeCost)}.`);
        return;
      }
      setShopBusy(true);
      try {
        const updated = await saveShopPurchase({
          current: cur,
          cost: housing.upgradeCost,
          housingId: housing.id,
        });
        setProfile(updated);
        gameAudio.playMissionComplete();
        showToast(`Berhasil pindah ke ${housing.name}!`);
      } catch {
        showToast('Gagal memindahkan hunian.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleConfirmStealVehicle = useCallback(() => {
    if (!stealPrompt) return;
    const { vehicle, reason } = stealPrompt;
    setStealPrompt(null);
    setManualWantedLevel(2);
    mp.requestEnterVehicle(vehicle.id);
    engineRef.current?.spawnPoliceChase(2);
    gameAudio.playMissionStart();
    showToast(
      reason === 'other_agency'
        ? `Mencuri kendaraan dinas instansi lain (${vehicle.label})! Polisi mengejar!`
        : `Mencuri kendaraan dinas tanpa izin Eselon IV! Polisi mengejar!`
    );
    mp.sendChat(`[PERINGATAN] Mencuri ${vehicle.label}!`);
  }, [stealPrompt, mp, showToast]);

  const handleHideFromPolice = useCallback(
    (spot: HidingSpot) => {
      const hadHeat = manualWantedLevel > 0 || Boolean(activeCrime);
      setManualWantedLevel(0);
      engineRef.current?.clearPolice();
      if (hadHeat) {
        gameAudio.playChatPop();
        showToast(`Berhasil bersembunyi di ${spot.name}! Polisi kehilangan jejak.`);
      } else {
        showToast(`Anda beristirahat sejenak di ${spot.name} (${spot.district}).`);
      }
    },
    [manualWantedLevel, activeCrime, showToast]
  );

  const handleFinishFishing = useCallback(
    async (fish: FishCatchDef) => {
      const cur = profileRef.current;
      if (!cur || shopBusy) return;
      setShopBusy(true);
      try {
        const updated = await saveCatchFish({
          current: cur,
          fish,
          energyCost: 6,
        });
        setProfile(updated);
        gameAudio.playMissionComplete();
        showToast(
          `Dapat ${fish.name} (+${fish.xp} XP)! Jual ke Pasar Ikan Karangsong (${updated.fishIds.length}/30).`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal menyimpan hasil pancing.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleBankTransfer = useCallback(
    async (amount: number, direction: 'deposit' | 'withdraw') => {
      const cur = profileRef.current;
      if (!cur || shopBusy) return;
      setShopBusy(true);
      try {
        const updated = await saveBankTransfer({ current: cur, amount, direction });
        setProfile(updated);
        gameAudio.playChatPop();
        showToast(
          direction === 'deposit'
            ? `Setor ${formatRupiah(amount)} ke Bank BRI berhasil! Saldo bank aman.`
            : `Tarik tunai ${formatRupiah(amount)} dari Bank BRI berhasil!`
        );
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleSellFish = useCallback(
    async (fishId: string | 'all', payout: number, remainingIds: string[]) => {
      const cur = profileRef.current;
      if (!cur || shopBusy) return;
      setShopBusy(true);
      try {
        const updated = await saveSellFish({
          current: cur,
          fishIdsRemaining: remainingIds,
          payout,
        });
        setProfile(updated);
        gameAudio.playMissionComplete();
        showToast(
          fishId === 'all'
            ? `Semua ikan terjual di Pasar Ikan Karangsong! +${formatRupiah(payout)}`
            : `Ikan terjual ke Bu Karsini! +${formatRupiah(payout)}`
        );
      } catch {
        showToast('Gagal menjual ikan.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleProcessMppCounter = useCallback(
    async (counter: MppCounterDef) => {
      const cur = profileRef.current;
      if (!cur || shopBusy) return;
      setShopBusy(true);
      try {
        const updated =
          counter.fee > 0
            ? await saveShopPurchase({ current: cur, cost: counter.fee })
            : cur;
        setProfile(updated);
        gameAudio.playMissionComplete();
        showToast(`${counter.docTitle} selesai diterbitkan di ${counter.name}!`);
        setActiveMppCounter(null);
      } catch {
        showToast('Saldo tidak cukup untuk biaya PNBP.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleFinishSport = useCallback(
    async (sport: SportActivityDef, perf: SportPerformance) => {
      const cur = profileRef.current;
      if (!cur || shopBusy) return;
      setShopBusy(true);
      try {
        const updated = await saveSalaryAdjustment({
          current: cur,
          netChange: perf.bonusCash,
          deductionAdded: 0,
          isFine: false,
          energyGain: perf.energyGain,
        });
        setProfile(updated);
        setFitnessTotal((prev) => {
          const next = prev + perf.fitnessXp;
          try {
            localStorage.setItem('asn_rebel_fitness_xp', String(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
        gameAudio.playMissionComplete();
        showToast(
          `${sport.name} (${perf.rating})! Energi +${perf.energyGain}% · Sehat +${perf.healthBoost}% · +${formatRupiah(perf.bonusCash)}`
        );
      } catch {
        showToast('Gagal menyimpan hasil olahraga.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleCatchThief = useCallback(
    async (rewardCash: number, rewardXp: number, rewardRebel: number) => {
      const cur = profileRef.current;
      if (!cur) return;
      try {
        const updated = await saveMissionReward({
          current: cur,
          rewardCash,
          rewardXp,
          rewardRebel,
          energyCost: 0,
        });
        setProfile(updated);
        gameAudio.playMissionComplete();
        showToast(
          `Mantap! Copet tertangkap! Hadiah +${formatRupiah(rewardCash)} · +${rewardXp} XP · +${rewardRebel} Reputasi`
        );
      } catch {
        showToast(`Copet berhasil diamankan! (+${formatRupiah(rewardCash)})`);
      }
    },
    [showToast]
  );

  // Sync property owners to 3D signboard textures + localStorage
  useEffect(() => {
    try {
      localStorage.setItem('asn_rebel_property_owners', JSON.stringify(propertyOwners));
    } catch {
      // ignore storage errors
    }
    engineRef.current?.updatePropertyOwners(propertyOwners);
  }, [propertyOwners]);

  // Simulate NPC buyers occasionally purchasing unowned land/houses in solo play
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setPropertyOwners((prev) => {
        const unowned = PROPERTY_LISTINGS.filter((p) => !prev[p.id]);
        if (unowned.length <= 2) return prev; // always leave at least 2 open for player!
        const target = unowned[Math.floor(Math.random() * unowned.length)];
        const buyer = NPC_PROPERTY_BUYERS[Math.floor(Math.random() * NPC_PROPERTY_BUYERS.length)];
        showToast(`Info Properti: ${buyer} baru saja membeli ${target.name}!`);
        return {
          ...prev,
          [target.id]: { ownerName: buyer, isPlayer: false, boughtAt: Date.now() },
        };
      });
    }, 150000);
    return () => window.clearInterval(timer);
  }, [phase, showToast]);

  const handleBuyProperty = useCallback(
    async (propertyId: string) => {
      const cur = profileRef.current;
      const prop = PROPERTY_LISTINGS.find((p) => p.id === propertyId);
      if (!cur || !prop || propertyOwners[propertyId] || cur.cash < prop.price || shopBusy) return;
      setShopBusy(true);
      try {
        const updated = await saveShopPurchase({
          current: cur,
          cost: prop.price,
        });
        setProfile(updated);
        setPropertyOwners((prev) => ({
          ...prev,
          [propertyId]: { ownerName: cur.name, isPlayer: true, boughtAt: Date.now() },
        }));
        gameAudio.playMissionComplete();
        showToast(`Selamat! Anda resmi memiliki ${prop.name}!`);
      } catch {
        showToast('Gagal menyimpan pembelian properti.');
      } finally {
        setShopBusy(false);
      }
    },
    [propertyOwners, shopBusy, showToast]
  );

  const handleRestAtProperty = useCallback(
    async (propertyId: string) => {
      const cur = profileRef.current;
      const prop = PROPERTY_LISTINGS.find((p) => p.id === propertyId);
      if (!cur || !prop || shopBusy) return;
      setShopBusy(true);
      try {
        const nextEnergy = Math.min(100, Math.max(cur.energy, prop.energyRestore));
        const updated = await saveSalaryAdjustment({
          current: cur,
          netChange: 0,
          deductionAdded: 0,
          energyGain: Math.max(0, nextEnergy - cur.energy),
        });
        setProfile(updated);
        setActivePropertyId(null);
        showToast(`Istirahat nyaman di ${prop.name}. Energi pulih menjadi ${nextEnergy}%!`);
      } catch {
        showToast('Energi dipulihkan sementara.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleHospitalHeal = useCallback(
    async (hospitalId: string) => {
      const cur = profileRef.current;
      const hosp = HOSPITAL_SERVICES[hospitalId];
      if (!cur || !hosp || cur.cash < hosp.fee || shopBusy) return;
      setShopBusy(true);
      try {
        const nextEnergy = Math.min(100, Math.max(cur.energy, hosp.energyRestore));
        const updated = await saveShopPurchase({
          current: cur,
          cost: hosp.fee,
          energyGain: Math.max(0, nextEnergy - cur.energy),
        });
        setProfile(updated);
        setActiveHospitalId(null);
        gameAudio.playMissionComplete();
        showToast(`Pemeriksaan selesai di ${hosp.shortLabel}! Stamina pulih ${nextEnergy}%.`);
      } catch {
        showToast('Gagal menyimpan biaya rumah sakit.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleKaraokeBook = useCallback(
    async (karaokeId: string, booking: KaraokeBookingPayload) => {
      const cur = profileRef.current;
      const kar = KARAOKE_SERVICES[karaokeId];
      if (!cur || !kar || cur.cash < booking.totalCost || shopBusy) return;
      const roomDef = KARAOKE_ROOMS.find((r) => r.id === booking.roomId);
      setShopBusy(true);
      try {
        const updated = await saveShopPurchase({
          current: cur,
          cost: booking.totalCost,
          energyGain: booking.energyRestore,
          rebelGain: booking.rebelGain,
        });
        setProfile(updated);
        engineRef.current?.syncEnergy(updated.energy);
        engineRef.current?.applyKaraokeBooking({
          roomId: booking.roomId,
          drinks: booking.drinks,
          withLc: booking.withLc,
        });
        setActiveKaraokeId(null);
        gameAudio.playMissionComplete();
        const extra = [
          booking.drinks.length > 0 ? `${booking.drinks.length} paket minum/snack di meja` : '',
          booking.withLc ? 'ditemani LC' : '',
        ]
          .filter(Boolean)
          .join(' & ');
        showToast(
          `${roomDef?.name || 'Room'} siap di ${kar.name}${extra ? ` (${extra})` : ''}! Tagihan ${formatRupiah(booking.totalCost)} · Energi +${booking.energyRestore}%.`
        );
      } catch {
        showToast('Gagal memproses booking karaoke.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleHiddenVenueVisit = useCallback(async () => {
    const cur = profileRef.current;
    if (!cur || cur.cash < HIDDEN_SPA_INFO.fee || shopBusy) return;
    setShopBusy(true);
    try {
      const caught = Math.random() < HIDDEN_SPA_INFO.riskChance;
      const updated = await saveShopPurchase({
        current: cur,
        cost: HIDDEN_SPA_INFO.fee,
        energyGain: HIDDEN_SPA_INFO.energyRestore,
        rebelGain: HIDDEN_SPA_INFO.rebelGain,
      });
      setProfile(updated);
      setShowHiddenVenue(false);
      if (caught) {
        setManualWantedLevel((w) => Math.max(w, 1));
        showToast('Waduh! Ada razia mendadak di gang sepi! Cepat kabur sebelum dicek Satpol/Polisi!');
      } else {
        showToast(`Seger banget! Badan enteng (+${HIDDEN_SPA_INFO.energyRestore}% Energi, +${HIDDEN_SPA_INFO.rebelGain} Rebel).`);
      }
    } catch {
      showToast('Gagal memproses layanan rahasia.');
    } finally {
      setShopBusy(false);
    }
  }, [shopBusy, showToast]);

  const handleMasjidWudhu = useCallback(() => {
    setHasWudhu(true);
    setMasjidBanner('wudhu');
    engineRef.current?.triggerWudhuVisual();
    gameAudio.playChatPop();
    window.setTimeout(() => {
      setMasjidBanner((b) => (b === 'wudhu' ? null : b));
      showToast('Wudhu selesai! Siap menunaikan Sholat di shaf depan.');
    }, 2400);
  }, [showToast]);

  const handleMasjidSholat = useCallback(async () => {
    const cur = profileRef.current;
    if (!cur) return;
    setMasjidBanner('sholat');
    engineRef.current?.triggerPrayerVisual();
    const bonusEnergy = hasWudhu ? 45 : 30;
    const bonusXp = hasWudhu ? 40 : 25;
    setHasWudhu(false);
    setManualWantedLevel((w) => Math.max(0, w - 1));
    window.setTimeout(async () => {
      setMasjidBanner((b) => (b === 'sholat' ? null : b));
      try {
        const updated = await saveSalaryAdjustment({
          current: cur,
          netChange: 0,
          deductionAdded: 0,
          energyGain: bonusEnergy,
        });
        setProfile(updated);
        showToast(`Sholat selesai. Hati tenang, energi +${bonusEnergy}% (+${bonusXp} kedamaian), ketegangan berkurang.`);
      } catch {
        showToast(`Sholat selesai. Hati tenang & ketegangan berkurang.`);
      }
    }, 3200);
  }, [hasWudhu, showToast]);

  // Stable refs for 3D engine callbacks
  const cbRefs = useRef({
    syncMove: mp.syncMove,
    requestEnterVehicle: mp.requestEnterVehicle,
    exitVehicle: mp.exitVehicle,
    sendHorn: mp.sendHorn,
    handleMissionComplete,
    handleCrimeComplete,
    handleSideQuestComplete,
    handleBusted,
    handleNpcInteract,
    handleAttendance,
    handleHideFromPolice,
    handleCatchThief,
    handleMasjidWudhu,
    handleMasjidSholat,
  });
  cbRefs.current = {
    syncMove: mp.syncMove,
    requestEnterVehicle: mp.requestEnterVehicle,
    exitVehicle: mp.exitVehicle,
    sendHorn: mp.sendHorn,
    handleMissionComplete,
    handleCrimeComplete,
    handleSideQuestComplete,
    handleBusted,
    handleNpcInteract,
    handleAttendance,
    handleHideFromPolice,
    handleCatchThief,
    handleMasjidWudhu,
    handleMasjidSholat,
  };

  // Boot Three.js 3D Engine when entering PLAYING phase
  useEffect(() => {
    if (phase !== 'playing' || !profile || !mountRef.current) return;
    setEngineError(null);

    let engine: Indramayu3DEngine;
    try {
      engine = new Indramayu3DEngine(mountRef.current, profile, {
      onMoveSync: (p) => cbRefs.current.syncMove(p),
      onRequestEnterVehicle: (vid) => cbRefs.current.requestEnterVehicle(vid),
      onExitVehicle: (vid, x, y, ang) => cbRefs.current.exitVehicle(vid, x, y, ang),
      onHorn: (vid) => cbRefs.current.sendHorn(vid),
      onMissionComplete: (m) => cbRefs.current.handleMissionComplete(m),
      onCrimeComplete: (c) => cbRefs.current.handleCrimeComplete(c),
      onSideQuestComplete: (sq) => cbRefs.current.handleSideQuestComplete(sq),
      onBusted: (c) => cbRefs.current.handleBusted(c),
      onEscapePolice: () => {
        setManualWantedLevel(0);
        setActiveCrime(null);
        gameAudio.playChatPop();
        showToast('Berhasil lolos dari kejaran polisi!');
      },
      onDistrictChange: setDistrict,
      onInteractionChange: (h) => setInteractionHint(h),
      onInteractionsChange: (hints) => setInteractionHints(hints),
      onSpeedChange: (kmh, label) => {
        setSpeedKmh(kmh);
        setVehicleLabel(label);
      },
      onOpenMissionBoard: () => {
        setMissionModalTab('instansi');
        setModal('missions');
      },
      onOpenShop: (sid) => {
        setActiveShopId(sid);
        setModal('shop');
      },
      onOpenHousing: (hid) => {
        setHousingModalId(hid);
      },
      onAttendance: (mode) => cbRefs.current.handleAttendance(mode),
      onAttemptStealVehicle: (veh, reason) => {
        setStealPrompt({ vehicle: veh, reason });
      },
      onWaypointArrived: (label) => {
        setWaypoint(null);
        gameAudio.playMissionComplete();
        showToast(`Tiba di tujuan: ${label}`);
      },
      onHideFromPolice: (spot) => cbRefs.current.handleHideFromPolice(spot),
      onOpenActivity: (spot) => setActivityModalSpot(spot),
      onNpcInteract: (npc) => cbRefs.current.handleNpcInteract(npc),
      onOpenMallVendor: (vendor) => {
        setActiveMallVendor(vendor);
      },
      onMallTransition: (entering) => {
        if (mallTransitioningRef.current) return;
        mallTransitioningRef.current = true;
        setActiveMallVendor(null);
        setMallFading(true);
        window.setTimeout(() => {
          if (entering) {
            engineRef.current?.enterMall();
            showToast('Selamat datang di Mall Indramayu! [F] Bicara/Beli · [E] Keluar.');
          } else {
            engineRef.current?.exitMall();
            showToast('Kembali ke jalanan Kota Indramayu.');
          }
          window.setTimeout(() => {
            setMallFading(false);
            mallTransitioningRef.current = false;
          }, 220);
        }, 220);
      },
      onMallFloorTransition: (toFloor) => {
        if (mallTransitioningRef.current) return;
        mallTransitioningRef.current = true;
        setActiveMallVendor(null);
        setActiveMallF2Zone(null);
        setMallFading(true);
        window.setTimeout(() => {
          if (toFloor === 2) {
            engineRef.current?.enterMallF2();
            showToast('Lantai 2: Cinema XXI · Gramedia · Matahari · Foodcourt!');
          } else {
            engineRef.current?.exitMallF2ToGround();
            showToast('Kembali ke Lantai 1 Mall Indramayu.');
          }
          window.setTimeout(() => {
            setMallFading(false);
            mallTransitioningRef.current = false;
          }, 220);
        }, 220);
      },
      onOpenMallF2Zone: (zone) => {
        setActiveMallF2Zone(zone);
      },
      onOpenMppCounter: (counter) => {
        setActiveMppCounter(counter);
      },
      onMppTransition: (entering) => {
        if (mallTransitioningRef.current) return;
        mallTransitioningRef.current = true;
        setActiveMppCounter(null);
        setMallFading(true);
        window.setTimeout(() => {
          if (entering) {
            engineRef.current?.enterMpp();
            showToast('Mall Pelayanan Publik: [F] Layanan KTP/SIM/NPWP · [E] Keluar.');
          } else {
            engineRef.current?.exitMpp();
            showToast('Kembali ke luar Mall Pelayanan Publik.');
          }
          window.setTimeout(() => {
            setMallFading(false);
            mallTransitioningRef.current = false;
          }, 220);
        }, 220);
      },
      onOpenBankBri: () => {
        setShowBankBri(true);
      },
      onOpenFishMarket: () => {
        setShowFishMarket(true);
      },
      onOfficeTransition: (entering, workplaceId) => {
        if (mallTransitioningRef.current) return;
        mallTransitioningRef.current = true;
        setActiveCoworker(null);
        setAttendanceWorkplaceId(null);
        setMallFading(true);
        window.setTimeout(() => {
          if (entering && workplaceId) {
            engineRef.current?.enterOffice(workplaceId);
            const label = workplaceId === 'bank' ? 'Bank BRI Indramayu' : AGENCY_MAP[workplaceId].name;
            showToast(`Masuk ${label}: [F] Rekan / Absen · [E] Keluar.`);
          } else {
            engineRef.current?.exitOffice();
            showToast('Kembali ke jalanan Kota Indramayu.');
          }
          window.setTimeout(() => {
            setMallFading(false);
            mallTransitioningRef.current = false;
          }, 220);
        }, 220);
      },
      onOpenCoworker: (coworker) => {
        setActiveCoworker(coworker);
      },
      onOpenAttendanceStation: (workplaceId) => {
        setAttendanceWorkplaceId(workplaceId);
      },
      onOpenPlayerInteract: (target) => {
        setActivePlayerTarget(target);
      },
      onPoliceEscapeProgress: (secLeft) => {
        setPoliceEscapeSecLeft(secLeft);
      },
      onCatchThief: (cash, xp, rebel) => cbRefs.current.handleCatchThief(cash, xp, rebel),
      onStreetEventChange: (ev) => setStreetEvent(ev),
      onMinimarketTransition: (entering, brand, name) => {
        if (mallTransitioningRef.current) return;
        mallTransitioningRef.current = true;
        setMallFading(true);
        window.setTimeout(() => {
          if (entering && brand) {
            engineRef.current?.enterMinimarket(brand, name || brand.toUpperCase());
            showToast(`Masuk ${name || brand}: [F] Meja Kasir · [E] Keluar.`);
          } else {
            engineRef.current?.exitMinimarket();
            showToast('Kembali keluar minimarket.');
          }
          window.setTimeout(() => {
            setMallFading(false);
            mallTransitioningRef.current = false;
          }, 220);
        }, 200);
      },
      onMasjidTransition: (entering, name) => {
        if (mallTransitioningRef.current) return;
        mallTransitioningRef.current = true;
        setMallFading(true);
        window.setTimeout(() => {
          if (entering) {
            engineRef.current?.enterMasjid(name || 'Masjid Indramayu');
            showToast(`Masuk ${name || 'Masjid'}: [F] Wudhu & Sholat · [E] Keluar.`);
          } else {
            engineRef.current?.exitMasjid();
            showToast('Assalamualaikum, keluar dari masjid.');
          }
          window.setTimeout(() => {
            setMallFading(false);
            mallTransitioningRef.current = false;
          }, 200);
        }, 200);
      },
      onMasjidWudhu: () => cbRefs.current.handleMasjidWudhu(),
      onMasjidSholat: () => cbRefs.current.handleMasjidSholat(),
      onOpenProperty: (id) => setActivePropertyId(id),
      onOpenHospital: (id) => setActiveHospitalId(id),
      onOpenKaraoke: (id) => setActiveKaraokeId(id),
      onKaraokeTransition: (entering, karaokeId, name) => {
        if (mallTransitioningRef.current) return;
        mallTransitioningRef.current = true;
        setMallFading(true);
        window.setTimeout(() => {
          if (entering) {
            engineRef.current?.enterKaraoke(karaokeId || 'b_kar_achils', name || 'Karaoke Indramayu');
            showToast(`Masuk ${name || 'Karaoke'}: [F] di Resepsionis untuk pesan Room/Minuman/LC · [E] Keluar.`);
          } else {
            engineRef.current?.exitKaraoke();
            showToast('Keluar dari karaoke. Sampai jumpa lagi!');
          }
          window.setTimeout(() => {
            setMallFading(false);
            mallTransitioningRef.current = false;
          }, 200);
        }, 200);
      },
      onKaraokeSing: (roomId) => {
        gameAudio.playMissionComplete();
        const label =
          roomId === 'vip' ? 'Room VIP Lounge' : roomId === 'medium' ? 'Room Medium' : 'Room Reguler';
        showToast(`♪ Mantap! Asyik nyanyi & joget santai di ${label}! ♪`);
      },
      onOpenHiddenVenue: () => setShowHiddenVenue(true),
      onEnergyChange: (energy) => {
        setProfile((prev) => {
          if (!prev || prev.energy === energy) return prev;
          return { ...prev, energy };
        });
      },
      });
    } catch (err) {
      console.error('Failed to initialize 3D engine:', err);
      setEngineError(
        err instanceof Error
          ? err.message
          : 'Grafis 3D (WebGL) tidak dapat dimulai di browser ini.'
      );
      return;
    }

    engineRef.current = engine;
    if (minimapCanvasRef.current) {
      engine.setMinimapCanvas(minimapCanvasRef.current);
    }
    engine.setWorldEvent(worldEventRef.current);
    engine.setTimeOfDay(getGameClock(daySecondsRef.current).hourFloat);
    try {
      engine.start();
    } catch (err) {
      console.error('Failed to start 3D engine loop:', err);
      setEngineError(err instanceof Error ? err.message : 'Gagal menjalankan tampilan 3D.');
    }
    // Immediately hydrate any online players/vehicles that arrived via WebSocket before engine finished mounting
    mp.syncEngine();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [phase, profile?.uid]);

  // Keep engine synced with profile edits, active missions, crime, side quests & input locks
  useEffect(() => {
    if (profile) {
      workdaysRef.current = Math.min(3, Math.max(0, Number(profile.workdaysCompleted ?? 0)));
      engineRef.current?.updateProfile(profile, false);
    }
  }, [profile]);

  useEffect(() => {
    engineRef.current?.setActiveMission(activeMission);
  }, [activeMission]);

  useEffect(() => {
    engineRef.current?.setActiveCrime(activeCrime);
  }, [activeCrime]);

  useEffect(() => {
    engineRef.current?.setActiveSideQuest(activeSideQuest);
  }, [activeSideQuest]);

  useEffect(() => {
    engineRef.current?.setWaypoint(waypoint);
  }, [waypoint]);

  useEffect(() => {
    engineRef.current?.setInputLocked(
      Boolean(
        modal ||
          activeMallVendor ||
          activeMallF2Zone ||
          cinemaMovieTitle ||
          activeMppCounter ||
          attendanceWorkplaceId ||
          activeCoworker ||
          activePlayerTarget ||
          incomingMoneyReq ||
          incomingTradeInvite ||
          activeTradeSession ||
          showBankBri ||
          showFishMarket ||
          showRules ||
          mallFading ||
          jailState ||
          npcDialog ||
          housingModalId ||
          activityModalSpot ||
          stealPrompt ||
          showRoleSelector ||
          activePropertyId ||
          activeHospitalId ||
          activeKaraokeId ||
          showHiddenVenue ||
          masjidBanner
      ) || chatFocused
    );
  }, [
    modal,
    activeMallVendor,
    activeMallF2Zone,
    cinemaMovieTitle,
    activeMppCounter,
    attendanceWorkplaceId,
    activeCoworker,
    activePlayerTarget,
    incomingMoneyReq,
    incomingTradeInvite,
    activeTradeSession,
    showBankBri,
    showFishMarket,
    showRules,
    mallFading,
    jailState,
    npcDialog,
    housingModalId,
    activityModalSpot,
    stealPrompt,
    showRoleSelector,
    activePropertyId,
    activeHospitalId,
    activeKaraokeId,
    showHiddenVenue,
    masjidBanner,
    chatFocused,
  ]);

  // Jail countdown timer
  useEffect(() => {
    if (!jailState || jailState.remainingSec <= 0) return;
    const t = window.setInterval(() => {
      setJailState((prev) =>
        prev ? { ...prev, remainingSec: Math.max(0, prev.remainingSec - 1) } : null
      );
    }, 1000);
    return () => clearInterval(t);
  }, [Boolean(jailState), jailState?.remainingSec === 0]);

  // Day/Night clock + Attendance/Mission violations + Payday (with Kost rent) + Apel Pagi check
  useEffect(() => {
    if (phase !== 'playing') return;
    const applyViolationFine = (fine: number, note: string, toastMsg: string) => {
      const cur = profileRef.current;
      if (!cur) return;
      saveSalaryAdjustment({
        current: cur,
        netChange: -fine,
        deductionAdded: fine,
        isFine: true,
      })
        .then((updated) => {
          setProfile(updated);
          setSalarySlips((prev) => [
            {
              id: `viol_${Date.now()}_${Math.random()}`,
              timestamp: Date.now(),
              rankTitle: getRankByXp(updated.xp).title,
              baseSalary: 0,
              allowance: 0,
              deductionBpjs: 0,
              fines: fine,
              netPay: -fine,
              note,
            },
            ...prev.slice(0, 14),
          ]);
          showToast(toastMsg);
        })
        .catch(() => {});
    };

    lastClockTsRef.current = performance.now();
    lastEventTickTsRef.current = lastClockTsRef.current;

    const interval = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(5, Math.max(0, (now - lastClockTsRef.current) / 1000));
      lastClockTsRef.current = now;

      if (now - lastEventTickTsRef.current >= 1000) {
        lastEventTickTsRef.current = now;
        setEventTick((t) => t + 1);
      }

      // Advance day/night clock smoothly using deltaTime (900s real time = 24h in-game day)
      daySecondsRef.current += dt;
      const nextSec = daySecondsRef.current;
      const clock = getGameClock(nextSec);
      engineRef.current?.setTimeOfDay(clock.hourFloat);
      if (clock.formatted !== lastClockFormattedRef.current) {
        lastClockFormattedRef.current = clock.formatted;
        setDaySeconds(nextSec);
      }

      const ds = dailyStateRef.current;

      // Day rollover at midnight
      if (clock.dayNumber !== ds.dayNumber) {
        const fresh = {
          dayNumber: clock.dayNumber,
          checkedIn: false,
          lateIn: false,
          checkedOut: false,
          dailyMissionDone: false,
          missedIn: false,
          missedOut: false,
          missedMission: false,
        };
        dailyStateRef.current = fresh;
        setDailyState(fresh);
        showToast(`Hari ke-${clock.dayNumber} dimulai! Absen pagi pukul 07:30 & pulang 16:00.`);
      } else {
        // Subtle one-time reminder notifications for Absen Pagi (07:00) & Pulang (16:00)
        if (clock.hourFloat >= 7.0 && clock.hourFloat < 7.75 && !ds.checkedIn && remindedInDayRef.current !== clock.dayNumber) {
          remindedInDayRef.current = clock.dayNumber;
          showToast('Pengingat: Waktunya Absen Pagi di kantor (target 07:30, batas 07:45).');
        }
        if (clock.hourFloat >= 16.0 && clock.hourFloat < 20.5 && !ds.checkedOut && remindedOutDayRef.current !== clock.dayNumber) {
          remindedOutDayRef.current = clock.dayNumber;
          showToast('Pengingat: Jam kerja selesai (16:00)! Segera Absen Pulang di kantor.');
        }
        // Cutoff 07:45 — Absen Pagi (target 07:30, grace 07:00-07:45)
        if (clock.hourFloat >= 7.75 && !ds.checkedIn && !ds.missedIn) {
          dailyStateRef.current = { ...ds, missedIn: true };
          setDailyState((prev) => ({ ...prev, missedIn: true }));
          applyViolationFine(
            ABSEN_FINE_AMOUNT,
            `Potongan Lupa Absen Pagi (${formatRupiah(ABSEN_FINE_AMOUNT)} · maks. ${formatRupiah(ABSEN_DAILY_PENALTY_TOTAL)}/hari)`,
            `Lupa absen pagi (07:30)! Potongan ${formatRupiah(ABSEN_FINE_AMOUNT)} (maks. ${formatRupiah(ABSEN_DAILY_PENALTY_TOTAL)}/hari).`
          );
        }
        // Cutoff 20:30 — Absen Pulang (dibuka 16:00)
        if (clock.hourFloat >= 20.5 && !ds.checkedOut && !ds.missedOut) {
          dailyStateRef.current = { ...dailyStateRef.current, missedOut: true };
          setDailyState((prev) => ({ ...prev, missedOut: true }));
          applyViolationFine(
            ABSEN_FINE_AMOUNT,
            `Potongan Lupa Absen Pulang (${formatRupiah(ABSEN_FINE_AMOUNT)} · maks. ${formatRupiah(ABSEN_DAILY_PENALTY_TOTAL)}/hari)`,
            `Lupa absen pulang (16:00)! Potongan ${formatRupiah(ABSEN_FINE_AMOUNT)} (maks. ${formatRupiah(ABSEN_DAILY_PENALTY_TOTAL)}/hari).`
          );
        }
        // Cutoff 21:30 — Misi Harian Wajib (denda lebih besar)
        if (clock.hourFloat >= 21.5 && !ds.dailyMissionDone && !ds.missedMission) {
          dailyStateRef.current = { ...dailyStateRef.current, missedMission: true };
          setDailyState((prev) => ({ ...prev, missedMission: true }));
          applyViolationFine(
            DAILY_MISSION_FINE_AMOUNT,
            'Denda Tidak Misi Harian',
            `Tidak menjalankan misi harian! Gaji dipotong besar ${formatRupiah(DAILY_MISSION_FINE_AMOUNT)}.`
          );
        }
      }

      // Update office attendance ring mode
      const curDs = dailyStateRef.current;
      const attMode: 'none' | 'in' | 'out' =
        clock.hourFloat >= 7.0 && clock.hourFloat < 7.75 && !curDs.checkedIn
          ? 'in'
          : clock.hourFloat >= 16.0 && clock.hourFloat < 20.5 && !curDs.checkedOut
            ? 'out'
            : 'none';
      engineRef.current?.setAttendanceMode(attMode);

      // Check Apel Pagi attendance
      if (worldEventRef.current.kind === 'apel_pagi' && !apelAttendedRef.current) {
        const cur = profileRef.current;
        const pos = engineRef.current?.getPosition();
        if (cur && pos) {
          const ag = AGENCY_MAP[cur.agency];
          if (Math.hypot(pos.x - ag.spawnX, pos.y - ag.spawnY) < 120) {
            apelAttendedRef.current = true;
            showToast(`Apel Pagi di ${ag.shortName} tercatat hadir! Bebas potongan disiplin.`);
          }
        }
      }

      // Salary payout now triggers automatically on completing 3 full in-game workdays (in handleAttendance)
    }, 250);
    return () => clearInterval(interval);
  }, [phase, showToast]);

  // Global keyboard shortcuts (M for full map, Tab for leaderboard, C for camera sync)
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const lower = e.key.toLowerCase();
      if (lower === 'm') {
        e.preventDefault();
        setModal((prev) => (prev === 'map' ? null : 'map'));
      } else if (e.key === 'Tab') {
        e.preventDefault();
        setModal((prev) => (prev === 'leaderboard' ? null : 'leaderboard'));
      } else if (lower === 'c' && !modal) {
        window.setTimeout(() => {
          const mode = engineRef.current?.getCameraMode();
          if (mode) setCameraMode(mode);
        }, 10);
      } else if (e.key === 'Escape' && modal) {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, modal]);

  const handleCycleCamera = () => {
    const mode = engineRef.current?.cycleCameraMode();
    if (mode) {
      setCameraMode(mode);
      showToast(
        mode === 'gta'
          ? 'Kamera: GTA 3D'
          : mode === 'taktis'
            ? 'Kamera: Taktis'
            : 'Kamera: Atas'
      );
    }
  };

  const handleCycleGraphicsQuality = () => {
    const q = engineRef.current?.cycleGraphicsQuality();
    if (q) {
      setGraphicsQuality(q);
      showToast(
        q === 'low'
          ? 'Grafis: Low (FPS Maksimal)'
          : q === 'medium'
            ? 'Grafis: Medium (Seimbang)'
            : 'Grafis: High (Tajam & Bayangan)'
      );
    }
  };

  const handleLogin = async () => {
    if (authLoading) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError(
          'Jendela login Google ditutup sebelum selesai. Klik tombol lagi untuk masuk.'
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Popup login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.'
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Koneksi jaringan terganggu saat login. Periksa internet lalu coba lagi.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'Domain aplikasi belum diizinkan di pengaturan Firebase Authentication.'
        );
      } else {
        console.warn('Login failed:', code || err);
        setAuthError('Login Google gagal. Silakan coba lagi.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCreateCharacter = async (draft: {
    name: string;
    gender: Gender;
    agency: AgencyId;
    uniformStyle: UniformStyle;
    hijab: boolean;
    origin: OriginType;
    originCity: string;
    housingId: string;
    bodySize?: CharacterProfile['bodySize'];
    skinTone?: string;
    faceShape?: CharacterProfile['faceShape'];
    hairStyle?: CharacterProfile['hairStyle'];
    hairColor?: string;
    shirtColor?: string;
    pantsColor?: string;
  }) => {
    if (!user) return;
    setSaveLoading(true);
    setSaveError(null);
    try {
      const created = await createCharacterProfile({
        uid: user.uid,
        ...draft,
      });
      setProfile(created);
      setPhase('playing');
      showToast(`Selamat datang di Kota Indramayu, ${created.name}!`);
    } catch (err) {
      console.error('Create character error:', err);
      setSaveError(err instanceof Error ? err.message : 'Gagal menyimpan karakter.');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleEditCharacter = async (draft: {
    name: string;
    gender: Gender;
    agency: AgencyId;
    uniformStyle: UniformStyle;
    hijab: boolean;
    origin: OriginType;
    originCity: string;
    housingId: string;
    bodySize?: CharacterProfile['bodySize'];
    skinTone?: string;
    faceShape?: CharacterProfile['faceShape'];
    hairStyle?: CharacterProfile['hairStyle'];
    hairColor?: string;
    shirtColor?: string;
    pantsColor?: string;
  }) => {
    if (!profile) return;
    setSaveLoading(true);
    setSaveError(null);
    try {
      const agencyChanged = draft.agency !== profile.agency;
      const updated = await updateCharacterAppearance({
        current: profile,
        ...draft,
      });
      setProfile(updated);
      engineRef.current?.updateProfile(updated, agencyChanged);
      mp.sendProfileUpdate(updated);
      setModal(null);
      showToast('Profil karakter diperbarui.');
    } catch (err) {
      console.error('Edit character error:', err);
      setSaveError(err instanceof Error ? err.message : 'Gagal memperbarui karakter.');
    } finally {
      setSaveLoading(false);
    }
  };

  const handleBuyShopItem = async (item: ShopItem) => {
    if (!profile || shopBusy) return;
    setShopBusy(true);
    try {
      const updated = await saveShopPurchase({
        current: profile,
        cost: item.price,
        energyGain: item.energyGain,
        rebelGain: item.rebelGain,
        unlockOutfit: item.outfitId,
        equipOutfit: item.outfitId,
        addItemId:
          item.category !== 'makanan' && item.category !== 'minuman' && !item.outfitId
            ? item.id
            : undefined,
      });
      setProfile(updated);
      if (item.outfitId) {
        mp.sendProfileUpdate(updated);
      }
      gameAudio.playMissionComplete();
      showToast(`Berhasil membeli ${item.name}!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pembelian gagal.');
    } finally {
      setShopBusy(false);
    }
  };

  const handleBuyFloor2Offer = async (offer: Floor2OfferItem) => {
    if (!profile || shopBusy) return;
    setShopBusy(true);
    try {
      let updated = await saveShopPurchase({
        current: profile,
        cost: offer.price,
        energyGain: offer.energyGain,
        rebelGain: offer.rebelGain,
        addItemId: offer.xpGain ? offer.id : undefined,
      });
      if (offer.xpGain && offer.xpGain > 0) {
        updated = await saveMissionReward({
          current: updated,
          rewardCash: 0,
          rewardXp: offer.xpGain,
          rewardRebel: 0,
          energyCost: 0,
        });
      }
      setProfile(updated);
      gameAudio.playMissionComplete();
      if (offer.triggersMovie) {
        setActiveMallF2Zone(null);
        setCinemaMovieTitle(offer.movieTitle || 'Tayangan Spesial XXI');
        window.setTimeout(() => {
          setCinemaMovieTitle(null);
          showToast(`Film selesai! Energi +${offer.energyGain || 0}% · Morale meningkat.`);
        }, 3200);
      } else {
        showToast(
          offer.xpGain
            ? `Membeli ${offer.name}! (+${offer.xpGain} XP)`
            : `Berhasil membeli ${offer.name}!`
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Transaksi gagal.');
    } finally {
      setShopBusy(false);
    }
  };

  const handleEquipOutfit = async (outfitId: UniformStyle) => {
    if (!profile || shopBusy) return;
    setShopBusy(true);
    try {
      const mallOutfit = isMallOutfit(outfitId);
      const spec = AGENCY_UNIFORMS[profile.agency] || AGENCY_UNIFORMS.pemda;
      const meta = UNIFORM_MAP[outfitId] || UNIFORM_MAP.khaki;
      const updated = await updateCharacterAppearance({
        current: profile,
        name: profile.name,
        gender: profile.gender,
        agency: profile.agency,
        uniformStyle: outfitId,
        hijab: profile.hijab,
        shirtColor: mallOutfit ? meta.shirt : spec.shirt,
        pantsColor: mallOutfit ? meta.pants : spec.pants,
      });
      setProfile(updated);
      mp.sendProfileUpdate(updated);
      showToast('Outfit berhasil dipakai!');
    } catch {
      showToast('Gagal mengganti outfit.');
    } finally {
      setShopBusy(false);
    }
  };

  const handleBuyShowroomVehicle = async (veh: ShowroomVehicle) => {
    if (!profile || shopBusy) return;
    setShopBusy(true);
    try {
      const updated = await saveShopPurchase({
        current: profile,
        cost: veh.price,
        addVehicleId: veh.id,
      });
      setProfile(updated);
      gameAudio.playMissionComplete();
      showToast(`Selamat! ${veh.name} kini milik Anda.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pembelian kendaraan gagal.');
    } finally {
      setShopBusy(false);
    }
  };

  const handleSpawnShowroomVehicle = (veh: ShowroomVehicle) => {
    const pos = engineRef.current?.getPosition() || { x: 522, y: 2245 };
    let spawnX = Math.max(180, Math.min(WORLD_WIDTH - 240, pos.x + 28));
    let spawnY = Math.max(240, Math.min(WORLD_HEIGHT - 240, pos.y));
    let spawnAngle = 0;
    // Snap cleanly into the Showroom dedicated parking slot (outside Jl. Soekarno Hatta!)
    if (Math.hypot(pos.x - 605, pos.y - 2204) < 180 || !canMoveTo(spawnX, spawnY, 22)) {
      spawnX = 522;
      spawnY = 2245;
      spawnAngle = -Math.PI / 2;
    }
    mp.spawnOwnedVehicle(veh.id, spawnX, spawnY, spawnAngle);
    setModal(null);
    showToast(`${veh.name} dikeluarkan di area parkir dekat Anda!`);
  };

  const handleSignOut = async () => {
    setModal(null);
    setNpcDialog(null);
    setHousingModalId(null);
    setActivityModalSpot(null);
    setStealPrompt(null);
    setManualWantedLevel(0);
    setWaypoint(null);
    setJailState(null);
    setActiveMission(null);
    setActiveCrime(null);
    setActiveSideQuest(null);
    await signOutAccount();
  };

  const handleAcceptMission = (m: MissionDef) => {
    setActiveMission(m);
    gameAudio.playMissionStart();
    showToast(`Misi dimulai: menuju ${m.targetName}`);
  };

  const handleAcceptCrime = (c: CrimeMissionDef) => {
    setActiveCrime(c);
    gameAudio.playMissionStart();
    showToast(`Aksi gelap dimulai! Hindari patroli polisi menuju ${c.targetName}!`);
  };

  const handleAcceptSideQuest = (sq: SideQuestDef) => {
    setActiveSideQuest(sq);
    gameAudio.playMissionStart();
    showToast(`Side Quest dari ${sq.giverName}: menuju ${sq.targetName}`);
  };

  const handlePayBail = async () => {
    if (!jailState || !profile) return;
    const bailCost = Math.round(jailState.fineAmount * 0.6);
    if (profile.cash < bailCost) return;
    try {
      const updated = await saveSalaryAdjustment({
        current: profile,
        netChange: -bailCost,
        deductionAdded: bailCost,
        isFine: true,
      });
      setProfile(updated);
      setJailState(null);
      showToast(`Tebusan ${formatRupiah(bailCost)} dibayar. Anda bebas dari Mapolres!`);
    } catch {
      showToast('Gagal membayar tebusan.');
    }
  };

  const handleReleaseFromJail = () => {
    setJailState(null);
    showToast('Anda bebas dari Mapolres Indramayu. Hati-hati beraksi!');
  };

  const handleMinimapReady = useCallback((canvas: HTMLCanvasElement | null) => {
    minimapCanvasRef.current = canvas;
    engineRef.current?.setMinimapCanvas(canvas);
  }, []);

  const handleSetWaypoint = useCallback(
    (wp: { x: number; y: number; label: string } | null) => {
      setWaypoint(wp);
      if (wp) {
        gameAudio.playChatPop();
        showToast(`GPS aktif: menuju ${wp.label}`);
      }
    },
    [showToast]
  );

  if (phase === 'loading') {
    return (
      <div className="fixed inset-0 bg-[#0b1018] flex flex-col items-center justify-center gap-3 text-slate-300">
        <div className="font-display text-4xl font-bold tracking-wide text-white">
          ASN <span className="text-amber-400">REBEL</span>
        </div>
        <div className="text-xs text-slate-400">Menyiapkan Kota Indramayu 3D...</div>
      </div>
    );
  }

  if (phase === 'login') {
    return <LoginScreen onLogin={handleLogin} loading={authLoading} error={authError} />;
  }

  if (phase === 'create_character') {
    return (
      <CharacterCreator
        mode="create"
        saving={saveLoading}
        error={saveError}
        onSave={handleCreateCharacter}
      />
    );
  }

  if (!profile) return null;

  if (engineError) {
    return (
      <div className="fixed inset-0 bg-[#0b1018] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-white/10 rounded-xl p-6 text-center space-y-4">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-amber-400">
            Grafis 3D Gagal Dimuat
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Pastikan browser mengaktifkan akselerasi perangkat keras (WebGL) lalu coba muat ulang.
          </p>
          <div className="text-[11px] font-mono text-slate-400 bg-slate-950/80 border border-slate-800 rounded-lg px-3 py-2 break-words text-left">
            {engineError.slice(0, 180)}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm rounded-lg transition-colors"
            >
              Muat Ulang
            </button>
            <button
              type="button"
              onClick={() => {
                setEngineError(null);
                setPhase('login');
              }}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm rounded-lg transition-colors"
            >
              Kembali
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#1a261c]">
      {/* Isolated empty mount div for Three.js WebGL renderer */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full touch-none" />

      <HudOverlays
        profile={profile}
        district={district}
        speedKmh={speedKmh}
        vehicleLabel={vehicleLabel}
        interactionHint={interactionHint}
        interactionHints={interactionHints}
        activeMission={activeMission}
        activeCrime={activeCrime}
        activeSideQuest={activeSideQuest}
        wantedLevel={Math.max(activeCrime?.wantedLevel ?? 0, manualWantedLevel)}
        policeEscapeSecLeft={policeEscapeSecLeft}
        worldEvent={mp.worldEvent}
        gameClock={gameClock}
        attendance={dailyState}
        workdaysCompleted={Math.min(3, Math.max(0, Number(profile.workdaysCompleted ?? 0)))}
        waypoint={waypoint}
        playerPos={engineRef.current?.getPosition() || { x: 1470, y: 1125 }}
        onClearWaypoint={() => setWaypoint(null)}
        cameraMode={cameraMode}
        graphicsQuality={graphicsQuality}
        onlineCount={mp.onlinePlayers.length || 1}
        connState={mp.connState}
        chatMessages={mp.chatMessages}
        muted={muted}
        onToggleMute={() => setMuted(gameAudio.toggleMute())}
        onCycleCamera={handleCycleCamera}
        onCycleGraphicsQuality={handleCycleGraphicsQuality}
        onOpenMissions={(tab) => {
          setMissionModalTab(tab || 'instansi');
          setModal('missions');
        }}
        onOpenCareer={() => setModal('career')}
        onOpenLeaderboard={() => setModal('leaderboard')}
        onOpenFullMap={() => setModal('map')}
        minimapZoom={minimapZoom}
        onToggleMinimapZoom={() => {
          setMinimapZoom((z) => {
            const next = z === 1 ? 2 : 1;
            engineRef.current?.setMinimapZoom(next);
            return next;
          });
        }}
        onOpenShopQuick={() => {
          setActiveShopId('showroom');
          setModal('shop');
        }}
        onOpenEditCharacter={() => {
          setSaveError(null);
          setModal('edit_character');
        }}
        onSignOut={handleSignOut}
        onSendChat={mp.sendChat}
        onChatFocusChange={setChatFocused}
        onInteractClick={() => engineRef.current?.triggerInteract()}
        onInteractAction={(key: ActionKey) => engineRef.current?.triggerAction(key)}
        onHornClick={() => engineRef.current?.triggerHorn()}
        onTouchVector={(x, y) => engineRef.current?.setTouchVector(x, y)}
        onTouchPedals={(boost, brake) => engineRef.current?.setTouchPedals(boost, brake)}
        onMinimapReady={handleMinimapReady}
        onCancelMission={() => setActiveMission(null)}
        onCancelCrime={() => setActiveCrime(null)}
        onCancelSideQuest={() => setActiveSideQuest(null)}
        activeRoleTitle={getRoleById(selectedRoleId, profile.agency).shortTitle}
        onOpenRoleSelector={() => setShowRoleSelector(true)}
      />

      {/* Toast notification */}
      {toast && (
        <div className="pointer-events-none fixed top-24 sm:top-20 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] px-3.5 py-2 rounded-lg bg-slate-950/95 border border-amber-400/75 text-[11px] sm:text-sm font-semibold text-amber-200 shadow-2xl text-center">
          {toast}
        </div>
      )}

      {modal === 'missions' && (
        <MissionModal
          profile={profile}
          initialTab={missionModalTab}
          activeMission={activeMission}
          activeCrime={activeCrime}
          activeSideQuest={activeSideQuest}
          festivalActive={mp.worldEvent.kind === 'festival_mangga'}
          onAcceptMission={handleAcceptMission}
          onCancelMission={() => setActiveMission(null)}
          onAcceptCrime={handleAcceptCrime}
          onCancelCrime={() => setActiveCrime(null)}
          onAcceptSideQuest={handleAcceptSideQuest}
          onCancelSideQuest={() => setActiveSideQuest(null)}
          activeRoleId={selectedRoleId}
          onOpenRoleSelector={() => {
            setModal(null);
            setShowRoleSelector(true);
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'career' && (
        <CareerModal
          profile={profile}
          workdaysCompleted={Math.min(3, Math.max(0, Number(profile.workdaysCompleted ?? 0)))}
          salarySlips={salarySlips}
          onOpenHousing={(hid) => setHousingModalId(hid)}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'shop' &&
        (activeShopId === 'showroom' ? (
          <ShowroomModal
            profile={profile}
            busy={shopBusy}
            onBuyVehicle={handleBuyShowroomVehicle}
            onSpawnVehicle={handleSpawnShowroomVehicle}
            onInsufficientBalance={(v) =>
              showToast(`Saldo kurang ${formatRupiah(v.price - profile.cash)} untuk ${v.name}.`)
            }
            onClose={() => setModal(null)}
          />
        ) : (
          <ShopModal
            shopId={activeShopId}
            profile={profile}
            busy={shopBusy}
            onSwitchShop={setActiveShopId}
            onBuyItem={handleBuyShopItem}
            onEquipOutfit={handleEquipOutfit}
            onClose={() => setModal(null)}
          />
        ))}

      {modal === 'map' && (() => {
        const pose = engineRef.current?.getPosition() || { x: 1470, y: 1125, angle: 0 };
        return (
          <FullMapModal
            profile={profile}
            myClientId={mp.myClientId}
            playerPos={{ x: pose.x, y: pose.y }}
            playerAngle={pose.angle}
            onlinePlayers={mp.onlinePlayers}
            activeMission={activeMission}
            activeCrime={activeCrime}
            activeSideQuest={activeSideQuest}
            worldEvent={mp.worldEvent}
            waypoint={waypoint}
            streetEvent={streetEvent}
            propertyOwners={propertyOwners}
            onSetWaypoint={handleSetWaypoint}
            onClose={() => setModal(null)}
          />
        );
      })()}

      {modal === 'leaderboard' && (
        <LeaderboardModal
          profile={profile}
          onlinePlayers={mp.onlinePlayers}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'edit_character' && (
        <div className="fixed inset-0 z-40">
          <CharacterCreator
            mode="edit"
            initialProfile={profile}
            saving={saveLoading}
            error={saveError}
            onSave={handleEditCharacter}
            onCancel={() => setModal(null)}
          />
        </div>
      )}

      {npcDialog && (
        <NpcDialogModal
          npc={npcDialog}
          quest={SIDE_QUESTS.find((q) => q.npcId === npcDialog.id) || null}
          activeSideQuestId={activeSideQuest?.id || null}
          cash={profile.cash}
          busy={shopBusy}
          onAcceptQuest={handleAcceptSideQuest}
          onQuickBuy={handleNpcQuickBuy}
          onClose={() => setNpcDialog(null)}
        />
      )}

      {housingModalId && (
        <HousingModal
          housingId={housingModalId}
          profile={profile}
          busy={shopBusy}
          onRest={handleRestAtHousing}
          onSelectKost={handleSelectKost}
          onClose={() => setHousingModalId(null)}
        />
      )}

      {activityModalSpot && (
        <ActivityModal
          spot={activityModalSpot}
          profile={profile}
          busy={shopBusy}
          fitnessTotal={fitnessTotal}
          onFinishFishing={handleFinishFishing}
          onFinishSport={handleFinishSport}
          onClose={() => setActivityModalSpot(null)}
        />
      )}

      {stealPrompt && (
        <VehicleAccessModal
          vehicle={stealPrompt.vehicle}
          reason={stealPrompt.reason}
          rankTitle={getRankByXp(profile.xp).title}
          onSteal={handleConfirmStealVehicle}
          onOpenShowroom={() => {
            setStealPrompt(null);
            setActiveShopId('showroom');
            setModal('shop');
          }}
          onClose={() => setStealPrompt(null)}
        />
      )}

      {activeMallVendor && (
        <MallVendorModal
          vendor={activeMallVendor}
          profile={profile}
          busy={shopBusy}
          onBuyItem={handleBuyShopItem}
          onEquipOutfit={handleEquipOutfit}
          onClose={() => setActiveMallVendor(null)}
        />
      )}

      {activeMallF2Zone && (
        <MallFloor2Modal
          zone={activeMallF2Zone}
          profile={profile}
          busy={shopBusy}
          onBuyOffer={handleBuyFloor2Offer}
          onBuyShopItem={handleBuyShopItem}
          onEquipOutfit={handleEquipOutfit}
          onClose={() => setActiveMallF2Zone(null)}
        />
      )}

      {cinemaMovieTitle && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-slate-950/95 text-center px-6">
          <div className="text-[11px] font-bold uppercase tracking-[0.28em] text-amber-400">
            Cinema XXI · Mall Indramayu
          </div>
          <h2 className="mt-3 text-2xl sm:text-3xl font-serif font-bold text-white">
            {cinemaMovieTitle}
          </h2>
          <p className="mt-2 text-sm text-slate-300 max-w-md">
            Menikmati film di studio ber-AC sambil ngemil popcorn hangat... Energi & semangat pulih!
          </p>
        </div>
      )}

      {activeMppCounter && (
        <MppCounterModal
          counter={activeMppCounter}
          profile={profile}
          busy={shopBusy}
          onProcess={handleProcessMppCounter}
          onClose={() => setActiveMppCounter(null)}
        />
      )}

      {showBankBri && (
        <BankBriModal
          profile={profile}
          busy={shopBusy}
          onTransfer={handleBankTransfer}
          onClose={() => setShowBankBri(false)}
        />
      )}

      {showFishMarket && (
        <FishMarketModal
          profile={profile}
          busy={shopBusy}
          onSell={handleSellFish}
          onClose={() => setShowFishMarket(false)}
        />
      )}

      {showRules && <RulesModal onStart={() => setShowRules(false)} />}

      {attendanceWorkplaceId && (() => {
        const clk = getGameClock(daySeconds);
        const attMode: 'none' | 'in' | 'out' =
          clk.hourFloat >= 7.0 && clk.hourFloat < 7.75 && !dailyState.checkedIn
            ? 'in'
            : clk.hourFloat >= 16.0 && clk.hourFloat < 20.5 && !dailyState.checkedOut
              ? 'out'
              : 'none';
        return (
          <AttendanceStationModal
            profile={profile}
            workplaceId={attendanceWorkplaceId}
            gameTimeFormatted={clk.formatted}
            attendanceMode={attMode}
            checkedInToday={dailyState.checkedIn}
            checkedOutToday={dailyState.checkedOut}
            onCheckIn={() => handleAttendance('in')}
            onCheckOut={() => handleAttendance('out')}
            onOpenMissions={() => {
              setMissionModalTab('instansi');
              setModal('missions');
            }}
            onClose={() => setAttendanceWorkplaceId(null)}
          />
        );
      })()}

      {activeCoworker && (
        <CoworkerDialogModal
          coworker={activeCoworker}
          onGreet={() => {
            setProfile((prev) => (prev ? { ...prev, energy: Math.min(100, prev.energy + 10) } : prev));
            engineRef.current?.showOfficeCoworkerBubble(activeCoworker.id, 'Semangat bertugas hari ini ya!');
            showToast(`Menyapa ${activeCoworker.name} · +10 Energi!`);
          }}
          onRequestMoney={(amount) => {
            const approved = amount <= 100000;
            if (!approved) {
              engineRef.current?.showOfficeCoworkerBubble(activeCoworker.id, 'Waduh, nominasinya kebanyakan buat patungan.');
              showToast(`${activeCoworker.name} menolak permintaan ${formatRupiah(amount)} (maks. Rp 100.000).`);
              return;
            }
            saveP2pMoneyChange({ current: profile, delta: amount })
              .then((updated) => {
                setProfile(updated);
                gameAudio.playMissionComplete();
                engineRef.current?.showOfficeCoworkerBubble(activeCoworker.id, 'Oke siap, ini patungannya!');
                showToast(`${activeCoworker.name} menyetujui & mengirim ${formatRupiah(amount)}!`);
              })
              .catch(() => showToast('Gagal menyimpan transaksi simulasi.'));
          }}
          onOpenTrade={() => {
            const myId = mp.myClientId || 'local';
            const giftPool = ['alfa_kopi', 'cafe_lengko', 'indo_air', 'van_mangga', 'fish_bandeng'];
            const npcOffer = [giftPool[Math.floor(Math.random() * giftPool.length)]];
            setIsSimTrade(true);
            setActiveTradeSession({
              id: `sim_trade_${Date.now()}`,
              a: {
                clientId: myId,
                name: profile.name,
                agency: profile.agency,
                items: [],
                confirmed: false,
              },
              b: {
                clientId: activeCoworker.id,
                name: activeCoworker.name,
                agency: activeCoworker.workplaceId === 'bank' ? 'pemda' : activeCoworker.workplaceId,
                items: npcOffer,
                confirmed: true,
              },
              updatedAt: Date.now(),
            });
          }}
          onClose={() => setActiveCoworker(null)}
        />
      )}

      {activePlayerTarget && (
        <PlayerInteractModal
          target={activePlayerTarget}
          onGreet={() => {
            mp.sendChat(`Halo ${activePlayerTarget.name}!`);
            showToast(`Menyapa ${activePlayerTarget.name}.`);
          }}
          onRequestMoney={(amount, note) => {
            mp.sendMoneyRequest(activePlayerTarget.clientId, amount, note);
            showToast(`Permintaan uang ${formatRupiah(amount)} dikirim ke ${activePlayerTarget.name}.`);
          }}
          onInviteTrade={() => {
            mp.sendTradeInvite(activePlayerTarget.clientId);
            showToast(`Ajakan tukar barang dikirim ke ${activePlayerTarget.name}.`);
          }}
          onClose={() => setActivePlayerTarget(null)}
        />
      )}

      {incomingMoneyReq && (
        <MoneyRequestIncomingModal
          request={incomingMoneyReq}
          playerCash={profile.cash}
          onRespond={(accepted) => {
            mp.respondMoneyRequest(incomingMoneyReq.id, accepted);
            setIncomingMoneyReq(null);
          }}
        />
      )}

      {incomingTradeInvite && (
        <TradeInviteModal
          fromName={incomingTradeInvite.fromName}
          fromAgency={incomingTradeInvite.fromAgency}
          onRespond={(accepted) => {
            mp.respondTradeInvite(incomingTradeInvite.fromClientId, accepted);
            setIncomingTradeInvite(null);
          }}
        />
      )}

      {activeTradeSession && (() => {
        const myId = mp.myClientId || 'local';
        const myInventory = [...(profile.ownedItems || []), ...(profile.fishIds || [])];
        const amA = activeTradeSession.a.clientId === myId;
        const me = amA ? activeTradeSession.a : activeTradeSession.b;
        const partner = amA ? activeTradeSession.b : activeTradeSession.a;

        return (
          <TradeWindowModal
            session={activeTradeSession}
            myClientId={myId}
            myInventoryIds={myInventory}
            onToggleItem={(itemId) => {
              const nextItems = me.items.includes(itemId)
                ? me.items.filter((i) => i !== itemId)
                : [...me.items, itemId];
              if (isSimTrade) {
                setActiveTradeSession({
                  ...activeTradeSession,
                  a: amA ? { ...me, items: nextItems, confirmed: false } : partner,
                  b: amA ? partner : { ...me, items: nextItems, confirmed: false },
                  updatedAt: Date.now(),
                });
              } else {
                mp.updateTradeOffer(activeTradeSession.id, nextItems);
              }
            }}
            onToggleConfirm={(nextConfirmed) => {
              if (isSimTrade) {
                if (nextConfirmed) {
                  saveP2pTradeSwap({
                    current: profile,
                    giveIds: me.items,
                    receiveIds: partner.items,
                  })
                    .then((updated) => {
                      setProfile(updated);
                      gameAudio.playMissionComplete();
                      showToast(`Tukar barang simulasi dengan ${partner.name} selesai!`);
                      setActiveTradeSession(null);
                      setIsSimTrade(false);
                    })
                    .catch(() => showToast('Gagal menyimpan hasil tukar barang.'));
                } else {
                  setActiveTradeSession({
                    ...activeTradeSession,
                    a: amA ? { ...me, confirmed: false } : partner,
                    b: amA ? partner : { ...me, confirmed: false },
                    updatedAt: Date.now(),
                  });
                }
              } else {
                mp.confirmTrade(activeTradeSession.id, nextConfirmed);
              }
            }}
            onCancel={() => {
              if (!isSimTrade) mp.cancelTrade(activeTradeSession.id);
              setActiveTradeSession(null);
              setIsSimTrade(false);
            }}
          />
        );
      })()}

      {jailState && (
        <JailModal
          crimeTitle={jailState.crimeTitle}
          remainingSec={jailState.remainingSec}
          fineAmount={jailState.fineAmount}
          cash={profile.cash}
          onPayBail={handlePayBail}
          onRelease={handleReleaseFromJail}
        />
      )}

      {/* Lightweight fade overlay for smooth interior enter/exit transition */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[70] bg-slate-950 pointer-events-none transition-opacity duration-200 ${
          mallFading ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {showRoleSelector && (
        <RoleSelectorModal
          agency={profile.agency}
          activeRoleId={getRoleById(selectedRoleId, profile.agency).id}
          onSelectRole={(role) => {
            setSelectedRoleId(role.id);
            try {
              localStorage.setItem('asn_rebel_role_id', role.id);
            } catch {
              // ignore storage errors
            }
            setShowRoleSelector(false);
            showToast(`Jabatan aktif berubah: ${role.title} (${role.division})`);
          }}
          onClose={() => setShowRoleSelector(false)}
        />
      )}

      {activePropertyId && (() => {
        const prop = PROPERTY_LISTINGS.find((p) => p.id === activePropertyId);
        if (!prop) return null;
        return (
          <PropertyModal
            property={prop}
            owner={propertyOwners[prop.id]}
            playerCash={profile.cash}
            busy={shopBusy}
            onBuy={() => handleBuyProperty(prop.id)}
            onRest={() => handleRestAtProperty(prop.id)}
            onClose={() => setActivePropertyId(null)}
          />
        );
      })()}

      {activeHospitalId && HOSPITAL_SERVICES[activeHospitalId] && (
        <HospitalModal
          hospital={HOSPITAL_SERVICES[activeHospitalId]}
          playerCash={profile.cash}
          playerEnergy={profile.energy}
          busy={shopBusy}
          onHeal={() => handleHospitalHeal(activeHospitalId)}
          onClose={() => setActiveHospitalId(null)}
        />
      )}

      {activeKaraokeId && KARAOKE_SERVICES[activeKaraokeId] && (
        <KaraokeModal
          venue={KARAOKE_SERVICES[activeKaraokeId]}
          playerCash={profile.cash}
          busy={shopBusy}
          onBook={(payload) => handleKaraokeBook(activeKaraokeId, payload)}
          onClose={() => setActiveKaraokeId(null)}
        />
      )}

      {showHiddenVenue && (
        <HiddenVenueModal
          playerCash={profile.cash}
          busy={shopBusy}
          onEnter={handleHiddenVenueVisit}
          onClose={() => setShowHiddenVenue(false)}
        />
      )}

      {masjidBanner && <MasjidActionBanner kind={masjidBanner} />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AsnRebelApp />
    </ErrorBoundary>
  );
}
