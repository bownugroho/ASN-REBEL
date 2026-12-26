import { useEffect, useRef, useState } from 'react';
import { Check, MapPin, ShieldAlert, ArrowRight, X, Lock, Home, Building } from 'lucide-react';
import {
  AGENCIES,
  AGENCY_MAP,
  AgencyId,
  CharacterProfile,
  DISPLAY_NAME_MAX,
  formatRupiah,
  Gender,
  HOUSING_OPTIONS,
  OriginType,
  UNIFORM_STYLES,
  UniformStyle,
} from '../shared/types';
import { drawCharacterSprite } from '../game/drawUtils';
import { validateCharacterDraft } from '../lib/firebase';

const BACKDROP_URL = '/src/assets/images/asn_dossier_backdrop_1798204947648.jpg';

const POPULAR_CITIES = ['Cirebon', 'Bandung', 'Jakarta', 'Majalengka', 'Subang', 'Kuningan'];

interface CharacterCreatorProps {
  mode: 'create' | 'edit';
  initialProfile?: CharacterProfile | null;
  saving: boolean;
  error: string | null;
  onSave: (draft: {
    name: string;
    gender: Gender;
    agency: AgencyId;
    uniformStyle: UniformStyle;
    hijab: boolean;
    origin: OriginType;
    originCity: string;
    housingId: string;
  }) => Promise<void>;
  onCancel?: () => void;
}

