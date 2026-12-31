import { PROPERTY_LISTINGS, type ActivityKind, type AgencyId, type NpcRole, type ShopId, type VehicleKind } from './types.ts';

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 3400;

export const BEACH_ZONE = { x: 3440, y: 200, w: 340, h: 1960 };
export const SEA_SHORE_X = 3780;
export const PIER_RECT = { x: 3730, y: 1120, w: 310, h: 120 };
export const RAILWAY_Y = 3095;

export const ROAD_CORRIDOR_MARGIN = 22; // 1.76m raised sidewalk + curb clearance on every road edge

export interface RoadRect {
  x: number;
  y: number;
  w: number;
  h: number;
  orientation: 'h' | 'v';
  label?: string;
  lanes?: number;
  /** Main arterial roads receive continuous raised concrete median dividers between intersections */
  isArterial?: boolean;
}

export interface ParkingSlot {
  x: number;
  y: number;
  angle: number;
}

export interface ParkingLot {
  id: string;
  buildingId: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Direction of painted stall dividers: 'v' = stalls side-by-side along X, 'h' = stacked along Y */
  stallAxis: 'x' | 'y';
  slots: ParkingSlot[];
}

export interface BuildingRect {
  id: string;
  name: string;
  shortLabel?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  height: number; // 3D extrusion height in world units
  roofColor: string;
  wallColor: string;
  kind:
    | 'agency'
    | 'landmark'
    | 'house'
    | 'shop'
    | 'mosque'
    | 'school'
    | 'pendopo'
    | 'mall'
    | 'swalayan'
    | 'cafe'
    | 'showroom'
    | 'minimarket'
    | 'sport_center'
    | 'station'
    | 'mpp'
    | 'bank'
    | 'fish_market'
    | 'hospital'
    | 'gym'
    | 'karaoke'
    | 'hidden_spa';
  agencyId?: AgencyId;
  shopId?: ShopId;
  housingId?: string;
  hasFlag?: boolean;
  facadeImage?: string;
}

export interface HidingSpot {
  id: string;
  name: string;
  district: string;
  x: number;
  y: number;
}

export interface ActivitySpot {
  id: string;
  kind: ActivityKind;
  name: string;
  subtitle: string;
  x: number;
  y: number;
}

export interface TrafficLightDef {
  id: string;
  x: number; // intersection center X
  y: number; // intersection center Y
  roadHalfW: number;
  roadHalfH: number;
  phaseOffset: number;
}

export interface RoadSignDef {
  id: string;
  kind: 'stop' | 'speed40' | 'speed60' | 'warning' | 'direction';
  x: number;
  y: number;
  angle: number;
  label?: string;
}

export interface InteractivePlace {
  id: string;
  shopId: ShopId;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  color: string;
}

export interface ParkZone {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  hasFountain?: boolean;
  color?: string;
}

export interface TreeSpot {
  x: number;
  y: number;
  r: number;
  hasMangoes: boolean;
}

