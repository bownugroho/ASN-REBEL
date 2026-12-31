export type AgencyId =
  | 'pemda'
  | 'kejaksaan'
  | 'pengadilan'
  | 'bpn'
  | 'kpu'
  | 'kemenag'
  | 'guru';

export type Gender = 'male' | 'female';

export type UniformStyle =
  | 'khaki'
  | 'korpri'
  | 'putih_hitam'
  | 'batik'
  | 'jas_pejabat'
  | 'jaket_rebel'
  | 'kasual_mall'
  | 'batik_premium';

export type BodySize = 'slim' | 'normal' | 'muscular' | 'stocky';

export type FaceShape = 'oval' | 'round' | 'square' | 'diamond';

export type HairStyle =
  | 'pendek'
  | 'rapi'
  | 'belah_tengah'
  | 'keriting'
  | 'poni'
  | 'kuncir'
  | 'bob'
  | 'panjang';

export interface CharacterAppearanceFields {
  bodySize?: BodySize;
  skinTone?: string;
  faceShape?: FaceShape;
  hairStyle?: HairStyle;
  hairColor?: string;
  shirtColor?: string;
  pantsColor?: string;
}

export interface ResolvedAppearance {
  gender: Gender;
  agency: AgencyId;
  uniformStyle: UniformStyle;
  hijab: boolean;
  bodySize: BodySize;
  skinTone: string;
  faceShape: FaceShape;
  hairStyle: HairStyle;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
}

export type VehicleKind =
  | 'motor_dinas'
  | 'motor_sport'
  | 'mobil_dinas'
  | 'operasional'
  | 'sedan'
  | 'hatchback'
  | 'agya'
  | 'jazz'
  | 'avanza'
  | 'byd'
  | 'fortuner'
  | 'mpv'
  | 'suv_pejabat'
  | 'angkot'
  | 'pickup'
  | 'polisi';

export type ShopId =
  | 'mall'
  | 'cafe'
  | 'yogya'
  | 'surya'
  | 'alfamart'
  | 'indomaret'
  | 'vantiara'
  | 'showroom';

export type WorldEventKind =
  | 'normal'
  | 'kerusuhan'
  | 'banjir_rob'
  | 'festival_mangga'
  | 'razia'
  | 'apel_pagi';

export type NpcRole = 'pedagang' | 'pengamen' | 'supir_angkot' | 'warga' | 'pedemo' | 'pengepul_ikan';

export function isMotorcycleKind(kind: VehicleKind): boolean {
  return kind === 'motor_dinas' || kind === 'motor_sport';
}

export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 20;
export const DISPLAY_NAME_REGEX = /^[a-zA-Z0-9 .,'_\-]+$/;
export const CHAT_MAX_LENGTH = 160;
export const STARTING_CASH = 450000;
export const WORKDAYS_PER_PAYDAY = 3; // Gajian ASN otomatis tiap 3 hari kerja selesai (absen datang + pulang)
export const PAYDAY_INTERVAL_SEC = 600; // Legacy reference (diganti siklus 3 hari kerja)
export const DAY_LENGTH_SEC = 900; // 15 menit waktu nyata = 1 hari penuh (1 detik = 1,6 menit game / 96 detik game)
export const LOW_ENERGY_THRESHOLD = 25;
export const EXHAUSTED_ENERGY_THRESHOLD = 0.5;
export const ENERGY_DRAIN_RATES = {
  idle: -0.25, // Pemulihan lambat saat diam / berdiri (dibatasi s.d. 85%)
  walk: 0.45, // Jalan kaki: -0.45 energi / detik
  sprint: 1.85, // Lari cepat (Shift): -1.85 energi / detik
  drive: 0.12, // Mengemudi kendaraan: jauh lebih hemat (-0.12 energi / detik)
  jump: 2.0, // Lompat: potongan instan -2 energi
} as const;
export const ESELON_IV_MIN_LEVEL = 3; // Level 3 (Kasubag / Eselon IV) ke atas boleh bawa mobil dinas
export const ABSEN_FINE_AMOUNT = 5000; // Denda lupa absen datang / pulang (Rp 5.000/sesi = Rp 10.000/hari)
export const ABSEN_DAILY_PENALTY_TOTAL = 10000; // Total maksimal potongan lupa absen per hari
export const ABSEN_LATE_FINE_AMOUNT = 5000; // Potongan terlambat absen pagi
export const APEL_FINE_AMOUNT = 10000; // Potongan terlewat apel pagi
export const DEFAULT_ARREST_FINE = 25000; // Denda default saat tertangkap polisi
export const DAILY_MISSION_FINE_AMOUNT = 150000; // Denda lebih besar jika tidak jalankan misi harian

export type OriginType = 'indramayu' | 'luar_kota';

export type DayPhase = 'pagi' | 'siang' | 'sore' | 'malam';

export interface GameClock {
  dayNumber: number;
  hour: number;
  minute: number;
  hourFloat: number;
  formatted: string;
  phase: DayPhase;
  phaseLabel: string;
}

export function getGameClock(totalDaySeconds: number): GameClock {
  // Start at 07:00 Pagi on Day 1
  const shifted = totalDaySeconds + (7 / 24) * DAY_LENGTH_SEC;
  const dayNumber = Math.floor(shifted / DAY_LENGTH_SEC) + 1;
  const dayProgress = ((shifted % DAY_LENGTH_SEC) + DAY_LENGTH_SEC) % DAY_LENGTH_SEC / DAY_LENGTH_SEC;
  const hourFloat = dayProgress * 24;
  const hour = Math.floor(hourFloat);
  const minute = Math.floor((hourFloat - hour) * 60);
  const formatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  let phase: DayPhase = 'malam';
  let phaseLabel = 'Malam';
  if (hour >= 6 && hour < 11) {
    phase = 'pagi';
    phaseLabel = 'Pagi';
  } else if (hour >= 11 && hour < 15) {
    phase = 'siang';
    phaseLabel = 'Siang';
  } else if (hour >= 15 && hour < 18.5) {
    phase = 'sore';
    phaseLabel = 'Sore';
  }

  return { dayNumber, hour, minute, hourFloat, formatted, phase, phaseLabel };
}

export interface HousingOption {
  id: string;
  kind: 'rumah' | 'kost';
  name: string;
  district: string;
  monthlyRent: number; // Potongan sewa tiap periode gajian (0 untuk rumah pribadi)
  upgradeCost: number; // Biaya pindahan/deposit saat pilih/upgrade
  energyRestore: number;
  rebelBonus: number;
  facilities: string[];
  x: number;
  y: number;
  color: string;
}

export const HOUSING_OPTIONS: HousingOption[] = [
  {
    id: 'rumah_indramayu',
    kind: 'rumah',
    name: 'Rumah Pribadi Margadadi',
    district: 'Perumahan Margadadi',
    monthlyRent: 0,
    upgradeCost: 0,
    energyRestore: 85,
    rebelBonus: 0,
    facilities: ['Milik Keluarga (Gratis)', 'Teras & Garasi', 'Halaman Mangga', 'Bebas Biaya Sewa'],
    x: 1882,
    y: 772,
    color: '#0ea5e9',
  },
  {
    id: 'kost_kipas',
    kind: 'kost',
    name: 'Kost Melati Kipas',
    district: 'Cluster Pekandangan',
    monthlyRent: 45000,
    upgradeCost: 0,
    energyRestore: 45,
    rebelBonus: 0,
    facilities: ['Kamar 3×3', 'Kipas Angin', 'KM Luar', 'Parkir Motor'],
    x: 670,
    y: 1710,
    color: '#10b981',
  },
  {
    id: 'kost_ac',
    kind: 'kost',
    name: 'Kost Cimanuk AC',
    district: 'Perumahan Karanganyar',
    monthlyRent: 115000,
    upgradeCost: 150000,
    energyRestore: 75,
    rebelBonus: 5,
    facilities: ['AC Dingin', 'Kasur Springbed', 'KM Dalam', 'Wi-Fi 50 Mbps'],
    x: 1392,
    y: 1712,
    color: '#f59e0b',
  },
  {
    id: 'kost_vip',
    kind: 'kost',
    name: 'Kost Eksklusif Kartini',
    district: 'Kartini Residence',
    monthlyRent: 220000,
    upgradeCost: 350000,
    energyRestore: 100,
    rebelBonus: 15,
    facilities: ['AC Inverter', 'Garasi Mobil Pribadi', 'Dapur & TV Smart', 'Wi-Fi Fiber & Water Heater'],
    x: 547,
    y: 774,
    color: '#8b5cf6',
  },
];

export const HOUSING_MAP: Record<string, HousingOption> = HOUSING_OPTIONS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, HousingOption>
);

export interface AgencyMeta {
  id: AgencyId;
  shortName: string;
  name: string;
  street: string;
  district: string;
  color: string;
  accentColor: string;
  description: string;
  spawnX: number;
  spawnY: number;
  buildingId: string;
}

export const AGENCIES: AgencyMeta[] = [
  {
    id: 'pemda',
    shortName: 'PEMDA',
    name: 'Kantor Bupati / Pemda Indramayu',
    street: 'Jl. Mayjen Sutoyo No. 1E',
    district: 'Alun-Alun & Pendopo',
    color: '#d97706',
    accentColor: '#fef3c7',
    description: 'Pusat pemerintahan kabupaten tepat di seberang Alun-Alun Indramayu & Bambu Runcing.',
    spawnX: 1470,
    spawnY: 1125,
    buildingId: 'b_pemda',
  },
  {
    id: 'kejaksaan',
    shortName: 'KEJARI',
    name: 'Kejaksaan Negeri Indramayu',
    street: 'Jl. Jend. Sudirman No. 234',
    district: 'Koridor Sudirman',
    color: '#15803d',
    accentColor: '#dcfce7',
    description: 'Markas penuntutan tepat di seberang Pengadilan Negeri di Jl. Jend. Sudirman.',
    spawnX: 1010,
    spawnY: 1128,
    buildingId: 'b_kejaksaan',
  },
  {
    id: 'pengadilan',
    shortName: 'PN',
    name: 'Pengadilan Negeri Indramayu',
    street: 'Jl. Jend. Sudirman No. 183',
    district: 'Koridor Sudirman',
    color: '#991b1b',
    accentColor: '#fee2e2',
    description: 'Gedung peradilan utama tepat di seberang Kejaksaan Negeri Indramayu.',
    spawnX: 1023,
    spawnY: 1276,
    buildingId: 'b_pengadilan',
  },
  {
    id: 'bpn',
    shortName: 'BPN',
    name: 'ATR/BPN Indramayu',
    street: 'Jl. Olahraga, Karanganyar',
    district: 'Karanganyar',
    color: '#0369a1',
    accentColor: '#e0f2fe',
    description: 'Kantor pertanahan & pemetaan bidang tanah berdampingan langsung dengan Kemenag.',
    spawnX: 1556,
    spawnY: 1912,
    buildingId: 'b_bpn',
  },
  {
    id: 'kpu',
    shortName: 'KPU',
    name: 'KPU Kabupaten Indramayu',
    street: 'Jl. Soekarno-Hatta No. 1',
    district: 'Bundaran Mangga',
    color: '#b91c1c',
    accentColor: '#fecaca',
    description: 'Komisi Pemilihan Umum tepat di samping timur Bundaran Mangga, berdekatan dengan SMAN 1.',
    spawnX: 1057,
    spawnY: 1912,
    buildingId: 'b_kpu',
  },
  {
    id: 'kemenag',
    shortName: 'KEMENAG',
    name: 'Kementerian Agama Indramayu',
    street: 'Jl. Olahraga No. 3, Karanganyar',
    district: 'Karanganyar',
    color: '#047857',
    accentColor: '#d1fae5',
    description: 'Kantor layanan keagamaan dan haji berdampingan dengan ATR/BPN di Jl. Olahraga.',
    spawnX: 1378,
    spawnY: 1912,
    buildingId: 'b_kemenag',
  },
  {
    id: 'guru',
    shortName: 'GURU',
    name: 'SMA Negeri 1 Indramayu (Guru)',
    street: 'Jl. Soekarno-Hatta No. 2',
    district: 'Bundaran Mangga',
    color: '#4f46e5',
    accentColor: '#e0e7ff',
    description: 'Para pendidik tangguh tepat di dekat Bundaran Mangga & Kantor KPU Indramayu.',
    spawnX: 1030,
    spawnY: 2208,
    buildingId: 'b_sekolah',
  },
];

export const AGENCY_MAP: Record<AgencyId, AgencyMeta> = AGENCIES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<AgencyId, AgencyMeta>
);

export type AgencyHatStyle = 'none' | 'garrison_cap' | 'beret';

