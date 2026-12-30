import { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Trophy,
  UserCog,
  Volume2,
  VolumeX,
  LogOut,
  Map as MapIcon,
  MessageSquare,
  Send,
  ChevronDown,
  ChevronUp,
  Car,
  Users,
  Wallet,
  Camera,
  Zap,
  AlertTriangle,
  Store,
  Sparkles,
  CloudRain,
  Clock,
  Star,
  Skull,
  HeartHandshake,
  Sun,
  Sunset,
  Moon,
  Check,
  XCircle,
  Navigation,
  X,
  Gauge,
} from 'lucide-react';
import {
  AGENCY_MAP,
  CharacterProfile,
  CHAT_MAX_LENGTH,
  ChatMessage,
  CrimeMissionDef,
  formatRupiah,
  GameClock,
  getRankByXp,
  MissionDef,
  SideQuestDef,
  WorldEventState,
} from '../shared/types';
import type { ConnectionState } from '../game/useMultiplayer';
import type { ActionKey, CameraMode, GraphicsQuality, InteractionHint } from '../game/world3d';

interface DailyAttendanceState {
  checkedIn: boolean;
  lateIn?: boolean;
  checkedOut: boolean;
  dailyMissionDone: boolean;
  missedIn: boolean;
  missedOut: boolean;
  missedMission: boolean;
}

interface HudOverlaysProps {
  profile: CharacterProfile;
  district: string;
  speedKmh: number;
  vehicleLabel: string | null;
  interactionHint: InteractionHint | null;
  interactionHints?: InteractionHint[];
  activeMission: MissionDef | null;
  activeCrime: CrimeMissionDef | null;
  activeSideQuest: SideQuestDef | null;
  wantedLevel: number;
  policeEscapeSecLeft?: number | null;
  worldEvent: WorldEventState;
  gameClock: GameClock;
  attendance: DailyAttendanceState;
  workdaysCompleted: number;
  waypoint?: { x: number; y: number; label: string } | null;
  playerPos?: { x: number; y: number };
  onClearWaypoint?: () => void;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  onlineCount: number;
  connState: ConnectionState;
  chatMessages: ChatMessage[];
  muted: boolean;
  onToggleMute: () => void;
  onCycleCamera: () => void;
  onCycleGraphicsQuality: () => void;
  onOpenMissions: (initialTab?: 'instansi' | 'kriminal' | 'sidequest') => void;
  onOpenCareer: () => void;
  onOpenLeaderboard: () => void;
  onOpenFullMap: () => void;
  onOpenShopQuick: () => void;
  onOpenEditCharacter: () => void;
  onSignOut: () => void;
  onSendChat: (text: string) => void;
  onChatFocusChange: (focused: boolean) => void;
  onInteractClick: () => void;
  onInteractAction?: (key: ActionKey) => void;
  onHornClick: () => void;
  onTouchVector: (x: number, y: number) => void;
  onTouchPedals: (boost: boolean, brake: boolean) => void;
  onMinimapReady: (canvas: HTMLCanvasElement | null) => void;
  minimapZoom?: 1 | 2;
  onToggleMinimapZoom?: () => void;
  onCancelMission: () => void;
  onCancelCrime: () => void;
  onCancelSideQuest: () => void;
  activeRoleTitle?: string;
  onOpenRoleSelector?: () => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  gta: 'GTA',
  taktis: 'Taktis',
  atas: 'Atas',
};