export interface BridgeZone {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NpcSpawn {
  id: string;
  role: NpcRole;
  name: string;
  x: number;
  y: number;
  angle: number;
  color: string;
  patrolDist?: number;
  quote: string;
  price?: number;
}

export interface InitialVehicleSpawn {
  id: string;
  kind: VehicleKind;
  label: string;
  x: number;
  y: number;
  angle: number;
  color: string;
  isOfficial: boolean;
  agency?: AgencyId;
}

export interface MapLandmarkLabel {
  name: string;
  x: number;
  y: number;
  sub?: string;
}

export const RIVER_CENTER_X = (y: number): number => {
  return 2440 + Math.sin(y * 0.0022) * 95 + (y > 1600 ? (y - 1600) * 0.08 : 0);
};
export const RIVER_HALF_WIDTH = 95;

export const BRIDGES: BridgeZone[] = [
  { id: 'bridge_rsud', name: 'Jembatan Cimanuk RSUD', x: 2340, y: 224, w: 320, h: 64 },
  { id: 'bridge_north', name: 'Jembatan Cimanuk Utara', x: 2300, y: 780, w: 360, h: 120 },
  { id: 'bridge_main', name: 'Jembatan Cimanuk Utama', x: 2260, y: 1140, w: 380, h: 128 },
  { id: 'bridge_south', name: 'Jembatan Karangsong Baru', x: 2320, y: 1710, w: 380, h: 120 },
];

export const ROADS: RoadRect[] = [
  { x: 340, y: 232, w: 2758, h: 48, orientation: 'h', label: 'Jl. Lingkar Utara · MPP / GOR / RSUD', lanes: 2, isArterial: false },
  { x: 180, y: 420, w: 2150, h: 96, orientation: 'h', label: 'Jl. DI Panjaitan', lanes: 2, isArterial: false },
  { x: 2740, y: 438, w: 358, h: 86, orientation: 'h', label: 'Jl. RSUD & Kampung Timur Utara', lanes: 2, isArterial: false },
  { x: 180, y: 790, w: 3256, h: 100, orientation: 'h', label: 'Jl. Letjen MT Haryono', lanes: 2, isArterial: true },
  { x: 180, y: 1150, w: 1096, h: 108, orientation: 'h', label: 'Jl. Jend. Sudirman', lanes: 2, isArterial: true },
  { x: 1276, y: 1150, w: 2184, h: 108, orientation: 'h', label: 'Jl. Mayjen Sutoyo · Karangsong', lanes: 2, isArterial: true },
  { x: 3340, y: 1466, w: 376, h: 38, orientation: 'h', label: 'Jl. Akses Pasar Ikan', lanes: 1, isArterial: false },
  { x: 180, y: 1490, w: 2180, h: 96, orientation: 'h', label: 'Jl. Gatot Subroto', lanes: 2, isArterial: false },
  { x: 180, y: 1802, w: 1096, h: 96, orientation: 'h', label: 'Jl. Soekarno-Hatta', lanes: 2, isArterial: true },
  { x: 1276, y: 1802, w: 930, h: 96, orientation: 'h', label: 'Jl. Olahraga · Karanganyar', lanes: 2, isArterial: true },
  { x: 2206, y: 1720, w: 1230, h: 96, orientation: 'h', label: 'Jl. Golf / Jembatan Karangsong', lanes: 2, isArterial: true },
  { x: 180, y: 2080, w: 2240, h: 110, orientation: 'h', label: 'Jl. Soekarno-Hatta Selatan', lanes: 2, isArterial: true },
  { x: 2740, y: 2092, w: 696, h: 56, orientation: 'h', label: 'Jl. Pesisir Karangsong Selatan', lanes: 2, isArterial: false },
  { x: 340, y: 2490, w: 1866, h: 98, orientation: 'h', label: 'Jl. Raya Jatibarang', lanes: 2, isArterial: false },
  { x: 340, y: 2878, w: 430, h: 64, orientation: 'h', label: 'Jl. Akses Perum Barat', lanes: 2, isArterial: false },
  { x: 770, y: 2840, w: 1436, h: 102, orientation: 'h', label: 'Jl. Stasiun Jatibarang', lanes: 2, isArterial: false },

  { x: 340, y: 232, w: 96, h: 2710, orientation: 'v', label: 'Jl. Pantura Barat', lanes: 2, isArterial: false },
  { x: 770, y: 232, w: 104, h: 2710, orientation: 'v', label: 'Jl. RA Kartini', lanes: 2, isArterial: false },
  { x: 1180, y: 232, w: 96, h: 2710, orientation: 'v', label: 'Jl. Ahmad Yani', lanes: 2, isArterial: true },
  { x: 1660, y: 232, w: 104, h: 2710, orientation: 'v', label: 'Jl. Golf Raya', lanes: 2, isArterial: true },
  { x: 2110, y: 232, w: 96, h: 2710, orientation: 'v', label: 'Jl. Cimanuk Barat', lanes: 2, isArterial: false },
  { x: 2740, y: 232, w: 96, h: 1916, orientation: 'v', label: 'Jl. Bantaran Timur', lanes: 2, isArterial: false },
  { x: 3042, y: 232, w: 56, h: 658, orientation: 'v', label: 'Jl. Tambak Karangsong Utara', lanes: 1, isArterial: false },
  { x: 3042, y: 1490, w: 56, h: 658, orientation: 'v', label: 'Jl. Tambak Karangsong Selatan', lanes: 1, isArterial: false },
  { x: 3340, y: 790, w: 96, h: 1358, orientation: 'v', label: 'Jl. Pantai Karangsong', lanes: 2, isArterial: false },
];

export const BUNDERAN_MANGGA = { x: 822, y: 1850, outerR: 120, innerR: 54 };

export const PARKS: ParkZone[] = [
  { x: 1300, y: 1282, w: 336, h: 184, label: 'Alun-Alun Indramayu', hasFountain: false, color: '#2e633b' },
  { x: 2230, y: 914, w: 130, h: 212, label: 'Taman Cimanuk', color: '#2c6e49' },
  { x: 2230, y: 1282, w: 130, h: 184, label: 'Dermaga Cimanuk', color: '#34623f' },
  { x: 1790, y: 2216, w: 294, h: 248, label: 'Pelataran Islamic Centre', hasFountain: true, color: '#365b45' },
  { x: 462, y: 1922, w: 224, h: 132, label: 'Kebun Mangga Indramayu', color: '#285230' },
  { x: 1790, y: 542, w: 134, h: 112, label: 'Taman Kota Lama', color: '#2c5c38' },
  { x: 2862, y: 918, w: 452, h: 206, label: 'Hutan Mangrove Utara', color: '#235939' },
  { x: 2862, y: 1284, w: 452, h: 206, label: 'Hutan Mangrove Selatan', color: '#235939' },
  { x: 1302, y: 2614, w: 332, h: 200, label: 'Taman Stasiun Jatibarang', color: '#2c613b' },
  { x: 1794, y: 1918, w: 230, h: 138, label: 'Taman Karanganyar', hasFountain: true, color: '#2e633b' },
];

export const BUILDINGS: BuildingRect[] = [
  // === 7 ASN AGENCIES (strictly >= 22 units clear of every road edge, with dedicated parking plots!) ===
  { id: 'b_pemda', name: 'Kantor Bupati Indramayu (No. 1E)', shortLabel: 'KANTOR BUPATI', x: 1316, y: 914, w: 304, h: 150, height: 118, roofColor: '#9a3412', wallColor: '#f5f2eb', kind: 'pendopo', agencyId: 'pemda', hasFlag: true, facadeImage: '/src/assets/images/facade_pendopo_indramayu_1798209039374.jpg' },
  { id: 'b_kejaksaan', name: 'Kejaksaan Negeri Indramayu (No. 234)', shortLabel: 'KEJAKSAAN NEGERI', x: 904, y: 916, w: 238, h: 146, height: 108, roofColor: '#1e293b', wallColor: '#e2e8f0', kind: 'agency', agencyId: 'kejaksaan', hasFlag: true },
  { id: 'b_pengadilan', name: 'Pengadilan Negeri Indramayu (No. 183)', shortLabel: 'PENGADILAN NEGERI', x: 904, y: 1330, w: 238, h: 136, height: 116, roofColor: '#334155', wallColor: '#f5f0e6', kind: 'agency', agencyId: 'pengadilan', hasFlag: true, facadeImage: '/src/assets/images/facade_pengadilan_indramayu_1798209062866.jpg' },
  { id: 'b_kemenag', name: 'Kantor Kemenag Indramayu (No. 3)', shortLabel: 'KEMENAG NO. 3', x: 1298, y: 1958, w: 160, h: 98, height: 102, roofColor: '#065f46', wallColor: '#f8fafc', kind: 'agency', agencyId: 'kemenag', hasFlag: true },
  { id: 'b_bpn', name: 'ATR/BPN Indramayu', shortLabel: 'ATR / BPN', x: 1474, y: 1958, w: 164, h: 98, height: 98, roofColor: '#0c4a6e', wallColor: '#f1f5f9', kind: 'agency', agencyId: 'bpn', hasFlag: true },
  { id: 'b_kpu', name: 'KPU Kabupaten Indramayu (No. 1)', shortLabel: 'KPU NO. 1', x: 962, y: 1964, w: 190, h: 90, height: 98, roofColor: '#7f1d1d', wallColor: '#faf7f2', kind: 'agency', agencyId: 'kpu', hasFlag: true },
  { id: 'b_sekolah', name: 'SMA Negeri 1 Indramayu (No. 2)', shortLabel: 'SMAN 1 NO. 2', x: 904, y: 2278, w: 252, h: 148, height: 98, roofColor: '#1e3a8a', wallColor: '#f1f5f9', kind: 'school', agencyId: 'guru', hasFlag: true },

  // === COMMERCIAL: MALL, SWALAYAN YOGYA & SURYA, CAFE, SHOWROOM ===
  { id: 'b_mall', name: 'Mall Indramayu', shortLabel: 'MALL INDRAMAYU', x: 1794, y: 916, w: 206, h: 152, height: 172, roofColor: '#92400e', wallColor: '#b45309', kind: 'mall', shopId: 'mall', facadeImage: '/src/assets/images/facade_mall_indramayu_1798209038786.jpg' },
  { id: 'b_yogya', name: 'Swalayan Yogya Indramayu', shortLabel: 'YOGYA SWALAYAN', x: 468, y: 916, w: 264, h: 148, height: 120, roofColor: '#15803d', wallColor: '#dc2626', kind: 'swalayan', shopId: 'yogya', facadeImage: '/src/assets/images/facade_yogya_indramayu_1798209058498.jpg' },
  { id: 'b_surya', name: 'Toserba Surya Indramayu', shortLabel: 'SURYA TOSERBA', x: 906, y: 1612, w: 184, h: 82, height: 112, roofColor: '#ea580c', wallColor: '#facc15', kind: 'swalayan', shopId: 'surya', facadeImage: '/src/assets/images/facade_surya_indramayu_1798209062296.jpg' },
  { id: 'b_cafe', name: 'Cafe Kopi Cimanuk', shortLabel: 'CAFE CIMANUK', x: 2236, y: 1300, w: 108, h: 102, height: 74, roofColor: '#78350f', wallColor: '#fde68a', kind: 'cafe', shopId: 'cafe' },
  { id: 'b_showroom', name: 'Showroom Motor & Mobil Indramayu', shortLabel: 'SHOWROOM OTOMOTIF', x: 468, y: 2280, w: 254, h: 140, height: 108, roofColor: '#0f172a', wallColor: '#0284c7', kind: 'showroom', shopId: 'showroom' },

  // === MINIMARKET (ALFAMART, INDOMARET, VANTIARA) & SPORT CENTER ===
  { id: 'b_alfamart', name: 'Alfamart Sudirman', shortLabel: 'ALFAMART', x: 186, y: 1018, w: 124, h: 66, height: 60, roofColor: '#dc2626', wallColor: '#f8fafc', kind: 'minimarket', shopId: 'alfamart' },
  { id: 'b_indomaret', name: 'Indomaret Margadadi', shortLabel: 'INDOMARET', x: 1948, y: 544, w: 124, h: 78, height: 62, roofColor: '#1d4ed8', wallColor: '#f8fafc', kind: 'minimarket', shopId: 'indomaret' },
  { id: 'b_vantiara', name: 'Vantiara Mart Indramayu', shortLabel: 'VANTIARA', x: 186, y: 1924, w: 124, h: 74, height: 62, roofColor: '#0f766e', wallColor: '#f8fafc', kind: 'minimarket', shopId: 'vantiara' },
  { id: 'b_sport_center', name: 'Sport Center Indramayu (GOR)', shortLabel: 'SPORT CENTER', x: 1304, y: 92, w: 332, h: 110, height: 68, roofColor: '#0284c7', wallColor: '#e2e8f0', kind: 'sport_center' },
  { id: 'b_mpp', name: 'Mall Pelayanan Publik Indramayu', shortLabel: 'MALL PELAYANAN PUBLIK', x: 904, y: 92, w: 244, h: 96, height: 108, roofColor: '#1e3a8a', wallColor: '#f8fafc', kind: 'mpp', hasFlag: true },
  { id: 'b_bank_bri', name: 'Bank BRI Cabang Indramayu', shortLabel: 'BANK BRI', x: 1306, y: 2348, w: 196, h: 108, height: 96, roofColor: '#003d79', wallColor: '#f8fafc', kind: 'bank' },

  // === ICONIC LANDMARKS ===
  { id: 'b_masjid_agung', name: 'Masjid Agung Indramayu', shortLabel: 'MASJID AGUNG', x: 1796, y: 1284, w: 196, h: 178, height: 112, roofColor: '#15803d', wallColor: '#f8fafc', kind: 'mosque' },
  { id: 'b_islamic_centre', name: 'Islamic Centre Syekh Abdul Manan', shortLabel: 'ISLAMIC CENTRE', x: 1812, y: 2278, w: 266, h: 170, height: 128, roofColor: '#059669', wallColor: '#f8fafc', kind: 'mosque', facadeImage: '/src/assets/images/facade_islamic_indramayu_1798209039859.jpg' },
  { id: 'b_pasar', name: 'Pasar Baru Indramayu', shortLabel: 'PASAR BARU', x: 468, y: 1282, w: 254, h: 124, height: 78, roofColor: '#9a3412', wallColor: '#e5ddd5', kind: 'landmark' },

  // === RUMAH PRIBADI & TEMPAT KOST BERBAYAR ===
  { id: 'b_rumah_indramayu', name: 'Rumah Pribadi Margadadi', shortLabel: 'RUMAH INDRAMAYU', x: 1802, y: 668, w: 128, h: 86, height: 74, roofColor: '#0369a1', wallColor: '#f8fafc', kind: 'house', housingId: 'rumah_indramayu' },
  { id: 'b_kost_vip', name: 'Kost Eksklusif Kartini', shortLabel: 'KOST EKSKLUSIF', x: 468, y: 672, w: 150, h: 86, height: 96, roofColor: '#6d28d9', wallColor: '#f1f5f9', kind: 'house', housingId: 'kost_vip' },
  { id: 'b_kost_kipas', name: 'Kost Melati Kipas', shortLabel: 'KOST MELATI', x: 604, y: 1612, w: 130, h: 82, height: 68, roofColor: '#047857', wallColor: '#ecfdf5', kind: 'house', housingId: 'kost_kipas' },
  { id: 'b_kost_ac', name: 'Kost Cimanuk AC', shortLabel: 'KOST CIMANUK AC', x: 1316, y: 1612, w: 146, h: 82, height: 84, roofColor: '#b45309', wallColor: '#fef3c7', kind: 'house', housingId: 'kost_ac' },

  // === PERUMAHAN KARTINI RESIDENCE & MARGADADI ===
  { id: 'h3', name: 'Perumahan Kartini Blok A1', x: 468, y: 546, w: 120, h: 96, height: 70, roofColor: '#854d0e', wallColor: '#e6dfd3', kind: 'house' },
  { id: 'h4', name: 'Perumahan Kartini Blok A2', x: 612, y: 546, w: 122, h: 96, height: 66, roofColor: '#9a3412', wallColor: '#dfd7c8', kind: 'house' },
  { id: 'h4b', name: 'Perumahan Kartini Blok B1', x: 642, y: 672, w: 94, h: 86, height: 68, roofColor: '#7c2d12', wallColor: '#ede9fe', kind: 'house' },
  { id: 'h5', name: 'Komplek Kota Tua', x: 908, y: 544, w: 222, h: 110, height: 92, roofColor: '#78350f', wallColor: '#e5ded2', kind: 'house' },
  { id: 'h5b', name: 'Rumah Warga Sudirman Utara', x: 912, y: 678, w: 100, h: 82, height: 64, roofColor: '#92400e', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'h5c', name: 'Rumah Warga Sudirman Utara', x: 1030, y: 678, w: 100, h: 82, height: 68, roofColor: '#334155', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'h6', name: 'Gedung Arsip Lama', x: 1326, y: 544, w: 280, h: 114, height: 95, roofColor: '#57534e', wallColor: '#d6d3d1', kind: 'landmark' },
  { id: 'h6b', name: 'Perumahan Margadadi Barat', x: 1326, y: 678, w: 130, h: 82, height: 66, roofColor: '#0f766e', wallColor: '#f1f5f9', kind: 'house' },
  { id: 'h6c', name: 'Perumahan Margadadi Barat', x: 1476, y: 678, w: 130, h: 82, height: 70, roofColor: '#9a3412', wallColor: '#fef3c7', kind: 'house' },
  { id: 'h_mg_1', name: 'Perumahan Margadadi Timur', x: 1958, y: 668, w: 114, h: 86, height: 70, roofColor: '#7c2d12', wallColor: '#f5f2eb', kind: 'house' },

  // === CLUSTER PANJAITAN UTARA (shifted slightly south to clear Jl. Lingkar Utara!) ===
  { id: 'hp_1', name: 'Cluster Panjaitan 1', x: 470, y: 294, w: 115, h: 94, height: 64, roofColor: '#9a3412', wallColor: '#e7e0d2', kind: 'house' },
  { id: 'hp_2', name: 'Cluster Panjaitan 2', x: 606, y: 294, w: 115, h: 94, height: 68, roofColor: '#1e3a8a', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'hp_3', name: 'Cluster Panjaitan 3', x: 910, y: 294, w: 115, h: 94, height: 66, roofColor: '#047857', wallColor: '#f1f5f9', kind: 'house' },
  { id: 'hp_4', name: 'Cluster Panjaitan 4', x: 1044, y: 294, w: 108, h: 94, height: 62, roofColor: '#78350f', wallColor: '#fef3c7', kind: 'house' },
  { id: 'hp_5', name: 'Cluster Panjaitan 5', x: 1318, y: 294, w: 125, h: 94, height: 68, roofColor: '#854d0e', wallColor: '#e5ddd5', kind: 'house' },
  { id: 'hp_6', name: 'Cluster Panjaitan 6', x: 1466, y: 294, w: 125, h: 94, height: 64, roofColor: '#334155', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'hp_7', name: 'Cluster Panjaitan 7', x: 1806, y: 294, w: 120, h: 94, height: 66, roofColor: '#991b1b', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'hp_8', name: 'Cluster Panjaitan 8', x: 1948, y: 294, w: 120, h: 94, height: 70, roofColor: '#0c4a6e', wallColor: '#dbeafe', kind: 'house' },

  // === PERUMAHAN PANTURA BARAT ===
  { id: 'hw_1', name: 'Rumah Warga Pantura 1', x: 162, y: 548, w: 134, h: 94, height: 62, roofColor: '#9a3412', wallColor: '#e6dfd3', kind: 'house' },
  { id: 'hw_2', name: 'Rumah Warga Pantura 2', x: 162, y: 664, w: 134, h: 94, height: 66, roofColor: '#0f766e', wallColor: '#f1f5f9', kind: 'house' },
  { id: 'hw_3', name: 'Rumah Warga Pantura 3', x: 162, y: 916, w: 134, h: 86, height: 64, roofColor: '#7c2d12', wallColor: '#e5ddd5', kind: 'house' },
  { id: 'hw_4', name: 'Rumah Warga Pantura 4', x: 162, y: 1296, w: 134, h: 110, height: 68, roofColor: '#475569', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'hw_5', name: 'Rumah Warga Pantura 5', x: 162, y: 1612, w: 134, h: 82, height: 64, roofColor: '#854d0e', wallColor: '#fef3c7', kind: 'house' },

  // === PERUMAHAN PEKANDANGAN & TENGAH (strictly west of Jl. Ahmad Yani!) ===
  { id: 'h7', name: 'Ruko Kartini Selatan', x: 468, y: 1612, w: 114, h: 82, height: 76, roofColor: '#6b7280', wallColor: '#d1d5db', kind: 'shop' },
  { id: 'h9', name: 'Kantor BPS', x: 1492, y: 1612, w: 136, h: 82, height: 84, roofColor: '#1e3a8a', wallColor: '#dbeafe', kind: 'landmark' },
  { id: 'h10', name: 'Ruko Olahraga', x: 1806, y: 1612, w: 248, h: 82, height: 80, roofColor: '#475569', wallColor: '#e2e8f0', kind: 'shop' },
  { id: 'hs_1', name: 'Perumahan Pekandangan 1', x: 1306, y: 2224, w: 80, h: 102, height: 66, roofColor: '#9a3412', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'hs_2', name: 'Perumahan Pekandangan 2', x: 1398, y: 2224, w: 80, h: 102, height: 68, roofColor: '#047857', wallColor: '#ecfdf5', kind: 'house' },
  { id: 'hs_3', name: 'Perumahan Pekandangan 3', x: 1490, y: 2224, w: 74, h: 102, height: 64, roofColor: '#7c2d12', wallColor: '#e7e0d2', kind: 'house' },

  // === KAMPUNG BANTARAN TIMUR (strictly clear of Haryono & Olahraga!) ===
  { id: 'h12', name: 'Perkampungan Timur 1', x: 2876, y: 540, w: 142, h: 100, height: 64, roofColor: '#9a3412', wallColor: '#e7e0d2', kind: 'house' },
  { id: 'he_1', name: 'Perkampungan Timur 2', x: 2876, y: 666, w: 142, h: 96, height: 62, roofColor: '#854d0e', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'h13', name: 'Pos Wisata Cimanuk', x: 2876, y: 1510, w: 148, h: 68, height: 72, roofColor: '#0f766e', wallColor: '#e2e8f0', kind: 'shop' },
  { id: 'he_2', name: 'Rumah Pesisir Timur 1', x: 2876, y: 1598, w: 148, h: 94, height: 64, roofColor: '#78350f', wallColor: '#e5ddd5', kind: 'house' },
  { id: 'he_3', name: 'Rumah Pesisir Timur 2', x: 2876, y: 1848, w: 148, h: 104, height: 66, roofColor: '#1e3a8a', wallColor: '#e2e8f0', kind: 'house' },

  // === PANTAI KARANGSONG (EAST EXPANSION) ===
  { id: 'b_warung_karangsong', name: 'Warung Ikan Bakar Karangsong', shortLabel: 'SEAFOOD KARANGSONG', x: 3476, y: 970, w: 156, h: 112, height: 70, roofColor: '#9a3412', wallColor: '#fef3c7', kind: 'cafe', shopId: 'cafe' },
  { id: 'b_pos_karangsong', name: 'Pusat Wisata Pantai Karangsong', shortLabel: 'PANTAI KARANGSONG', x: 3476, y: 1296, w: 148, h: 104, height: 68, roofColor: '#0284c7', wallColor: '#f8fafc', kind: 'landmark' },
  { id: 'b_pasar_ikan', name: 'Pasar Ikan Karangsong', shortLabel: 'PASAR IKAN', x: 3476, y: 1524, w: 236, h: 132, height: 58, roofColor: '#0284c7', wallColor: '#e2e8f0', kind: 'fish_market' },
  { id: 'b_nelayan_1', name: 'Rumah Nelayan Karangsong 1', x: 3110, y: 580, w: 165, h: 104, height: 64, roofColor: '#0f766e', wallColor: '#f1f5f9', kind: 'house' },
  { id: 'b_nelayan_2', name: 'Rumah Nelayan Karangsong 2', x: 3110, y: 1530, w: 165, h: 114, height: 64, roofColor: '#b45309', wallColor: '#fef3c7', kind: 'house' },

  // === STASIUN JATIBARANG (SOUTH EXPANSION) ===
  { id: 'b_stasiun_jatibarang', name: 'Stasiun Kereta Api Jatibarang', shortLabel: 'STASIUN JATIBARANG', x: 1320, y: 2972, w: 500, h: 98, height: 96, roofColor: '#ea580c', wallColor: '#f8f5ef', kind: 'station' },
  { id: 'b_alfa_stasiun', name: 'Alfamart Stasiun Jatibarang', shortLabel: 'ALFAMART JTB', x: 920, y: 2972, w: 146, h: 78, height: 62, roofColor: '#dc2626', wallColor: '#f8fafc', kind: 'minimarket', shopId: 'alfamart' },
  { id: 'b_perum_jtb_1', name: 'Perumahan Jatibarang Blok A', x: 904, y: 2638, w: 118, h: 98, height: 66, roofColor: '#9a3412', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'b_perum_jtb_2', name: 'Perumahan Jatibarang Blok B', x: 1038, y: 2638, w: 114, h: 98, height: 68, roofColor: '#0369a1', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'b_perum_jtb_3', name: 'Ruko Stasiun Jatibarang', x: 1806, y: 2644, w: 230, h: 100, height: 78, roofColor: '#475569', wallColor: '#e2e8f0', kind: 'shop' },
  { id: 'b_gudang_jtb', name: 'Gudang Kargo Jatibarang', x: 1924, y: 2972, w: 156, h: 96, height: 82, roofColor: '#334155', wallColor: '#cbd5e1', kind: 'landmark' },

  // === HOSPITALS & CLINICS ===
  { id: 'b_rs_mm', name: 'Rumah Sakit MM Indramayu', shortLabel: 'RS MM', x: 186, y: 294, w: 130, h: 98, height: 112, roofColor: '#0f766e', wallColor: '#f8fafc', kind: 'hospital' },
  { id: 'b_rsud', name: 'RSUD Indramayu', shortLabel: 'RSUD INDRAMAYU', x: 2876, y: 294, w: 196, h: 120, height: 132, roofColor: '#0369a1', wallColor: '#f8fafc', kind: 'hospital' },
  { id: 'b_klinik_ide', name: 'Klinik Ide Indramayu', shortLabel: 'KLINIK IDE', x: 186, y: 2264, w: 130, h: 96, height: 84, roofColor: '#059669', wallColor: '#f8fafc', kind: 'hospital' },

  // === GYMS & FITNESS ===
  { id: 'b_gym_natura', name: 'Natura Gym & Fitness', shortLabel: 'NATURA GYM', x: 468, y: 92, w: 130, h: 100, height: 86, roofColor: '#166534', wallColor: '#e2e8f0', kind: 'gym' },
  { id: 'b_gym_oxyclye', name: 'Oxyclye Fitness Studio', shortLabel: 'OXYCLYE GYM', x: 468, y: 2638, w: 132, h: 96, height: 84, roofColor: '#0284c7', wallColor: '#f1f5f9', kind: 'gym' },
  { id: 'b_gym_fitplus', name: 'Fitness Plus Indramayu', shortLabel: 'FITNESS PLUS', x: 632, y: 92, w: 126, h: 100, height: 88, roofColor: '#c2410c', wallColor: '#1e293b', kind: 'gym' },

  // === KARAOKE VENUES ===
  { id: 'b_kar_achils', name: 'Achils Karaoke', shortLabel: 'ACHILS', x: 1806, y: 92, w: 134, h: 100, height: 82, roofColor: '#6d28d9', wallColor: '#1e1b4b', kind: 'karaoke' },
  { id: 'b_kar_mm', name: 'MM Karaoke', shortLabel: 'MM KARAOKE', x: 1968, y: 92, w: 134, h: 100, height: 86, roofColor: '#be185d', wallColor: '#1e1b4b', kind: 'karaoke' },
  { id: 'b_kar_ratu', name: 'Ratu Karaoke', shortLabel: 'RATU KARAOKE', x: 2876, y: 1978, w: 148, h: 86, height: 78, roofColor: '#a21caf', wallColor: '#1f2937', kind: 'karaoke' },

  // === HIDDEN BACK-ALLEY VENUE (NO shortLabel, NO main-road signage, NO map icon!) ===
  { id: 'b_hidden_spa', name: 'Gang Bintang Malam', x: 78, y: 318, w: 86, h: 66, height: 52, roofColor: '#3f3f46', wallColor: '#52525b', kind: 'hidden_spa' },
];

/**
 * World-space facing direction of each building's local +Z front facade (main door, signboard, porch).
 * Default is 'S' (rotY = 0). Buildings whose connecting street & front parking sit on the North side use 'N' (rotY = PI).
 */
export const BUILDING_FRONT_FACING: Record<string, 'S' | 'N'> = {
  b_pengadilan: 'N',        // faces Jl. Jend. Sudirman across from Kejaksaan
  b_kemenag: 'N',           // faces Jl. Olahraga
  b_bpn: 'N',               // faces Jl. Olahraga
  b_kpu: 'N',               // faces Jl. Soekarno-Hatta near Bundaran Mangga
  b_sekolah: 'N',           // faces Jl. Soekarno-Hatta Selatan
  b_showroom: 'N',          // faces Jl. Soekarno-Hatta Selatan
  b_islamic_centre: 'N',    // faces Jl. Soekarno-Hatta Selatan
  b_stasiun_jatibarang: 'N', // faces Jl. Stasiun Jatibarang (tracks behind)
  b_klinik_ide: 'N',        // faces Jl. Soekarno-Hatta Selatan
  b_gym_oxyclye: 'N',       // faces Jl. Raya Jatibarang
  b_alfa_stasiun: 'N',      // faces Jl. Stasiun Jatibarang
};

export function getBuildingFrontRotation(b: Pick<BuildingRect, 'id'>): number {
  return BUILDING_FRONT_FACING[b.id] === 'N' ? Math.PI : 0;
}

export function getBuildingForwardVec(b: Pick<BuildingRect, 'id'>): { x: number; y: number } {
  const rotY = getBuildingFrontRotation(b);
  return { x: Math.sin(rotY), y: Math.cos(rotY) };
}

/**
 * Helper to compute a parking lot rectangle positioned strictly IN FRONT of a building's
 * rotated main entrance using its local forward vector (NEVER hardcoded world +Z/-Z).
 */
export function computeFrontParkingRect(
  b: BuildingRect,
  depth: number,
  gap = 2
): { x: number; y: number; w: number; h: number; fwd: { x: number; y: number } } {
  const fwd = getBuildingForwardVec(b);
  const halfDepth = b.h * 0.5;
  const bcy = b.y + halfDepth;
  const lotCenterY = bcy + fwd.y * (halfDepth + gap + depth * 0.5);
  return {
    x: b.x,
    y: lotCenterY - depth * 0.5,
    w: b.w,
    h: depth,
    fwd,
  };
}

/**
 * Dedicated paved parking lots placed strictly IN FRONT of each building's rotated main entrance
 * (between the front door and the connecting asphalt road), zero behind-building or road overlaps.
 */
export const PARKING_LOTS: ParkingLot[] = [
  // === 7 ASN AGENCIES & PEMDA ===
  {
    id: 'pk_pemda', buildingId: 'b_pemda', label: 'PARKIR PEMDA',
    x: 1316, y: 1070, w: 304, h: 52, stallAxis: 'x',
    slots: [
      { x: 1368, y: 1096, angle: Math.PI / 2 },
      { x: 1434, y: 1096, angle: Math.PI / 2 },
      { x: 1500, y: 1096, angle: Math.PI / 2 },
      { x: 1566, y: 1096, angle: Math.PI / 2 },
    ],
  },
  {
    id: 'pk_kejari', buildingId: 'b_kejaksaan', label: 'PARKIR KEJARI',
    x: 904, y: 1068, w: 238, h: 54, stallAxis: 'x',
    slots: [
      { x: 952, y: 1095, angle: Math.PI / 2 },
      { x: 1022, y: 1095, angle: Math.PI / 2 },
      { x: 1092, y: 1095, angle: Math.PI / 2 },
    ],
  },
  {
    id: 'pk_pn', buildingId: 'b_pengadilan', label: 'PARKIR PN',
    x: 904, y: 1276, w: 238, h: 48, stallAxis: 'x',
    slots: [
      { x: 952, y: 1300, angle: -Math.PI / 2 },
      { x: 1022, y: 1300, angle: -Math.PI / 2 },
      { x: 1092, y: 1300, angle: -Math.PI / 2 },
    ],
  },
  {
    id: 'pk_kemenag', buildingId: 'b_kemenag', label: 'PARKIR KEMENAG',
    x: 1298, y: 1916, w: 160, h: 38, stallAxis: 'x',
    slots: [
      { x: 1340, y: 1935, angle: -Math.PI / 2 },
      { x: 1416, y: 1935, angle: -Math.PI / 2 },
    ],
  },
  {
    id: 'pk_bpn', buildingId: 'b_bpn', label: 'PARKIR BPN',
    x: 1474, y: 1916, w: 164, h: 38, stallAxis: 'x',
    slots: [
      { x: 1516, y: 1935, angle: -Math.PI / 2 },
      { x: 1594, y: 1935, angle: -Math.PI / 2 },
    ],
  },
  {
    id: 'pk_kpu', buildingId: 'b_kpu', label: 'PARKIR KPU',
    x: 962, y: 1918, w: 190, h: 40, stallAxis: 'x',
    slots: [
      { x: 1012, y: 1938, angle: -Math.PI / 2 },
      { x: 1102, y: 1938, angle: -Math.PI / 2 },
    ],
  },
  {
    id: 'pk_guru', buildingId: 'b_sekolah', label: 'PARKIR SMAN 1',
    x: 904, y: 2216, w: 252, h: 56, stallAxis: 'x',
    slots: [
      { x: 960, y: 2244, angle: -Math.PI / 2 },
      { x: 1030, y: 2244, angle: -Math.PI / 2 },
      { x: 1100, y: 2244, angle: -Math.PI / 2 },
    ],
  },

  // === COMMERCIAL, MALL, SWALAYAN, SHOWROOM, MINIMARKET ===
  {
    id: 'pk_mall', buildingId: 'b_mall', label: 'PARKIR MALL',
    x: 1794, y: 1074, w: 206, h: 52, stallAxis: 'x',
    slots: [
      { x: 1835, y: 1100, angle: Math.PI / 2 },
      { x: 1897, y: 1100, angle: Math.PI / 2 },
      { x: 1959, y: 1100, angle: Math.PI / 2 },
    ],
  },
  {
    id: 'pk_yogya', buildingId: 'b_yogya', label: 'PARKIR YOGYA',
    x: 468, y: 1070, w: 264, h: 52, stallAxis: 'x',
    slots: [
      { x: 520, y: 1096, angle: Math.PI / 2 },
      { x: 600, y: 1096, angle: Math.PI / 2 },
      { x: 680, y: 1096, angle: Math.PI / 2 },
    ],
  },
  {
    id: 'pk_surya', buildingId: 'b_surya', label: 'PARKIR SURYA',
    x: 906, y: 1700, w: 184, h: 48, stallAxis: 'x',
    slots: [
      { x: 954, y: 1724, angle: Math.PI / 2 },
      { x: 1042, y: 1724, angle: Math.PI / 2 },
    ],
  },
  {
    id: 'pk_showroom', buildingId: 'b_showroom', label: 'PARKIR SHOWROOM',
    x: 468, y: 2216, w: 254, h: 58, stallAxis: 'x',
    slots: [
      { x: 522, y: 2245, angle: -Math.PI / 2 },
      { x: 595, y: 2245, angle: -Math.PI / 2 },
      { x: 668, y: 2245, angle: -Math.PI / 2 },
    ],
  },
  {
    id: 'pk_pasar', buildingId: 'b_pasar', label: 'PARKIR PASAR',
    x: 468, y: 1412, w: 254, h: 54, stallAxis: 'x',
    slots: [
      { x: 520, y: 1439, angle: Math.PI / 2 },
      { x: 595, y: 1439, angle: Math.PI / 2 },
      { x: 670, y: 1439, angle: Math.PI / 2 },
    ],
  },
  {
    id: 'pk_alfa', buildingId: 'b_alfamart', label: 'PARKIR ALFAMART',
    x: 186, y: 1088, w: 124, h: 36, stallAxis: 'x',
    slots: [{ x: 248, y: 1106, angle: 0 }],
  },
  {
    id: 'pk_alfa_jtb', buildingId: 'b_alfa_stasiun', label: 'PARKIR ALFA JTB',
    x: 920, y: 2944, w: 146, h: 26, stallAxis: 'x',
    slots: [{ x: 993, y: 2957, angle: Math.PI }],
  },
  {
    id: 'pk_indo', buildingId: 'b_indomaret', label: 'PARKIR INDOMARET',
    x: 1948, y: 626, w: 124, h: 34, stallAxis: 'x',
    slots: [{ x: 2010, y: 643, angle: 0 }],
  },
  {
    id: 'pk_vantiara', buildingId: 'b_vantiara', label: 'PARKIR VANTIARA',
    x: 186, y: 2004, w: 124, h: 42, stallAxis: 'x',
    slots: [{ x: 248, y: 2025, angle: 0 }],
  },

  // === MOSQUES, CIVIC, BANK, STATION, COASTAL ===
  {
    id: 'pk_masjid', buildingId: 'b_masjid_agung', label: 'PARKIR MASJID',
    x: 1796, y: 1464, w: 196, h: 24, stallAxis: 'x',
    slots: [
      { x: 1846, y: 1476, angle: 0 },
      { x: 1942, y: 1476, angle: 0 },
    ],
  },
  {
    id: 'pk_islamic', buildingId: 'b_islamic_centre', label: 'PARKIR ISLAMIC CTR',
    x: 1812, y: 2216, w: 266, h: 56, stallAxis: 'x',
    slots: [
      { x: 1866, y: 2244, angle: -Math.PI / 2 },
      { x: 1945, y: 2244, angle: -Math.PI / 2 },
      { x: 2024, y: 2244, angle: -Math.PI / 2 },
    ],
  },
  {
    id: 'pk_mpp', buildingId: 'b_mpp', label: 'PARKIR MPP',
    x: 904, y: 190, w: 244, h: 40, stallAxis: 'x',
    slots: [
      { x: 956, y: 210, angle: Math.PI / 2 },
      { x: 1026, y: 210, angle: Math.PI / 2 },
      { x: 1096, y: 210, angle: Math.PI / 2 },
    ],
  },
  {
    id: 'pk_bri', buildingId: 'b_bank_bri', label: 'PARKIR BANK BRI',
    x: 1306, y: 2458, w: 196, h: 28, stallAxis: 'x',
    slots: [
      { x: 1356, y: 2472, angle: 0 },
      { x: 1452, y: 2472, angle: 0 },
    ],
  },
  {
    id: 'pk_sport', buildingId: 'b_sport_center', label: 'PARKIR GOR',
    x: 1304, y: 204, w: 332, h: 26, stallAxis: 'x',
    slots: [
      { x: 1368, y: 217, angle: 0 },
      { x: 1470, y: 217, angle: 0 },
      { x: 1572, y: 217, angle: 0 },
    ],
  },
  {
    id: 'pk_stasiun', buildingId: 'b_stasiun_jatibarang', label: 'PARKIR STASIUN',
    x: 1320, y: 2944, w: 500, h: 26, stallAxis: 'x',
    slots: [
      { x: 1410, y: 2957, angle: Math.PI },
      { x: 1570, y: 2957, angle: Math.PI },
      { x: 1730, y: 2957, angle: Math.PI },
    ],
  },
  {
    id: 'pk_karangsong', buildingId: 'b_pos_karangsong', label: 'PARKIR PANTAI',
    x: 3476, y: 1408, w: 148, h: 50, stallAxis: 'x',
    slots: [
      { x: 3520, y: 1433, angle: Math.PI / 2 },
      { x: 3580, y: 1433, angle: Math.PI / 2 },
    ],
  },
  {
    id: 'pk_pasar_ikan', buildingId: 'b_pasar_ikan', label: 'PARKIR PASAR IKAN',
    x: 3476, y: 1660, w: 236, h: 48, stallAxis: 'x',
    slots: [
      { x: 3524, y: 1684, angle: Math.PI / 2 },
      { x: 3594, y: 1684, angle: Math.PI / 2 },
      { x: 3664, y: 1684, angle: Math.PI / 2 },
    ],
  },

  // === HOSPITALS & CLINICS ===
  {
    id: 'pk_rs_mm', buildingId: 'b_rs_mm', label: 'PARKIR RS MM',
    x: 186, y: 394, w: 130, h: 24, stallAxis: 'x',
    slots: [{ x: 251, y: 406, angle: 0 }],
  },
  {
    id: 'pk_rsud', buildingId: 'b_rsud', label: 'PARKIR RSUD',
    x: 2876, y: 416, w: 160, h: 20, stallAxis: 'x',
    slots: [
      { x: 2918, y: 426, angle: 0 },
      { x: 2994, y: 426, angle: 0 },
    ],
  },
  {
    id: 'pk_klinik_ide', buildingId: 'b_klinik_ide', label: 'PARKIR KLINIK',
    x: 186, y: 2218, w: 130, h: 40, stallAxis: 'x',
    slots: [{ x: 251, y: 2238, angle: -Math.PI / 2 }],
  },

  // === GYMS & KARAOKE VENUES ===
  {
    id: 'pk_gym_natura', buildingId: 'b_gym_natura', label: 'PARKIR NATURA',
    x: 468, y: 194, w: 130, h: 36, stallAxis: 'x',
    slots: [{ x: 533, y: 212, angle: 0 }],
  },
  {
    id: 'pk_gym_oxyclye', buildingId: 'b_gym_oxyclye', label: 'PARKIR OXYCLYE',
    x: 468, y: 2594, w: 132, h: 40, stallAxis: 'x',
    slots: [{ x: 534, y: 2614, angle: -Math.PI / 2 }],
  },
  {
    id: 'pk_gym_fitplus', buildingId: 'b_gym_fitplus', label: 'PARKIR FITPLUS',
    x: 632, y: 194, w: 126, h: 36, stallAxis: 'x',
    slots: [{ x: 695, y: 212, angle: 0 }],
  },
  {
    id: 'pk_kar_achils', buildingId: 'b_kar_achils', label: 'PARKIR ACHILS',
    x: 1806, y: 194, w: 134, h: 36, stallAxis: 'x',
    slots: [{ x: 1873, y: 212, angle: 0 }],
  },
  {
    id: 'pk_kar_mm', buildingId: 'b_kar_mm', label: 'PARKIR MM',
    x: 1968, y: 194, w: 134, h: 36, stallAxis: 'x',
    slots: [{ x: 2035, y: 212, angle: 0 }],
  },
  {
    id: 'pk_kar_ratu', buildingId: 'b_kar_ratu', label: 'PARKIR RATU',
    x: 2876, y: 2066, w: 148, h: 24, stallAxis: 'x',
    slots: [{ x: 2950, y: 2078, angle: 0 }],
  },
];

export const INTERACTIVE_PLACES: InteractivePlace[] = [
  { id: 'ip_mall', shopId: 'mall', name: 'Mall Indramayu', subtitle: 'Baju, jaket, jas pejabat & aksesori', x: 1945, y: 1118, color: '#38bdf8' },
  { id: 'ip_yogya', shopId: 'yogya', name: 'Swalayan Yogya', subtitle: 'Minuman, snack, jas hujan & bingkisan', x: 600, y: 1110, color: '#ef4444' },
  { id: 'ip_surya', shopId: 'surya', name: 'Toserba Surya', subtitle: 'Sembako, vitamin, kopi kantor & perlengkapan', x: 1040, y: 1712, color: '#f97316' },
  { id: 'ip_cafe', shopId: 'cafe', name: 'Cafe Kopi Cimanuk', subtitle: 'Nasi Lengko, Pindang Gombyang & Kopi', x: 2218, y: 1352, color: '#fbbf24' },
  { id: 'ip_cafe_karangsong', shopId: 'cafe', name: 'Seafood Karangsong', subtitle: 'Ikan bakar & kuliner pesisir Pantai Karangsong', x: 3555, y: 1110, color: '#f59e0b' },
  { id: 'ip_showroom', shopId: 'showroom', name: 'Showroom Otomotif', subtitle: 'Beli motor & mobil pribadi berbagai harga', x: 605, y: 2204, color: '#06b6d4' },
  { id: 'ip_alfamart', shopId: 'alfamart', name: 'Alfamart Sudirman', subtitle: 'Bean Spot kopi, roti, isotonik & e-money', x: 330, y: 1100, color: '#ef4444' },
  { id: 'ip_alfamart_jtb', shopId: 'alfamart', name: 'Alfamart Jatibarang', subtitle: 'Bekal cepat dekat Stasiun Jatibarang', x: 992, y: 2945, color: '#ef4444' },
  { id: 'ip_indomaret', shopId: 'indomaret', name: 'Indomaret Margadadi', subtitle: 'Point Coffee, sandwich & camilan lembur', x: 2092, y: 594, color: '#2563eb' },
  { id: 'ip_vantiara', shopId: 'vantiara', name: 'Vantiara Mart', subtitle: 'Jus mangga, nasi bento & kebutuhan harian', x: 330, y: 1962, color: '#14b8a6' },
];

export const HIDING_SPOTS: HidingSpot[] = [
  { id: 'hide_kartini', name: 'Pos Ronda Kartini Residence', district: 'Kartini Residence', x: 604, y: 658 },
  { id: 'hide_margadadi', name: 'Gang Perumahan Margadadi', district: 'Perumahan Margadadi', x: 1470, y: 740 },
  { id: 'hide_panjaitan', name: 'Pos Ronda Cluster Panjaitan', district: 'Cluster Panjaitan', x: 1038, y: 392 },
  { id: 'hide_pekandangan', name: 'Gang Warga Pekandangan', district: 'Pekandangan', x: 1172, y: 2308 },
  { id: 'hide_timur', name: 'Pos Ronda Bantaran Timur', district: 'Bantaran Timur', x: 2856, y: 720 },
  { id: 'hide_jatibarang', name: 'Pos Ronda Perum Jatibarang', district: 'Jatibarang', x: 1035, y: 2770 },
];

export const ACTIVITY_SPOTS: ActivitySpot[] = [
  {
    id: 'act_fish_karangsong',
    kind: 'fishing',
    name: 'Dermaga Pancing Karangsong',
    subtitle: 'Memancing ikan segar & rajungan di Pantai Karangsong',
    x: 3940,
    y: 1180,
  },
  {
    id: 'act_fish_cimanuk',
    kind: 'fishing',
    name: 'Spot Mancing Cimanuk',
    subtitle: 'Memancing santai di tepi Sungai Cimanuk',
    x: 2328,
    y: 1445,
  },
  {
    id: 'act_sport_gor',
    kind: 'sport',
    name: 'Sport Center GOR Indramayu',
    subtitle: 'Jogging, senam & futsal di lapangan utama GOR',
    x: 1468,
    y: 268,
  },
  {
    id: 'act_sport_alun',
    kind: 'sport',
    name: 'Track Olahraga Alun-Alun',
    subtitle: 'Lari pagi & senam santai di Alun-Alun Puspa Wangi',
    x: 1470,
    y: 1425,
  },
];

export const TRAFFIC_LIGHTS: TrafficLightDef[] = [
  { id: 'tl_sudirman_kartini', x: 822, y: 1204, roadHalfW: 54, roadHalfH: 56, phaseOffset: 0 },
  { id: 'tl_sudirman_yani', x: 1228, y: 1204, roadHalfW: 50, roadHalfH: 56, phaseOffset: 1.8 },
  { id: 'tl_sudirman_golf', x: 1712, y: 1204, roadHalfW: 54, roadHalfH: 56, phaseOffset: 3.4 },
  { id: 'tl_haryono_yani', x: 1228, y: 840, roadHalfW: 50, roadHalfH: 52, phaseOffset: 0.9 },
  { id: 'tl_haryono_golf', x: 1712, y: 840, roadHalfW: 54, roadHalfH: 52, phaseOffset: 2.6 },
  { id: 'tl_gatot_golf', x: 1712, y: 1538, roadHalfW: 54, roadHalfH: 50, phaseOffset: 4.1 },
  { id: 'tl_olahraga_yani', x: 1228, y: 1768, roadHalfW: 50, roadHalfH: 50, phaseOffset: 1.2 },
  { id: 'tl_soekarno_yani', x: 1228, y: 2135, roadHalfW: 50, roadHalfH: 56, phaseOffset: 2.9 },
  { id: 'tl_jatibarang_yani', x: 1228, y: 2539, roadHalfW: 50, roadHalfH: 50, phaseOffset: 1.5 },
  { id: 'tl_karangsong_sudirman', x: 3388, y: 1204, roadHalfW: 50, roadHalfH: 54, phaseOffset: 0.5 },
];

export const ROAD_SIGNS: RoadSignDef[] = [
  { id: 'rs_1', kind: 'speed40', x: 1292, y: 1132, angle: 0 },
  { id: 'rs_2', kind: 'stop', x: 752, y: 1132, angle: Math.PI / 2 },
  { id: 'rs_3', kind: 'direction', x: 1298, y: 1272, angle: 0, label: 'PENDOPO / MALL' },
  { id: 'rs_4', kind: 'warning', x: 2248, y: 1126, angle: 0 },
  { id: 'rs_5', kind: 'speed60', x: 1785, y: 2060, angle: 0 },
  { id: 'rs_6', kind: 'direction', x: 1640, y: 218, angle: Math.PI / 2, label: 'SPORT CENTER' },
  { id: 'rs_7', kind: 'direction', x: 956, y: 1782, angle: 0, label: 'BUNDERAN MANGGA' },
  { id: 'rs_8', kind: 'stop', x: 320, y: 1135, angle: 0 },
  { id: 'rs_9', kind: 'speed40', x: 1784, y: 774, angle: Math.PI },
  { id: 'rs_10', kind: 'warning', x: 454, y: 1782, angle: Math.PI / 2 },
  { id: 'rs_11', kind: 'direction', x: 1848, y: 2206, angle: 0, label: 'ISLAMIC CENTRE' },
  { id: 'rs_12', kind: 'stop', x: 2092, y: 774, angle: Math.PI / 2 },
  { id: 'rs_13', kind: 'direction', x: 3120, y: 1128, angle: 0, label: 'PANTAI KARANGSONG' },
  { id: 'rs_14', kind: 'direction', x: 1295, y: 2472, angle: 0, label: 'STASIUN JATIBARANG' },
];

export const TREES: TreeSpot[] = [
  { x: 1326, y: 1308, r: 22, hasMangoes: true },
  { x: 1612, y: 1308, r: 20, hasMangoes: true },
  { x: 1326, y: 1442, r: 20, hasMangoes: false },
  { x: 1612, y: 1442, r: 22, hasMangoes: true },
  { x: 516, y: 1954, r: 26, hasMangoes: true },
  { x: 584, y: 1978, r: 24, hasMangoes: true },
  { x: 642, y: 1954, r: 25, hasMangoes: true },
  { x: 536, y: 2022, r: 24, hasMangoes: true },
  { x: 626, y: 2024, r: 26, hasMangoes: true },
  { x: 2258, y: 948, r: 22, hasMangoes: true },
  { x: 2262, y: 1022, r: 19, hasMangoes: false },
  { x: 2258, y: 1090, r: 21, hasMangoes: true },
  { x: 1852, y: 588, r: 24, hasMangoes: true },
  { x: 1892, y: 618, r: 20, hasMangoes: false },
  { x: 1304, y: 604, r: 18, hasMangoes: true },
  { x: 1632, y: 604, r: 18, hasMangoes: false },
  { x: 1152, y: 612, r: 18, hasMangoes: true },
  { x: 1632, y: 718, r: 18, hasMangoes: true },
  { x: 1794, y: 2330, r: 18, hasMangoes: true },
  { x: 1794, y: 2418, r: 18, hasMangoes: true },
  // Hutan Mangrove Utara (north of Jl. Jenderal Sudirman)
  { x: 2912, y: 966, r: 28, hasMangoes: false },
  { x: 3004, y: 1022, r: 28, hasMangoes: false },
  { x: 3112, y: 974, r: 28, hasMangoes: false },
  { x: 3218, y: 1024, r: 26, hasMangoes: false },
  // Hutan Mangrove Selatan (south of Jl. Jenderal Sudirman)
  { x: 2918, y: 1338, r: 28, hasMangoes: false },
  { x: 3020, y: 1398, r: 28, hasMangoes: false },
  { x: 3136, y: 1344, r: 28, hasMangoes: false },
  { x: 3236, y: 1412, r: 26, hasMangoes: false },
  // West residential yard shade trees (clear of roads & buildings)
  { x: 134, y: 600, r: 20, hasMangoes: true },
  { x: 134, y: 964, r: 20, hasMangoes: true },
  { x: 134, y: 1360, r: 20, hasMangoes: true },
  { x: 134, y: 1890, r: 20, hasMangoes: true },
  // Stasiun Jatibarang park shade trees
  { x: 1348, y: 2666, r: 22, hasMangoes: true },
  { x: 1584, y: 2666, r: 24, hasMangoes: true },
  { x: 1348, y: 2774, r: 20, hasMangoes: false },
  { x: 1584, y: 2774, r: 22, hasMangoes: true },
];

// Living Indramayu NPCs!
export const CITY_NPCS: NpcSpawn[] = [
  // Pedagang
  { id: 'npc_ped_1', role: 'pedagang', name: 'Mang Darso · Mangga Gedong', x: 1365, y: 1280, angle: Math.PI / 2, color: '#f59e0b', quote: 'Mangga gedong gincu seger, Rp 15rb sekantong buat energi!', price: 15000 },
  { id: 'npc_ped_2', role: 'pedagang', name: 'Bi Tarsih · Nasi Lengko', x: 640, y: 1472, angle: -Math.PI / 2, color: '#ea580c', quote: 'Nasi lengko panas Pasar Baru, Rp 18rb langsung kenyang!', price: 18000 },
  { id: 'npc_ped_3', role: 'pedagang', name: 'Kang Udin · Es Cendol', x: 540, y: 1108, angle: Math.PI / 2, color: '#16a34a', quote: 'Es cendol depan Yogya, Rp 12rb bikin adem dinas siang!', price: 12000 },
  { id: 'npc_ped_4', role: 'pedagang', name: 'Teh Nia · Tahu Gejrot', x: 1865, y: 1114, angle: Math.PI / 2, color: '#dc2626', quote: 'Tahu gejrot pedes depan Mall Indramayu, Rp 10rb aja!', price: 10000 },

  // Pengamen
  { id: 'npc_ngm_1', role: 'pengamen', name: 'Rendi · Pengamen Bunderan', x: 954, y: 1916, angle: Math.PI, color: '#0284c7', quote: 'Bantu receh buat lagu pantura ya Pak/Bu ASN (+Rebel 20)', price: 10000 },
  { id: 'npc_ngm_2', role: 'pengamen', name: 'Jono · Gitaris Cimanuk', x: 2215, y: 1190, angle: -Math.PI / 2, color: '#7c3aed', quote: 'Nongkrong santai denger gitar pinggir Cimanuk? Kasih tips yuk!', price: 10000 },
  { id: 'npc_ngm_3', role: 'pengamen', name: 'Dina · Pengamen Alun-Alun', x: 1580, y: 1368, angle: Math.PI, color: '#db2777', quote: 'Musik sore Alun-Alun Puspa Wangi, berkah selalu!', price: 10000 },

  // Supir Angkot (standing near angkot hubs)
  { id: 'npc_sup_1', role: 'supir_angkot', name: 'Pak Toto · Supir Angkot 01', x: 880, y: 1212, angle: -Math.PI / 2, color: '#eab308', quote: 'Neng, jalur Sudirman–Karangsong siap! Macet dikit depan Pasar Baru.' },
  { id: 'npc_sup_2', role: 'supir_angkot', name: 'Bang Asep · Supir Angkot 02', x: 1925, y: 2145, angle: Math.PI, color: '#ca8a04', quote: 'Hati-hati banjir rob kalau sore di dekat jembatan Cimanuk!' },

  // Warga patrolling
  { id: 'npc_wrg_1', role: 'warga', name: 'Warga Indramayu', x: 1440, y: 1380, angle: 0, color: '#64748b', patrolDist: 85, quote: 'Lagi ramai di Alun-Alun sore ini.' },
  { id: 'npc_wrg_2', role: 'warga', name: 'Warga Karanganyar', x: 1540, y: 1712, angle: Math.PI, color: '#475569', patrolDist: 90, quote: 'Pelayanan di Indramayu sekarang makin cepat.' },
  { id: 'npc_wrg_3', role: 'warga', name: 'Pengunjung Mall', x: 1995, y: 1126, angle: 0, color: '#0ea5e9', patrolDist: 75, quote: 'Baju baru di Mall Indramayu lumayan lengkap juga.' },
  { id: 'npc_nelayan_1', role: 'pedagang', name: 'Mang Karta · Nelayan Karangsong', x: 3675, y: 1190, angle: Math.PI, color: '#0284c7', quote: 'Ikan & rajungan Karangsong baru turun dari perahu! Rp 15rb buat bekal.', price: 15000 },
  { id: 'npc_pengepul_ikan', role: 'pengepul_ikan', name: 'Bu Karsini · Pengepul Ikan Karangsong', x: 3592, y: 1516, angle: -Math.PI / 2, color: '#0284c7', quote: 'Bawa hasil pancinganmu ke sini! Aku beli semua ikan segar dengan harga terbaik.' },
  { id: 'npc_stasiun_1', role: 'supir_angkot', name: 'Pak Slamet · Porter Stasiun', x: 1540, y: 2925, angle: -Math.PI / 2, color: '#ea580c', quote: 'Kereta api jurusan Jakarta–Surabaya sebentar lagi tiba di jalur 1!' },
];

// Protest crowd spawned only during kerusuhan event
export const RIOT_NPCS: NpcSpawn[] = [
  { id: 'riot_1', role: 'pedemo', name: 'Pendemo 1', x: 1410, y: 1138, angle: -Math.PI / 2, color: '#dc2626', quote: 'Turunkan biaya parkir dan perbaiki jalan!' },
  { id: 'riot_2', role: 'pedemo', name: 'Pendemo 2', x: 1455, y: 1142, angle: -Math.PI / 2, color: '#991b1b', quote: 'Transparansi anggaran untuk warga!' },
  { id: 'riot_3', role: 'pedemo', name: 'Pendemo 3', x: 1500, y: 1138, angle: -Math.PI / 2, color: '#b91c1c', quote: 'Warga Indramayu butuh solusi nyata!' },
  { id: 'riot_4', role: 'pedemo', name: 'Pendemo 4', x: 1540, y: 1144, angle: -Math.PI / 2, color: '#ef4444', quote: 'Segera atasi banjir rob pesisir!' },
  { id: 'riot_5', role: 'pedemo', name: 'Pendemo 5', x: 1475, y: 1168, angle: -Math.PI / 2, color: '#7f1d1d', quote: 'Jangan abaikan suara masyarakat!' },
];

// Every parked vehicle spawns STRICTLY inside a designated PARKING_LOTS slot — zero cars on roads or sidewalks!
export const INITIAL_VEHICLES: InitialVehicleSpawn[] = [
  { id: 'v_pemda_1', kind: 'fortuner', label: 'Toyota Fortuner Pemda', x: 1368, y: 1096, angle: Math.PI / 2, color: '#0f172a', isOfficial: true, agency: 'pemda' },
  { id: 'v_pemda_2', kind: 'motor_dinas', label: 'Honda Beat Pemda', x: 1500, y: 1096, angle: Math.PI / 2, color: '#0284c7', isOfficial: true, agency: 'pemda' },
  { id: 'v_kejari_1', kind: 'avanza', label: 'Toyota Avanza Kejari', x: 952, y: 1095, angle: Math.PI / 2, color: '#14532d', isOfficial: true, agency: 'kejaksaan' },
  { id: 'v_kejari_2', kind: 'motor_sport', label: 'Yamaha NMAX Kejari', x: 1092, y: 1095, angle: Math.PI / 2, color: '#334155', isOfficial: true, agency: 'kejaksaan' },
  { id: 'v_pn_1', kind: 'byd', label: 'BYD Seal Dinas PN', x: 952, y: 1300, angle: -Math.PI / 2, color: '#64748b', isOfficial: true, agency: 'pengadilan' },
  { id: 'v_pn_2', kind: 'jazz', label: 'Honda Jazz RS', x: 1092, y: 1300, angle: -Math.PI / 2, color: '#dc2626', isOfficial: false },
  { id: 'v_bpn_1', kind: 'avanza', label: 'Toyota Avanza BPN', x: 1516, y: 1935, angle: -Math.PI / 2, color: '#e2e8f0', isOfficial: true, agency: 'bpn' },
  { id: 'v_bpn_2', kind: 'motor_dinas', label: 'Honda Beat Survei', x: 1594, y: 1935, angle: -Math.PI / 2, color: '#0369a1', isOfficial: true, agency: 'bpn' },
  { id: 'v_kpu_1', kind: 'operasional', label: 'Mobil Logistik KPU', x: 1012, y: 1938, angle: -Math.PI / 2, color: '#dc2626', isOfficial: true, agency: 'kpu' },
  { id: 'v_kpu_2', kind: 'motor_dinas', label: 'Honda Beat KPU', x: 1102, y: 1938, angle: -Math.PI / 2, color: '#b91c1c', isOfficial: true, agency: 'kpu' },
  { id: 'v_kemenag_1', kind: 'avanza', label: 'Toyota Avanza Kemenag', x: 1340, y: 1935, angle: -Math.PI / 2, color: '#065f46', isOfficial: true, agency: 'kemenag' },
  { id: 'v_kemenag_2', kind: 'motor_dinas', label: 'Honda Beat Kemenag', x: 1416, y: 1935, angle: -Math.PI / 2, color: '#059669', isOfficial: true, agency: 'kemenag' },
  { id: 'v_guru_1', kind: 'motor_sport', label: 'Yamaha NMAX Guru', x: 960, y: 2244, angle: -Math.PI / 2, color: '#334155', isOfficial: true, agency: 'guru' },
  { id: 'v_guru_2', kind: 'agya', label: 'Toyota Agya GR', x: 1100, y: 2244, angle: -Math.PI / 2, color: '#eab308', isOfficial: false },
  { id: 'v_city_1', kind: 'angkot', label: 'Angkot Dermayu 01', x: 600, y: 1096, angle: Math.PI / 2, color: '#f59e0b', isOfficial: false },
  { id: 'v_city_2', kind: 'pickup', label: 'Pickup Mangga Gedong', x: 1570, y: 2957, angle: Math.PI, color: '#0284c7', isOfficial: false },
  { id: 'v_city_3', kind: 'byd', label: 'BYD Seal Mall', x: 1897, y: 1100, angle: Math.PI / 2, color: '#64748b', isOfficial: false },
  { id: 'v_city_4', kind: 'angkot', label: 'Angkot Dermayu 02', x: 2024, y: 2244, angle: -Math.PI / 2, color: '#eab308', isOfficial: false },
  { id: 'v_showroom_disp', kind: 'jazz', label: 'Showroom Display Jazz', x: 595, y: 2245, angle: -Math.PI / 2, color: '#ef4444', isOfficial: false },
];

export const LANDMARK_LABELS: MapLandmarkLabel[] = [
  { name: 'Bunderan Mangga', x: 822, y: 1850, sub: 'Hub Soekarno-Hatta' },
  { name: 'Alun-Alun', x: 1470, y: 1372, sub: 'Bambu Runcing' },
  { name: 'Taman Cimanuk', x: 2292, y: 1018 },
  { name: 'Islamic Centre', x: 2060, y: 2335 },
  { name: 'Sungai Cimanuk', x: 2490, y: 1590 },
  { name: 'Pasar Baru', x: 602, y: 1370 },
  { name: 'Mall Indramayu', x: 1945, y: 1000 },
  { name: 'Yogya', x: 600, y: 995 },
  { name: 'Surya', x: 1038, y: 1650 },
  { name: 'Showroom', x: 602, y: 2300 },
  { name: 'Sport Center', x: 1468, y: 180, sub: 'GOR Indramayu' },
  { name: 'Mall Pelayanan Publik', x: 1026, y: 150, sub: 'Layanan 1 Pintu' },
  { name: 'Bank BRI', x: 1404, y: 2402, sub: 'Tabungan & ATM' },
  { name: 'Alfamart', x: 256, y: 1098 },
  { name: 'Indomaret', x: 2013, y: 592 },
  { name: 'Vantiara', x: 256, y: 1962 },
  { name: 'Pantai Karangsong', x: 3640, y: 1190, sub: 'Dermaga & Mangrove' },
  { name: 'Pasar Ikan Karangsong', x: 3594, y: 1575, sub: 'Jual Ikan Segar' },
  { name: 'Stasiun Jatibarang', x: 1600, y: 2920, sub: 'Jalur Pantura' },
];

export function isOnBridge(x: number, y: number, pad = 0): boolean {
  for (const b of BRIDGES) {
    if (x >= b.x - pad && x <= b.x + b.w + pad && y >= b.y - pad && y <= b.y + b.h + pad) {
      return true;
    }
  }
  return false;
}

export function isOnPier(x: number, y: number, pad = 0): boolean {
  return (
    x >= PIER_RECT.x - pad &&
    x <= PIER_RECT.x + PIER_RECT.w + pad &&
    y >= PIER_RECT.y - pad &&
    y <= PIER_RECT.y + PIER_RECT.h + pad
  );
}

export function isInWater(x: number, y: number, radius = 0): boolean {
  if (isOnBridge(x, y, 2) || isOnPier(x, y, 2)) return false;
  if (x > SEA_SHORE_X - radius) return true;
  const cx = RIVER_CENTER_X(y);
  return Math.abs(x - cx) < RIVER_HALF_WIDTH + radius - 6;
}

export function isOnRoad(x: number, y: number, pad = 0): boolean {
  for (const r of ROADS) {
    if (x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad) {
      return true;
    }
  }
  return false;
}

export function rectOverlapsAnyRoad(
  x: number,
  y: number,
  w: number,
  h: number,
  margin = ROAD_CORRIDOR_MARGIN
): boolean {
  for (const r of ROADS) {
    if (
      x < r.x + r.w + margin &&
      x + w > r.x - margin &&
      y < r.y + r.h + margin &&
      y + h > r.y - margin
    ) {
      return true;
    }
  }
  return false;
}

export function isClearOfRoadsAndBuildings(
  x: number,
  y: number,
  roadMargin = ROAD_CORRIDOR_MARGIN,
  buildingMargin = 10
): boolean {
  if (isOnRoad(x, y, roadMargin)) return false;
  if (isInsideBuilding(x, y, buildingMargin)) return false;
  return true;
}

export function isInsideBuilding(x: number, y: number, radius = 14): boolean {
  for (const b of BUILDINGS) {
    if (x + radius > b.x && x - radius < b.x + b.w && y + radius > b.y && y - radius < b.y + b.h) {
      return true;
    }
  }
  const dx = x - BUNDERAN_MANGGA.x;
  const dy = y - BUNDERAN_MANGGA.y;
  if (dx * dx + dy * dy < (BUNDERAN_MANGGA.innerR - 6 + radius) ** 2) {
    return true;
  }
  return false;
}

export function canMoveTo(x: number, y: number, radius = 14): boolean {
  if (x < 90 + radius || x > WORLD_WIDTH - 90 - radius || y < 90 + radius || y > WORLD_HEIGHT - 90 - radius) {
    return false;
  }
  if (isInsideBuilding(x, y, radius)) return false;
  if (isInWater(x, y, radius)) return false;
  return true;
}

export function getDistrictName(x: number, y: number): string {
  if (isOnPier(x, y, 12)) return 'Dermaga Pancing · Pantai Karangsong';
  if (isOnBridge(x, y, 10)) return 'Jembatan Sungai Cimanuk';
  if (x > 3340) return 'Pantai Karangsong · Pesisir Laut Jawa';
  if (x > 2960 && y >= 920 && y <= 1480) return 'Hutan Mangrove Karangsong';
  if (x > 2560) return 'Bantaran Timur · Cimanuk';
  if (y > 2790) return 'Stasiun Kereta Api Jatibarang';
  if (y > 2460) return 'Jl. Raya Jatibarang';
  if (Math.hypot(x - BUNDERAN_MANGGA.x, y - BUNDERAN_MANGGA.y) < 210) return 'Bundaran Mangga · Jl. Soekarno-Hatta';
  if (Math.hypot(x - 1945, y - 1010) < 210) return 'Mall Indramayu · Pusat Kota';
  if (Math.hypot(x - 600, y - 1000) < 200) return 'Swalayan Yogya · Jl. Jend. Sudirman';
  if (Math.hypot(x - 1038, y - 1650) < 160) return 'Toserba Surya · Jl. Ahmad Yani';
  if (Math.hypot(x - 2290, y - 1350) < 140) return 'Cafe Kopi Cimanuk';
  if (Math.hypot(x - 605, y - 2290) < 200) return 'Showroom Otomotif Indramayu';
  if (x > 1790 && y > 2060) return 'Islamic Centre · Jl. Soekarno-Hatta';
  if (x < 1260 && y > 2190) return 'SMAN 1 (No. 2) · Jl. Soekarno-Hatta';
  if (x < 1260 && y > 1860) return 'KPU (No. 1) · Jl. Soekarno-Hatta';
  if (x >= 1260 && x <= 1790 && y > 2060) return 'Bank BRI · Jl. Soekarno-Hatta Selatan';
  if (x >= 1280 && x <= 1740 && y >= 1780 && y <= 2060) return 'Jl. Olahraga · Kemenag & ATR/BPN';
  if (x > 1740 && y >= 1780 && y <= 2060) return 'Taman Karanganyar · Jl. Olahraga';
  if (x > 1740 && y >= 1250 && y < 1700) return 'Masjid Agung · Jl. Gatot Subroto';
  if (x >= 1250 && x <= 1700 && y >= 870 && y < 1510) return 'Jl. Mayjen Sutoyo · Bupati & Alun-Alun';
  if (x < 1250 && y >= 870 && y < 1510) return 'Jl. Jend. Sudirman · Kejari & PN';
  if (x > 1750 && y >= 520 && y < 860) return 'Perumahan Margadadi';
  if (x < 800 && y >= 520 && y < 860) return 'Kartini Residence';
  if (Math.hypot(x - 1026, y - 160) < 180) return 'Mall Pelayanan Publik · Layanan 1 Pintu';
  if (Math.hypot(x - 1404, y - 2402) < 150) return 'Bank BRI · Cabang Indramayu';
  if (Math.hypot(x - 3594, y - 1575) < 160) return 'Pasar Ikan Karangsong · Pesisir';
  if (Math.hypot(x - 1468, y - 180) < 220) return 'Sport Center Indramayu (GOR)';
  if (Math.hypot(x - 256, y - 1098) < 120) return 'Alfamart · Jl. Jend. Sudirman';
  if (Math.hypot(x - 2013, y - 592) < 130) return 'Indomaret · Margadadi';
  if (Math.hypot(x - 256, y - 1962) < 120) return 'Vantiara Mart · Pantura';
  if (y < 520) return 'Cluster Panjaitan · Kota Lama';
  return 'Kota Indramayu';
}

const HORIZ_ROAD_CENTERS = ROADS.filter((r) => r.orientation === 'h').map((r) => r.y + r.h / 2);
const VERT_ROAD_CENTERS = ROADS.filter((r) => r.orientation === 'v').map((r) => r.x + r.w / 2);

function nearestValue(arr: number[], v: number): number {
  let best = arr[0];
  let bestD = Math.abs(v - best);
  for (let i = 1; i < arr.length; i++) {
    const d = Math.abs(v - arr[i]);
    if (d < bestD) {
      bestD = d;
      best = arr[i];
    }
  }
  return best;
}

/**
 * Generates a clean, road-snapped polyline route from player position to a target map point.
 */
export function computeRoadRoute(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): Array<{ x: number; y: number }> {
  const dist = Math.hypot(toX - fromX, toY - fromY);
  if (dist < 140) {
    return [
      { x: fromX, y: fromY },
      { x: toX, y: toY },
    ];
  }

  const startHy = nearestValue(HORIZ_ROAD_CENTERS, fromY);
  const startVx = nearestValue(VERT_ROAD_CENTERS, fromX);
  const endHy = nearestValue(HORIZ_ROAD_CENTERS, toY);
  const endVx = nearestValue(VERT_ROAD_CENTERS, toX);

  const pts: Array<{ x: number; y: number }> = [{ x: fromX, y: fromY }];

  // Choose shorter orthogonal road corridor path (via horizontal-first or vertical-first)
  const horizCost = Math.abs(fromY - startHy) + Math.abs(fromX - endVx) + Math.abs(startHy - endHy) + Math.abs(toX - endVx);
  const vertCost = Math.abs(fromX - startVx) + Math.abs(fromY - endHy) + Math.abs(startVx - endVx) + Math.abs(toY - endHy);

  const pushPt = (px: number, py: number) => {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(px - last.x, py - last.y) > 18) {
      pts.push({ x: px, y: py });
    }
  };