export interface AgencyUniformSpec {
  agency: AgencyId;
  label: string;
  summary: string;
  defaultUniformStyle: UniformStyle;
  shirt: string;
  pants: string;
  collar: string;
  belt: string;
  buckle: string;
  hijab: string;
  epaulette?: string;
  epauletteStripe?: string;
  hatStyle: AgencyHatStyle;
  hatColor?: string;
  hatTrim?: string;
  hatLabel?: string;
  chestLabel: string;
  chestTagBg: string;
  chestTagFg: string;
  chestEmblemBg: string;
  chestEmblemAccent: string;
  nameTagDefault: string;
  nameTagBg: string;
  nameTagFg: string;
  armPatchBg: string;
  armPatchBorder: string;
  armArcColor?: string;
  pocketPinColor?: string;
  hasWingPin?: boolean;
  hasGoldCuff?: boolean;
  hasFlagPatch: boolean;
  isBatik: boolean;
  referenceImage?: string;
}

export const AGENCY_UNIFORMS: Record<AgencyId, AgencyUniformSpec> = {
  pemda: {
    agency: 'pemda',
    label: 'PDH Khaki Pemda',
    summary: 'Kemeja & celana khaki, pangkat emas, atribut Pemerintah Daerah.',
    defaultUniformStyle: 'khaki',
    shirt: '#c4ae89',
    pants: '#b89f74',
    collar: '#c4ae89',
    belt: '#4a3222',
    buckle: '#d4af37',
    hijab: '#b89f74',
    epaulette: '#c4ae89',
    epauletteStripe: '#d4af37',
    hatStyle: 'none',
    chestLabel: 'PEMERINTAH DAERAH',
    chestTagBg: '#c4ae89',
    chestTagFg: '#1e1b18',
    chestEmblemBg: '#d4af37',
    chestEmblemAccent: '#8a6510',
    nameTagDefault: 'NAMA PEGAWAI',
    nameTagBg: '#111827',
    nameTagFg: '#fbbf24',
    armPatchBg: '#1d4ed8',
    armPatchBorder: '#eab308',
    armArcColor: '#eab308',
    hasFlagPatch: true,
    isBatik: false,
    referenceImage: '/assets/aistudio/Gemini_Generated_Image__3__15ae29c1.png',
  },
  kejaksaan: {
    agency: 'kejaksaan',
    label: 'PDH Cokelat Kejaksaan RI',
    summary: 'Kemeja & celana cokelat tua, peci/mut berlis emas, emblem Kejaksaan.',
    defaultUniformStyle: 'khaki',
    shirt: '#422a1b',
    pants: '#422a1b',
    collar: '#422a1b',
    belt: '#2c1a10',
    buckle: '#d4af37',
    hijab: '#362013',
    epaulette: '#362013',
    epauletteStripe: '#e0b84c',
    hatStyle: 'garrison_cap',
    hatColor: '#422a1b',
    hatTrim: '#d4af37',
    hatLabel: 'Peci / Mut Cokelat Tua',
    chestLabel: 'KEJAKSAAN R.I.',
    chestTagBg: '#2c1a10',
    chestTagFg: '#fbbf24',
    chestEmblemBg: '#d4af37',
    chestEmblemAccent: '#15803d',
    nameTagDefault: 'NAMA PEGAWAI',
    nameTagBg: '#1a120c',
    nameTagFg: '#fbbf24',
    armPatchBg: '#166534',
    armPatchBorder: '#d4af37',
    armArcColor: '#d4af37',
    hasWingPin: true,
    hasFlagPatch: true,
    isBatik: false,
    referenceImage: '/assets/aistudio/Gemini_Generated_Image__2__4b81090d.png',
  },
  pengadilan: {
    agency: 'pengadilan',
    label: 'PDH Navy Pengadilan Negeri',
    summary: 'Kemeja & celana biru navy, peci/mut navy berlis emas, emblem MA.',
    defaultUniformStyle: 'khaki',
    shirt: '#14243e',
    pants: '#14243e',
    collar: '#14243e',
    belt: '#2b241d',
    buckle: '#d4af37',
    hijab: '#14243e',
    epaulette: '#101d33',
    epauletteStripe: '#e0b84c',
    hatStyle: 'garrison_cap',
    hatColor: '#14243e',
    hatTrim: '#d4af37',
    hatLabel: 'Peci / Mut Biru Navy',
    chestLabel: 'PENGADILAN NEGERI',
    chestTagBg: '#14243e',
    chestTagFg: '#fbbf24',
    chestEmblemBg: '#d4af37',
    chestEmblemAccent: '#1e3a8a',
    nameTagDefault: 'NAMA PEGAWAI',
    nameTagBg: '#0f172a',
    nameTagFg: '#fbbf24',
    armPatchBg: '#1d4ed8',
    armPatchBorder: '#d4af37',
    armArcColor: '#d4af37',
    hasWingPin: true,
    hasFlagPatch: true,
    isBatik: false,
    referenceImage: '/assets/aistudio/Gemini_Generated_Image__5__8ce94c0c.png',
  },
  bpn: {
    agency: 'bpn',
    label: 'PDH Krem & Baret ATR/BPN',
    summary: 'Kemeja krem gading, celana khaki, baret hitam beremblem emas.',
    defaultUniformStyle: 'putih_hitam',
    shirt: '#ded9cb',
    pants: '#b8a37d',
    collar: '#ded9cb',
    belt: '#4a3423',
    buckle: '#c9a24b',
    hijab: '#b8a37d',
    epaulette: '#1c2536',
    epauletteStripe: '#e0b84c',
    hatStyle: 'beret',
    hatColor: '#1c2430',
    hatTrim: '#d4af37',
    hatLabel: 'Baret Hitam ATR/BPN',
    chestLabel: 'ATR / BPN',
    chestTagBg: '#ded9cb',
    chestTagFg: '#111827',
    chestEmblemBg: '#0284c7',
    chestEmblemAccent: '#eab308',
    nameTagDefault: 'NAMA PEGAWAI',
    nameTagBg: '#111827',
    nameTagFg: '#fbbf24',
    armPatchBg: '#0369a1',
    armPatchBorder: '#eab308',
    armArcColor: '#0284c7',
    hasWingPin: true,
    hasFlagPatch: true,
    isBatik: false,
    referenceImage: '/assets/aistudio/Gemini_Generated_Image__1__f97496ae.png',
  },
  kpu: {
    agency: 'kpu',
    label: 'PDH Navy Taktis KPU',
    summary: 'Kemeja biru navy, celana khaki, emblem KPU & pin KPU Melayani.',
    defaultUniformStyle: 'khaki',
    shirt: '#15233c',
    pants: '#c4b08b',
    collar: '#15233c',
    belt: '#2d2620',
    buckle: '#d4af37',
    hijab: '#15233c',
    epaulette: '#101b30',
    epauletteStripe: '#475569',
    hatStyle: 'none',
    chestLabel: 'KPU',
    chestTagBg: '#101b30',
    chestTagFg: '#fbbf24',
    chestEmblemBg: '#dc2626',
    chestEmblemAccent: '#111827',
    nameTagDefault: 'NAMA',
    nameTagBg: '#0f172a',
    nameTagFg: '#fbbf24',
    armPatchBg: '#dc2626',
    armPatchBorder: '#f8fafc',
    armArcColor: '#fbbf24',
    pocketPinColor: '#d4af37',
    hasFlagPatch: true,
    isBatik: false,
    referenceImage: '/assets/aistudio/Gemini_Generated_Image_a3fb6098.png',
  },
  kemenag: {
    agency: 'kemenag',
    label: 'PDH Putih Hitam Kemenag',
    summary: 'Kemeja putih bersih, celana hitam, sabuk gesper emas & emblem Kemenag.',
    defaultUniformStyle: 'putih_hitam',
    shirt: '#f1f5f9',
    pants: '#1e242b',
    collar: '#f1f5f9',
    belt: '#111827',
    buckle: '#d4af37',
    hijab: '#1e242b',
    epaulette: '#e2e8f0',
    epauletteStripe: '#15803d',
    hatStyle: 'none',
    chestLabel: 'KEMENAG RI',
    chestTagBg: '#f1f5f9',
    chestTagFg: '#14532d',
    chestEmblemBg: '#15803d',
    chestEmblemAccent: '#eab308',
    nameTagDefault: 'NAMA PEGAWAI',
    nameTagBg: '#111827',
    nameTagFg: '#fbbf24',
    armPatchBg: '#15803d',
    armPatchBorder: '#eab308',
    armArcColor: '#15803d',
    hasFlagPatch: true,
    isBatik: false,
  },
  guru: {
    agency: 'guru',
    label: 'Batik Biru Guru / Pendidik',
    summary: 'Kemeja batik biru royal motif emas-sian, celana navy gelap & pin saku.',
    defaultUniformStyle: 'korpri',
    shirt: '#1d4f91',
    pants: '#1c2538',
    collar: '#1d4f91',
    belt: '#181c24',
    buckle: '#d4af37',
    hijab: '#1c2538',
    hatStyle: 'none',
    chestLabel: 'GURU',
    chestTagBg: '#111827',
    chestTagFg: '#fbbf24',
    chestEmblemBg: '#d4af37',
    chestEmblemAccent: '#38bdf8',
    nameTagDefault: 'NAMA GURU',
    nameTagBg: '#111827',
    nameTagFg: '#fbbf24',
    armPatchBg: '#1d4ed8',
    armPatchBorder: '#d4af37',
    pocketPinColor: '#dc2626',
    hasGoldCuff: true,
    hasFlagPatch: true,
    isBatik: true,
    referenceImage: '/assets/aistudio/Gemini_Generated_Image__4__09f590e9.png',
  },
};

export const MALL_OUTFIT_IDS: UniformStyle[] = [
  'kasual_mall',
  'jaket_rebel',
  'batik_premium',
  'jas_pejabat',
];

export function isMallOutfit(style: UniformStyle | undefined | null): boolean {
  return Boolean(style && MALL_OUTFIT_IDS.includes(style));
}

export interface UniformMeta {
  id: UniformStyle;
  label: string;
  shirt: string;
  pants: string;
  trim: string;
  freeStarter: boolean;
  price?: number;
}

export const UNIFORM_STYLES: UniformMeta[] = [
  { id: 'khaki', label: 'Khaki Dinas', shirt: '#c4ae89', pants: '#b89f74', trim: '#6e5734', freeStarter: true },
  { id: 'korpri', label: 'Batik Korpri', shirt: '#1d4f91', pants: '#1c2538', trim: '#93c5fd', freeStarter: true },
  { id: 'putih_hitam', label: 'Putih Hitam', shirt: '#f1f5f9', pants: '#1e242b', trim: '#475569', freeStarter: true },
  { id: 'batik', label: 'Batik Dermayu', shirt: '#b45309', pants: '#292524', trim: '#fcd34d', freeStarter: true },
  { id: 'kasual_mall', label: 'Kemeja Mall', shirt: '#0ea5e9', pants: '#334155', trim: '#e0f2fe', freeStarter: false, price: 180000 },
  { id: 'jaket_rebel', label: 'Jaket Rebel', shirt: '#991b1b', pants: '#18181b', trim: '#fca5a5', freeStarter: false, price: 320000 },
  { id: 'batik_premium', label: 'Batik Sutra', shirt: '#7c2d12', pants: '#1c1917', trim: '#fbbf24', freeStarter: false, price: 420000 },
  { id: 'jas_pejabat', label: 'Jas Pejabat', shirt: '#111827', pants: '#0f172a', trim: '#f59e0b', freeStarter: false, price: 650000 },
];

export const UNIFORM_MAP: Record<UniformStyle, UniformMeta> = UNIFORM_STYLES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<UniformStyle, UniformMeta>
);

export const SKIN_TONES: Array<{ id: string; label: string; hex: string }> = [
  { id: 'porcelain', label: 'Putih Cerah', hex: '#f8e0d0' },
  { id: 'fair', label: 'Putih Hangat', hex: '#f1c8a8' },
  { id: 'light_ivory', label: 'Gading', hex: '#e8b896' },
  { id: 'warm_sand', label: 'Kuning Langsat', hex: '#dca37c' },
  { id: 'golden', label: 'Sawo Muda', hex: '#cf8f63' },
  { id: 'tan', label: 'Sawo Matang', hex: '#ba7a4f' },
  { id: 'caramel', label: 'Karamel', hex: '#a3653e' },
  { id: 'bronze', label: 'Perunggu', hex: '#8a5232' },
  { id: 'cocoa', label: 'Cokelat Tua', hex: '#6d3f25' },
  { id: 'espresso', label: 'Gelap Eksotis', hex: '#4e2c1a' },
];

export const BODY_SIZES: Array<{ id: BodySize; label: string; desc: string }> = [
  { id: 'slim', label: 'Ramping', desc: 'Tinggi & ringan' },
  { id: 'normal', label: 'Normal', desc: 'Proporsional' },
  { id: 'muscular', label: 'Atletis', desc: 'Bahu bidang' },
  { id: 'stocky', label: 'Berisi', desc: 'Tegar & berisi' },
];

export const FACE_SHAPES: Array<{ id: FaceShape; label: string }> = [
  { id: 'oval', label: 'Oval' },
  { id: 'round', label: 'Bulat' },
  { id: 'square', label: 'Kotak' },
  { id: 'diamond', label: 'Berlian' },
];