const QUALITY_LABELS: Record<GraphicsQuality, string> = {
  low: 'Low',
  medium: 'Med',
  high: 'High',
};

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function HudOverlays({
  profile,
  district,
  speedKmh,
  vehicleLabel,
  interactionHint,
  interactionHints,
  activeMission,
  activeCrime,
  activeSideQuest,
  wantedLevel,
  policeEscapeSecLeft,
  worldEvent,
  gameClock,
  attendance,
  workdaysCompleted,
  waypoint,
  playerPos,
  onClearWaypoint,
  cameraMode,
  graphicsQuality,
  onlineCount,
  connState,
  chatMessages,
  muted,
  onToggleMute,
  onCycleCamera,
  onCycleGraphicsQuality,
  onOpenMissions,
  onOpenCareer,
  onOpenLeaderboard,
  onOpenFullMap,
  onOpenShopQuick,
  onOpenEditCharacter,
  onSignOut,
  onSendChat,
  onChatFocusChange,
  onInteractClick,
  onInteractAction,
  onHornClick,
  onTouchVector,
  onTouchPedals,
  onMinimapReady,
  minimapZoom = 1,
  onToggleMinimapZoom,
  onCancelMission,
  onCancelCrime,
  onCancelSideQuest,
  activeRoleTitle,
  onOpenRoleSelector,
}: HudOverlaysProps) {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const chatListRef = useRef<HTMLDivElement | null>(null);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const activeJoyPointerRef = useRef<number | null>(null);
  const pedalRef = useRef<{ boost: boolean; brake: boolean }>({ boost: false, brake: false });

  const [chatText, setChatText] = useState('');
  const [chatCollapsed, setChatCollapsed] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : true
  );
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [gasPressed, setGasPressed] = useState(false);
  const [brakePressed, setBrakePressed] = useState(false);
  const [sirenFlash, setSirenFlash] = useState(false);

  const agency = AGENCY_MAP[profile.agency] || AGENCY_MAP.pemda;
  const rank = getRankByXp(profile.xp);
  const eventSecondsLeft = Math.max(0, Math.ceil((worldEvent.endsAt - Date.now()) / 1000));

  useEffect(() => {
    onMinimapReady(minimapRef.current);
    return () => onMinimapReady(null);
  }, [onMinimapReady]);

  useEffect(() => {
    if (chatListRef.current) {
      chatListRef.current.scrollTop = chatListRef.current.scrollHeight;
    }
  }, [chatMessages, chatCollapsed]);

  useEffect(() => {
    if (wantedLevel <= 0) return;
    const t = window.setInterval(() => setSirenFlash((v) => !v), 360);
    return () => clearInterval(t);
  }, [wantedLevel]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (e.key === 'Enter' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'BUTTON') {
        e.preventDefault();
        setChatCollapsed(false);
        setTimeout(() => chatInputRef.current?.focus(), 20);
      }
      if (e.key === 'Escape' && document.activeElement === chatInputRef.current) {
        chatInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submitChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) {
      chatInputRef.current?.blur();
      return;
    }
    onSendChat(chatText);
    setChatText('');
    chatInputRef.current?.blur();
  };

  const updateJoystickFromClient = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const maxR = rect.width * 0.38;
    const rawX = clientX - (rect.left + rect.width / 2);
    const rawY = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(rawX, rawY);
    const clampedDist = Math.min(dist, maxR);
    const nx = dist > 0.001 ? rawX / dist : 0;
    const ny = dist > 0.001 ? rawY / dist : 0;
    const px = nx * clampedDist;
    const py = ny * clampedDist;
    setKnobOffset({ x: px, y: py });
    onTouchVector(px / maxR, py / maxR);
  };

  const resetJoystick = () => {
    activeJoyPointerRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onTouchVector(0, 0);
  };

  const setBoost = (active: boolean) => {
    pedalRef.current.boost = active;
    setGasPressed(active);
    onTouchPedals(pedalRef.current.boost, pedalRef.current.brake);
  };

  const setBrake = (active: boolean) => {
    pedalRef.current.brake = active;
    setBrakePressed(active);
    onTouchPedals(pedalRef.current.boost, pedalRef.current.brake);
  };

  const eventBannerStyle =
    worldEvent.kind === 'kerusuhan'
      ? 'bg-red-950/94 border-red-500/75 text-red-100'
      : worldEvent.kind === 'banjir_rob'
        ? 'bg-sky-950/94 border-sky-400/75 text-sky-100'
        : worldEvent.kind === 'festival_mangga'
          ? 'bg-amber-950/94 border-amber-400/80 text-amber-100'
          : worldEvent.kind === 'razia'
            ? 'bg-orange-950/94 border-orange-400/75 text-orange-100'
            : worldEvent.kind === 'apel_pagi'
              ? 'bg-emerald-950/94 border-emerald-400/75 text-emerald-100'
              : '';

  const EventIcon =
    worldEvent.kind === 'kerusuhan'
      ? AlertTriangle
      : worldEvent.kind === 'banjir_rob'
        ? CloudRain
        : worldEvent.kind === 'festival_mangga'
          ? Sparkles
          : Clock;

  const ClockIcon =
    gameClock.phase === 'malam'
      ? Moon
      : gameClock.phase === 'sore'
        ? Sunset
        : Sun;

  const clockBadgeStyle =
    gameClock.phase === 'malam'
      ? 'bg-indigo-950/92 border-indigo-400/50 text-indigo-200'
      : gameClock.phase === 'sore'
        ? 'bg-orange-950/92 border-orange-400/55 text-orange-200'
        : 'bg-sky-950/90 border-sky-300/45 text-sky-100';

  const activeHints: InteractionHint[] =
    interactionHints && interactionHints.length > 0
      ? interactionHints
      : interactionHint
        ? [interactionHint]
        : [];

  const inCheckInWindow = gameClock.hourFloat >= 7.0 && gameClock.hourFloat < 7.75 && !attendance.checkedIn && !attendance.missedIn;
  const inCheckInLate = inCheckInWindow && gameClock.hourFloat > 7.5;
  const inCheckOutWindow = gameClock.hourFloat >= 16.0 && gameClock.hourFloat < 20.5 && !attendance.checkedOut && !attendance.missedOut;

  const dailyChecks = [
    {
      key: 'in',
      label: attendance.lateIn ? 'Terlambat' : 'Masuk 07:30',
      done: attendance.checkedIn && !attendance.lateIn,
      late: Boolean(attendance.lateIn),
      missed: attendance.missedIn,
      open: inCheckInWindow,
    },
    {
      key: 'out',
      label: 'Pulang 16:00',
      done: attendance.checkedOut,
      late: false,
      missed: attendance.missedOut,
      open: inCheckOutWindow,
    },
    {
      key: 'misi',
      label: 'Misi',
      done: attendance.dailyMissionDone,
      late: false,
      missed: attendance.missedMission,
      open: !attendance.dailyMissionDone && !attendance.missedMission,
    },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-1.5 sm:p-3 safe-top safe-bottom select-none">
      {/* === TOP HUD BAR (slim mobile-game layout) === */}
      <div className="flex flex-col gap-1">
        <div className="flex items-start justify-between gap-1.5">
          {/* Top-Left: Compact Radar Minimap + District + Quick Chat Toggle */}
          <div className="pointer-events-auto flex flex-col gap-1 shrink-0">
            <div className="relative rounded-xl overflow-hidden border border-slate-300/35 bg-[#0f1722] shadow-lg">
              <canvas
                ref={minimapRef}
                width={220}
                height={176}
                className="block w-[104px] h-[84px] sm:w-[176px] sm:h-[140px]"
              />
              <div className="absolute bottom-1 right-1 flex items-center gap-1">
                {onToggleMinimapZoom && (
                  <button
                    type="button"
                    onClick={onToggleMinimapZoom}
                    title="Zoom Radar"
                    className="px-1.5 py-0.5 rounded bg-slate-900/95 hover:bg-sky-500 hover:text-slate-950 text-[9px] sm:text-[10px] font-mono font-bold text-slate-100 border border-white/25 transition-colors"
                  >
                    {minimapZoom}x
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenFullMap}
                  title="Peta Penuh (M)"
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-900/95 hover:bg-amber-500 hover:text-slate-950 text-[9px] sm:text-[10px] font-bold text-slate-100 border border-white/25 transition-colors"
                >
                  <MapIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  M
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <div className="px-1.5 sm:px-2 py-0.5 rounded bg-slate-950/90 border border-white/15 text-[9px] sm:text-[11px] font-semibold text-amber-200 max-w-[100px] sm:max-w-[175px] truncate">
                {district}
              </div>
              <div
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9px] sm:text-[10px] font-mono tabular-nums font-bold ${clockBadgeStyle}`}
              >
                <ClockIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                <span>H{gameClock.dayNumber}</span>
                <span>{gameClock.formatted}</span>
                <span className="hidden sm:inline font-sans font-semibold opacity-85">
                  {gameClock.phaseLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setChatCollapsed((v) => !v)}
                className="sm:hidden inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-950/90 border border-white/20 text-[9px] font-semibold text-slate-100"
              >
                <MessageSquare className="w-2.5 h-2.5 text-amber-400" />
                <span>{chatCollapsed ? 'Chat' : 'Tutup'}</span>
              </button>
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {dailyChecks.map((item) => (
                <span
                  key={item.key}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border text-[8px] sm:text-[10px] font-bold leading-none ${
                    item.done
                      ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-300'
                      : item.late
                        ? 'bg-amber-950/92 border-amber-400/80 text-amber-200'
                        : item.missed
                          ? 'bg-red-950/90 border-red-400/65 text-red-300'
                          : item.open
                            ? 'bg-amber-950/92 border-amber-400/75 text-amber-200 animate-pulse'
                            : 'bg-slate-950/85 border-white/15 text-slate-400'
                  }`}
                >
                  {item.done ? (
                    <Check className="w-2.5 h-2.5" />
                  ) : item.missed ? (
                    <XCircle className="w-2.5 h-2.5" />
                  ) : (
                    <Clock className="w-2.5 h-2.5" />
                  )}
                  {item.label}
                </span>
              ))}
            </div>
            {(inCheckInWindow || inCheckOutWindow) && (
              <div
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[9px] sm:text-[10px] font-bold max-w-[230px] truncate ${
                  inCheckInLate
                    ? 'bg-red-950/92 border-red-400/75 text-red-200'
                    : 'bg-amber-950/92 border-amber-400/70 text-amber-200'
                }`}
              >
                <Clock className="w-2.5 h-2.5 shrink-0" />
                <span className="truncate">
                  {inCheckInWindow
                    ? inCheckInLate
                      ? 'Terlambat (-Rp 5rb) · Absen [F] (<07:45)'
                      : 'Absen Pagi 07:30 [F] (lupa -Rp 5rb)'
                    : 'Absen Pulang 16:00 [F] (lupa -Rp 5rb)'}
                </span>
              </div>
            )}
            {waypoint && playerPos && (
              <div className="flex items-center justify-between gap-1.5 px-2 py-0.5 rounded bg-cyan-950/92 border border-cyan-400/70 text-[9px] sm:text-[10px] font-bold text-cyan-200 max-w-[165px] sm:max-w-[215px]">
                <span className="inline-flex items-center gap-1 truncate">
                  <Navigation className="w-2.5 h-2.5 text-cyan-300 shrink-0" />
                  <span className="truncate">{waypoint.label}</span>
                  <span className="font-mono text-white shrink-0">
                    {Math.round(Math.hypot(waypoint.x - playerPos.x, waypoint.y - playerPos.y) * 0.6)}m
                  </span>
                </span>
                {onClearWaypoint && (
                  <button
                    type="button"
                    onClick={onClearWaypoint}
                    aria-label="Hapus rute GPS"
                    className="text-cyan-300 hover:text-white shrink-0"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            )}
            {connState !== 'connected' && (
              <div className="px-1.5 py-0.5 rounded bg-amber-950/95 border border-amber-500/60 text-[9px] text-amber-200 max-w-[120px] truncate">
                {connState === 'connecting' ? 'Menyambung...' : 'Reconnect...'}
              </div>
            )}
          </div>

          {/* Center desktop event/mission/wanted stack */}
          <div className="hidden lg:flex flex-col items-center gap-1.5 max-w-md min-w-0">
            {wantedLevel > 0 && (
              <div
                className={`pointer-events-auto flex items-center gap-2 px-4 py-1.5 rounded-lg border shadow-xl text-xs font-bold ${
                  sirenFlash
                    ? 'bg-red-950/95 border-red-400 text-red-100'
                    : 'bg-blue-950/95 border-sky-400 text-sky-100'
                }`}
              >
                <span className="tracking-wide">
                  BURONAN ·{' '}
                  {wantedLevel === 1
                    ? '1 Polisi Lari'
                    : wantedLevel === 2
                      ? '2 Polisi Lari'
                      : wantedLevel === 3
                        ? 'Motor Polisi'
                        : 'Mobil Patroli'}
                </span>
                <span className="inline-flex items-center gap-0.5">
                  {[1, 2, 3, 4].map((idx) => (
                    <Star
                      key={idx}
                      className={`w-3.5 h-3.5 ${
                        idx <= wantedLevel
                          ? sirenFlash
                            ? 'fill-red-400 text-red-300'
                            : 'fill-sky-300 text-sky-200'
                          : 'text-slate-600'
                      }`}
                    />
                  ))}
                </span>
                {policeEscapeSecLeft !== null && policeEscapeSecLeft !== undefined && (
                  <span className="ml-1 px-2 py-0.5 rounded bg-emerald-600/80 text-white font-mono text-[10px]">
                    Menghilang {policeEscapeSecLeft}d...
                  </span>
                )}
              </div>
            )}
            {worldEvent.kind !== 'normal' && (
              <div className={`pointer-events-auto flex items-center gap-2 px-3.5 py-1.5 rounded-lg border shadow-lg text-xs ${eventBannerStyle}`}>
                <EventIcon className="w-4 h-4 shrink-0" />
                <span className="font-bold truncate">{worldEvent.title}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-85 shrink-0">
                  {formatTimer(eventSecondsLeft)}
                </span>
              </div>
            )}
            {activeMission && (
              <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-1.5 rounded-lg bg-slate-950/92 border border-amber-500/70 shadow-lg w-full">
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-amber-400 truncate">
                    MISI · {activeMission.targetName}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">{activeMission.title}</div>
                </div>
                <button
                  type="button"
                  onClick={onCancelMission}
                  className="px-2 py-1 rounded text-[10px] font-semibold bg-slate-800 text-slate-200 hover:bg-red-900/70 shrink-0"
                >
                  Batal
                </button>
              </div>
            )}
            {activeCrime && (
              <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-1.5 rounded-lg bg-red-950/94 border border-red-500/80 shadow-lg w-full">
                <Skull className="w-4 h-4 text-red-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-red-300 truncate">
                    KRIMINAL · {activeCrime.targetName}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">{activeCrime.title}</div>
                </div>
                <button
                  type="button"
                  onClick={onCancelCrime}
                  className="px-2 py-1 rounded text-[10px] font-semibold bg-red-900 text-red-100 hover:bg-red-800 shrink-0"
                >
                  Batal
                </button>
              </div>
            )}
            {activeSideQuest && (
              <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-1.5 rounded-lg bg-emerald-950/94 border border-emerald-400/75 shadow-lg w-full">
                <HeartHandshake className="w-4 h-4 text-emerald-300 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-emerald-300 truncate">
                    WARGA · {activeSideQuest.targetName}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">{activeSideQuest.title}</div>
                </div>
                <button
                  type="button"
                  onClick={onCancelSideQuest}
                  className="px-2 py-1 rounded text-[10px] font-semibold bg-emerald-900 text-emerald-100 hover:bg-emerald-800 shrink-0"
                >
                  Batal
                </button>
              </div>
            )}
          </div>

          {/* Top-Right: Compact Status Card + Mobile-Game Icon Bar */}
          <div className="pointer-events-auto flex flex-col items-end gap-1 min-w-0">
            <div className="px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-slate-950/92 border border-white/20 shadow-lg text-right">
              <div className="flex items-center justify-end gap-1 text-[9px] sm:text-xs text-slate-300">
                <span className="font-semibold text-white truncate max-w-[88px] sm:max-w-[140px]">
                  {profile.name}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <button
                  type="button"
                  onClick={onOpenRoleSelector}
                  title="Klik untuk ganti jabatan / peran harian"
                  style={{ color: agency.color }}
                  className="font-bold shrink-0 hover:underline cursor-pointer"
                >
                  {agency.shortName}
                  {activeRoleTitle ? ` · ${activeRoleTitle}` : ''}
                </button>
              </div>
              <div className="flex items-baseline justify-end gap-1.5">
                <div className="font-mono tabular-nums text-[13px] sm:text-lg font-extrabold text-amber-400 leading-tight">
                  {formatRupiah(profile.cash)}
                </div>
              </div>
              <div className="flex items-center justify-end gap-1.5 text-[9px] sm:text-[10px] text-slate-300 font-mono tabular-nums">
                <span className="text-emerald-300 font-semibold">{rank.golongan}</span>
                <span className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-0.5">
                  <Zap className="w-2.5 h-2.5 text-yellow-400" />
                  {profile.energy}%
                </span>
                <span className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-0.5 text-amber-200/90" title="Gajian ASN otomatis setiap 3 hari kerja selesai">
                  <Clock className="w-2.5 h-2.5 text-amber-400" />
                  Hari Kerja: {workdaysCompleted}/3
                </span>
                <span className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-0.5">
                  <Users className="w-2.5 h-2.5 text-sky-400" />
                  {onlineCount}
                </span>
              </div>
              <div className="mt-0.5 h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    profile.energy > 45
                      ? 'bg-emerald-400'
                      : profile.energy > 20
                        ? 'bg-amber-400'
                        : 'bg-red-500'
                  }`}
                  style={{ width: `${Math.max(4, Math.min(100, profile.energy))}%` }}
                />
              </div>
            </div>

            {/* Mobile-friendly action bar */}
            <div className="flex items-center justify-end gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenMissions('instansi')}
                title="Misi Instansi & Kriminal"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500 active:bg-amber-400 text-slate-950 text-[10px] sm:text-[11px] font-extrabold shadow shrink-0"
              >
                <Briefcase className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Misi</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenMissions('kriminal')}
                title="Misi Gelap (Kriminal)"
                className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-lg bg-red-600 active:bg-red-500 text-white text-[10px] sm:text-[11px] font-bold shadow shrink-0"
              >
                <Skull className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span className="hidden sm:inline">Gelap</span>
              </button>
              <button
                type="button"
                onClick={onOpenShopQuick}
                title="Mall, Swalayan & Showroom Mobil"
                className="p-1 sm:p-1.5 rounded-lg bg-slate-950/92 text-sky-300 border border-white/20 shrink-0"
              >
                <Store className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenCareer}
                title="Karier & Slip Gaji"
                className="p-1 sm:p-1.5 rounded-lg bg-slate-950/92 text-emerald-300 border border-white/20 shrink-0"
              >
                <Wallet className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onCycleCamera}
                title="Ganti Sudut Kamera (C)"
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-950/92 text-slate-200 border border-white/20 text-[10px] font-mono shrink-0"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{CAMERA_LABELS[cameraMode]}</span>
              </button>
              <button
                type="button"
                onClick={onCycleGraphicsQuality}
                title="Kualitas Grafis: Low / Medium / High"
                className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 sm:py-1.5 rounded-lg bg-slate-950/92 border text-[10px] font-mono shrink-0 ${
                  graphicsQuality === 'low'
                    ? 'text-emerald-300 border-emerald-400/40'
                    : graphicsQuality === 'medium'
                      ? 'text-amber-300 border-amber-400/40'
                      : 'text-sky-300 border-sky-400/40'
                }`}
              >
                <Gauge className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{QUALITY_LABELS[graphicsQuality]}</span>
              </button>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                title="Papan Skor (Tab)"
                className="p-1 sm:p-1.5 rounded-lg bg-slate-950/92 text-amber-400 border border-white/20 shrink-0"
              >
                <Trophy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onOpenEditCharacter}
                title="Profil Karakter"
                className="p-1 sm:p-1.5 rounded-lg bg-slate-950/92 text-slate-200 border border-white/20 shrink-0"
              >
                <UserCog className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                title={muted ? 'Aktifkan Suara' : 'Matikan Suara'}
                className="p-1 sm:p-1.5 rounded-lg bg-slate-950/92 text-slate-200 border border-white/20 shrink-0"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Keluar Akun"
                className="p-1 sm:p-1.5 rounded-lg bg-slate-950/92 text-red-300 border border-white/20 shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Mobile Wanted Stars badge right under buttons */}
            {wantedLevel > 0 && (
              <div
                className={`lg:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold shadow ${
                  sirenFlash
                    ? 'bg-red-950/95 border-red-400 text-red-100'
                    : 'bg-blue-950/95 border-sky-400 text-sky-100'
                }`}
              >
                <span>
                  {wantedLevel === 1
                    ? 'LARI'
                    : wantedLevel === 2
                      ? '2 POL'
                      : wantedLevel === 3
                        ? 'MOTOR'
                        : 'MOBIL'}
                </span>
                {[1, 2, 3, 4].map((idx) => (
                  <Star
                    key={idx}
                    className={`w-3 h-3 ${
                      idx <= wantedLevel
                        ? sirenFlash
                          ? 'fill-red-400 text-red-300'
                          : 'fill-sky-300 text-sky-200'
                        : 'text-slate-600'
                    }`}
                  />
                ))}
                {policeEscapeSecLeft !== null && policeEscapeSecLeft !== undefined && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white font-mono text-[9px]">
                    {policeEscapeSecLeft}d
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Mobile/Tablet compact stacked banners */}
        <div className="flex lg:hidden flex-col gap-1 items-stretch max-w-full">
          {worldEvent.kind !== 'normal' && (
            <div className={`pointer-events-auto flex items-center justify-between gap-2 px-2 py-1 rounded-lg border text-[10px] shadow ${eventBannerStyle}`}>
              <div className="flex items-center gap-1 min-w-0">
                <EventIcon className="w-3 h-3 shrink-0" />
                <span className="font-bold truncate">{worldEvent.title}</span>
              </div>
              <span className="font-mono tabular-nums shrink-0">{formatTimer(eventSecondsLeft)}</span>
            </div>
          )}
          {activeMission && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-slate-950/92 border border-amber-500/70 text-[10px] shadow">
              <div className="min-w-0 truncate">
                <span className="text-amber-400 font-bold mr-1">MISI:</span>
                <span className="text-white">{activeMission.targetName}</span>
              </div>
              <button type="button" onClick={onCancelMission} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 shrink-0">
                Batal
              </button>
            </div>
          )}
          {activeCrime && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-red-950/94 border border-red-400/80 text-[10px] shadow">
              <div className="min-w-0 truncate">
                <span className="text-red-300 font-bold mr-1">KRIMINAL:</span>
                <span className="text-white">{activeCrime.targetName}</span>
              </div>
              <button type="button" onClick={onCancelCrime} className="px-1.5 py-0.5 rounded bg-red-900 text-red-100 shrink-0">
                Batal
              </button>
            </div>
          )}
          {activeSideQuest && (
            <div className="pointer-events-auto flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-emerald-950/94 border border-emerald-400/75 text-[10px] shadow">
              <div className="min-w-0 truncate">
                <span className="text-emerald-300 font-bold mr-1">WARGA:</span>
                <span className="text-white">{activeSideQuest.targetName}</span>
              </div>
              <button type="button" onClick={onCancelSideQuest} className="px-1.5 py-0.5 rounded bg-emerald-900 text-emerald-100 shrink-0">
                Batal
              </button>
            </div>
          )}
        </div>
      </div>

      {/* === FLOATING MOBILE CHAT DRAWER (only when expanded on phone) === */}
      {!chatCollapsed && (
        <div className="pointer-events-auto sm:hidden mx-auto w-full max-w-sm rounded-xl bg-slate-950/95 border border-white/20 overflow-hidden shadow-2xl">
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 text-[11px] font-bold text-amber-300">
            <span>Chat Kota Indramayu</span>
            <button type="button" onClick={() => setChatCollapsed(true)} className="text-slate-300">
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
          <div
            ref={chatListRef}
            className="chat-scroll max-h-[110px] overflow-y-auto px-3 py-1.5 space-y-1 text-[11px]"
          >
            {chatMessages.length === 0 ? (
              <div className="text-slate-500 italic">Belum ada obrolan.</div>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className={m.system ? 'text-amber-300 italic' : 'text-slate-100 leading-snug'}>
                  {!m.system && (
                    <>
                      <span
                        className="font-semibold mr-1"
                        style={{ color: AGENCY_MAP[m.agency]?.color || '#f59e0b' }}
                      >
                        [{AGENCY_MAP[m.agency]?.shortName || 'ASN'}]
                      </span>
                      <span className="font-semibold text-white mr-1">{m.name}:</span>
                    </>
                  )}
                  <span className="break-words">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form onSubmit={submitChat} className="flex items-center border-t border-white/10 bg-slate-900">
            <input
              ref={chatInputRef}
              type="text"
              maxLength={CHAT_MAX_LENGTH}
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onFocus={() => onChatFocusChange(true)}
              onBlur={() => onChatFocusChange(false)}
              placeholder="Tulis pesan..."
              className="flex-1 min-w-0 bg-transparent px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
            <button type="submit" aria-label="Kirim pesan" className="p-2 text-amber-400 shrink-0">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* === BOTTOM CONTROLS === */}
      <div className="flex items-end justify-between gap-2">
        {/* DESKTOP Bottom-Left Chat */}
        <div
          className={`pointer-events-auto hidden sm:block rounded-xl bg-slate-950/92 border border-white/15 overflow-hidden shadow-xl transition-all ${
            chatCollapsed ? 'w-auto' : 'w-[300px] lg:w-[330px]'
          }`}
        >
          <button
            type="button"
            onClick={() => setChatCollapsed((v) => !v)}
            className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-[11px] font-semibold text-slate-200 hover:bg-white/5 border-b border-white/10"
          >
            <span className="inline-flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-amber-400" />
              <span>Chat Kota</span>
            </span>
            {chatCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {!chatCollapsed && (
            <>
              <div
                ref={chatListRef}
                className="chat-scroll max-h-[135px] overflow-y-auto px-3 py-2 space-y-1 text-xs"
              >
                {chatMessages.length === 0 ? (
                  <div className="text-slate-500 italic">Belum ada obrolan.</div>
                ) : (
                  chatMessages.map((m) => (
                    <div key={m.id} className={m.system ? 'text-amber-300/95 italic' : 'text-slate-100 leading-snug'}>
                      {!m.system && (
                        <>
                          <span
                            className="font-semibold mr-1"
                            style={{ color: AGENCY_MAP[m.agency]?.color || '#f59e0b' }}
                          >
                            [{AGENCY_MAP[m.agency]?.shortName || 'ASN'}]
                          </span>
                          <span className="font-semibold text-white mr-1">{m.name}:</span>
                        </>
                      )}
                      <span className="break-words">{m.text}</span>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={submitChat} className="flex items-center border-t border-white/10 bg-slate-900">
                <input
                  ref={chatInputRef}
                  type="text"
                  maxLength={CHAT_MAX_LENGTH}
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onFocus={() => onChatFocusChange(true)}
                  onBlur={() => onChatFocusChange(false)}
                  placeholder="Tulis pesan..."
                  className="flex-1 min-w-0 bg-transparent px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Kirim pesan"
                  className="p-2 text-amber-400 hover:text-amber-300 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </>
          )}
        </div>

        {/* MOBILE Bottom-Left: Authentic Virtual Thumbstick */}
        <div className="pointer-events-auto sm:hidden flex items-end pb-1 pl-0.5">
          <div
            ref={joyRef}
            onPointerDown={(e) => {
              activeJoyPointerRef.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateJoystickFromClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (activeJoyPointerRef.current !== e.pointerId) return;
              updateJoystickFromClient(e.clientX, e.clientY);
            }}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            className="relative w-[108px] h-[108px] rounded-full bg-slate-950/65 border-2 border-white/30 flex items-center justify-center touch-none shadow-2xl"
          >
            <div className="w-16 h-16 rounded-full border border-white/12 pointer-events-none" />
            <div
              className="absolute w-11 h-11 rounded-full bg-amber-400/90 border-2 border-amber-200 shadow-lg pointer-events-none"
              style={{
                transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
              }}
            />
          </div>
        </div>

        {/* Center separated interaction prompts (desktop): [E] Masuk/Keluar, [F] Bicara/Beli/Absen, [R] Mencuri */}
        {activeHints.length > 0 && (
          <div className="pointer-events-auto hidden sm:flex flex-wrap items-center justify-center gap-2">
            {activeHints.map((hint) => (
              <button
                key={`${hint.key}:${hint.kind}`}
                type="button"
                onClick={() => (onInteractAction ? onInteractAction(hint.key) : onInteractClick())}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-bold shadow-xl transition-colors whitespace-nowrap shrink-0 ${
                  hint.key === 'R'
                    ? 'bg-red-950/95 hover:bg-red-600 text-red-100 border-red-400'
                    : hint.key === 'F'
                      ? 'bg-emerald-950/95 hover:bg-emerald-500 hover:text-slate-950 text-emerald-100 border-emerald-400'
                      : 'bg-slate-950/95 hover:bg-amber-500 hover:text-slate-950 text-amber-200 border-amber-400/80'
                }`}
              >
                <span
                  className={`px-1.5 py-0.5 rounded font-mono font-bold text-[11px] ${
                    hint.key === 'R'
                      ? 'bg-red-500 text-white'
                      : hint.key === 'F'
                        ? 'bg-emerald-400 text-slate-950'
                        : 'bg-amber-500 text-slate-950'
                  }`}
                >
                  {hint.key}
                </span>
                <span>{hint.label}</span>
              </button>
            ))}
          </div>
        )}

        {/* Right: Speedometer + Mobile Game Action Pad */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          {vehicleLabel && (
            <div className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl bg-slate-950/92 border border-white/20 text-right shadow-xl">
              <div className="inline-flex items-center gap-1 text-[9px] sm:text-[11px] text-slate-300 max-w-[130px] truncate">
                <Car className="w-3 h-3 text-amber-400 shrink-0" />
                <span className="truncate">{vehicleLabel}</span>
              </div>
              <div className="font-mono tabular-nums text-base sm:text-2xl font-extrabold text-white leading-none mt-0.5">
                {speedKmh} <span className="text-[9px] sm:text-xs font-normal text-slate-400">km/j</span>
              </div>
            </div>
          )}

          {/* MOBILE Right-Thumb Action Buttons (GAS / REM / LARI / E / H / C) */}
          <div className="flex sm:hidden flex-col items-end gap-1.5 pb-1 pr-0.5">
            {activeHints.map((hint) => (
              <button
                key={`m:${hint.key}:${hint.kind}`}
                type="button"
                onClick={() => (onInteractAction ? onInteractAction(hint.key) : onInteractClick())}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl font-extrabold text-[11px] shadow-xl max-w-[190px] truncate border ${
                  hint.key === 'R'
                    ? 'bg-red-600 text-white border-red-300'
                    : hint.key === 'F'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                      : 'bg-amber-500 text-slate-950 border-amber-200'
                }`}
              >
                <span className="px-1 py-0.5 rounded bg-black/25 font-mono text-[10px] leading-none">
                  {hint.key}
                </span>
                <span className="truncate">{hint.label}</span>
              </button>
            ))}
            <div className="flex items-end gap-1.5">
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={onCycleCamera}
                  className="w-10 h-10 rounded-full bg-slate-950/88 border border-white/30 text-slate-100 text-[10px] font-bold shadow-lg"
                >
                  C
                </button>
                {vehicleLabel && (
                  <button
                    type="button"
                    onClick={onHornClick}
                    className="w-10 h-10 rounded-full bg-slate-950/88 border border-amber-400/60 text-amber-300 text-[10px] font-bold shadow-lg"
                  >
                    H
                  </button>
                )}
              </div>

              {vehicleLabel ? (
                <div className="flex items-end gap-1.5 touch-none">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setBrake(true);
                    }}
                    onPointerUp={() => setBrake(false)}
                    onPointerCancel={() => setBrake(false)}
                    className={`w-[54px] h-[54px] rounded-2xl border-2 text-[11px] font-extrabold shadow-xl transition-transform ${
                      brakePressed
                        ? 'bg-red-500 border-red-200 text-white scale-95'
                        : 'bg-red-950/90 border-red-400/80 text-red-100'
                    }`}
                  >
                    REM
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setBoost(true);
                    }}
                    onPointerUp={() => setBoost(false)}
                    onPointerCancel={() => setBoost(false)}
                    className={`w-[64px] h-[74px] rounded-2xl border-2 text-xs font-extrabold shadow-xl transition-transform ${
                      gasPressed
                        ? 'bg-emerald-400 border-white text-slate-950 scale-95'
                        : 'bg-emerald-600/95 border-emerald-200/80 text-white'
                    }`}
                  >
                    GAS
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setBoost(true);
                  }}
                  onPointerUp={() => setBoost(false)}
                  onPointerCancel={() => setBoost(false)}
                  className={`w-[68px] h-[68px] rounded-full border-2 text-xs font-extrabold shadow-xl touch-none transition-transform ${
                    gasPressed
                      ? 'bg-amber-400 border-white text-slate-950 scale-95'
                      : 'bg-slate-950/88 border-amber-400/80 text-amber-300'
                  }`}
                >
                  LARI
                </button>
              )}
            </div>
          </div>

          {/* Desktop subtle controls hint */}
          <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-300 px-2.5 py-1 rounded bg-slate-950/85 border border-white/10">
            <span>WASD Gerak</span>
            <span aria-hidden="true">·</span>
            <span>Shift Lari</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-300">E Masuk</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300">F Interaksi/Absen</span>
            <span aria-hidden="true">·</span>
            <span className="text-red-300">R Curi</span>
            <span aria-hidden="true">·</span>
            <span>C Kamera</span>
          </div>
        </div>
      </div>
    </div>
  );
}
