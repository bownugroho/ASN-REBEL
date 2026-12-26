import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  createCharacterProfile,
  loadCharacterProfile,
  saveMissionReward,
  saveSalaryAdjustment,
  saveShopPurchase,
  signInWithGoogle,
  signOutAccount,
  updateCharacterAppearance,
} from './lib/firebase';
import {
  ABSEN_FINE_AMOUNT,
  AGENCY_MAP,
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
  MissionDef,
  NetVehicle,
  OriginType,
  PAYDAY_INTERVAL_SEC,
  SalarySlip,
  ShopId,
  ShopItem,
  ShowroomVehicle,
  SIDE_QUESTS,
  SideQuestDef,
  SportActivityDef,
  UniformStyle,
  WorldEventState,
} from './shared/types';
import {
  canMoveTo,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  type ActivitySpot,
  type HidingSpot,
  type NpcSpawn,
} from './shared/indramayuMap';
import { CameraMode, Indramayu3DEngine, InteractionHint } from './game/world3d';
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
import { ErrorBoundary } from './components/ErrorBoundary';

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
  const [cameraMode, setCameraMode] = useState<CameraMode>('gta');
  const [muted, setMuted] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [chatFocused, setChatFocused] = useState(false);

  // Career, Payday, Day/Night Clock, Attendance & Events
  const [paydaySecondsLeft, setPaydaySecondsLeft] = useState(PAYDAY_INTERVAL_SEC);
  const [daySeconds, setDaySeconds] = useState(0);
  const [dailyState, setDailyState] = useState({
    dayNumber: 1,
    checkedIn: false,
    checkedOut: false,
    dailyMissionDone: false,
    missedIn: false,
    missedOut: false,
    missedMission: false,
  });
  const [housingModalId, setHousingModalId] = useState<string | null>(null);
  const [activityModalSpot, setActivityModalSpot] = useState<ActivitySpot | null>(null);
  const [stealPrompt, setStealPrompt] = useState<{
    vehicle: NetVehicle;
    reason: 'other_agency' | 'below_eselon4';
  } | null>(null);
  const [manualWantedLevel, setManualWantedLevel] = useState(0);
  const [waypoint, setWaypoint] = useState<{ x: number; y: number; label: string } | null>(null);
  const [salarySlips, setSalarySlips] = useState<SalarySlip[]>([]);
  const [, setEventTick] = useState(0);
  const apelAttendedRef = useRef(false);
  const lastEventKindRef = useRef<WorldEventState['kind']>('normal');
  const daySecondsRef = useRef(0);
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
          const fine = 35000;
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

  const mp = useMultiplayer({
    enabled: phase === 'playing' && Boolean(profile),
    profile,
    engineRef,
    onNotice: showToast,
    onWorldEvent: handleWorldEventUpdate,
  });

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
      const fine = crime?.fineAmount ?? 120000;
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

  // Attendance (absen datang pagi / absen pulang sore) at own agency office
  const handleAttendance = useCallback(
    (mode: 'in' | 'out') => {
      const cur = profileRef.current;
      if (!cur) return;
      const ag = AGENCY_MAP[cur.agency];
      if (mode === 'in') {
        if (dailyStateRef.current.checkedIn) return;
        setDailyState((prev) => ({ ...prev, checkedIn: true }));
        gameAudio.playMissionComplete();
        showToast(`Absen Datang di ${ag.shortName} berhasil! Tunjangan disiplin aman.`);
      } else {
        if (dailyStateRef.current.checkedOut) return;
        setDailyState((prev) => ({ ...prev, checkedOut: true }));
        gameAudio.playMissionComplete();
        showToast(`Absen Pulang di ${ag.shortName} berhasil! Terima kasih sudah bertugas.`);
      }
      saveSalaryAdjustment({
        current: cur,
        netChange: 15000,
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
        const updated = await saveMissionReward({
          current: cur,
          rewardCash: fish.price,
          rewardXp: fish.xp,
          rewardRebel: 0,
          energyCost: 8,
        });
        setProfile(updated);
        gameAudio.playMissionComplete();
        showToast(`Tangkapan ${fish.name}! Terjual +${formatRupiah(fish.price)} · +${fish.xp} XP`);
      } catch {
        showToast('Gagal menyimpan hasil pancing.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

  const handleFinishSport = useCallback(
    async (sport: SportActivityDef) => {
      const cur = profileRef.current;
      if (!cur || shopBusy) return;
      setShopBusy(true);
      try {
        // Negative energyCost in saveMissionReward would be invalid if rules check bounds;
        // reuse saveSalaryAdjustment for energyGain + small healthy cash bonus cleanly.
        const updated = await saveSalaryAdjustment({
          current: cur,
          netChange: sport.cashBonus,
          deductionAdded: 0,
          isFine: false,
          energyGain: sport.energyGain,
        });
        setProfile(updated);
        gameAudio.playMissionComplete();
        showToast(
          `${sport.name} selesai! Energi +${sport.energyGain}% · Tunjangan sehat +${formatRupiah(sport.cashBonus)}`
        );
      } catch {
        showToast('Gagal menyimpan hasil olahraga.');
      } finally {
        setShopBusy(false);
      }
    },
    [shopBusy, showToast]
  );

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
  };

  // Boot Three.js 3D Engine when entering PLAYING phase
  useEffect(() => {
    if (phase !== 'playing' || !profile || !mountRef.current) return;

    const engine = new Indramayu3DEngine(mountRef.current, profile, {
      onMoveSync: (p) => cbRefs.current.syncMove(p),
      onRequestEnterVehicle: (vid) => cbRefs.current.requestEnterVehicle(vid),
      onExitVehicle: (vid, x, y, ang) => cbRefs.current.exitVehicle(vid, x, y, ang),
      onHorn: (vid) => cbRefs.current.sendHorn(vid),
      onMissionComplete: (m) => cbRefs.current.handleMissionComplete(m),
      onCrimeComplete: (c) => cbRefs.current.handleCrimeComplete(c),
      onSideQuestComplete: (sq) => cbRefs.current.handleSideQuestComplete(sq),
      onBusted: (c) => cbRefs.current.handleBusted(c),
      onDistrictChange: setDistrict,
      onInteractionChange: (h) => setInteractionHint(h),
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
    });

    engineRef.current = engine;
    if (minimapCanvasRef.current) {
      engine.setMinimapCanvas(minimapCanvasRef.current);
    }
    engine.setWorldEvent(worldEventRef.current);
    engine.setTimeOfDay(getGameClock(daySecondsRef.current).hourFloat);
    engine.start();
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
      Boolean(modal || jailState || npcDialog || housingModalId || activityModalSpot || stealPrompt) || chatFocused
    );
  }, [modal, jailState, npcDialog, housingModalId, activityModalSpot, stealPrompt, chatFocused]);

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

    const interval = window.setInterval(() => {
      setEventTick((t) => t + 1);

      // Advance day/night clock smoothly
      daySecondsRef.current += 1;
      const nextSec = daySecondsRef.current;
      setDaySeconds(nextSec);
      const clock = getGameClock(nextSec);
      engineRef.current?.setTimeOfDay(clock.hourFloat);

      const ds = dailyStateRef.current;

      // Day rollover at midnight
      if (clock.dayNumber !== ds.dayNumber) {
        const fresh = {
          dayNumber: clock.dayNumber,
          checkedIn: false,
          checkedOut: false,
          dailyMissionDone: false,
          missedIn: false,
          missedOut: false,
          missedMission: false,
        };
        dailyStateRef.current = fresh;
        setDailyState(fresh);
        showToast(`Hari ke-${clock.dayNumber} dimulai! Jangan lupa absen pagi & misi harian.`);
      } else {
        // Cutoff 11:30 — Absen Datang (Pagi)
        if (clock.hourFloat >= 11.5 && !ds.checkedIn && !ds.missedIn) {
          dailyStateRef.current = { ...ds, missedIn: true };
          setDailyState((prev) => ({ ...prev, missedIn: true }));
          applyViolationFine(
            ABSEN_FINE_AMOUNT,
            'Denda Tidak Absen Pagi',
            `Tidak absen pagi! Gaji dipotong ${formatRupiah(ABSEN_FINE_AMOUNT)}.`
          );
        }
        // Cutoff 20:30 — Absen Pulang (Sore)
        if (clock.hourFloat >= 20.5 && !ds.checkedOut && !ds.missedOut) {
          dailyStateRef.current = { ...dailyStateRef.current, missedOut: true };
          setDailyState((prev) => ({ ...prev, missedOut: true }));
          applyViolationFine(
            ABSEN_FINE_AMOUNT,
            'Denda Tidak Absen Pulang',
            `Tidak absen pulang! Gaji dipotong ${formatRupiah(ABSEN_FINE_AMOUNT)}.`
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
        clock.hourFloat >= 6 && clock.hourFloat < 11.5 && !curDs.checkedIn
          ? 'in'
          : clock.hourFloat >= 15 && clock.hourFloat < 20.5 && !curDs.checkedOut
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

      setPaydaySecondsLeft((prev) => {
        if (prev > 1) return prev - 1;
        // Trigger payday (includes Kost monthly rent deduction for Pendatang)
        const cur = profileRef.current;
        if (cur) {
          const rank = getRankByXp(cur.xp);
          const housing = HOUSING_MAP[cur.housingId];
          const kostRent = cur.origin === 'luar_kota' ? housing?.monthlyRent || 0 : 0;
          const totalDeduction = rank.deductionBpjs + kostRent;
          const netPay = rank.baseSalary + rank.allowance - totalDeduction;
          saveSalaryAdjustment({
            current: cur,
            netChange: netPay,
            deductionAdded: totalDeduction,
            isFine: false,
            energyGain: 15,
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
                      ? `Gaji ${rank.golongan} · Sewa ${housing?.name || 'Kost'}`
                      : `Gaji Bulanan · ${rank.golongan}`,
                },
                ...slips.slice(0, 14),
              ]);
              gameAudio.playMissionComplete();
              showToast(
                kostRent > 0
                  ? `Gajian ${rank.golongan}! +${formatRupiah(netPay)} (BPJS ${formatRupiah(rank.deductionBpjs)} · Kost ${formatRupiah(kostRent)})`
                  : `Gajian ${rank.golongan}! Bersih +${formatRupiah(netPay)} (Pot. BPJS ${formatRupiah(rank.deductionBpjs)})`
              );
            })
            .catch(() => {});
        }
        return PAYDAY_INTERVAL_SEC;
      });
    }, 1000);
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

  const handleEquipOutfit = async (outfitId: UniformStyle) => {
    if (!profile || shopBusy) return;
    setShopBusy(true);
    try {
      const updated = await updateCharacterAppearance({
        current: profile,
        name: profile.name,
        gender: profile.gender,
        agency: profile.agency,
        uniformStyle: outfitId,
        hijab: profile.hijab,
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
    const pos = engineRef.current?.getPosition() || { x: 605, y: 2135 };
    let spawnX = Math.max(180, Math.min(WORLD_WIDTH - 240, pos.x + 28));
    let spawnY = Math.max(240, Math.min(WORLD_HEIGHT - 240, pos.y));
    // If near Showroom Otomotif or inside a non-drivable building footprint, snap cleanly onto Jl. Soekarno Hatta
    if (Math.hypot(pos.x - 605, pos.y - 2204) < 160 || !canMoveTo(spawnX, spawnY, 22)) {
      spawnX = 605;
      spawnY = 2135;
    }
    mp.spawnOwnedVehicle(veh.id, spawnX, spawnY, 0);
    setModal(null);
    showToast(`${veh.name} dikeluarkan di jalan dekat Anda!`);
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
        activeMission={activeMission}
        activeCrime={activeCrime}
        activeSideQuest={activeSideQuest}
        wantedLevel={Math.max(activeCrime?.wantedLevel ?? 0, manualWantedLevel)}
        worldEvent={mp.worldEvent}
        gameClock={gameClock}
        attendance={dailyState}
        paydaySecondsLeft={paydaySecondsLeft}
        waypoint={waypoint}
        playerPos={engineRef.current?.getPosition() || { x: 1470, y: 1125 }}
        onClearWaypoint={() => setWaypoint(null)}
        cameraMode={cameraMode}
        onlineCount={mp.onlinePlayers.length || 1}
        connState={mp.connState}
        chatMessages={mp.chatMessages}
        muted={muted}
        onToggleMute={() => setMuted(gameAudio.toggleMute())}
        onCycleCamera={handleCycleCamera}
        onOpenMissions={(tab) => {
          setMissionModalTab(tab || 'instansi');
          setModal('missions');
        }}
        onOpenCareer={() => setModal('career')}
        onOpenLeaderboard={() => setModal('leaderboard')}
        onOpenFullMap={() => setModal('map')}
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
        onHornClick={() => engineRef.current?.triggerHorn()}
        onTouchVector={(x, y) => engineRef.current?.setTouchVector(x, y)}
        onTouchPedals={(boost, brake) => engineRef.current?.setTouchPedals(boost, brake)}
        onMinimapReady={handleMinimapReady}
        onCancelMission={() => setActiveMission(null)}
        onCancelCrime={() => setActiveCrime(null)}
        onCancelSideQuest={() => setActiveSideQuest(null)}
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
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'career' && (
        <CareerModal
          profile={profile}
          paydaySecondsLeft={paydaySecondsLeft}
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

      {modal === 'map' && (
        <FullMapModal
          profile={profile}
          myClientId={mp.myClientId}
          playerPos={engineRef.current?.getPosition() || { x: 1470, y: 1125 }}
          onlinePlayers={mp.onlinePlayers}
          activeMission={activeMission}
          activeCrime={activeCrime}
          activeSideQuest={activeSideQuest}
          worldEvent={mp.worldEvent}
          waypoint={waypoint}
          onSetWaypoint={handleSetWaypoint}
          onClose={() => setModal(null)}
        />
      )}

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