export const HAIR_STYLES: Array<{ id: HairStyle; label: string }> = [
  { id: 'pendek', label: 'Pendek' },
  { id: 'rapi', label: 'Rapi ASN' },
  { id: 'belah_tengah', label: 'Belah Tengah' },
  { id: 'keriting', label: 'Keriting' },
  { id: 'poni', label: 'Poni' },
  { id: 'kuncir', label: 'Kuncir' },
  { id: 'bob', label: 'Bob' },
  { id: 'panjang', label: 'Panjang' },
];

export const HAIR_COLORS: Array<{ label: string; hex: string }> = [
  { label: 'Hitam', hex: '#1e242b' },
  { label: 'Cokelat Tua', hex: '#4a3122' },
  { label: 'Kastanye', hex: '#7c4328' },
  { label: 'Pirang', hex: '#d4a359' },
  { label: 'Merah Marun', hex: '#7f1d1d' },
  { label: 'Abu Perak', hex: '#94a3b8' },
  { label: 'Biru Malam', hex: '#1e3a8a' },
  { label: 'Toska', hex: '#0f766e' },
];

export const SHIRT_COLORS: Array<{ label: string; hex: string }> = [
  { label: 'Khaki', hex: '#c7aa76' },
  { label: 'Korpri Biru', hex: '#2563eb' },
  { label: 'Putih Cerah', hex: '#f1f5f9' },
  { label: 'Merah', hex: '#dc2626' },
  { label: 'Oranye', hex: '#ea580c' },
  { label: 'Kuning Emas', hex: '#eab308' },
  { label: 'Hijau Mint', hex: '#10b981' },
  { label: 'Biru Langit', hex: '#0ea5e9' },
  { label: 'Ungu', hex: '#7c3aed' },
  { label: 'Merah Muda', hex: '#ec4899' },
  { label: 'Cokelat Batik', hex: '#92400e' },
  { label: 'Hitam', hex: '#1e293b' },
];

export const PANTS_COLORS: Array<{ label: string; hex: string }> = [
  { label: 'Hitam', hex: '#1e293b' },
  { label: 'Abu Tua', hex: '#475569' },
  { label: 'Khaki Tua', hex: '#8e744b' },
  { label: 'Jeans Biru', hex: '#2563eb' },
  { label: 'Navy', hex: '#1e3a8a' },
  { label: 'Cokelat', hex: '#5c4033' },
  { label: 'Krem', hex: '#d6c7a9' },
  { label: 'Hijau Army', hex: '#3f6212' },
];

export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(v: unknown): v is string {
  return typeof v === 'string' && HEX_COLOR_REGEX.test(v);
}

export function resolveAppearance(
  profile: Pick<CharacterProfile, 'gender' | 'agency' | 'uniformStyle' | 'hijab'> &
    CharacterAppearanceFields
): ResolvedAppearance {
  const agencyUniform = AGENCY_UNIFORMS[profile.agency] || AGENCY_UNIFORMS.pemda;
  const uniform = UNIFORM_MAP[profile.uniformStyle] || UNIFORM_MAP.khaki;
  const wearingMall = isMallOutfit(profile.uniformStyle);
  const validBodySizes: BodySize[] = ['slim', 'normal', 'muscular', 'stocky'];
  const validFaceShapes: FaceShape[] = ['oval', 'round', 'square', 'diamond'];
  const validHairStyles: HairStyle[] = [
    'pendek',
    'rapi',
    'belah_tengah',
    'keriting',
    'poni',
    'kuncir',
    'bob',
    'panjang',
  ];

  const bodySize: BodySize =
    profile.bodySize && validBodySizes.includes(profile.bodySize)
      ? profile.bodySize
      : 'normal';
  const faceShape: FaceShape =
    profile.faceShape && validFaceShapes.includes(profile.faceShape)
      ? profile.faceShape
      : 'oval';
  const hairStyle: HairStyle =
    profile.hairStyle && validHairStyles.includes(profile.hairStyle)
      ? profile.hairStyle
      : profile.gender === 'female'
        ? 'kuncir'
        : 'belah_tengah';

  return {
    gender: profile.gender === 'female' ? 'female' : 'male',
    agency: profile.agency,
    uniformStyle: profile.uniformStyle,
    hijab: profile.gender === 'female' ? Boolean(profile.hijab) : false,
    bodySize,
    skinTone: isValidHexColor(profile.skinTone) ? profile.skinTone : '#e6b89c',
    faceShape,
    hairStyle,
    hairColor: isValidHexColor(profile.hairColor)
      ? profile.hairColor
      : profile.gender === 'female'
        ? '#3f2a1d'
        : '#1a1d24',
    shirtColor: wearingMall ? uniform.shirt : agencyUniform.shirt,
    pantsColor: wearingMall ? uniform.pants : agencyUniform.pants,
  };
}

export interface AsnRankMeta {
  level: number;
  title: string;
  golongan: string;
  minXp: number;
  baseSalary: number;
  allowance: number;
  deductionBpjs: number;
}

export const ASN_RANKS: AsnRankMeta[] = [
  { level: 1, title: 'Staf Pelaksana', golongan: 'II/c · Staf', minXp: 0, baseSalary: 180000, allowance: 60000, deductionBpjs: 25000 },
  { level: 2, title: 'Staf Senior', golongan: 'III/a · Staf', minXp: 350, baseSalary: 260000, allowance: 110000, deductionBpjs: 38000 },
  { level: 3, title: 'Kasubag', golongan: 'III/c · Eselon IV', minXp: 850, baseSalary: 360000, allowance: 190000, deductionBpjs: 55000 },
  { level: 4, title: 'Kasi', golongan: 'III/d · Eselon IV', minXp: 1600, baseSalary: 480000, allowance: 290000, deductionBpjs: 78000 },
  { level: 5, title: 'Kabid', golongan: 'IV/a · Eselon III', minXp: 2600, baseSalary: 640000, allowance: 420000, deductionBpjs: 110000 },
  { level: 6, title: 'Sekretaris Dinas', golongan: 'IV/b · Eselon III', minXp: 4000, baseSalary: 840000, allowance: 590000, deductionBpjs: 145000 },
  { level: 7, title: 'Kepala Dinas / Pejabat', golongan: 'IV/c · Eselon II', minXp: 6000, baseSalary: 1100000, allowance: 820000, deductionBpjs: 195000 },
];

export function getRankByXp(xp: number): AsnRankMeta {
  let current = ASN_RANKS[0];
  for (const r of ASN_RANKS) {
    if (xp >= r.minXp) current = r;
  }
  return current;
}

export function getNextRank(xp: number): AsnRankMeta | null {
  for (const r of ASN_RANKS) {
    if (xp < r.minXp) return r;
  }
  return null;
}

export function getPlayerLevel(xp: number): number {
  return getRankByXp(xp).level;
}

export interface SalarySlip {
  id: string;
  timestamp: number;
  rankTitle: string;
  baseSalary: number;
  allowance: number;
  deductionBpjs: number;
  fines: number;
  netPay: number;
  note: string;
}

export interface ShopItem {
  id: string;
  shop: Exclude<ShopId, 'showroom'>;
  name: string;
  category: 'pakaian' | 'makanan' | 'minuman' | 'kebutuhan' | 'aksesori';
  price: number;
  effectText: string;
  energyGain?: number;
  rebelGain?: number;
  outfitId?: UniformStyle;
}

export const SHOP_ITEMS: ShopItem[] = [
  // Mall Indramayu
  { id: 'mall_kasual', shop: 'mall', name: 'Kemeja Kasual Mall', category: 'pakaian', price: 180000, effectText: 'Buka outfit Kemeja Mall', outfitId: 'kasual_mall' },
  { id: 'mall_rebel', shop: 'mall', name: 'Jaket Rebel Kulit', category: 'pakaian', price: 320000, effectText: 'Buka outfit Jaket Rebel', outfitId: 'jaket_rebel', rebelGain: 25 },
  { id: 'mall_batik_vip', shop: 'mall', name: 'Batik Sutra Indramayu', category: 'pakaian', price: 420000, effectText: 'Buka outfit Batik Sutra', outfitId: 'batik_premium' },
  { id: 'mall_jas', shop: 'mall', name: 'Jas Pejabat Eselon', category: 'pakaian', price: 650000, effectText: 'Buka outfit Jas Pejabat', outfitId: 'jas_pejabat' },
  { id: 'mall_parfum', shop: 'mall', name: 'Parfum & Kacamata Hitam', category: 'aksesori', price: 95000, effectText: '+30 Reputasi Rebel', rebelGain: 30 },
  { id: 'mall_tws', shop: 'mall', name: 'Earbuds TWS Wireless', category: 'aksesori', price: 145000, effectText: '+20 Energi · Gadget Musik', energyGain: 20 },
  { id: 'mall_powerbank', shop: 'mall', name: 'Powerbank 20.000 mAh', category: 'kebutuhan', price: 115000, effectText: 'Siap lembur & patroli kota' },
  { id: 'mall_smartwatch', shop: 'mall', name: 'Smartwatch Sport ASN', category: 'aksesori', price: 285000, effectText: '+25 Reputasi Rebel · Elegan', rebelGain: 25 },

  // Cafe Kopi Cimanuk & Tempat Makan
  { id: 'cafe_lengko', shop: 'cafe', name: 'Nasi Lengko Dermayu', category: 'makanan', price: 22000, effectText: 'Energi +40%', energyGain: 40 },
  { id: 'cafe_kopi', shop: 'cafe', name: 'Es Kopi Susu Cimanuk', category: 'minuman', price: 18000, effectText: 'Energi +30% · Anti Ngantuk', energyGain: 30 },
  { id: 'cafe_pindang', shop: 'cafe', name: 'Pindang Gombyang Spesial', category: 'makanan', price: 45000, effectText: 'Energi +75% · +10 Rebel', energyGain: 75, rebelGain: 10 },
  { id: 'cafe_paket_rapat', shop: 'cafe', name: 'Paket Nongkrong ASN', category: 'makanan', price: 65000, effectText: 'Energi Penuh +100%', energyGain: 100 },

  // Swalayan Yogya Indramayu
  { id: 'yogya_energi', shop: 'yogya', name: 'Minuman Energi Dingin', category: 'minuman', price: 15000, effectText: 'Energi +28%', energyGain: 28 },
  { id: 'yogya_snack', shop: 'yogya', name: 'Roti & Keripik Mangga', category: 'makanan', price: 24000, effectText: 'Energi +35%', energyGain: 35 },
  { id: 'yogya_jashujan', shop: 'yogya', name: 'Jas Hujan Pesisir', category: 'kebutuhan', price: 55000, effectText: 'Koleksi perlengkapan banjir rob' },
  { id: 'yogya_kado', shop: 'yogya', name: 'Bingkisan Relasi', category: 'kebutuhan', price: 120000, effectText: '+20 Reputasi Rebel', rebelGain: 20 },

  // Toserba Surya Indramayu
  { id: 'surya_sembako', shop: 'surya', name: 'Paket Sembako Hemat', category: 'kebutuhan', price: 85000, effectText: 'Energi +45% · Bekal rumah', energyGain: 45 },
  { id: 'surya_vitamin', shop: 'surya', name: 'Vitamin Stamina ASN', category: 'kebutuhan', price: 42000, effectText: 'Energi +55%', energyGain: 55 },
  { id: 'surya_kopi_renteng', shop: 'surya', name: 'Kopi Sachet Kantor', category: 'minuman', price: 12000, effectText: 'Energi +20%', energyGain: 20 },
  { id: 'surya_repair', shop: 'surya', name: 'Lap & Semir Dinas', category: 'kebutuhan', price: 38000, effectText: '+10 Reputasi Rebel', rebelGain: 10 },

  // Alfamart Sudirman
  { id: 'alfa_kopi', shop: 'alfamart', name: 'Bean Spot Es Kopi', category: 'minuman', price: 16000, effectText: 'Energi +32%', energyGain: 32 },
  { id: 'alfa_onigiri', shop: 'alfamart', name: 'Roti & Onigiri Pagi', category: 'makanan', price: 14000, effectText: 'Energi +28%', energyGain: 28 },
  { id: 'alfa_isotonic', shop: 'alfamart', name: 'Minuman Isotonik', category: 'minuman', price: 10000, effectText: 'Energi +22%', energyGain: 22 },
  { id: 'alfa_topup', shop: 'alfamart', name: 'Voucher Pulsa & E-Money', category: 'kebutuhan', price: 50000, effectText: '+15 Reputasi Rebel', rebelGain: 15 },

  // Indomaret Margadadi
  { id: 'indo_point', shop: 'indomaret', name: 'Point Coffee Latte', category: 'minuman', price: 20000, effectText: 'Energi +38%', energyGain: 38 },
  { id: 'indo_sariroti', shop: 'indomaret', name: 'Sandwich & Yoghurt', category: 'makanan', price: 18000, effectText: 'Energi +35%', energyGain: 35 },
  { id: 'indo_air', shop: 'indomaret', name: 'Air Mineral 1.5L', category: 'minuman', price: 8000, effectText: 'Energi +18%', energyGain: 18 },
  { id: 'indo_snackbox', shop: 'indomaret', name: 'Paket Camilan Lembur', category: 'makanan', price: 35000, effectText: 'Energi +50% · +8 Rebel', energyGain: 50, rebelGain: 8 },

  // Vantiara Minimarket
  { id: 'van_mangga', shop: 'vantiara', name: 'Jus Mangga Dermayu', category: 'minuman', price: 14000, effectText: 'Energi +30%', energyGain: 30 },
  { id: 'van_bento', shop: 'vantiara', name: 'Nasi Bento Siap Saji', category: 'makanan', price: 22000, effectText: 'Energi +44%', energyGain: 44 },
  { id: 'van_tisu', shop: 'vantiara', name: 'Perlengkapan Dinas Harian', category: 'kebutuhan', price: 28000, effectText: '+12 Reputasi Rebel', rebelGain: 12 },
  { id: 'van_teh', shop: 'vantiara', name: 'Es Teh Tarik Vantiara', category: 'minuman', price: 11000, effectText: 'Energi +24%', energyGain: 24 },
];

