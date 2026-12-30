import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Banknote,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Fish,
  Handshake,
  Landmark,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AGENCY_MAP,
  type AgencyId,
  CharacterProfile,
  FISH_CATCHES,
  FishCatchDef,
  formatRupiah,
  type MoneyRequestPayload,
  type NetPlayer,
  SHOP_ITEMS,
  type TradeSessionPayload,
} from '../shared/types';
import type { MppCounterDef } from '../game/mppInterior';
import type { OfficeCoworkerDef, WorkplaceInteriorId } from '../game/officeInterior';

// =========================================================================
// 1. BANK BRI MODAL (Deposit / Withdraw Cash Safely)
// =========================================================================

interface BankBriModalProps {
  profile: CharacterProfile;
  busy: boolean;
  onClose: () => void;
  onTransfer: (amount: number, direction: 'deposit' | 'withdraw') => Promise<void>;
}

export const BankBriModal: React.FC<BankBriModalProps> = ({
  profile,
  busy,
  onClose,
  onTransfer,
}) => {
  const [direction, setDirection] = useState<'deposit' | 'withdraw'>('deposit');
  const [rawAmount, setRawAmount] = useState<string>('100000');
  const [error, setError] = useState<string | null>(null);

  const bankBal = Math.max(0, Math.round(profile.bankBalance || 0));
  const walletBal = Math.max(0, Math.round(profile.cash || 0));
  const maxBal = direction === 'deposit' ? walletBal : bankBal;

  const parsed = Math.max(0, Math.floor(Number(rawAmount.replace(/[^0-9]/g, '')) || 0));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (parsed <= 0) {
      setError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (parsed > maxBal) {
      setError(
        direction === 'deposit'
          ? 'Uang tunai di dompet tidak cukup.'
          : 'Saldo Bank BRI tidak cukup.'
      );
      return;
    }
    try {
      await onTransfer(parsed, direction);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaksi gagal.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#f37021]/40 bg-[#0b1728] text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-[#003d79] to-[#0052a3] border-b-2 border-[#f37021]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white text-[#003d79] flex items-center justify-center shadow">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-wide leading-tight text-white">
                BANK BRI • ATM GALERI
              </h2>
              <p className="text-[11px] text-amber-200 font-semibold">
                Cabang Indramayu • Simpanan Aman dari Tilang/Polisi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
            aria-label="Tutup Bank BRI"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                <Wallet className="w-3.5 h-3.5 text-emerald-400" />
                Tunai (Dompet)
              </div>
              <div className="mt-1 font-mono text-base font-bold text-emerald-300">
                {formatRupiah(walletBal)}
              </div>
            </div>
            <div className="rounded-xl border border-[#0052a3]/60 bg-[#003d79]/30 p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-sky-200">
                <CreditCard className="w-3.5 h-3.5 text-[#f37021]" />
                Tabungan BRI (Aman)
              </div>
              <div className="mt-1 font-mono text-base font-bold text-white">
                {formatRupiah(bankBal)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setDirection('deposit');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                direction === 'deposit'
                  ? 'bg-[#003d79] text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Setor ke BRI
            </button>
            <button
              type="button"
              onClick={() => {
                setDirection('withdraw');
                setError(null);
              }}
              className={`py-2 rounded-lg text-xs font-bold transition ${
                direction === 'withdraw'
                  ? 'bg-[#f37021] text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Tarik Tunai
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1.5">
                Nominal ({direction === 'deposit' ? 'Setor' : 'Tarik'})
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={rawAmount}
                onChange={(e) => setRawAmount(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-[#f37021]"
                placeholder="100000"
              />
              <div className="mt-2 grid grid-cols-3 gap-2">
                {[0.25, 0.5, 1].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setRawAmount(String(Math.floor(maxBal * pct)))}
                    className="py-1.5 rounded-lg text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-sky-200 border border-slate-700"
                  >
                    {pct === 1 ? 'Semua' : `${Math.round(pct * 100)}%`}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/30 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || maxBal <= 0}
              className={`w-full py-2.5 rounded-xl font-bold text-sm transition ${
                direction === 'deposit'
                  ? 'bg-[#0052a3] hover:bg-[#0066cc] text-white'
                  : 'bg-[#f37021] hover:bg-[#ff7f2e] text-white'
              } disabled:opacity-50`}
            >
              {busy
                ? 'Memproses...'
                : direction === 'deposit'
                  ? `Setor ${formatRupiah(parsed)} ke Bank BRI`
                  : `Tarik ${formatRupiah(parsed)} ke Dompet`}
            </button>
          </form>

          <p className="text-[11px] text-slate-400 flex items-start gap-1.5 leading-snug">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
            Uang di rekening Bank BRI tidak ikut terpotong saat terkena denda/tilang penangkapan polisi.
          </p>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 2. PASAR IKAN KARANGSONG MODAL (Sell Caught Fish to Bu Karsini)
// =========================================================================

interface FishMarketModalProps {
  profile: CharacterProfile;
  busy: boolean;
  onClose: () => void;
  onSell: (fishId: string | 'all', payout: number, remainingIds: string[]) => Promise<void>;
}

export const FishMarketModal: React.FC<FishMarketModalProps> = ({
  profile,
  busy,
  onClose,
  onSell,
}) => {
  const fishIds = useMemo(() => (Array.isArray(profile.fishIds) ? profile.fishIds : []), [profile.fishIds]);

  const grouped = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of fishIds) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    const items: Array<{ def: FishCatchDef; qty: number; subtotal: number }> = [];
    counts.forEach((qty, id) => {
      const def = FISH_CATCHES.find((f) => f.id === id);
      if (def) {
        items.push({ def, qty, subtotal: def.price * qty });
      }
    });
    return items;
  }, [fishIds]);

  const totalPayout = useMemo(() => grouped.reduce((acc, g) => acc + g.subtotal, 0), [grouped]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-sky-500/40 bg-[#0b1522] text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-sky-900 to-cyan-800 border-b border-sky-400/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-300/40 flex items-center justify-center">
              <Fish className="w-5 h-5 text-sky-200" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-wide text-white leading-tight">
                PASAR IKAN KARANGSONG
              </h2>
              <p className="text-[11px] text-sky-100/90">
                Bu Karsini · Pengepul Ikan Segar ({fishIds.length}/30 ekor)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            aria-label="Tutup Pasar Ikan"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {grouped.length === 0 ? (
            <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-6 text-center space-y-2">
              <Fish className="w-9 h-9 text-sky-400/70 mx-auto" />
              <p className="text-sm font-semibold text-slate-200">Keranjang ikan masih kosong</p>
              <p className="text-xs text-slate-400">
                Memancing dulu di <span className="text-sky-300 font-semibold">Dermaga Pancing Karangsong</span> atau <span className="text-sky-300 font-semibold">Spot Mancing Cimanuk</span>, lalu jual hasil tangkapanmu di sini.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {grouped.map(({ def, qty, subtotal }) => (
                  <div
                    key={def.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {def.name}{' '}
                        <span className="text-xs font-mono text-sky-300">×{qty}</span>
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatRupiah(def.price)}/ekor · Total {formatRupiah(subtotal)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const remaining = fishIds.filter((id) => id !== def.id);
                        onSell(def.id, subtotal, remaining);
                      }}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold disabled:opacity-50"
                    >
                      Jual
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-xl bg-sky-950/60 border border-sky-500/30 px-4 py-3">
                <span className="text-xs font-semibold text-sky-200">Total Harga Semua Ikan</span>
                <span className="font-mono text-base font-extrabold text-amber-300">
                  {formatRupiah(totalPayout)}
                </span>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => onSell('all', totalPayout, [])}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition disabled:opacity-50"
              >
                {busy ? 'Menjual...' : `Jual Semua Ikan (+${formatRupiah(totalPayout)})`}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 3. MALL PELAYANAN PUBLIK (MPP) COUNTER MODAL
// =========================================================================

interface MppCounterModalProps {
  counter: MppCounterDef;
  profile: CharacterProfile;
  busy: boolean;
  onClose: () => void;
  onProcess: (counter: MppCounterDef) => Promise<void>;
}

export const MppCounterModal: React.FC<MppCounterModalProps> = ({
  counter,
  profile,
  busy,
  onClose,
  onProcess,
}) => {
  const canAfford = profile.cash >= counter.fee;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/40 bg-[#0d1624] text-slate-100 shadow-2xl overflow-hidden">
        <div
          className="flex items-center justify-between px-5 py-4 border-b border-white/10"
          style={{ background: `linear-gradient(120deg, #0f172a, ${counter.accentColor}44)` }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow"
              style={{ backgroundColor: counter.accentColor }}
            >
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                {counter.name}
              </h2>
              <p className="text-[11px] text-slate-200">{counter.officerName} · {counter.agencyLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
            aria-label="Tutup Loket"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-slate-700/80 bg-slate-900/80 p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <FileText className="w-4 h-4" />
              {counter.docTitle}
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{counter.description}</p>
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-400">Biaya Resmi (PNBP):</span>
              <span className="font-mono font-bold text-emerald-300">
                {counter.fee === 0 ? 'GRATIS (Rp 0)' : formatRupiah(counter.fee)}
              </span>
            </div>
          </div>

          {!canAfford && (
            <div className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/30 rounded-lg px-3 py-2">
              Uang tunai di dompet tidak cukup untuk biaya PNBP {formatRupiah(counter.fee)}.
            </div>
          )}

          <button
            type="button"
            disabled={busy || !canAfford}
            onClick={() => onProcess(counter)}
            className="w-full py-2.5 rounded-xl font-bold text-sm text-white transition disabled:opacity-50 flex items-center justify-center gap-2"
            style={{ backgroundColor: counter.accentColor }}
          >
            <CheckCircle2 className="w-4 h-4" />
            {busy ? 'Memproses...' : 'Urus & Terbitkan Dokumen'}
          </button>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 4. GAME RULES / INTRO MODAL (Shown Immediately on Entering 'playing')
// =========================================================================

interface RulesModalProps {
  onStart: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ onStart }) => {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-amber-400/40 bg-[#0b1320] text-slate-100 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-amber-600/25 via-slate-900 to-sky-600/25 border-b border-white/10">
          <h2 className="font-display text-2xl font-extrabold tracking-wide text-amber-300">
            Aturan Permainan
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Panduan singkat bermain <span className="text-white font-semibold">ASN Rebel — Kota Indramayu Online</span>
          </p>
        </div>

        <div className="p-5 space-y-3 text-xs text-slate-200 max-h-[68vh] overflow-y-auto">
          <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3 space-y-1.5">
            <div className="font-bold text-sky-300">Kontrol & Kamera</div>
            <p className="leading-relaxed text-slate-300">
              <span className="font-mono text-white font-bold">WASD</span> bergerak/setir (relatif kamera GTA) • <span className="font-mono text-white font-bold">Shift</span> lari/gas • <span className="font-mono text-white font-bold">Spasi</span> lompat • Geser mouse untuk putar kamera.
            </p>
            <div className="pt-1 flex flex-wrap gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 font-mono text-emerald-200">
                [E] Masuk/Keluar Gedung & Kendaraan
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/40 font-mono text-sky-200">
                [F] Interaksi / Absen / Beli / Jual
              </span>
              <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 font-mono text-rose-200">
                [R] Aksi Berisiko / Mencuri
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3 space-y-1">
            <div className="font-bold text-amber-300">Absen & Gajian 3 Hari Kerja</div>
            <p className="text-slate-300 leading-relaxed">
              Absen masuk <span className="text-white font-semibold">07:00–07:45</span> (target 07:30) dan absen pulang <span className="text-white font-semibold">16:00–20:30</span> di kantor instansimu. Potongan lupa absen hanya <span className="text-amber-200 font-semibold">Rp 5.000/sesi (Rp 10.000/hari)</span>. Selesaikan <span className="text-amber-200 font-semibold">3 hari kerja penuh (3/3)</span> untuk cairkan gaji ASN otomatis!
            </p>
          </div>

          <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3 space-y-1">
            <div className="font-bold text-rose-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" /> Polisi & Lolos Kejaran
            </div>
            <p className="text-slate-300 leading-relaxed">
              Jika melakukan pelanggaran, polisi memberi jeda reaksi ~2,6 detik dan mengejar lebih lambat dari lari cepat. Putus pandangan di balik gedung atau masuk <span className="text-white font-semibold">Pos Ronda</span> selama <span className="text-white font-semibold">12 detik</span> untuk menghilangkan status buronan.
            </p>
          </div>

          <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-3 space-y-1">
            <div className="font-bold text-emerald-300">Lokasi Penting Indramayu</div>
            <ul className="text-slate-300 space-y-1 list-disc list-inside">
              <li><span className="text-white font-semibold">Bank BRI</span> (Jl. Ahmad Yani / Jatibarang): Setor/tarik uang aman — saldo bank tidak ikut kena tilang polisi.</li>
              <li><span className="text-white font-semibold">Mall Pelayanan Publik</span> (Utara dekat GOR): Masuk <span className="font-mono">[E]</span> untuk layanan KTP, SIM & NPWP/Perizinan.</li>
              <li><span className="text-white font-semibold">Pasar Ikan Karangsong</span> (Pesisir Timur): Jual hasil pancingan ke Bu Karsini (<span className="font-mono">[F]</span>).</li>
            </ul>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-white/10 bg-slate-950/60">
          <button
            type="button"
            onClick={onStart}
            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm tracking-wide transition shadow-lg"
          >
            Mulai Bermain
          </button>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// Helper: Resolve display label for any tradeable item ID (shop item or fish)
// =========================================================================

export function resolveTradeItemLabel(itemId: string): { name: string; tag: string; isFish: boolean } {
  const fish = FISH_CATCHES.find((f) => f.id === itemId);
  if (fish) return { name: fish.name, tag: 'Ikan', isFish: true };
  const shop = SHOP_ITEMS.find((s) => s.id === itemId);
  if (shop) return { name: shop.name, tag: shop.category, isFish: false };
  return { name: itemId, tag: 'Barang', isFish: false };
}

// =========================================================================
// 5. ATTENDANCE STATION MODAL (Mesin Absensi & Papan Kantor)
// =========================================================================

interface AttendanceStationModalProps {
  profile: CharacterProfile;
  workplaceId: WorkplaceInteriorId;
  gameTimeFormatted: string;
  attendanceMode: 'none' | 'in' | 'out';
  checkedInToday: boolean;
  checkedOutToday: boolean;
  onCheckIn: () => void;
  onCheckOut: () => void;
  onOpenMissions: () => void;
  onClose: () => void;
}

export const AttendanceStationModal: React.FC<AttendanceStationModalProps> = ({
  profile,
  workplaceId,
  gameTimeFormatted,
  attendanceMode,
  checkedInToday,
  checkedOutToday,
  onCheckIn,
  onCheckOut,
  onOpenMissions,
  onClose,
}) => {
  const isOwnAgency = workplaceId === profile.agency;
  const meta = workplaceId === 'bank' ? null : AGENCY_MAP[workplaceId];
  const ownMeta = AGENCY_MAP[profile.agency] || AGENCY_MAP.pemda;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-emerald-400/40 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        <div
          className="flex items-center justify-between px-5 py-4 border-b border-white/10"
          style={{ backgroundColor: meta?.color || '#0f766e' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-black/25 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold tracking-wide text-white truncate">
                Mesin Absensi · {meta?.shortName || 'KANTOR'}
              </h2>
              <p className="text-[11px] text-white/90 truncate">{meta?.name || 'Kantor Indramayu'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg bg-black/20 hover:bg-black/35 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-700/80 bg-slate-950/70 px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Clock className="w-4 h-4 text-emerald-400" />
              <span>Jam Kota Indramayu</span>
            </div>
            <span className="font-mono text-base font-extrabold text-amber-300">{gameTimeFormatted} WIB</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div
              className={`rounded-xl border p-3 ${
                checkedInToday
                  ? 'border-emerald-400/50 bg-emerald-950/35 text-emerald-200'
                  : 'border-slate-700 bg-slate-950/50 text-slate-300'
              }`}
            >
              <div className="font-bold">Absen Masuk</div>
              <div className="text-[11px] mt-0.5 opacity-85">
                {checkedInToday ? 'Sudah tercatat ✓' : '07:00 – 07:45 WIB'}
              </div>
            </div>
            <div
              className={`rounded-xl border p-3 ${
                checkedOutToday
                  ? 'border-sky-400/50 bg-sky-950/35 text-sky-200'
                  : 'border-slate-700 bg-slate-950/50 text-slate-300'
              }`}
            >
              <div className="font-bold">Absen Pulang</div>
              <div className="text-[11px] mt-0.5 opacity-85">
                {checkedOutToday ? 'Sudah tercatat ✓' : '16:00 – 20:30 WIB'}
              </div>
            </div>
          </div>
          <div className="text-[11px] text-center text-slate-400">
            Potongan lupa absen: <span className="text-amber-300 font-semibold">Rp 5.000/sesi</span> (maks. <span className="text-amber-300 font-semibold">Rp 10.000/hari</span>)
          </div>

          {!isOwnAgency && (
            <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 p-3 text-xs text-amber-200">
              Ini adalah kantor tamu. Untuk absen resmi, kunjungi kantor instansimu di{' '}
              <strong className="text-white">{ownMeta.name}</strong>.
            </div>
          )}

          <div className="space-y-2">
            <button
              type="button"
              disabled={!isOwnAgency || checkedInToday || attendanceMode !== 'in'}
              onClick={() => {
                onCheckIn();
                onClose();
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-sm transition"
            >
              {checkedInToday ? 'Sudah Absen Masuk' : attendanceMode === 'in' ? 'Absen Masuk Sekarang' : 'Absen Masuk (Belum Waktunya)'}
            </button>
            <button
              type="button"
              disabled={!isOwnAgency || checkedOutToday || attendanceMode !== 'out'}
              onClick={() => {
                onCheckOut();
                onClose();
              }}
              className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-sm transition"
            >
              {checkedOutToday ? 'Sudah Absen Pulang' : attendanceMode === 'out' ? 'Absen Pulang Sekarang' : 'Absen Pulang (Belum Waktunya)'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMissions();
              }}
              className="w-full py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-bold text-sm transition"
            >
              Buka Papan Misi {ownMeta.shortName}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 6. COWORKER DIALOG MODAL (Rekan Kantor — Sapa / Minta Uang / Tukar Barang)
// =========================================================================

interface CoworkerDialogModalProps {
  coworker: OfficeCoworkerDef;
  onGreet: () => void;
  onRequestMoney: (amount: number) => void;
  onOpenTrade: () => void;
  onClose: () => void;
}

export const CoworkerDialogModal: React.FC<CoworkerDialogModalProps> = ({
  coworker,
  onGreet,
  onRequestMoney,
  onOpenTrade,
  onClose,
}) => {
  const [showMoney, setShowMoney] = useState(false);
  const [rawAmt, setRawAmt] = useState('50000');
  const parsed = Math.max(0, Math.min(200000, Math.floor(Number(rawAmt.replace(/[^0-9]/g, '')) || 0)));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        <div
          className="flex items-center justify-between px-5 py-4 border-b border-white/10"
          style={{ backgroundColor: coworker.accentColor }}
        >
          <div className="min-w-0">
            <h2 className="font-display text-lg font-extrabold text-white truncate">{coworker.name}</h2>
            <p className="text-[11px] font-semibold text-white/90 truncate">
              {coworker.role} · {coworker.workplaceName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg bg-black/25 hover:bg-black/40 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-xl border border-slate-700/80 bg-slate-950/70 p-3.5 text-sm text-slate-200 leading-relaxed">
            “{coworker.quote}”
          </div>

          {showMoney ? (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/25 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-emerald-300">Minta Patungan / Pinjam ke {coworker.name}</div>
              <input
                type="text"
                inputMode="numeric"
                value={rawAmt}
                onChange={(e) => setRawAmt(e.target.value)}
                placeholder="Contoh: 50000"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm font-mono text-white"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={parsed <= 0}
                  onClick={() => {
                    onRequestMoney(parsed);
                    onClose();
                  }}
                  className="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 text-slate-950 font-extrabold text-xs"
                >
                  Kirim Permintaan ({formatRupiah(parsed)})
                </button>
                <button
                  type="button"
                  onClick={() => setShowMoney(false)}
                  className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold"
                >
                  Batal
                </button>
              </div>
              <p className="text-[10px] text-slate-400">
                Rekan NPC akan merespons otomatis (maks. Rp 200.000) untuk simulasi fitur sosial.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => {
                  onGreet();
                  onClose();
                }}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm transition"
              >
                <Handshake className="w-4 h-4" />
                Sapa Rekan (+10 Energi / Ramah)
              </button>
              <button
                type="button"
                onClick={() => setShowMoney(true)}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-bold text-sm transition"
              >
                <Banknote className="w-4 h-4" />
                Minta Uang (Uji Coba Rekan)
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenTrade();
                  onClose();
                }}
                className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-bold text-sm transition"
              >
                <ArrowLeftRight className="w-4 h-4" />
                Tukar Barang (Slot Ganda)
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              >
                Tutup
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 7. PLAYER INTERACT MODAL (Online Player — Sapa / Minta Uang / Tukar Barang)
// =========================================================================

interface PlayerInteractModalProps {
  target: NetPlayer;
  onGreet: () => void;
  onRequestMoney: (amount: number, note: string) => void;
  onInviteTrade: () => void;
  onClose: () => void;
}

export const PlayerInteractModal: React.FC<PlayerInteractModalProps> = ({
  target,
  onGreet,
  onRequestMoney,
  onInviteTrade,
  onClose,
}) => {
  const [showMoney, setShowMoney] = useState(false);
  const [rawAmt, setRawAmt] = useState('50000');
  const [note, setNote] = useState('');
  const parsed = Math.max(0, Math.min(5000000, Math.floor(Number(rawAmt.replace(/[^0-9]/g, '')) || 0)));
  const ag = AGENCY_MAP[target.agency] || AGENCY_MAP.pemda;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-sky-400/40 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 bg-gradient-to-r from-sky-700 to-indigo-700 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Users className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-white truncate">{target.name}</h2>
              <p className="text-[11px] font-semibold text-sky-100 truncate">
                Pemain Online · {ag.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg bg-black/25 hover:bg-black/40 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          {showMoney ? (
            <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/25 p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-emerald-300">Minta Uang ke {target.name}</div>
              <input
                type="text"
                inputMode="numeric"
                value={rawAmt}
                onChange={(e) => setRawAmt(e.target.value)}
                placeholder="Nominal (Rp)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm font-mono text-white"
              />
              <input
                type="text"
                value={note}
                maxLength={80}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan singkat (opsional)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={parsed <= 0}
                  onClick={() => {
                    onRequestMoney(parsed, note.trim());
                    onClose();
                  }}
                  className="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 text-slate-950 font-extrabold text-xs"
                >
                  Kirim ({formatRupiah(parsed)})
                </button>
                <button
                  type="button"
                  onClick={() => setShowMoney(false)}
                  className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold"
                >
                  Batal
                </button>
              </div>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onGreet();
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm transition"
              >
                <Handshake className="w-4 h-4" />
                Sapa Pemain
              </button>
              <button
                type="button"
                onClick={() => setShowMoney(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 font-bold text-sm transition"
              >
                <Banknote className="w-4 h-4" />
                Minta Uang
              </button>
              <button
                type="button"
                onClick={() => {
                  onInviteTrade();
                  onClose();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-bold text-sm transition"
              >
                <ArrowLeftRight className="w-4 h-4" />
                Ajak Tukar Barang
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              >
                Tutup
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 8. MONEY REQUEST INCOMING MODAL (Terima / Tolak Permintaan Uang)
// =========================================================================

interface MoneyRequestIncomingModalProps {
  request: MoneyRequestPayload;
  playerCash: number;
  onRespond: (accepted: boolean) => void;
}

export const MoneyRequestIncomingModal: React.FC<MoneyRequestIncomingModalProps> = ({
  request,
  playerCash,
  onRespond,
}) => {
  const canAfford = playerCash >= request.amount;
  const ag = AGENCY_MAP[request.fromAgency as AgencyId];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-emerald-400/50 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-700 to-teal-700 border-b border-white/10">
          <h2 className="font-display text-lg font-extrabold text-white">Permintaan Uang Masuk</h2>
          <p className="text-[11px] text-emerald-100">
            Dari {request.fromName} {ag ? `(${ag.shortName})` : ''}
          </p>
        </div>
        <div className="p-5 space-y-3.5">
          <div className="rounded-xl border border-slate-700 bg-slate-950/70 p-3.5 text-center">
            <div className="text-[11px] text-slate-400">Nominal Diminta</div>
            <div className="font-mono text-2xl font-extrabold text-emerald-300 mt-0.5">
              {formatRupiah(request.amount)}
            </div>
            {request.note && <div className="mt-1.5 text-xs text-slate-300 italic">“{request.note}”</div>}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between">
            <span>Saldo tunai Anda</span>
            <span className="font-mono font-bold text-white">{formatRupiah(playerCash)}</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onRespond(false)}
              className="py-2.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/50 text-rose-200 font-bold text-xs"
            >
              Tolak
            </button>
            <button
              type="button"
              disabled={!canAfford}
              onClick={() => onRespond(true)}
              className="py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-500 text-slate-950 font-extrabold text-xs"
            >
              {canAfford ? 'Terima & Kirim' : 'Uang Kurang'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 9. TRADE INVITE MODAL
// =========================================================================

interface TradeInviteModalProps {
  fromName: string;
  fromAgency: AgencyId;
  onRespond: (accepted: boolean) => void;
}

export const TradeInviteModal: React.FC<TradeInviteModalProps> = ({
  fromName,
  fromAgency,
  onRespond,
}) => {
  const ag = AGENCY_MAP[fromAgency];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-amber-400/50 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-gradient-to-r from-amber-600 to-orange-600 border-b border-white/10">
          <h2 className="font-display text-lg font-extrabold text-white">Ajakan Tukar Barang</h2>
          <p className="text-[11px] text-amber-100">
            {fromName} {ag ? `(${ag.shortName})` : ''} ingin bertransaksi
          </p>
        </div>
        <div className="p-5 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => onRespond(false)}
            className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs"
          >
            Tolak
          </button>
          <button
            type="button"
            onClick={() => onRespond(true)}
            className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs"
          >
            Terima & Buka
          </button>
        </div>
      </div>
    </div>
  );
};

// =========================================================================
// 10. DUAL-SLOT TRADE WINDOW MODAL (Real WS P2P & Simulated Coworker Peer)
// =========================================================================

interface TradeWindowModalProps {
  session: TradeSessionPayload;
  myClientId: string;
  myInventoryIds: string[];
  onToggleItem: (itemId: string) => void;
  onToggleConfirm: (nextConfirmed: boolean) => void;
  onCancel: () => void;
}

export const TradeWindowModal: React.FC<TradeWindowModalProps> = ({
  session,
  myClientId,
  myInventoryIds,
  onToggleItem,
  onToggleConfirm,
  onCancel,
}) => {
  const amA = session.a.clientId === myClientId;
  const me = amA ? session.a : session.b;
  const partner = amA ? session.b : session.a;

  // Deduplicate inventory into selectable slots with counts
  const invEntries = useMemo(() => {
    const map = new Map<string, number>();
    for (const id of myInventoryIds) {
      map.set(id, (map.get(id) || 0) + 1);
    }
    return Array.from(map.entries()).map(([id, count]) => ({
      id,
      count,
      selected: me.items.includes(id),
      meta: resolveTradeItemLabel(id),
    }));
  }, [myInventoryIds, me.items]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-amber-400/40 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-amber-600 via-orange-600 to-sky-700 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <ArrowLeftRight className="w-5 h-5 text-white shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold text-white truncate">
                Tukar Barang · {me.name} ⇄ {partner.name}
              </h2>
              <p className="text-[11px] text-amber-100 truncate">
                Pilih barang dari inventaris lalu kedua pihak menekan Setuju / Konfirmasi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Batalkan"
            className="p-1.5 rounded-lg bg-black/25 hover:bg-black/40 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Player Offer Column */}
          <div className="rounded-xl border border-sky-400/40 bg-slate-950/70 p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-sky-300">Tawaran Anda</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  me.confirmed
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {me.confirmed ? 'Siap ✓' : 'Belum Setuju'}
              </span>
            </div>

            <div className="min-h-[60px] rounded-lg border border-dashed border-sky-400/35 bg-slate-900/60 p-2 flex flex-wrap gap-1.5">
              {me.items.length === 0 ? (
                <span className="text-[11px] text-slate-500">Belum ada barang dipilih</span>
              ) : (
                me.items.map((id, i) => {
                  const m = resolveTradeItemLabel(id);
                  return (
                    <button
                      key={`${id}-${i}`}
                      type="button"
                      onClick={() => onToggleItem(id)}
                      className="px-2 py-1 rounded-lg bg-sky-500/25 border border-sky-400/50 text-[11px] font-semibold text-sky-100 hover:bg-rose-500/30"
                    >
                      {m.name} ×
                    </button>
                  );
                })
              )}
            </div>

            <div className="text-[11px] font-semibold text-slate-400 pt-1">Inventaris Anda (klik untuk pilih)</div>
            <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
              {invEntries.length === 0 ? (
                <div className="text-[11px] text-slate-500 py-3 text-center">
                  Inventaris kosong. Beli barang di Mall/Minimarket atau memancing di Karangsong!
                </div>
              ) : (
                invEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onToggleItem(entry.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-left text-xs transition ${
                      entry.selected
                        ? 'bg-sky-500/25 border-sky-400/60 text-white'
                        : 'bg-slate-900 border-slate-700/80 text-slate-300 hover:border-sky-400/40'
                    }`}
                  >
                    <span className="truncate">{entry.meta.name}</span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">
                      ×{entry.count}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Partner Offer Column */}
          <div className="rounded-xl border border-amber-400/40 bg-slate-950/70 p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-amber-300">Tawaran {partner.name}</span>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  partner.confirmed
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {partner.confirmed ? 'Setuju ✓' : 'Menunggu'}
              </span>
            </div>

            <div className="min-h-[120px] rounded-lg border border-dashed border-amber-400/35 bg-slate-900/60 p-2.5 flex flex-wrap content-start gap-1.5">
              {partner.items.length === 0 ? (
                <span className="text-[11px] text-slate-500">Menunggu {partner.name} memilih barang…</span>
              ) : (
                partner.items.map((id, i) => {
                  const m = resolveTradeItemLabel(id);
                  return (
                    <span
                      key={`${id}-${i}`}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-[11px] font-semibold text-amber-100"
                    >
                      {m.name}
                    </span>
                  );
                })
              )}
            </div>

            <div className="rounded-lg bg-slate-900/80 border border-slate-800 p-2.5 text-[11px] text-slate-400 leading-relaxed">
              Pertukaran hanya dieksekusi setelah <strong className="text-white">kedua pihak</strong> menekan tombol{' '}
              <strong className="text-emerald-300">Setuju / Konfirmasi</strong>.
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-white/10 bg-slate-950/70 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-rose-900/60 text-slate-200 text-xs font-bold transition"
          >
            Batalkan
          </button>
          <button
            type="button"
            onClick={() => onToggleConfirm(!me.confirmed)}
            className={`px-5 py-2 rounded-xl text-xs font-extrabold transition ${
              me.confirmed
                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
            }`}
          >
            {me.confirmed ? 'Batalkan Setuju' : 'Setuju / Konfirmasi'}
          </button>
        </div>
      </div>
    </div>
  );
};