  if (horizCost <= vertCost) {
    pushPt(fromX, startHy);
    pushPt(endVx, startHy);
    pushPt(endVx, endHy);
    pushPt(toX, endHy);
  } else {
    pushPt(startVx, fromY);
    pushPt(startVx, endHy);
    pushPt(endVx, endHy);
    pushPt(toX, endHy);
  }

  pushPt(toX, toY);
  return pts;
}

export interface WorkplaceEntranceDef {
  buildingId: string;
  workplaceId: AgencyId | 'bank' | 'mpp';
  name: string;
  shortLabel: string;
  x: number;
  y: number;
  kind: 'agency' | 'bank' | 'mpp';
}

export const WORKPLACE_ENTRANCES: WorkplaceEntranceDef[] = [
  { buildingId: 'b_pemda', workplaceId: 'pemda', name: 'Kantor Bupati Indramayu (No. 1E)', shortLabel: 'KANTOR BUPATI', x: 1470, y: 1125, kind: 'agency' },
  { buildingId: 'b_kejaksaan', workplaceId: 'kejaksaan', name: 'Kejaksaan Negeri Indramayu (No. 234)', shortLabel: 'KEJARI', x: 1010, y: 1128, kind: 'agency' },
  { buildingId: 'b_pengadilan', workplaceId: 'pengadilan', name: 'Pengadilan Negeri Indramayu (No. 183)', shortLabel: 'PN', x: 1023, y: 1276, kind: 'agency' },
  { buildingId: 'b_bpn', workplaceId: 'bpn', name: 'Kantor ATR/BPN Indramayu', shortLabel: 'ATR/BPN', x: 1556, y: 1912, kind: 'agency' },
  { buildingId: 'b_kpu', workplaceId: 'kpu', name: 'KPU Kabupaten Indramayu (No. 1)', shortLabel: 'KPU', x: 1057, y: 1912, kind: 'agency' },
  { buildingId: 'b_kemenag', workplaceId: 'kemenag', name: 'Kantor Kemenag Indramayu (No. 3)', shortLabel: 'KEMENAG', x: 1378, y: 1912, kind: 'agency' },
  { buildingId: 'b_sekolah', workplaceId: 'guru', name: 'SMA Negeri 1 Indramayu (No. 2)', shortLabel: 'SMAN 1', x: 1030, y: 2208, kind: 'agency' },
  { buildingId: 'b_mpp', workplaceId: 'mpp', name: 'Mall Pelayanan Publik', shortLabel: 'MPP', x: 1026, y: 236, kind: 'mpp' },
  { buildingId: 'b_bank_bri', workplaceId: 'bank', name: 'Bank BRI Cabang Indramayu', shortLabel: 'BANK BRI', x: 1535, y: 2402, kind: 'bank' },
];