export interface ShowroomVehicle {
  id: string;
  kind: VehicleKind;
  name: string;
  category: 'motor' | 'mobil';
  price: number;
  topSpeedLabel: string;
  color: string;
  description: string;
  image?: string;
}

export const SHOWROOM_VEHICLES: ShowroomVehicle[] = [
  {
    id: 'sr_matic',
    kind: 'motor_dinas',
    name: 'Honda Beat 125',
    category: 'motor',
    price: 350000,
    topSpeedLabel: '110 km/j',
    color: '#0284c7',
    description: 'Skutik lincah favorit harian warga melewati gang Alun-Alun & Pasar Baru.',
    image: '/src/assets/images/motor_beat_blue_1798209058973.jpg',
  },
  {
    id: 'sr_sport',
    kind: 'motor_sport',
    name: 'Yamaha NMAX 155',
    category: 'motor',
    price: 900000,
    topSpeedLabel: '140 km/j',
    color: '#334155',
    description: 'Maxi skutik gagah untuk mengejar apel pagi & kabur cepat di Pantura.',
    image: '/src/assets/images/motor_nmax_dark_1798209036939.jpg',
  },
  {
    id: 'sr_hatch',
    kind: 'agya',
    name: 'Toyota Agya GR',
    category: 'mobil',
    price: 1650000,
    topSpeedLabel: '132 km/j',
    color: '#eab308',
    description: 'City car kuning lincah dan irit dengan bodi kompak khas jalanan Indramayu.',
    image: '/src/assets/images/car_agya_yellow_1798209018272.jpg',
  },
  {
    id: 'sr_jazz',
    kind: 'jazz',
    name: 'Honda Jazz RS',
    category: 'mobil',
    price: 2650000,
    topSpeedLabel: '148 km/j',
    color: '#dc2626',
    description: 'Hatchback merah sporty bermesin responsif dan spoiler belakang agresif.',
    image: '/src/assets/images/car_jazz_red_1798209020398.jpg',
  },
  {
    id: 'sr_mpv',
    kind: 'avanza',
    name: 'Toyota Avanza',
    category: 'mobil',
    price: 3400000,
    topSpeedLabel: '130 km/j',
    color: '#cbd5e1',
    description: 'MPV 7-penumpang sejuta umat dengan kabin luas untuk tugas lapangan tim.',
    image: '/src/assets/images/car_avanza_silver_1798209019441.jpg',
  },
  {
    id: 'sr_sedan',
    kind: 'byd',
    name: 'BYD Seal EV',
    category: 'mobil',
    price: 5900000,
    topSpeedLabel: '175 km/j',
    color: '#64748b',
    description: 'Sedan listrik futuristik bertenaga instan dengan lampu LED penuh & aerodinamis.',
    image: '/src/assets/images/car_byd_cyan_1798209018404.jpg',
  },
  {
    id: 'sr_suv',
    kind: 'fortuner',
    name: 'Toyota Fortuner GR',
    category: 'mobil',
    price: 8800000,
    topSpeedLabel: '160 km/j',
    color: '#0f172a',
    description: 'SUV gagah kasta pejabat tinggi lengkap dengan gril krom & tenaga besar.',
    image: '/src/assets/images/car_fortuner_black_1798209038949.jpg',
  },
];

export interface CharacterProfile extends CharacterAppearanceFields {
  uid: string;
  name: string;
  gender: Gender;
  agency: AgencyId;
  uniformStyle: UniformStyle;
  hijab: boolean;
  origin: OriginType;
  originCity: string;
  housingId: string;
  cash: number;
  xp: number;
  rebelScore: number;
  missionsCompleted: number;
  energy: number;
  ownedOutfits: UniformStyle[];
  ownedVehicles: string[];
  ownedItems: string[];
  fishIds: string[];
  bankBalance: number;
  workdaysCompleted: number;
  totalDeductions: number;
  fineCount: number;
}

export interface LeaderboardEntry {
  uid: string;
  name: string;
  agency: AgencyId;
  gender: Gender;
  rebelScore: number;
  missionsCompleted: number;
}

export interface MissionDef {
  id: string;
  agency: AgencyId;
  title: string;
  summary: string;
  targetName: string;
  targetX: number;
  targetY: number;
  rewardCash: number;
  rewardXp: number;
  rewardRebel: number;
  energyCost: number;
  kind: 'delivery' | 'patrol' | 'escort' | 'survey' | 'razia' | 'sosialisasi';
}

// 21 Role-Specific Missions (3 distinct authentic missions per agency!)
export const MISSIONS: MissionDef[] = [
  // === PEMERINTAH DAERAH (Pemda) ===
  {
    id: 'm_pemda_1',
    agency: 'pemda',
    title: 'Disposisi Bupati ke Pendopo',
    summary: 'Antar map disposisi prioritas pengamanan Bunderan Mangga sebelum rapat paripurna.',
    targetName: 'Bunderan Mangga',
    targetX: 822,
    targetY: 1850,
    rewardCash: 165000,
    rewardXp: 190,
    rewardRebel: 85,
    energyCost: 15,
    kind: 'delivery',
  },
  {
    id: 'm_pemda_2',
    agency: 'pemda',
    title: 'Inspeksi Banjir Taman Cimanuk',
    summary: 'Pantau tanggul Sungai Cimanuk dan laporkan titik rawan genangan ke posko.',
    targetName: 'Taman Cimanuk',
    targetX: 2292,
    targetY: 1020,
    rewardCash: 195000,
    rewardXp: 230,
    rewardRebel: 100,
    energyCost: 18,
    kind: 'survey',
  },
  {
    id: 'm_pemda_3',
    agency: 'pemda',
    title: 'Sidang Anggaran & Belanja MPP',
    summary: 'Sampaikan dokumen RAPBD dan cek kesiapan layanan warga di Mall Pelayanan Publik.',
    targetName: 'Mall Indramayu',
    targetX: 2040,
    targetY: 1080,
    rewardCash: 220000,
    rewardXp: 260,
    rewardRebel: 115,
    energyCost: 20,
    kind: 'escort',
  },

  // === KEJAKSAAN NEGERI ===
  {
    id: 'm_kejari_1',
    agency: 'kejaksaan',
    title: 'Pengawalan Berkas P-21',
    summary: 'Kirim bundel berkas tuntutan penting langsung ke panitera Pengadilan Negeri.',
    targetName: 'Pengadilan Negeri',
    targetX: 1023,
    targetY: 1276,
    rewardCash: 210000,
    rewardXp: 240,
    rewardRebel: 110,
    energyCost: 18,
    kind: 'escort',
  },
  {
    id: 'm_kejari_2',
    agency: 'kejaksaan',
    title: 'Operasi Intelijen Pasar Baru',
    summary: 'Lakukan pemantauan harga sembako dan distribusi pangan di kawasan Pasar Baru.',
    targetName: 'Pasar Baru',
    targetX: 602,
    targetY: 1470,
    rewardCash: 185000,
    rewardXp: 215,
    rewardRebel: 105,
    energyCost: 16,
    kind: 'patrol',
  },
  {
    id: 'm_kejari_3',
    agency: 'kejaksaan',
    title: 'Penyuluhan Jaksa Masuk Sekolah',
    summary: 'Bawa materi anti-korupsi untuk pelajar di SMAN 1 Indramayu.',
    targetName: 'SMAN 1 Indramayu',
    targetX: 1030,
    targetY: 2208,
    rewardCash: 190000,
    rewardXp: 220,
    rewardRebel: 95,
    energyCost: 15,
    kind: 'sosialisasi',
  },

  // === PENGADILAN NEGERI ===
  {
    id: 'm_pn_1',
    agency: 'pengadilan',
    title: 'Antar Relaas Panggilan Sidang',
    summary: 'Sampaikan surat panggilan resmi saksi ke kompleks Kantor Pemda Indramayu.',
    targetName: 'Pemda Indramayu',
    targetX: 1470,
    targetY: 1125,
    rewardCash: 180000,
    rewardXp: 210,
    rewardRebel: 90,
    energyCost: 14,
    kind: 'delivery',
  },
  {
    id: 'm_pn_2',
    agency: 'pengadilan',
    title: 'Eksekusi Pemeriksaan Sengketa',
    summary: 'Verifikasi peta bidang sengketa bersama petugas ukur di Kantor ATR/BPN.',
    targetName: 'Kantor BPN',
    targetX: 1556,
    targetY: 1912,
    rewardCash: 225000,
    rewardXp: 265,
    rewardRebel: 115,
    energyCost: 19,
    kind: 'survey',
  },
  {
    id: 'm_pn_3',
    agency: 'pengadilan',
    title: 'Koordinasi Saksi di Swalayan Yogya',
    summary: 'Temui saksi ahli perdata di pelataran Swalayan Yogya Jl. Sudirman.',
    targetName: 'Swalayan Yogya',
    targetX: 600,
    targetY: 1128,
    rewardCash: 175000,
    rewardXp: 205,
    rewardRebel: 95,
    energyCost: 14,
    kind: 'escort',
  },

  // === ATR / BPN ===
  {
    id: 'm_bpn_1',
    agency: 'bpn',
    title: 'Ukur Patok Lahan Cimanuk Timur',
    summary: 'Sebrangi jembatan Sungai Cimanuk untuk mengukur batas tanah warga timur.',
    targetName: 'Jembatan Timur',
    targetX: 2680,
    targetY: 1210,
    rewardCash: 230000,
    rewardXp: 270,
    rewardRebel: 120,
    energyCost: 22,
    kind: 'survey',
  },
  {
    id: 'm_bpn_2',
    agency: 'bpn',
    title: 'Pembagian Sertifikat PTSL',
    summary: 'Bagikan bundel sertifikat tanah elektronik langsung ke warga di Alun-Alun.',
    targetName: 'Alun-Alun Puspa Wangi',
    targetX: 1470,
    targetY: 1365,
    rewardCash: 185000,
    rewardXp: 215,
    rewardRebel: 95,
    energyCost: 15,
    kind: 'delivery',
  },
  {
    id: 'm_bpn_3',
    agency: 'bpn',
    title: 'Pemetaan Lahan Showroom Baru',
    summary: 'Validasi batas sertifikat komersial di kawasan Showroom Jl. Soekarno Hatta.',
    targetName: 'Showroom Indramayu',
    targetX: 610,
    targetY: 2210,
    rewardCash: 205000,
    rewardXp: 235,
    rewardRebel: 105,
    energyCost: 17,
    kind: 'survey',
  },

  // === KPU INDRAMAYU ===
  {
    id: 'm_kpu_1',
    agency: 'kpu',
    title: 'Distribusi Logistik Kotak Suara',
    summary: 'Antar segel dan kotak simulasi suara dari Pekandangan menuju Islamic Centre.',
    targetName: 'Islamic Centre',
    targetX: 2060,
    targetY: 2195,
    rewardCash: 235000,
    rewardXp: 280,
    rewardRebel: 125,
    energyCost: 20,
    kind: 'delivery',
  },
  {
    id: 'm_kpu_2',
    agency: 'kpu',
    title: 'Sosialisasi Pemilih Pemula',
    summary: 'Edukasi simulasi pencoblosan bagi pelajar di depan SMAN 1 Indramayu.',
    targetName: 'SMAN 1 Indramayu',
    targetX: 1030,
    targetY: 2208,
    rewardCash: 180000,
    rewardXp: 210,
    rewardRebel: 100,
    energyCost: 15,
    kind: 'sosialisasi',
  },
  {
    id: 'm_kpu_3',
    agency: 'kpu',
    title: 'Audit Lokasi Gudang Toserba',
    summary: 'Cek kesiapan jalur angkut logistik pemilu melewati Toserba Surya.',
    targetName: 'Toserba Surya',
    targetX: 1120,
    targetY: 1625,
    rewardCash: 195000,
    rewardXp: 225,
    rewardRebel: 105,
    energyCost: 17,
    kind: 'patrol',
  },

  // === KEMENTERIAN AGAMA (Kemenag) ===
  {
    id: 'm_kemenag_1',
    agency: 'kemenag',
    title: 'Layanan Manasik Islamic Centre',
    summary: 'Kirim koper panduan jemaah haji dari Jl. Olahraga ke gerbang Islamic Centre.',
    targetName: 'Islamic Centre',
    targetX: 2060,
    targetY: 2195,
    rewardCash: 175000,
    rewardXp: 205,
    rewardRebel: 85,
    energyCost: 14,
    kind: 'delivery',
  },
  {
    id: 'm_kemenag_2',
    agency: 'kemenag',
    title: 'Verifikasi Jadwal Masjid Agung',
    summary: 'Antarkan edaran kegiatan hari besar ke pengurus Masjid Agung Indramayu.',
    targetName: 'Masjid Agung',
    targetX: 1998,
    targetY: 1373,
    rewardCash: 165000,
    rewardXp: 195,
    rewardRebel: 85,
    energyCost: 13,
    kind: 'escort',
  },
  {
    id: 'm_kemenag_3',
    agency: 'kemenag',
    title: 'Koordinasi Kafe Halal Cimanuk',
    summary: 'Serahkan berkas sertifikat halal bagi pelaku UMKM di Cafe Kopi Cimanuk.',
    targetName: 'Cafe Kopi Cimanuk',
    targetX: 2260,
    targetY: 1350,
    rewardCash: 195000,
    rewardXp: 230,
    rewardRebel: 100,
    energyCost: 16,
    kind: 'survey',
  },

  // === GURU / PENDIDIK ===
  {
    id: 'm_guru_1',
    agency: 'guru',
    title: 'Ambil Modul Ujian di Alun-Alun',
    summary: 'Segera ambil paket cetak lembar ujian bersama koordinator di Alun-Alun.',
    targetName: 'Alun-Alun Puspa Wangi',
    targetX: 1470,
    targetY: 1365,
    rewardCash: 170000,
    rewardXp: 215,
    rewardRebel: 90,
    energyCost: 14,
    kind: 'delivery',
  },
  {
    id: 'm_guru_2',
    agency: 'guru',
    title: 'Rombongan Literasi ke KPU',
    summary: 'Dampingi perwakilan OSIS mempelajari demokrasi lokal di kantor KPU.',
    targetName: 'KPU Indramayu',
    targetX: 1057,
    targetY: 1912,
    rewardCash: 190000,
    rewardXp: 240,
    rewardRebel: 105,
    energyCost: 16,
    kind: 'escort',
  },
  {
    id: 'm_guru_3',
    agency: 'guru',
    title: 'Belanja Alat Peraga Toserba Surya',
    summary: 'Beli spidol, buku panduan, dan perlengkapan kelas di Toserba Surya.',
    targetName: 'Toserba Surya',
    targetX: 1120,
    targetY: 1625,
    rewardCash: 160000,
    rewardXp: 195,
    rewardRebel: 85,
    energyCost: 13,
    kind: 'sosialisasi',
  },
];

