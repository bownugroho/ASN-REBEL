import type { ActivityKind, AgencyId, NpcRole, ShopId, VehicleKind } from './types.ts';

export const WORLD_WIDTH = 4200;
export const WORLD_HEIGHT = 3400;

export const BEACH_ZONE = { x: 3440, y: 200, w: 340, h: 1960 };
export const SEA_SHORE_X = 3780;
export const PIER_RECT = { x: 3730, y: 1120, w: 310, h: 120 };
export const RAILWAY_Y = 3095;

export interface RoadRect {
  x: number;
  y: number;
  w: number;
  h: number;
  orientation: 'h' | 'v';
  label?: string;
  lanes?: number;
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
    | 'station';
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
  { id: 'bridge_north', name: 'Jembatan Cimanuk Utara', x: 2300, y: 780, w: 360, h: 120 },
  { id: 'bridge_main', name: 'Jembatan Cimanuk Utama', x: 2260, y: 1140, w: 380, h: 128 },
  { id: 'bridge_south', name: 'Jembatan Karangsong Baru', x: 2320, y: 1710, w: 380, h: 120 },
];

export const ROADS: RoadRect[] = [
  { x: 180, y: 420, w: 2150, h: 96, orientation: 'h', label: 'Jl. DI Panjaitan', lanes: 2 },
  { x: 180, y: 790, w: 3256, h: 100, orientation: 'h', label: 'Jl. Letjen MT Haryono', lanes: 2 },
  { x: 180, y: 1150, w: 3280, h: 108, orientation: 'h', label: 'Jl. Jenderal Sudirman · Karangsong', lanes: 2 },
  { x: 180, y: 1490, w: 2180, h: 96, orientation: 'h', label: 'Jl. Gatot Subroto', lanes: 2 },
  { x: 180, y: 1720, w: 3256, h: 96, orientation: 'h', label: 'Jl. Olahraga / Jl. Golf', lanes: 2 },
  { x: 180, y: 2080, w: 2240, h: 110, orientation: 'h', label: 'Jl. Soekarno Hatta', lanes: 2 },
  { x: 340, y: 2490, w: 1866, h: 98, orientation: 'h', label: 'Jl. Raya Jatibarang', lanes: 2 },
  { x: 770, y: 2840, w: 1436, h: 102, orientation: 'h', label: 'Jl. Stasiun Jatibarang', lanes: 2 },

  { x: 340, y: 260, w: 96, h: 2328, orientation: 'v', label: 'Jl. Pantura Barat', lanes: 2 },
  { x: 770, y: 260, w: 104, h: 2682, orientation: 'v', label: 'Jl. RA Kartini', lanes: 2 },
  { x: 1180, y: 260, w: 96, h: 2682, orientation: 'v', label: 'Jl. Ahmad Yani', lanes: 2 },
  { x: 1660, y: 260, w: 104, h: 2682, orientation: 'v', label: 'Jl. Golf Raya', lanes: 2 },
  { x: 2110, y: 260, w: 96, h: 2682, orientation: 'v', label: 'Jl. Cimanuk Barat', lanes: 2 },
  { x: 2740, y: 500, w: 96, h: 1580, orientation: 'v', label: 'Jl. Bantaran Timur', lanes: 2 },
  { x: 3340, y: 790, w: 96, h: 1026, orientation: 'v', label: 'Jl. Pantai Karangsong', lanes: 2 },
];

export const BUNDERAN_MANGGA = { x: 822, y: 1850, outerR: 120, innerR: 54 };

export const PARKS: ParkZone[] = [
  { x: 1300, y: 1272, w: 340, h: 200, label: 'Alun-Alun Puspa Wangi', hasFountain: true, color: '#2e633b' },
  { x: 2220, y: 910, w: 145, h: 220, label: 'Taman Cimanuk', color: '#2c6e49' },
  { x: 2220, y: 1280, w: 145, h: 200, label: 'Dermaga Cimanuk', color: '#34623f' },
  { x: 1810, y: 2220, w: 500, h: 230, label: 'Pelataran Islamic Centre', hasFountain: true, color: '#365b45' },
  { x: 470, y: 1860, w: 220, h: 190, label: 'Kebun Mangga Indramayu', color: '#285230' },
  { x: 1810, y: 540, w: 124, h: 112, label: 'Taman Kota Lama', color: '#2c5c38' },
  { x: 2870, y: 940, w: 420, h: 520, label: 'Hutan Mangrove Karangsong', color: '#235939' },
  { x: 1300, y: 2630, w: 330, h: 180, label: 'Taman Stasiun Jatibarang', color: '#2c613b' },
];