export interface DrivewayApron {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Computes direct, unobstructed paved driveway/walkway aprons linking every parking lot
 * and every building footprint straight to its closest road edge so no building is landlocked.
 */
export function computeBuildingDriveways(): DrivewayApron[] {
  const aprons: DrivewayApron[] = [];

  const connectRectToNearestRoad = (rx: number, ry: number, rw: number, rh: number, maxGap: number, apronWidth: number) => {
    const cx = rx + rw / 2;
    const cy = ry + rh / 2;
    let bestRoad: RoadRect | null = null;
    let bestDist = Infinity;
    for (const r of ROADS) {
      const dx = Math.max(0, rx - (r.x + r.w), r.x - (rx + rw));
      const dy = Math.max(0, ry - (r.y + r.h), r.y - (ry + rh));
      const d = Math.hypot(dx, dy);
      if (d < bestDist) {
        bestDist = d;
        bestRoad = r;
      }
    }
    if (!bestRoad || bestDist < 1 || bestDist > maxGap) return;

    const r = bestRoad;
    const dx = Math.max(0, rx - (r.x + r.w), r.x - (rx + rw));
    const dy = Math.max(0, ry - (r.y + r.h), r.y - (ry + rh));

    if (dy >= dx) {
      // Connect vertically
      const y1 = ry + rh <= r.y ? ry + rh - 2 : r.y + r.h - 2;
      const y2 = ry + rh <= r.y ? r.y + 2 : ry + 2;
      const ax = Math.max(r.x + 8, Math.min(r.x + r.w - apronWidth - 8, cx - apronWidth / 2));
      aprons.push({ x: ax, y: Math.min(y1, y2), w: apronWidth, h: Math.max(6, Math.abs(y2 - y1)) });
    } else {
      // Connect horizontally
      const x1 = rx + rw <= r.x ? rx + rw - 2 : r.x + r.w - 2;
      const x2 = rx + rw <= r.x ? r.x + 2 : rx + 2;
      const ay = Math.max(r.y + 8, Math.min(r.y + r.h - apronWidth - 8, cy - apronWidth / 2));
      aprons.push({ x: Math.min(x1, x2), y: ay, w: Math.max(6, Math.abs(x2 - x1)), h: apronWidth });
    }
  };

  for (const p of PARKING_LOTS) {
    connectRectToNearestRoad(p.x, p.y, p.w, p.h, 90, 32);
  }
  for (const b of BUILDINGS) {
    if (b.id === 'b_hidden_spa') continue; // Intentionally hidden back-alley spot
    const hasLot = PARKING_LOTS.some((p) => p.buildingId === b.id);
    if (!hasLot) {
      const apronW =
        b.kind === 'hospital' || b.kind === 'gym' || b.kind === 'karaoke' ? 32 : 24;
      connectRectToNearestRoad(b.x, b.y, b.w, b.h, 95, apronW);
    }
  }
  for (const prop of PROPERTY_LISTINGS) {
    connectRectToNearestRoad(prop.x, prop.y, prop.w, prop.h, 95, 28);
  }
  return aprons;
}

export interface LandmarkEntranceSpot {
  id: string;
  buildingId: string;
  name: string;
  shortLabel: string;
  x: number;
  y: number;
}

export const HOSPITAL_SPOTS: LandmarkEntranceSpot[] = [
  { id: 'b_rs_mm', buildingId: 'b_rs_mm', name: 'Rumah Sakit MM Indramayu', shortLabel: 'RS MM', x: 332, y: 343 },
  { id: 'b_rsud', buildingId: 'b_rsud', name: 'RSUD Indramayu', shortLabel: 'RSUD', x: 2974, y: 428 },
  { id: 'b_klinik_ide', buildingId: 'b_klinik_ide', name: 'Klinik Ide Indramayu', shortLabel: 'Klinik Ide', x: 332, y: 2312 },
];

export const GYM_SPOTS: LandmarkEntranceSpot[] = [
  { id: 'b_gym_natura', buildingId: 'b_gym_natura', name: 'Natura Gym & Fitness', shortLabel: 'Natura', x: 533, y: 214 },
  { id: 'b_gym_oxyclye', buildingId: 'b_gym_oxyclye', name: 'Oxyclye Fitness Studio', shortLabel: 'Oxyclye', x: 534, y: 2612 },
  { id: 'b_gym_fitplus', buildingId: 'b_gym_fitplus', name: 'Fitness Plus Indramayu', shortLabel: 'Fitness Plus', x: 695, y: 214 },
];

export const KARAOKE_SPOTS: LandmarkEntranceSpot[] = [
  { id: 'b_kar_achils', buildingId: 'b_kar_achils', name: 'Achils Karaoke', shortLabel: 'Achils', x: 1873, y: 214 },
  { id: 'b_kar_mm', buildingId: 'b_kar_mm', name: 'MM Karaoke', shortLabel: 'MM Karaoke', x: 2035, y: 214 },
  { id: 'b_kar_ratu', buildingId: 'b_kar_ratu', name: 'Ratu Karaoke', shortLabel: 'Ratu', x: 2856, y: 2021 },
];

export const HIDDEN_SPA_SPOT: LandmarkEntranceSpot = {
  id: 'b_hidden_spa',
  buildingId: 'b_hidden_spa',
  name: 'Pijat "Bintang Malam"',
  shortLabel: '???',
  x: 174,
  y: 351,
};

export interface MinimarketEntranceDef {
  buildingId: string;
  shopId: 'alfamart' | 'indomaret' | 'vantiara';
  name: string;
  x: number;
  y: number;
}

export const MINIMARKET_ENTRANCES: MinimarketEntranceDef[] = [
  { buildingId: 'b_alfamart', shopId: 'alfamart', name: 'Alfamart Sudirman', x: 330, y: 1094 },
  { buildingId: 'b_alfa_stasiun', shopId: 'alfamart', name: 'Alfamart Stasiun Jatibarang', x: 992, y: 2945 },
  { buildingId: 'b_indomaret', shopId: 'indomaret', name: 'Indomaret Margadadi', x: 2092, y: 594 },
  { buildingId: 'b_vantiara', shopId: 'vantiara', name: 'Vantiara Mart Indramayu', x: 330, y: 1962 },
];

export const MASJID_ENTRANCES: LandmarkEntranceSpot[] = [
  { id: 'masjid_agung', buildingId: 'b_masjid_agung', name: 'Masjid Agung Indramayu', shortLabel: 'Masjid Agung', x: 1998, y: 1373 },
  { id: 'islamic_centre', buildingId: 'b_islamic_centre', name: 'Islamic Centre Indramayu', shortLabel: 'Islamic Centre', x: 1945, y: 2208 },
];