export interface CrimeMissionDef {
  id: string;
  title: string;
  summary: string;
  targetName: string;
  targetX: number;
  targetY: number;
  rewardCash: number;
  rewardXp: number;
  rewardRebel: number;
  energyCost: number;
  wantedLevel: 1 | 2 | 3 | 4;
  fineAmount: number;
  jailSeconds: number;
}

export const CRIME_MISSIONS: CrimeMissionDef[] = [
  {
    id: 'crime_pungli_pasar',
    title: 'Setoran Liar Parkir Pasar Baru',
    summary: 'Ambil jatah parkir ilegal di belakang Pasar Baru. Hati-hati 1 polisi berlari mengejar!',
    targetName: 'Pasar Baru',
    targetX: 602,
    targetY: 1470,
    rewardCash: 340000,
    rewardXp: 240,
    rewardRebel: 220,
    energyCost: 22,
    wantedLevel: 1,
    fineAmount: 15000,
    jailSeconds: 10,
  },
  {
    id: 'crime_berkas_gelap',
    title: 'Selundupkan Berkas Proyek Rahasia',
    summary: 'Serahkan salinan tender proyek ke perantara di Dermaga Cimanuk. 2 polisi berlari mengejar!',
    targetName: 'Dermaga Cimanuk',
    targetX: 2290,
    targetY: 1380,
    rewardCash: 460000,
    rewardXp: 310,
    rewardRebel: 290,
    energyCost: 25,
    wantedLevel: 2,
    fineAmount: 25000,
    jailSeconds: 14,
  },
  {
    id: 'crime_sembako',
    title: 'Manipulasi Gudang Sembako Malam',
    summary: 'Alihkan sebagian karung gudang dekat Toserba Surya ke pembeli gelap. 2 polisi mengejar!',
    targetName: 'Toserba Surya',
    targetX: 1120,
    targetY: 1625,
    rewardCash: 410000,
    rewardXp: 280,
    rewardRebel: 250,
    energyCost: 22,
    wantedLevel: 2,
    fineAmount: 20000,
    jailSeconds: 12,
  },
  {
    id: 'crime_balap_liar',
    title: 'Kurir Paket Terlarang Bunderan',
    summary: 'Kebut bawa paket menuju Bunderan Mangga saat motor polisi mulai mengejar!',
    targetName: 'Bunderan Mangga',
    targetX: 822,
    targetY: 1850,
    rewardCash: 550000,
    rewardXp: 360,
    rewardRebel: 340,
    energyCost: 28,
    wantedLevel: 3,
    fineAmount: 35000,
    jailSeconds: 18,
  },
  {
    id: 'crime_markup_showroom',
    title: 'Jual Faktur Mobil Bodong Showroom',
    summary: 'Tukar faktur palsu di belakang Showroom. Motor patroli polisi siaga mengejar!',
    targetName: 'Showroom Otomotif',
    targetX: 605,
    targetY: 2204,
    rewardCash: 580000,
    rewardXp: 390,
    rewardRebel: 360,
    energyCost: 26,
    wantedLevel: 3,
    fineAmount: 40000,
    jailSeconds: 20,
  },
  {
    id: 'crime_stasiun_jatibarang',
    title: 'Pencurian Kargo Kereta Stasiun Jatibarang',
    summary: 'Bajak muatan bernilai tinggi di peron Stasiun Jatibarang. Mobil patroli polisi mengejar penuh!',
    targetName: 'Stasiun Jatibarang',
    targetX: 1610,
    targetY: 2900,
    rewardCash: 600000,
    rewardXp: 460,
    rewardRebel: 420,
    energyCost: 30,
    wantedLevel: 4,
    fineAmount: 50000,
    jailSeconds: 24,
  },
];

export type ActivityKind = 'fishing' | 'sport';

export interface FishCatchDef {
  id: string;
  name: string;
  rarity: 'biasa' | 'bagus' | 'langka';
  price: number;
  xp: number;
  weightLabel: string;
  weightChance: number;
}

export const FISH_CATCHES: FishCatchDef[] = [
  { id: 'fish_layang', name: 'Ikan Layang Segar', rarity: 'biasa', price: 28000, xp: 35, weightLabel: '0.6 kg', weightChance: 32 },
  { id: 'fish_bandeng', name: 'Ikan Bandeng Indramayu', rarity: 'biasa', price: 42000, xp: 45, weightLabel: '1.1 kg', weightChance: 28 },
  { id: 'fish_udang', name: 'Udang Windu Tambak', rarity: 'bagus', price: 68000, xp: 65, weightLabel: '0.8 kg', weightChance: 20 },
  { id: 'fish_kakap', name: 'Ikan Kakap Merah Karangsong', rarity: 'bagus', price: 95000, xp: 85, weightLabel: '2.3 kg', weightChance: 13 },
  { id: 'fish_rajungan', name: 'Rajungan Super Pesisir', rarity: 'langka', price: 145000, xp: 120, weightLabel: '1.6 kg', weightChance: 7 },
];

export type SportGameType = 'jogging' | 'pushup' | 'rally';

export interface SportActivityDef {
  id: string;
  gameType: SportGameType;
  name: string;
  subtitle: string;
  miniGameLabel: string;
  durationSec: number;
  energyGain: number;
  healthBoost: number;
  xpReward: number;
  cashBonus: number;
}

export const SPORT_ACTIVITIES: SportActivityDef[] = [
  {
    id: 'sport_jogging',
    gameType: 'jogging',
    name: 'Jogging / Lari Pagi',
    subtitle: 'Tekan Spasi atau tombol saat penanda tepat di zona hijau untuk menjaga ritme lari.',
    miniGameLabel: 'Mini-Game Ritme',
    durationSec: 12,
    energyGain: 35,
    healthBoost: 15,
    xpReward: 45,
    cashBonus: 18000,
  },
  {
    id: 'sport_pushup',
    gameType: 'pushup',
    name: 'Push-Up / Fitness',
    subtitle: 'Tap cepat atau tahan-lepas untuk mengisi bar kekuatan dalam hitungan 12 detik.',
    miniGameLabel: 'Meter Kekuatan',
    durationSec: 12,
    energyGain: 45,
    healthBoost: 22,
    xpReward: 65,
    cashBonus: 28000,
  },
  {
    id: 'sport_rally',
    gameType: 'rally',
    name: 'Badminton / Sepak Bola',
    subtitle: 'Klik atau ketuk kok & bola yang memantul sebelum jatuh ke lapangan untuk cetak skor.',
    miniGameLabel: 'Refleks 2D',
    durationSec: 15,
    energyGain: 55,
    healthBoost: 28,
    xpReward: 85,
    cashBonus: 40000,
  },
];

export interface SideQuestDef {
  id: string;
  npcId: string;
  giverName: string;
  title: string;
  summary: string;
  targetName: string;
  targetX: number;
  targetY: number;
  rewardCash: number;
  rewardXp: number;
  rewardRebel: number;
  energyCost: number;
}

export const SIDE_QUESTS: SideQuestDef[] = [
  {
    id: 'sq_mangga',
    npcId: 'npc_ped_1',
    giverName: 'Mang Darso',
    title: 'Antar Keranjang Mangga Gedong',
    summary: 'Kirimkan 1 keranjang mangga segar ke pengelola Cafe Kopi Cimanuk.',
    targetName: 'Cafe Kopi Cimanuk',
    targetX: 2218,
    targetY: 1352,
    rewardCash: 95000,
    rewardXp: 115,
    rewardRebel: 45,
    energyCost: 10,
  },
  {
    id: 'sq_lengko',
    npcId: 'npc_ped_2',
    giverName: 'Bi Tarsih',
    title: 'Pesanan 5 Bungkus Nasi Lengko',
    summary: 'Staf BPN sudah menunggu makan siang Nasi Lengko hangat dari Pasar Baru.',
    targetName: 'Kantor BPN',
    targetX: 1556,
    targetY: 1912,
    rewardCash: 105000,
    rewardXp: 120,
    rewardRebel: 40,
    energyCost: 10,
  },
  {
    id: 'sq_cendol',
    npcId: 'npc_ped_3',
    giverName: 'Kang Udin',
    title: 'Titip Es Batu ke Yogya',
    summary: 'Ambil pasokan es batu tambahan di Swalayan Yogya lalu kirim ke area Alun-Alun.',
    targetName: 'Alun-Alun Puspa Wangi',
    targetX: 1470,
    targetY: 1365,
    rewardCash: 85000,
    rewardXp: 95,
    rewardRebel: 50,
    energyCost: 10,
  },
  {
    id: 'sq_tahu',
    npcId: 'npc_ped_4',
    giverName: 'Teh Nia',
    title: 'Antar Tahu Gejrot ke Pengadilan',
    summary: 'Kirim pesanan tahu gejrot pedas untuk petugas jaga Pengadilan Negeri.',
    targetName: 'Pengadilan Negeri',
    targetX: 1023,
    targetY: 1276,
    rewardCash: 90000,
    rewardXp: 105,
    rewardRebel: 45,
    energyCost: 8,
  },
  {
    id: 'sq_senar',
    npcId: 'npc_ngm_1',
    giverName: 'Rendi',
    title: 'Antar Senar Gitar Cadangan',
    summary: 'Tolong bawakan senar gitar ke Jono di Taman Cimanuk sebelum ia tampil sore.',
    targetName: 'Taman Cimanuk',
    targetX: 2292,
    targetY: 1020,
    rewardCash: 110000,
    rewardXp: 130,
    rewardRebel: 75,
    energyCost: 12,
  },
  {
    id: 'sq_busi',
    npcId: 'npc_sup_1',
    giverName: 'Pak Toto',
    title: 'Jemput Sparepart Angkot',
    summary: 'Ambil busi & oli di Showroom Jl. Soekarno Hatta lalu lapor ke pangkalan KPU.',
    targetName: 'KPU Indramayu',
    targetX: 1057,
    targetY: 1912,
    rewardCash: 125000,
    rewardXp: 145,
    rewardRebel: 55,
    energyCost: 12,
  },
];

export interface VehicleSpec {
  kind: VehicleKind;
  label: string;
  length: number;
  width: number;
  maxSpeed: number;
  accel: number;
  turnRate: number;
  isOfficial: boolean;
}

