import * as THREE from 'three';
import {
  AGENCY_MAP,
  AGENCY_UNIFORMS,
  resolveAppearance,
  type AgencyId,
  type Gender,
  type UniformStyle,
} from '../shared/types';
import {
  createCharacterLabelSprite,
  createLowPolyCharacterRig,
  type LowPolyCharacterRig,
} from './characterRig3d';

export type WorkplaceInteriorId = AgencyId | 'bank';

export interface OfficeCoworkerDef {
  id: string;
  workplaceId: WorkplaceInteriorId;
  workplaceName: string;
  name: string;
  role: string;
  gender: Gender;
  hijab: boolean;
  quote: string;
  x: number;
  z: number;
  patrolDist?: number;
  deskWorking?: boolean;
  faceAngle: number;
  accentColor: string;
}

export const OFFICE_INTERIOR_ORIGIN = new THREE.Vector3(148, -64, 0);
export const OFFICE_HALF_W = 13.5;
export const OFFICE_HALF_D = 10.5;
export const OFFICE_EXIT_POS = { x: 0, z: 9.2 };
export const OFFICE_SPAWN_POS = { x: 0, z: 4.8, angle: -Math.PI / 2 };
export const OFFICE_ATTENDANCE_POS = { x: -10.8, z: 5.0 };
export const OFFICE_BANK_TELLER_POS = { x: 0, z: -2.4 };

interface WorkplacePreset {
  title: string;
  subtitle: string;
  accent: string;
  secondary: string;
  wallTint: string;
  uniformStyle: UniformStyle;
  shirtColor: string;
  pantsColor: string;
  staff: Array<{
    name: string;
    role: string;
    gender: Gender;
    hijab: boolean;
    quote: string;
  }>;
}