export const BUILDINGS: BuildingRect[] = [
  // === 7 ASN AGENCIES (Authentic Indramayu architectural colors & facade textures) ===
  { id: 'b_pemda', name: 'Pemda Indramayu / Pendopo', shortLabel: 'PEMDA & PENDOPO', x: 1320, y: 915, w: 300, h: 180, height: 118, roofColor: '#9a3412', wallColor: '#f5f2eb', kind: 'pendopo', agencyId: 'pemda', hasFlag: true, facadeImage: '/src/assets/images/facade_pendopo_indramayu_1798209039374.jpg' },
  { id: 'b_kejaksaan', name: 'Kejaksaan Negeri Indramayu', shortLabel: 'KEJAKSAAN NEGERI', x: 910, y: 945, w: 215, h: 150, height: 108, roofColor: '#1e293b', wallColor: '#e2e8f0', kind: 'agency', agencyId: 'kejaksaan', hasFlag: true },
  { id: 'b_pengadilan', name: 'Pengadilan Negeri Indramayu', shortLabel: 'PENGADILAN NEGERI', x: 1805, y: 1295, w: 260, h: 150, height: 116, roofColor: '#334155', wallColor: '#f5f0e6', kind: 'agency', agencyId: 'pengadilan', hasFlag: true, facadeImage: '/src/assets/images/facade_pengadilan_indramayu_1798209062866.jpg' },
  { id: 'b_bpn', name: 'ATR/BPN Indramayu', shortLabel: 'ATR / BPN', x: 1410, y: 1875, w: 210, h: 145, height: 98, roofColor: '#0c4a6e', wallColor: '#f1f5f9', kind: 'agency', agencyId: 'bpn', hasFlag: true },
  { id: 'b_kpu', name: 'KPU Kabupaten Indramayu', shortLabel: 'KPU INDRAMAYU', x: 945, y: 1875, w: 205, h: 145, height: 98, roofColor: '#7f1d1d', wallColor: '#faf7f2', kind: 'agency', agencyId: 'kpu', hasFlag: true },
  { id: 'b_kemenag', name: 'Kementerian Agama Indramayu', shortLabel: 'KEMENAG', x: 1810, y: 1875, w: 235, h: 145, height: 102, roofColor: '#065f46', wallColor: '#f8fafc', kind: 'agency', agencyId: 'kemenag', hasFlag: true },
  { id: 'b_sekolah', name: 'SMAN 1 Indramayu (Guru)', shortLabel: 'SMAN 1 · GURU', x: 1370, y: 2225, w: 280, h: 150, height: 98, roofColor: '#1e3a8a', wallColor: '#f1f5f9', kind: 'school', agencyId: 'guru', hasFlag: true },

  // === COMMERCIAL: MALL, SWALAYAN YOGYA & SURYA, CAFE, SHOWROOM ===
  { id: 'b_mall', name: 'Mall Indramayu', shortLabel: 'MALL INDRAMAYU', x: 1810, y: 925, w: 265, h: 170, height: 172, roofColor: '#92400e', wallColor: '#b45309', kind: 'mall', shopId: 'mall', facadeImage: '/src/assets/images/facade_mall_indramayu_1798209038786.jpg' },
  { id: 'b_yogya', name: 'Swalayan Yogya Indramayu', shortLabel: 'YOGYA SWALAYAN', x: 470, y: 925, w: 260, h: 145, height: 120, roofColor: '#15803d', wallColor: '#dc2626', kind: 'swalayan', shopId: 'yogya', facadeImage: '/src/assets/images/facade_yogya_indramayu_1798209058498.jpg' },
  { id: 'b_surya', name: 'Toserba Surya Indramayu', shortLabel: 'SURYA TOSERBA', x: 915, y: 1605, w: 245, h: 95, height: 112, roofColor: '#ea580c', wallColor: '#facc15', kind: 'swalayan', shopId: 'surya', facadeImage: '/src/assets/images/facade_surya_indramayu_1798209062296.jpg' },
  { id: 'b_cafe', name: 'Cafe Kopi Cimanuk', shortLabel: 'CAFE CIMANUK', x: 2235, y: 1300, w: 120, h: 105, height: 74, roofColor: '#78350f', wallColor: '#fde68a', kind: 'cafe', shopId: 'cafe' },
  { id: 'b_showroom', name: 'Showroom Motor & Mobil Indramayu', shortLabel: 'SHOWROOM OTOMOTIF', x: 475, y: 2225, w: 255, h: 150, height: 108, roofColor: '#0f172a', wallColor: '#0284c7', kind: 'showroom', shopId: 'showroom' },

  // === MINIMARKET (ALFAMART, INDOMARET, VANTIARA) & SPORT CENTER ===
  { id: 'b_alfamart', name: 'Alfamart Sudirman', shortLabel: 'ALFAMART', x: 194, y: 1066, w: 124, h: 66, height: 60, roofColor: '#dc2626', wallColor: '#f8fafc', kind: 'minimarket', shopId: 'alfamart' },
  { id: 'b_indomaret', name: 'Indomaret Margadadi', shortLabel: 'INDOMARET', x: 1952, y: 554, w: 122, h: 78, height: 62, roofColor: '#1d4ed8', wallColor: '#f8fafc', kind: 'minimarket', shopId: 'indomaret' },
  { id: 'b_vantiara', name: 'Vantiara Mart Indramayu', shortLabel: 'VANTIARA', x: 194, y: 1848, w: 124, h: 74, height: 62, roofColor: '#0f766e', wallColor: '#f8fafc', kind: 'minimarket', shopId: 'vantiara' },
  { id: 'b_sport_center', name: 'Sport Center Indramayu (GOR)', shortLabel: 'SPORT CENTER', x: 1295, y: 112, w: 345, h: 138, height: 68, roofColor: '#0284c7', wallColor: '#e2e8f0', kind: 'sport_center' },

  // === ICONIC LANDMARKS ===
  { id: 'b_masjid_agung', name: 'Masjid Agung Indramayu', shortLabel: 'MASJID AGUNG', x: 935, y: 1290, w: 195, h: 165, height: 112, roofColor: '#15803d', wallColor: '#f8fafc', kind: 'mosque' },
  { id: 'b_islamic_centre', name: 'Islamic Centre Syekh Abdul Manan', shortLabel: 'ISLAMIC CENTRE', x: 1910, y: 2245, w: 300, h: 175, height: 128, roofColor: '#059669', wallColor: '#f8fafc', kind: 'mosque', facadeImage: '/src/assets/images/facade_islamic_indramayu_1798209039859.jpg' },
  { id: 'b_pasar', name: 'Pasar Baru Indramayu', shortLabel: 'PASAR BARU', x: 475, y: 1285, w: 255, h: 170, height: 78, roofColor: '#9a3412', wallColor: '#e5ddd5', kind: 'landmark' },

  // === RUMAH PRIBADI & TEMPAT KOST BERBAYAR ===
  { id: 'b_rumah_indramayu', name: 'Rumah Pribadi Margadadi', shortLabel: 'RUMAH INDRAMAYU', x: 1815, y: 668, w: 130, h: 86, height: 74, roofColor: '#0369a1', wallColor: '#f8fafc', kind: 'house', housingId: 'rumah_indramayu' },
  { id: 'b_kost_vip', name: 'Kost Eksklusif Kartini', shortLabel: 'KOST EKSKLUSIF', x: 472, y: 672, w: 150, h: 86, height: 96, roofColor: '#6d28d9', wallColor: '#f1f5f9', kind: 'house', housingId: 'kost_vip' },
  { id: 'b_kost_kipas', name: 'Kost Melati Kipas', shortLabel: 'KOST MELATI', x: 605, y: 1608, w: 132, h: 86, height: 68, roofColor: '#047857', wallColor: '#ecfdf5', kind: 'house', housingId: 'kost_kipas' },
  { id: 'b_kost_ac', name: 'Kost Cimanuk AC', shortLabel: 'KOST CIMANUK AC', x: 1320, y: 1610, w: 145, h: 86, height: 84, roofColor: '#b45309', wallColor: '#fef3c7', kind: 'house', housingId: 'kost_ac' },

  // === PERUMAHAN KARTINI RESIDENCE & MARGADADI ===
  { id: 'h3', name: 'Perumahan Kartini Blok A1', x: 470, y: 548, w: 120, h: 96, height: 70, roofColor: '#854d0e', wallColor: '#e6dfd3', kind: 'house' },
  { id: 'h4', name: 'Perumahan Kartini Blok A2', x: 612, y: 548, w: 122, h: 96, height: 66, roofColor: '#9a3412', wallColor: '#dfd7c8', kind: 'house' },
  { id: 'h4b', name: 'Perumahan Kartini Blok B1', x: 642, y: 672, w: 94, h: 86, height: 68, roofColor: '#7c2d12', wallColor: '#ede9fe', kind: 'house' },
  { id: 'h5', name: 'Komplek Kota Tua', x: 910, y: 545, w: 220, h: 110, height: 92, roofColor: '#78350f', wallColor: '#e5ded2', kind: 'house' },
  { id: 'h5b', name: 'Rumah Warga Sudirman Utara', x: 915, y: 678, w: 100, h: 82, height: 64, roofColor: '#92400e', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'h5c', name: 'Rumah Warga Sudirman Utara', x: 1032, y: 678, w: 100, h: 82, height: 68, roofColor: '#334155', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'h6', name: 'Gedung Arsip Lama', x: 1330, y: 545, w: 280, h: 115, height: 95, roofColor: '#57534e', wallColor: '#d6d3d1', kind: 'landmark' },
  { id: 'h6b', name: 'Perumahan Margadadi Barat', x: 1330, y: 678, w: 130, h: 82, height: 66, roofColor: '#0f766e', wallColor: '#f1f5f9', kind: 'house' },
  { id: 'h6c', name: 'Perumahan Margadadi Barat', x: 1480, y: 678, w: 130, h: 82, height: 70, roofColor: '#9a3412', wallColor: '#fef3c7', kind: 'house' },
  { id: 'h_mg_1', name: 'Perumahan Margadadi Timur', x: 1962, y: 668, w: 112, h: 86, height: 70, roofColor: '#7c2d12', wallColor: '#f5f2eb', kind: 'house' },

  // === CLUSTER PANJAITAN UTARA ===
  { id: 'hp_1', name: 'Cluster Panjaitan 1', x: 472, y: 282, w: 115, h: 98, height: 64, roofColor: '#9a3412', wallColor: '#e7e0d2', kind: 'house' },
  { id: 'hp_2', name: 'Cluster Panjaitan 2', x: 608, y: 282, w: 115, h: 98, height: 68, roofColor: '#1e3a8a', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'hp_3', name: 'Cluster Panjaitan 3', x: 912, y: 282, w: 115, h: 98, height: 66, roofColor: '#047857', wallColor: '#f1f5f9', kind: 'house' },
  { id: 'hp_4', name: 'Cluster Panjaitan 4', x: 1048, y: 282, w: 110, h: 98, height: 62, roofColor: '#78350f', wallColor: '#fef3c7', kind: 'house' },
  { id: 'hp_5', name: 'Cluster Panjaitan 5', x: 1320, y: 282, w: 125, h: 98, height: 68, roofColor: '#854d0e', wallColor: '#e5ddd5', kind: 'house' },
  { id: 'hp_6', name: 'Cluster Panjaitan 6', x: 1468, y: 282, w: 125, h: 98, height: 64, roofColor: '#334155', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'hp_7', name: 'Cluster Panjaitan 7', x: 1810, y: 282, w: 120, h: 98, height: 66, roofColor: '#991b1b', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'hp_8', name: 'Cluster Panjaitan 8', x: 1952, y: 282, w: 120, h: 98, height: 70, roofColor: '#0c4a6e', wallColor: '#dbeafe', kind: 'house' },

  // === PERUMAHAN PANTURA BARAT ===
  { id: 'hw_1', name: 'Rumah Warga Pantura 1', x: 155, y: 550, w: 135, h: 95, height: 62, roofColor: '#9a3412', wallColor: '#e6dfd3', kind: 'house' },
  { id: 'hw_2', name: 'Rumah Warga Pantura 2', x: 155, y: 665, w: 135, h: 95, height: 66, roofColor: '#0f766e', wallColor: '#f1f5f9', kind: 'house' },
  { id: 'hw_3', name: 'Rumah Warga Pantura 3', x: 155, y: 940, w: 135, h: 110, height: 64, roofColor: '#7c2d12', wallColor: '#e5ddd5', kind: 'house' },
  { id: 'hw_4', name: 'Rumah Warga Pantura 4', x: 155, y: 1295, w: 135, h: 110, height: 68, roofColor: '#475569', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'hw_5', name: 'Rumah Warga Pantura 5', x: 155, y: 1595, w: 135, h: 95, height: 64, roofColor: '#854d0e', wallColor: '#fef3c7', kind: 'house' },

  // === PERUMAHAN PEKANDANGAN & TENGAH ===
  { id: 'h7', name: 'Ruko Kartini Selatan', x: 470, y: 1610, w: 115, h: 85, height: 76, roofColor: '#6b7280', wallColor: '#d1d5db', kind: 'shop' },
  { id: 'h9', name: 'Kantor BPS', x: 1500, y: 1610, w: 135, h: 85, height: 84, roofColor: '#1e3a8a', wallColor: '#dbeafe', kind: 'landmark' },
  { id: 'h10', name: 'Ruko Olahraga', x: 1815, y: 1610, w: 245, h: 85, height: 80, roofColor: '#475569', wallColor: '#e2e8f0', kind: 'shop' },
  { id: 'hs_1', name: 'Perumahan Pekandangan 1', x: 910, y: 2230, w: 118, h: 105, height: 66, roofColor: '#9a3412', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'hs_2', name: 'Perumahan Pekandangan 2', x: 1046, y: 2230, w: 118, h: 105, height: 68, roofColor: '#047857', wallColor: '#ecfdf5', kind: 'house' },
  { id: 'hs_3', name: 'Perumahan Pekandangan 3', x: 1185, y: 2230, w: 120, h: 105, height: 64, roofColor: '#7c2d12', wallColor: '#e7e0d2', kind: 'house' },

  // === KAMPUNG BANTARAN TIMUR ===
  { id: 'h12', name: 'Perkampungan Timur 1', x: 2880, y: 610, w: 140, h: 105, height: 64, roofColor: '#9a3412', wallColor: '#e7e0d2', kind: 'house' },
  { id: 'he_1', name: 'Perkampungan Timur 2', x: 2880, y: 740, w: 140, h: 100, height: 62, roofColor: '#854d0e', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'h13', name: 'Pos Wisata Cimanuk', x: 2880, y: 1510, w: 150, h: 115, height: 72, roofColor: '#0f766e', wallColor: '#e2e8f0', kind: 'shop' },
  { id: 'he_2', name: 'Rumah Pesisir Timur 1', x: 2880, y: 1650, w: 145, h: 98, height: 64, roofColor: '#78350f', wallColor: '#e5ddd5', kind: 'house' },
  { id: 'he_3', name: 'Rumah Pesisir Timur 2', x: 2880, y: 1850, w: 145, h: 105, height: 66, roofColor: '#1e3a8a', wallColor: '#e2e8f0', kind: 'house' },

  // === PANTAI KARANGSONG (EAST EXPANSION) ===
  { id: 'b_warung_karangsong', name: 'Warung Ikan Bakar Karangsong', shortLabel: 'SEAFOOD KARANGSONG', x: 3480, y: 970, w: 155, h: 115, height: 70, roofColor: '#9a3412', wallColor: '#fef3c7', kind: 'cafe', shopId: 'cafe' },
  { id: 'b_pos_karangsong', name: 'Pusat Wisata Pantai Karangsong', shortLabel: 'PANTAI KARANGSONG', x: 3480, y: 1295, w: 145, h: 105, height: 68, roofColor: '#0284c7', wallColor: '#f8fafc', kind: 'landmark' },
  { id: 'b_nelayan_1', name: 'Rumah Nelayan Karangsong 1', x: 3110, y: 580, w: 165, h: 105, height: 64, roofColor: '#0f766e', wallColor: '#f1f5f9', kind: 'house' },
  { id: 'b_nelayan_2', name: 'Rumah Nelayan Karangsong 2', x: 3110, y: 1530, w: 165, h: 115, height: 64, roofColor: '#b45309', wallColor: '#fef3c7', kind: 'house' },

  // === STASIUN JATIBARANG (SOUTH EXPANSION) ===
  { id: 'b_stasiun_jatibarang', name: 'Stasiun Kereta Api Jatibarang', shortLabel: 'STASIUN JATIBARANG', x: 1320, y: 2960, w: 560, h: 104, height: 96, roofColor: '#ea580c', wallColor: '#f8f5ef', kind: 'station' },
  { id: 'b_alfa_stasiun', name: 'Alfamart Stasiun Jatibarang', shortLabel: 'ALFAMART JTB', x: 920, y: 2960, w: 145, h: 78, height: 62, roofColor: '#dc2626', wallColor: '#f8fafc', kind: 'minimarket', shopId: 'alfamart' },
  { id: 'b_perum_jtb_1', name: 'Perumahan Jatibarang Blok A', x: 910, y: 2640, w: 120, h: 98, height: 66, roofColor: '#9a3412', wallColor: '#f5f0e6', kind: 'house' },
  { id: 'b_perum_jtb_2', name: 'Perumahan Jatibarang Blok B', x: 1045, y: 2640, w: 120, h: 98, height: 68, roofColor: '#0369a1', wallColor: '#e2e8f0', kind: 'house' },
  { id: 'b_perum_jtb_3', name: 'Ruko Stasiun Jatibarang', x: 1810, y: 2650, w: 230, h: 100, height: 78, roofColor: '#475569', wallColor: '#e2e8f0', kind: 'shop' },
  { id: 'b_gudang_jtb', name: 'Gudang Kargo Jatibarang', x: 1930, y: 2960, w: 155, h: 96, height: 82, roofColor: '#334155', wallColor: '#cbd5e1', kind: 'landmark' },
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
  { id: 'ip_vantiara', shopId: 'vantiara', name: 'Vantiara Mart', subtitle: 'Jus mangga, nasi bento & kebutuhan harian', x: 330, y: 1886, color: '#14b8a6' },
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
  { id: 'rs_6', kind: 'direction', x: 1640, y: 266, angle: Math.PI / 2, label: 'SPORT CENTER' },
  { id: 'rs_7', kind: 'direction', x: 960, y: 1830, angle: 0, label: 'BUNDERAN MANGGA' },
  { id: 'rs_8', kind: 'stop', x: 320, y: 1135, angle: 0 },
  { id: 'rs_9', kind: 'speed40', x: 1784, y: 774, angle: Math.PI },
  { id: 'rs_10', kind: 'warning', x: 454, y: 1828, angle: Math.PI / 2 },
  { id: 'rs_11', kind: 'direction', x: 1848, y: 2206, angle: 0, label: 'ISLAMIC CENTRE' },
  { id: 'rs_12', kind: 'stop', x: 2092, y: 774, angle: Math.PI / 2 },
  { id: 'rs_13', kind: 'direction', x: 3120, y: 1128, angle: 0, label: 'PANTAI KARANGSONG' },
  { id: 'rs_14', kind: 'direction', x: 1295, y: 2472, angle: 0, label: 'STASIUN JATIBARANG' },
];