export const VEHICLE_SPECS: Record<VehicleKind, VehicleSpec> = {
  motor_dinas: { kind: 'motor_dinas', label: 'Honda Beat 125', length: 30, width: 14, maxSpeed: 395, accel: 480, turnRate: 4.0, isOfficial: true },
  motor_sport: { kind: 'motor_sport', label: 'Yamaha NMAX 155', length: 34, width: 15, maxSpeed: 470, accel: 550, turnRate: 4.1, isOfficial: false },
  mobil_dinas: { kind: 'mobil_dinas', label: 'Mobil Dinas', length: 56, width: 28, maxSpeed: 350, accel: 330, turnRate: 2.8, isOfficial: true },
  operasional: { kind: 'operasional', label: 'Operasional', length: 62, width: 30, maxSpeed: 315, accel: 280, turnRate: 2.4, isOfficial: true },
  sedan: { kind: 'sedan', label: 'Sedan Kota', length: 54, width: 26, maxSpeed: 410, accel: 390, turnRate: 3.0, isOfficial: false },
  hatchback: { kind: 'hatchback', label: 'Hatchback', length: 48, width: 26, maxSpeed: 375, accel: 370, turnRate: 3.3, isOfficial: false },
  agya: { kind: 'agya', label: 'Toyota Agya GR', length: 47, width: 25, maxSpeed: 395, accel: 410, turnRate: 3.5, isOfficial: false },
  jazz: { kind: 'jazz', label: 'Honda Jazz RS', length: 51, width: 26, maxSpeed: 445, accel: 465, turnRate: 3.4, isOfficial: false },
  avanza: { kind: 'avanza', label: 'Toyota Avanza', length: 60, width: 29, maxSpeed: 365, accel: 340, turnRate: 2.75, isOfficial: false },
  byd: { kind: 'byd', label: 'BYD Seal EV', length: 60, width: 28, maxSpeed: 510, accel: 610, turnRate: 3.15, isOfficial: false },
  fortuner: { kind: 'fortuner', label: 'Toyota Fortuner GR', length: 66, width: 32, maxSpeed: 440, accel: 430, turnRate: 2.65, isOfficial: false },
  mpv: { kind: 'mpv', label: 'MPV Keluarga', length: 60, width: 29, maxSpeed: 345, accel: 310, turnRate: 2.6, isOfficial: false },
  suv_pejabat: { kind: 'suv_pejabat', label: 'SUV Pejabat', length: 64, width: 32, maxSpeed: 430, accel: 420, turnRate: 2.7, isOfficial: true },
  angkot: { kind: 'angkot', label: 'Angkot Dermayu', length: 60, width: 28, maxSpeed: 290, accel: 250, turnRate: 2.5, isOfficial: false },
  pickup: { kind: 'pickup', label: 'Pickup Mangga', length: 58, width: 28, maxSpeed: 305, accel: 270, turnRate: 2.5, isOfficial: false },
  polisi: { kind: 'polisi', label: 'Patroli Polisi', length: 58, width: 28, maxSpeed: 460, accel: 490, turnRate: 3.2, isOfficial: true },
};

export interface WorldEventState {
  kind: WorldEventKind;
  title: string;
  description: string;
  endsAt: number;
  x?: number;
  y?: number;
}

export interface NetPlayer extends CharacterAppearanceFields {
  clientId: string;
  uid: string;
  name: string;
  gender: Gender;
  agency: AgencyId;
  uniformStyle: UniformStyle;
  hijab: boolean;
  x: number;
  y: number;
  angle: number;
  speed: number;
  vehicleId: string | null;
  moving: boolean;
  chatBubble?: string;
  chatBubbleUntil?: number;
}

export interface NetVehicle {
  id: string;
  kind: VehicleKind;
  label: string;
  x: number;
  y: number;
  angle: number;
  speed: number;
  color: string;
  isOfficial: boolean;
  agency?: AgencyId;
  ownerUid?: string;
  driverClientId: string | null;
}

export interface ChatMessage {
  id: string;
  clientId: string;
  uid: string;
  name: string;
  agency: AgencyId;
  text: string;
  timestamp: number;
  system?: boolean;
}

export type ProfileSyncPayload = Pick<
  CharacterProfile,
  | 'uid'
  | 'name'
  | 'gender'
  | 'agency'
  | 'uniformStyle'
  | 'hijab'
  | 'bodySize'
  | 'skinTone'
  | 'faceShape'
  | 'hairStyle'
  | 'hairColor'
  | 'shirtColor'
  | 'pantsColor'
>;

export interface MoneyRequestPayload {
  id: string;
  fromClientId: string;
  fromName: string;
  fromAgency: AgencyId;
  toClientId: string;
  toName: string;
  amount: number;
  note?: string;
  createdAt: number;
}

export interface TradeParticipantState {
  clientId: string;
  name: string;
  agency: AgencyId;
  items: string[];
  confirmed: boolean;
}

export interface TradeSessionPayload {
  id: string;
  a: TradeParticipantState;
  b: TradeParticipantState;
  updatedAt: number;
}

export type ClientToServerMessage =
  | {
      type: 'player:join';
      profile: ProfileSyncPayload;
      x: number;
      y: number;
      angle: number;
    }
  | {
      type: 'player:profileUpdate';
      profile: ProfileSyncPayload;
    }
  | {
      type: 'player:move';
      x: number;
      y: number;
      angle: number;
      speed: number;
      moving: boolean;
      vehicleId: string | null;
    }
  | { type: 'vehicle:enter'; vehicleId: string }
  | { type: 'vehicle:exit'; vehicleId: string; x: number; y: number; angle: number }
  | { type: 'vehicle:spawnOwned'; showroomId: string; x: number; y: number; angle: number }
  | { type: 'chat:send'; text: string }
  | { type: 'action:horn'; vehicleId: string }
  | { type: 'mission:complete'; missionTitle: string; agency: AgencyId }
  | { type: 'money:request'; targetClientId: string; amount: number; note?: string }
  | { type: 'money:respond'; requestId: string; accepted: boolean }
  | { type: 'trade:invite'; targetClientId: string }
  | { type: 'trade:respondInvite'; fromClientId: string; accepted: boolean }
  | { type: 'trade:update'; tradeId: string; items: string[] }
  | { type: 'trade:confirm'; tradeId: string; confirmed: boolean }
  | { type: 'trade:cancel'; tradeId: string };

export type ServerToClientMessage =
  | {
      type: 'world:init';
      clientId: string;
      players: NetPlayer[];
      vehicles: NetVehicle[];
      chatHistory: ChatMessage[];
      worldEvent: WorldEventState;
    }
  | { type: 'player:joined'; player: NetPlayer }
  | { type: 'player:updated'; player: NetPlayer }
  | { type: 'player:left'; clientId: string }
  | { type: 'vehicle:updated'; vehicle: NetVehicle }
  | { type: 'vehicle:enterDenied'; vehicleId: string; reason: string }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'event:update'; worldEvent: WorldEventState }
  | { type: 'fx:horn'; clientId: string; x: number; y: number }
  | { type: 'money:incoming'; request: MoneyRequestPayload }
  | {
      type: 'money:resolved';
      requestId: string;
      accepted: boolean;
      amount: number;
      fromClientId: string;
      fromName: string;
      toClientId: string;
      toName: string;
    }
  | {
      type: 'trade:invited';
      fromClientId: string;
      fromName: string;
      fromAgency: AgencyId;
    }
  | { type: 'trade:state'; session: TradeSessionPayload }
  | { type: 'trade:cancelled'; tradeId: string; reason: string }
  | {
      type: 'trade:complete';
      tradeId: string;
      givenItems: string[];
      receivedItems: string[];
      partnerName: string;
    };

// =========================================================================
// AGENCY-SPECIFIC JOB ROLES & DYNAMIC MISSIONS
// =========================================================================

export interface AgencyRoleDef {
  id: string;
  agency: AgencyId;
  title: string;
  shortTitle: string;
  division: string;
  description: string;
  color: string;
  missionTemplates: Array<{
    title: string;
    summary: string;
    targetName: string;
    targetX: number;
    targetY: number;
    rewardCash: number;
    rewardXp: number;
    rewardRebel: number;
    energyCost: number;
    kind: MissionDef['kind'];
  }>;
}

