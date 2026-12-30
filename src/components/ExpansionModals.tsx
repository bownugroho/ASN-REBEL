import {
  Briefcase,
  Check,
  HeartPulse,
  Home,
  MapPin,
  Mic2,
  MoonStar,
  Sparkles,
  X,
  Zap,
  AlertTriangle,
  Droplets,
} from 'lucide-react';
import {
  AGENCY_MAP,
  type AgencyId,
  type AgencyRoleDef,
  formatRupiah,
  getRolesForAgency,
  HIDDEN_SPA_INFO,
  type HospitalServiceInfo,
  type KaraokeServiceInfo,
  type OwnedPropertyRecord,
  type PropertyDef,
} from '../shared/types';

interface RoleSelectorModalProps {
  agency: AgencyId;
  activeRoleId: string;
  onSelectRole: (role: AgencyRoleDef) => void;
  onClose: () => void;
}

export function RoleSelectorModal({
  agency,
  activeRoleId,
  onSelectRole,
  onClose,
}: RoleSelectorModalProps) {
  const ag = AGENCY_MAP[agency] || AGENCY_MAP.pemda;
  const roles = getRolesForAgency(agency);

  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-4 safe-top safe-bottom">
      <div className="w-full max-w-2xl bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[88dvh]">
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <Briefcase className="w-5 h-5 shrink-0" style={{ color: ag.color }} />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-white truncate">
                Pilih Jabatan · {ag.shortName}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Setiap jabatan membuka daftar misi harian &amp; titik tugas yang berbeda.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 gap-3">
          {roles.map((r) => {
            const active = r.id === activeRoleId;
            return (
              <div
                key={r.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  active
                    ? 'bg-amber-950/35 border-amber-400/70'
                    : 'bg-slate-950/70 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm sm:text-base text-white">
                        {r.title}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                        style={{ backgroundColor: r.color }}
                      >
                        {r.division}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-300 leading-relaxed">{r.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectRole(r)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 inline-flex items-center gap-1 ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    {active ? 'Aktif' : 'Pilih'}
                  </button>
                </div>

                <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap gap-1.5">
                  {r.missionTemplates.map((mt) => (
                    <span
                      key={mt.title}
                      className="px-2 py-0.5 rounded bg-slate-900 border border-white/10 text-[10px] text-slate-300"
                    >
                      • {mt.title}
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface PropertyModalProps {
  property: PropertyDef;
  owner?: OwnedPropertyRecord;
  playerCash: number;
  busy?: boolean;
  onBuy: () => void;
  onRest: () => void;
  onClose: () => void;
}

export function PropertyModal({
  property,
  owner,
  playerCash,
  busy,
  onBuy,
  onRest,
  onClose,
}: PropertyModalProps) {
  const canAfford = playerCash >= property.price;
  const isLand = property.kind === 'land';

  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md bg-slate-900 border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <Home className={`w-5 h-5 shrink-0 ${isLand ? 'text-amber-400' : 'text-sky-400'}`} />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">
                {property.name}
              </h2>
              <p className="text-[11px] text-slate-400 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0" />
                {property.district} · {isLand ? 'Tanah Kavling' : 'Rumah Jadi'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">{property.description}</p>

          <div className="rounded-xl bg-slate-950/80 border border-white/10 p-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {owner ? 'Status Kepemilikan' : 'Harga Jual'}
              </div>
              <div className="text-base font-extrabold text-amber-400 font-mono">
                {owner ? `Milik: ${owner.ownerName}` : formatRupiah(property.price)}
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded text-[10px] font-bold ${
                owner
                  ? owner.isPlayer
                    ? 'bg-emerald-900/80 text-emerald-200 border border-emerald-400/50'
                    : 'bg-slate-800 text-slate-300 border border-white/15'
                  : 'bg-amber-900/60 text-amber-200 border border-amber-400/50'
              }`}
            >
              {owner ? (owner.isPlayer ? 'Properti Anda' : 'Terjual (NPC)') : 'DIJUAL'}
            </span>
          </div>

          {!owner ? (
            <button
              type="button"
              disabled={!canAfford || busy}
              onClick={onBuy}
              className={`w-full py-2.5 rounded-xl font-bold text-sm transition-colors ${
                canAfford && !busy
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {canAfford
                ? `Beli Properti · ${formatRupiah(property.price)}`
                : `Uang Kurang (Saldo: ${formatRupiah(playerCash)})`}
            </button>
          ) : owner.isPlayer ? (
            <button
              type="button"
              onClick={onRest}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm inline-flex items-center justify-center gap-1.5"
            >
              <Zap className="w-4 h-4" />
              Istirahat di Properti (Pulihkan Energi +{property.energyRestore}%)
            </button>
          ) : (
            <p className="text-[11px] text-slate-400 text-center">
              Lahan ini sudah dibeli oleh warga lokal Indramayu.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface HospitalModalProps {
  hospital: HospitalServiceInfo;
  playerCash: number;
  playerEnergy: number;
  busy?: boolean;
  onHeal: () => void;
  onClose: () => void;
}

export function HospitalModal({
  hospital,
  playerCash,
  playerEnergy,
  busy,
  onHeal,
  onClose,
}: HospitalModalProps) {
  const canAfford = playerCash >= hospital.fee;
  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md bg-slate-900 border border-teal-400/35 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-teal-950/50">
          <div className="flex items-center gap-2 min-w-0">
            <HeartPulse className="w-5 h-5 text-teal-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">{hospital.name}</h2>
              <p className="text-[11px] text-teal-200/80 truncate">Pelayanan Kesehatan &amp; Pemulihan</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">{hospital.description}</p>
          <div className="flex items-center justify-between rounded-xl bg-slate-950/80 border border-white/10 p-3 text-xs">
            <span className="text-slate-400">Biaya Pemeriksaan</span>
            <span className="font-mono font-bold text-teal-300">{formatRupiah(hospital.fee)}</span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-950/80 border border-white/10 p-3 text-xs">
            <span className="text-slate-400">Energi Saat Ini → Pulih</span>
            <span className="font-mono font-bold text-emerald-300">
              {playerEnergy}% → {Math.min(100, Math.max(playerEnergy, hospital.energyRestore))}%
            </span>
          </div>
          <button
            type="button"
            disabled={!canAfford || busy}
            onClick={onHeal}
            className={`w-full py-2.5 rounded-xl font-bold text-sm ${
              canAfford && !busy
                ? 'bg-teal-500 hover:bg-teal-400 text-slate-950'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            {canAfford ? `Berobat & Pulihkan Stamina` : 'Uang Tidak Cukup'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface KaraokeModalProps {
  venue: KaraokeServiceInfo;
  playerCash: number;
  busy?: boolean;
  onSing: () => void;
  onClose: () => void;
}

export function KaraokeModal({ venue, playerCash, busy, onSing, onClose }: KaraokeModalProps) {
  const canAfford = playerCash >= venue.fee;
  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md bg-slate-900 border border-fuchsia-400/40 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-fuchsia-950/55">
          <div className="flex items-center gap-2 min-w-0">
            <Mic2 className="w-5 h-5 text-fuchsia-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">{venue.name}</h2>
              <p className="text-[11px] text-fuchsia-200/80 truncate">Hiburan Malam &amp; Relaksasi</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">{venue.tagline}</p>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] text-slate-400">Tarif</div>
              <div className="text-xs font-mono font-bold text-amber-300">{formatRupiah(venue.fee)}</div>
            </div>
            <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] text-slate-400">Energi</div>
              <div className="text-xs font-mono font-bold text-emerald-300">+{venue.energyRestore}%</div>
            </div>
            <div className="rounded-lg bg-slate-950/80 border border-white/10 p-2">
              <div className="text-[10px] text-slate-400">Morale/Rebel</div>
              <div className="text-xs font-mono font-bold text-fuchsia-300">+{venue.rebelGain}</div>
            </div>
          </div>
          <button
            type="button"
            disabled={!canAfford || busy}
            onClick={onSing}
            className={`w-full py-2.5 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-1.5 ${
              canAfford && !busy
                ? 'bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {canAfford ? 'Nyanyi & Nongkrong!' : 'Saldo Kurang'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface HiddenVenueModalProps {
  playerCash: number;
  busy?: boolean;
  onEnter: () => void;
  onClose: () => void;
}

export function HiddenVenueModal({ playerCash, busy, onEnter, onClose }: HiddenVenueModalProps) {
  const canAfford = playerCash >= HIDDEN_SPA_INFO.fee;
  return (
    <div className="fixed inset-0 z-50 bg-black/86 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md bg-zinc-900 border border-rose-500/45 rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-rose-950/55">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white truncate">
                {HIDDEN_SPA_INFO.name}
              </h2>
              <p className="text-[11px] text-rose-200/80 truncate">Lokasi Rahasia Gang Belakang</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-300 leading-relaxed">{HIDDEN_SPA_INFO.description}</p>
          <div className="rounded-xl bg-zinc-950 border border-rose-500/25 p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-400">Tarif Rahasia</span>
              <span className="font-mono font-bold text-amber-300">{formatRupiah(HIDDEN_SPA_INFO.fee)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Efek</span>
              <span className="text-emerald-300 font-semibold">
                Energi +{HIDDEN_SPA_INFO.energyRestore}% · Rebel +{HIDDEN_SPA_INFO.rebelGain}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Risiko</span>
              <span className="text-rose-300 font-semibold">45% Kemungkinan Kepergok Razia (+1 ★)</span>
            </div>
          </div>
          <button
            type="button"
            disabled={!canAfford || busy}
            onClick={onEnter}
            className={`w-full py-2.5 rounded-xl font-bold text-sm ${
              canAfford && !busy
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
            }`}
          >
            {canAfford ? 'Masuk Diam-Diam...' : 'Saldo Tidak Cukup'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MasjidActionBanner({ kind }: { kind: 'wudhu' | 'sholat' }) {
  return (
    <div className="pointer-events-none fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 px-5 py-3.5 rounded-2xl bg-emerald-950/95 border border-emerald-400/70 shadow-2xl flex items-center gap-3 text-emerald-100">
      {kind === 'wudhu' ? (
        <Droplets className="w-6 h-6 text-sky-300 animate-pulse" />
      ) : (
        <MoonStar className="w-6 h-6 text-amber-300 animate-pulse" />
      )}
      <div>
        <div className="font-bold text-sm">
          {kind === 'wudhu' ? 'Sedang Berwudhu...' : 'Sedang Menunaikan Sholat...'}
        </div>
        <div className="text-[11px] text-emerald-200/85">
          {kind === 'wudhu'
            ? 'Menyucikan diri dengan air wudhu yang sejuk.'
            : 'Menenangkan hati, memulihkan stamina & meredakan ketegangan.'}
        </div>
      </div>
    </div>
  );
}