const WORKPLACE_PRESETS: Record<WorkplaceInteriorId, WorkplacePreset> = {
  pemda: {
    title: 'PEMERINTAH DAERAH INDRAMAYU',
    subtitle: 'Sekretariat Daerah · Pendopo & Ruang Kerja ASN',
    accent: '#d97706',
    secondary: '#92400e',
    wallTint: '#f8f5ee',
    uniformStyle: 'khaki',
    shirtColor: AGENCY_UNIFORMS.pemda.shirt,
    pantsColor: AGENCY_UNIFORMS.pemda.pants,
    staff: [
      { name: 'Bu Ratna', role: 'Resepsionis Setda', gender: 'female', hijab: true, quote: 'Selamat datang! Jangan lupa absen pagi di mesin dekat lobi ya.' },
      { name: 'Pak Hendri', role: 'Kasubag Umum', gender: 'male', hijab: false, quote: 'Disposisi bupati hari ini cukup padat, cek papan misi kalau sudah siap.' },
      { name: 'Mba Nadia', role: 'Staf Keuangan', gender: 'female', hijab: true, quote: 'Slip gaji keluar otomatis setelah 3 hari kerja selesai!' },
      { name: 'Mas Arif', role: 'Analis Kebijakan', gender: 'male', hijab: false, quote: 'Taman Cimanuk perlu dipantau saat sore nanti kalau hujan turun.' },
      { name: 'Teh Maya', role: 'Arsiparis Daerah', gender: 'female', hijab: false, quote: 'Kalau butuh tukar barang atau patungan makan siang, bilang aja!' },
    ],
  },
  kejaksaan: {
    title: 'KEJAKSAAN NEGERI INDRAMAYU',
    subtitle: 'Ruang Jaksa & Administrasi Perkara',
    accent: '#15803d',
    secondary: '#14532d',
    wallTint: '#f2f6f3',
    uniformStyle: 'khaki',
    shirtColor: AGENCY_UNIFORMS.kejaksaan.shirt,
    pantsColor: AGENCY_UNIFORMS.kejaksaan.pants,
    staff: [
      { name: 'Bu Sinta', role: 'PTSP Kejari', gender: 'female', hijab: true, quote: 'Silakan absen masuk dulu sebelum membawa berkas perkara ke PN.' },
      { name: 'Pak Yoga', role: 'Jaksa Fungsional', gender: 'male', hijab: false, quote: 'Berkas P-21 sudah siap dikawal ke Pengadilan Negeri.' },
      { name: 'Mba Dini', role: 'Staf Intelijen', gender: 'female', hijab: true, quote: 'Tim sedang memantau distribusi sembako di sekitar Pasar Baru.' },
      { name: 'Mas Gilang', role: 'Petugas Barang Bukti', gender: 'male', hijab: false, quote: 'Mau tukar perlengkapan lapangan? Langsung ajak ngobrol aja.' },
      { name: 'Pak Ridwan', role: 'Kasubag Pembinaan', gender: 'male', hijab: false, quote: 'Tetap jaga integritas dan disiplin jam kerja ASN Kejari!' },
    ],
  },
  pengadilan: {
    title: 'PENGADILAN NEGERI INDRAMAYU',
    subtitle: 'PTSP, Kepaniteraan & Ruang Kerja',
    accent: '#991b1b',
    secondary: '#1e3a8a',
    wallTint: '#f4f6fa',
    uniformStyle: 'khaki',
    shirtColor: AGENCY_UNIFORMS.pengadilan.shirt,
    pantsColor: AGENCY_UNIFORMS.pengadilan.pants,
    staff: [
      { name: 'Mba Tika', role: 'Petugas PTSP PN', gender: 'female', hijab: true, quote: 'Selamat bertugas di PN Indramayu. Mesin absen ada di kiri lobi.' },
      { name: 'Pak Bambang', role: 'Panitera Muda', gender: 'male', hijab: false, quote: 'Surat relaas panggilan sidang harus diantar tepat waktu.' },
      { name: 'Bu Lilis', role: 'Juru Sita', gender: 'female', hijab: true, quote: 'Koordinasi batas tanah dengan ATR/BPN berjalan lancar hari ini.' },
      { name: 'Mas Wahyu', role: 'Staf IT SIPP', gender: 'male', hijab: false, quote: 'Server perkara sudah online semua. Butuh kopi? Bisa patungan!' },
      { name: 'Pak Darma', role: 'Hakim Pengawas', gender: 'male', hijab: false, quote: 'Layanan publik transparan tanpa pungli adalah prioritas kita.' },
    ],
  },
  bpn: {
    title: 'KANTOR ATR / BPN INDRAMAYU',
    subtitle: 'Ruang Layanan Pertanahan & Pemetaan',
    accent: '#0369a1',
    secondary: '#0c4a6e',
    wallTint: '#f2f7fb',
    uniformStyle: 'putih_hitam',
    shirtColor: AGENCY_UNIFORMS.bpn.shirt,
    pantsColor: AGENCY_UNIFORMS.bpn.pants,
    staff: [
      { name: 'Mba Vivi', role: 'Loket Pertanahan', gender: 'female', hijab: true, quote: 'Halo rekan! Mesin absensi sudah aktif di samping resepsionis.' },
      { name: 'Mas Adi', role: 'Petugas Ukur', gender: 'male', hijab: false, quote: 'Patok bidang tanah di Cimanuk Timur perlu dicek sore ini.' },
      { name: 'Bu Wulan', role: 'Analis PTSL', gender: 'female', hijab: true, quote: 'Sertifikat elektronik warga sudah siap dibagikan di Alun-Alun.' },
      { name: 'Pak Fajar', role: 'Kasi Survei', gender: 'male', hijab: false, quote: 'Selalu bawa perlengkapan ukur saat turun ke lapangan.' },
      { name: 'Teh Rini', role: 'Arsip Buku Tanah', gender: 'female', hijab: false, quote: 'Lagi senggang? Bisa ajak tukar barang di meja kerjaku.' },
    ],
  },
  kpu: {
    title: 'KPU KABUPATEN INDRAMAYU',
    subtitle: 'Ruang Sekretariat & Logistik Pemilu',
    accent: '#b91c1c',
    secondary: '#15233c',
    wallTint: '#f7f5f5',
    uniformStyle: 'khaki',
    shirtColor: AGENCY_UNIFORMS.kpu.shirt,
    pantsColor: AGENCY_UNIFORMS.kpu.pants,
    staff: [
      { name: 'Mba Farida', role: 'Resepsionis KPU', gender: 'female', hijab: true, quote: 'Selamat datang di KPU Indramayu! Jangan lupa tekan mesin absen.' },
      { name: 'Mas Danu', role: 'Operator Sidalih', gender: 'male', hijab: false, quote: 'Rekapitulasi data pemilih pemula di SMAN 1 berjalan mulus.' },
      { name: 'Pak Eko', role: 'Koordinator Logistik', gender: 'male', hijab: false, quote: 'Kotak suara simulasi siap didistribusikan ke Islamic Centre.' },
      { name: 'Bu Yanti', role: 'Divisi Sosialisasi', gender: 'female', hijab: true, quote: 'KPU Melayani! Semangat jaga demokrasi Kabupaten Indramayu.' },
      { name: 'Mas Riko', role: 'Staf Teknis', gender: 'male', hijab: false, quote: 'Mau patungan jajan atau tukar barang koleksi? Klik aja!' },
    ],
  },
  kemenag: {
    title: 'KEMENTERIAN AGAMA INDRAMAYU',
    subtitle: 'Layanan Keagamaan, Haji & Umrah',
    accent: '#047857',
    secondary: '#064e3b',
    wallTint: '#f3f8f6',
    uniformStyle: 'putih_hitam',
    shirtColor: AGENCY_UNIFORMS.kemenag.shirt,
    pantsColor: AGENCY_UNIFORMS.kemenag.pants,
    staff: [
      { name: 'Bu Hani', role: 'PTSP Kemenag', gender: 'female', hijab: true, quote: 'Assalamualaikum, silakan absen masuk di sudut lobi terlebih dulu.' },
      { name: 'Pak Ust. Lukman', role: 'Kasi Haji & Umrah', gender: 'male', hijab: false, quote: 'Panduan manasik perlu dikirim ke Islamic Centre siang ini.' },
      { name: 'Mba Zahra', role: 'Penyuluh Agama', gender: 'female', hijab: true, quote: 'Jadwal kajian di Masjid Agung sudah terverifikasi rapi.' },
      { name: 'Mas Ilham', role: 'Staf Sertifikasi Halal', gender: 'male', hijab: false, quote: 'Pelaku UMKM kopi di Cimanuk antusias ikut program halal.' },
      { name: 'Pak Karim', role: 'Bendahara', gender: 'male', hijab: false, quote: 'Jaga kejujuran, rezeki berkah dan gaji lancar tiap 3 hari kerja.' },
    ],
  },
  guru: {
    title: 'SMAN 1 INDRAMAYU · RUANG GURU',
    subtitle: 'Kantor Pendidik, Kurikulum & Tata Usaha',
    accent: '#4f46e5',
    secondary: '#1d4f91',
    wallTint: '#f4f5fb',
    uniformStyle: 'korpri',
    shirtColor: AGENCY_UNIFORMS.guru.shirt,
    pantsColor: AGENCY_UNIFORMS.guru.pants,
    staff: [
      { name: 'Bu Endah', role: 'Staff TU Sekolah', gender: 'female', hijab: true, quote: 'Selamat pagi Bapak/Ibu Guru! Mesin absen di sisi kiri pintu.' },
      { name: 'Pak Gunawan', role: 'Waka Kurikulum', gender: 'male', hijab: false, quote: 'Modul ujian semester sudah bisa diambil di posko Alun-Alun.' },
      { name: 'Bu Melati', role: 'Guru BK', gender: 'female', hijab: true, quote: 'Anak-anak OSIS senang diajak kunjungan literasi ke KPU.' },
      { name: 'Mas Reza', role: 'Pembina Pramuka', gender: 'male', hijab: false, quote: 'Spidol dan alat peraga bisa ditambah dari Toserba Surya.' },
      { name: 'Bu Kartika', role: 'Guru Matematika', gender: 'female', hijab: false, quote: 'Istirahat sebentar? Ajak ngobrol atau tukar camilan di sini!' },
    ],
  },
  bank: {
    title: 'BANK BRI · CABANG INDRAMAYU',
    subtitle: 'Layanan Teller, CS & Tabungan Digital',
    accent: '#003d79',
    secondary: '#f37021',
    wallTint: '#f0f5fb',
    uniformStyle: 'putih_hitam',
    shirtColor: '#003d79',
    pantsColor: '#1e293b',
    staff: [
      { name: 'Mba Ayu', role: 'Customer Service BRI', gender: 'female', hijab: true, quote: 'Selamat datang di Bank BRI Indramayu! Ada yang bisa kami bantu?' },
      { name: 'Mas Kevin', role: 'Teller Utama', gender: 'male', hijab: false, quote: 'Tekan [F] di loket depan untuk setor, tarik tunai, atau cek saldo.' },
      { name: 'Bu Citra', role: 'Relationship Manager', gender: 'female', hijab: true, quote: 'Menabung rutin membantu jaga dana darurat dari denda kota.' },
      { name: 'Pak Agung', role: 'Branch Manager', gender: 'male', hijab: false, quote: 'Layanan transaksi BRI online bebas antre sepanjang hari!' },
      { name: 'Satpam Dedi', role: 'Security BRI', gender: 'male', hijab: false, quote: 'Keamanan nasabah nomor satu. Butuh bantuan atau tukar item?' },
    ],
  },
};