export const AGENCY_ROLES: AgencyRoleDef[] = [
  // === KPU KABUPATEN INDRAMAYU ===
  {
    id: 'kpu_parmas',
    agency: 'kpu',
    title: 'Staf Parmas',
    shortTitle: 'Parmas',
    division: 'Partisipasi Masyarakat & SDM',
    description: 'Menyelenggarakan sosialisasi pemilu, bimtek, rapat koordinasi, dan survei desa.',
    color: '#dc2626',
    missionTemplates: [
      {
        title: 'Sosialisasi Pemilih Pemula SMAN 1',
        summary: 'Berikan edukasi dan simulasi pencoblosan bagi pelajar di SMAN 1 Indramayu.',
        targetName: 'SMAN 1 Indramayu',
        targetX: 1030,
        targetY: 2208,
        rewardCash: 195000,
        rewardXp: 230,
        rewardRebel: 105,
        energyCost: 14,
        kind: 'sosialisasi',
      },
      {
        title: 'Bimtek KPPS di Islamic Centre',
        summary: 'Pimpin bimbingan teknis tata cara pemungutan suara di aula Islamic Centre.',
        targetName: 'Islamic Centre',
        targetX: 2060,
        targetY: 2195,
        rewardCash: 225000,
        rewardXp: 265,
        rewardRebel: 115,
        energyCost: 18,
        kind: 'sosialisasi',
      },
      {
        title: 'Rapat Koordinasi Alun-Alun & Pemda',
        summary: 'Hadiri rapat sinergi partisipasi pemilih bersama Forkopimda di Pendopo.',
        targetName: 'Pemda Indramayu',
        targetX: 1470,
        targetY: 1125,
        rewardCash: 185000,
        rewardXp: 215,
        rewardRebel: 95,
        energyCost: 14,
        kind: 'escort',
      },
      {
        title: 'Survey Desa Pesisir Karangsong',
        summary: 'Turun langsung mendata kesiapan TPS dan aspirasi warga pesisir Karangsong.',
        targetName: 'Pantai Karangsong',
        targetX: 3550,
        targetY: 1390,
        rewardCash: 245000,
        rewardXp: 290,
        rewardRebel: 130,
        energyCost: 20,
        kind: 'survey',
      },
    ],
  },
  {
    id: 'kpu_logistik',
    agency: 'kpu',
    title: 'Staf Logistik',
    shortTitle: 'Logistik',
    division: 'Keuangan, Umum & Logistik',
    description: 'Mengantar kotak suara/perlengkapan pemilu dan mengaudit aset BMN negara.',
    color: '#b91c1c',
    missionTemplates: [
      {
        title: 'Antar Kotak Suara ke Islamic Centre',
        summary: 'Distribusikan kotak suara tersegel dan bilik pemungutan menuju titik transit.',
        targetName: 'Islamic Centre',
        targetX: 2060,
        targetY: 2195,
        rewardCash: 235000,
        rewardXp: 275,
        rewardRebel: 120,
        energyCost: 18,
        kind: 'delivery',
      },
      {
        title: 'Audit Aset BMN Gudang Toserba',
        summary: 'Periksa label inventaris dan kelayakan penyimpanan logistik dekat Toserba Surya.',
        targetName: 'Toserba Surya',
        targetX: 1120,
        targetY: 1625,
        rewardCash: 205000,
        rewardXp: 240,
        rewardRebel: 105,
        energyCost: 16,
        kind: 'patrol',
      },
      {
        title: 'Kirim Segel & Tinta ke Stasiun Jatibarang',
        summary: 'Ambil dan cek kiriman kargo logistik pemilu yang tiba di Stasiun Jatibarang.',
        targetName: 'Stasiun Jatibarang',
        targetX: 1610,
        targetY: 2900,
        rewardCash: 265000,
        rewardXp: 310,
        rewardRebel: 135,
        energyCost: 22,
        kind: 'delivery',
      },
    ],
  },
  {
    id: 'kpu_rendatin',
    agency: 'kpu',
    title: 'Staf Rendatin',
    shortTitle: 'Rendatin',
    division: 'Perencanaan, Data & Informasi',
    description: 'Menyusun laporan data pemilih, input komputer kantor, dan verifikasi dokumen.',
    color: '#991b1b',
    missionTemplates: [
      {
        title: 'Input Rekap DPT di Komputer KPU',
        summary: 'Masuk ke kantor KPU [E] dan selesaikan input laporan pemutakhiran data pemilih.',
        targetName: 'Kantor KPU',
        targetX: 1057,
        targetY: 1912,
        rewardCash: 190000,
        rewardXp: 225,
        rewardRebel: 90,
        energyCost: 12,
        kind: 'survey',
      },
      {
        title: 'Verifikasi Dokumen Pemilih ke BPN',
        summary: 'Cocokkan peta wilayah dan batas RT/RW bersama tim pemetaan ATR/BPN.',
        targetName: 'Kantor ATR/BPN',
        targetX: 1556,
        targetY: 1912,
        rewardCash: 215000,
        rewardXp: 250,
        rewardRebel: 105,
        energyCost: 16,
        kind: 'survey',
      },
      {
        title: 'Sinkronisasi Laporan ke MPP',
        summary: 'Serahkan arsip rekapitulasi kependudukan ke loket data Mall Pelayanan Publik.',
        targetName: 'Mall Pelayanan Publik',
        targetX: 1026,
        targetY: 236,
        rewardCash: 240000,
        rewardXp: 280,
        rewardRebel: 115,
        energyCost: 18,
        kind: 'delivery',
      },
    ],
  },

  // === PEMERINTAH DAERAH ===
  {
    id: 'pemda_protokol',
    agency: 'pemda',
    title: 'Staf Protokol & Disposisi',
    shortTitle: 'Protokol',
    division: 'Sekretariat Daerah',
    description: 'Mengatur agenda pimpinan, disposisi surat, dan koordinasi antar instansi.',
    color: '#d97706',
    missionTemplates: [
      {
        title: 'Disposisi Bupati ke Bunderan Mangga',
        summary: 'Antar map disposisi prioritas pengamanan sebelum rapat paripurna.',
        targetName: 'Bunderan Mangga',
        targetX: 822,
        targetY: 1850,
        rewardCash: 180000,
        rewardXp: 205,
        rewardRebel: 90,
        energyCost: 14,
        kind: 'delivery',
      },
      {
        title: 'Koordinasi Layanan MPP',
        summary: 'Cek kesiapan antrian dan loket perizinan di Mall Pelayanan Publik.',
        targetName: 'Mall Pelayanan Publik',
        targetX: 1026,
        targetY: 236,
        rewardCash: 220000,
        rewardXp: 255,
        rewardRebel: 110,
        energyCost: 16,
        kind: 'escort',
      },
    ],
  },
  {
    id: 'pemda_admin_izin',
    agency: 'pemda',
    title: 'Admin Perizinan MPP',
    shortTitle: 'Perizinan',
    division: 'DPMPTSP · Layanan 1 Pintu',
    description: 'Memverifikasi izin usaha warga, IMB, dan melayani antrian di MPP.',
    color: '#b45309',
    missionTemplates: [
      {
        title: 'Verifikasi Berkas Izin di MPP',
        summary: 'Masuk ke gedung MPP [E] untuk meninjau berkas izin usaha warga.',
        targetName: 'Mall Pelayanan Publik',
        targetX: 1026,
        targetY: 236,
        rewardCash: 205000,
        rewardXp: 240,
        rewardRebel: 95,
        energyCost: 14,
        kind: 'survey',
      },
      {
        title: 'Inspeksi Banjir Taman Cimanuk',
        summary: 'Pantau tanggul Sungai Cimanuk dan laporkan kondisi drainase kota.',
        targetName: 'Taman Cimanuk',
        targetX: 2292,
        targetY: 1020,
        rewardCash: 210000,
        rewardXp: 245,
        rewardRebel: 105,
        energyCost: 16,
        kind: 'survey',
      },
    ],
  },
  {
    id: 'pemda_teller_mitra',
    agency: 'pemda',
    title: 'Teller / CS Mitra BRI',
    shortTitle: 'Teller/CS',
    division: 'Keuangan & Perbankan Daerah',
    description: 'Melayani transaksi warga, validasi setoran retribusi, dan rekonsiliasi kas di Bank BRI.',
    color: '#0369a1',
    missionTemplates: [
      {
        title: 'Layanan Nasabah di Bank BRI',
        summary: 'Datangi Bank BRI [E] dan bantu validasi antrian setoran warga.',
        targetName: 'Bank BRI Indramayu',
        targetX: 1535,
        targetY: 2402,
        rewardCash: 200000,
        rewardXp: 235,
        rewardRebel: 90,
        energyCost: 14,
        kind: 'delivery',
      },
      {
        title: 'Setoran Retribusi Pasar Baru',
        summary: 'Rekonsiliasi bukti setor harian pedagang di sekitar Pasar Baru.',
        targetName: 'Pasar Baru',
        targetX: 602,
        targetY: 1470,
        rewardCash: 195000,
        rewardXp: 220,
        rewardRebel: 100,
        energyCost: 15,
        kind: 'patrol',
      },
    ],
  },

  // === KEJAKSAAN NEGERI ===
  {
    id: 'kejari_jaksa',
    agency: 'kejaksaan',
    title: 'Jaksa Penuntut Umum',
    shortTitle: 'JPU',
    division: 'Tindak Pidana Umum',
    description: 'Mengawal berkas P-21, koordinasi sidang di Pengadilan Negeri, dan penyuluhan hukum.',
    color: '#15803d',
    missionTemplates: [
      {
        title: 'Pengawalan Berkas P-21 ke PN',
        summary: 'Kirim bundel berkas tuntutan langsung ke panitera Pengadilan Negeri.',
        targetName: 'Pengadilan Negeri',
        targetX: 1023,
        targetY: 1276,
        rewardCash: 215000,
        rewardXp: 250,
        rewardRebel: 110,
        energyCost: 16,
        kind: 'escort',
      },
      {
        title: 'Jaksa Masuk Sekolah SMAN 1',
        summary: 'Berikan penyuluhan kesadaran hukum bagi siswa di SMAN 1 Indramayu.',
        targetName: 'SMAN 1 Indramayu',
        targetX: 1030,
        targetY: 2208,
        rewardCash: 195000,
        rewardXp: 225,
        rewardRebel: 95,
        energyCost: 14,
        kind: 'sosialisasi',
      },
    ],
  },
  {
    id: 'kejari_intel',
    agency: 'kejaksaan',
    title: 'Staf Intelijen',
    shortTitle: 'Intel',
    division: 'Intelijen & Pengawasan',
    description: 'Memantau stabilitas harga pangan pasar dan mengawasi titik rawan kota.',
    color: '#166534',
    missionTemplates: [
      {
        title: 'Pemantauan Harga Pasar Baru',
        summary: 'Inspeksi distribusi bahan pokok dan laporkan potensi penimbunan.',
        targetName: 'Pasar Baru',
        targetX: 602,
        targetY: 1470,
        rewardCash: 205000,
        rewardXp: 235,
        rewardRebel: 115,
        energyCost: 16,
        kind: 'patrol',
      },
      {
        title: 'Pengawasan Dermaga Karangsong',
        summary: 'Cek aktivitas distribusi tangkapan laut di Pasar Ikan Karangsong.',
        targetName: 'Pasar Ikan Karangsong',
        targetX: 3592,
        targetY: 1516,
        rewardCash: 235000,
        rewardXp: 270,
        rewardRebel: 125,
        energyCost: 18,
        kind: 'patrol',
      },
    ],
  },

  // === PENGADILAN NEGERI ===
  {
    id: 'pn_panitera',
    agency: 'pengadilan',
    title: 'Panitera Muda',
    shortTitle: 'Panitera',
    division: 'Kepaniteraan Perdata & Pidana',
    description: 'Mengelola relaas panggilan sidang, arsip perkara, dan jadwal persidangan.',
    color: '#991b1b',
    missionTemplates: [
      {
        title: 'Antar Relaas ke Kantor Pemda',
        summary: 'Sampaikan surat panggilan resmi ke bagian hukum Pemda Indramayu.',
        targetName: 'Pemda Indramayu',
        targetX: 1470,
        targetY: 1125,
        rewardCash: 185000,
        rewardXp: 215,
        rewardRebel: 90,
        energyCost: 14,
        kind: 'delivery',
      },
      {
        title: 'Koordinasi Saksi di Swalayan Yogya',
        summary: 'Konfirmasi kehadiran saksi perdata di titik temu Swalayan Yogya.',
        targetName: 'Swalayan Yogya',
        targetX: 600,
        targetY: 1128,
        rewardCash: 180000,
        rewardXp: 210,
        rewardRebel: 95,
        energyCost: 14,
        kind: 'escort',
      },
    ],
  },
  {
    id: 'pn_jurusita',
    agency: 'pengadilan',
    title: 'Jurusita Pengganti',
    shortTitle: 'Jurusita',
    division: 'Eksekusi & Pemanggilan',
    description: 'Melakukan pemeriksaan lapangan sengketa lahan dan menyampaikan berita acara.',
    color: '#7f1d1d',
    missionTemplates: [
      {
        title: 'Pemeriksaan Batas Lahan BPN',
        summary: 'Verifikasi peta bidang sengketa bersama petugas ukur ATR/BPN.',
        targetName: 'Kantor ATR/BPN',
        targetX: 1556,
        targetY: 1912,
        rewardCash: 225000,
        rewardXp: 260,
        rewardRebel: 115,
        energyCost: 18,
        kind: 'survey',
      },
      {
        title: 'Pencatatan Alamat di Stasiun Jatibarang',
        summary: 'Validasi domisili surat tercatat di kawasan Stasiun Jatibarang.',
        targetName: 'Stasiun Jatibarang',
        targetX: 1610,
        targetY: 2900,
        rewardCash: 240000,
        rewardXp: 275,
        rewardRebel: 120,
        energyCost: 20,
        kind: 'survey',
      },
    ],
  },

  // === ATR / BPN ===
  {
    id: 'bpn_surveyor',
    agency: 'bpn',
    title: 'Petugas Ukur & Pemetaan',
    shortTitle: 'Surveyor',
    division: 'Survei & Pemetaan Tanah',
    description: 'Mengukur patok bidang tanah dan memvalidasi batas sertifikat warga.',
    color: '#0369a1',
    missionTemplates: [
      {
        title: 'Ukur Patok Cimanuk Timur',
        summary: 'Ukur batas tanah warga di dekat Jembatan Cimanuk Timur.',
        targetName: 'Jembatan Timur',
        targetX: 2680,
        targetY: 1210,
        rewardCash: 230000,
        rewardXp: 270,
        rewardRebel: 120,
        energyCost: 20,
        kind: 'survey',
      },
      {
        title: 'Pemetaan Lahan Showroom',
        summary: 'Validasi sertifikat komersial di jalur Showroom Jl. Soekarno Hatta.',
        targetName: 'Showroom Otomotif',
        targetX: 610,
        targetY: 2210,
        rewardCash: 210000,
        rewardXp: 240,
        rewardRebel: 105,
        energyCost: 16,
        kind: 'survey',
      },
    ],
  },
  {
    id: 'bpn_ptsl',
    agency: 'bpn',
    title: 'Admin Sertifikat PTSL',
    shortTitle: 'Admin PTSL',
    division: 'Penetapan Hak & Pendaftaran',
    description: 'Membagikan sertifikat elektronik PTSL dan verifikasi dokumen hak tanah.',
    color: '#0284c7',
    missionTemplates: [
      {
        title: 'Pembagian Sertifikat di Alun-Alun',
        summary: 'Serahkan bundel sertifikat tanah langsung ke warga Indramayu.',
        targetName: 'Alun-Alun Puspa Wangi',
        targetX: 1470,
        targetY: 1365,
        rewardCash: 190000,
        rewardXp: 220,
        rewardRebel: 95,
        energyCost: 14,
        kind: 'delivery',
      },
      {
        title: 'Cek Izin Kavling di MPP',
        summary: 'Sinkronkan data kavling perumahan bersama loket Admin Perizinan MPP.',
        targetName: 'Mall Pelayanan Publik',
        targetX: 1026,
        targetY: 236,
        rewardCash: 215000,
        rewardXp: 245,
        rewardRebel: 105,
        energyCost: 16,
        kind: 'delivery',
      },
    ],
  },

  // === KEMENAG ===
  {
    id: 'kemenag_haji',
    agency: 'kemenag',
    title: 'Staf Layanan Haji & Umrah',
    shortTitle: 'Haji/Umrah',
    division: 'Penyelenggaraan Haji & Umrah',
    description: 'Membantu manasik jemaah dan koordinasi jadwal kegiatan Masjid Agung.',
    color: '#047857',
    missionTemplates: [
      {
        title: 'Panduan Manasik Islamic Centre',
        summary: 'Kirim paket manasik jemaah menuju gerbang Islamic Centre.',
        targetName: 'Islamic Centre',
        targetX: 2060,
        targetY: 2195,
        rewardCash: 180000,
        rewardXp: 210,
        rewardRebel: 85,
        energyCost: 14,
        kind: 'delivery',
      },
      {
        title: 'Verifikasi Jadwal Masjid Agung',
        summary: 'Antarkan edaran kegiatan ibadah ke pengurus Masjid Agung.',
        targetName: 'Masjid Agung',
        targetX: 1998,
        targetY: 1373,
        rewardCash: 170000,
        rewardXp: 200,
        rewardRebel: 85,
        energyCost: 13,
        kind: 'escort',
      },
    ],
  },
  {
    id: 'kemenag_halal',
    agency: 'kemenag',
    title: 'Pendamping Sertifikasi Halal',
    shortTitle: 'Halal',
    division: 'Bimbingan Masyarakat',
    description: 'Mendampingi UMKM kuliner mendapatkan sertifikat halal resmi.',
    color: '#059669',
    missionTemplates: [
      {
        title: 'Sertifikasi Halal Cafe Cimanuk',
        summary: 'Serahkan berkas verifikasi halal untuk pelaku UMKM Cafe Kopi Cimanuk.',
        targetName: 'Cafe Kopi Cimanuk',
        targetX: 2260,
        targetY: 1350,
        rewardCash: 195000,
        rewardXp: 230,
        rewardRebel: 100,
        energyCost: 15,
        kind: 'survey',
      },
      {
        title: 'Sosialisasi Halal Pasar Baru',
        summary: 'Kunjungi pedagang kuliner Pasar Baru untuk pendataan sertifikasi.',
        targetName: 'Pasar Baru',
        targetX: 602,
        targetY: 1470,
        rewardCash: 185000,
        rewardXp: 215,
        rewardRebel: 95,
        energyCost: 14,
        kind: 'sosialisasi',
      },
    ],
  },

  // === GURU / PENDIDIK ===
  {
    id: 'guru_wali',
    agency: 'guru',
    title: 'Wali Kelas & Kurikulum',
    shortTitle: 'Kurikulum',
    division: 'Pendidikan Menengah',
    description: 'Menyusun modul ajar, mengambil bahan ujian, dan membina literasi siswa.',
    color: '#4f46e5',
    missionTemplates: [
      {
        title: 'Ambil Modul Ujian di Alun-Alun',
        summary: 'Jemput paket cetak soal dari koordinator MGMP di Alun-Alun.',
        targetName: 'Alun-Alun Puspa Wangi',
        targetX: 1470,
        targetY: 1365,
        rewardCash: 175000,
        rewardXp: 220,
        rewardRebel: 90,
        energyCost: 14,
        kind: 'delivery',
      },
      {
        title: 'Belanja Alat Peraga Toserba Surya',
        summary: 'Siapkan spidol, kertas, dan alat peraga kelas dari Toserba Surya.',
        targetName: 'Toserba Surya',
        targetX: 1120,
        targetY: 1625,
        rewardCash: 165000,
        rewardXp: 200,
        rewardRebel: 85,
        energyCost: 12,
        kind: 'sosialisasi',
      },
    ],
  },
  {
    id: 'guru_osis',
    agency: 'guru',
    title: 'Pembina OSIS & Kesiswaan',
    shortTitle: 'Pembina OSIS',
    division: 'Kesiswaan & Ekstrakurikuler',
    description: 'Mendampingi kunjungan edukasi pelajar ke KPU dan pembinaan olahraga di GOR.',
    color: '#4338ca',
    missionTemplates: [
      {
        title: 'Kunjungan Literasi OSIS ke KPU',
        summary: 'Dampingi perwakilan OSIS mempelajari demokrasi lokal di kantor KPU.',
        targetName: 'KPU Indramayu',
        targetX: 1057,
        targetY: 1912,
        rewardCash: 195000,
        rewardXp: 245,
        rewardRebel: 105,
        energyCost: 15,
        kind: 'escort',
      },
      {
        title: 'Latihan Atletik di Sport Center GOR',
        summary: 'Koordinasi jadwal ekskul olahraga siswa bersama pengurus GOR.',
        targetName: 'Sport Center GOR',
        targetX: 1468,
        targetY: 268,
        rewardCash: 185000,
        rewardXp: 230,
        rewardRebel: 100,
        energyCost: 14,
        kind: 'sosialisasi',
      },
    ],
  },
];

