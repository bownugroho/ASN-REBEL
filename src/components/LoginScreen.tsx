import { useEffect, useState } from 'react';
import { LogIn, Users, MapPin, ShieldAlert } from 'lucide-react';

interface LoginScreenProps {
  onLogin: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

const KEY_ART_URL = '/src/assets/images/asn_rebel_key_art_1798204947248.jpg';

export function LoginScreen({ onLogin, loading, error }: LoginScreenProps) {
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/server-stats')
      .then((r) => r.json())
      .then((d) => {
        if (active && typeof d.onlinePlayers === 'number') {
          setOnlineCount(d.onlinePlayers);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="fixed inset-0 mobile-scroll bg-[#0b1018]">
      {/* Full-bleed key art pinned behind scroll container */}
      {!imgFailed ? (
        <img
          src={KEY_ART_URL}
          alt="Pemandangan Kota Indramayu senja bergaya ilustrasi GTA"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="fixed inset-0 w-full h-full object-cover object-center pointer-events-none"
        />
      ) : (
        <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-amber-950/50 to-slate-950 pointer-events-none" />
      )}

      {/* Measured contrast scrim */}
      <div className="fixed inset-0 bg-gradient-to-r from-[#0b1018]/94 via-[#0b1018]/72 to-[#0b1018]/30 pointer-events-none" />
      <div className="fixed inset-0 bg-gradient-to-t from-[#0b1018] via-transparent to-[#0b1018]/45 pointer-events-none" />

      {/* Main focal anchor — min-h-dvh + safe scrolling on small phones */}
      <div className="relative z-10 min-h-dvh w-full max-w-6xl mx-auto px-5 sm:px-8 md:px-12 py-10 safe-top safe-bottom flex flex-col justify-end md:justify-center">
        <div className="max-w-xl space-y-5 sm:space-y-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-amber-300 tracking-wide">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              Kota Indramayu, Jawa Barat
            </span>
            {onlineCount !== null && (
              <>
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-slate-200">
                  <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  {onlineCount} pemain online
                </span>
              </>
            )}
          </div>

          <div className="space-y-2.5">
            <h1 className="font-display text-5xl sm:text-7xl md:text-8xl font-bold leading-[0.94] tracking-tight text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.65)]">
              ASN <span className="text-amber-400">REBEL</span>
            </h1>
            <p className="text-sm sm:text-lg text-slate-200 max-w-md leading-relaxed">
              Jelajahi Kota Indramayu dalam dunia 3D online. Pilih 1 dari 7 instansi ASN, selesaikan misi khas tiap kantor, belanja di Mall Indramayu, Yogya, Surya &amp; Showroom, raih pangkat Kepala Dinas, dan hadapi dinamika kota secara langsung.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg bg-red-950/90 border border-red-500/45 text-red-100 text-xs sm:text-sm">
              <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-red-400" />
              <span className="leading-snug">{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onLogin}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-amber-600/60 text-slate-950 font-bold text-sm sm:text-base transition-colors shadow-[0_8px_28px_rgba(245,158,11,0.32)] whitespace-nowrap shrink-0"
            >
              <LogIn className="w-5 h-5" />
              {loading ? 'Menghubungkan...' : 'Masuk dengan Google'}
            </button>
          </div>

          <div className="pt-4 border-t border-white/12 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] sm:text-xs text-slate-300">
            <span>Pemda</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Kejaksaan</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Pengadilan Negeri</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>BPN</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>KPU</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Kemenag</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>Guru</span>
          </div>
        </div>
      </div>
    </div>
  );
}