export interface OfficeInteriorSystem {
  group: THREE.Group;
  getActiveWorkplace: () => WorkplaceInteriorId | null;
  configure: (workplaceId: WorkplaceInteriorId) => void;
  update: (dt: number, playerLocalX: number, playerLocalZ: number) => void;
  canWalkTo: (x: number, z: number, radius?: number) => boolean;
  findNearestCoworker: (x: number, z: number, maxDist?: number) => OfficeCoworkerDef | null;
  getCoworkerById: (id: string) => OfficeCoworkerDef | null;
  isNearAttendance: (x: number, z: number, maxDist?: number) => boolean;
  isNearBankTeller: (x: number, z: number, maxDist?: number) => boolean;
  isNearExit: (x: number, z: number, maxDist?: number) => boolean;
  dispose: () => void;
}

function createSignTex(title: string, sub: string, accent: string, bg: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 14, 128);
  ctx.fillRect(498, 0, 14, 128);
  ctx.fillRect(14, 114, 484, 14);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 48, 468);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(sub, 256, 86, 460);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 2;
  return tex;
}

export function createOfficeInterior(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): OfficeInteriorSystem {
  const group = new THREE.Group();
  group.position.copy(OFFICE_INTERIOR_ORIGIN);
  group.visible = false;

  const ownedGeos: THREE.BufferGeometry[] = [];
  const ownedMats: THREE.Material[] = [];
  const ownedTexs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTexs.push(t);
    return t;
  };

  // Reusable shared materials
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dde2e8',
      roughness: 0.38,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#eceff3',
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    })
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d97706',
      roughness: 0.48,
      metalness: 0.1,
      side: THREE.DoubleSide,
    })
  );
  const secondaryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#92400e',
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );
  const deskWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      roughness: 0.5,
      metalness: 0.05,
      side: THREE.DoubleSide,
    })
  );
  const metalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.35 })
  );
  const chairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65, metalness: 0.15 })
  );
  const cabinetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.45, metalness: 0.35 })
  );
  const monitorFrameMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4, metalness: 0.4 })
  );
  const monitorScreenMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const ceilLightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f8fafc' }));
  const plantPotMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 }));
  const plantLeafMat = trackMat(new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.72 }));

  const roomW = OFFICE_HALF_W * 2 + 1;
  const roomD = OFFICE_HALF_D * 2 + 1;
  const wallH = 6.2;

  // Floor, ceiling, perimeter walls
  const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  // Subtle tile accent runner leading from door to reception/workspace
  const runner = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 15.6)), accentMat);
  runner.rotation.x = -Math.PI / 2;
  runner.position.set(0, 0.014, 1.0);
  const runnerInner = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.8, 15.2)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.36, side: THREE.DoubleSide }))
  );
  runnerInner.rotation.x = -Math.PI / 2;
  runnerInner.position.set(0, 0.018, 1.0);
  group.add(runner, runnerInner);

  const ceil = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(roomW, roomD)), wallMat);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = wallH;
  group.add(ceil);

  // Emissive LED ceiling panels (zero dynamic PointLights for 60 FPS!)
  const ledGeo = trackGeo(new THREE.BoxGeometry(4.0, 0.08, 1.0));
  for (const lx of [-7.5, 0, 7.5]) {
    for (const lz of [-5.2, 0.5, 5.5]) {
      const led = new THREE.Mesh(ledGeo, ceilLightMat);
      led.position.set(lx, wallH - 0.08, lz);
      group.add(led);
    }
  }

  const nWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, wallH, 0.5)), wallMat);
  nWall.position.set(0, wallH / 2, -OFFICE_HALF_D - 0.25);
  const sWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, wallH, 0.5)), wallMat);
  sWall.position.set(0, wallH / 2, OFFICE_HALF_D + 0.25);
  const wWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, wallH, roomD)), wallMat);
  wWall.position.set(-OFFICE_HALF_W - 0.25, wallH / 2, 0);
  const eWall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, wallH, roomD)), wallMat);
  eWall.position.set(OFFICE_HALF_W + 0.25, wallH / 2, 0);
  group.add(nWall, sWall, wWall, eWall);

  // Wainscot accent band around perimeter
  const nBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(roomW, 1.0, 0.14)), secondaryMat);
  nBand.position.set(0, 0.5, -OFFICE_HALF_D + 0.06);
  const wBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.0, roomD)), secondaryMat);
  wBand.position.set(-OFFICE_HALF_W + 0.06, 0.5, 0);
  const eBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.0, roomD)), secondaryMat);
  eBand.position.set(OFFICE_HALF_W - 0.06, 0.5, 0);
  group.add(nBand, wBand, eBand);

  // Main dynamic header sign board behind reception/workspace
  const headerSignMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
  const headerSign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14.0, 2.3)), headerSignMat);
  headerSign.position.set(0, 4.5, -OFFICE_HALF_D + 0.12);
  group.add(headerSign);

  // Reception desk / Bank Teller main counter
  const receptionGroup = new THREE.Group();
  const rDesk = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.8, 1.05, 1.15)), deskWoodMat);
  rDesk.position.set(0, 0.525, -3.2);
  const rTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(7.0, 0.14, 1.32)), accentMat);
  rTop.position.set(0, 1.08, -3.2);
  const rMon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.44, 0.08)), monitorFrameMat);
  rMon.position.set(0.8, 1.38, -3.2);
  const rScr = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.6, 0.34)), monitorScreenMat);
  rScr.position.set(0.8, 1.38, -3.15);
  const rScrBack = rScr.clone();
  rScrBack.rotation.y = Math.PI;
  rScrBack.position.set(0.8, 1.38, -3.25);
  receptionGroup.add(rDesk, rTop, rMon, rScr, rScrBack);
  group.add(receptionGroup);

  // Bank Teller interaction ring (shown only inside Bank BRI)
  const bankTellerRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.24, 24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#f37021',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  bankTellerRing.rotation.x = -Math.PI / 2;
  bankTellerRing.position.set(OFFICE_BANK_TELLER_POS.x, 0.03, OFFICE_BANK_TELLER_POS.z + 0.8);
  group.add(bankTellerRing);

  // Lobby waiting chairs (east & west sides near entrance)
  const benchGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.48, 0.82));
  const benchBackGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.52, 0.14));
  for (const bx of [-7.6, 7.6]) {
    const seat = new THREE.Mesh(benchGeo, chairMat);
    seat.position.set(bx, 0.24, 5.4);
    const back = new THREE.Mesh(benchBackGeo, accentMat);
    back.position.set(bx, 0.64, 5.78);
    group.add(seat, back);
  }

  // Potted lobby plants
  const potGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.3, 0.66, 10));
  const leafGeo = trackGeo(new THREE.DodecahedronGeometry(0.68, 0));
  const plantCoords = [
    [-11.8, 8.2],
    [11.8, 8.2],
    [-11.8, -8.5],
    [11.8, -8.5],
    [-4.8, -3.2],
    [4.8, -3.2],
  ];
  for (const [px, pz] of plantCoords) {
    const pot = new THREE.Mesh(potGeo, plantPotMat);
    pot.position.set(px, 0.33, pz);
    const leaf = new THREE.Mesh(leafGeo, plantLeafMat);
    leaf.position.set(px, 1.15, pz);
    leaf.scale.set(0.95, 1.35, 0.95);
    group.add(pot, leaf);
  }

  // Main Workspace: 6 organized office desks with monitors & chairs (3 west wing, 3 east wing)
  const deskGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.78, 1.35));
  const chairSeatGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.48, 0.66));
  const chairTallGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.68, 0.12));
  const wsMonGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.42, 0.08));
  const wsScrGeo = trackGeo(new THREE.PlaneGeometry(0.58, 0.34));
  const wsPositions = [
    { x: -8.6, z: -6.4 },
    { x: -8.6, z: -2.2 },
    { x: -8.6, z: 1.5 },
    { x: 8.6, z: -6.4 },
    { x: 8.6, z: -2.2 },
    { x: 8.6, z: 1.5 },
  ];
  for (const p of wsPositions) {
    const desk = new THREE.Mesh(deskGeo, deskWoodMat);
    desk.position.set(p.x, 0.39, p.z);
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.66, 0.08, 1.4)), metalMat);
    trim.position.set(p.x, 0.79, p.z);
    const mon = new THREE.Mesh(wsMonGeo, monitorFrameMat);
    mon.position.set(p.x, 1.12, p.z - 0.3);
    const scr = new THREE.Mesh(wsScrGeo, monitorScreenMat);
    scr.position.set(p.x, 1.12, p.z - 0.25);
    const cSeat = new THREE.Mesh(chairSeatGeo, chairMat);
    cSeat.position.set(p.x, 0.24, p.z + 0.92);
    const cBack = new THREE.Mesh(chairTallGeo, chairMat);
    cBack.position.set(p.x, 0.62, p.z + 1.2);
    group.add(desk, trim, mon, scr, cSeat, cBack);
  }

  // Filing cabinets along back wall
  const cabGeo = trackGeo(new THREE.BoxGeometry(1.5, 2.2, 0.72));
  for (const cx of [-4.6, -2.8, 2.8, 4.6]) {
    const cab = new THREE.Mesh(cabGeo, cabinetMat);
    cab.position.set(cx, 1.1, -OFFICE_HALF_D + 0.52);
    group.add(cab);
  }

  // Mesin Absensi (Attendance Kiosk) — shown inside ASN agency offices
  const attendanceGroup = new THREE.Group();
  const kioskStand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.9, 1.55, 0.5)), metalMat);
  kioskStand.position.set(OFFICE_ATTENDANCE_POS.x, 0.775, OFFICE_ATTENDANCE_POS.z);
  const kioskScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.68, 0.52)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#10b981' }))
  );
  kioskScreen.position.set(OFFICE_ATTENDANCE_POS.x, 1.28, OFFICE_ATTENDANCE_POS.z + 0.26);
  const kioskSignTex = trackTex(createSignTex('MESIN ABSENSI', 'Tekan [F] Absen Masuk / Pulang', '#10b981', '#0f172a'));
  const kioskSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.6, 0.72)),
    trackMat(new THREE.MeshBasicMaterial({ map: kioskSignTex }))
  );
  kioskSign.position.set(OFFICE_ATTENDANCE_POS.x, 2.35, OFFICE_ATTENDANCE_POS.z);
  const kioskRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.72, 0.98, 20)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#10b981',
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    )
  );
  kioskRing.rotation.x = -Math.PI / 2;
  kioskRing.position.set(OFFICE_ATTENDANCE_POS.x, 0.03, OFFICE_ATTENDANCE_POS.z + 1.0);
  attendanceGroup.add(kioskStand, kioskScreen, kioskSign, kioskRing);
  group.add(attendanceGroup);

  // Exit door (south wall)
  const exitFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.8, 3.3, 0.3)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#059669', roughness: 0.45 }))
  );
  exitFrame.position.set(OFFICE_EXIT_POS.x, 1.65, OFFICE_HALF_D - 0.08);
  const exitSignTex = trackTex(createSignTex('KELUAR GEDUNG', 'Tekan [E] kembali ke Indramayu', '#10b981', '#0f172a'));
  const exitSign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.2, 1.05)),
    trackMat(new THREE.MeshBasicMaterial({ map: exitSignTex, side: THREE.DoubleSide }))
  );
  exitSign.rotation.y = Math.PI;
  exitSign.position.set(OFFICE_EXIT_POS.x, 3.85, OFFICE_HALF_D - 0.14);
  const exitPad = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.2, 1.5)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#10b981',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    )
  );
  exitPad.rotation.x = -Math.PI / 2;
  exitPad.position.set(OFFICE_EXIT_POS.x, 0.03, OFFICE_EXIT_POS.z - 0.2);
  group.add(exitFrame, exitSign, exitPad);

  // Cached per-workplace header sign textures and coworker rig sets
  const signTexCache = new Map<WorkplaceInteriorId, THREE.CanvasTexture>();
  const coworkerContainer = new THREE.Group();
  group.add(coworkerContainer);

  interface ActiveCoworker {
    def: OfficeCoworkerDef;
    rig: LowPolyCharacterRig;
    label: THREE.Sprite;
    homeX: number;
    homeZ: number;
    phase: number;
  }
  const activeCoworkers: ActiveCoworker[] = [];
  let activeWorkplace: WorkplaceInteriorId | null = null;

  const clearCoworkers = () => {
    for (const c of activeCoworkers) {
      c.rig.animator?.dispose();
      c.label.material.map?.dispose();
      c.label.material.dispose();
      coworkerContainer.remove(c.rig.group);
      coworkerContainer.remove(c.label);
    }
    activeCoworkers.length = 0;
  };

  const configure = (workplaceId: WorkplaceInteriorId) => {
    const preset = WORKPLACE_PRESETS[workplaceId] || WORKPLACE_PRESETS.pemda;
    activeWorkplace = workplaceId;

    // Update theme colors
    accentMat.color.set(preset.accent);
    secondaryMat.color.set(preset.secondary);
    wallMat.color.set(preset.wallTint);

    // Swap cached sign texture
    let tex = signTexCache.get(workplaceId);
    if (!tex) {
      tex = createSignTex(preset.title, preset.subtitle, preset.secondary, preset.accent);
      signTexCache.set(workplaceId, tex);
    }
    headerSignMat.map = tex;
    headerSignMat.needsUpdate = true;

    const isBank = workplaceId === 'bank';
    attendanceGroup.visible = !isBank;
    bankTellerRing.visible = isBank;

    // Rebuild 5 uniformed coworker NPCs matching the workplace
    clearCoworkers();
    const spots: Array<{ x: number; z: number; faceAngle: number; patrolDist?: number; deskWorking?: boolean }> = [
      { x: 0, z: -4.4, faceAngle: -Math.PI / 2 }, // Receptionist / Teller Utama
      { x: -8.6, z: -1.3, faceAngle: Math.PI / 2, deskWorking: true },
      { x: 8.6, z: -1.3, faceAngle: Math.PI / 2, deskWorking: true },
      { x: -4.2, z: 2.2, faceAngle: 0, patrolDist: 2.4 },
      { x: 4.2, z: 2.2, faceAngle: Math.PI, patrolDist: 2.4 },
    ];

    const agencyForAppearance: AgencyId = isBank ? 'pemda' : workplaceId;
    const wpName = isBank ? 'Bank BRI Indramayu' : AGENCY_MAP[workplaceId].name;

    preset.staff.slice(0, spots.length).forEach((s, idx) => {
      const spot = spots[idx];
      const def: OfficeCoworkerDef = {
        id: `cw_${workplaceId}_${idx}`,
        workplaceId,
        workplaceName: wpName,
        name: s.name,
        role: s.role,
        gender: s.gender,
        hijab: s.hijab,
        quote: s.quote,
        x: spot.x,
        z: spot.z,
        patrolDist: spot.patrolDist,
        deskWorking: spot.deskWorking,
        faceAngle: spot.faceAngle,
        accentColor: preset.accent,
      };
      const appearance = resolveAppearance({
        gender: s.gender,
        agency: agencyForAppearance,
        uniformStyle: preset.uniformStyle,
        hijab: s.hijab,
        shirtColor: preset.shirtColor,
        pantsColor: preset.pantsColor,
      });
      // Override uniform colors cleanly for Bank BRI / agency matching
      appearance.shirtColor = preset.shirtColor;
      appearance.pantsColor = preset.pantsColor;

      const rig = createLowPolyCharacterRig(appearance, {
        label: s.name,
        isSoftwareGl,
        includeShadowDisc: true,
        isOfficialAsn: !isBank,
      });
      rig.group.position.set(spot.x, 0, spot.z);
      rig.group.rotation.y = spot.faceAngle;
      coworkerContainer.add(rig.group);

      const label = createCharacterLabelSprite(`${s.name} · ${s.role}`, preset.accent);
      label.position.set(spot.x, 2.52, spot.z);
      label.scale.set(1.95, 0.42, 1);
      coworkerContainer.add(label);

      activeCoworkers.push({
        def,
        rig,
        label,
        homeX: spot.x,
        homeZ: spot.z,
        phase: idx * 1.35,
      });
    });
  };

  scene.add(group);

  const canWalkTo = (x: number, z: number, radius = 0.55): boolean => {
    if (x < -OFFICE_HALF_W + radius || x > OFFICE_HALF_W - radius) return false;
    if (z < -OFFICE_HALF_D + radius || z > OFFICE_HALF_D - radius) return false;
    // Reception / teller desk
    if (Math.abs(x) < 3.55 + radius && Math.abs(z - -3.2) < 0.72 + radius) return false;
    // Waiting benches
    if (Math.abs(x - -7.6) < 1.75 + radius && Math.abs(z - 5.4) < 0.52 + radius) return false;
    if (Math.abs(x - 7.6) < 1.75 + radius && Math.abs(z - 5.4) < 0.52 + radius) return false;
    // Workspace desks
    for (const p of wsPositions) {
      if (Math.abs(x - p.x) < 1.4 + radius && Math.abs(z - p.z) < 0.78 + radius) return false;
    }
    return true;
  };

  const findNearestCoworker = (x: number, z: number, maxDist = 4.2): OfficeCoworkerDef | null => {
    let best: OfficeCoworkerDef | null = null;
    let bestD = maxDist;
    for (const c of activeCoworkers) {
      // For receptionist behind desk, allow measuring from front edge of desk
      const tx = c.def.x;
      const tz = c.homeZ === -4.4 ? -2.3 : c.def.z;
      const d = Math.hypot(x - tx, z - tz);
      if (d < bestD) {
        bestD = d;
        best = c.def;
      }
    }
    return best;
  };

  const isNearAttendance = (x: number, z: number, maxDist = 3.0): boolean => {
    if (activeWorkplace === 'bank') return false;
    return Math.hypot(x - OFFICE_ATTENDANCE_POS.x, z - (OFFICE_ATTENDANCE_POS.z + 0.8)) < maxDist;
  };

  const isNearBankTeller = (x: number, z: number, maxDist = 3.4): boolean => {
    if (activeWorkplace !== 'bank') return false;
    return Math.hypot(x - OFFICE_BANK_TELLER_POS.x, z - OFFICE_BANK_TELLER_POS.z) < maxDist;
  };

  const isNearExit = (x: number, z: number, maxDist = 3.2): boolean => {
    return Math.hypot(x - OFFICE_EXIT_POS.x, z - OFFICE_EXIT_POS.z) < maxDist;
  };

  let clock = 0;

  return {
    group,
    getActiveWorkplace: () => activeWorkplace,
    configure,
    update: (dt: number, px: number, pz: number) => {
      clock += dt;
      for (const c of activeCoworkers) {
        const dPlayer = Math.hypot(px - c.def.x, pz - c.def.z);
        if (c.def.patrolDist && dPlayer > 3.6) {
          const prevX = c.def.x;
          const nextX = c.homeX + Math.sin(clock * 0.55 + c.phase) * c.def.patrolDist;
          const vx = (nextX - prevX) / Math.max(0.001, dt);
          c.def.x = nextX;
          c.rig.group.position.x = nextX;
          c.label.position.x = nextX;
          const walkYaw = vx >= 0 ? 0 : Math.PI;
          const diff = ((walkYaw - c.rig.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          c.rig.group.rotation.y += diff * Math.min(1, dt * 6);
          c.rig.animator?.updateLocomotion(dt, Math.min(1.6, Math.abs(vx)), 0, false);
        } else {
          c.rig.animator?.updateLocomotion(dt, 0, 0, false);
          const targetYaw = dPlayer < 6 ? -Math.atan2(pz - c.def.z, px - c.def.x) : c.def.faceAngle;
          const diff = ((targetYaw - c.rig.group.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          c.rig.group.rotation.y += diff * Math.min(1, dt * 5);
        }
      }
    },
    canWalkTo,
    findNearestCoworker,
    getCoworkerById: (id: string) => activeCoworkers.find((c) => c.def.id === id)?.def || null,
    isNearAttendance,
    isNearBankTeller,
    isNearExit,
    dispose: () => {
      clearCoworkers();
      for (const t of signTexCache.values()) t.dispose();
      signTexCache.clear();
      for (const g of ownedGeos) g.dispose();
      for (const m of ownedMats) m.dispose();
      for (const t of ownedTexs) t.dispose();
      scene.remove(group);
    },
  };
}