export function getRolesForAgency(agency: AgencyId): AgencyRoleDef[] {
  return AGENCY_ROLES.filter((r) => r.agency === agency);
}

export function getRoleById(roleId: string | null | undefined, agency: AgencyId): AgencyRoleDef {
  const exact = roleId ? AGENCY_ROLES.find((r) => r.id === roleId) : undefined;
  if (exact && exact.agency === agency) return exact;
  return getRolesForAgency(agency)[0] || AGENCY_ROLES[0];
}

export function buildRoleMissions(agency: AgencyId, roleId?: string | null): MissionDef[] {
  const role = getRoleById(roleId, agency);
  return role.missionTemplates.map((t, idx) => ({
    id: `${role.id}_m${idx + 1}`,
    agency,
    title: t.title,
    summary: t.summary,
    targetName: t.targetName,
    targetX: t.targetX,
    targetY: t.targetY,
    rewardCash: t.rewardCash,
    rewardXp: t.rewardXp,
    rewardRebel: t.rewardRebel,
    energyCost: t.energyCost,
    kind: t.kind,
  }));
}

// =========================================================================
// REAL ESTATE: TANAH KAVLING & RUMAH JADI (BUYABLE BY PLAYER & NPCs)
// =========================================================================

export interface PropertyDef {
  id: string;
  kind: 'land' | 'house';
  name: string;
  district: string;
  price: number;
  x: number;
  y: number;
  w: number;
  h: number;
  roofColor: string;
  wallColor: string;
  description: string;
  energyRestore: number;
}

export interface OwnedPropertyRecord {
  ownerName: string;
  isPlayer: boolean;
  boughtAt: number;
}

export const PROPERTY_LISTINGS: PropertyDef[] = [
  {
    id: 'prop_land_1',
    kind: 'land',
    name: 'Tanah Kavling Pantura',
    district: 'Pantura Barat',
    price: 260000,
    x: 186,
    y: 2630,
    w: 128,
    h: 98,
    roofColor: '#78716c',
    wallColor: '#a8a29e',
    description: 'Lahan kavling strategis siap bangun dekat koridor barat Indramayu.',
    energyRestore: 55,
  },
  {
    id: 'prop_land_2',
    kind: 'land',
    name: 'Tanah Kavling Timur',
    district: 'Bantaran Timur',
    price: 310000,
    x: 3110,
    y: 1848,
    w: 150,
    h: 104,
    roofColor: '#78716c',
    wallColor: '#a8a29e',
    description: 'Tanah kosong luas dekat jalur wisata pesisir Karangsong & tambak.',
    energyRestore: 60,
  },
  {
    id: 'prop_land_3',
    kind: 'land',
    name: 'Tanah Kavling Jatibarang',
    district: 'Raya Jatibarang',
    price: 290000,
    x: 626,
    y: 2638,
    w: 122,
    h: 96,
    roofColor: '#78716c',
    wallColor: '#a8a29e',
    description: 'Kavling datar dekat kawasan pertumbuhan ekonomi Stasiun Jatibarang.',
    energyRestore: 55,
  },
  {
    id: 'prop_house_1',
    kind: 'house',
    name: 'Rumah Jadi Pesisir',
    district: 'Karangsong Asri',
    price: 680000,
    x: 3110,
    y: 1978,
    w: 150,
    h: 98,
    roofColor: '#0f766e',
    wallColor: '#f8fafc',
    description: 'Hunian minimalis siap huni 2 kamar lengkap dengan teras angin pantai.',
    energyRestore: 95,
  },
  {
    id: 'prop_house_2',
    kind: 'house',
    name: 'Rumah Jadi Kartini Asri',
    district: 'Jl. RA Kartini Selatan',
    price: 750000,
    x: 468,
    y: 2770,
    w: 138,
    h: 96,
    roofColor: '#9a3412',
    wallColor: '#fef3c7',
    description: 'Rumah keluarga asri dekat akses kota & jalur Stasiun Jatibarang.',
    energyRestore: 100,
  },
  {
    id: 'prop_house_3',
    kind: 'house',
    name: 'Rumah Jadi Karangsong',
    district: 'Tepi Pantai Karangsong',
    price: 850000,
    x: 3476,
    y: 1744,
    w: 156,
    h: 100,
    roofColor: '#0369a1',
    wallColor: '#f1f5f9',
    description: 'Villa nyaman sejuk menghadap jalur wisata Pasar Ikan & Pantai Karangsong.',
    energyRestore: 100,
  },
];

export const NPC_PROPERTY_BUYERS: string[] = [
  'H. Darmawan (Pengusaha)',
  'Bu Lilis (Warga)',
  'Mas Agung (Investor)',
  'Pak Wawan (Pensiunan)',
  'Teh Rina (Pedagang)',
  'Dr. Hendra',
];

// =========================================================================
// NEW INDRAMAYU VENUES: HOSPITALS, KARAOKE & HIDDEN ALLEY VENUE
// =========================================================================

export interface HospitalServiceInfo {
  id: string;
  name: string;
  shortLabel: string;
  fee: number;
  energyRestore: number;
  description: string;
}

export const HOSPITAL_SERVICES: Record<string, HospitalServiceInfo> = {
  b_rs_mm: {
    id: 'b_rs_mm',
    name: 'Rumah Sakit MM Indramayu',
    shortLabel: 'RS MM',
    fee: 25000,
    energyRestore: 100,
    description: 'Pemeriksaan cepat & infus vitamin pemulih stamina penuh.',
  },
  b_rsud: {
    id: 'b_rsud',
    name: 'RSUD Indramayu',
    shortLabel: 'RSUD',
    fee: 20000,
    energyRestore: 100,
    description: 'Layanan kesehatan umum BPJS & IGD 24 jam milik daerah.',
  },
  b_klinik_ide: {
    id: 'b_klinik_ide',
    name: 'Klinik Ide Indramayu',
    shortLabel: 'Klinik Ide',
    fee: 15000,
    energyRestore: 80,
    description: 'Klinik pratama praktis untuk cek kesehatan & suntik bugar.',
  },
};

export interface KaraokeServiceInfo {
  id: string;
  name: string;
  shortLabel: string;
  fee: number;
  energyRestore: number;
  rebelGain: number;
  tagline: string;
}

export type KaraokeRoomId = 'reguler' | 'medium' | 'vip';
export type KaraokeDrinkId = 'water_tea' | 'mocktail' | 'snack_platter';

export interface KaraokeRoomOption {
  id: KaraokeRoomId;
  name: string;
  subtitle: string;
  price: number;
  lcFee: number;
  energyRestore: number;
  rebelGain: number;
  accentColor: string;
}

export interface KaraokeDrinkOption {
  id: KaraokeDrinkId;
  name: string;
  subtitle: string;
  price: number;
  energyRestore: number;
  rebelGain: number;
}

export const KARAOKE_ROOMS: KaraokeRoomOption[] = [
  {
    id: 'reguler',
    name: 'Room Reguler (Small)',
    subtitle: 'Sofa cozy 2–3 orang, TV HD & 2 mic kabel',
    price: 30000,
    lcFee: 50000,
    energyRestore: 30,
    rebelGain: 14,
    accentColor: '#38bdf8',
  },
  {
    id: 'medium',
    name: 'Room Medium',
    subtitle: 'Audio surround mantap, LED ambient & sofa L',
    price: 45000,
    lcFee: 75000,
    energyRestore: 42,
    rebelGain: 20,
    accentColor: '#f59e0b',
  },
  {
    id: 'vip',
    name: 'Room VIP Lounge',
    subtitle: 'Ruang lega premium, sofa melingkar & mic wireless',
    price: 60000,
    lcFee: 100000,
    energyRestore: 55,
    rebelGain: 28,
    accentColor: '#e879f9',
  },
];

export const KARAOKE_DRINKS: KaraokeDrinkOption[] = [
  {
    id: 'water_tea',
    name: 'Air Mineral / Es Teh',
    subtitle: '2 gelas es teh manis & botol air mineral dingin',
    price: 10000,
    energyRestore: 14,
    rebelGain: 2,
  },
  {
    id: 'mocktail',
    name: 'Soft Drink / Mocktail',
    subtitle: 'Mocktail buah tropis segar & minuman bersoda',
    price: 20000,
    energyRestore: 22,
    rebelGain: 6,
  },
  {
    id: 'snack_platter',
    name: 'Snack Platter',
    subtitle: 'Kentang goreng, sosis, nugget & saus cocol',
    price: 25000,
    energyRestore: 28,
    rebelGain: 5,
  },
];

export const KARAOKE_SERVICES: Record<string, KaraokeServiceInfo> = {
  b_kar_achils: {
    id: 'b_kar_achils',
    name: 'Achils Karaoke',
    shortLabel: 'Achils',
    fee: 30000,
    energyRestore: 30,
    rebelGain: 14,
    tagline: 'Lobby neon hangat dengan Room Reguler, Medium & VIP dangdut pantura.',
  },
  b_kar_mm: {
    id: 'b_kar_mm',
    name: 'MM Karaoke',
    shortLabel: 'MM Karaoke',
    fee: 30000,
    energyRestore: 30,
    rebelGain: 14,
    tagline: 'Audio jernih, paket minuman & snack lengkap untuk lepas penat lembur!',
  },
  b_kar_ratu: {
    id: 'b_kar_ratu',
    name: 'Ratu Karaoke',
    shortLabel: 'Ratu',
    fee: 30000,
    energyRestore: 30,
    rebelGain: 14,
    tagline: 'Karaoke pesisir eksklusif favorit rombongan sore Karangsong.',
  },
};

export const HIDDEN_SPA_INFO = {
  id: 'b_hidden_spa',
  name: 'Pijat "Bintang Malam" (Gang Sepi)',
  fee: 60000,
  energyRestore: 65,
  rebelGain: 35,
  riskChance: 0.45,
  description: 'Tempat pijat tersembunyi di gang sepi belakang Pantura Barat. Katanya sih pijat urat... tapi agak rawan razia!',
};

export function sanitizeDisplayName(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9 .,'_\-]/g, '')
    .slice(0, DISPLAY_NAME_MAX);
}

export function formatRupiah(amount: number): string {
  return 'Rp ' + Math.round(amount).toLocaleString('id-ID');
}