export const TREES: TreeSpot[] = [
  { x: 1320, y: 1292, r: 22, hasMangoes: true },
  { x: 1620, y: 1292, r: 20, hasMangoes: true },
  { x: 1320, y: 1452, r: 20, hasMangoes: false },
  { x: 1620, y: 1452, r: 22, hasMangoes: true },
  { x: 520, y: 1900, r: 28, hasMangoes: true },
  { x: 585, y: 1925, r: 24, hasMangoes: true },
  { x: 645, y: 1895, r: 26, hasMangoes: true },
  { x: 540, y: 1990, r: 25, hasMangoes: true },
  { x: 625, y: 2005, r: 27, hasMangoes: true },
  { x: 2255, y: 945, r: 22, hasMangoes: true },
  { x: 2260, y: 1020, r: 19, hasMangoes: false },
  { x: 2258, y: 1090, r: 21, hasMangoes: true },
  { x: 1860, y: 590, r: 26, hasMangoes: true },
  { x: 1890, y: 618, r: 21, hasMangoes: false },
  { x: 1890, y: 695, r: 25, hasMangoes: true },
  { x: 2005, y: 700, r: 23, hasMangoes: true },
  { x: 1295, y: 750, r: 19, hasMangoes: true },
  { x: 1430, y: 750, r: 18, hasMangoes: false },
  { x: 1580, y: 750, r: 20, hasMangoes: true },
  { x: 960, y: 750, r: 19, hasMangoes: true },
  { x: 1095, y: 750, r: 18, hasMangoes: false },
  { x: 1850, y: 2250, r: 22, hasMangoes: true },
  { x: 2265, y: 2255, r: 24, hasMangoes: true },
  { x: 2910, y: 980, r: 28, hasMangoes: false },
  { x: 2990, y: 1030, r: 30, hasMangoes: false },
  { x: 2920, y: 1120, r: 26, hasMangoes: false },
  { x: 3015, y: 1210, r: 28, hasMangoes: false },
  { x: 2935, y: 1320, r: 27, hasMangoes: false },
  { x: 240, y: 600, r: 26, hasMangoes: true },
  { x: 255, y: 990, r: 24, hasMangoes: true },
  { x: 245, y: 1380, r: 25, hasMangoes: true },
  { x: 250, y: 1860, r: 27, hasMangoes: true },
  { x: 260, y: 2180, r: 25, hasMangoes: true },
  // Mangrove Karangsong & Stasiun Jatibarang shade trees
  { x: 3110, y: 980, r: 28, hasMangoes: false },
  { x: 3210, y: 1030, r: 26, hasMangoes: false },
  { x: 3140, y: 1320, r: 30, hasMangoes: false },
  { x: 3230, y: 1410, r: 27, hasMangoes: false },
  { x: 1345, y: 2670, r: 22, hasMangoes: true },
  { x: 1585, y: 2670, r: 24, hasMangoes: true },
  { x: 1345, y: 2780, r: 20, hasMangoes: false },
  { x: 1585, y: 2780, r: 22, hasMangoes: true },
];