export function CharacterCreator({
  mode,
  initialProfile,
  saving,
  error,
  onSave,
  onCancel,
}: CharacterCreatorProps) {
  const [name, setName] = useState(initialProfile?.name || '');
  const [gender, setGender] = useState<Gender>(initialProfile?.gender || 'male');
  const [agency, setAgency] = useState<AgencyId>(initialProfile?.agency || 'pemda');
  const [uniformStyle, setUniformStyle] = useState<UniformStyle>(
    initialProfile?.uniformStyle || 'khaki'
  );
  const [hijab, setHijab] = useState<boolean>(initialProfile?.hijab || false);
  const [origin, setOrigin] = useState<OriginType>(initialProfile?.origin || 'indramayu');
  const [originCity, setOriginCity] = useState<string>(
    initialProfile?.origin === 'luar_kota' ? initialProfile.originCity : 'Cirebon'
  );
  const [housingId, setHousingId] = useState<string>(
    initialProfile?.housingId || 'kost_kipas'
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [bgFailed, setBgFailed] = useState(false);
  const kostOptions = HOUSING_OPTIONS.filter((h) => h.kind === 'kost');

  const ownedOutfits = initialProfile?.ownedOutfits || [
    'khaki',
    'korpri',
    'putih_hitam',
    'batik',
  ];

  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const selectedAgency = AGENCY_MAP[agency];

  // Live animated top-down sprite preview
  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    const render = () => {
      t += 0.03;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 136;
      const h = 136;
      if (canvas.width !== w * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= w; i += 20) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }

      ctx.strokeStyle = selectedAgency.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 42, 0, Math.PI * 2);
      ctx.stroke();

      drawCharacterSprite(ctx, {
        x: w / 2,
        y: h / 2,
        angle: -Math.PI / 2 + Math.sin(t * 0.7) * 0.55,
        gender,
        agency,
        uniformStyle,
        hijab: gender === 'female' ? hijab : false,
        walkPhase: t * 3.2,
        scale: 1.85,
      });

      raf = requestAnimationFrame(render);
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, [gender, agency, uniformStyle, hijab, selectedAgency.color]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const vErr = validateCharacterDraft(name);
    if (vErr) {
      setLocalError(vErr);
      return;
    }
    setLocalError(null);
    await onSave({
      name: name.trim(),
      gender,
      agency,
      uniformStyle,
      hijab: gender === 'female' ? hijab : false,
      origin,
      originCity: origin === 'indramayu' ? 'Indramayu' : originCity.trim() || 'Bandung',
      housingId: origin === 'indramayu' ? 'rumah_indramayu' : housingId,
    });
  };

  const displayError = localError || error;

  return (
    <div className="fixed inset-0 mobile-scroll bg-[#0b1018]">
      {!bgFailed && (
        <img
          src={BACKDROP_URL}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setBgFailed(true)}
          className="fixed inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
      )}
      <div className="fixed inset-0 bg-gradient-to-br from-[#0b1018]/92 via-[#0f172a]/88 to-[#0b1018]/96 pointer-events-none" />

      <div className="relative z-10 min-h-dvh flex items-start md:items-center justify-center p-3 sm:p-6 safe-top safe-bottom">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-5xl bg-slate-900 border border-white/12 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
        >
          {/* Header bar */}
          <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10">
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-white leading-tight">
                {mode === 'create' ? 'Registrasi Karakter ASN' : 'Ubah Profil Karakter'}
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                Identitas tersimpan online dan langsung tampil untuk pemain lain di Kota Indramayu.
              </p>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                aria-label="Tutup"
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 p-4 sm:p-6">
            {/* Left column: Preview + Identity */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex flex-col items-center p-4 rounded-xl bg-slate-950/75 border border-white/10 space-y-2.5">
                <canvas
                  ref={previewRef}
                  className="rounded-full border border-white/15 shadow-inner"
                />
                <div className="text-center space-y-0.5">
                  <div className="font-display text-xl sm:text-2xl font-bold tracking-wide text-white">
                    {name.trim() || 'Nama ASN'}
                  </div>
                  <div className="text-xs text-slate-300">
                    {selectedAgency.shortName} · {gender === 'male' ? 'Laki-laki' : 'Perempuan'}
                  </div>
                </div>
                <div className="w-full pt-2.5 border-t border-white/10 text-[11px] sm:text-xs text-slate-400 flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-slate-200 font-medium truncate">{selectedAgency.street}</div>
                    <div>Titik awal: {selectedAgency.district}</div>
                  </div>
                </div>
              </div>

              {/* Name input */}
              <div className="space-y-1.5">
                <label htmlFor="asn-name" className="block text-xs font-semibold text-slate-300">
                  Nama Karakter
                </label>
                <input
                  id="asn-name"
                  type="text"
                  maxLength={DISPLAY_NAME_MAX}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-white/15 focus:border-amber-400 focus:outline-none text-sm text-white placeholder:text-slate-500"
                />
              </div>

              {/* Gender selection */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-300">Jenis Kelamin</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGender('male')}
                    className={`py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors ${
                      gender === 'male'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950/70 text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    Laki-laki
                  </button>
                  <button
                    type="button"
                    onClick={() => setGender('female')}
                    className={`py-2.5 px-3 rounded-lg text-sm font-semibold border transition-colors ${
                      gender === 'female'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950/70 text-slate-300 border-white/10 hover:border-white/25'
                    }`}
                  >
                    Perempuan
                  </button>
                </div>
                {gender === 'female' && (
                  <button
                    type="button"
                    onClick={() => setHijab((v) => !v)}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-slate-950/70 border border-white/10 text-xs text-slate-200 hover:border-white/25 transition-colors"
                  >
                    <span>Gunakan Hijab Dinas</span>
                    <span
                      className={`w-5 h-5 rounded flex items-center justify-center border ${
                        hijab
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'border-slate-500 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Right column: 7 Agencies + Uniform Style */}
            <div className="lg:col-span-8 flex flex-col justify-between gap-5">
              <div className="space-y-5">
                {/* 7 Agency cards */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="text-xs font-semibold text-slate-300">
                      Pilih Instansi Indramayu (7 pilihan)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Menentukan kantor &amp; 3 misi khusus
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {AGENCIES.map((ag) => {
                      const active = agency === ag.id;
                      return (
                        <button
                          key={ag.id}
                          type="button"
                          onClick={() => setAgency(ag.id)}
                          className={`text-left p-3 rounded-xl border transition-all ${
                            active
                              ? 'bg-slate-800 border-amber-400 ring-1 ring-amber-400/50'
                              : 'bg-slate-950/65 border-white/10 hover:border-white/25 hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-sm text-white leading-snug">
                              {ag.name}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: ag.color }}
                            />
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 truncate">
                            {ag.street}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Uniform style selector */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="text-xs font-semibold text-slate-300">
                      Seragam &amp; Outfit
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Outfit terkunci bisa dibeli di Mall Indramayu
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {UNIFORM_STYLES.map((u) => {
                      const unlocked = u.freeStarter || ownedOutfits.includes(u.id);
                      const active = uniformStyle === u.id;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          disabled={!unlocked}
                          onClick={() => unlocked && setUniformStyle(u.id)}
                          className={`p-2.5 rounded-lg border text-left transition-colors ${
                            !unlocked
                              ? 'bg-slate-950/40 border-white/5 opacity-60 cursor-not-allowed'
                              : active
                                ? 'bg-slate-800 border-amber-400'
                                : 'bg-slate-950/70 border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-black/30"
                                style={{ backgroundColor: u.shirt }}
                              />
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-black/30"
                                style={{ backgroundColor: u.pants }}
                              />
                            </div>
                            {!unlocked && <Lock className="w-3 h-3 text-slate-400" />}
                          </div>
                          <div className="text-[11px] font-medium text-slate-200 truncate">
                            {u.label}
                          </div>
                          {!unlocked && u.price && (
                            <div className="text-[10px] font-mono text-amber-300/90 mt-0.5">
                              Mall · {formatRupiah(u.price)}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Origin & Housing selection (Rumah Pribadi vs Kost Berbayar) */}
                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="text-xs font-semibold text-slate-300">
                      Asal Daerah ASN &amp; Tempat Tinggal
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {origin === 'indramayu' ? 'Gratis rumah keluarga' : 'Potongan sewa kost per gajian'}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setOrigin('indramayu')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        origin === 'indramayu'
                          ? 'bg-sky-950/60 border-sky-400 ring-1 ring-sky-400/50'
                          : 'bg-slate-950/65 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold text-sm text-white">
                        <Home className="w-4 h-4 text-sky-400" />
                        <span>Asli Orang Indramayu</span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-1">
                        Dapat <strong>Rumah Pribadi Margadadi</strong> (Gratis, tanpa biaya sewa).
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrigin('luar_kota')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        origin === 'luar_kota'
                          ? 'bg-amber-950/60 border-amber-400 ring-1 ring-amber-400/50'
                          : 'bg-slate-950/65 border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center gap-2 font-bold text-sm text-white">
                        <Building className="w-4 h-4 text-amber-400" />
                        <span>Pendatang / Luar Kota</span>
                      </div>
                      <div className="text-[11px] text-slate-300 mt-1">
                        Pilih <strong>Tempat Kost</strong> berbayar sesuai fasilitas.
                      </div>
                    </button>
                  </div>

                  {origin === 'luar_kota' && (
                    <div className="space-y-2.5 p-3 rounded-xl bg-slate-950/65 border border-white/10">
                      <div className="space-y-1.5">
                        <label htmlFor="origin-city" className="block text-[11px] font-semibold text-slate-300">
                          Kota Asal
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {POPULAR_CITIES.map((city) => (
                            <button
                              key={city}
                              type="button"
                              onClick={() => setOriginCity(city)}
                              className={`px-2 py-1 rounded text-[11px] font-medium border ${
                                originCity === city
                                  ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                                  : 'bg-slate-900 text-slate-300 border-white/10'
                              }`}
                            >
                              {city}
                            </button>
                          ))}
                        </div>
                        <input
                          id="origin-city"
                          type="text"
                          maxLength={32}
                          value={originCity}
                          onChange={(e) => setOriginCity(e.target.value)}
                          placeholder="Atau ketik kota asal..."
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 focus:border-amber-400 focus:outline-none text-xs text-white"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-slate-300">
                          Pilih Tempat Kost di Indramayu
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {kostOptions.map((k) => {
                            const active = housingId === k.id;
                            return (
                              <button
                                key={k.id}
                                type="button"
                                onClick={() => setHousingId(k.id)}
                                className={`p-2.5 rounded-lg border text-left transition-colors ${
                                  active
                                    ? 'bg-slate-800 border-amber-400 ring-1 ring-amber-400/50'
                                    : 'bg-slate-900/80 border-white/10 hover:border-white/25'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-xs font-bold text-white truncate">{k.name}</span>
                                </div>
                                <div className="font-mono text-[11px] font-bold text-amber-400 mt-0.5">
                                  {formatRupiah(k.monthlyRent)}<span className="text-[9px] text-slate-400 font-sans">/gajian</span>
                                </div>
                                <div className="text-[10px] text-slate-400 mt-1 leading-snug">
                                  {k.facilities.slice(0, 3).join(' · ')}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sticky footer action so phone users always reach submit smoothly */}
          <div className="sticky bottom-0 z-20 px-4 sm:px-6 py-3.5 bg-slate-900 border-t border-white/12 space-y-2.5 safe-bottom">
            {displayError && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-950/90 border border-red-500/45 text-red-200 text-xs">
                <ShieldAlert className="w-4 h-4 shrink-0 text-red-400" />
                <span>{displayError}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-xs text-slate-400 hidden sm:block truncate">
                {selectedAgency.description}
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-amber-600/60 text-slate-950 font-bold text-sm transition-colors whitespace-nowrap shrink-0 sm:ml-auto"
              >
                {saving
                  ? 'Menyimpan...'
                  : mode === 'create'
                    ? 'Simpan & Masuk Kota'
                    : 'Simpan Perubahan'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