// Living Indramayu NPCs!
export const CITY_NPCS: NpcSpawn[] = [
  // Pedagang
  { id: 'npc_ped_1', role: 'pedagang', name: 'Mang Darso · Mangga Gedong', x: 1365, y: 1280, angle: Math.PI / 2, color: '#f59e0b', quote: 'Mangga gedong gincu seger, Rp 15rb sekantong buat energi!', price: 15000 },
  { id: 'npc_ped_2', role: 'pedagang', name: 'Bi Tarsih · Nasi Lengko', x: 640, y: 1472, angle: -Math.PI / 2, color: '#ea580c', quote: 'Nasi lengko panas Pasar Baru, Rp 18rb langsung kenyang!', price: 18000 },
  { id: 'npc_ped_3', role: 'pedagang', name: 'Kang Udin · Es Cendol', x: 540, y: 1108, angle: Math.PI / 2, color: '#16a34a', quote: 'Es cendol depan Yogya, Rp 12rb bikin adem dinas siang!', price: 12000 },
  { id: 'npc_ped_4', role: 'pedagang', name: 'Teh Nia · Tahu Gejrot', x: 1865, y: 1114, angle: Math.PI / 2, color: '#dc2626', quote: 'Tahu gejrot pedes depan Mall Indramayu, Rp 10rb aja!', price: 10000 },

  // Pengamen
  { id: 'npc_ngm_1', role: 'pengamen', name: 'Rendi · Pengamen Bunderan', x: 938, y: 1848, angle: Math.PI, color: '#0284c7', quote: 'Bantu receh buat lagu pantura ya Pak/Bu ASN (+Rebel 20)', price: 10000 },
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

export const INITIAL_VEHICLES: InitialVehicleSpawn[] = [
  { id: 'v_pemda_1', kind: 'fortuner', label: 'Toyota Fortuner Pemda', x: 1420, y: 1118, angle: 0, color: '#0f172a', isOfficial: true, agency: 'pemda' },
  { id: 'v_pemda_2', kind: 'motor_dinas', label: 'Honda Beat Pemda', x: 1555, y: 1118, angle: Math.PI, color: '#0284c7', isOfficial: true, agency: 'pemda' },
  { id: 'v_kejari_1', kind: 'avanza', label: 'Toyota Avanza Kejari', x: 1015, y: 1122, angle: 0, color: '#14532d', isOfficial: true, agency: 'kejaksaan' },
  { id: 'v_kejari_2', kind: 'motor_sport', label: 'Yamaha NMAX Kejari', x: 940, y: 1122, angle: 0, color: '#334155', isOfficial: true, agency: 'kejaksaan' },
  { id: 'v_pn_1', kind: 'byd', label: 'BYD Seal Dinas PN', x: 1900, y: 1468, angle: Math.PI, color: '#64748b', isOfficial: true, agency: 'pengadilan' },
  { id: 'v_pn_2', kind: 'jazz', label: 'Honda Jazz RS', x: 2020, y: 1468, angle: Math.PI, color: '#dc2626', isOfficial: false },
  { id: 'v_bpn_1', kind: 'avanza', label: 'Toyota Avanza BPN', x: 1500, y: 1842, angle: 0, color: '#e2e8f0', isOfficial: true, agency: 'bpn' },
  { id: 'v_bpn_2', kind: 'motor_dinas', label: 'Honda Beat Survei', x: 1595, y: 1842, angle: 0, color: '#0369a1', isOfficial: true, agency: 'bpn' },
  { id: 'v_kpu_1', kind: 'operasional', label: 'Mobil Logistik KPU', x: 1040, y: 2050, angle: 0, color: '#dc2626', isOfficial: true, agency: 'kpu' },
  { id: 'v_kpu_2', kind: 'motor_dinas', label: 'Honda Beat KPU', x: 1140, y: 2050, angle: 0, color: '#b91c1c', isOfficial: true, agency: 'kpu' },
  { id: 'v_kemenag_1', kind: 'avanza', label: 'Toyota Avanza Kemenag', x: 1900, y: 1842, angle: Math.PI, color: '#065f46', isOfficial: true, agency: 'kemenag' },
  { id: 'v_kemenag_2', kind: 'motor_dinas', label: 'Honda Beat Kemenag', x: 2010, y: 1842, angle: Math.PI, color: '#059669', isOfficial: true, agency: 'kemenag' },
  { id: 'v_guru_1', kind: 'motor_sport', label: 'Yamaha NMAX Guru', x: 1430, y: 2198, angle: 0, color: '#334155', isOfficial: true, agency: 'guru' },
  { id: 'v_guru_2', kind: 'agya', label: 'Toyota Agya GR', x: 1565, y: 2198, angle: 0, color: '#eab308', isOfficial: false },
  { id: 'v_city_1', kind: 'angkot', label: 'Angkot Dermayu 01', x: 820, y: 1190, angle: 0, color: '#f59e0b', isOfficial: false },
  { id: 'v_city_2', kind: 'pickup', label: 'Pickup Mangga Gedong', x: 640, y: 1525, angle: 0, color: '#0284c7', isOfficial: false },
  { id: 'v_city_3', kind: 'byd', label: 'BYD Seal Mall', x: 2045, y: 1118, angle: 0, color: '#64748b', isOfficial: false },
  { id: 'v_city_4', kind: 'angkot', label: 'Angkot Dermayu 02', x: 1980, y: 2125, angle: Math.PI, color: '#eab308', isOfficial: false },
];

export const LANDMARK_LABELS: MapLandmarkLabel[] = [
  { name: 'Bunderan Mangga', x: 822, y: 1850, sub: 'Simpang Lima' },
  { name: 'Alun-Alun', x: 1470, y: 1372, sub: 'Puspa Wangi' },
  { name: 'Taman Cimanuk', x: 2292, y: 1018 },
  { name: 'Islamic Centre', x: 2060, y: 2335 },
  { name: 'Sungai Cimanuk', x: 2490, y: 1590 },
  { name: 'Pasar Baru', x: 602, y: 1370 },
  { name: 'Mall Indramayu', x: 1945, y: 1000 },
  { name: 'Yogya', x: 600, y: 995 },
  { name: 'Surya', x: 1038, y: 1650 },
  { name: 'Showroom', x: 602, y: 2300 },
  { name: 'Sport Center', x: 1468, y: 180, sub: 'GOR Indramayu' },
  { name: 'Alfamart', x: 256, y: 1098 },
  { name: 'Indomaret', x: 2013, y: 592 },
  { name: 'Vantiara', x: 256, y: 1885 },
  { name: 'Pantai Karangsong', x: 3640, y: 1190, sub: 'Dermaga & Mangrove' },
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
  if (Math.hypot(x - BUNDERAN_MANGGA.x, y - BUNDERAN_MANGGA.y) < 210) return 'Bunderan Mangga · Simpang Lima';
  if (Math.hypot(x - 1945, y - 1010) < 210) return 'Mall Indramayu · Pusat Kota';
  if (Math.hypot(x - 600, y - 1000) < 200) return 'Swalayan Yogya · Jl. Sudirman';
  if (Math.hypot(x - 1038, y - 1650) < 160) return 'Toserba Surya · Jl. Ahmad Yani';
  if (Math.hypot(x - 2290, y - 1350) < 140) return 'Cafe Kopi Cimanuk';
  if (Math.hypot(x - 605, y - 2290) < 200) return 'Showroom Otomotif Indramayu';
  if (x > 1790 && y > 2060) return 'Islamic Centre · Jl. Soekarno Hatta';
  if (x < 1260 && y > 1860) return 'Pekandangan · Jl. Soekarno Hatta';
  if (x >= 1260 && x <= 1790 && y > 2060) return 'Kawasan Pendidikan · SMAN 1';
  if (x >= 1320 && x <= 1740 && y >= 1700 && y <= 2060) return 'Karanganyar · Jl. Golf';
  if (x > 1740 && y >= 1700 && y <= 2060) return 'Karanganyar · Jl. Olahraga';
  if (x > 1740 && y >= 1250 && y < 1700) return 'Jl. Gatot Subroto';
  if (x >= 1250 && x <= 1700 && y >= 870 && y < 1510) return 'Pusat Kota · Alun-Alun & Pendopo';
  if (x < 1250 && y >= 870 && y < 1260) return 'Jl. Jenderal Sudirman';
  if (x > 1750 && y >= 520 && y < 860) return 'Perumahan Margadadi';
  if (x < 800 && y >= 520 && y < 860) return 'Kartini Residence';
  if (Math.hypot(x - 1468, y - 180) < 220) return 'Sport Center Indramayu (GOR)';
  if (Math.hypot(x - 256, y - 1098) < 120) return 'Alfamart · Jl. Sudirman';
  if (Math.hypot(x - 2013, y - 592) < 130) return 'Indomaret · Margadadi';
  if (Math.hypot(x - 256, y - 1885) < 120) return 'Vantiara Mart · Pantura';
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
